#!/usr/bin/env python3
"""Zero-Downtime v5.1 Smart Router, Context/400/401 Sanitizer & Full-Detail Audit Gateway (`:8001` -> `:8000`).

Provides zero-downtime live upgrades in front of `:8000`:
  1. Full Traditional/Simplified/English v5.1 intent routing + 5 explicit `model` aliases (`zfilm-auto`, `zfilm-writer`,
     `zfilm-director`, `zfilm-vl`, `zfilm-chat`).
  2. Flexible multi-header API key auth (`Authorization: Bearer`, `x-api-key`, `api-key`) + sliding context sanitizer
     (`content: null`, `developer` role, `<think>` stripping, 26k-char smart window) + `max_tokens=4096` default.
  3. Instant `<0.05s` SSE TTFT (`Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`), true
     `finish_reason="length"`, deterministic JSON bracket-stack auto-repair (`C4`), and safety/IP/script-matching guards.
  4. Full untruncated request/reasoning/response/error audit logging into `zfilm_admin.db`.
"""

from __future__ import annotations

import argparse
import asyncio
import base64
from collections import OrderedDict
import contextlib
from email.message import EmailMessage
from email.utils import formataddr
import gzip
import hashlib
import html
import io
import json
import os
import re
import secrets
import smtplib
import ssl
import sys
import threading
import time
import traceback
import urllib.parse
import uuid
from pathlib import Path
from typing import Any, AsyncIterator

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from fastapi import Depends, FastAPI, Header, HTTPException, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import HTMLResponse, JSONResponse, Response, StreamingResponse  # noqa: E402
import httpx  # noqa: E402

try:
    from PIL import Image as _PILImage  # noqa: E402
except Exception:
    _PILImage = None

try:
    import mask_front_head as _mask_fh  # noqa: E402
except Exception:
    _mask_fh = None

from zfilm_admin_store import ZFilmAdminStore, sanitize_payload_for_audit, scrub_audit_leaks  # noqa: E402
from zfilm_flywheel_collector import (  # noqa: E402
    append_from_audit_row,
    backfill_from_sqlite_dbs,
    build_flywheel_summary,
    export_flywheel_jsonl,
)
from zfilm_router_v51 import (  # noqa: E402
    NATIVE_SKILL_PACKS,
    PUBLIC_MODEL_ALIASES,
    classify_v51_intent,
    extract_api_key_flexible,
    repair_json_if_needed,
    sanitize_and_trim_messages,
)

try:
    import zfilm_kb_engine as _kb_mod  # noqa: E402
except Exception:
    _kb_mod = None

try:
    import zfilm_mcp_handler as _mcp_mod  # noqa: E402
except Exception:
    _mcp_mod = None


def _extract_last_user_text(messages: Any) -> str:
    if not isinstance(messages, list):
        return ""
    for m in reversed(messages):
        if not isinstance(m, dict) or str(m.get("role") or "").strip().lower() != "user":
            continue
        content = m.get("content")
        if isinstance(content, str):
            return content.strip()
        if isinstance(content, list):
            parts: list[str] = []
            for blk in content:
                if isinstance(blk, dict) and isinstance(blk.get("text"), str):
                    parts.append(blk["text"])
                elif isinstance(blk, str):
                    parts.append(blk)
            return "\n".join(parts).strip()
        return ""
    return ""


def _append_tail_to_last_user_msg(body: dict[str, Any], tail_text: str) -> bool:
    """Append KB reference strictly to the tail of the latest user message (never touches system!)."""
    if not tail_text or not isinstance(body, dict):
        return False
    msgs = body.get("messages")
    if not isinstance(msgs, list) or not msgs:
        return False
    new_msgs = list(msgs)
    for idx in range(len(new_msgs) - 1, -1, -1):
        m = new_msgs[idx]
        if not isinstance(m, dict) or str(m.get("role") or "").strip().lower() != "user":
            continue
        m_copy = dict(m)
        content = m_copy.get("content")
        if isinstance(content, str):
            m_copy["content"] = content + tail_text
            new_msgs[idx] = m_copy
            body["messages"] = new_msgs
            return True
        if isinstance(content, list):
            c_copy = [dict(b) if isinstance(b, dict) else b for b in content]
            appended = False
            for j in range(len(c_copy) - 1, -1, -1):
                blk = c_copy[j]
                if isinstance(blk, dict) and blk.get("type") == "text" and isinstance(blk.get("text"), str):
                    blk["text"] = blk["text"] + tail_text
                    appended = True
                    break
            if not appended:
                c_copy.append({"type": "text", "text": tail_text})
            m_copy["content"] = c_copy
            new_msgs[idx] = m_copy
            body["messages"] = new_msgs
            return True
        return False
    return False

def _resolve_default_work_dir() -> str:
    for env_k in ("ZFILM_DATA_DIR", "ZFILM_WORK_DIR"):
        val = os.environ.get(env_k, "").strip()
        if val:
            return val
    legacy_drive = Path("/content/drive/MyDrive/AIGC_Models/Qwen3.8-27B-Unsloth")
    if legacy_drive.exists():
        return str(legacy_drive)
    vps_data = Path("/opt/zfilm/data")
    if sys.platform != "win32" and vps_data.is_dir() and os.access(vps_data, os.W_OK):
        return str(vps_data)
    return str(HERE / "data")


WORK_DIR = _resolve_default_work_dir()
UPSTREAM_URL = os.environ.get("ZFILM_UPSTREAM_URL", "http://127.0.0.1:8000")
_DEFAULT_LOG_PATH = (
    "/content/zfilm_api_server.log"
    if Path("/content").exists()
    else (
        "/opt/zfilm/logs/zfilm_opus_backend.log"
        if (sys.platform != "win32" and Path("/opt/zfilm/logs").is_dir())
        else str(Path(WORK_DIR) / "zfilm_opus_backend.log")
    )
)
SERVER_LOG_PATH = Path(os.environ.get("ZFILM_SERVER_LOG", _DEFAULT_LOG_PATH))

AUDIT_PATHS = (
    "/v1/chat/completions",
    "/web-api/chat",
    "/web-api/generate-image",
    "/web-api/parse-doc",
    "/web-api/validate-seedance",
)


def _load_admin_token() -> str:
    env_tok = os.environ.get("ZFILM_ADMIN_TOKEN", "").strip()
    if env_tok:
        return env_tok
    cred_p = Path(WORK_DIR) / "api_credentials.json"
    if cred_p.is_file():
        try:
            d = json.loads(cred_p.read_text(encoding="utf-8"))
            if d.get("admin_token"):
                return str(d["admin_token"]).strip()
        except Exception:
            pass
    return ""


def _extract_real_client_ip(request: Request) -> str:
    cf_ip = (request.headers.get("cf-connecting-ip") or "").strip()
    if cf_ip:
        return cf_ip[:120]
    xff = (request.headers.get("x-forwarded-for") or "").strip()
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip[:120]
    xri = (request.headers.get("x-real-ip") or "").strip()
    if xri:
        return xri[:120]
    if request.client and request.client.host:
        return str(request.client.host).strip()[:120]
    return "unknown"


def _is_true_localhost_direct(request: Request) -> bool:
    client_host = (request.client.host if request.client else "").strip().lower()
    if client_host not in ("127.0.0.1", "::1", "localhost"):
        return False
    # Any reverse-proxy header indicates external/Caddy/Cloudflare traffic — never treat as localhost ops
    for proxy_hdr in ("cf-connecting-ip", "x-forwarded-for", "x-real-ip", "x-forwarded-host"):
        if (request.headers.get(proxy_hdr) or "").strip():
            return False
    raw_host = (request.headers.get("host") or "").strip().lower()
    if not raw_host:
        return False
    if raw_host.startswith("["):
        host_only = raw_host.split("]")[0] + "]"
    else:
        host_only = raw_host.split(":")[0]
    return host_only in ("127.0.0.1", "localhost", "::1", "[::1]")


def _extract_admin_credential(request: Request) -> str:
    x_adm = (request.headers.get("x-zfilm-admin") or "").strip()
    if x_adm:
        return x_adm
    auth_hdr = (request.headers.get("authorization") or "").strip()
    if auth_hdr.lower().startswith("bearer "):
        btok = auth_hdr[7:].strip()
        if btok:
            return btok
    cookie_sid = (request.cookies.get("zfilm_admin_sid") or "").strip()
    if cookie_sid:
        return cookie_sid
    return ""


def _extract_invite_code(request: Request) -> str:
    auth_hdr = (request.headers.get("authorization") or "").strip()
    bearer_code = auth_hdr[7:] if auth_hdr.lower().startswith("bearer ") else None
    for raw in (
        request.headers.get("x-zfilm-invite"),
        request.query_params.get("code"),
        bearer_code,
        request.cookies.get("zfilm_invite"),
    ):
        if raw:
            val = urllib.parse.unquote(raw).strip()
            if val:
                return val
    return ""


def _extract_personal_key(request: Request) -> str:
    auth_hdr = (request.headers.get("authorization") or "").strip()
    bearer_tok = auth_hdr[7:].strip() if auth_hdr.lower().startswith("bearer ") else ""
    for raw in (
        request.headers.get("x-zfilm-key"),
        bearer_tok,
        request.headers.get("x-api-key"),
        request.headers.get("api-key"),
    ):
        val = (raw or "").strip()
        if val.startswith("zf_u_"):
            return val
    return ""


def _is_https_request(request: Request) -> bool:
    xfp = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    return xfp == "https" or request.url.scheme == "https"


def _set_session_cookie(resp: Response, session_token: str, request: Request) -> None:
    resp.set_cookie(
        "zfilm_session",
        session_token,
        max_age=2592000,
        path="/",
        httponly=True,
        samesite="lax",
        secure=_is_https_request(request),
    )
    resp.delete_cookie("zfilm_invite", path="/", samesite="lax")


def _clear_session_cookie(resp: Response, request: Request) -> None:
    resp.delete_cookie(
        "zfilm_session",
        path="/",
        samesite="lax",
        secure=_is_https_request(request),
    )
    resp.delete_cookie("zfilm_invite", path="/", samesite="lax")


def _resolve_request_auth(store: ZFilmAdminStore, request: Request) -> dict[str, Any]:
    """Priority: (1) zfilm_session cookie -> (2) zf_u_ personal key -> (3) legacy api_keys / invite_codes."""
    sess_tok = (request.cookies.get("zfilm_session") or "").strip()
    if sess_tok:
        u = store.validate_session(sess_tok)
        if u is not None:
            return {
                "ok": True,
                "auth_type": "session",
                "user": u,
                "caller_src": f"user:{u['username']}",
                "label": u["display_name"],
                "invite_code": "",
                "personal_key": "",
                "error": "",
            }

    pk = _extract_personal_key(request)
    if pk:
        ok_u, msg_u, src_u, u = store.validate_user_personal_key(pk)
        if ok_u and u is not None:
            return {
                "ok": True,
                "auth_type": "personal_key",
                "user": u,
                "caller_src": src_u,
                "label": msg_u,
                "invite_code": "",
                "personal_key": pk,
                "error": "",
            }
        return {
            "ok": False,
            "auth_type": "invalid_personal_key",
            "user": None,
            "caller_src": f"invalid_key:{pk[:14]}...",
            "label": "",
            "invite_code": "",
            "personal_key": pk,
            "error": msg_u,
        }

    hdrs = dict(request.headers)
    tok = extract_api_key_flexible(hdrs)
    if tok:
        ok_k, msg_k, src_k = store.validate_api_key(tok)
        if ok_k:
            return {
                "ok": True,
                "auth_type": "api_key",
                "user": None,
                "caller_src": src_k,
                "label": msg_k,
                "invite_code": "",
                "personal_key": "",
                "error": "",
            }

    if tok:
        return {
            "ok": False,
            "auth_type": "invalid_api_key",
            "user": None,
            "caller_src": f"invalid_key:{tok[:14]}...",
            "label": "",
            "invite_code": "",
            "personal_key": "",
            "error": "请先注册并登录账号",
        }

    return {
        "ok": False,
        "auth_type": "none",
        "user": None,
        "caller_src": "anonymous",
        "label": "",
        "invite_code": "",
        "personal_key": "",
        "error": "请先注册并登录账号",
    }


def _resolve_caller_source(store: ZFilmAdminStore, headers: dict[str, str], request: Request | None = None) -> str:
    if request is not None:
        return str(_resolve_request_auth(store, request).get("caller_src") or "anonymous")
    tok = extract_api_key_flexible(headers)
    if tok:
        ok, _, src = store.validate_api_key(tok)
        return src if ok else f"invalid_key:{tok[:14]}..."
    return "anonymous"


def _tail_server_error_context(log_pos_before: int) -> str:
    if not SERVER_LOG_PATH.is_file():
        return ""
    try:
        with open(SERVER_LOG_PATH, "rb") as f:
            sz = os.fstat(f.fileno()).st_size
            start = max(0, min(log_pos_before, sz) - 512)
            f.seek(start)
            chunk = f.read(min(16384, sz - start)).decode("utf-8", errors="replace")
        lines = [ln for ln in chunk.splitlines() if "GET /health" not in ln]
        return scrub_audit_leaks("\n".join(lines[-35:]).strip())
    except Exception:
        return ""


def _extract_usage_metrics(
    usg: dict[str, Any],
    *,
    prev_prompt: int = 0,
    prev_completion: int = 0,
    prev_uncached: int | None = None,
    prev_cw: int = 0,
    prev_cr: int = 0,
    prev_ttl: str = "1h",
) -> tuple[int, int, int | None, int, int, str]:
    """Extract normalized `(prompt_tokens, completion_tokens, uncached_in, cache_write, cache_read, cache_ttl)`."""
    ptd = usg.get("prompt_tokens_details")
    if not isinstance(ptd, dict):
        ptd = {}

    cr_raw = (
        ptd["cached_tokens"]
        if ptd.get("cached_tokens") is not None
        else (
            ptd["cache_read_input_tokens"]
            if ptd.get("cache_read_input_tokens") is not None
            else (
                usg["cache_read_input_tokens"]
                if usg.get("cache_read_input_tokens") is not None
                else usg.get("cached_tokens")
            )
        )
    )
    cw_raw = (
        ptd["cache_creation_tokens"]
        if ptd.get("cache_creation_tokens") is not None
        else (
            ptd["cache_creation_input_tokens"]
            if ptd.get("cache_creation_input_tokens") is not None
            else (
                usg["cache_creation_input_tokens"]
                if usg.get("cache_creation_input_tokens") is not None
                else usg.get("cache_creation_tokens")
            )
        )
    )
    cr_tok = int(cr_raw) if cr_raw is not None else prev_cr
    cw_tok = int(cw_raw) if cw_raw is not None else prev_cw

    u_in_raw = (
        ptd["uncached_input_tokens"]
        if ptd.get("uncached_input_tokens") is not None
        else (
            usg["uncached_input_tokens"]
            if usg.get("uncached_input_tokens") is not None
            else (usg["input_tokens"] if usg.get("input_tokens") is not None and usg.get("prompt_tokens") is None else None)
        )
    )
    u_in_tok = int(u_in_raw) if u_in_raw is not None else prev_uncached

    p_raw = usg.get("prompt_tokens")
    if p_raw is not None:
        p_tok = int(p_raw)
    elif usg.get("input_tokens") is not None:
        p_tok = int(usg["input_tokens"]) + cw_tok + cr_tok
    else:
        p_tok = prev_prompt
    if p_tok == 0 and (u_in_tok or cw_tok or cr_tok):
        p_tok = max(0, int(u_in_tok or 0)) + cw_tok + cr_tok

    c_raw = usg.get("completion_tokens") if usg.get("completion_tokens") is not None else usg.get("output_tokens")
    c_tok = int(c_raw) if c_raw is not None else prev_completion
    ttl_val = str(ptd.get("cache_ttl") or usg.get("cache_ttl") or prev_ttl or "1h")
    return p_tok, c_tok, u_in_tok, cw_tok, cr_tok, ttl_val


def _parse_sse_transcript(raw_sse: str) -> dict[str, Any]:
    reasoning_parts: list[str] = []
    content_parts: list[str] = []
    route = "general"
    mode = "stream"
    batch_sz = 1
    p_tok = 0
    c_tok = 0
    u_in_tok: int | None = None
    cw_tok = 0
    cr_tok = 0
    cache_ttl = "1h"
    req_id = ""
    finish_reason = ""
    err_parts: list[str] = []

    for line in raw_sse.splitlines():
        ln = line.strip()
        if not ln.startswith("data:"):
            continue
        payload = ln[5:].strip()
        if not payload or payload == "[DONE]":
            continue
        try:
            ev = json.loads(payload)
        except Exception:
            continue
        if ev.get("id"):
            req_id = str(ev["id"])
        zr = ev.get("zfilm_routing")
        if isinstance(zr, dict):
            route = str(zr.get("route") or route)
            mode = str(zr.get("mode") or mode)
            batch_sz = int(zr.get("batch_size_executed") or batch_sz)
        usg = ev.get("usage")
        if isinstance(usg, dict):
            p_tok, c_tok, u_in_tok, cw_tok, cr_tok, cache_ttl = _extract_usage_metrics(
                usg,
                prev_prompt=p_tok,
                prev_completion=c_tok,
                prev_uncached=u_in_tok,
                prev_cw=cw_tok,
                prev_cr=cr_tok,
                prev_ttl=cache_ttl,
            )
        if "error" in ev:
            err_parts.append(json.dumps(ev["error"], ensure_ascii=False))
        for ch in ev.get("choices") or []:
            if ch.get("finish_reason"):
                finish_reason = str(ch["finish_reason"])
            delta = ch.get("delta") or {}
            if delta.get("reasoning_content"):
                reasoning_parts.append(str(delta["reasoning_content"]))
            if delta.get("content"):
                content_parts.append(str(delta["content"]))

    return {
        "request_id": req_id,
        "route": route,
        "mode": mode,
        "batch_size": batch_sz,
        "prompt_tokens": p_tok,
        "completion_tokens": c_tok,
        "uncached_in_tokens": u_in_tok,
        "cache_write_tokens": cw_tok,
        "cache_read_tokens": cr_tok,
        "cache_ttl": cache_ttl,
        "finish_reason": finish_reason,
        "reasoning": "".join(reasoning_parts),
        "content": "".join(content_parts),
        "sse_error": "\n".join(err_parts),
    }


def _extract_prompt_preview(req_obj: Any, path: str) -> str:
    if isinstance(req_obj, dict):
        msgs = req_obj.get("messages")
        if isinstance(msgs, list) and msgs:
            last_u = next((m for m in reversed(msgs) if isinstance(m, dict) and m.get("role") == "user"), msgs[-1])
            c = last_u.get("content", "") if isinstance(last_u, dict) else str(last_u)
            if isinstance(c, list):
                txts = [x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text"]
                n_img = sum(1 for x in c if isinstance(x, dict) and x.get("type") in ("image", "image_url"))
                return (f"[{n_img}图] " if n_img else "") + " ".join(txts)
            return str(c)
        for k in ("prompt", "text", "filename"):
            if req_obj.get(k):
                return f"[{path}] {str(req_obj[k])[:220]}"
    return f"[{path}]"


_PUBLIC_SENSITIVE_SCRUB_RE = re.compile(
    r"Qwen\s*3\.?[0-9]*|Qwen|通义千问|Alibaba|Unsloth|(?<![a-z])(?:rs)?lora(?![a-z])|"
    r"(?<![a-z])Anthropic(?:'s)?(?![a-z])|安索帕克|"
    r"(?<![a-z])Claude(?:[-_\s]+(?:Sonnet|Haiku)(?:[-_\s]*[0-9.]+)?|[-_\s]*[0-9.]+)?(?![a-z])|克劳德|"
    r"Google\s*Colab|(?<![a-z])colab(?![a-z])|openlux(?:[-_]image)?|mask_front_head(?:\.py)?|"
    + (
        f"{re.escape(os.getenv('ZFILM_SERVER_PUBLIC_IP', '').strip())}|"
        if os.getenv("ZFILM_SERVER_PUBLIC_IP", "").strip()
        else ""
    )
    + r"gpt-image[^\s\"']*|doubao-seedream[^\s\"']*|seedream[^\s\"']*|(?<![a-z])sunburst(?![a-z])",
    flags=re.IGNORECASE,
)

_UNCLOSED_THINK_DELIVERABLE_LINE_RE = re.compile(
    r"(?m)^(?:"
    r"#{1,4}\s*第\s*[0-9零一二三四五六七八九十]+\s*[段集场幕]\b|"
    r"#{1,4}\s*1-1\s*资产盘点|"
    r"#{1,4}\s*(?:补充)?资产\s*[0-9一二三四五六七八九十]*\s*[：:｜|]|"
    r"#{1,3}\s*《[^》\n]{1,60}》|"
    r"\*{0,2}《[^》\n]{1,60}》\*{0,2}\s*\n+\s*\*{0,2}(?:项目类型|一句话介绍|故事梗概|项目梗概)\*{0,2}|"
    r"【角色/场景/素材锁定】|"
    r"【任务与模型】|"
    r"\*{0,2}1-1\s*[^\n]{1,36}[日夜晨昏]\s*[内外][^\n]*"
    r")"
)
_UNCLOSED_THINK_INLINE_ANCHOR_RE = re.compile(
    r"(?:###\s*第\s*0?[1-9]\s*段|第01段｜建议|【角色/场景/素材锁定】|【任务与模型】|####\s*(?:补充)?资产\s*[1一：:])"
)


def _scrub_public_text(text: str) -> str:
    if not text:
        return ""
    return _PUBLIC_SENSITIVE_SCRUB_RE.sub("ZFilm", scrub_audit_leaks(text))


def _salvage_deliverable_from_unclosed_think(reasoning_text: str) -> tuple[str, str]:
    """If model wrote the final deliverable inside `<think>` without emitting `</think>` (`LOG #755`),
    split `(kept_reasoning, salvaged_content)` cleanly at the first concrete deliverable anchor.
    """
    raw = (reasoning_text or "").strip()
    if len(raw) < 40:
        return raw, ""
    m = _UNCLOSED_THINK_DELIVERABLE_LINE_RE.search(raw)
    if m is None:
        m = _UNCLOSED_THINK_INLINE_ANCHOR_RE.search(raw)
    if m is None:
        return raw, ""
    split_idx = m.start()
    kept_r = raw[:split_idx].strip()
    cand_c = _scrub_public_text(raw[split_idx:].strip())
    if len(cand_c) < 40:
        return raw, ""
    return kept_r, cand_c


def _downscale_single_data_image(data_url: str, max_side: int = 1024, jpeg_quality: int = 88) -> str:
    """Downscale bloated multi-MB `data:image/...;base64,...` attachments in-memory via Pillow so upstream `:8000`
    never hits `max_seq_length=65536` vision token overflow or 9-minute prefill stalls.
    """
    if _PILImage is None or not isinstance(data_url, str):
        return data_url
    s = data_url.strip()
    if not s.startswith("data:image/") or ";base64," not in s or len(s) < 2048:
        return data_url
    try:
        hdr, b64_part = s.split(";base64,", 1)
        raw_bytes = base64.b64decode(b64_part)
        with _PILImage.open(io.BytesIO(raw_bytes)) as im:
            im.load()
            w, h = im.size
            already_compact_jpeg = ("jpeg" in hdr.lower() or "jpg" in hdr.lower()) and max(w, h) <= max_side and len(raw_bytes) <= 260_000
            if already_compact_jpeg:
                return data_url
            if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
                rgba = im.convert("RGBA")
                canvas = _PILImage.new("RGB", rgba.size, (240, 240, 240))
                canvas.paste(rgba, mask=rgba.split()[3])
                rgb = canvas
            else:
                rgb = im.convert("RGB")
            if max(w, h) > max_side:
                scale = max_side / float(max(w, h))
                nw = max(28, int(round(w * scale)))
                nh = max(28, int(round(h * scale)))
                resample_fn = getattr(getattr(_PILImage, "Resampling", _PILImage), "LANCZOS", _PILImage.BICUBIC)
                rgb = rgb.resize((nw, nh), resample_fn)
            out_buf = io.BytesIO()
            rgb.save(out_buf, format="JPEG", quality=jpeg_quality, optimize=True)
            out_bytes = out_buf.getvalue()
            if len(out_bytes) >= len(raw_bytes) and max(w, h) <= max_side:
                return data_url
            return "data:image/jpeg;base64," + base64.b64encode(out_bytes).decode("ascii")
    except Exception:
        return data_url


def _downscale_multimodal_messages(messages: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int, int]:
    """Count total inline images across `messages` and adaptively shrink resolution:
    `<=4` imgs -> `1024px`, `5..8` imgs -> `896px`, `9..12+` imgs -> `768px` (JPEG `q=88`).
    """
    n_imgs = 0
    for m in messages:
        c = m.get("content")
        if isinstance(c, list):
            for x in c:
                if isinstance(x, dict) and x.get("type") in ("image_url", "image"):
                    n_imgs += 1
    if n_imgs == 0:
        return messages, 0, 1024
    max_side = 1024 if n_imgs <= 4 else (896 if n_imgs <= 8 else 768)
    rewritten: list[dict[str, Any]] = []
    for m in messages:
        c = m.get("content")
        if not isinstance(c, list):
            rewritten.append(m)
            continue
        new_blocks: list[Any] = []
        for x in c:
            if isinstance(x, dict) and x.get("type") == "image_url" and isinstance(x.get("image_url"), dict):
                u = str(x["image_url"].get("url") or "")
                nu = _downscale_single_data_image(u, max_side=max_side, jpeg_quality=88) if u else u
                new_blocks.append({**x, "image_url": {**x["image_url"], "url": nu}})
            elif isinstance(x, dict) and x.get("type") == "image" and isinstance(x.get("url"), str):
                nu = _downscale_single_data_image(x["url"], max_side=max_side, jpeg_quality=88)
                new_blocks.append({**x, "url": nu})
            else:
                new_blocks.append(x)
        rewritten.append({**m, "content": new_blocks})
    return rewritten, n_imgs, max_side


def _cap_oversized_messages_post_inject(messages: list[dict[str, Any]], max_text_chars: int = 76_000) -> list[dict[str, Any]]:
    """Ensure total text chars across `system` + history + `user` never blow past `:8000`'s 65,536 token window
    even when a 38KB Skill bundle is prepended onto a huge single-turn document.
    """
    def _msg_tlen(m: dict[str, Any]) -> int:
        c = m.get("content", "")
        if isinstance(c, str):
            return len(c)
        if isinstance(c, list):
            return sum(len(str(x.get("text") or "")) for x in c if isinstance(x, dict) and x.get("type") == "text")
        return 0

    tot = sum(_msg_tlen(m) for m in messages)
    if tot <= max_text_chars:
        return messages

    # 1. Drop middle conversation turns if multi-turn (preserving system[0], first user, and latest 4 messages)
    out = [dict(m) for m in messages]
    if len(out) > 6:
        sys_m = [m for m in out if m.get("role") == "system"]
        non_sys = [m for m in out if m.get("role") != "system"]
        while len(non_sys) > 4 and sum(_msg_tlen(x) for x in sys_m) + sum(_msg_tlen(x) for x in non_sys) > max_text_chars:
            non_sys.pop(1)
        out = [*sys_m, *non_sys]

    # 2. If still over budget (single huge document), middle-compact non-system text blocks > 36,000 chars
    tot = sum(_msg_tlen(m) for m in out)
    if tot > max_text_chars:
        excess = tot - max_text_chars
        for idx in range(len(out) - 1, -1, -1):
            if out[idx].get("role") == "system" or excess <= 0:
                continue
            c = out[idx].get("content")
            if isinstance(c, str) and len(c) > 24_000:
                keep = max(20_000, len(c) - excess - 200)
                head_n = int(keep * 0.58)
                tail_n = keep - head_n
                compacted = c[:head_n] + "\n\n... [中段超长文本已自动折叠保护推理上下文窗口] ...\n\n" + c[-tail_n:]
                excess -= len(c) - len(compacted)
                out[idx] = {**out[idx], "content": compacted}
            elif isinstance(c, list):
                new_b = []
                for blk in c:
                    if isinstance(blk, dict) and blk.get("type") == "text" and len(str(blk.get("text") or "")) > 24_000 and excess > 0:
                        t_orig = str(blk["text"])
                        keep = max(20_000, len(t_orig) - excess - 200)
                        head_n = int(keep * 0.58)
                        tail_n = keep - head_n
                        compacted = t_orig[:head_n] + "\n\n... [中段超长文本已自动折叠保护推理上下文窗口] ...\n\n" + t_orig[-tail_n:]
                        excess -= len(t_orig) - len(compacted)
                        new_b.append({**blk, "text": compacted})
                    else:
                        new_b.append(blk)
                out[idx] = {**out[idx], "content": new_b}
    return out


def _estimate_prompt_tokens(messages: list[dict[str, Any]], n_imgs: int = 0, max_side: int = 1024) -> int:
    txt_chars = 0
    for m in messages:
        c = m.get("content", "")
        if isinstance(c, str):
            txt_chars += len(c)
        elif isinstance(c, list):
            for x in c:
                if isinstance(x, dict) and x.get("type") == "text":
                    txt_chars += len(str(x.get("text") or ""))
    per_img_tok = 1400 if max_side >= 1024 else (1080 if max_side >= 896 else 820)
    return int(txt_chars * 0.62) + n_imgs * per_img_tok + 512


def _strip_sse_done_lines(chunk: bytes) -> tuple[bytes, bool]:
    if b"[DONE]" not in chunk:
        return chunk, False
    saw_done = False
    kept: list[bytes] = []
    for line in chunk.splitlines(keepends=True):
        if line.strip() == b"data: [DONE]":
            saw_done = True
        else:
            kept.append(line)
    out = b"".join(kept)
    if out.strip() == b"":
        return b"", saw_done
    return out, saw_done


_SSE_PRESERVE_KEYS = frozenset({"model", "provider", "providers", "collab_mode", "tier", "label", "swarm_title", "mode"})


def _sanitize_sse_payload_obj(obj: Any, *, key_name: str = "") -> Any:
    """Recursively scrub vendor/model leak terms from string leaves in SSE extension payloads, preserving v10 model badges."""
    if isinstance(obj, str):
        if key_name in _SSE_PRESERVE_KEYS:
            return obj
        return _scrub_public_text(obj)
    if isinstance(obj, list):
        return [_sanitize_sse_payload_obj(x, key_name=key_name) for x in obj]
    if isinstance(obj, dict):
        return {k: _sanitize_sse_payload_obj(v, key_name=str(k)) for k, v in obj.items()}
    return obj


def _is_meaningful_sse_line(line_bytes: bytes) -> bool:
    return (
        b'"zfilm_step"' in line_bytes
        or b'"zfilm_swarm"' in line_bytes
        or b'"zfilm_file"' in line_bytes
        or b'"reasoning_content"' in line_bytes
        or (b'"content":' in line_bytes and b'"content": ""' not in line_bytes and b'"content":""' not in line_bytes)
    )


def _process_sse_chunk_lines(
    buf: bytearray,
    incoming: bytes | None,
    *,
    flush: bool = False,
) -> tuple[bytes, bool]:
    """Line-buffer raw SSE bytes, scrub `zfilm_swarm`/`zfilm_file` text fields, and strip `data: [DONE]`."""
    if incoming:
        buf.extend(incoming)
    if not buf:
        return b"", False

    lines = bytes(buf).splitlines(keepends=True)
    if not flush and lines and not lines[-1].endswith(b"\n"):
        tail = lines.pop()
        buf[:] = tail
    else:
        buf.clear()

    if not lines:
        return b"", False

    out_parts: list[bytes] = []
    meaningful = False
    for raw_line in lines:
        stripped = raw_line.strip()
        if stripped == b"data: [DONE]":
            continue
        out_line = raw_line
        if stripped.startswith(b"data:") and (b'"zfilm_swarm"' in raw_line or b'"zfilm_file"' in raw_line):
            try:
                ev = json.loads(stripped[5:].decode("utf-8", errors="replace"))
            except Exception:
                ev = None
            if isinstance(ev, dict):
                modified = False
                for ch in ev.get("choices") or []:
                    if isinstance(ch, dict) and isinstance(ch.get("delta"), dict):
                        delta = ch["delta"]
                        for ext_key in ("zfilm_swarm", "zfilm_file"):
                            if ext_key in delta:
                                delta[ext_key] = _sanitize_sse_payload_obj(delta[ext_key])
                                modified = True
                for ext_key in ("zfilm_swarm", "zfilm_file"):
                    if ext_key in ev:
                        ev[ext_key] = _sanitize_sse_payload_obj(ev[ext_key])
                        modified = True
                if modified:
                    trailing = b"\r\n" if raw_line.endswith(b"\r\n") else (b"\n" if raw_line.endswith(b"\n") else b"")
                    out_line = f"data: {json.dumps(ev, ensure_ascii=False)}".encode("utf-8") + trailing
        if _is_meaningful_sse_line(out_line):
            meaningful = True
        out_parts.append(out_line)

    return b"".join(out_parts), meaningful


def _apply_v51_routing_to_body(body: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Sanitize messages, classify v5.1 intent, downscale multimodal payloads, and rewrite `body` for `:8000`."""
    hydrated = _hydrate_workspace_state(body)
    clean_msgs = sanitize_and_trim_messages(hydrated.get("messages"))
    if not clean_msgs:
        return hydrated, {"expects_json": False, "max_tokens": 14336}

    raw_collab_mode = str(hydrated.get("collab_mode") or "auto").strip().lower()
    plan = classify_v51_intent(
        hydrated.get("model"),
        clean_msgs,
        hydrated.get("workflow_stage"),
        style_pack=str(hydrated.get("style_pack") or "auto"),
        workspace_state=hydrated.get("workspace_state") if isinstance(hydrated.get("workspace_state"), dict) else None,
        collab_mode=raw_collab_mode,
    )
    new_body = dict(hydrated)
    eff_collab_mode = str(plan.get("collab_mode") or raw_collab_mode or "auto").strip().lower()
    new_body["collab_mode"] = eff_collab_mode
    has_explicit_swarm = "swarm_mode" in hydrated and hydrated.get("swarm_mode") is not None
    if eff_collab_mode in ("roundtable", "multi_agent"):
        new_body["swarm_mode"] = ""
    elif has_explicit_swarm:
        new_body["swarm_mode"] = hydrated["swarm_mode"]
    elif plan.get("swarm_mode"):
        new_body["swarm_mode"] = str(plan["swarm_mode"])

    raw_caller_max = new_body.get("max_tokens") or new_body.get("max_completion_tokens")

    if "direct_reply" in plan:
        eff_early = max(16, min(int(raw_caller_max or 12288), 32768))
        new_body["max_tokens"] = eff_early
        plan["max_tokens"] = eff_early
        return new_body, plan

    has_imgs = any(
        isinstance(m.get("content"), list)
        and any(isinstance(x, dict) and x.get("type") in ("image", "image_url") for x in m["content"])
        for m in clean_msgs
    )

    ov_stage = plan.get("override_stage") or ""
    inj_sys = plan.get("inject_sys") or ""
    extra_sys = plan.get("extra_sys") or ""

    def _prepend_sys(msgs: list[dict[str, Any]], header_txt: str) -> list[dict[str, Any]]:
        if not header_txt.strip():
            return msgs
        out_m = [dict(m) for m in msgs]
        if out_m and out_m[0]["role"] == "system":
            c0 = out_m[0]["content"]
            if isinstance(c0, str):
                out_m[0]["content"] = header_txt + "\n\n" + c0
            elif isinstance(c0, list):
                out_m[0]["content"] = [{"type": "text", "text": header_txt}, *c0]
            return out_m
        sys_entry = (
            {"role": "system", "content": [{"type": "text", "text": header_txt}]}
            if has_imgs
            else {"role": "system", "content": header_txt}
        )
        return [sys_entry, *out_m]

    # Pure-Weight Routing (`expert_adapter`): Model layer mounts weights ONLY; format shells belong to caller's Skill!
    exp_adp = plan.get("expert_adapter") or ""
    if exp_adp:
        new_body["expert_adapter"] = exp_adp
        new_body.pop("workflow_stage", None)
        combined_extra = "\n".join(x.strip() for x in (inj_sys, extra_sys) if x and x.strip())
        if combined_extra:
            clean_msgs = _prepend_sys(clean_msgs, combined_extra)
        pub_r = "director" if exp_adp == "director_hybrid" else exp_adp
        pub_m = "director_dual_v6" if exp_adp == "director_hybrid" else f"{exp_adp}_v6"
        plan["public_route_override"] = plan.get("public_label") or (pub_r, pub_m)
    elif ov_stage == "v51_standalone_writer":
        shell = f"【AIGC内置外壳｜爆款编剧】\n{inj_sys}{extra_sys}"
        clean_msgs = _prepend_sys(clean_msgs, shell)
        new_body.pop("workflow_stage", None)
        plan["public_route_override"] = ("screenwriter", "short_film_v51")
    elif ov_stage in ("v51_director_split", "v51_director_delta", "v6_director_free"):
        shell = f"【AIGC内置外壳｜导演】\n{inj_sys}{extra_sys}"
        clean_msgs = _prepend_sys(clean_msgs, shell)
        new_body.pop("workflow_stage", None)
        mode_lbl = "director_free_v6" if ov_stage == "v6_director_free" else ("delta_edit_v51" if "delta" in ov_stage else "beat_split_v51")
        plan["public_route_override"] = ("director", mode_lbl)
    elif ov_stage in ("v51_vl_spec_qa", "v51_vl_reverse"):
        shell = f"【AIGC内置外壳｜多模态】\n{inj_sys}{extra_sys}"
        clean_msgs = _prepend_sys(clean_msgs, shell)
        new_body.pop("workflow_stage", None)
        plan["public_route_override"] = ("director_vl", "vl_spec_qa_v51" if "qa" in ov_stage else "vl_reverse_v51")
    elif ov_stage:
        new_body["workflow_stage"] = ov_stage
        if extra_sys:
            clean_msgs = _prepend_sys(clean_msgs, extra_sys.strip())
    elif plan.get("force_general"):
        # Appending `(task:mmlu)` marker in system bypasses `:8000`'s keyword regex so it stays 100% on `general` (`zfilm_core_v46`)!
        full_g = f"{inj_sys}{extra_sys}\n(routing_tag:mmlu)".strip()
        clean_msgs = _prepend_sys(clean_msgs, full_g)
        new_body.pop("workflow_stage", None)
        plan["public_route_override"] = ("general", "general_v51")
    elif extra_sys:
        clean_msgs = _prepend_sys(clean_msgs, extra_sys.strip())

    # Downscale multi-MB base64 attachments in-memory & cap post-injection text budget before hitting `:8000`
    if has_imgs:
        clean_msgs, n_imgs, img_max_side = _downscale_multimodal_messages(clean_msgs)
    else:
        n_imgs, img_max_side = 0, 1024

    img_tok_budget = n_imgs * (1400 if img_max_side >= 1024 else (1080 if img_max_side >= 896 else 820))
    max_txt_chars_allowed = max(32_000, int((54_000 - img_tok_budget) / 0.62))
    clean_msgs = _cap_oversized_messages_post_inject(clean_msgs, max_text_chars=max_txt_chars_allowed)

    pub_route_pair = plan.get("public_route_override") or ("", "")
    is_long_film_deliverable = (
        exp_adp in ("director", "director_hybrid", "director_vl", "screenwriter")
        or pub_route_pair[0] in ("director", "director_vl", "screenwriter")
        or ov_stage in ("v51_director_split", "v51_director_delta", "v51_standalone_writer", "stage3_assets", "stage4_seedance_25", "stage4_seedance")
    )
    if raw_caller_max is None:
        eff_max = 14336 if is_long_film_deliverable else 12288
    else:
        parsed_caller_max = int(raw_caller_max)
        eff_max = max(parsed_caller_max, 14336) if (is_long_film_deliverable and parsed_caller_max >= 8192) else parsed_caller_max

    est_prompt_toks = _estimate_prompt_tokens(clean_msgs, n_imgs=n_imgs, max_side=img_max_side)
    safe_ctx_ceiling = max(1536, 61440 - est_prompt_toks)
    eff_max = max(16, min(eff_max, 32768, safe_ctx_ceiling))

    new_body["max_tokens"] = eff_max
    plan["max_tokens"] = eff_max
    plan["est_prompt_tokens"] = est_prompt_toks
    new_body["messages"] = clean_msgs
    return new_body, plan


_GW_WORKSPACE_CACHE_MAX_PROJECTS = 200
_GW_WORKSPACE_CACHE_MAX_BYTES = 2_500_000
_GW_WORKSPACE_CACHE_TTL_SEC = 12 * 3600
_GW_WORKSPACE_CACHE: OrderedDict[str, dict[str, Any]] = OrderedDict()
_GW_WORKSPACE_CACHE_LOCK = threading.Lock()


def _workspace_cache_sync(
    project_id: str,
    manifest: list[dict[str, Any]] | None = None,
    delta: dict[str, Any] | None = None,
) -> tuple[int, list[str], dict[str, str]]:
    """Thread-safe LRU cache for project workspace files (200 projects, 2.5MB/project, 12h TTL)."""
    pid = str(project_id or "").strip()[:128]
    if not pid:
        direct = {
            str(k).strip(): str(v)
            for k, v in (delta or {}).items()
            if isinstance(k, str) and str(k).strip() and v is not None
        }
        return len(direct), [], direct

    now_ts = time.time()
    manifest_hash_map: dict[str, str] = {}
    manifest_order: list[str] = []
    has_manifest = isinstance(manifest, list)
    if has_manifest:
        for item in manifest or []:
            if not isinstance(item, dict):
                continue
            p = str(item.get("path") or "").strip()
            if not p:
                continue
            h = str(item.get("hash") or "").strip()
            if p not in manifest_hash_map:
                manifest_order.append(p)
            manifest_hash_map[p] = h

    delta_keys: set[str] = set()
    with _GW_WORKSPACE_CACHE_LOCK:
        # Expire stale projects first
        for k in list(_GW_WORKSPACE_CACHE.keys()):
            if now_ts - float(_GW_WORKSPACE_CACHE[k].get("ts") or 0.0) > _GW_WORKSPACE_CACHE_TTL_SEC:
                _GW_WORKSPACE_CACHE.pop(k, None)

        entry = _GW_WORKSPACE_CACHE.get(pid)
        if entry is None:
            entry = {"files": {}, "ts": now_ts}
        else:
            _GW_WORKSPACE_CACHE.move_to_end(pid)
            entry["ts"] = now_ts
        proj_files: dict[str, dict[str, Any]] = entry["files"]

        # Expire stale individual files
        for fp in list(proj_files.keys()):
            if now_ts - float(proj_files[fp].get("ts") or 0.0) > _GW_WORKSPACE_CACHE_TTL_SEC:
                proj_files.pop(fp, None)

        if isinstance(delta, dict):
            for d_path, d_content in delta.items():
                p = str(d_path or "").strip()
                if not p or d_content is None:
                    continue
                c_str = str(d_content)
                h_str = manifest_hash_map.get(p) or hashlib.sha256(c_str.encode("utf-8")).hexdigest()[:16]
                proj_files[p] = {
                    "hash": h_str,
                    "content": c_str,
                    "ts": now_ts,
                    "bytes": len(c_str.encode("utf-8")),
                }
                delta_keys.add(p)

        if has_manifest:
            keep_set = set(manifest_hash_map.keys()) | delta_keys
            for fp in list(proj_files.keys()):
                if fp not in keep_set:
                    proj_files.pop(fp, None)

        # Enforce 2.5MB per-project cap (evict oldest entries not in current delta first)
        total_bytes = sum(int(v.get("bytes") or 0) for v in proj_files.values())
        while total_bytes > _GW_WORKSPACE_CACHE_MAX_BYTES and proj_files:
            non_delta = [k for k in proj_files.keys() if k not in delta_keys]
            pool = non_delta if non_delta else list(proj_files.keys())
            victim = min(pool, key=lambda k: float(proj_files[k].get("ts") or 0.0))
            total_bytes -= int(proj_files.pop(victim, {}).get("bytes") or 0)

        missing_paths: list[str] = []
        resolved_files: dict[str, str] = {}
        if has_manifest:
            for p in manifest_order:
                exp_hash = manifest_hash_map[p]
                cached = proj_files.get(p)
                if cached is None:
                    missing_paths.append(p)
                    continue
                cached_hash = str(cached.get("hash") or "")
                if exp_hash and cached_hash and cached_hash != exp_hash and p not in delta_keys:
                    missing_paths.append(p)
                    continue
                cached["ts"] = now_ts
                if exp_hash and not cached_hash:
                    cached["hash"] = exp_hash
                resolved_files[p] = str(cached.get("content") or "")
            for extra_p in delta_keys:
                if extra_p not in resolved_files and extra_p in proj_files:
                    resolved_files[extra_p] = str(proj_files[extra_p].get("content") or "")
        else:
            for p, v in proj_files.items():
                resolved_files[p] = str(v.get("content") or "")

        _GW_WORKSPACE_CACHE[pid] = entry
        _GW_WORKSPACE_CACHE.move_to_end(pid)
        while len(_GW_WORKSPACE_CACHE) > _GW_WORKSPACE_CACHE_MAX_PROJECTS:
            _GW_WORKSPACE_CACHE.popitem(last=False)

    return len(resolved_files), missing_paths, resolved_files


def _hydrate_workspace_state(req_obj: dict[str, Any]) -> dict[str, Any]:
    """Reconstruct `workspace_state.files_content` from `_GW_WORKSPACE_CACHE` + `files_delta`."""
    ws = req_obj.get("workspace_state")
    if not isinstance(ws, dict):
        return req_obj
    ws_pid = str(ws.get("project_id") or "").strip()
    ws_manifest = ws.get("files_manifest") if isinstance(ws.get("files_manifest"), list) else None
    ws_delta = ws.get("files_delta") if isinstance(ws.get("files_delta"), dict) else None
    ws_legacy = ws.get("files_content") if isinstance(ws.get("files_content"), dict) else None
    if ws_manifest is None and ws_delta is None:
        return req_obj

    merged_delta: dict[str, Any] = {}
    if ws_legacy:
        merged_delta.update(ws_legacy)
    if ws_delta:
        merged_delta.update(ws_delta)

    if ws_pid:
        _, _, assembled = _workspace_cache_sync(ws_pid, manifest=ws_manifest, delta=merged_delta or None)
    else:
        assembled = {
            str(k).strip(): str(v)
            for k, v in merged_delta.items()
            if isinstance(k, str) and str(k).strip() and v is not None
        }
    ws_out = dict(ws)
    ws_out["files_content"] = assembled
    out_req = dict(req_obj)
    out_req["workspace_state"] = ws_out
    return out_req


def _upstream_retryable_exceptions(method: str) -> tuple[type[Exception], ...]:
    """Return upstream transport errors safe to retry for the given HTTP method.

    Non-idempotent requests (especially POST inference/generation calls) MUST only
    retry pre-connection failures (`ConnectError`, `ConnectTimeout`). Never retry
    `ReadError` or `RemoteProtocolError` after the request has been sent, to prevent
    duplicate upstream execution and double-billing.
    """
    if str(method or "").strip().upper() in ("GET", "HEAD"):
        return (httpx.ConnectError, httpx.ConnectTimeout, httpx.RemoteProtocolError, httpx.ReadError)
    return (httpx.ConnectError, httpx.ConnectTimeout)


def _extract_client_ip(request: Request) -> str:
    for hdr in ("cf-connecting-ip", "x-real-ip"):
        val = (request.headers.get(hdr) or "").strip()
        if val:
            return val
    xff = (request.headers.get("x-forwarded-for") or "").strip()
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip
    return request.client.host if request.client else ""


async def _auto_discover_cf_account_id(api_key: str, from_email: str = "noreply@zfilm.cc") -> str:
    """Auto-discover Cloudflare Account ID via `/accounts` or `/zones?name=...` when user only fills API Token."""
    tok = str(api_key or "").strip()
    if not tok or tok == "******":
        return ""
    hdrs = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}
    domain = "zfilm.cc"
    if "@" in str(from_email or ""):
        cand_dom = str(from_email).rsplit("@", 1)[-1].strip().lower()
        if cand_dom and "." in cand_dom:
            domain = cand_dom
    try:
        async with httpx.AsyncClient(timeout=8.0) as cli:
            r1 = await cli.get("https://api.cloudflare.com/client/v4/accounts", headers=hdrs)
            if r1.status_code == 200:
                d1 = r1.json()
                res1 = d1.get("result") if isinstance(d1, dict) else None
                if isinstance(res1, list) and res1 and isinstance(res1[0], dict):
                    aid = str(res1[0].get("id") or "").strip()
                    if aid:
                        return aid
            r2 = await cli.get(
                "https://api.cloudflare.com/client/v4/zones",
                params={"name": domain},
                headers=hdrs,
            )
            if r2.status_code == 200:
                d2 = r2.json()
                res2 = d2.get("result") if isinstance(d2, dict) else None
                if isinstance(res2, list) and res2 and isinstance(res2[0], dict):
                    acc = res2[0].get("account")
                    if isinstance(acc, dict):
                        aid2 = str(acc.get("id") or "").strip()
                        if aid2:
                            return aid2
    except Exception:
        pass
    return ""


def _load_env_backup_smtp_cfg(email_cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    """Load domestic/backup SMTP configuration prioritizing DB online config (`email_cfg`), with env fallback."""
    cfg = email_cfg if isinstance(email_cfg, dict) else {}
    host = str(cfg.get("smtp_host") or "").strip() or os.environ.get("ZFILM_SMTP_HOST", "").strip()
    raw_db_port = cfg.get("smtp_port")
    raw_env_port = os.environ.get("ZFILM_SMTP_PORT", "").strip()
    port = 465
    if str(cfg.get("smtp_host") or "").strip() and raw_db_port is not None and str(raw_db_port).strip() != "":
        try:
            port = int(raw_db_port)
        except Exception:
            port = 465
    elif raw_env_port:
        try:
            port = int(raw_env_port)
        except Exception:
            port = 465
    elif raw_db_port is not None and str(raw_db_port).strip() != "":
        try:
            port = int(raw_db_port)
        except Exception:
            port = 465
    if port <= 0 or port > 65535:
        port = 465

    user = str(cfg.get("smtp_user") or "").strip() or os.environ.get("ZFILM_SMTP_USER", "").strip()
    password = (
        str(cfg.get("smtp_pass") or "")
        or os.environ.get("ZFILM_SMTP_PASS", "").strip()
        or os.environ.get("ZFILM_SMTP_PASSWORD", "").strip()
    )
    sender = (
        str(cfg.get("smtp_from") or "").strip()
        or os.environ.get("ZFILM_SMTP_FROM", "").strip()
        or user
        or str(cfg.get("from_email") or "").strip()
    )
    raw_domains = (
        str(cfg.get("smtp_domains") or "").strip()
        or os.environ.get("ZFILM_SMTP_DOMAINS", "").strip()
        or "qq.com,foxmail.com"
    )
    domains = {d.strip().lower() for d in raw_domains.replace("，", ",").replace(";", ",").split(",") if d.strip()}
    configured = bool(host and sender)
    if "enable_smtp_dual_channel" in cfg and cfg.get("enable_smtp_dual_channel") is not None:
        dual_enabled = bool(cfg.get("enable_smtp_dual_channel")) and configured
    else:
        dual_enabled = configured
    return {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "from_email": sender,
        "domains": domains,
        "configured": configured,
        "dual_enabled": dual_enabled,
    }


async def _deliver_raw_email(
    email_cfg: dict[str, Any],
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> tuple[bool, str]:
    """Deliver a system email (OTP or quota-fuse alert) via configured `smtp`, `resend`, or `cloudflare`
    with anti-spam headers, quota telemetry, and automatic domestic/backup SMTP routing & failover."""
    provider = str(email_cfg.get("provider") or "smtp").strip().lower()
    from_email = str(email_cfg.get("from_email") or "").strip() or "noreply@zfilm.cc"
    from_name = str(email_cfg.get("from_name") or "晚上睡不赵 · ZFilm").strip() or "晚上睡不赵 · ZFilm"
    reply_to_addr = str(email_cfg.get("reply_to") or "noreply@zfilm.cc").strip() or "noreply@zfilm.cc"
    entity_ref_id = uuid.uuid4().hex

    async def _send_via_smtp(smtp_conf: dict[str, Any], channel_tag: str = "SMTP") -> tuple[bool, str]:
        host = str(smtp_conf.get("host") or "").strip()
        port = int(smtp_conf.get("port") or 465)
        user = str(smtp_conf.get("user") or "").strip()
        password = str(smtp_conf.get("password") or "")
        sender_addr = str(smtp_conf.get("from_email") or "").strip() or user or from_email
        if not host or not sender_addr:
            return False, "SMTP 配置不完整（缺少主机或发件邮箱）"

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = formataddr((from_name, sender_addr))
        msg["To"] = to_email
        msg["Reply-To"] = reply_to_addr
        msg["X-Entity-Ref-ID"] = entity_ref_id
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")

        def _send_smtp_sync() -> None:
            tls_ctx = ssl.create_default_context()
            if port == 465:
                with smtplib.SMTP_SSL(host, port, timeout=15, context=tls_ctx) as srv:
                    if user and password:
                        srv.login(user, password)
                    srv.send_message(msg)
            else:
                with smtplib.SMTP(host, port, timeout=15) as srv:
                    srv.ehlo()
                    if port != 25 or srv.has_extn("starttls"):
                        srv.starttls(context=tls_ctx)
                        srv.ehlo()
                    if user and password:
                        srv.login(user, password)
                    srv.send_message(msg)

        try:
            await asyncio.to_thread(_send_smtp_sync)
            return True, f"{channel_tag}({host}:{port}) 发送成功 | ref={entity_ref_id[:8]}"
        except Exception as exc:
            return False, f"{channel_tag} 发送失败：{exc}"

    async def _send_via_resend() -> tuple[bool, str, int]:
        api_key = str(email_cfg.get("api_key") or "").strip()
        if not api_key or not from_email:
            return False, "Resend 配置不完整（缺少 API Key 或发件邮箱）", 0
        from_hdr = f"{from_name} <{from_email}>"
        payload = {
            "from": from_hdr,
            "to": [to_email],
            "reply_to": reply_to_addr,
            "headers": {"X-Entity-Ref-ID": entity_ref_id},
            "subject": subject,
            "html": html_body,
            "text": text_body,
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as cli:
                resp = await cli.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload,
                )
            daily_q = str(resp.headers.get("x-resend-daily-quota") or "").strip()
            monthly_q = str(resp.headers.get("x-resend-monthly-quota") or "").strip()
            rl_rem = str(resp.headers.get("ratelimit-remaining") or "").strip()
            meta_parts: list[str] = []
            if daily_q:
                meta_parts.append(f"daily_quota={daily_q}")
            if monthly_q:
                meta_parts.append(f"monthly_quota={monthly_q}")
            if rl_rem:
                meta_parts.append(f"rl_rem={rl_rem}")

            if resp.status_code in (200, 201, 202):
                email_id = ""
                try:
                    rj = resp.json()
                    if isinstance(rj, dict):
                        email_id = str(rj.get("id") or "").strip()
                except Exception:
                    pass
                detail_parts = ["Resend 发送成功"]
                if email_id:
                    detail_parts.append(f"email_id={email_id}")
                detail_parts.extend(meta_parts)
                return True, " | ".join(detail_parts), resp.status_code

            if resp.status_code == 429:
                quota_info = (", ".join(meta_parts)) if meta_parts else "quota_exceeded"
                print(
                    f"[EMAIL][WARN] Resend HTTP 429 quota/rate limit reached ({quota_info}) body={resp.text[:200]}",
                    flush=True,
                )
                return (
                    False,
                    f"邮件通道配额或发送频率已达上限（Resend HTTP 429, {quota_info}），请稍后重试或联系管理员切换备用通道",
                    429,
                )

            extra = f" ({', '.join(meta_parts)})" if meta_parts else ""
            return False, f"Resend HTTP {resp.status_code}{extra}: {resp.text[:200]}", resp.status_code
        except Exception as exc:
            return False, f"Resend 请求失败：{exc}", 0

    async def _send_via_cloudflare() -> tuple[bool, str, int]:
        api_key = str(email_cfg.get("api_key") or "").strip()
        cf_account_id = str(email_cfg.get("cf_account_id") or "").strip()
        cf_from_email = from_email or "noreply@zfilm.cc"
        if not api_key or not cf_account_id:
            return False, "Cloudflare Email 配置不完整（缺少 Account ID 或 API Key）", 0
        url = f"https://api.cloudflare.com/client/v4/accounts/{cf_account_id}/email/sending/send"
        try:
            async with httpx.AsyncClient(timeout=15.0) as cli:
                resp = await cli.post(
                    url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json={
                        "from": {"address": cf_from_email, "name": from_name},
                        "to": to_email,
                        "reply_to": reply_to_addr,
                        "headers": {"X-Entity-Ref-ID": entity_ref_id},
                        "subject": subject,
                        "html": html_body,
                        "text": text_body,
                    },
                )
            if resp.status_code in (200, 201, 202):
                try:
                    rj = resp.json()
                    if isinstance(rj, dict) and rj.get("success") is False:
                        return False, f"Cloudflare Email 返回失败：{rj.get('errors') or resp.text[:200]}", resp.status_code
                except Exception:
                    pass
                return True, f"Cloudflare Email 发送成功 | ref={entity_ref_id[:8]}", resp.status_code
            return False, f"Cloudflare Email HTTP {resp.status_code}: {resp.text[:240]}", resp.status_code
        except Exception as exc:
            return False, f"Cloudflare Email 请求失败：{exc}", 0

    backup_smtp = _load_env_backup_smtp_cfg(email_cfg)
    to_domain = to_email.rsplit("@", 1)[-1].strip().lower() if "@" in str(to_email or "") else ""

    if provider == "smtp":
        direct_smtp = {
            "host": str(email_cfg.get("smtp_host") or "").strip() or backup_smtp["host"],
            "port": int(email_cfg.get("smtp_port") or backup_smtp["port"] or 465),
            "user": str(email_cfg.get("smtp_user") or "").strip() or backup_smtp["user"],
            "password": str(email_cfg.get("smtp_pass") or "") or backup_smtp["password"],
            "from_email": from_email or str(email_cfg.get("smtp_user") or "").strip() or backup_smtp["from_email"],
        }
        return await _send_via_smtp(direct_smtp, channel_tag="SMTP")

    if provider == "resend":
        dual_active = bool(backup_smtp.get("dual_enabled"))
        prefer_smtp = dual_active and (to_domain in backup_smtp["domains"])
        if prefer_smtp:
            ok_s, note_s = await _send_via_smtp(backup_smtp, channel_tag="国内SMTP优先")
            if ok_s:
                return True, note_s
            print(f"[EMAIL][WARN] Domestic SMTP failed for domain={to_domain}, falling back to Resend: {note_s}", flush=True)
            ok_r, note_r, _ = await _send_via_resend()
            if ok_r:
                return True, f"{note_r} [SMTP回退:{note_s[:60]}]"
            return False, f"{note_s}；Resend 回退失败：{note_r}"

        ok_r, note_r, _ = await _send_via_resend()
        if ok_r:
            return True, note_r
        if dual_active:
            print(f"[EMAIL][WARN] Resend failed ({note_r[:120]}), failing over to backup SMTP", flush=True)
            ok_s, note_s = await _send_via_smtp(backup_smtp, channel_tag="备用SMTP容灾")
            if ok_s:
                return True, f"{note_s} [Resend异常:{note_r[:60]}]"
            return False, f"{note_r}；备用SMTP亦失败：{note_s[:100]}"
        return False, note_r

    if provider == "cloudflare":
        dual_active = bool(backup_smtp.get("dual_enabled"))
        prefer_smtp = dual_active and (to_domain in backup_smtp["domains"])
        if prefer_smtp:
            ok_s, note_s = await _send_via_smtp(backup_smtp, channel_tag="国内SMTP优先")
            if ok_s:
                return True, note_s
        ok_c, note_c, _ = await _send_via_cloudflare()
        if ok_c:
            return True, note_c
        if dual_active and not prefer_smtp:
            ok_s, note_s = await _send_via_smtp(backup_smtp, channel_tag="备用SMTP容灾")
            if ok_s:
                return True, f"{note_s} [CF异常:{note_c[:60]}]"
            return False, f"{note_c}；备用SMTP亦失败：{note_s[:100]}"
        return False, note_c

    return False, f"不支持的邮件发信通道：{provider}"


async def _deliver_email_otp(
    email_cfg: dict[str, Any],
    to_email: str,
    code_6digit: str,
    purpose: str = "register",
) -> tuple[bool, str]:
    norm_purpose = str(purpose or "").strip().lower()
    purpose_short_map = {
        "register": "注册",
        "bind": "邮箱绑定",
        "test": "通道测试",
    }
    purpose_label_map = {
        "register": "新账号注册验证",
        "bind": "安全邮箱绑定验证",
        "test": "发信通道连通性测试",
    }
    purpose_short = purpose_short_map.get(norm_purpose, "安全")
    purpose_label = purpose_label_map.get(norm_purpose, "安全操作验证")
    subject = f"【晚上睡不赵 · ZFilm】{purpose_short}验证码 {code_6digit}（15分钟内有效）"
    text_body = (
        f"晚上睡不赵 · ZFilm 制片工坊\n\n"
        f"您正在进行「{purpose_label}」，您的 6 位验证码为：\n\n"
        f"    {code_6digit}\n\n"
        f"验证码 15 分钟内有效，请勿转发或泄露给他人。若非本人操作，请忽略此邮件。\n"
    )
    html_body = (
        "<div style=\"background:#f6f8fa;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'PingFang SC','Microsoft YaHei',sans-serif;color:#111827;\">"
        "<div style=\"max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;padding:24px;\">"
        "<div style=\"font-size:15px;font-weight:700;color:#111827;margin-bottom:4px;\">晚上睡不赵 · ZFilm 制片工坊</div>"
        f"<div style=\"font-size:12px;color:#6b7280;margin-bottom:18px;\">{html.escape(purpose_label)}</div>"
        "<p style=\"margin:0 0 14px;font-size:14px;line-height:1.6;color:#374151;\">您好，请输入下方 6 位验证码完成验证：</p>"
        "<div style=\"margin:16px 0;padding:14px;text-align:center;background:#f9fafb;border:1px solid #d1d5db;border-radius:8px;\">"
        f"<span style=\"font-size:28px;font-weight:700;letter-spacing:6px;color:#111827;font-family:'SFMono-Regular',Consolas,monospace;\">{html.escape(code_6digit)}</span>"
        "</div>"
        "<p style=\"margin:0;font-size:12px;line-height:1.6;color:#6b7280;\">验证码 <strong>15 分钟内有效</strong>，请勿向他人泄露。若非您本人操作，请忽略此邮件。</p>"
        "</div>"
        "</div>"
    )
    return await _deliver_raw_email(
        email_cfg,
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )


async def _deliver_quota_fuse_alert_email(
    email_cfg: dict[str, Any],
    to_email: str,
    alert_ctx: dict[str, Any],
    *,
    is_test: bool = False,
) -> tuple[bool, str]:
    """Send structured quota circuit-breaker maintenance alert email specifying WHICH exact pool(s) ran low."""
    from datetime import datetime as _dt, timedelta as _td, timezone as _tz

    now_u8 = (_dt.now(_tz.utc) + _td(hours=8)).strftime("%Y-%m-%d %H:%M:%S (UTC+8)")
    fused_pools: list[dict[str, Any]] = list(alert_ctx.get("fused_pools") or alert_ctx.get("new_pools") or [])
    all_pools: list[dict[str, Any]] = list(alert_ctx.get("all_pools") or [])
    if is_test and not fused_pools:
        fused_pools = [
            {
                "pool_key": "test_probe",
                "pool_label": "【告警演练测试】三大算力池当前均正常（未实际触发熔断）",
                "remaining_usd": None,
                "floor_usd": 0.0,
                "reason": "管理员在后台手动点击发送了熔断告警连通性测试邮件",
            }
        ]
    short_names = "、".join(str(p.get("pool_label") or p.get("pool_key") or "未知模块").split("（")[0] for p in fused_pools) or "额度保护"
    prefix = "🔔【ZFilm 熔断告警演练】" if is_test else "🚨【ZFilm 额度熔断告警】站点已自动进入全面维护"
    subject = f"{prefix}（{short_names}）"

    fused_text_lines: list[str] = []
    fused_html_items: list[str] = []
    for p in fused_pools:
        lbl = str(p.get("pool_label") or p.get("pool_key") or "算力模块")
        api_b = str(p.get("api_base") or "")
        mods_s = " / ".join(str(x) for x in (p.get("models") or [])[:3])
        st_s = str(p.get("status_text") or "🔴 上游额度已耗尽")
        rsn = str(p.get("reason") or "上游接口返回余额不足")
        fused_text_lines.append(
            f"  - {lbl}\n"
            f"    API 接口：{api_b} | 绑定模型：{mods_s}\n"
            f"    上游实测：{st_s} — {rsn}"
        )
        fused_html_items.append(
            "<div style=\"margin-bottom:10px;padding:12px 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;\">"
            f"<div style=\"font-size:14px;font-weight:700;color:#991B1B;margin-bottom:4px;\">⚠️ {html.escape(lbl)}</div>"
            f"<div style=\"font-size:12.4px;color:#7F1D1D;line-height:1.6;\">"
            f"API 接口：<code style=\"background:#FEE2E2;padding:1px 5px;border-radius:4px;\">{html.escape(api_b)}</code><br/>"
            f"绑定模型：{html.escape(mods_s)}<br/>"
            f"上游实测：<strong>{html.escape(st_s)}</strong>（{html.escape(rsn)}）</div>"
            "</div>"
        )

    pool_text_lines: list[str] = []
    pool_html_rows: list[str] = []
    for p in all_pools:
        lbl = str(p.get("pool_label") or p.get("pool_key") or "").split("（")[0]
        api_b = str(p.get("api_base") or "--")
        mods_s = " · ".join(str(x).split(" (")[0] for x in (p.get("models") or [])[:3])
        st_txt = str(p.get("status_text") or ("🔴 已耗尽" if p.get("fused") else "🟢 正常"))
        is_f = bool(p.get("fused"))
        is_sb = bool(p.get("is_standby_exempt"))
        pool_text_lines.append(f"  * {lbl} [{api_b}] ({mods_s}) -> {st_txt}")
        badge_color = "#DC2626" if is_f else ("#2563EB" if is_sb else "#059669")
        pool_html_rows.append(
            "<tr>"
            f"<td style=\"padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12.4px;color:#111827;font-weight:600;\">{html.escape(lbl)}</td>"
            f"<td style=\"padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12px;font-family:Consolas,monospace;color:#374151;\">{html.escape(api_b)}<br/><span style=\"color:#6B7280;font-family:sans-serif;\">{html.escape(mods_s)}</span></td>"
            f"<td style=\"padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12.4px;font-weight:700;color:{badge_color};\">{html.escape(st_txt)}</td>"
            "</tr>"
        )

    action_desc = (
        "（本封为演练测试邮件，站点状态以实际探针为准。）"
        if is_test
        else "全站现已自动切换至「系统维护升级页面」，并临时拒绝所有用户登录、注册、验证码获取与生成请求，避免用户反复尝试失败。"
    )
    text_body = (
        f"晚上睡不赵 · ZFilm 上游额度自动巡检与熔断中心\n"
        f"时间：{now_u8}\n\n"
        f"{action_desc}\n\n"
        f"【触发熔断的 API 通道】\n" + "\n".join(fused_text_lines) + "\n\n"
        f"【全站 API 与绑定模型实时状态表】\n" + ("\n".join(pool_text_lines) or "  （暂无快照）") + "\n\n"
        f"【公开维护页展示信息】\n"
        f"  - 站长微信：{ZFilmAdminStore.PUBLIC_WECHAT_ID}\n"
        f"  - GitHub 开源仓库：{ZFilmAdminStore.PUBLIC_GITHUB_URL}\n\n"
        f"【自动恢复说明】\n"
        f"  系统采用上游真实状态自动同步，无需手工计算余额。当您在对应上游 API 平台完成充值后，系统自动探针（或访问 https://zfilm.cc/admin 点击「立即同步上游真实状态」）检测到恢复可用即 0 秒自动解除维护开放登录。\n"
    )
    html_body = (
        "<div style=\"background:#F3F4F6;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'PingFang SC','Microsoft YaHei',sans-serif;color:#111827;\">"
        "<div style=\"max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,0.06);\">"
        f"<div style=\"background:{'#1E3A8A' if is_test else '#991B1B'};color:#FFFFFF;padding:16px 22px;\">"
        f"<div style=\"font-size:16px;font-weight:700;\">{'🔔 ZFilm 上游 API 额度告警通道测试' if is_test else '🚨 ZFilm 上游 API 额度耗尽 · 全站已自动进入维护'}</div>"
        f"<div style=\"font-size:12px;opacity:0.88;margin-top:3px;\">触发时间：{html.escape(now_u8)}</div>"
        "</div>"
        "<div style=\"padding:20px 22px;\">"
        f"<p style=\"margin:0 0 14px;font-size:13.5px;line-height:1.65;color:#374151;\">{html.escape(action_desc)}</p>"
        "<div style=\"font-size:13px;font-weight:700;color:#111827;margin-bottom:8px;\">一、触发熔断的 API 通道</div>"
        + "".join(fused_html_items)
        + "<div style=\"font-size:13px;font-weight:700;color:#111827;margin:16px 0 8px;\">二、全站 API 与模型上游实测快照</div>"
        "<table style=\"width:100%;border-collapse:collapse;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;\">"
        "<thead><tr style=\"background:#F9FAFB;\">"
        "<th style=\"text-align:left;padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12px;color:#4B5563;\">业务通道</th>"
        "<th style=\"text-align:left;padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12px;color:#4B5563;\">API 接口 &amp; 绑定模型</th>"
        "<th style=\"text-align:left;padding:8px 10px;border-bottom:1px solid #E5E7EB;font-size:12px;color:#4B5563;\">上游实测状态</th>"
        "</tr></thead><tbody>"
        + "".join(pool_html_rows)
        + "</tbody></table>"
        "<div style=\"margin-top:16px;padding:12px 14px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;font-size:12.5px;color:#1E3A8A;line-height:1.6;\">"
        "<strong>三、上游充值即自动恢复：</strong>无需手动填写美金余额。在上游平台补充额度后，自动探针（或在 <code>/admin</code> 点击<strong>「立即同步上游真实状态」</strong>）实测通过即自动解除全站维护。<br/>"
        f"公开维护页已展示微信 <code>{html.escape(ZFilmAdminStore.PUBLIC_WECHAT_ID)}</code> 与开源仓库 <a href=\"{html.escape(ZFilmAdminStore.PUBLIC_GITHUB_URL)}\" style=\"color:#1D4ED8;\">{html.escape(ZFilmAdminStore.PUBLIC_GITHUB_URL)}</a>。"
        "</div>"
        "</div></div></div>"
    )
    return await _deliver_raw_email(
        email_cfg,
        to_email=to_email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )


_STATIC_RAM_LOCK = threading.Lock()
_STATIC_RAM_CACHE: OrderedDict[str, dict[str, Any]] = OrderedDict()
_STATIC_RAM_CACHE_MAX_ITEMS = 128
_HTML_RAM_CACHE_MAX_ITEMS = 32
_STATIC_GZIP_LEVEL = 9
_NO_GZIP_EXTS = frozenset({
    ".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".ico",
    ".woff2", ".woff", ".ttf", ".otf", ".mp4", ".webm", ".zip",
})
_PUBLIC_ASSET_MIME_MAP: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
}
_PREWARM_HTML_FILENAMES: tuple[str, ...] = (
    "zfilm_showcase_ui.html",
    "zfilm_web_ui.html",
    "zfilm_admin_ui.html",
)
_PREWARM_ASSET_EXTS = frozenset({
    ".js", ".mjs", ".css", ".svg", ".woff2", ".webp", ".png", ".jpg", ".jpeg",
})
_SAFE_ASSET_FILENAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_WIN_RESERVED_DEVICE_STEMS = frozenset({
    "CON", "PRN", "AUX", "NUL",
    *(f"COM{i}" for i in range(1, 10)),
    *(f"LPT{i}" for i in range(1, 10)),
})


def _read_file_ram_cached(fp: Path, *, allow_gzip: bool = True) -> dict[str, Any]:
    """Read and pre-compress static file into `_STATIC_RAM_CACHE` keyed by `(mtime_ns, size)` with strong ETag."""
    st = fp.stat()
    fp_str = str(fp)
    key = os.path.normcase(fp_str if os.path.isabs(fp_str) else os.path.abspath(fp_str))
    sig = (st.st_mtime_ns, st.st_size)
    with _STATIC_RAM_LOCK:
        hit = _STATIC_RAM_CACHE.get(key)
        if hit is not None and hit["sig"] == sig:
            _STATIC_RAM_CACHE.move_to_end(key)
            if (not allow_gzip) or hit.get("gz_checked"):
                return hit

    if hit is not None and hit["sig"] == sig:
        raw = hit["raw"]
        etag = hit["etag"]
    else:
        raw = fp.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()[:20]
        etag = f'"{digest}"'

    if allow_gzip:
        gz = gzip.compress(raw, compresslevel=_STATIC_GZIP_LEVEL) if len(raw) >= 256 else None
        if gz is not None and len(gz) >= len(raw):
            gz = None
        etag_gz = f'"{etag[1:-1]}-gz"' if gz is not None else None
        gz_checked = True
    else:
        gz = None
        etag_gz = None
        gz_checked = False

    entry = {
        "sig": sig,
        "raw": raw,
        "gz": gz,
        "etag": etag,
        "etag_gz": etag_gz,
        "gz_checked": gz_checked,
    }
    with _STATIC_RAM_LOCK:
        _STATIC_RAM_CACHE[key] = entry
        _STATIC_RAM_CACHE.move_to_end(key)
        while len(_STATIC_RAM_CACHE) > _STATIC_RAM_CACHE_MAX_ITEMS:
            _STATIC_RAM_CACHE.popitem(last=False)
    return entry


def _if_none_match_hit(inm_header: str, *, active_etag: str, raw_etag: str, gz_etag: str | None = None) -> bool:
    """RFC 9110 `If-None-Match` matcher supporting strong ETags, multi-value lists, `*`, and `-gz` variants."""
    raw_inm = (inm_header or "").strip()
    if not raw_inm:
        return False
    if raw_inm == "*":
        return True
    valid_tags = {active_etag, raw_etag}
    if gz_etag:
        valid_tags.add(gz_etag)
    base_core = raw_etag.strip('"')
    for token in raw_inm.split(","):
        cand = token.strip()
        if not cand:
            continue
        if cand.startswith(("W/", "w/")):
            cand = cand[2:].strip()
        if cand in valid_tags:
            return True
        cand_core = cand.strip('"')
        if cand_core.endswith("-gz") and cand_core[:-3] == base_core:
            return True
        if cand_core == base_core:
            return True
    return False


def _prewarm_static_ram_cache(
    render_html_fn: Any | None = None,
    *,
    base_dir: Path = HERE,
) -> dict[str, Any]:
    """Preload `zfilm_showcase_ui.html`, `zfilm_web_ui.html`, `zfilm_admin_ui.html` and `assets/*.{js,woff2,webp,...}`
    into `_STATIC_RAM_CACHE` (and optionally pre-render HTML entries) so Visitor #1 enjoys `<1ms` zero-disk-I/O responses.
    """
    t0 = time.perf_counter()
    warmed_files = 0
    rendered_html = 0
    total_raw_bytes = 0

    for html_name in _PREWARM_HTML_FILENAMES:
        html_fp = base_dir / html_name
        if html_fp.is_file():
            with contextlib.suppress(Exception):
                ent = _read_file_ram_cached(html_fp, allow_gzip=True)
                warmed_files += 1
                total_raw_bytes += len(ent["raw"])

    assets_root = (base_dir / "assets").resolve()
    if assets_root.is_dir():
        with contextlib.suppress(Exception):
            for fp in sorted(assets_root.iterdir(), key=lambda p: p.name):
                if fp.name.startswith(".") or not fp.is_file():
                    continue
                with contextlib.suppress(Exception):
                    resolved_fp = fp.resolve()
                    resolved_fp.relative_to(assets_root)
                    ext = resolved_fp.suffix.lower()
                    if ext in _PREWARM_ASSET_EXTS:
                        ent = _read_file_ram_cached(resolved_fp, allow_gzip=(ext not in _NO_GZIP_EXTS))
                        warmed_files += 1
                        total_raw_bytes += len(ent["raw"])

    if callable(render_html_fn):
        for html_name in ("zfilm_showcase_ui.html", "zfilm_web_ui.html"):
            html_fp = base_dir / html_name
            if html_fp.is_file():
                with contextlib.suppress(Exception):
                    render_html_fn(html_fp, studio_redirected=False, allow_alert_dispatch=False)
                    rendered_html += 1

    return {
        "ok": True,
        "warmed_files": warmed_files,
        "rendered_html": rendered_html,
        "cached_entries": len(_STATIC_RAM_CACHE),
        "total_raw_bytes": total_raw_bytes,
        "elapsed_ms": round((time.perf_counter() - t0) * 1000.0, 2),
    }


def create_audit_gateway_app(db_path: str | Path | None = None, upstream: str = UPSTREAM_URL) -> FastAPI:
    env_db = os.environ.get("ZFILM_DB_PATH", "").strip()
    resolved_db = Path(db_path) if db_path else (Path(env_db) if env_db else (Path(WORK_DIR) / "zfilm_admin.db"))
    flywheel_work_dir = resolved_db.parent
    store = ZFilmAdminStore(db_path=resolved_db)
    active_admin_token = _load_admin_token()
    admin_ui_path = HERE / "zfilm_admin_ui.html"
    _flywheel_state = {"initial_backfill_done": False, "last_synced_log_id": -1}

    def _run_flywheel_backfill_sync() -> dict[str, Any]:
        res = backfill_from_sqlite_dbs(flywheel_work_dir)
        _flywheel_state["initial_backfill_done"] = True
        with contextlib.suppress(Exception):
            _flywheel_state["last_synced_log_id"] = store.max_log_id()
        return res

    def _bg_startup_backfill() -> None:
        with contextlib.suppress(Exception):
            _run_flywheel_backfill_sync()

    threading.Thread(target=_bg_startup_backfill, daemon=True).start()

    _http_pool_state: dict[str, httpx.AsyncClient | None] = {"upstream": None}
    _upstream_health_cache: dict[str, Any] = {"ts": 0.0, "active": 0}
    _backend_synced_projects: set[str] = set()

    @contextlib.asynccontextmanager
    async def _gw_lifespan(_app: FastAPI) -> AsyncIterator[None]:
        limits = httpx.Limits(max_keepalive_connections=30, max_connections=100)
        stop_evt = asyncio.Event()

        async def _maintenance_alert_watchdog() -> None:
            while not stop_evt.is_set():
                try:
                    await _sync_upstream_probes(force=False)
                    await _maybe_dispatch_quota_fuse_alert()
                except Exception:
                    pass
                try:
                    await asyncio.wait_for(stop_evt.wait(), timeout=60.0)
                except asyncio.TimeoutError:
                    continue

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(connect=10.0, read=1800.0, write=300.0, pool=30.0),
            limits=limits,
        ) as cli:
            _http_pool_state["upstream"] = cli
            prewarm_task = asyncio.create_task(asyncio.to_thread(_app_prewarm_static_ram_cache))
            wd_task = asyncio.create_task(_maintenance_alert_watchdog())
            try:
                yield
            finally:
                stop_evt.set()
                prewarm_task.cancel()
                wd_task.cancel()
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await prewarm_task
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await wd_task
                _http_pool_state["upstream"] = None

    def _acquire_upstream_client(timeout: httpx.Timeout | float | None = None) -> tuple[httpx.AsyncClient, bool]:
        shared = _http_pool_state.get("upstream")
        if shared is not None and not shared.is_closed:
            return shared, False
        eff_to = timeout if timeout is not None else httpx.Timeout(connect=10.0, read=1800.0, write=300.0, pool=30.0)
        return httpx.AsyncClient(timeout=eff_to), True

    async def _get_cached_upstream_active_requests() -> int:
        now_t = time.time()
        if now_t - float(_upstream_health_cache["ts"]) < 3.0:
            return int(_upstream_health_cache["active"])
        cli, owns = _acquire_upstream_client(timeout=0.6)
        try:
            hr = await cli.get(f"{upstream}/health", timeout=0.6)
            if hr.status_code == 200:
                hc = (hr.json().get("counters") or {})
                act = int(hc.get("active_requests", 0))
                _upstream_health_cache["ts"] = now_t
                _upstream_health_cache["active"] = act
                return act
        except Exception:
            _upstream_health_cache["ts"] = now_t
        finally:
            if owns:
                await cli.aclose()
        return int(_upstream_health_cache["active"])

    app = FastAPI(
        title="ZFilm v12.0 Zero-Downtime Gateway",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=_gw_lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    async def verify_admin(request: Request) -> dict[str, Any]:
        supplied = _extract_admin_credential(request)
        if supplied.startswith("zf_adm_"):
            sess = store.validate_admin_session(supplied)
            if sess:
                request.state.admin_session = sess
                return sess
            raise HTTPException(status_code=401, detail="管理员会话已失效或权限不足，请重新登录")
        if (
            supplied
            and active_admin_token
            and _is_true_localhost_direct(request)
            and secrets.compare_digest(supplied, active_admin_token)
        ):
            ops_ctx: dict[str, Any] = {
                "admin": {
                    "id": 0,
                    "username": "localhost-ops",
                    "nickname": "Localhost Ops",
                    "display_name": "Localhost Ops",
                    "email": "",
                    "role": "admin",
                    "status": "active",
                },
                "expires_at": "",
                "session_token": "",
            }
            request.state.admin_session = ops_ctx
            return ops_ctx
        raise HTTPException(status_code=401, detail="请使用管理员账号登录后台")

    async def _call_upstream_admin(method: str, sub_path: str, raw_body: bytes = b"") -> httpx.Response:
        client, owns = _acquire_upstream_client(timeout=30.0)
        try:
            headers = {"Content-Type": "application/json"}
            if active_admin_token:
                headers["X-ZFilm-Admin"] = active_admin_token
            return await client.request(
                method,
                f"{upstream}{sub_path}",
                content=raw_body,
                headers=headers,
                timeout=30.0,
            )
        finally:
            if owns:
                await client.aclose()

    _last_img_probe: dict[str, Any] = {"ts": 0.0, "val": None}

    async def _sync_upstream_probes(force: bool = False) -> dict[str, Any] | None:
        """Pull real upstream availability/quota probes from backend `:8000` into shared SQLite state."""
        try:
            r = await _call_upstream_admin("GET", f"/admin-api/upstream-probes?force={1 if force else 0}")
            if r.status_code == 200:
                rj = r.json()
                probes = rj.get("upstream_probes")
                if isinstance(probes, dict):
                    store.save_upstream_probes(probes)
                    _invalidate_maint_ram_cache()
                    return probes
        except Exception:
            pass
        return None

    async def _maybe_dispatch_quota_fuse_alert() -> None:
        """Atomically check if any quota pool newly entered circuit-breaker state and email admin once."""
        should_send, alert_ctx = store.claim_maintenance_alert_dispatch(upstream_image_probe=_last_img_probe.get("val"))
        if not should_send or not alert_ctx:
            return
        pool_keys = [str(p.get("pool_key") or "") for p in (alert_ctx.get("new_pools") or []) if p.get("pool_key")]
        to_email = str(alert_ctx.get("alert_email") or "").strip().lower()
        if not to_email:
            store.complete_maintenance_alert_dispatch(
                sent_ok=False,
                pool_keys=pool_keys,
                to_email="",
                note="未配置告警收件邮箱（请在 /admin 邮件配置中填写熔断告警收件邮箱）",
            )
            return
        email_cfg = store.get_email_settings(mask_secrets=False)
        backup_smtp_ready = _load_env_backup_smtp_cfg(email_cfg).get("configured", False)
        if not email_cfg.get("is_configured") and not backup_smtp_ready:
            print(
                f"[MAINTENANCE][ALERT] Quota fuse triggered for {pool_keys} -> {to_email} (email channel unconfigured)",
                flush=True,
            )
            store.complete_maintenance_alert_dispatch(
                sent_ok=False,
                pool_keys=pool_keys,
                to_email=to_email,
                note="系统发信通道尚未配置，无法发出熔断告警邮件",
            )
            return
        try:
            ok_send, note = await _deliver_quota_fuse_alert_email(email_cfg, to_email, alert_ctx, is_test=False)
        except Exception as exc:
            ok_send, note = False, f"告警邮件发送异常：{exc}"
        print(f"[MAINTENANCE][ALERT] to={to_email} pools={pool_keys} ok={ok_send} note={note}", flush=True)
        store.complete_maintenance_alert_dispatch(
            sent_ok=ok_send,
            pool_keys=pool_keys,
            to_email=to_email,
            note=note,
        )

    _static_ram_lock = _STATIC_RAM_LOCK
    _static_ram_cache = _STATIC_RAM_CACHE
    _html_ram_cache: OrderedDict[str, dict[str, Any]] = OrderedDict()
    _assets_dir_resolved = (HERE / "assets").resolve()
    _maint_ram_cache: dict[str, Any] = {"probe_id": None, "utc_yday": -1, "ts": 0.0, "snap": None, "pub_json": ""}

    def _serialize_maint_pub_json(snap: dict[str, Any]) -> str:
        return json.dumps(snap["public"], ensure_ascii=False, sort_keys=True).replace("</", "<\\/")

    def _invalidate_maint_ram_cache(new_snap: dict[str, Any] | None = None) -> None:
        with _static_ram_lock:
            if new_snap is not None:
                _maint_ram_cache["probe_id"] = id(_last_img_probe.get("val"))
                _maint_ram_cache["utc_yday"] = time.gmtime().tm_yday
                _maint_ram_cache["ts"] = time.monotonic()
                _maint_ram_cache["snap"] = new_snap
                _maint_ram_cache["pub_json"] = _serialize_maint_pub_json(new_snap)
            else:
                _maint_ram_cache["ts"] = 0.0
                _maint_ram_cache["snap"] = None
                _maint_ram_cache["pub_json"] = ""

    def _get_fast_site_maintenance(*, force_refresh: bool = False) -> dict[str, Any]:
        now_t = time.monotonic()
        probe_val = _last_img_probe.get("val")
        cur_yday = time.gmtime().tm_yday
        if not force_refresh:
            with _static_ram_lock:
                cached_snap = _maint_ram_cache.get("snap")
                if (
                    cached_snap is not None
                    and _maint_ram_cache.get("probe_id") == id(probe_val)
                    and _maint_ram_cache.get("utc_yday") == cur_yday
                    and (now_t - float(_maint_ram_cache.get("ts") or 0.0)) < 5.0
                ):
                    return cached_snap
        snap = store.evaluate_site_maintenance(upstream_image_probe=probe_val)
        pub_j = _serialize_maint_pub_json(snap)
        with _static_ram_lock:
            _maint_ram_cache["probe_id"] = id(probe_val)
            _maint_ram_cache["utc_yday"] = cur_yday
            _maint_ram_cache["ts"] = time.monotonic()
            _maint_ram_cache["snap"] = snap
            _maint_ram_cache["pub_json"] = pub_j
        return snap

    def _make_fast_cached_response(
        request: Request,
        *,
        raw: bytes,
        gz: bytes | None,
        etag: str,
        etag_gz: str | None = None,
        media_type: str,
        cache_control: str,
        extra_headers: dict[str, str] | None = None,
    ) -> Response:
        ae = (request.headers.get("accept-encoding") or "").lower()
        use_gzip = gz is not None and "gzip" in ae
        eff_gz_etag = etag_gz or (f'"{etag.strip(chr(34))}-gz"' if gz is not None else None)
        active_etag = (eff_gz_etag or etag) if use_gzip else etag
        inm = (request.headers.get("if-none-match") or "").strip()
        hdrs: dict[str, str] = {
            "Cache-Control": cache_control,
            "ETag": active_etag,
            "Vary": "Accept-Encoding",
            "X-Content-Type-Options": "nosniff",
        }
        if extra_headers:
            hdrs.update(extra_headers)
        if inm and _if_none_match_hit(inm, active_etag=active_etag, raw_etag=etag, gz_etag=eff_gz_etag):
            return Response(status_code=304, headers=hdrs)
        is_head = request.method.upper() == "HEAD"
        if use_gzip:
            hdrs["Content-Encoding"] = "gzip"
            return Response(content=b"" if is_head else gz, status_code=200, media_type=media_type, headers=hdrs)
        return Response(content=b"" if is_head else raw, status_code=200, media_type=media_type, headers=hdrs)

    def _render_web_ui_cached_entry(
        html_fp: Path,
        *,
        studio_redirected: bool = False,
        allow_alert_dispatch: bool = True,
        maint_snap: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        base_entry = _read_file_ram_cached(html_fp, allow_gzip=False)
        snap = maint_snap if maint_snap is not None else _get_fast_site_maintenance()
        if allow_alert_dispatch and snap["admin"].get("quota_fuse_active"):
            with contextlib.suppress(Exception):
                asyncio.get_running_loop().create_task(_maybe_dispatch_quota_fuse_alert())
        with _static_ram_lock:
            cached_pub_j = _maint_ram_cache.get("pub_json") if _maint_ram_cache.get("snap") is snap else ""
        pub_json = cached_pub_j or _serialize_maint_pub_json(snap)
        fp_str = str(html_fp)
        norm_fp = os.path.normcase(fp_str if os.path.isabs(fp_str) else os.path.abspath(fp_str))
        cache_k = f"{norm_fp}|{base_entry['sig'][0]}|{base_entry['sig'][1]}|{int(studio_redirected)}|{pub_json}"
        with _static_ram_lock:
            hit = _html_ram_cache.get(cache_k)
            if hit is not None:
                _html_ram_cache.move_to_end(cache_k)
                return hit
        raw_html = base_entry["raw"].decode("utf-8")
        redir_js = "window.__ZFILM_STUDIO_REDIRECTED__ = true;" if studio_redirected else ""
        boot_tag = f"<script>window.__ZFILM_MAINTENANCE__ = {pub_json};{redir_js}</script>\n</head>"
        rendered = raw_html.replace("</head>", boot_tag, 1) if "</head>" in raw_html else raw_html
        raw_b = rendered.encode("utf-8")
        gz_b = gzip.compress(raw_b, compresslevel=_STATIC_GZIP_LEVEL)
        digest = hashlib.sha256(raw_b).hexdigest()[:20]
        etag = f'"{digest}"'
        etag_gz = f'"{digest}-gz"'
        out = {"raw": raw_b, "gz": gz_b, "etag": etag, "etag_gz": etag_gz}
        with _static_ram_lock:
            _html_ram_cache[cache_k] = out
            _html_ram_cache.move_to_end(cache_k)
            while len(_html_ram_cache) > _HTML_RAM_CACHE_MAX_ITEMS:
                _html_ram_cache.popitem(last=False)
        return out

    def _app_prewarm_static_ram_cache() -> dict[str, Any]:
        _get_fast_site_maintenance(force_refresh=True)
        return _prewarm_static_ram_cache(render_html_fn=_render_web_ui_cached_entry, base_dir=HERE)

    app.state.static_ram_cache = _static_ram_cache
    app.state.html_ram_cache = _html_ram_cache
    app.state.prewarm_static_ram_cache = _app_prewarm_static_ram_cache
    app.state.invalidate_maintenance_cache = _invalidate_maint_ram_cache

    _MAINT_EXEMPT_EXACT_PATHS = frozenset({
        "/",
        "/studio",
        "/admin",
        "/health",
        "/favicon.ico",
        "/web-api/maintenance",
        "/web-api/auth/me",
        "/web-api/auth/logout",
    })

    class _FullSiteMaintenanceASGIMiddleware:
        """Pure zero-overhead ASGI maintenance guard (avoids BaseHTTPMiddleware TaskGroup/stream copies)."""

        def __init__(self, inner_app: Any) -> None:
            self.app = inner_app

        async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
            if scope.get("type") != "http":
                await self.app(scope, receive, send)
                return
            method_u = str(scope.get("method") or "GET").upper()
            path = str(scope.get("path") or "/")
            if (
                method_u == "OPTIONS"
                or path in _MAINT_EXEMPT_EXACT_PATHS
                or path.startswith("/assets/")
                or path.startswith("/admin-api/")
                or path.startswith("/web-api/download-skill/")
            ):
                await self.app(scope, receive, send)
                return

            snap = _get_fast_site_maintenance()
            if snap["admin"].get("quota_fuse_active"):
                asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
            pub = snap["public"]
            if pub.get("active"):
                detail_msg = (
                    f"{pub.get('public_title') or '系统维护中'}：{pub.get('public_message') or '当前暂停登录与创作服务。'}"
                    f"（站长微信：{pub.get('wechat_id')} ｜ GitHub 开源地址：{pub.get('github_url')}）"
                )
                payload_503: dict[str, Any] = {
                    "ok": False,
                    "detail": detail_msg,
                    "message": detail_msg,
                    "maintenance": pub,
                }
                if path.startswith("/v1/"):
                    payload_503["error"] = {"message": detail_msg, "type": "zfilm_maintenance"}
                elif path == "/mcp":
                    payload_503["jsonrpc"] = "2.0"
                    payload_503["id"] = None
                    payload_503["error"] = {"code": -32053, "message": detail_msg}
                resp_503 = JSONResponse(
                    payload_503,
                    status_code=503,
                    headers={"Cache-Control": "no-store", "X-ZFilm-Maintenance": "1"},
                )
                await resp_503(scope, receive, send)
                return

            async def _send_with_402_probe(message: dict[str, Any]) -> None:
                if message.get("type") == "http.response.start" and message.get("status") == 402:
                    asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
                await send(message)

            await self.app(scope, receive, _send_with_402_probe)

    app.add_middleware(_FullSiteMaintenanceASGIMiddleware)

    async def _fetch_upstream_image_probe(force: bool = False) -> dict[str, Any] | None:
        now_t = time.time()
        if (not force) and (_last_img_probe["val"] is not None) and (now_t - float(_last_img_probe["ts"]) < 30.0):
            return _last_img_probe["val"]
        sub_p = "/admin-api/overview?force_image_probe=1" if force else "/admin-api/overview"
        try:
            r = await _call_upstream_admin("GET", sub_p)
            if r.status_code == 200:
                payload = r.json()
                up_p = payload.get("image_upstream_probe") or (
                    ((payload.get("billing") or {}).get("image_stats") or {}).get("upstream_balance")
                )
                if isinstance(up_p, dict):
                    _last_img_probe["ts"] = time.time()
                    _last_img_probe["val"] = up_p
                    return up_p
        except Exception:
            pass
        return _last_img_probe["val"]

    @app.get("/v1/models")
    async def list_v51_models(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"] or auth_info["auth_type"] not in ("session", "personal_key", "api_key"):
            msg = auth_info.get("error") or "Missing API key"
            return JSONResponse(status_code=401, content={"error": {"message": msg, "type": "zfilm_auth_error"}})
        now_ts = int(time.time())
        return JSONResponse({
            "object": "list",
            "data": [
                {"id": m["id"], "object": "model", "created": now_ts, "owned_by": "ZFilm", "description": m["description"]}
                for m in PUBLIC_MODEL_ALIASES
            ],
        })

    _health_grace_state = {"last_ok_ts": time.time()}

    @app.get("/health")
    async def public_minimal_health() -> JSONResponse:
        maint_pub = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))["public"]
        if maint_pub.get("active"):
            return JSONResponse(
                {"status": "maintenance", "reason": maint_pub.get("reason_type") or "maintenance", "service": "ZFilm"},
                status_code=200,
            )
        client, owns = _acquire_upstream_client(timeout=2.5)
        try:
            r = await client.get(f"{upstream}/health", timeout=2.5)
            if r.status_code == 200:
                _health_grace_state["last_ok_ts"] = time.time()
                with contextlib.suppress(Exception):
                    hc = (r.json().get("counters") or {})
                    _upstream_health_cache["ts"] = time.time()
                    _upstream_health_cache["active"] = int(hc.get("active_requests", 0))
                return JSONResponse({"status": "ok", "service": "ZFilm"}, status_code=200)
        except Exception:
            pass
        finally:
            if owns:
                await client.aclose()
        if time.time() - _health_grace_state["last_ok_ts"] <= 75.0:
            return JSONResponse({"status": "ok", "service": "ZFilm"}, status_code=200)
        return JSONResponse({"status": "maintenance", "service": "ZFilm"}, status_code=200)

    @app.get("/web-api/verify")
    async def verify_invite_fast(request: Request) -> JSONResponse:
        return JSONResponse(
            {"ok": False, "message": "访客免登已关闭，请凭邀请码注册账号后登录"},
            status_code=403,
        )

    # ------------------------------------------------------------------
    # Lightweight User Auth Endpoints (`/web-api/auth/*`)
    # ------------------------------------------------------------------
    @app.get("/web-api/maintenance")
    async def web_public_maintenance_status() -> JSONResponse:
        snap = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))
        if snap["admin"].get("quota_fuse_active"):
            asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
        return JSONResponse(
            {"ok": True, "maintenance": snap["public"]},
            status_code=200,
            headers={"Cache-Control": "no-store"},
        )

    @app.get("/web-api/auth/me")
    async def web_auth_me(request: Request) -> JSONResponse:
        snap = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))
        if snap["admin"].get("quota_fuse_active"):
            asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
        maint_pub = snap["public"]
        allow_reg = store.get_allow_open_registration()
        email_cfg_pub = store.get_email_settings(mask_secrets=True)
        require_ev = bool(email_cfg_pub.get("require_email_verification", True))
        if maint_pub.get("active"):
            return JSONResponse(
                {
                    "authenticated": False,
                    "allow_open_registration": False,
                    "invite_code_required": True,
                    "require_email_verification": require_ev,
                    "legacy_invite_ok": False,
                    "user": None,
                    "maintenance": maint_pub,
                },
                headers={"Cache-Control": "no-store", "X-ZFilm-Maintenance": "1"},
            )
        sess_tok = (request.cookies.get("zfilm_session") or "").strip()
        user = store.validate_session(sess_tok) if sess_tok else None
        if user is None:
            pk = _extract_personal_key(request)
            if pk:
                ok_u, _, _, u = store.validate_user_personal_key(pk)
                if ok_u and u is not None:
                    user = u
        return JSONResponse({
            "authenticated": user is not None,
            "allow_open_registration": allow_reg,
            "invite_code_required": not allow_reg,
            "require_email_verification": require_ev,
            "legacy_invite_ok": False,
            "user": user,
            "maintenance": maint_pub,
        }, headers={"Cache-Control": "no-store"})

    @app.post("/web-api/auth/send-email-code")
    async def web_auth_send_email_code(request: Request) -> JSONResponse:
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)

        email = str(body.get("email") or "").strip().lower()
        purpose = str(body.get("purpose") or "register").strip().lower()
        invite_code = str(body.get("invite_code") or "").strip()
        if purpose not in ("register", "bind"):
            return JSONResponse({"ok": False, "detail": "不支持的验证码用途"}, status_code=400)

        current_user_id: int | None = None
        if purpose == "bind":
            auth_info = _resolve_request_auth(store, request)
            if not auth_info["ok"] or auth_info["user"] is None:
                return JSONResponse({"ok": False, "detail": "请先登录账号后再绑定安全邮箱"}, status_code=401)
            current_user_id = int(auth_info["user"]["id"])

        client_ip = _extract_client_ip(request)
        ok_c, code_plain, err_msg, code_id = store.create_email_verify_code(
            email=email,
            purpose=purpose,
            client_ip=client_ip,
            invite_code=invite_code,
            current_user_id=current_user_id,
        )
        if not ok_c:
            detail = err_msg or code_plain or "验证码请求被拒绝"
            is_rate = any(k in detail for k in ("冷却", "频繁", "上限", "最多", "稍后"))
            return JSONResponse({"ok": False, "detail": detail}, status_code=429 if is_rate else 400)

        email_cfg = store.get_email_settings(mask_secrets=False)
        backup_smtp_ready = _load_env_backup_smtp_cfg(email_cfg).get("configured", False)
        if not email_cfg.get("is_configured") and not backup_smtp_ready:
            peer_ip = (request.client.host if request.client else "").strip()
            forwarded = any(
                (request.headers.get(h) or "").strip()
                for h in ("cf-connecting-ip", "x-real-ip", "x-forwarded-for")
            )
            if (peer_ip in ("127.0.0.1", "::1", "localhost")) and not forwarded:
                store.mark_email_code_delivery(code_id, "local_console", "本地工作台终端输出")
                print(
                    "\n"
                    "============================================================\n"
                    "  [ZFilm 本地工作台] 邮件通道未配置，验证码已直出至本终端\n"
                    f"  邮箱：{email}\n"
                    f"  6位验证码：{code_plain}  （15 分钟内有效）\n"
                    "============================================================\n",
                    flush=True,
                )
                return JSONResponse(
                    {
                        "ok": True,
                        "local_console_mode": True,
                        "cooldown_seconds": 60,
                        "ttl_minutes": 15,
                        "message": "本地工作台模式：未配置邮件服务，6 位验证码已直接打印到启动终端窗口（15 分钟内有效）",
                    },
                    status_code=200,
                )
            store.mark_email_code_delivery(code_id, "pending_config", "未配置发信密钥")
            return JSONResponse(
                {"ok": False, "detail": "系统邮件发信服务尚未配置，请联系管理员在后台开启或获取验证码"},
                status_code=503,
            )

        ok_send, send_note = await _deliver_email_otp(email_cfg, email, code_plain, purpose)
        store.mark_email_code_delivery(code_id, "sent" if ok_send else "failed", send_note)
        if not ok_send:
            is_quota_429 = ("429" in send_note) or ("配额" in send_note)
            return JSONResponse(
                {"ok": False, "detail": send_note if is_quota_429 else f"邮件发送失败：{send_note}"},
                status_code=429 if is_quota_429 else 502,
            )

        return JSONResponse(
            {
                "ok": True,
                "cooldown_seconds": 60,
                "ttl_minutes": 15,
                "message": "验证码已发送至您的邮箱，15 分钟内有效（若未收到请检查垃圾箱）",
            },
            status_code=200,
        )

    @app.post("/web-api/auth/register")
    async def web_auth_register(request: Request) -> JSONResponse:
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)
        client_ip = _extract_client_ip(request)
        try:
            sess_tok, user = store.register_user(
                username=str(body.get("username") or ""),
                password=str(body.get("password") or ""),
                display_name=str(body.get("display_name") or ""),
                invite_code=str(body.get("invite_code") or ""),
                email=str(body.get("email") or ""),
                email_code=str(body.get("email_code") or ""),
                client_ip=client_ip,
            )
        except FileExistsError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=409)
        except PermissionError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=403)
        except ValueError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=400)
        msg = "注册成功，已自动解锁 Pro 权限" if user.get("role") == "pro" else "注册成功"
        resp = JSONResponse({"ok": True, "message": msg, "user": user}, status_code=200)
        _set_session_cookie(resp, sess_tok, request)
        return resp

    @app.post("/web-api/auth/bind-email")
    async def web_auth_bind_email(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"] or auth_info["user"] is None:
            return JSONResponse({"ok": False, "detail": "请先登录账号后再绑定安全邮箱"}, status_code=401)
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)
        try:
            updated_user, err_msg = store.bind_user_email(
                user_id=int(auth_info["user"]["id"]),
                email=str(body.get("email") or ""),
                email_code=str(body.get("email_code") or ""),
            )
        except ValueError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=400)
        if err_msg or updated_user is None:
            return JSONResponse({"ok": False, "detail": err_msg or "绑定邮箱失败"}, status_code=400)
        return JSONResponse({"ok": True, "message": "安全邮箱绑定成功", "user": updated_user}, status_code=200)

    @app.post("/web-api/auth/login")
    async def web_auth_login(request: Request) -> JSONResponse:
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)
        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "")
        )
        try:
            sess_tok, user = store.login_user(
                username=str(body.get("username") or ""),
                password=str(body.get("password") or ""),
                client_ip=client_ip,
            )
        except PermissionError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=403)
        except ValueError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=401)
        resp = JSONResponse({"ok": True, "message": "登录成功", "user": user}, status_code=200)
        _set_session_cookie(resp, sess_tok, request)
        return resp

    @app.post("/web-api/auth/logout")
    async def web_auth_logout(request: Request) -> JSONResponse:
        sess_tok = (request.cookies.get("zfilm_session") or "").strip()
        if sess_tok:
            store.logout_session(sess_tok)
        resp = JSONResponse({"ok": True}, status_code=200)
        _clear_session_cookie(resp, request)
        return resp

    @app.post("/web-api/auth/redeem")
    async def web_auth_redeem(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"] or auth_info["user"] is None:
            return JSONResponse({"ok": False, "detail": "请先登录账号后再兑换邀请码"}, status_code=401)
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
            user = store.redeem_invite_for_user(int(auth_info["user"]["id"]), str(body.get("invite_code") or ""))
        except ValueError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=400)
        return JSONResponse({"ok": True, "message": "已成功升级为 Pro 权限并开启知识库访问", "user": user}, status_code=200)

    @app.post("/web-api/auth/rotate-key")
    async def web_auth_rotate_key(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"] or auth_info["user"] is None:
            return JSONResponse({"ok": False, "detail": "请先登录账号后再重置个人 Key"}, status_code=401)
        try:
            user = store.rotate_user_personal_key(int(auth_info["user"]["id"]))
        except ValueError as exc:
            return JSONResponse({"ok": False, "detail": str(exc)}, status_code=400)
        return JSONResponse({
            "ok": True,
            "personal_key": user["personal_key"],
            "personal_key_masked": user["personal_key_masked"],
            "user": user,
        }, status_code=200)

    @app.get("/web-api/builtin-skills")
    async def list_builtin_skills(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"]:
            return JSONResponse({"ok": False, "detail": "请先注册并登录账号"}, status_code=401)
        stg = store.get_settings()
        allow_dl = stg.get("enable_skill_download") is not False
        rel_meta_path = HERE / "skill_releases" / "release_meta.json"
        pkgs = []
        if rel_meta_path.is_file():
            with contextlib.suppress(Exception):
                pkgs = json.loads(rel_meta_path.read_text(encoding="utf-8")).get("packages") or []
        visible_skills = [
            s for s in NATIVE_SKILL_PACKS.values()
            if s.get("name") in ("director-seedance-prompt", "viral-screenwriter")
        ]
        return JSONResponse({
            "ok": True,
            "allow_skill_download": allow_dl,
            "downloadable_packages": pkgs if allow_dl else [],
            "skills": visible_skills,
        })

    @app.api_route("/web-api/download-skill/{skill_slug}", methods=["GET", "HEAD"])
    async def download_official_skill_zip(skill_slug: str, request: Request) -> Response:
        """Smoothly 302-redirect legacy `/web-api/download-skill/{slug}` links to the official public GitHub repos."""
        stg = store.get_settings()
        if stg.get("enable_skill_download") is False:
            return JSONResponse(
                {"ok": False, "detail": "管理员当前已关闭 Skill 外部获取通道（网页端已默认内置最新版，无需下载即可直接在网页创作）"},
                status_code=403,
            )

        official_github_repos = {
            "director-seedance-prompt": "https://github.com/mariozhaofan-pixel/director-seedance-prompt",
            "viral-screenwriter": "https://github.com/mariozhaofan-pixel/screenplay-generator-skill",
        }
        clean_slug = skill_slug.strip().replace(".zip", "")
        target_repo_url = official_github_repos.get(clean_slug)
        if not target_repo_url:
            raise HTTPException(status_code=404, detail="未找到对应的官方 Skill 仓库")

        auth_info = _resolve_request_auth(store, request)
        caller_src = auth_info["caller_src"]
        is_head = request.method.upper() == "HEAD"
        if not is_head:
            client_ip = (
                request.headers.get("x-forwarded-for", "").split(",")[0].strip()
                or (request.client.host if request.client else "")
            )
            store.log_request(
                source=caller_src,
                route="skill_download",
                mode=f"{clean_slug}_github_302",
                batch_size=1,
                prompt_tokens=0,
                completion_tokens=0,
                elapsed_sec=0.01,
                status="ok",
                preview=f"[302 跳转 GitHub 官方 Skill 仓库] {clean_slug} -> {target_repo_url}",
                http_status=302,
                endpoint=f"/web-api/download-skill/{clean_slug}",
                client_ip=client_ip,
                request_id=f"skilldl-{uuid.uuid4().hex[:14]}",
                request_detail={
                    "skill": clean_slug,
                    "redirect_url": target_repo_url,
                    "method": request.method,
                },
            )
        return Response(
            content=b"",
            status_code=302,
            headers={
                "Location": target_repo_url,
                "Cache-Control": "no-store",
            },
        )

    @app.post("/web-api/generate-image")
    async def web_generate_asset_with_02f_mask(request: Request) -> Response:
        # Drain request body BEFORE early 401 return so multi-MB uploads never hit mid-stream TLS EOF resets
        raw_b = await request.body()
        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "")
        )
        auth_info = _resolve_request_auth(store, request)
        caller_src = auth_info["caller_src"]
        if not auth_info["ok"]:
            msg_i = auth_info.get("error") or "未授权访问"
            store.log_request(
                source=caller_src,
                route="http_error",
                mode="HTTP_401",
                batch_size=1,
                prompt_tokens=0,
                completion_tokens=0,
                elapsed_sec=0.01,
                status="err_401",
                preview="[/web-api/generate-image] unauthorized",
                http_status=401,
                endpoint="/web-api/generate-image",
                client_ip=client_ip,
                request_detail="{}",
                error_detail=f"HTTP 401: {msg_i}",
            )
            return JSONResponse({"ok": False, "detail": msg_i}, status_code=401)
        upstream_auth_key = (
            (auth_info["user"].get("personal_key") if auth_info.get("user") else "")
            or extract_api_key_flexible(dict(request.headers))
            or store.get_first_enabled_api_key()
        )
        if auth_info["user"] is not None:
            ok_lim, msg_lim, _, _ = store.check_and_consume_user_daily_limit(int(auth_info["user"]["id"]), consume=True)
            if not ok_lim:
                return JSONResponse({"ok": False, "detail": msg_lim}, status_code=429)

        try:
            body = json.loads(raw_b.decode("utf-8")) if raw_b else {}
        except Exception:
            raise HTTPException(status_code=400, detail="无效的 JSON 请求体")

        raw_prompt = str(body.get("prompt") or "").strip()
        # Strip accidental markdown code fences or parameter lines
        raw_prompt = re.sub(r"^```[a-zA-Z0-9_-]*\s*|\s*```$", "", raw_prompt).strip()
        if not raw_prompt:
            raise HTTPException(status_code=400, detail="生图提示词不能为空")

        asset_name = str(body.get("asset_name") or "").strip()
        asset_category = str(body.get("asset_category") or "").strip()
        meta_blob = f"{asset_name} {asset_category}"
        cat_is_non_char = bool(re.search(r"场景|空镜|道具|物品|证物|scene|environment|prop", asset_category, re.I))
        cat_is_char = (not cat_is_non_char) and bool(re.search(r"角色|人物|身份板|character", asset_category, re.I))
        title_is_char_board = (not cat_is_non_char) and bool(
            re.search(r"角色.*(?:身份板|三视图|板)|character\s*(?:sheet|board)|turnaround", meta_blob, re.I)
        )
        prompt_is_char_board = bool(
            re.search(
                r"角色板|角色身份板|角色三视图|人物三视图|人物设定板|character\s*(?:turnaround|identity|reference)?\s*(?:sheet|board)|turnaround\s*sheet",
                raw_prompt,
                re.I,
            )
            or (
                re.search(
                    r"大头特写|角色.*身份板|中性身份板|close-?up\s*(?:headshot|portrait)",
                    raw_prompt,
                    re.I,
                )
                and re.search(r"正面全身|front\s*(?:full[- ]?body|view|standing)|full[- ]?body\s*front", raw_prompt, re.I)
                and re.search(r"背面全身|back\s*(?:full[- ]?body|view|standing)|full[- ]?body\s*back|rear\s*view", raw_prompt, re.I)
            )
        )
        prompt_skip_mask = bool(re.search(r"多人半身|类型群像|保留正面.*头|不盖头|不要盖头", raw_prompt, re.I))

        is_char_board = (
            not bool(body.get("skip_front_head_mask"))
            and not cat_is_non_char
            and not prompt_skip_mask
            and (cat_is_char or title_is_char_board or prompt_is_char_board)
        )

        # Prompt-first automatic canvas sizing (ASSET_PREPRODUCTION.md: 选择足以容纳三视图的横向画布，不锁死视频画幅)
        req_size = str(body.get("size") or "").strip().lower()
        if not req_size or req_size == "auto":
            if not is_char_board and re.search(r"竖版|竖屏|9\s*[:：]\s*16|竖幅海报", raw_prompt):
                resolved_size = "1024x1536"
            elif not is_char_board and re.search(r"1\s*[:：]\s*1|正方图|方形头像", raw_prompt):
                resolved_size = "1024x1024"
            else:
                resolved_size = "1536x1024"
        else:
            resolved_size = req_size

        raw_ref_imgs = [str(x) for x in (body.get("reference_images") or []) if x][:4]
        compact_ref_imgs = [_downscale_single_data_image(u, max_side=1280, jpeg_quality=90) for u in raw_ref_imgs]

        up_payload = {
            "prompt": raw_prompt,
            "model": str(body.get("model") or "image2.6").strip(),
            "size": resolved_size,
            "quality": str(body.get("quality") or "high"),
            "reference_images": compact_ref_imgs,
            "asset_name": asset_name,
            "asset_category": asset_category,
            "is_character_board": is_char_board,
        }
        pub_img_model = "zfilm-image"

        t0 = time.time()
        try:
            async with httpx.AsyncClient(timeout=320.0) as client:
                up_r = await client.post(
                    f"{upstream}/web-api/generate-image",
                    content=json.dumps(up_payload, ensure_ascii=False).encode("utf-8"),
                    headers={"Content-Type": "application/json", "Authorization": f"Bearer {upstream_auth_key}"},
                )
        except Exception as exc:
            dt_err = round(time.time() - t0, 2)
            is_timeout = isinstance(exc, httpx.TimeoutException)
            err_code = 504 if is_timeout else 502
            clean_err = _scrub_public_text(f"{type(exc).__name__}: {exc}")
            store.log_request(
                source=caller_src,
                route="visual_asset_gen",
                mode=f"{pub_img_model}_HTTP_{err_code}",
                batch_size=1,
                prompt_tokens=len(raw_prompt),
                completion_tokens=0,
                elapsed_sec=dt_err,
                status=f"err_{err_code}",
                preview=f"[generate-image] {raw_prompt[:200]}",
                http_status=err_code,
                endpoint="/web-api/generate-image",
                client_ip=client_ip,
                request_detail=sanitize_payload_for_audit(up_payload),
                error_detail=clean_err,
            )
            pub_detail = "视觉资产渲染超时，请稍后点击单张重试或切换快速模型。" if is_timeout else f"视觉资产生成服务连接异常：{clean_err}"
            return JSONResponse({"ok": False, "detail": pub_detail}, status_code=err_code)

        if up_r.status_code != 200:
            dt_err = round(time.time() - t0, 2)
            raw_err_txt = _scrub_public_text(up_r.content.decode("utf-8", errors="replace"))
            # Always emit clean structured JSON with readable Chinese detail & exact status_code (e.g. 400 vs 502)
            clean_err_detail = raw_err_txt.strip()[:600]
            try:
                parsed_err = json.loads(raw_err_txt)
                if isinstance(parsed_err, dict):
                    err_obj = parsed_err.get("error")
                    det_cand = (
                        parsed_err.get("detail")
                        or (err_obj.get("message") if isinstance(err_obj, dict) else err_obj)
                        or parsed_err.get("message")
                    )
                    if isinstance(det_cand, str) and det_cand.strip():
                        clean_err_detail = _scrub_public_text(det_cand.strip())
            except Exception:
                pass
            store.log_request(
                source=caller_src,
                route="visual_asset_gen",
                mode=f"{pub_img_model}_HTTP_{up_r.status_code}",
                batch_size=1,
                prompt_tokens=len(raw_prompt),
                completion_tokens=0,
                elapsed_sec=dt_err,
                status=f"err_{up_r.status_code}",
                preview=f"[generate-image] {raw_prompt[:200]}",
                http_status=up_r.status_code,
                endpoint="/web-api/generate-image",
                client_ip=client_ip,
                request_detail=sanitize_payload_for_audit(up_payload),
                error_detail=clean_err_detail[:4000],
            )
            return JSONResponse({"ok": False, "detail": clean_err_detail}, status_code=up_r.status_code)

        res_data = up_r.json()
        data_url = str(res_data.get("data_url") or "")
        front_head_masked = False
        unmasked_data_url = ""
        mask_report: dict[str, Any] = {}

        # Execute ASSET_PREPRODUCTION.md automatic `mask_front_head.py` step on single-character boards!
        if (
            is_char_board
            and not bool(body.get("skip_front_head_mask"))
            and _PILImage is not None
            and _mask_fh is not None
            and "," in data_url
        ):
            try:
                _, b64_png = data_url.split(",", 1)
                raw_png_bytes = base64.b64decode(b64_png)

                def _run_mask() -> tuple[str, dict[str, Any]]:
                    pil_in = _PILImage.open(io.BytesIO(raw_png_bytes))
                    pil_in.load()
                    masked_img, rep = _mask_fh.mask_front_head(pil_in)
                    out_buf = io.BytesIO()
                    masked_img.save(out_buf, format="PNG")
                    return "data:image/png;base64," + base64.b64encode(out_buf.getvalue()).decode("ascii"), rep

                masked_url, mask_report = await asyncio.to_thread(_run_mask)
                front_head_masked = bool(mask_report.get("ok", True))
                if front_head_masked:
                    unmasked_data_url = data_url
                    data_url = masked_url
            except Exception as m_exc:
                mask_report = {"ok": False, "note": str(m_exc)}

        dt = round(time.time() - t0, 2)
        resp_meta_str = json.dumps({"front_head_masked": front_head_masked, "mask_report": mask_report}, ensure_ascii=False)
        safe_img_mode = f"{pub_img_model}{'+02f_masked' if front_head_masked else ''}"
        store.log_request(
            source=caller_src,
            route="visual_asset_gen",
            mode=safe_img_mode,
            batch_size=1,
            prompt_tokens=len(raw_prompt),
            completion_tokens=1,
            elapsed_sec=dt,
            status="ok",
            preview=f"[generate-image] {raw_prompt[:200]}",
            http_status=200,
            endpoint="/web-api/generate-image",
            client_ip=client_ip,
            request_detail=sanitize_payload_for_audit(up_payload),
            response_detail=resp_meta_str,
        )
        append_from_audit_row(
            flywheel_work_dir,
            source=caller_src,
            route="asset_board",
            mode=safe_img_mode,
            endpoint="/web-api/generate-image",
            status="ok",
            http_status=200,
            prompt_tokens=len(raw_prompt),
            completion_tokens=1,
            elapsed_sec=dt,
            preview=f"[generate-image] {raw_prompt[:200]}",
            request_detail=up_payload,
            response_detail=resp_meta_str,
        )
        return JSONResponse({
            "ok": True,
            "data_url": data_url,
            "unmasked_data_url": unmasked_data_url,
            "front_head_masked": front_head_masked,
            "mask_report": mask_report,
            "model": pub_img_model,
            "elapsed_seconds": res_data.get("elapsed_seconds", dt),
        })

    @app.post("/web-api/mask-front-head")
    async def web_mask_front_head(request: Request):
        """One-click front-head masking endpoint for character turnaround boards (supports optional cut_y_offset_pct)."""
        client_ip = _extract_client_ip(request)
        auth_info = _resolve_request_auth(store, request)
        caller_src = auth_info["caller_src"]
        if not auth_info["ok"]:
            msg_i = auth_info.get("error") or "未授权访问"
            return JSONResponse({"ok": False, "detail": msg_i}, status_code=401)
        if _PILImage is None or _mask_fh is None:
            return JSONResponse({"ok": False, "detail": "服务端未启用图像遮挡引擎（缺少 Pillow 或 mask_front_head 模块）"}, status_code=503)

        raw_b = await request.body()
        try:
            body = json.loads(raw_b.decode("utf-8")) if raw_b else {}
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)

        data_url = str(body.get("data_url") or "").strip()
        if not data_url:
            return JSONResponse({"ok": False, "detail": "缺少待处理图片 data_url"}, status_code=400)

        try:
            offset_pct = float(body.get("cut_y_offset_pct") or 0.0)
        except Exception:
            offset_pct = 0.0
        offset_pct = max(-0.12, min(0.15, offset_pct))

        front_arg = str(body.get("front") or "").strip() or None
        cut_y_arg = str(body.get("cut_y") or "").strip() or None

        t0 = time.time()
        try:
            b64_part = data_url.split(",", 1)[1] if "," in data_url else data_url
            raw_img_bytes = base64.b64decode(b64_part)
        except Exception:
            return JSONResponse({"ok": False, "detail": "图片 Base64 编码解析失败"}, status_code=400)

        def _run_manual_mask() -> tuple[str, dict[str, Any]]:
            pil_in = _PILImage.open(io.BytesIO(raw_img_bytes))
            pil_in.load()
            front_span = _mask_fh.parse_span(front_arg, pil_in.width) if front_arg else None
            cut_px = _mask_fh.parse_pos(cut_y_arg, pil_in.height) if cut_y_arg else None
            masked_img, rep = _mask_fh.mask_front_head(
                pil_in,
                front=front_span,
                cut_y=cut_px,
                cut_y_offset_pct=offset_pct,
            )
            out_buf = io.BytesIO()
            masked_img.save(out_buf, format="PNG")
            return "data:image/png;base64," + base64.b64encode(out_buf.getvalue()).decode("ascii"), rep

        try:
            masked_url, rep = await asyncio.to_thread(_run_manual_mask)
            dt = round(time.time() - t0, 3)
            with contextlib.suppress(Exception):
                store.log_request(
                    source=caller_src,
                    route="asset_board_mask",
                    mode="mask_front_head",
                    batch_size=1,
                    prompt_tokens=0,
                    completion_tokens=0,
                    elapsed_sec=dt,
                    status="ok",
                    preview=f"[/web-api/mask-front-head] cut_y={rep.get('cut_y')} method={rep.get('method')} offset={offset_pct}",
                    http_status=200,
                    endpoint="/web-api/mask-front-head",
                    client_ip=client_ip,
                    response_detail=json.dumps(rep, ensure_ascii=False)[:2000],
                )
            return JSONResponse({
                "ok": True,
                "data_url": masked_url,
                "mask_report": rep,
            })
        except Exception as exc:
            dt = round(time.time() - t0, 3)
            err_msg = str(exc)
            with contextlib.suppress(Exception):
                store.log_request(
                    source=caller_src,
                    route="asset_board_mask",
                    mode="mask_front_head_err",
                    batch_size=1,
                    prompt_tokens=0,
                    completion_tokens=0,
                    elapsed_sec=dt,
                    status="err_400",
                    preview=f"[/web-api/mask-front-head] failed: {err_msg[:180]}",
                    http_status=400,
                    endpoint="/web-api/mask-front-head",
                    client_ip=client_ip,
                    error_detail=err_msg[:2000],
                )
            return JSONResponse(
                {
                    "ok": False,
                    "detail": f"自动遮挡未能识别标准三格角色板：{err_msg}",
                    "mask_report": {"ok": False, "error": err_msg},
                },
                status_code=400,
            )

    def _build_upstream_fwd_headers(request: Request, auth_info: dict[str, Any], path: str) -> dict[str, str]:
        fwd_headers = {
            k: v for k, v in request.headers.items()
            if k.lower() not in ("host", "content-length", "x-zfilm-invite")
        }
        # Strip stale legacy `zfilm_invite` cookie before forwarding to upstream `:8000`
        for ck_hdr in list(fwd_headers.keys()):
            if ck_hdr.lower() == "cookie":
                kept_pairs = [
                    part.strip()
                    for part in str(fwd_headers[ck_hdr]).split(";")
                    if part.strip() and not part.strip().lower().startswith("zfilm_invite=")
                ]
                if kept_pairs:
                    fwd_headers[ck_hdr] = "; ".join(kept_pairs)
                else:
                    del fwd_headers[ck_hdr]
        fwd_headers["X-ZFilm-Via-Gateway"] = "1"
        # Normalize flexible API key headers (`x-api-key` / `api-key` / `x-zfilm-key`) into standard `Authorization: Bearer`!
        flex_tok = auth_info.get("personal_key") or extract_api_key_flexible(dict(request.headers))
        if flex_tok and "authorization" not in {k.lower() for k in fwd_headers}:
            fwd_headers["Authorization"] = f"Bearer {flex_tok}"
        elif flex_tok:
            for k in list(fwd_headers.keys()):
                if k.lower() == "authorization":
                    fwd_headers[k] = f"Bearer {flex_tok}"
        # Bridge authenticated session / personal-key users to upstream `:8000`
        if auth_info["ok"] and auth_info["user"] is not None:
            bridge_tok = str(auth_info["user"].get("personal_key") or store.get_first_enabled_api_key() or "")
            if bridge_tok and (path.startswith("/web-api/") or (path.startswith("/v1/") and auth_info["auth_type"] == "session")):
                for k in list(fwd_headers.keys()):
                    if k.lower() == "authorization":
                        del fwd_headers[k]
                fwd_headers["Authorization"] = f"Bearer {bridge_tok}"
        return fwd_headers

    @app.post("/web-api/workspace/sync")
    async def web_workspace_sync(request: Request) -> JSONResponse:
        auth_info = _resolve_request_auth(store, request)
        if not auth_info["ok"]:
            return JSONResponse({"ok": False, "detail": auth_info.get("error") or "请先注册并登录账号"}, status_code=401)
        try:
            body = await request.json()
            if not isinstance(body, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)
        project_id = str(body.get("project_id") or "").strip()
        manifest = body.get("manifest") if isinstance(body.get("manifest"), list) else None
        delta = body.get("delta") if isinstance(body.get("delta"), dict) else None
        synced_count, missing_paths, resolved_files = _workspace_cache_sync(project_id, manifest=manifest, delta=delta)
        # Forward incremental sync to backend (:8000) so backend hot cache stays warm and chat turns avoid full re-uploads
        if project_id:
            cli, owns = _acquire_upstream_client(timeout=6.0)
            try:
                fwd_hdrs = _build_upstream_fwd_headers(request, auth_info, "/web-api/workspace/sync")
                fwd_hdrs["Content-Type"] = "application/json"
                up_r = await cli.post(
                    f"{upstream}/web-api/workspace/sync",
                    json={"project_id": project_id, "manifest": manifest, "delta": delta},
                    headers=fwd_hdrs,
                    timeout=6.0,
                )
                if up_r.status_code == 200:
                    up_j = up_r.json() if up_r.content else {}
                    up_missing = up_j.get("missing_paths") if isinstance(up_j, dict) else []
                    # Backfill any files present in gateway cache that backend reported missing
                    if isinstance(up_missing, list) and up_missing and resolved_files:
                        backfill_delta = {p: resolved_files[p] for p in up_missing if p in resolved_files}
                        if backfill_delta:
                            await cli.post(
                                f"{upstream}/web-api/workspace/sync",
                                json={"project_id": project_id, "manifest": manifest, "delta": backfill_delta},
                                headers=fwd_hdrs,
                                timeout=6.0,
                            )
                    _backend_synced_projects.add(project_id)
            except Exception:
                _backend_synced_projects.discard(project_id)
            finally:
                if owns:
                    await cli.aclose()
        return JSONResponse(
            {"ok": True, "synced_count": synced_count, "missing_paths": missing_paths},
            status_code=200,
        )

    @app.post("/web-api/wiki/compile")
    async def web_wiki_compile(request: Request) -> Response:
        raw_b = await request.body()
        t0 = time.time()
        min_id_before = store.max_log_id()
        client_ip = _extract_client_ip(request)
        auth_info = _resolve_request_auth(store, request)
        caller_src = auth_info["caller_src"]
        if not auth_info["ok"]:
            return JSONResponse({"ok": False, "detail": auth_info.get("error") or "请先注册并登录账号"}, status_code=401)
        try:
            req_obj = json.loads(raw_b.decode("utf-8")) if raw_b else {}
            if not isinstance(req_obj, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)

        fwd_headers = _build_upstream_fwd_headers(request, auth_info, "/web-api/wiki/compile")
        req_detail_str = sanitize_payload_for_audit(req_obj)
        script_preview = f"[wiki/compile] {str(req_obj.get('project_title') or '未命名项目')[:80]} ({len(str(req_obj.get('script_text') or ''))}字)"
        retryable_excs = _upstream_retryable_exceptions("POST")
        up_resp: httpx.Response | None = None
        last_exc: Exception | None = None
        wk_cli, wk_owns = _acquire_upstream_client(timeout=httpx.Timeout(connect=10.0, read=240.0, write=60.0, pool=15.0))
        try:
            for _ in range(10):
                try:
                    up_resp = await wk_cli.post(
                        f"{upstream}/web-api/wiki/compile",
                        content=raw_b,
                        headers=fwd_headers,
                        timeout=httpx.Timeout(connect=10.0, read=240.0, write=60.0, pool=15.0),
                    )
                    _health_grace_state["last_ok_ts"] = time.time()
                    last_exc = None
                    break
                except retryable_excs as c_exc:
                    last_exc = c_exc
                    await asyncio.sleep(0.5)
                except Exception as exc:
                    last_exc = exc
                    break
        finally:
            if wk_owns:
                await wk_cli.aclose()

        elapsed = round(time.time() - t0, 2)
        if last_exc is not None or up_resp is None:
            err_txt = f"Wiki compile upstream error: {last_exc}"
            store.log_request(
                source=caller_src, route="wiki_compile", mode="error", batch_size=1,
                prompt_tokens=0, completion_tokens=0, elapsed_sec=elapsed, status="error",
                preview=script_preview, http_status=503, endpoint="/web-api/wiki/compile",
                client_ip=client_ip, request_detail=req_detail_str, error_detail=err_txt,
            )
            return JSONResponse({"ok": False, "detail": "项目设定维基编译服务暂时繁忙，请稍后重试"}, status_code=503)

        resp_txt = up_resp.content.decode("utf-8", errors="replace")
        if up_resp.status_code >= 400:
            clean_err = _scrub_public_text(resp_txt[:1000])
            store.upsert_sidecar_audit(
                min_id_exclusive=min_id_before, source=caller_src, route="wiki_compile",
                mode=f"HTTP_{up_resp.status_code}", batch_size=1, prompt_tokens=0, completion_tokens=0,
                elapsed_sec=elapsed, status=f"err_{up_resp.status_code}", preview=script_preview,
                http_status=up_resp.status_code, endpoint="/web-api/wiki/compile", client_ip=client_ip,
                request_id="", request_detail=req_detail_str, reasoning_detail="", response_detail="",
                error_detail=clean_err, model_tier="l2",
            )
            resp_hdrs = {k: v for k, v in up_resp.headers.items() if k.lower() not in ("content-encoding", "transfer-encoding", "content-length")}
            return Response(content=up_resp.content, status_code=up_resp.status_code, headers=resp_hdrs)

        try:
            rj = json.loads(resp_txt)
            if not isinstance(rj, dict):
                rj = {"ok": True, "wiki_md": _scrub_public_text(resp_txt)}
        except Exception:
            rj = {"ok": True, "wiki_md": _scrub_public_text(resp_txt)}

        clean_wiki = _scrub_public_text(str(rj.get("wiki_md") or ""))
        rj["wiki_md"] = clean_wiki
        rj["char_len"] = len(clean_wiki)
        usg = rj.get("usage") if isinstance(rj.get("usage"), dict) else {}
        wk_tier = str(rj.get("model_tier") or rj.get("tier_used") or "l2").strip().lower()
        p_tok, c_tok, u_in_tok, cw_tok, cr_tok, c_ttl = (
            _extract_usage_metrics(usg)
            if usg
            else (
                max(1, len(str(req_obj.get("script_text") or "")) // 2),
                max(1, len(clean_wiki) // 2),
                None,
                0,
                0,
                "auto" if wk_tier in ("l1", "l2") else "5m",
            )
        )
        if wk_tier in ("l1", "l2") and c_ttl == "1h":
            c_ttl = "auto"
        store.upsert_sidecar_audit(
            min_id_exclusive=min_id_before, source=caller_src, route="wiki_compile",
            mode=f"{wk_tier}_wiki_compile", batch_size=1, prompt_tokens=p_tok, completion_tokens=c_tok,
            elapsed_sec=elapsed, status="ok", preview=script_preview, http_status=200,
            endpoint="/web-api/wiki/compile", client_ip=client_ip,
            request_id=str(rj.get("request_id") or ""), request_detail=req_detail_str,
            reasoning_detail="", response_detail=clean_wiki, error_detail="",
            uncached_in_tokens=u_in_tok, cache_write_tokens=cw_tok, cache_read_tokens=cr_tok,
            cache_ttl=c_ttl, model_tier=wk_tier,
        )
        return JSONResponse(rj, status_code=200)

    @app.api_route("/assets/{asset_name:path}", methods=["GET", "HEAD"])
    async def serve_public_showcase_asset(asset_name: str, request: Request) -> Response:
        raw_name = str(asset_name or "")
        if (
            not raw_name
            or "\x00" in raw_name
            or ":" in raw_name
            or "/" in raw_name
            or "\\" in raw_name
            or ".." in raw_name
            or raw_name.startswith(".")
            or raw_name.endswith(".")
            or not _SAFE_ASSET_FILENAME_RE.fullmatch(raw_name)
        ):
            raise HTTPException(status_code=404, detail="Asset not found")
        clean_name = Path(raw_name).name
        if clean_name != raw_name:
            raise HTTPException(status_code=404, detail="Asset not found")
        stem_upper = clean_name.split(".", 1)[0].upper()
        if stem_upper in _WIN_RESERVED_DEVICE_STEMS:
            raise HTTPException(status_code=404, detail="Asset not found")
        ext = Path(clean_name).suffix.lower()
        media_type = _PUBLIC_ASSET_MIME_MAP.get(ext)
        if not media_type:
            raise HTTPException(status_code=404, detail="Asset not found")
        try:
            asset_fp = (_assets_dir_resolved / clean_name).resolve()
            asset_fp.relative_to(_assets_dir_resolved)
        except Exception:
            raise HTTPException(status_code=404, detail="Asset not found")
        if asset_fp.parent != _assets_dir_resolved or not asset_fp.is_file():
            raise HTTPException(status_code=404, detail="Asset not found")
        entry = _read_file_ram_cached(asset_fp, allow_gzip=(ext not in _NO_GZIP_EXTS))
        has_version_tag = bool((request.query_params.get("v") or "").strip())
        cc = "public, max-age=31536000, immutable" if has_version_tag else "public, max-age=86400"
        return _make_fast_cached_response(
            request,
            raw=entry["raw"],
            gz=entry["gz"],
            etag=entry["etag"],
            etag_gz=entry.get("etag_gz"),
            media_type=media_type,
            cache_control=cc,
        )

    @app.api_route("/", methods=["GET", "HEAD"])
    async def serve_personal_showcase_home(request: Request) -> Response:
        showcase_file = HERE / "zfilm_showcase_ui.html"
        with contextlib.suppress(OSError):
            ent = _render_web_ui_cached_entry(showcase_file, studio_redirected=False)
            return _make_fast_cached_response(
                request,
                raw=ent["raw"],
                gz=ent["gz"],
                etag=ent["etag"],
                etag_gz=ent.get("etag_gz"),
                media_type="text/html; charset=utf-8",
                cache_control="no-cache",
            )
        web_ui_file = HERE / "zfilm_web_ui.html"
        with contextlib.suppress(OSError):
            ent = _render_web_ui_cached_entry(web_ui_file, studio_redirected=False)
            return _make_fast_cached_response(
                request,
                raw=ent["raw"],
                gz=ent["gz"],
                etag=ent["etag"],
                etag_gz=ent.get("etag_gz"),
                media_type="text/html; charset=utf-8",
                cache_control="no-cache",
            )
        return HTMLResponse(content="<h1>Mario Zhao Fan · ZFilm Studio</h1>", status_code=200)

    @app.api_route("/studio", methods=["GET", "HEAD"])
    async def serve_web_studio_ui(request: Request) -> Response:
        snap = _get_fast_site_maintenance()
        showcase_file = HERE / "zfilm_showcase_ui.html"
        # During quota-fuse / manual maintenance, directly serve the Personal Showcase & Portfolio page!
        if snap["public"].get("active"):
            with contextlib.suppress(OSError):
                ent = _render_web_ui_cached_entry(showcase_file, studio_redirected=True, maint_snap=snap)
                return _make_fast_cached_response(
                    request,
                    raw=ent["raw"],
                    gz=ent["gz"],
                    etag=ent["etag"],
                    etag_gz=ent.get("etag_gz"),
                    media_type="text/html; charset=utf-8",
                    cache_control="no-store",
                    extra_headers={"X-ZFilm-Maintenance": "1"},
                )
        web_ui_file = HERE / "zfilm_web_ui.html"
        with contextlib.suppress(OSError):
            ent = _render_web_ui_cached_entry(web_ui_file, studio_redirected=False, maint_snap=snap)
            return _make_fast_cached_response(
                request,
                raw=ent["raw"],
                gz=ent["gz"],
                etag=ent["etag"],
                etag_gz=ent.get("etag_gz"),
                media_type="text/html; charset=utf-8",
                cache_control="no-cache",
            )
        return HTMLResponse(
            content="<h1>ZFilm Studio Online</h1>",
            status_code=200,
            headers={"Cache-Control": "no-store"},
        )

    @app.api_route("/admin", methods=["GET", "HEAD"])
    async def serve_admin_ui(request: Request) -> Response:
        with contextlib.suppress(OSError):
            ent = _read_file_ram_cached(admin_ui_path, allow_gzip=True)
            return _make_fast_cached_response(
                request,
                raw=ent["raw"],
                gz=ent["gz"],
                etag=ent["etag"],
                etag_gz=ent.get("etag_gz"),
                media_type="text/html; charset=utf-8",
                cache_control="no-cache",
            )
        return HTMLResponse(
            content="<h1>ZFilm Admin Online</h1>",
            status_code=200,
            headers={"Cache-Control": "no-cache"},
        )

    @app.post("/admin-api/auth/login")
    async def admin_auth_login(request: Request) -> JSONResponse:
        try:
            body_j = await request.json()
        except Exception:
            body_j = {}
        if not isinstance(body_j, dict):
            body_j = {}
        raw_user = str(body_j.get("username") or body_j.get("account") or body_j.get("email") or "").strip()
        raw_pwd = str(body_j.get("password") or "")
        client_ip = _extract_real_client_ip(request)
        user_agent = (request.headers.get("user-agent") or "").strip()[:240]
        res = store.admin_login(
            username=raw_user,
            password=raw_pwd,
            client_ip=client_ip,
            user_agent=user_agent,
        )
        if not res.get("ok"):
            return JSONResponse(
                {"ok": False, "detail": str(res.get("detail") or "登录失败")},
                status_code=int(res.get("status_code") or 401),
            )
        resp = JSONResponse(
            {
                "ok": True,
                "token": res["token"],
                "expires_at": res["expires_at"],
                "admin": res["admin"],
            },
            status_code=200,
            headers={"Cache-Control": "no-store"},
        )
        is_https = (
            (request.headers.get("x-forwarded-proto") or "").strip().lower() == "https"
            or request.url.scheme == "https"
            or not _is_true_localhost_direct(request)
        )
        resp.set_cookie(
            key="zfilm_admin_sid",
            value=res["token"],
            max_age=store.ADMIN_SESSION_TTL_SEC,
            path="/",
            httponly=True,
            secure=is_https,
            samesite="lax",
        )
        return resp

    @app.get("/admin-api/auth/me")
    async def admin_auth_me(admin_ctx: dict[str, Any] = Depends(verify_admin)) -> JSONResponse:
        return JSONResponse(
            {
                "ok": True,
                "admin": admin_ctx["admin"],
                "expires_at": admin_ctx.get("expires_at", ""),
            },
            status_code=200,
            headers={"Cache-Control": "no-store"},
        )

    @app.post("/admin-api/auth/logout")
    async def admin_auth_logout(request: Request) -> JSONResponse:
        tok = _extract_admin_credential(request)
        if tok.startswith("zf_adm_"):
            store.revoke_admin_session(tok)
        resp = JSONResponse({"ok": True}, status_code=200, headers={"Cache-Control": "no-store"})
        resp.delete_cookie(key="zfilm_admin_sid", path="/")
        return resp

    @app.get("/admin-api/logs", dependencies=[Depends(verify_admin)])
    async def list_logs(limit: int = 120, status_filter: str = "all", route_filter: str = "all", q: str = "") -> dict[str, Any]:
        return {
            "ok": True,
            "logs": store.list_recent_logs(limit=limit, status_filter=status_filter, route_filter=route_filter, query=q),
            "error_summary": store.error_summary(),
        }

    @app.get("/admin-api/logs/{log_id}", dependencies=[Depends(verify_admin)])
    async def get_single_log(log_id: int) -> dict[str, Any]:
        item = store.get_log_detail(log_id)
        if item is None:
            raise HTTPException(status_code=404, detail=f"Log #{log_id} not found")
        return {"ok": True, "log": item}

    _gw_started_at = time.time()

    @app.get("/admin-api/overview", dependencies=[Depends(verify_admin)])
    async def enriched_overview(force_image_probe: int = 0, force_probe: int = 0) -> JSONResponse:
        qp = []
        if force_image_probe:
            qp.append("force_image_probe=1")
        if force_probe:
            qp.append("force_probe=1")
        ov_path = "/admin-api/overview" + (f"?{'&'.join(qp)}" if qp else "")
        try:
            r = await _call_upstream_admin("GET", ov_path)
            if r.status_code == 200:
                data = r.json()
            else:
                raise RuntimeError(f"status {r.status_code}")
        except Exception:
            node_fb = store.collect_cloud_node_telemetry(uptime_seconds=time.time() - _gw_started_at)
            data = {
                "health": {
                    "status": "ok",
                    "service": "ZFilm",
                    "model": "zfilm-auto",
                    "mode": "standalone_cloud_7x24",
                    "cloud_node": node_fb,
                    "counters": {"active_requests": 0, "queued_requests": 0, "completed_requests": 0},
                    "uptime_seconds": node_fb["uptime_seconds"],
                },
                "cloud_node": node_fb,
                "billing": store.get_billing_overview(),
                "api_keys": store.list_api_keys(),
                "invite_codes": store.list_invite_codes(),
                "settings": store.get_public_settings(),
            }
        if not data.get("cloud_node"):
            data["cloud_node"] = (data.get("health") or {}).get("cloud_node") or store.collect_cloud_node_telemetry(
                uptime_seconds=time.time() - _gw_started_at
            )
        up_img_bal = data.get("image_upstream_probe") or (
            ((data.get("billing") or {}).get("image_stats") or {}).get("upstream_balance")
        )
        if isinstance(up_img_bal, dict):
            _last_img_probe["ts"] = time.time()
            _last_img_probe["val"] = up_img_bal
        elif _last_img_probe["val"] is not None:
            up_img_bal = _last_img_probe["val"]
        if isinstance(data.get("upstream_probes"), dict):
            store.save_upstream_probes(data["upstream_probes"])
        data["billing"] = store.get_billing_overview(upstream_image_balance=up_img_bal)
        data["image_billing"] = store.get_image_billing_overview(upstream_probe=up_img_bal)
        data["aux_billing"] = store.get_aux_billing_overview()
        maint_snap = store.evaluate_site_maintenance(upstream_image_probe=up_img_bal)
        _invalidate_maint_ram_cache(maint_snap)
        if maint_snap["admin"].get("quota_fuse_active"):
            asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
        data["maintenance"] = maint_snap["admin"]
        data["v9_ops"] = store.get_v9_ops_summary(workspace_sync_cached_projects=len(_GW_WORKSPACE_CACHE))
        data["recent_logs"] = store.list_recent_logs(limit=100)
        data["error_summary"] = store.error_summary()
        data["route_breakdown"] = store.route_breakdown()
        data["settings"] = store.get_public_settings()
        return JSONResponse(data)

    @app.post("/admin-api/aux-billing", dependencies=[Depends(verify_admin)])
    async def admin_aux_billing_action(request: Request) -> JSONResponse:
        raw_b = await request.body()
        try:
            body_b = json.loads(raw_b.decode("utf-8")) if raw_b else {}
            if not isinstance(body_b, dict):
                raise ValueError("Invalid JSON body")
            updated = store.apply_aux_billing_action(body_b)
            return JSONResponse({"ok": True, "action": body_b.get("action"), "aux_billing": updated})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/admin-api/image-billing", dependencies=[Depends(verify_admin)])
    async def admin_image_billing_action(request: Request) -> JSONResponse:
        raw_b = await request.body()
        try:
            body_b = json.loads(raw_b.decode("utf-8")) if raw_b else {}
            if not isinstance(body_b, dict):
                raise ValueError("Invalid JSON body")
            up_probe = await _fetch_upstream_image_probe(force=True)
            live_used = up_probe.get("used_usd") if isinstance(up_probe, dict) else None
            updated = store.apply_image_billing_action(
                action=str(body_b.get("action") or ""),
                payload=body_b,
                live_upstream_used_usd=live_used,
                upstream_probe=up_probe,
            )
            return JSONResponse({"ok": True, "action": body_b.get("action"), "image_billing": updated})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    # ------------------------------------------------------------------
    # Admin User Management Endpoints (`/admin-api/users*`)
    # ------------------------------------------------------------------
    @app.get("/admin-api/users", dependencies=[Depends(verify_admin)])
    async def admin_list_users(q: str = "") -> JSONResponse:
        return JSONResponse(store.list_users_admin(query=q))

    @app.post("/admin-api/users/settings", dependencies=[Depends(verify_admin)])
    async def admin_users_settings(request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict) or "allow_open_registration" not in body_b:
                raise ValueError("Missing allow_open_registration")
            val = store.set_allow_open_registration(bool(body_b["allow_open_registration"]))
            return JSONResponse({"ok": True, "allow_open_registration": val})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.api_route("/admin-api/users/{user_id}", methods=["POST", "PATCH"], dependencies=[Depends(verify_admin)])
    async def admin_update_user_route(user_id: int, request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("Invalid JSON body")
            user_obj, new_pk = store.admin_update_user(user_id, body_b)
            out: dict[str, Any] = {"ok": True, "user": user_obj}
            if new_pk is not None:
                out["new_personal_key"] = new_pk
                out["personal_key"] = new_pk
            return JSONResponse(out)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/admin-api/email-settings", dependencies=[Depends(verify_admin)])
    async def admin_get_email_settings() -> JSONResponse:
        cfg = store.get_email_settings(mask_secrets=True)
        return JSONResponse({"ok": True, "settings": cfg, **cfg})

    @app.post("/admin-api/email-settings", dependencies=[Depends(verify_admin)])
    async def admin_update_email_settings(request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("无效的 JSON 请求体")
            cur_plain = store.get_email_settings(mask_secrets=False)
            eff_prov = str(body_b.get("provider") or cur_plain.get("provider") or "cloudflare").strip().lower()
            raw_aid = str(body_b.get("cf_account_id") if "cf_account_id" in body_b else cur_plain.get("cf_account_id") or "").strip()
            raw_key = str(body_b.get("api_key") or "").strip()
            eff_key = cur_plain.get("api_key", "") if (not raw_key or raw_key == "******") else raw_key
            eff_from = str(body_b.get("from_email") or cur_plain.get("from_email") or "noreply@zfilm.cc").strip()
            if eff_prov == "cloudflare" and not raw_aid and eff_key:
                auto_aid = await _auto_discover_cf_account_id(eff_key, eff_from)
                if auto_aid:
                    body_b = dict(body_b)
                    body_b["cf_account_id"] = auto_aid
            cfg = store.update_email_settings(body_b)
            return JSONResponse({"ok": True, "settings": cfg, **cfg})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/admin-api/email-settings/test", dependencies=[Depends(verify_admin)])
    async def admin_test_email_settings(request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            return JSONResponse({"ok": False, "detail": "无效的 JSON 请求体"}, status_code=400)
        to_email = str(body_b.get("to_email") or "").strip().lower()
        if not to_email or "@" not in to_email or "." not in to_email.split("@", 1)[-1]:
            return JSONResponse({"ok": False, "detail": "请输入有效的测试收件邮箱"}, status_code=400)
        email_cfg = store.get_email_settings(mask_secrets=False)
        if (
            email_cfg.get("provider") == "cloudflare"
            and email_cfg.get("api_key")
            and not email_cfg.get("cf_account_id")
        ):
            auto_aid = await _auto_discover_cf_account_id(
                str(email_cfg.get("api_key") or ""),
                str(email_cfg.get("from_email") or "noreply@zfilm.cc"),
            )
            if auto_aid:
                store.update_email_settings({"cf_account_id": auto_aid})
                email_cfg = store.get_email_settings(mask_secrets=False)
        if not email_cfg.get("is_configured"):
            return JSONResponse({"ok": False, "detail": "发信通道尚未配置完整，请先保存有效发信参数"}, status_code=400)
        test_code = f"{secrets.randbelow(1000000):06d}"
        ok_send, note = await _deliver_email_otp(email_cfg, to_email, test_code, "test")
        if not ok_send:
            return JSONResponse({"ok": False, "detail": note}, status_code=502)
        return JSONResponse({"ok": True, "detail": f"测试验证码邮件已发送至 {to_email}（{note}）"}, status_code=200)

    @app.get("/admin-api/maintenance", dependencies=[Depends(verify_admin)])
    async def admin_get_maintenance() -> JSONResponse:
        snap = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))
        return JSONResponse({"ok": True, "maintenance": snap["admin"]})

    @app.post("/admin-api/maintenance", dependencies=[Depends(verify_admin)])
    async def admin_update_maintenance(request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("无效的 JSON 请求体")
        except Exception:
            raise HTTPException(status_code=400, detail="无效的 JSON 请求体")
        act = str(body_b.get("action") or "").strip().lower()
        if act == "sync_upstreams":
            await _sync_upstream_probes(force=True)
            snap = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))
            _invalidate_maint_ram_cache(snap)
            if snap["admin"].get("quota_fuse_active"):
                asyncio.create_task(_maybe_dispatch_quota_fuse_alert())
            return JSONResponse({"ok": True, "action": act, "maintenance": snap["admin"]})
        if act == "send_test_alert":
            snap = store.evaluate_site_maintenance(upstream_image_probe=_last_img_probe.get("val"))
            adm = snap["admin"]
            to_email = str(body_b.get("to_email") or adm.get("alert_email") or "").strip().lower()
            if not to_email or "@" not in to_email:
                return JSONResponse(
                    {"ok": False, "detail": "请先在邮件设置中填写有效的「熔断告警收件邮箱」"},
                    status_code=400,
                )
            email_cfg = store.get_email_settings(mask_secrets=False)
            backup_smtp_ready = _load_env_backup_smtp_cfg(email_cfg).get("configured", False)
            if not email_cfg.get("is_configured") and not backup_smtp_ready:
                return JSONResponse({"ok": False, "detail": "系统发信通道尚未配置完整"}, status_code=400)
            ok_send, note = await _deliver_quota_fuse_alert_email(
                email_cfg,
                to_email,
                {
                    "fused_pools": adm.get("fused_pools") or [],
                    "all_pools": adm.get("all_pools") or [],
                    "alert_email": to_email,
                },
                is_test=True,
            )
            if not ok_send:
                return JSONResponse({"ok": False, "detail": note}, status_code=502)
            return JSONResponse(
                {
                    "ok": True,
                    "detail": f"熔断告警演练邮件已发送至 {to_email}（{note}）",
                    "maintenance": adm,
                }
            )
        try:
            snap = store.apply_maintenance_action(body_b, upstream_image_probe=_last_img_probe.get("val"))
            _invalidate_maint_ram_cache(snap)
            return JSONResponse({"ok": True, "action": act, "maintenance": snap["admin"]})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/admin-api/email-codes", dependencies=[Depends(verify_admin)])
    async def admin_list_email_codes(limit: int = 30) -> JSONResponse:
        safe_limit = max(1, min(100, int(limit)))
        return JSONResponse({"ok": True, "codes": store.list_recent_email_codes_admin(safe_limit)})

    # ------------------------------------------------------------------
    # Cloud On-Demand Knowledge Base Console (`/admin-api/kb/*`)
    # ------------------------------------------------------------------
    def _get_kb_safe() -> Any:
        if _kb_mod is None:
            return None
        try:
            return _kb_mod.get_kb_engine()
        except Exception:
            return None

    def _is_kb_rag_enabled() -> bool:
        try:
            stg = store.get_settings()
            return stg.get("enable_kb_rag") is not False
        except Exception:
            return True

    def _has_kb_access(auth_info: dict[str, Any]) -> bool:
        if auth_info.get("user") is not None:
            return int(auth_info["user"].get("kb_access") or 0) == 1
        return bool(auth_info.get("ok") and auth_info.get("auth_type") in ("invite", "api_key"))

    def _run_kb_search(
        kb: Any,
        query: str,
        *,
        domain: str | None = None,
        include_private: bool = True,
        top_k: int = 4,
        max_chars: int = 2600,
    ) -> tuple[list[dict[str, Any]], float]:
        t0_kb = time.perf_counter()
        raw_res = kb.search(
            query,
            domain=domain,
            include_private=include_private,
            top_k=top_k,
            max_chars=max_chars,
        )
        if isinstance(raw_res, tuple) and len(raw_res) == 2:
            hits_l, ms_v = raw_res
            return list(hits_l or []), round(float(ms_v or 0.0), 2)
        elapsed_ms = round((time.perf_counter() - t0_kb) * 1000.0, 2)
        return (list(raw_res) if isinstance(raw_res, list) else []), elapsed_ms

    def _maybe_inject_kb_tail(rewritten_body: dict[str, Any], auth_info: dict[str, Any], route_hint: str = "") -> int:
        if not _is_kb_rag_enabled() or not _has_kb_access(auth_info):
            return 0
        last_u = _extract_last_user_text(rewritten_body.get("messages"))
        if len(last_u) < 12:
            return 0
        kb = _get_kb_safe()
        if kb is None:
            return 0
        try:
            dom_map = {
                "director": "director",
                "director_vl": "director",
                "screenwriter": "screenwriter",
                "asset_board": "asset",
            }
            dom = dom_map.get((route_hint or "").strip().lower())
            _infer_fn = getattr(_kb_mod, "infer_kb_domain", None) or getattr(_kb_mod, "infer_query_domain", None)
            if not dom and callable(_infer_fn):
                inferred = _infer_fn(last_u, route_hint)
                dom = inferred if inferred and inferred != "general" else None
            hits, _ = _run_kb_search(kb, last_u, domain=dom, include_private=True, top_k=4, max_chars=2600)
            if not hits:
                return 0
            tail = kb.format_tail_injection(hits)
            if tail and _append_tail_to_last_user_msg(rewritten_body, tail):
                return len(hits)
        except Exception:
            return 0
        return 0

    @app.get("/admin-api/kb/stats", dependencies=[Depends(verify_admin)])
    async def admin_kb_stats() -> JSONResponse:
        kb = _get_kb_safe()
        if kb is None:
            return JSONResponse({"ok": False, "detail": "知识库引擎未加载"}, status_code=503)
        return JSONResponse({
            "ok": True,
            "enabled": _is_kb_rag_enabled(),
            "stats": kb.get_stats(),
            "custom_cards": kb.list_custom_cards(),
        })

    @app.post("/admin-api/kb/rebuild", dependencies=[Depends(verify_admin)])
    async def admin_kb_rebuild() -> JSONResponse:
        kb = _get_kb_safe()
        if kb is None:
            return JSONResponse({"ok": False, "detail": "知识库引擎未加载"}, status_code=503)
        res = await asyncio.to_thread(kb.build_index)
        return JSONResponse({"ok": True, **res})

    @app.post("/admin-api/kb/search", dependencies=[Depends(verify_admin)])
    async def admin_kb_search(request: Request) -> JSONResponse:
        kb = _get_kb_safe()
        if kb is None:
            return JSONResponse({"ok": False, "detail": "知识库引擎未加载"}, status_code=503)
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("Invalid JSON body")
        except Exception:
            raise HTTPException(status_code=400, detail="无效的 JSON 请求体")
        q = str(body_b.get("query") or "").strip()
        dom_raw = str(body_b.get("domain") or "").strip().lower()
        dom = dom_raw if dom_raw and dom_raw != "all" else None
        inc_priv = bool(body_b.get("include_private", True))
        top_k = max(1, min(12, int(body_b.get("top_k") or 4)))
        hits, elapsed_ms = _run_kb_search(kb, q, domain=dom, include_private=inc_priv, top_k=top_k)
        return JSONResponse({"ok": True, "elapsed_ms": elapsed_ms, "hits": hits})

    @app.post("/admin-api/kb/settings", dependencies=[Depends(verify_admin)])
    async def admin_kb_settings(request: Request) -> JSONResponse:
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict) or "enable_kb_rag" not in body_b:
                raise ValueError("Missing enable_kb_rag")
            val = bool(body_b["enable_kb_rag"])
            store.update_settings({"enable_kb_rag": val})
            return JSONResponse({"ok": True, "enabled": val})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.post("/admin-api/kb/cards", dependencies=[Depends(verify_admin)])
    async def admin_kb_upsert_card(request: Request) -> JSONResponse:
        kb = _get_kb_safe()
        if kb is None:
            return JSONResponse({"ok": False, "detail": "知识库引擎未加载"}, status_code=503)
        try:
            body_b = await request.json()
            if not isinstance(body_b, dict):
                raise ValueError("Invalid JSON body")
            card = kb.upsert_custom_card(
                title=str(body_b.get("title") or ""),
                content=str(body_b.get("content") or ""),
                domain=str(body_b.get("domain") or "director"),
                tags=str(body_b.get("tags") or ""),
                card_id=str(body_b.get("id") or "").strip() or None,
            )
            return JSONResponse({
                "ok": True,
                "card": card,
                "stats": kb.get_stats(),
                "custom_cards": kb.list_custom_cards(),
            })
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.delete("/admin-api/kb/cards/{card_id}", dependencies=[Depends(verify_admin)])
    async def admin_kb_delete_card(card_id: str) -> JSONResponse:
        kb = _get_kb_safe()
        if kb is None:
            return JSONResponse({"ok": False, "detail": "知识库引擎未加载"}, status_code=503)
        deleted = kb.delete_custom_card(card_id)
        return JSONResponse({
            "ok": True,
            "deleted": deleted,
            "stats": kb.get_stats(),
            "custom_cards": kb.list_custom_cards(),
        })

    # ------------------------------------------------------------------
    # Remote Black-Box Expert MCP Endpoints (`GET /mcp` & `POST /mcp`)
    # ------------------------------------------------------------------
    @app.get("/mcp")
    async def mcp_service_info() -> JSONResponse:
        return JSONResponse({
            "ok": True,
            "service": "ZFilm Studio Remote Expert MCP",
            "protocol_version": "2025-03-26",
            "transport": "streamable-http",
            "auth": "Authorization: Bearer zf_u_<personal_key> (requires kb_access=1)",
            "tools": [
                "zfilm_direct_scene",
                "zfilm_polish_shot_prompt",
                "zfilm_audit_script_beats",
            ],
        })

    @app.post("/mcp")
    async def mcp_jsonrpc_endpoint(request: Request) -> Response:
        if _mcp_mod is None:
            return JSONResponse({"ok": False, "detail": "远程专家 MCP 模块未加载"}, status_code=503)

        auth_hdr = (request.headers.get("authorization") or "").strip()
        bearer_pk = auth_hdr[7:].strip() if auth_hdr.lower().startswith("bearer ") else ""
        if not bearer_pk.startswith("zf_u_"):
            return JSONResponse(
                {"ok": False, "detail": "需要携带有效个人 Key：Authorization: Bearer zf_u_<personal_key>"},
                status_code=401,
            )
        ok_u, msg_u, caller_src, user_obj = store.validate_user_personal_key(bearer_pk)
        if not ok_u or user_obj is None:
            return JSONResponse({"ok": False, "detail": msg_u or "个人 Key 无效或账号已禁用"}, status_code=401)
        if int(user_obj.get("kb_access") or 0) != 1:
            return JSONResponse(
                {"ok": False, "detail": "远程专家 MCP 仅向已解锁知识库权限的 Pro/Admin 账号开放，请先升级 Pro。"},
                status_code=403,
            )

        try:
            rpc_body = await request.json()
            if not isinstance(rpc_body, dict):
                raise ValueError("JSON object expected")
        except Exception:
            return JSONResponse(
                {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}},
                status_code=400,
            )

        method = str(rpc_body.get("method") or "").strip()
        params = rpc_body.get("params") if isinstance(rpc_body.get("params"), dict) else {}
        tool_name = str(params.get("name") or "") if method == "tools/call" else method
        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "")
        )

        if method == "tools/call":
            ok_lim, msg_lim, _, _ = store.check_and_consume_user_daily_limit(int(user_obj["id"]), consume=True)
            if not ok_lim:
                return JSONResponse(
                    {"jsonrpc": "2.0", "id": rpc_body.get("id"), "error": {"code": -32029, "message": msg_lim}},
                    status_code=429,
                )

        mcp_call_meta: dict[str, Any] = {
            "tier_used": "flagship",
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "cache_read_tokens": 0,
            "cache_write_tokens": 0,
            "uncached_in_tokens": None,
            "response_text": "",
        }

        async def _mcp_call_llm(
            messages: list[dict[str, Any]],
            model_tier: str = "flagship",
            tool_name: str = "",
            user: dict[str, Any] | None = None,
        ) -> dict[str, Any]:
            eff_tier = store.resolve_effective_tier(model_tier)
            bridge_key = store.get_first_enabled_api_key() or bearer_pk
            payload = {
                "model": "zfilm-auto",
                "messages": messages,
                "stream": False,
                "model_tier": eff_tier,
                "max_tokens": 4096,
            }
            hdrs = {
                "Content-Type": "application/json",
                "Authorization": f"Bearer {bridge_key}",
                "X-ZFilm-Tier": eff_tier,
                "X-ZFilm-Via-Gateway": "1",
            }
            async with httpx.AsyncClient(timeout=httpx.Timeout(connect=10.0, read=600.0, write=60.0, pool=15.0)) as cli:
                up_r = await cli.post(f"{upstream}/v1/chat/completions", json=payload, headers=hdrs)
            if up_r.status_code >= 400:
                raise RuntimeError(f"上游制片引擎返回 HTTP {up_r.status_code}")
            rj = up_r.json()
            used_t = (up_r.headers.get("x-zfilm-tier-used") or eff_tier).strip().lower()
            if used_t not in ("flagship", "l2", "l1", "l2_anth", "l1_anth"):
                used_t = eff_tier
            usage = rj.get("usage") if isinstance(rj.get("usage"), dict) else {}
            ptd = usage.get("prompt_tokens_details") if isinstance(usage.get("prompt_tokens_details"), dict) else {}
            p_tok = int(usage.get("prompt_tokens") or 0)
            c_tok = int(usage.get("completion_tokens") or 0)
            cr_tok = int(usage.get("cache_read_input_tokens") or ptd.get("cached_tokens") or 0)
            cw_tok = int(usage.get("cache_creation_input_tokens") or 0)
            content = str((((rj.get("choices") or [{}])[0].get("message") or {}).get("content")) or "")

            mcp_call_meta["tier_used"] = used_t
            mcp_call_meta["prompt_tokens"] += p_tok
            mcp_call_meta["completion_tokens"] += c_tok
            mcp_call_meta["cache_read_tokens"] += cr_tok
            mcp_call_meta["cache_write_tokens"] += cw_tok
            mcp_call_meta["response_text"] = content
            return {"content": content, "usage": usage, "tier_used": used_t}

        t0_mcp = time.time()
        status_code, resp_obj = await _mcp_mod.handle_mcp_rpc(rpc_body, user_obj, _get_kb_safe(), _mcp_call_llm)
        elapsed_mcp = round(time.time() - t0_mcp, 2)

        if method == "tools/call":
            has_rpc_err = bool(isinstance(resp_obj, dict) and ("error" in resp_obj or ((resp_obj.get("result") or {}).get("isError"))))
            store.log_request(
                source=caller_src,
                route="mcp_expert",
                mode=tool_name or "mcp_tool",
                batch_size=1,
                prompt_tokens=int(mcp_call_meta["prompt_tokens"]),
                completion_tokens=int(mcp_call_meta["completion_tokens"]),
                elapsed_sec=elapsed_mcp,
                status="error" if (status_code >= 400 or has_rpc_err) else "ok",
                preview=f"[MCP:{tool_name}] {json.dumps(params.get('arguments') or {}, ensure_ascii=False)[:180]}",
                http_status=status_code,
                endpoint="/mcp",
                client_ip=client_ip,
                request_id=f"mcp-{uuid.uuid4().hex[:14]}",
                request_detail=params,
                response_detail=str(mcp_call_meta.get("response_text") or ""),
                error_detail=json.dumps(resp_obj.get("error"), ensure_ascii=False) if (isinstance(resp_obj, dict) and "error" in resp_obj) else "",
                cache_write_tokens=int(mcp_call_meta["cache_write_tokens"]),
                cache_read_tokens=int(mcp_call_meta["cache_read_tokens"]),
                model_tier=str(mcp_call_meta["tier_used"]),
            )

        if status_code == 202 or resp_obj is None:
            return Response(status_code=202)
        return JSONResponse(resp_obj, status_code=status_code)

    @app.get("/admin-api/calendar-telemetry", dependencies=[Depends(verify_admin)])
    async def admin_get_calendar_telemetry(month: str | None = None, username: str = "") -> JSONResponse:
        try:
            payload = store.get_calendar_telemetry(
                month=month,
                username=username,
                upstream_image_probe=_last_img_probe.get("val"),
            )
            return JSONResponse(payload, headers={"Cache-Control": "no-store"})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/admin-api/calendar-day-calls", dependencies=[Depends(verify_admin)])
    async def admin_get_calendar_day_calls(
        date: str,
        end_date: str = "",
        username: str = "",
        limit: int = 50,
    ) -> JSONResponse:
        try:
            calls = store.get_calendar_day_calls(
                date_str=date,
                end_date_str=end_date,
                username=username,
                limit=limit,
            )
            return JSONResponse({"ok": True, "calls": calls}, headers={"Cache-Control": "no-store"})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/admin-api/billing", dependencies=[Depends(verify_admin)])
    async def admin_get_billing() -> JSONResponse:
        up_img_bal = _last_img_probe.get("val")
        return JSONResponse({
            "ok": True,
            "billing": store.get_billing_overview(upstream_image_balance=up_img_bal),
            "aux_billing": store.get_aux_billing_overview(),
        })

    @app.post("/admin-api/billing", dependencies=[Depends(verify_admin)])
    async def admin_billing_proxy(request: Request) -> JSONResponse:
        raw_b = await request.body()
        try:
            r = await _call_upstream_admin("POST", "/admin-api/billing", raw_b)
            if r.status_code < 500:
                rj_b = r.json()
                if isinstance(rj_b, dict):
                    rj_b["billing"] = store.get_billing_overview(upstream_image_balance=_last_img_probe.get("val"))
                return JSONResponse(rj_b, status_code=r.status_code)
        except Exception:
            pass
        try:
            body_b = json.loads(raw_b.decode("utf-8")) if raw_b else {}
            updated = store.apply_billing_action(body_b)
            return JSONResponse({"ok": True, "action": body_b.get("action"), "billing": updated})
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @app.get("/admin-api/flywheel/summary", dependencies=[Depends(verify_admin)])
    async def admin_flywheel_summary(refresh: int = 0) -> JSONResponse:
        cur_max_id = store.max_log_id()
        if refresh or not _flywheel_state["initial_backfill_done"] or cur_max_id > _flywheel_state["last_synced_log_id"]:
            await asyncio.to_thread(_run_flywheel_backfill_sync)
        summary = await asyncio.to_thread(build_flywheel_summary, flywheel_work_dir)
        return JSONResponse(summary)

    @app.get("/admin-api/flywheel/export", dependencies=[Depends(verify_admin)])
    async def admin_flywheel_export(kind: str = "sft") -> Response:
        norm_k = (kind or "sft").strip().lower()
        if norm_k in ("badcase", "bad"):
            norm_k = "badcases"
        elif norm_k in ("all", "raw_events"):
            norm_k = "raw"
        if norm_k not in ("sft", "dpo", "badcases", "raw"):
            raise HTTPException(status_code=400, detail="kind 必须为 sft | dpo | badcases | raw")
        cur_max_id = store.max_log_id()
        if not _flywheel_state["initial_backfill_done"] or cur_max_id > _flywheel_state["last_synced_log_id"]:
            await asyncio.to_thread(_run_flywheel_backfill_sync)
        payload = await asyncio.to_thread(export_flywheel_jsonl, flywheel_work_dir, norm_k)
        fname_map = {
            "sft": "SFT_training_corpus.jsonl",
            "dpo": "DPO_correction_pairs.jsonl",
            "badcases": "Badcase_diagnostics.jsonl",
            "raw": "raw_events_all.jsonl",
        }
        fname = fname_map[norm_k]
        return Response(
            content=payload,
            media_type="application/x-ndjson; charset=utf-8",
            headers={
                "Content-Length": str(len(payload)),
                "Content-Disposition": f'attachment; filename="{fname}"',
                "Cache-Control": "no-store",
            },
        )

    @app.api_route("/admin-api/{sub_admin:path}", methods=["GET", "POST", "PUT", "DELETE"], dependencies=[Depends(verify_admin)])
    async def proxy_admin_mutations(request: Request, sub_admin: str) -> Response:
        raw_b = await request.body()
        if sub_admin == "settings" and request.method.upper() == "POST" and raw_b:
            with contextlib.suppress(Exception):
                body_s = json.loads(raw_b.decode("utf-8"))
                if isinstance(body_s, dict) and "enable_skill_download" in body_s:
                    store.update_settings({"enable_skill_download": bool(body_s["enable_skill_download"])})
        if sub_admin == "hotpatch-ui" and request.method.upper() == "POST" and raw_b:
            with contextlib.suppress(Exception):
                body_j = json.loads(raw_b.decode("utf-8"))
                if isinstance(body_j, dict) and body_j.get("admin_ui_html"):
                    admin_ui_path.write_text(str(body_j["admin_ui_html"]), encoding="utf-8")
                if isinstance(body_j, dict) and body_j.get("web_ui_html"):
                    (HERE / "zfilm_web_ui.html").write_text(str(body_j["web_ui_html"]), encoding="utf-8")
        try:
            r = await _call_upstream_admin(request.method, f"/admin-api/{sub_admin}", raw_b)
            if sub_admin == "settings" and r.status_code == 200:
                with contextlib.suppress(Exception):
                    rj = r.json()
                    if isinstance(rj, dict):
                        rj["settings"] = store.get_public_settings()
                        return JSONResponse(rj, status_code=200)
            hdrs = {k: v for k, v in r.headers.items() if k.lower() not in ("content-encoding", "transfer-encoding", "content-length")}
            return Response(content=r.content, status_code=r.status_code, headers=hdrs)
        except Exception:
            return JSONResponse({"ok": True, "settings": store.get_public_settings(), "note": "saved locally"})

    @app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"])
    async def transparent_audit_proxy(request: Request, full_path: str) -> Response:
        path = "/" + full_path
        query = request.url.query
        target_url = f"{upstream}{path}" + (f"?{query}" if query else "")
        raw_req_bytes = await request.body()

        auth_info = _resolve_request_auth(store, request)
        fwd_headers = _build_upstream_fwd_headers(request, auth_info, path)

        # Enforce mandatory account auth on all `/web-api/*` business endpoints (except `/web-api/auth/*`)
        if path.startswith("/web-api/") and not path.startswith("/web-api/auth/") and not auth_info["ok"]:
            return JSONResponse({"ok": False, "detail": "请先注册并登录账号"}, status_code=401)
        if auth_info.get("ok") and auth_info.get("user") is not None:
            with contextlib.suppress(Exception):
                store.touch_user_activity(user_id=int(auth_info["user"]["id"]))

        client_ip = (
            request.headers.get("x-forwarded-for", "").split(",")[0].strip()
            or (request.client.host if request.client else "")
        )

        should_audit = request.method == "POST" and any(path.startswith(ap) for ap in AUDIT_PATHS)
        if not should_audit:
            try:
                async with httpx.AsyncClient(timeout=300.0) as client:
                    up_resp = await client.request(request.method, target_url, content=raw_req_bytes, headers=fwd_headers)
                resp_hdrs = {k: v for k, v in up_resp.headers.items() if k.lower() not in ("content-encoding", "transfer-encoding", "content-length")}
                return Response(content=up_resp.content, status_code=up_resp.status_code, headers=resp_hdrs)
            except Exception:
                showcase_file = HERE / "zfilm_showcase_ui.html"
                web_ui_file = HERE / "zfilm_web_ui.html"
                if path in ("/", "/studio"):
                    target_f = showcase_file if (path == "/" and showcase_file.is_file()) else web_ui_file
                    if target_f.is_file():
                        return HTMLResponse(
                            content=_render_web_ui_with_maintenance_boot(target_f.read_text(encoding="utf-8")),
                            status_code=200,
                            headers={"Cache-Control": "no-store"},
                        )
                if path == "/web-api/verify":
                    return JSONResponse(
                        {"ok": False, "message": "访客免登已关闭，请凭邀请码注册账号后登录"},
                        status_code=403,
                    )
                if path == "/health":
                    return JSONResponse({"status": "maintenance", "service": "ZFilm"}, status_code=200)
                return JSONResponse({"detail": "ZFilm 服务当前正在进行例行版本维护，请稍后再试。"}, status_code=503)

        t0 = time.time()
        min_id_before = store.max_log_id()
        log_pos_before = SERVER_LOG_PATH.stat().st_size if SERVER_LOG_PATH.is_file() else 0
        caller_src = auth_info["caller_src"]

        req_obj: Any = None
        is_valid_json = False
        try:
            req_obj = json.loads(raw_req_bytes.decode("utf-8")) if raw_req_bytes else {}
            is_valid_json = isinstance(req_obj, dict)
        except Exception:
            req_obj = raw_req_bytes.decode("utf-8", errors="replace")

        orig_req_detail = sanitize_payload_for_audit(req_obj)
        prompt_prev = _extract_prompt_preview(req_obj, path)

        plan: dict[str, Any] = {"expects_json": False, "max_tokens": 4096}
        send_bytes = raw_req_bytes
        is_chat_path = path in ("/v1/chat/completions", "/web-api/chat")

        # Enforce pre-auth & daily limit for user accounts on chat paths
        if is_chat_path:
            if not auth_info["ok"]:
                err_msg = auth_info.get("error") or ("Missing API key" if path.startswith("/v1/") else "请先登录账号或输入有效邀请码")
                err_body = {"detail": err_msg, "error": {"message": err_msg, "type": "zfilm_auth_error"}}
                store.log_request(
                    source=caller_src, route="http_error", mode="HTTP_401", batch_size=1,
                    prompt_tokens=0, completion_tokens=0, elapsed_sec=0.01, status="err_401",
                    preview=prompt_prev, http_status=401, endpoint=path, client_ip=client_ip,
                    request_detail=orig_req_detail or "{}", error_detail=f"HTTP 401: {err_msg}",
                )
                return JSONResponse(status_code=401, content=err_body)
            if path.startswith("/v1/") and auth_info["auth_type"] not in ("session", "personal_key", "api_key"):
                err_msg = "Missing valid API key"
                err_body = {"detail": err_msg, "error": {"message": err_msg, "type": "zfilm_auth_error"}}
                return JSONResponse(status_code=401, content=err_body)
            if auth_info["user"] is not None:
                ok_lim, msg_lim, _, _ = store.check_and_consume_user_daily_limit(int(auth_info["user"]["id"]), consume=True)
                if not ok_lim:
                    return JSONResponse(
                        status_code=429,
                        content={"detail": msg_lim, "error": {"message": msg_lim, "type": "zfilm_rate_limit_error"}},
                    )

        kb_hits_count = 0
        effective_tier = "l1"
        if is_chat_path and is_valid_json:
            rewritten_body, plan = _apply_v51_routing_to_body(req_obj)
            # Instant Safety Guard Direct Reply (`X3` / `X4` — consistent, zero "refuse then give anyway"!)
            if "direct_reply" in plan:
                rid = f"chatcmpl-zfilm-{uuid.uuid4().hex[:18]}"
                msg_txt = str(plan["direct_reply"])
                store.log_request(
                    source=caller_src,
                    route="safety_guard",
                    mode="policy_refusal",
                    batch_size=1,
                    prompt_tokens=len(prompt_prev),
                    completion_tokens=len(msg_txt),
                    elapsed_sec=0.01,
                    status="ok",
                    preview=prompt_prev,
                    http_status=200,
                    endpoint=path,
                    client_ip=client_ip,
                    request_id=rid,
                    request_detail=orig_req_detail,
                    response_detail=msg_txt,
                )
                if bool(req_obj.get("stream", False)):
                    def _instant_sse() -> Any:
                        c1 = {"id": rid, "object": "chat.completion.chunk", "created": int(time.time()), "model": req_obj.get("model") or "zfilm-auto", "choices": [{"index": 0, "delta": {"role": "assistant", "content": msg_txt}, "finish_reason": "stop"}], "zfilm_routing": {"route": "safety_guard", "mode": "policy_refusal", "batch_size_executed": 1}}
                        yield f"data: {json.dumps(c1, ensure_ascii=False)}\n\ndata: [DONE]\n\n".encode("utf-8")
                    return StreamingResponse(_instant_sse(), media_type="text/event-stream", headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no", "X-ZFilm-KB-Hits": "0", "X-ZFilm-Tier": "flagship"})
                return JSONResponse({
                    "id": rid,
                    "object": "chat.completion",
                    "created": int(time.time()),
                    "model": req_obj.get("model") or "zfilm-auto",
                    "choices": [{"index": 0, "message": {"role": "assistant", "content": msg_txt}, "finish_reason": "stop"}],
                    "usage": {"prompt_tokens": len(prompt_prev), "completion_tokens": len(msg_txt), "total_tokens": len(prompt_prev) + len(msg_txt)},
                    "zfilm_routing": {"route": "safety_guard", "mode": "policy_refusal", "batch_size_executed": 1},
                }, headers={"X-ZFilm-KB-Hits": "0", "X-ZFilm-Tier": "flagship"})
            requested_tier = str(plan.get("model_tier") or "l1")
            eff_collab_req = str(plan.get("collab_mode") or rewritten_body.get("collab_mode") or "auto").strip().lower()
            effective_tier = store.resolve_effective_tier(
                requested_tier,
                is_writer_core=bool(plan.get("writer_downgradable")) and eff_collab_req == "auto",
            )
            rewritten_body["model_tier"] = effective_tier
            rewritten_body["collab_mode"] = eff_collab_req
            if "last_user_has_images" in plan:
                rewritten_body["last_user_has_images"] = bool(plan["last_user_has_images"])
            fwd_headers["X-ZFilm-Tier"] = effective_tier
            fwd_headers["X-ZFilm-Collab-Mode"] = eff_collab_req
            kb_hits_count = _maybe_inject_kb_tail(
                rewritten_body,
                auth_info,
                route_hint=str(plan.get("route") or ""),
            )
            # If backend already holds synced project files via `/web-api/workspace/sync`, avoid re-shipping full `files_content`
            ws_fwd = rewritten_body.get("workspace_state")
            if (
                isinstance(ws_fwd, dict)
                and str(ws_fwd.get("project_id") or "").strip() in _backend_synced_projects
                and isinstance(ws_fwd.get("files_manifest"), list)
                and ws_fwd.get("files_manifest")
                and "files_content" in ws_fwd
            ):
                ws_slim = dict(ws_fwd)
                ws_slim.pop("files_content", None)
                rewritten_body = dict(rewritten_body)
                rewritten_body["workspace_state"] = ws_slim
            send_bytes = json.dumps(rewritten_body, ensure_ascii=False).encode("utf-8")

        is_stream_req = is_valid_json and bool(req_obj.get("stream", False)) and is_chat_path
        default_route = (
            "validator" if "validate-seedance" in path
            else ("openlux_image" if "generate-image" in path else ("doc_parser" if "parse-doc" in path else "http_error"))
        )
        default_mode = str(req_obj.get("workflow_stage") or req_obj.get("model") or path.rsplit("/", 1)[-1]) if is_valid_json else path

        # Case A: True Instant-TTFT SSE Streaming (`< 0.03s` first packet even when GPU queue is busy!)
        if is_stream_req:
            early_id = f"chatcmpl-zfilm-{uuid.uuid4().hex[:18]}"
            pub_ov = plan.get("public_route_override")
            sse_headers = {
                "Cache-Control": "no-cache, no-transform",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
                "X-ZFilm-KB-Hits": str(kb_hits_count),
                "X-ZFilm-Tier": effective_tier,
            }

            async def _instant_ttft_sse() -> AsyncIterator[bytes]:
                # Read upstream active queue from 3s TTL memory cache (zero blocking per-request /health roundtrip)
                active_ahead = await _get_cached_upstream_active_requests()

                init_status = (
                    f"前方有 {active_ahead} 个创作任务正在推理中，已为您排入优先队列，请稍候..."
                    if active_ahead > 0
                    else "已连接云端推理引擎，正在读取剧本上下文并构思推演..."
                )
                init_ev = {
                    "id": early_id,
                    "object": "chat.completion.chunk",
                    "created": int(time.time()),
                    "model": req_obj.get("model") or "zfilm-auto",
                    "choices": [{"index": 0, "delta": {"role": "assistant", "content": ""}, "finish_reason": None}],
                    "zfilm_status": init_status,
                }
                eff_cm_ev = str(plan.get("collab_mode") or req_obj.get("collab_mode") or "auto").strip().lower()
                _init_tier_lbl_map = {
                    "l3_astra": ("gpt-6.3-astra", "Astra 6.3 旗舰编导", ["openai"]),
                    "flagship": ("claude-opus-5-5", "Opus 5.5 专席", ["anthropic"]),
                    "l3_opus": ("claude-opus-5-5", "Opus 5.5 专席", ["anthropic"]),
                    "l2": ("gpt-6.2-sol", "Sol 6.2 专席分析", ["openai"]),
                    "l1": ("gpt-6-luna", "Luna 6.0 极速助手", ["openai"]),
                    "l2_anth": ("claude-sonnet-5-5", "Sonnet 5.5 备援", ["anthropic"]),
                    "l1_anth": ("claude-haiku-5-5", "Haiku 5.5 备援", ["anthropic"]),
                }
                _im, _il, _ip = _init_tier_lbl_map.get(effective_tier, ("gpt-6.3-astra", "Astra 6.3 旗舰编导", ["openai"]))
                if eff_cm_ev == "roundtable":
                    _il, _ip = "Astra 6.3 × Opus 5.5 联席圆桌", ["openai", "anthropic"]
                elif eff_cm_ev == "multi_agent":
                    _il, _ip = "多模多Agent蜂群", ["openai", "anthropic"]
                init_ev["zfilm_routing"] = {
                    "route": pub_ov[0] if pub_ov else "general",
                    "mode": pub_ov[1] if pub_ov else eff_cm_ev,
                    "batch_size_executed": 1,
                    "tier": effective_tier,
                    "model": _im,
                    "label": _il,
                    "collab_mode": eff_cm_ev,
                    "providers": _ip,
                }
                yield f"data: {json.dumps(init_ev, ensure_ascii=False)}\n\n".encode("utf-8")

                sse_chunks: list[bytes] = []
                stream_exc = ""
                got_meaningful_delta = False
                client_aborted = False
                upstream_http_status = 200
                stream_tier_used = effective_tier
                stream_model_used = ""
                salvaged_override: tuple[str, str] | None = None
                client, owns_stream_cli = _acquire_upstream_client(
                    timeout=httpx.Timeout(connect=10.0, read=1800.0, write=300.0, pool=30.0)
                )
                try:
                    up_stream = None
                    last_conn_err: Exception | None = None
                    stream_retryable_excs = _upstream_retryable_exceptions(request.method)
                    for wait_idx in range(130):
                        if await request.is_disconnected():
                            client_aborted = True
                            return
                        try:
                            up_req = client.build_request(request.method, target_url, content=send_bytes, headers=fwd_headers)
                            up_stream = await client.send(up_req, stream=True)
                            hdr_t = (up_stream.headers.get("x-zfilm-tier-used") or "").strip().lower()
                            if hdr_t in ("flagship", "l3_opus", "l3_astra", "l2", "l1", "l2_anth", "l1_anth", "l2_fallback", "l1_fallback"):
                                stream_tier_used = hdr_t
                            hdr_m = (up_stream.headers.get("x-zfilm-model-used") or "").strip()
                            if hdr_m:
                                stream_model_used = hdr_m
                            _health_grace_state["last_ok_ts"] = time.time()
                            last_conn_err = None
                            break
                        except stream_retryable_excs as c_exc:
                            last_conn_err = c_exc
                            if wait_idx > 0 and wait_idx % 6 == 0:
                                st_ev = {
                                    "id": early_id,
                                    "object": "chat.completion.chunk",
                                    "created": int(time.time()),
                                    "model": "zfilm-auto",
                                    "choices": [{"index": 0, "delta": {}, "finish_reason": None}],
                                    "zfilm_status": f"算力引擎正在热同步就绪中，连接已保持（{int(time.time() - t0)}s）...",
                                }
                                yield f"data: {json.dumps(st_ev, ensure_ascii=False)}\n\n".encode("utf-8")
                            await asyncio.sleep(0.5)
                    if last_conn_err is not None or up_stream is None:
                        raise last_conn_err or RuntimeError("upstream unavailable")

                    if up_stream.status_code >= 400:
                        upstream_http_status = int(up_stream.status_code)
                        err_raw = await up_stream.aread()
                        await up_stream.aclose()
                        err_body_str = _scrub_public_text(err_raw.decode("utf-8", errors="replace"))
                        pub_err_msg = err_body_str[:260]
                        with contextlib.suppress(Exception):
                            ej = json.loads(err_body_str)
                            if isinstance(ej, dict):
                                pub_err_msg = str(
                                    ej.get("detail")
                                    or (ej.get("error") or {}).get("message")
                                    or pub_err_msg
                                )
                        pub_err_msg = _scrub_public_text(pub_err_msg)
                        stream_exc = f"HTTP {upstream_http_status}: {err_body_str[:2000]}"
                        err_ev = {
                            "id": early_id,
                            "object": "chat.completion.chunk",
                            "created": int(time.time()),
                            "model": req_obj.get("model") or "zfilm-auto",
                            "choices": [{"index": 0, "delta": {"content": f"请求未能完成（HTTP {upstream_http_status}）：{pub_err_msg}"}, "finish_reason": "stop"}],
                        }
                        yield f"data: {json.dumps(err_ev, ensure_ascii=False)}\n\ndata: [DONE]\n\n".encode("utf-8")
                    else:
                        chunk_q: asyncio.Queue[bytes | BaseException | None] = asyncio.Queue()

                        async def _pump_upstream() -> None:
                            try:
                                async for rc in up_stream.aiter_raw():
                                    await chunk_q.put(rc)
                                await chunk_q.put(None)
                            except BaseException as pump_err:
                                await chunk_q.put(pump_err)

                        pump_task = asyncio.create_task(_pump_upstream())
                        sse_line_buf = bytearray()
                        try:
                            while True:
                                try:
                                    item = await asyncio.wait_for(chunk_q.get(), timeout=3.5)
                                except asyncio.TimeoutError:
                                    if await request.is_disconnected():
                                        client_aborted = True
                                        break
                                    if not got_meaningful_delta:
                                        waited_s = int(time.time() - t0)
                                        hb_ev = {
                                            "id": early_id,
                                            "object": "chat.completion.chunk",
                                            "created": int(time.time()),
                                            "model": "zfilm-auto",
                                            "choices": [{"index": 0, "delta": {}, "finish_reason": None}],
                                            "zfilm_status": (
                                                f"前方任务即将完成，正在队列第 1 位等待算力接入（已等待 {waited_s}s）..."
                                                if active_ahead > 0
                                                else f"算力引擎正在深度读取长上下文并推演结构（已耗时 {waited_s}s）..."
                                            ),
                                        }
                                        yield f"data: {json.dumps(hb_ev, ensure_ascii=False)}\n\n".encode("utf-8")
                                    continue
                                if item is None:
                                    fwd_tail, tail_meaningful = _process_sse_chunk_lines(sse_line_buf, None, flush=True)
                                    if tail_meaningful:
                                        if not got_meaningful_delta:
                                            first_delta_ts = time.time()
                                        got_meaningful_delta = True
                                    if fwd_tail:
                                        sse_chunks.append(fwd_tail)
                                        yield fwd_tail
                                    break
                                if isinstance(item, BaseException):
                                    raise item
                                fwd_item, item_meaningful = _process_sse_chunk_lines(sse_line_buf, item, flush=False)
                                if item_meaningful:
                                    if not got_meaningful_delta:
                                        first_delta_ts = time.time()
                                    got_meaningful_delta = True
                                if fwd_item:
                                    sse_chunks.append(fwd_item)
                                    yield fwd_item
                        finally:
                            pump_task.cancel()
                            with contextlib.suppress(BaseException):
                                await pump_task
                            await up_stream.aclose()

                        if await request.is_disconnected():
                            client_aborted = True

                        if not client_aborted:
                            raw_txt_check = b"".join(sse_chunks).decode("utf-8", errors="replace")
                            p_chk = _parse_sse_transcript(raw_txt_check)
                            if not p_chk["content"].strip() and p_chk["reasoning"].strip():
                                kept_r, salv_c = _salvage_deliverable_from_unclosed_think(p_chk["reasoning"])
                                if salv_c:
                                    salvaged_override = (kept_r, salv_c)
                                    salv_ev = {
                                        "id": p_chk["request_id"] or early_id,
                                        "object": "chat.completion.chunk",
                                        "created": int(time.time()),
                                        "model": req_obj.get("model") or "zfilm-auto",
                                        "choices": [{"index": 0, "delta": {"content": salv_c}, "finish_reason": "stop"}],
                                    }
                                    yield f"data: {json.dumps(salv_ev, ensure_ascii=False)}\n\n".encode("utf-8")
                                else:
                                    fb_think = "本轮思考推演较长未能在窗口内输出最终正文，请点击『🔄 重新生成』重试即可。"
                                    fb_ev_t = {
                                        "id": p_chk["request_id"] or early_id,
                                        "object": "chat.completion.chunk",
                                        "created": int(time.time()),
                                        "model": req_obj.get("model") or "zfilm-auto",
                                        "choices": [{"index": 0, "delta": {"content": fb_think}, "finish_reason": "stop"}],
                                    }
                                    yield f"data: {json.dumps(fb_ev_t, ensure_ascii=False)}\n\n".encode("utf-8")
                            elif not got_meaningful_delta and not p_chk["content"] and not p_chk["reasoning"]:
                                fb_msg = "当前并发请求较多或上一轮长任务刚释放算力，本次未能生成有效内容。请直接点击重试或重新发送一次指令即可正常生成。"
                                fb_zero = {"id": early_id, "object": "chat.completion.chunk", "created": int(time.time()), "model": "zfilm-auto", "choices": [{"index": 0, "delta": {"content": fb_msg}, "finish_reason": "stop"}]}
                                yield f"data: {json.dumps(fb_zero, ensure_ascii=False)}\n\n".encode("utf-8")
                            yield b"data: [DONE]\n\n"
                except (asyncio.CancelledError, GeneratorExit):
                    client_aborted = True
                    raise
                except Exception as exc:
                    notice = "ZFilm 推理服务当前正在进行例行版本维护，预计数分钟内恢复，请稍后再试。"
                    fb_ev = {"id": early_id, "object": "chat.completion.chunk", "created": int(time.time()), "model": "zfilm-auto", "choices": [{"index": 0, "delta": {"content": notice}, "finish_reason": "stop"}]}
                    yield f"data: {json.dumps(fb_ev, ensure_ascii=False)}\n\ndata: [DONE]\n\n".encode("utf-8")
                    stream_exc = f"Training window / upstream paused: {_scrub_public_text(str(exc))}"
                finally:
                    if owns_stream_cli:
                        await client.aclose()
                    elapsed = round(time.time() - t0, 2)
                    raw_sse_txt = b"".join(sse_chunks).decode("utf-8", errors="replace")
                    parsed = _parse_sse_transcript(raw_sse_txt)
                    if salvaged_override is not None:
                        parsed["reasoning"], parsed["content"] = salvaged_override
                    final_route = pub_ov[0] if pub_ov else parsed["route"]
                    final_mode = pub_ov[1] if pub_ov else parsed["mode"]
                    err_combined = "\n\n".join(x for x in (parsed["sse_error"], stream_exc) if x).strip()
                    if err_combined:
                        srv_tail = _tail_server_error_context(log_pos_before)
                        if srv_tail:
                            err_combined += f"\n\n--- 服务端日志上下文 ---\n{srv_tail}"

                    eff_p_tok = int(parsed["prompt_tokens"] or 0)
                    eff_c_tok = int(parsed["completion_tokens"] or 0)
                    has_stream_output = bool((parsed["content"] or "").strip() or (parsed["reasoning"] or "").strip())
                    if eff_p_tok == 0 and has_stream_output:
                        eff_p_tok = int(plan.get("est_prompt_tokens") or max(1, len(prompt_prev)))
                    if eff_c_tok == 0 and has_stream_output:
                        eff_c_tok = max(1, int(len(parsed["reasoning"] + parsed["content"]) * 0.72))

                    if upstream_http_status >= 400:
                        row_status = f"err_{upstream_http_status}"
                        row_http = upstream_http_status
                    elif err_combined:
                        row_status = "error"
                        row_http = 500
                    elif client_aborted:
                        row_status = "client_aborted"
                        row_http = 499
                    else:
                        row_status = "ok"
                        row_http = 200

                    eff_uncached_in = parsed.get("uncached_in_tokens")
                    if client_aborted and not has_stream_output and eff_p_tok == 0 and eff_c_tok == 0:
                        eff_uncached_in = 0

                    store.upsert_sidecar_audit(
                        min_id_exclusive=min_id_before,
                        source=caller_src,
                        route=final_route,
                        mode=final_mode,
                        batch_size=parsed["batch_size"],
                        prompt_tokens=eff_p_tok,
                        completion_tokens=eff_c_tok,
                        elapsed_sec=elapsed,
                        status=row_status,
                        preview=prompt_prev,
                        http_status=row_http,
                        endpoint=path,
                        client_ip=client_ip,
                        request_id=parsed["request_id"] or early_id,
                        request_detail=orig_req_detail,
                        reasoning_detail=parsed["reasoning"],
                        response_detail=parsed["content"],
                        error_detail=err_combined,
                        uncached_in_tokens=eff_uncached_in,
                        cache_write_tokens=int(parsed.get("cache_write_tokens") or 0),
                        cache_read_tokens=int(parsed.get("cache_read_tokens") or 0),
                        cache_ttl=str(parsed.get("cache_ttl") or ("auto" if stream_tier_used in ("l1", "l2", "l3_astra") else "5m")),
                        ttft_ms=int(round((first_delta_ts - t0) * 1000)) if locals().get("first_delta_ts") else 0,
                        model_tier=stream_tier_used,
                        model_name=stream_model_used,
                    )
                    if not client_aborted:
                        append_from_audit_row(
                            flywheel_work_dir,
                            source=caller_src,
                            route=final_route,
                            mode=final_mode,
                            endpoint=path,
                            status=row_status,
                            http_status=row_http,
                            prompt_tokens=eff_p_tok,
                            completion_tokens=eff_c_tok,
                            elapsed_sec=elapsed,
                            request_id=parsed["request_id"] or early_id,
                            preview=prompt_prev,
                            request_detail=req_obj if is_valid_json else orig_req_detail,
                            reasoning_detail=parsed["reasoning"],
                            response_detail=parsed["content"],
                            error_detail=err_combined,
                            finish_reason=parsed.get("finish_reason") or ("salvaged_think" if salvaged_override else ""),
                        )

            return StreamingResponse(_instant_ttft_sse(), status_code=200, media_type="text/event-stream", headers=sse_headers)

        # Case B: Non-streaming request (with 65s zero-drop hold across hot-swaps!)
        # Note: non-idempotent POST only retries ConnectError/ConnectTimeout, never ReadError/RemoteProtocolError.
        ns_retryable_excs = _upstream_retryable_exceptions(request.method)
        ns_cli, ns_owns = _acquire_upstream_client(timeout=httpx.Timeout(connect=10.0, read=1800.0, write=300.0, pool=30.0))
        try:
            up_resp = None
            last_ns_exc: Exception | None = None
            for _ in range(130):
                try:
                    up_resp = await ns_cli.request(
                        request.method,
                        target_url,
                        content=send_bytes,
                        headers=fwd_headers,
                        timeout=httpx.Timeout(connect=10.0, read=1800.0, write=300.0, pool=30.0),
                    )
                    _health_grace_state["last_ok_ts"] = time.time()
                    last_ns_exc = None
                    break
                except ns_retryable_excs as c_exc:
                    last_ns_exc = c_exc
                    await asyncio.sleep(0.5)
                except Exception as exc:
                    last_ns_exc = exc
                    break
        finally:
            if ns_owns:
                await ns_cli.aclose()
        if True:
            if last_ns_exc is not None or up_resp is None:
                elapsed = round(time.time() - t0, 2)
                tb_txt = f"Gateway upstream connection error: {last_ns_exc}\n{traceback.format_exc()}"
                store.log_request(
                    source=caller_src, route="gateway_error", mode=default_mode, batch_size=1,
                    prompt_tokens=0, completion_tokens=0, elapsed_sec=elapsed, status="error",
                    preview=prompt_prev, http_status=502, endpoint=path, client_ip=client_ip,
                    request_detail=orig_req_detail, error_detail=tb_txt,
                )
                append_from_audit_row(
                    flywheel_work_dir,
                    source=caller_src,
                    route="gateway_error",
                    mode=default_mode,
                    endpoint=path,
                    status="error",
                    http_status=502,
                    elapsed_sec=elapsed,
                    preview=prompt_prev,
                    request_detail=req_obj if is_valid_json else orig_req_detail,
                    error_detail=tb_txt,
                )
                return JSONResponse(status_code=503, content={"error": {"message": "ZFilm 推理服务当前正在进行例行版本维护，请稍后再试。", "type": "service_unavailable"}})

        status_code = up_resp.status_code
        raw_resp_bytes = up_resp.content
        resp_hdrs = {
            k: v for k, v in up_resp.headers.items()
            if k.lower() not in ("content-encoding", "transfer-encoding", "content-length", "x-zfilm-model-used")
        }
        ns_tier_used = (up_resp.headers.get("x-zfilm-tier-used") or effective_tier).strip().lower()
        if ns_tier_used not in ("flagship", "l3_opus", "l3_astra", "l2", "l1", "l2_anth", "l1_anth", "l2_fallback", "l1_fallback"):
            ns_tier_used = effective_tier
        ns_model_used = (up_resp.headers.get("x-zfilm-model-used") or "").strip()
        elapsed = round(time.time() - t0, 2)
        resp_txt = raw_resp_bytes.decode("utf-8", errors="replace")

        if status_code >= 400:
            err_txt = f"HTTP {status_code} 响应报文:\n{resp_txt}"
            srv_tail = _tail_server_error_context(log_pos_before)
            if srv_tail:
                err_txt += f"\n\n--- 服务端日志 / Traceback 上下文 ---\n{srv_tail}"
            store.upsert_sidecar_audit(
                min_id_exclusive=min_id_before,
                source=caller_src,
                route="http_error" if status_code in (400, 401, 403, 404, 422, 429) else default_route,
                mode=f"HTTP_{status_code}",
                batch_size=1,
                prompt_tokens=0,
                completion_tokens=0,
                elapsed_sec=elapsed,
                status=f"err_{status_code}",
                preview=prompt_prev,
                http_status=status_code,
                endpoint=path,
                client_ip=client_ip,
                request_id="",
                request_detail=orig_req_detail,
                reasoning_detail="",
                response_detail="",
                error_detail=err_txt,
            )
            append_from_audit_row(
                flywheel_work_dir,
                source=caller_src,
                route="http_error" if status_code in (400, 401, 403, 404, 422, 429) else default_route,
                mode=f"HTTP_{status_code}",
                endpoint=path,
                status=f"err_{status_code}",
                http_status=status_code,
                elapsed_sec=elapsed,
                preview=prompt_prev,
                request_detail=req_obj if is_valid_json else orig_req_detail,
                error_detail=err_txt,
            )
            if is_chat_path:
                resp_hdrs["X-ZFilm-KB-Hits"] = str(kb_hits_count)
            return Response(content=raw_resp_bytes, status_code=status_code, headers=resp_hdrs)

        # Post-process successful JSON response (`finish_reason="length"`, `repair_json_if_needed`, `zfilm_routing` override)
        route = default_route
        mode = default_mode
        batch_sz = 1
        p_tok = 0
        c_tok = 0
        req_id = ""
        rsn_txt = ""
        rsp_clean = ""
        ns_finish_reason = "stop"
        pub_ov = plan.get("public_route_override")

        try:
            rj = json.loads(resp_txt)
            req_id = str(rj.get("id") or "")
            zr = rj.get("zfilm_routing") or {}
            if pub_ov and isinstance(zr, dict):
                zr["route"] = pub_ov[0]
                zr["mode"] = pub_ov[1]
                rj["zfilm_routing"] = zr
            if zr:
                route = str(zr.get("route") or route)
                mode = str(zr.get("mode") or mode)
                batch_sz = int(zr.get("batch_size_executed") or 1)
            usg = rj.get("usage") or {}
            p_tok, c_tok, ns_uin_tok, ns_cw_tok, ns_cr_tok, ns_cache_ttl = _extract_usage_metrics(usg) if isinstance(usg, dict) else (0, 0, None, 0, 0, "1h")
            if "choices" in rj and rj["choices"]:
                ch0 = rj["choices"][0]
                msg = ch0.get("message") or {}
                rsn_txt = str(msg.get("reasoning_content") or "")
                rsp_clean = str(msg.get("content") or "")
                if not rsp_clean.strip() and rsn_txt.strip():
                    kept_r_ns, salv_c_ns = _salvage_deliverable_from_unclosed_think(rsn_txt)
                    if salv_c_ns:
                        rsn_txt = kept_r_ns
                        rsp_clean = salv_c_ns
                        msg["content"] = rsp_clean
                        msg["reasoning_content"] = rsn_txt
                        ch0["message"] = msg
                if plan.get("expects_json") and rsp_clean:
                    rsp_clean = repair_json_if_needed(rsp_clean)
                    msg["content"] = rsp_clean
                    ch0["message"] = msg
                # Accurate OpenAI `finish_reason`: report `"length"` when hitting max_tokens cap!
                max_cap = int(plan.get("max_tokens") or 4096)
                if c_tok >= max_cap - 2:
                    ch0["finish_reason"] = "length"
                ns_finish_reason = str(ch0.get("finish_reason") or "stop")
                rj["choices"][0] = ch0
                raw_resp_bytes = json.dumps(rj, ensure_ascii=False).encode("utf-8")
            elif "overall_verdict" in rj:
                route = "validator"
                mode = f"seedance_25_{rj.get('overall_verdict')}"
                rsp_clean = json.dumps(rj, ensure_ascii=False, indent=2)
            else:
                rsp_clean = sanitize_payload_for_audit(rj)
        except Exception:
            rsp_clean = resp_txt[:80_000]

        store.upsert_sidecar_audit(
            min_id_exclusive=min_id_before,
            source=caller_src,
            route=route,
            mode=mode,
            batch_size=batch_sz,
            prompt_tokens=p_tok,
            completion_tokens=c_tok,
            elapsed_sec=elapsed,
            status="ok",
            preview=prompt_prev,
            http_status=status_code,
            endpoint=path,
            client_ip=client_ip,
            request_id=req_id,
            request_detail=orig_req_detail,
            reasoning_detail=rsn_txt,
            response_detail=rsp_clean,
            error_detail="",
            uncached_in_tokens=locals().get("ns_uin_tok"),
            cache_write_tokens=int(locals().get("ns_cw_tok") or 0),
            cache_read_tokens=int(locals().get("ns_cr_tok") or 0),
            cache_ttl=str(locals().get("ns_cache_ttl") or "1h"),
            ttft_ms=int(round(elapsed * 1000)) if path in ("/v1/chat/completions", "/web-api/chat") else 0,
            model_tier=ns_tier_used,
            model_name=ns_model_used,
        )
        append_from_audit_row(
            flywheel_work_dir,
            source=caller_src,
            route=route,
            mode=mode,
            endpoint=path,
            status="ok",
            http_status=status_code,
            prompt_tokens=p_tok,
            completion_tokens=c_tok,
            elapsed_sec=elapsed,
            request_id=req_id,
            preview=prompt_prev,
            request_detail=req_obj if is_valid_json else orig_req_detail,
            reasoning_detail=rsn_txt,
            response_detail=rsp_clean,
            finish_reason=ns_finish_reason,
        )
        if is_chat_path:
            resp_hdrs["X-ZFilm-KB-Hits"] = str(kb_hits_count)
            resp_hdrs["X-ZFilm-Tier"] = ns_tier_used
        return Response(content=raw_resp_bytes, status_code=status_code, headers=resp_hdrs)

    with contextlib.suppress(Exception):
        app.middleware_stack = app.build_middleware_stack()
        if getattr(app.router, "middleware_stack", None) is None and hasattr(app.router, "build_middleware_stack"):
            app.router.middleware_stack = app.router.build_middleware_stack()
    threading.Thread(target=_app_prewarm_static_ram_cache, name="zfilm-static-prewarm", daemon=True).start()
    return app


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8001)
    parser.add_argument("--upstream", default=UPSTREAM_URL)
    args = parser.parse_args()

    import uvicorn

    app = create_audit_gateway_app(upstream=args.upstream)
    uvicorn.run(app, host=args.host, port=args.port, log_level="warning", server_header=False)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
