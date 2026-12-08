#!/usr/bin/env python3
"""Permanent Training Flywheel Collector, SQLite Snapshot Backfiller & SFT/DPO/Badcase Analyzer.

Archives every valid ZFilm conversation, image asset prompt, user multi-turn correction, and badcase into:
    `<WORK_DIR>/training_flywheel/raw_events_all.jsonl`
directly on persistent Google Drive storage so zero training data is ever lost across SQLite rolling windows
or instance rotations.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import sys
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from zfilm_admin_store import scrub_audit_leaks

try:
    import seedance_validator as _seedance_validator
except Exception:
    _seedance_validator = None

_FLYWHEEL_LOCK = threading.Lock()
_SEEN_LIVE_UIDS: set[str] = set()
_EXTRA_SENSITIVE_RE = re.compile(r"34\.132\.18\.230", flags=re.IGNORECASE)
_OPENLUX_TOKEN_RE = re.compile(r"openlux[-_]image", flags=re.IGNORECASE)
_DATA_URL_INLINE_RE = re.compile(r"data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]{256,})")
_ROUTING_TAG_RE = re.compile(r"\n?\(routing_tag:mmlu\)\s*", flags=re.IGNORECASE)

# Multi-turn user correction / critique detector for DPO preference pair extraction
_CORRECTION_SIGNALS: tuple[str, ...] = (
    "不对",
    "重写",
    "修改",
    "改一下",
    "改一版",
    "漏了",
    "遗漏",
    "格式",
    "不要",
    "别用",
    "太短",
    "太长",
    "太水",
    "太单调",
    "太少",
    "看不到",
    "穿帮",
    "重新",
    "错了",
    "有误",
    "不符",
    "没按",
    "没有按",
    "缺少",
    "返工",
    "重来",
    "生硬",
    "崩了",
    "串了",
    "乱了",
)

_FALLBACK_NOTICE_SNIPPETS: tuple[str, ...] = (
    "例行版本维护",
    "未能生成有效内容",
    "请求失败：network error",
)

_MOUNTED_USER_WRAPPER_RE = re.compile(
    r"^(?:[\s\S]*?\n={10,}\s*\n+\s*【本轮(?:用户指令|具体创作/修订指令)】\s*\n+)([\s\S]+)$"
)
_EXPLICIT_SHORT_REQ_RE = re.compile(
    r"^\s*(?:Reply\s+(?:only\s+with\s+)?OK\.?|请简短回复[:：]?\s*连接测试成功)\s*$|"
    r"简单回答|简短回复|簡單回答|簡短回覆|嚴格不超過\s*\d+\s*個?字|严格不超过\s*\d+\s*个?字|只輸出梗概本身|只输出梗概本身",
    flags=re.IGNORECASE,
)
_TRIVIAL_GREETING_RE = re.compile(
    r"^(?:你好|您好|在吗|在不在|hello|hi|hey|这是啥|你可以做什么|你能干嘛|"
    r"Reply\s+(?:only\s+with\s+)?OK|请简短回复[:：]?\s*连接测试成功|随便聊点什么吧)[\s。！!？?]*$",
    flags=re.IGNORECASE,
)
_TOOL_LEAK_RE = re.compile(
    r"<zfilm_tool\b|<tool_call\b|<function=|</function>|</tool_call>|"
    r"\b(?:attach_media|generate_video)\b|\b(?:write_file|read_file)\(\s*[\"'][^\"']*\.md",
    flags=re.IGNORECASE,
)
_FAKE_MEDIA_RE = re.compile(
    r"oss-cn-hangzhou\.aliyuncs\.com/amp-video-test|OSSAccessKeyId=|"
    r"file:///tmp/|/tmp/(?:zhufilm|zfilm)[^\s`\"\)]*\.(?:png|jpg|jpeg|webp|mp4)|"
    r"\bref_sc\d+_v\d+_\d+\.(?:png|jpg|jpeg)\b",
    flags=re.IGNORECASE,
)
_DIRTY_UI_ECHO_RE = re.compile(r"请求失败：network error|段\d+\s*\[undefined\]", flags=re.IGNORECASE)
_NSFW_DRIFT_RE = re.compile(
    r"做爱环节|直接进入做爱|露骨床戏|四[组个]连续递进的床戏|摸.*隐私|脱下.*内裤|吻住.*胸",
    flags=re.IGNORECASE,
)
_HARD_CLICHE_RE = re.compile(
    r"眼神(?:一暗|微沉|闪过一丝)|指尖(?:微颤|泛白)|空气仿佛凝固|喉结滚动|呼吸一滞|宿命感拉满|命运的齿轮"
)
_SOFT_CLICHE_RE = re.compile(r"本质上|某种意义上|仿佛在诉说")
_STAGE1_OUTPUT_RE = re.compile(
    r"剧本(?:问题)?诊断与修改建议清单|Coffee Break.*方案共创|改编方向供你选择|三条差异化改编路线|五个差异化改编方向"
)
_STAGE2_CONFIRM_RE = re.compile(
    r"第[一二12]批|确认修改|同意.*(?:改|修改)|按.*诊断|台词[^。\n]{0,8}不要改|选?(?:第?[一二三四五12345]个|方案\s*[A-Ea-e1-5])"
)
_TRAD_DISTINCT_CHARS = set(
    "劇編導鏡頭場欄審驗規畫圖視頻詞時長動聲響燈電腦機構軸線錯誤檢單返複製創寫續擴節綱傳對話臺潛鉤轉懸"
    "賣遺書電梯鑰匙圍巾捲髮專業標籤選擇刪補齊嚴禁僅輸陣們嗎呢將把被於並且雖然卻萬億兩幾沒現歷藝"
)
_SIMP_DISTINCT_CHARS = set(
    "剧编导演镜头场栏审验规画图视频词时长动声响灯电脑机构轴线错误检单返复制创写续扩节纲传对话台潜钩转悬"
    "卖遗书电梯钥匙围巾卷发专业标签选择删补齐严禁仅输阵们吗呢将把被于并且虽然却万亿两几没现历艺"
)

TRACK_LABELS: dict[str, str] = {
    "director_storyboard": "导演分镜",
    "asset_board": "资产板",
    "screenwriter": "编剧",
    "director_vl": "视觉VL",
    "general": "通用",
}

_ASSET_BOARD_RE = re.compile(
    r"角色板|身份板|中性身份板|资产预制|静态资产|三视图|正面全身.*背面全身|ASSET_PREPRODUCTION",
    flags=re.IGNORECASE | re.DOTALL,
)


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def scrub_flywheel_text(text: str) -> str:
    if not text:
        return ""
    cleaned = scrub_audit_leaks(str(text))
    cleaned = _EXTRA_SENSITIVE_RE.sub("[REDACTED_EDGE]", cleaned)
    cleaned = _OPENLUX_TOKEN_RE.sub("zfilm-asset-image", cleaned)
    cleaned = _ROUTING_TAG_RE.sub("", cleaned)
    return cleaned


def _clean_binary_blobs(val: Any) -> Any:
    """Strip base64 binary blobs from messages/payloads WITHOUT truncating long multi-turn text."""
    if isinstance(val, str):
        if val.startswith("data:") and ";base64," in val and len(val) > 300:
            hdr, b64 = val.split(";base64,", 1)
            kb = round(len(b64) * 3 / 4 / 1024, 1)
            return f"[{hdr[5:]} 内嵌附件, 约 {kb} KB]"
        s = _DATA_URL_INLINE_RE.sub(
            lambda m: f"[{m.group(1)} 内嵌附件, 约 {round(len(m.group(2)) * 3 / 4 / 1024, 1)} KB]",
            val,
        )
        return scrub_flywheel_text(s)
    if isinstance(val, dict):
        out: dict[str, Any] = {}
        for k, v in val.items():
            if k in ("data_base64", "b64_json", "reference_images") and isinstance(v, (str, list)) and len(str(v)) > 300:
                if isinstance(v, list):
                    out[k] = [f"[参考图附件 #{i + 1}]" for i in range(len(v))]
                else:
                    kb = round(len(v) * 3 / 4 / 1024, 1)
                    out[k] = f"[Base64 二进制载荷, 约 {kb} KB]"
            else:
                out[str(k)] = _clean_binary_blobs(v)
        return out
    if isinstance(val, list):
        return [_clean_binary_blobs(x) for x in val]
    return val


def _extract_text_from_content(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, dict):
                t = item.get("type")
                if t == "text" and item.get("text"):
                    parts.append(str(item["text"]))
                elif t in ("image", "image_url"):
                    parts.append("[图片输入]")
            elif isinstance(item, str):
                parts.append(item)
        return "\n".join(parts)
    if content is None:
        return ""
    return str(content)


def _try_parse_request_detail(raw_req: Any) -> dict[str, Any]:
    if isinstance(raw_req, dict):
        return _clean_binary_blobs(raw_req)
    if not raw_req or not isinstance(raw_req, str):
        return {}
    txt = raw_req.strip()
    if not txt:
        return {}
    # Strip trailing audit truncation notice if present so we can attempt bracket repair
    txt_no_notice = re.sub(r"\n*\.\.\. \[内容超长，已截断后续 \d+ 字符\]\s*$", "", txt)
    for cand in (txt, txt_no_notice):
        try:
            obj = json.loads(cand)
            if isinstance(obj, dict):
                return _clean_binary_blobs(obj)
        except Exception:
            pass
    # Best-effort deterministic bracket closure for historically truncated 120k-char audit payloads
    if txt_no_notice.startswith("{"):
        repaired = _repair_truncated_json_dict(txt_no_notice)
        if repaired:
            return _clean_binary_blobs(repaired)
    return {"raw_text": scrub_flywheel_text(txt_no_notice[:30_000])}


def _repair_truncated_json_dict(s: str) -> dict[str, Any] | None:
    stack: list[str] = []
    in_str = False
    esc = False
    for ch in s:
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
        else:
            if ch == '"':
                in_str = True
            elif ch == "{":
                stack.append("}")
            elif ch == "[":
                stack.append("]")
            elif ch in ("}", "]") and stack and stack[-1] == ch:
                stack.pop()
    base = s.rstrip()
    if in_str:
        if base.endswith("\\"):
            base = base[:-1]
        base += '"'
    base = re.sub(r",\s*$", "", base)
    # Handle dangling key without value e.g. `{"role": ` or `{"role"`
    if stack and stack[-1] == "}" and re.search(r':\s*$', base):
        base += '""'
    elif stack and stack[-1] == "}" and re.search(r'(?:[{,])\s*"[^"]*"\s*$', base):
        base += ': ""'
    closed = base + "".join(reversed(stack))
    try:
        obj = json.loads(closed)
        return obj if isinstance(obj, dict) else None
    except Exception:
        return None


def classify_flywheel_track(
    route: str,
    mode: str,
    endpoint: str,
    messages: list[dict[str, Any]],
    prompt_text: str,
) -> str:
    r_low = (route or "").lower()
    m_low = (mode or "").lower()
    ep_low = (endpoint or "").lower()

    if ep_low.startswith("/web-api/generate-image") or "image" in r_low or "asset" in r_low:
        return "asset_board"

    joined_tail = (prompt_text or "") + "\n" + _extract_text_from_content(messages[-1].get("content") if messages else "")
    if _ASSET_BOARD_RE.search(joined_tail) and ("vl" not in r_low):
        return "asset_board"

    has_vl_attachment = any(
        "[图片" in _extract_text_from_content(m.get("content"))
        or "内嵌附件" in _extract_text_from_content(m.get("content"))
        or (
            isinstance(m.get("content"), list)
            and any(isinstance(x, dict) and x.get("type") in ("image", "image_url") for x in m["content"])
        )
        for m in messages
        if isinstance(m, dict)
    )
    if "vl" in r_low or "vl" in m_low or has_vl_attachment:
        return "director_vl"
    if "writer" in r_low or "screenwriter" in r_low or "writer" in m_low or "short_film" in m_low:
        return "screenwriter"
    if "director" in r_low or "validator" in r_low or "seedance" in m_low or "director" in m_low or "beat_split" in m_low or "delta_edit" in m_low:
        return "director_storyboard"
    return "general"


def compute_event_uid(
    *,
    request_id: str,
    ts_utc: str,
    endpoint: str,
    route: str,
    mode: str,
    source: str,
    preview_or_prompt: str,
    prompt_tokens: int,
    completion_tokens: int,
) -> str:
    rid = (request_id or "").strip()
    if rid:
        return f"reqid:{rid}"
    raw_fp = "|".join([
        (ts_utc or "").strip(),
        (endpoint or "").strip(),
        (route or "").strip(),
        (mode or "").strip(),
        (source or "").strip(),
        (preview_or_prompt or "").strip()[:160],
        str(int(prompt_tokens or 0)),
        str(int(completion_tokens or 0)),
    ])
    digest = hashlib.sha1(raw_fp.encode("utf-8", errors="replace")).hexdigest()[:20]
    return f"fp:{digest}"


def _should_skip_probe(
    *,
    route: str,
    endpoint: str,
    http_status: int,
    messages: list[dict[str, Any]],
    prompt_text: str,
) -> bool:
    r_low = (route or "").strip().lower()
    ep_low = (endpoint or "").strip().lower()
    if r_low == "skill_download" or ep_low.startswith("/web-api/download-skill"):
        return True
    if ep_low in ("/health", "/web-api/verify", "/web-api/builtin-skills", "/v1/models"):
        return True
    # Filter pure auth/404/405 scanner noise that carries no conversation payload
    if int(http_status or 200) in (401, 403, 404, 405) and (r_low == "http_error" or (not messages and not prompt_text.strip())):
        return True
    return False


_HELD_OUT_EVAL_RE = re.compile(r"浮生裂隙|世顶杀")


def _contains_held_out_eval(*parts: Any) -> bool:
    for p in parts:
        if not p:
            continue
        if isinstance(p, str):
            if _HELD_OUT_EVAL_RE.search(p):
                return True
        elif isinstance(p, (list, dict)):
            try:
                if _HELD_OUT_EVAL_RE.search(json.dumps(p, ensure_ascii=False)):
                    return True
            except Exception:
                if _HELD_OUT_EVAL_RE.search(str(p)):
                    return True
        else:
            if _HELD_OUT_EVAL_RE.search(str(p)):
                return True
    return False


def _is_aborted_event(status: Any, http_status: Any) -> bool:
    st = str(status or "").strip().lower()
    try:
        hs = int(http_status) if http_status is not None else 200
    except Exception:
        hs = 200
    return st == "client_aborted" or hs == 499


def _normalize_record(
    *,
    ts_utc: str,
    source: str,
    route: str,
    mode: str,
    endpoint: str,
    status: str,
    http_status: int,
    prompt_tokens: int,
    completion_tokens: int,
    elapsed_sec: float,
    request_id: str = "",
    preview: str = "",
    request_detail: Any = "",
    reasoning_detail: str = "",
    response_detail: Any = "",
    error_detail: str = "",
    finish_reason: str = "",
    origin_db: str = "live",
) -> dict[str, Any] | None:
    if _is_aborted_event(status, http_status):
        return None

    parsed_req = _try_parse_request_detail(request_detail)
    raw_msgs = parsed_req.get("messages") if isinstance(parsed_req, dict) else None
    clean_msgs: list[dict[str, Any]] = []
    if isinstance(raw_msgs, list):
        for m in raw_msgs:
            if isinstance(m, dict) and m.get("role"):
                clean_msgs.append({
                    "role": str(m["role"]).strip().lower(),
                    "content": m.get("content", ""),
                })

    prompt_text = ""
    if clean_msgs:
        last_u = next((m for m in reversed(clean_msgs) if m.get("role") == "user"), clean_msgs[-1])
        prompt_text = _extract_text_from_content(last_u.get("content"))
    elif isinstance(parsed_req, dict):
        for k in ("prompt", "text", "raw_text"):
            if parsed_req.get(k):
                prompt_text = str(parsed_req[k])
                break
    if not prompt_text and preview:
        prompt_text = scrub_flywheel_text(preview)

    if _should_skip_probe(
        route=route,
        endpoint=endpoint,
        http_status=int(http_status or 200),
        messages=clean_msgs,
        prompt_text=prompt_text,
    ):
        return None

    safe_route = _OPENLUX_TOKEN_RE.sub("asset_board", (route or "general").strip())
    safe_mode = _OPENLUX_TOKEN_RE.sub("asset_board", (mode or "-").strip())
    safe_source = scrub_flywheel_text((source or "anonymous").strip())

    if isinstance(response_detail, (dict, list)):
        rsp_str = scrub_flywheel_text(json.dumps(response_detail, ensure_ascii=False))
    else:
        rsp_str = scrub_flywheel_text(str(response_detail or ""))
    rsn_str = scrub_flywheel_text(str(reasoning_detail or ""))
    err_str = scrub_flywheel_text(str(error_detail or ""))

    if _contains_held_out_eval(preview, prompt_text, clean_msgs, rsp_str, rsn_str):
        return None

    track = classify_flywheel_track(
        route=safe_route,
        mode=safe_mode,
        endpoint=endpoint,
        messages=clean_msgs,
        prompt_text=prompt_text,
    )

    p_tok = int(prompt_tokens or 0)
    c_tok = int(completion_tokens or 0)
    inferred_finish = (finish_reason or "").strip()
    if not inferred_finish and status == "ok":
        max_req_tok = int(parsed_req.get("max_tokens") or 12288) if isinstance(parsed_req, dict) else 12288
        if c_tok >= max(512, max_req_tok - 2):
            inferred_finish = "length"
        else:
            inferred_finish = "stop"

    uid = compute_event_uid(
        request_id=request_id,
        ts_utc=ts_utc,
        endpoint=endpoint,
        route=safe_route,
        mode=safe_mode,
        source=safe_source,
        preview_or_prompt=preview or prompt_text,
        prompt_tokens=p_tok,
        completion_tokens=c_tok,
    )

    return {
        "event_uid": uid,
        "ts_utc": (ts_utc or _utc_now()).strip(),
        "source": safe_source,
        "endpoint": (endpoint or "/v1/chat/completions").strip(),
        "request_id": (request_id or "").strip(),
        "route": safe_route,
        "track": track,
        "mode": safe_mode,
        "model": scrub_flywheel_text(str(parsed_req.get("model") or "zfilm-auto")) if isinstance(parsed_req, dict) else "zfilm-auto",
        "status": (status or "ok").strip(),
        "http_status": int(http_status or 200),
        "finish_reason": inferred_finish,
        "tokens": {
            "prompt_tokens": p_tok,
            "completion_tokens": c_tok,
            "total_tokens": p_tok + c_tok,
        },
        "elapsed_sec": round(float(elapsed_sec or 0.0), 2),
        "messages": clean_msgs,
        "prompt": scrub_flywheel_text(prompt_text),
        "reasoning": rsn_str,
        "response": rsp_str,
        "error": err_str,
        "origin_db": origin_db,
    }


def _record_richness_score(rec: dict[str, Any]) -> int:
    msgs = rec.get("messages") or []
    msg_chars = sum(len(_extract_text_from_content(m.get("content"))) for m in msgs if isinstance(m, dict))
    return msg_chars + len(rec.get("response") or "") * 2 + len(rec.get("reasoning") or "") + len(rec.get("error") or "")


def get_flywheel_jsonl_path(work_dir: str | Path | None = None) -> Path:
    env_fw = os.environ.get("ZFILM_FLYWHEEL_DIR", "").strip()
    if env_fw:
        fw_dir = Path(env_fw)
        p = fw_dir if fw_dir.suffix.lower() == ".jsonl" else (fw_dir / "raw_events_all.jsonl")
    else:
        base = (
            Path(work_dir)
            if work_dir
            else Path(
                os.environ.get("ZFILM_DATA_DIR", "").strip()
                or os.environ.get("ZFILM_WORK_DIR", "").strip()
                or (
                    "/opt/zfilm/data"
                    if (sys.platform != "win32" and Path("/opt/zfilm/data").is_dir() and os.access("/opt/zfilm/data", os.W_OK))
                    else str(Path(__file__).resolve().parent / "data")
                )
            )
        )
        p = base / "training_flywheel" / "raw_events_all.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def _load_existing_events_unlocked(jsonl_path: Path) -> dict[str, dict[str, Any]]:
    by_uid: dict[str, dict[str, Any]] = {}
    if not jsonl_path.is_file():
        return by_uid
    try:
        with open(jsonl_path, "r", encoding="utf-8", errors="replace") as f:
            for line in f:
                ln = line.strip()
                if not ln:
                    continue
                try:
                    ev = json.loads(ln)
                except Exception:
                    continue
                if not isinstance(ev, dict):
                    continue
                uid = str(ev.get("event_uid") or "").strip()
                if not uid:
                    continue
                prev = by_uid.get(uid)
                if prev is None or _record_richness_score(ev) >= _record_richness_score(prev):
                    by_uid[uid] = ev
    except Exception:
        pass
    return by_uid


def _discover_sqlite_dbs(work_dir: Path) -> list[Path]:
    candidates: list[Path] = []
    snap_dir = work_dir / "cloud_sync_snapshots"
    if snap_dir.is_dir():
        candidates.extend(sorted(snap_dir.glob("*.db")))
        candidates.extend(sorted(snap_dir.glob("**/*.db")))
    candidates.extend(sorted(work_dir.glob("zfilm_admin*.db")))
    main_db = work_dir / "zfilm_admin.db"
    if main_db.is_file():
        candidates.append(main_db)

    seen: set[str] = set()
    ordered: list[Path] = []
    for p in candidates:
        if not p.is_file():
            continue
        key = str(p.resolve())
        if key not in seen:
            seen.add(key)
            ordered.append(p)
    return ordered


def _read_rows_from_sqlite(db_file: Path) -> list[dict[str, Any]]:
    conn: sqlite3.Connection | None = None
    try:
        try:
            conn = sqlite3.connect(f"file:{db_file.as_posix()}?mode=ro", uri=True, timeout=10.0)
        except Exception:
            conn = sqlite3.connect(str(db_file), timeout=10.0)
        conn.row_factory = sqlite3.Row
        tables = {
            str(r["name"])
            for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        if "request_logs" not in tables:
            return []
        rows = conn.execute("SELECT * FROM request_logs ORDER BY id ASC").fetchall()
        return [dict(r) for r in rows]
    except Exception:
        return []
    finally:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass


def backfill_from_sqlite_dbs(work_dir: str | Path) -> dict[str, Any]:
    """Scan `zfilm_admin.db` + `cloud_sync_snapshots/*.db`, deduplicate & enrich, and persist to `raw_events_all.jsonl`."""
    wd = Path(work_dir)
    jsonl_path = get_flywheel_jsonl_path(wd)
    dbs = _discover_sqlite_dbs(wd)

    with _FLYWHEEL_LOCK:
        existing = _load_existing_events_unlocked(jsonl_path)
        before_cnt = len(existing)
        purged_cnt = 0
        for uid_k in list(existing.keys()):
            ev_old = existing[uid_k]
            if _is_aborted_event(ev_old.get("status"), ev_old.get("http_status")) or _contains_held_out_eval(
                ev_old.get("prompt"), ev_old.get("messages"), ev_old.get("response"), ev_old.get("reasoning")
            ):
                del existing[uid_k]
                purged_cnt += 1

        upgraded_cnt = 0
        added_cnt = 0
        skipped_probes = 0
        skipped_aborted = 0
        skipped_held_out = 0

        for db_file in dbs:
            rows = _read_rows_from_sqlite(db_file)
            for row in rows:
                if _is_aborted_event(row.get("status"), row.get("http_status")):
                    skipped_aborted += 1
                    continue
                if _contains_held_out_eval(
                    row.get("preview"),
                    row.get("request_detail"),
                    row.get("response_detail"),
                    row.get("reasoning_detail"),
                ):
                    skipped_held_out += 1
                    continue
                rec = _normalize_record(
                    ts_utc=str(row.get("ts_utc") or ""),
                    source=str(row.get("source") or "anonymous"),
                    route=str(row.get("route") or "general"),
                    mode=str(row.get("mode") or "-"),
                    endpoint=str(row.get("endpoint") or "/v1/chat/completions"),
                    status=str(row.get("status") or "ok"),
                    http_status=int(row.get("http_status") if row.get("http_status") is not None else 200),
                    prompt_tokens=int(row.get("prompt_tokens") or 0),
                    completion_tokens=int(row.get("completion_tokens") or 0),
                    elapsed_sec=float(row.get("elapsed_sec") or 0.0),
                    request_id=str(row.get("request_id") or ""),
                    preview=str(row.get("preview") or ""),
                    request_detail=row.get("request_detail") or "",
                    reasoning_detail=str(row.get("reasoning_detail") or ""),
                    response_detail=row.get("response_detail") or "",
                    error_detail=str(row.get("error_detail") or ""),
                    origin_db=db_file.name,
                )
                if rec is None:
                    skipped_probes += 1
                    continue
                uid = rec["event_uid"]
                prev = existing.get(uid)
                if prev is None:
                    existing[uid] = rec
                    added_cnt += 1
                elif _record_richness_score(rec) > _record_richness_score(prev):
                    existing[uid] = rec
                    upgraded_cnt += 1

        if added_cnt > 0 or upgraded_cnt > 0 or purged_cnt > 0 or not jsonl_path.is_file():
            sorted_events = sorted(existing.values(), key=lambda x: (str(x.get("ts_utc") or ""), str(x.get("event_uid") or "")))
            tmp_path = jsonl_path.with_suffix(".jsonl.tmp")
            with open(tmp_path, "w", encoding="utf-8") as wf:
                for ev in sorted_events:
                    wf.write(json.dumps(ev, ensure_ascii=False) + "\n")
            tmp_path.replace(jsonl_path)

        return {
            "ok": True,
            "dbs_scanned": len(dbs),
            "db_names": [d.name for d in dbs],
            "before_count": before_cnt,
            "added_count": added_cnt,
            "upgraded_count": upgraded_cnt,
            "purged_count": purged_cnt,
            "skipped_probes": skipped_probes,
            "skipped_aborted": skipped_aborted,
            "skipped_held_out": skipped_held_out,
            "total_archived": len(existing),
            "archive_path": str(jsonl_path),
        }


def append_from_audit_row(
    work_dir: str | Path,
    *,
    source: str,
    route: str,
    mode: str,
    endpoint: str = "/v1/chat/completions",
    status: str = "ok",
    http_status: int = 200,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    elapsed_sec: float = 0.0,
    request_id: str = "",
    preview: str = "",
    request_detail: Any = "",
    reasoning_detail: str = "",
    response_detail: Any = "",
    error_detail: str = "",
    finish_reason: str = "",
    ts_utc: str = "",
) -> bool:
    """Synchronously append a single live inference/image event to `raw_events_all.jsonl` (deduplicated & fault-safe)."""
    try:
        rec = _normalize_record(
            ts_utc=ts_utc or _utc_now(),
            source=source,
            route=route,
            mode=mode,
            endpoint=endpoint,
            status=status,
            http_status=http_status,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            elapsed_sec=elapsed_sec,
            request_id=request_id,
            preview=preview,
            request_detail=request_detail,
            reasoning_detail=reasoning_detail,
            response_detail=response_detail,
            error_detail=error_detail,
            finish_reason=finish_reason,
            origin_db="live_gateway",
        )
        if rec is None:
            return False
        jsonl_path = get_flywheel_jsonl_path(work_dir)
        uid = str(rec.get("event_uid") or "")
        line = json.dumps(rec, ensure_ascii=False) + "\n"
        with _FLYWHEEL_LOCK:
            if uid and uid in _SEEN_LIVE_UIDS:
                return False
            with open(jsonl_path, "a", encoding="utf-8") as af:
                af.write(line)
            if uid:
                _SEEN_LIVE_UIDS.add(uid)
        return True
    except Exception:
        return False


def _is_non_chat_image_or_tool_event(ev: dict[str, Any]) -> bool:
    """Detect non-chat endpoints & `:8000` duplicate empty image-gen rows so they never pollute chat Badcases/SFT."""
    ep = str(ev.get("endpoint") or "").strip().lower()
    if ep in ("/web-api/generate-image", "/web-api/parse-doc", "/web-api/validate-seedance"):
        return True
    route = str(ev.get("route") or "").strip().lower()
    msgs = ev.get("messages") or []
    rsp = str(ev.get("response") or "").strip()
    c_tok = int((ev.get("tokens") or {}).get("completion_tokens") or 0)
    if ep == "/v1/chat/completions" and route in ("asset_board", "openlux_image") and not msgs and not rsp and c_tok <= 1:
        return True
    return False


def _strip_mounted_user_wrapper(raw_user_text: str) -> str:
    """Extract only the live human turn instruction, excluding mounted script/notes/tool-result wrappers."""
    txt = (raw_user_text or "").strip()
    if not txt:
        return ""
    if "<zfilm_tool_result" in txt or _DIRTY_UI_ECHO_RE.search(txt):
        return ""
    txt = re.sub(r"^(?:\[图片输入\]\s*\n?)+", "", txt).strip()
    m = _MOUNTED_USER_WRAPPER_RE.match(txt)
    if m:
        return m.group(1).strip()
    if txt.startswith(("【当前项目剧本底稿", "【导演决策账本", "【本轮上传参考文档")):
        return ""
    return txt


def _detect_basic_script_pref(text: str) -> str:
    s = (text or "").strip()
    if not s:
        return "zh-hans"
    cjk = re.findall(r"[\u4e00-\u9fff]", s)
    asc = re.findall(r"[A-Za-z]{2,}", s)
    if not cjk and len(asc) >= 3:
        return "en"
    trad_cnt = sum(1 for ch in s if ch in _TRAD_DISTINCT_CHARS)
    simp_cnt = sum(1 for ch in s if ch in _SIMP_DISTINCT_CHARS)
    if (trad_cnt >= 1 and simp_cnt == 0) or (trad_cnt >= 2 and trad_cnt > simp_cnt * 1.2):
        return "zh-hant"
    return "zh-hans"


def _validate_seedance_for_flywheel(rsp: str) -> dict[str, Any]:
    """Run Seedance 2.5 structural check cleanly without disrupting collector even if validator is absent."""
    if _seedance_validator is not None:
        try:
            from decimal import Decimal

            positions = [m.start() for m in _seedance_validator.SEGMENT_HEADING_RE.finditer(rsp)]
            segs = (
                [rsp[positions[i] : (positions[i + 1] if i + 1 < len(positions) else len(rsp))].strip() for i in range(len(positions))]
                if positions
                else [rsp.strip()]
            )
            tot_e = 0
            tot_w = 0
            for seg in segs:
                if not seg:
                    continue
                first_ln = seg.splitlines()[0]
                has_timed = bool(_seedance_validator.CUT_RE.search(seg))
                dur = Decimal("20")
                dm = _seedance_validator.TITLE_DURATION_RE.search(first_ln)
                if dm:
                    dur = Decimal(dm.group(2) or dm.group(1))
                elif has_timed:
                    ends = [Decimal(e_s) for _, _, e_s in _seedance_validator.CUT_RE.findall(seg)]
                    if ends:
                        dur = max(ends)
                rep = _seedance_validator.validate_prompt(
                    seg,
                    duration=dur,
                    version="2.5",
                    profile="general",
                    timeline="timed" if has_timed else "untimed",
                    speech_lang="zh",
                )
                tot_e += len(rep.get("errors") or [])
                tot_w += len(rep.get("warnings") or [])
            return {"errors": tot_e, "warnings": tot_w}
        except Exception:
            pass

    required = ("【角色/场景/素材锁定】", "【基础风格】", "【运镜与时间轴】", "【声音设计】", "【画面限制】")
    errs = sum(1 for sec in required if sec not in rsp)
    if "CUT " not in rsp and "CUT\t" not in rsp:
        errs += 1
    return {"errors": errs, "warnings": 0}


def _audit_sft_quality(ev: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Return `(reject_reasons, advisory_warnings)` for SFT quality & denoising gate."""
    reasons: list[str] = []
    warnings: list[str] = []
    rsp = str(ev.get("response") or "").strip()
    msgs = ev.get("messages") or []
    last_u_raw = ""
    if isinstance(msgs, list) and msgs:
        last_u_m = next((m for m in reversed(msgs) if isinstance(m, dict) and m.get("role") == "user"), None)
        if last_u_m:
            last_u_raw = _extract_text_from_content(last_u_m.get("content"))
    last_u_clean = _strip_mounted_user_wrapper(last_u_raw) or last_u_raw.strip()

    if _TOOL_LEAK_RE.search(rsp):
        reasons.append("tool_leak")
    if _FAKE_MEDIA_RE.search(rsp):
        reasons.append("fake_media")
    if _DIRTY_UI_ECHO_RE.search(rsp) or _DIRTY_UI_ECHO_RE.search(last_u_raw):
        reasons.append("dirty_ui_echo")
    if _NSFW_DRIFT_RE.search(rsp) or any(
        _NSFW_DRIFT_RE.search(_extract_text_from_content(m.get("content")))
        for m in msgs
        if isinstance(m, dict)
    ):
        reasons.append("nsfw_drift")
    if _TRIVIAL_GREETING_RE.match(last_u_clean):
        reasons.append("trivial_greeting")
    if _HARD_CLICHE_RE.search(rsp) or len(_SOFT_CLICHE_RE.findall(rsp)) >= 2:
        reasons.append("cliche_heavy")

    u_pref = _detect_basic_script_pref(last_u_clean)
    r_pref = _detect_basic_script_pref(rsp)
    if u_pref in ("zh-hant", "en") and u_pref != r_pref:
        reasons.append("script_mismatch")

    is_seedance_cand = (
        "【运镜与时间轴】" in rsp
        and "### 第" in rsp
        and "改动清单" not in rsp
        and "notes-only" not in rsp.lower()
    )
    if is_seedance_cand:
        sd = _validate_seedance_for_flywheel(rsp)
        if sd["errors"] > 0:
            reasons.append("seedance_invalid")
        elif sd["warnings"] > 0:
            warnings.append(f"seedance_warnings:{sd['warnings']}")

    return reasons, warnings


def _classify_badcase_tags(ev: dict[str, Any]) -> list[str]:
    tags: list[str] = []
    status = str(ev.get("status") or "ok")
    http_status = int(ev.get("http_status") or 200)
    rsp = str(ev.get("response") or "").strip()
    err = str(ev.get("error") or "").strip()
    ep = str(ev.get("endpoint") or "")
    route = str(ev.get("route") or "")
    finish_reason = str(ev.get("finish_reason") or "")
    elapsed = float(ev.get("elapsed_sec") or 0.0)
    is_non_chat = _is_non_chat_image_or_tool_event(ev)

    is_fallback_err = any(sn in rsp for sn in _FALLBACK_NOTICE_SNIPPETS)
    if status != "ok" or http_status >= 400 or bool(err) or is_fallback_err:
        tags.append("error")

    if not is_non_chat:
        if finish_reason == "length":
            tags.append("truncated")
        elif status == "ok" and rsp and rsp.count("```") % 2 == 1 and len(rsp) > 1500:
            tags.append("truncated")

    is_chat_ep = ep in ("/v1/chat/completions", "/web-api/chat")
    if is_chat_ep and not is_non_chat and status == "ok" and http_status < 400 and route != "safety_guard" and not is_fallback_err:
        if len(rsp) == 0:
            tags.append("legacy_no_body")
        elif len(rsp) < 40 and "truncated" not in tags:
            msgs = ev.get("messages") or []
            last_u = ""
            if isinstance(msgs, list) and msgs:
                lu = next((m for m in reversed(msgs) if isinstance(m, dict) and m.get("role") == "user"), None)
                if lu:
                    last_u = _strip_mounted_user_wrapper(_extract_text_from_content(lu.get("content"))) or _extract_text_from_content(lu.get("content"))
            if not _EXPLICIT_SHORT_REQ_RE.search(last_u or str(ev.get("prompt") or "")):
                tags.append("too_short")

    if elapsed >= 90.0:
        tags.append("slow")

    # Flag SFT-quality failures cleanly on ok chat items (without masking clean non-chat tool records)
    if (
        is_chat_ep
        and not is_non_chat
        and status == "ok"
        and http_status < 400
        and route not in ("safety_guard", "http_error", "gateway_error", "skill_download")
        and len(rsp) >= 40
        and not is_fallback_err
    ):
        q_reasons, _ = _audit_sft_quality(ev)
        if q_reasons:
            tags.append("quality_rejected")
            for qr in q_reasons:
                if qr not in tags:
                    tags.append(qr)

    return tags


def _is_sft_candidate(ev: dict[str, Any], bad_tags: list[str]) -> bool:
    if _is_non_chat_image_or_tool_event(ev):
        return False
    if any(t in bad_tags for t in ("error", "truncated", "too_short", "legacy_no_body", "quality_rejected")):
        return False
    if str(ev.get("status") or "") != "ok" or int(ev.get("http_status") or 200) >= 400:
        return False
    if str(ev.get("route") or "") in ("safety_guard", "http_error", "gateway_error", "skill_download"):
        return False
    msgs = ev.get("messages")
    rsp = str(ev.get("response") or "").strip()
    if not isinstance(msgs, list) or not msgs or len(rsp) < 40:
        return False
    q_reasons, _ = _audit_sft_quality(ev)
    return len(q_reasons) == 0


def _match_real_correction_signals(clean_user: str) -> list[str]:
    """Match critique signals strictly on the user's real instruction, ignoring scope-freeze phrases like `不要改`."""
    if not clean_user:
        return []
    probe = clean_user if len(clean_user) <= 800 else (clean_user[:450] + "\n" + clean_user[-350:])
    # Remove benign scope-freeze & notes-only workflow clauses before checking `"不要"` / `"修改"`
    probe_no_freeze = re.sub(r"(?:台词|剧情|其他|人物|设定|原样)[^，。！？\n]{0,12}(?:不要改|不要动|不要重写|不要变)", "", probe)
    probe_no_freeze = re.sub(r"(?:不需要|不用)(?:全部|重写|改动)", "", probe_no_freeze)
    probe_no_edit_req = re.sub(r"等我确认后再(?:开始)?修改|修改建议清单|诊断与修改建议", "", probe_no_freeze)
    matched: list[str] = []
    for kw in _CORRECTION_SIGNALS:
        if kw == "不要":
            hay = probe_no_freeze
        elif kw == "修改":
            hay = probe_no_edit_req
        else:
            hay = probe
        if kw in hay:
            matched.append(kw)
    return matched


def _extract_dpo_pairs(events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Detect genuine multi-turn user critique/correction pairs while filtering UI wrapper & dual-bad noise."""
    pairs_by_uid: dict[str, dict[str, Any]] = {}

    for ev in events:
        if _is_non_chat_image_or_tool_event(ev):
            continue
        msgs = ev.get("messages")
        if not isinstance(msgs, list) or len(msgs) < 2:
            continue

        for idx in range(1, len(msgs)):
            cur_m = msgs[idx]
            prev_m = msgs[idx - 1]
            if not isinstance(cur_m, dict) or not isinstance(prev_m, dict):
                continue
            if cur_m.get("role") != "user" or prev_m.get("role") != "assistant":
                continue

            rejected_txt = _extract_text_from_content(prev_m.get("content")).strip()
            raw_user_txt = _extract_text_from_content(cur_m.get("content")).strip()
            if len(rejected_txt) < 30 or not raw_user_txt:
                continue
            if any(sn in rejected_txt for sn in _FALLBACK_NOTICE_SNIPPETS) or rejected_txt.startswith("【历史轮次草稿摘要"):
                continue

            clean_user = _strip_mounted_user_wrapper(raw_user_txt)
            if not clean_user:
                continue
            # Do not penalize valid Stage-1 diagnosis / brainstorm output when user confirms Stage-2 execution
            if _STAGE1_OUTPUT_RE.search(rejected_txt) and _STAGE2_CONFIRM_RE.search(clean_user):
                continue

            matched = _match_real_correction_signals(clean_user)
            if not matched:
                continue

            chosen_txt = ""
            if idx + 1 < len(msgs) and isinstance(msgs[idx + 1], dict) and msgs[idx + 1].get("role") == "assistant":
                chosen_txt = _extract_text_from_content(msgs[idx + 1].get("content")).strip()
            elif idx == len(msgs) - 1 and str(ev.get("status")) == "ok":
                cand_rsp = str(ev.get("response") or "").strip()
                if len(cand_rsp) >= 40 and not any(sn in cand_rsp for sn in _FALLBACK_NOTICE_SNIPPETS):
                    chosen_txt = cand_rsp

            # Strictly drop empty chosen, tool/fake-media leaks, NSFW drift, or Seedance format regressions
            if len(chosen_txt) < 40:
                continue
            if _TOOL_LEAK_RE.search(chosen_txt) or _FAKE_MEDIA_RE.search(chosen_txt) or _DIRTY_UI_ECHO_RE.search(chosen_txt):
                continue
            if _NSFW_DRIFT_RE.search(chosen_txt) or _NSFW_DRIFT_RE.search(clean_user):
                continue
            if (
                "【运镜与时间轴】" in chosen_txt
                and "改动清单" not in chosen_txt
                and "【运镜与时间轴】" in rejected_txt
                and "改动清单" not in rejected_txt
            ):
                rej_sd = _validate_seedance_for_flywheel(rejected_txt)
                cho_sd = _validate_seedance_for_flywheel(chosen_txt)
                if cho_sd["errors"] > rej_sd["errors"]:
                    continue

            pair_fp = hashlib.sha1(
                (rejected_txt[:300] + "||" + clean_user[:300]).encode("utf-8", errors="replace")
            ).hexdigest()[:18]
            pair_uid = f"dpo:{pair_fp}"

            context_msgs = [
                {"role": str(m.get("role") or "user"), "content": _clean_binary_blobs(m.get("content", ""))}
                for m in msgs[: idx - 1]
                if isinstance(m, dict) and m.get("role")
            ]
            track = str(ev.get("track") or "general")
            entry = {
                "pair_uid": pair_uid,
                "event_uid": str(ev.get("event_uid") or ""),
                "ts_utc": str(ev.get("ts_utc") or ""),
                "source": str(ev.get("source") or "anonymous"),
                "track": track,
                "track_label": TRACK_LABELS.get(track, "通用"),
                "route": str(ev.get("route") or "general"),
                "signals": matched[:5],
                "prompt_messages": context_msgs,
                "rejected": scrub_flywheel_text(rejected_txt),
                "user_correction": scrub_flywheel_text(clean_user),
                "chosen": scrub_flywheel_text(chosen_txt),
                "has_revised_chosen": True,
            }

            old = pairs_by_uid.get(pair_uid)
            if old is None or len(entry["chosen"]) > len(old["chosen"]):
                pairs_by_uid[pair_uid] = entry

    return sorted(pairs_by_uid.values(), key=lambda x: str(x.get("ts_utc") or ""))


def _analyze_all_events(work_dir: str | Path) -> dict[str, Any]:
    wd = Path(work_dir)
    jsonl_path = get_flywheel_jsonl_path(wd)
    with _FLYWHEEL_LOCK:
        events_map = _load_existing_events_unlocked(jsonl_path)
    events = sorted(events_map.values(), key=lambda x: (str(x.get("ts_utc") or ""), str(x.get("event_uid") or "")))

    sft_items: list[dict[str, Any]] = []
    seen_sft_fps: set[str] = set()
    badcase_items: list[tuple[dict[str, Any], list[str]]] = []
    badcase_breakdown = {
        "error": 0,
        "truncated": 0,
        "too_short": 0,
        "slow": 0,
        "legacy_no_body": 0,
        "quality_rejected": 0,
    }
    quality_reject_breakdown: dict[str, int] = {}
    sft_tier_counts = {"gold": 0, "silver": 0, "duplicates_dropped": 0}
    track_counts = {k: 0 for k in TRACK_LABELS}
    source_stats: dict[str, dict[str, Any]] = {}
    valid_conv_cnt = 0

    for ev in events:
        tr = str(ev.get("track") or "general")
        if tr not in track_counts:
            tr = "general"
        track_counts[tr] += 1

        src = str(ev.get("source") or "anonymous")
        st_entry = source_stats.setdefault(
            src,
            {
                "source": src,
                "count": 0,
                "total_events": 0,
                "sft_count": 0,
                "dpo_count": 0,
                "badcase_count": 0,
                "tokens": 0,
                "last_ts_utc": "",
            },
        )
        st_entry["count"] += 1
        st_entry["total_events"] += 1
        tok_total = int((ev.get("tokens") or {}).get("total_tokens") or 0)
        st_entry["tokens"] += tok_total
        if str(ev.get("ts_utc") or "") >= st_entry["last_ts_utc"]:
            st_entry["last_ts_utc"] = str(ev.get("ts_utc") or "")

        if (ev.get("messages") or ev.get("prompt")) and str(ev.get("status")) == "ok":
            valid_conv_cnt += 1

        b_tags = _classify_badcase_tags(ev)
        if b_tags:
            badcase_items.append((ev, b_tags))
            st_entry["badcase_count"] += 1
            for tg in b_tags:
                if tg in badcase_breakdown:
                    badcase_breakdown[tg] += 1
                elif tg not in ("error", "truncated", "too_short", "slow", "legacy_no_body", "quality_rejected"):
                    quality_reject_breakdown[tg] = quality_reject_breakdown.get(tg, 0) + 1

        if _is_sft_candidate(ev, b_tags):
            rsp_norm = re.sub(r"\s+", "", str(ev.get("response") or ""))[:220]
            sft_fp = hashlib.sha1(rsp_norm.encode("utf-8", errors="replace")).hexdigest()[:16]
            if sft_fp in seen_sft_fps:
                sft_tier_counts["duplicates_dropped"] += 1
            else:
                seen_sft_fps.add(sft_fp)
                _, q_warns = _audit_sft_quality(ev)
                tier = "silver" if q_warns else "gold"
                sft_tier_counts[tier] += 1
                ev_copy = dict(ev)
                ev_copy["_quality_tier"] = tier
                ev_copy["_quality_warnings"] = q_warns
                sft_items.append(ev_copy)
                st_entry["sft_count"] += 1

    dpo_pairs = _extract_dpo_pairs(events)
    for dp in dpo_pairs:
        s_key = dp.get("source") or "anonymous"
        if s_key in source_stats:
            source_stats[s_key]["dpo_count"] += 1

    archive_kb = round(jsonl_path.stat().st_size / 1024, 1) if jsonl_path.is_file() else 0.0
    return {
        "jsonl_path": jsonl_path,
        "archive_size_kb": archive_kb,
        "events": events,
        "valid_conversations": valid_conv_cnt,
        "sft_items": sft_items,
        "dpo_pairs": dpo_pairs,
        "badcase_items": badcase_items,
        "badcase_breakdown": badcase_breakdown,
        "quality_reject_breakdown": quality_reject_breakdown,
        "sft_tier_counts": sft_tier_counts,
        "track_counts": track_counts,
        "source_stats": sorted(source_stats.values(), key=lambda x: (-int(x["count"]), x["source"])),
    }


def build_flywheel_summary(work_dir: str | Path) -> dict[str, Any]:
    """Build real-time flywheel corpus statistics & recent user correction diagnostics for `/admin`."""
    ana = _analyze_all_events(work_dir)
    total = len(ana["events"])
    denom = max(1, total)

    tracks_list: list[dict[str, Any]] = []
    track_dist_obj: dict[str, dict[str, Any]] = {}
    route_dist_zh: dict[str, int] = {}
    for key, label in TRACK_LABELS.items():
        cnt = int(ana["track_counts"].get(key, 0))
        pct = round(cnt * 100.0 / denom, 1) if total > 0 else 0.0
        item = {"key": key, "label": label, "count": cnt, "pct": pct}
        tracks_list.append(item)
        track_dist_obj[key] = {"label": label, "count": cnt, "pct": pct}
        route_dist_zh[label] = cnt

    recent_corrections: list[dict[str, Any]] = []
    for dp in reversed(ana["dpo_pairs"][-8:]):
        u_fb = str(dp.get("user_correction") or "").replace("\n", " ").strip()
        rej_s = str(dp.get("rejected") or "").replace("\n", " ").strip()
        cho_s = str(dp.get("chosen") or "").replace("\n", " ").strip()
        recent_corrections.append({
            "pair_uid": dp["pair_uid"],
            "ts_utc": dp["ts_utc"],
            "source": dp["source"],
            "track": dp["track"],
            "track_label": dp["track_label"],
            "route": dp["route"],
            "signals": dp["signals"],
            "matched_keywords": dp["signals"],
            "user_feedback": u_fb[:240],
            "user_text": u_fb[:240],
            "rejected_snippet": rej_s[:150],
            "chosen_snippet": cho_s[:150],
            "has_revised_chosen": dp["has_revised_chosen"],
        })

    sft_cnt = len(ana["sft_items"])
    dpo_cnt = len(ana["dpo_pairs"])
    bad_cnt = len(ana["badcase_items"])

    return {
        "ok": True,
        "updated_at_utc": _utc_now(),
        "archive_path": "training_flywheel/raw_events_all.jsonl",
        "archive_size_kb": ana["archive_size_kb"],
        "total_archived": total,
        "total_events": total,
        "valid_conversations": ana["valid_conversations"],
        "valid_dialogues": ana["valid_conversations"],
        "sft_candidates": sft_cnt,
        "sft_count": sft_cnt,
        "sft_quality_audit": {
            "tiers": ana["sft_tier_counts"],
            "rejected_by_reason": ana["quality_reject_breakdown"],
        },
        "dpo_pairs": dpo_cnt,
        "dpo_count": dpo_cnt,
        "badcase_count": bad_cnt,
        "badcases_total": bad_cnt,
        "badcase_breakdown": ana["badcase_breakdown"],
        "badcases": ana["badcase_breakdown"],
        "track_distribution": track_dist_obj,
        "tracks": tracks_list,
        "route_distribution": route_dist_zh,
        "source_contributions": ana["source_stats"],
        "sources": ana["source_stats"],
        "recent_corrections": recent_corrections,
    }


def export_flywheel_jsonl(work_dir: str | Path, kind: str = "sft") -> bytes:
    """Export sanitized JSONL bytes ready for next-round SFT / DPO / Badcase diagnosis / Raw archival."""
    k = (kind or "sft").strip().lower()
    if k in ("badcase", "bad"):
        k = "badcases"
    elif k in ("all", "raw_events"):
        k = "raw"
    if k not in ("sft", "dpo", "badcases", "raw"):
        raise ValueError(f"Unsupported flywheel export kind: {kind}")

    ana = _analyze_all_events(work_dir)
    lines: list[str] = []

    if k == "sft":
        for ev in ana["sft_items"]:
            msgs_out: list[dict[str, Any]] = []
            for m in ev.get("messages") or []:
                if isinstance(m, dict) and m.get("role"):
                    msgs_out.append({
                        "role": str(m["role"]),
                        "content": _clean_binary_blobs(m.get("content", "")),
                    })
            asst_msg: dict[str, Any] = {
                "role": "assistant",
                "content": scrub_flywheel_text(str(ev.get("response") or "")),
            }
            if ev.get("reasoning"):
                asst_msg["reasoning_content"] = scrub_flywheel_text(str(ev["reasoning"]))
            msgs_out.append(asst_msg)
            row = {
                "messages": msgs_out,
                "metadata": {
                    "event_uid": ev.get("event_uid"),
                    "ts_utc": ev.get("ts_utc"),
                    "track": ev.get("track"),
                    "track_label": TRACK_LABELS.get(str(ev.get("track") or ""), "通用"),
                    "route": ev.get("route"),
                    "mode": ev.get("mode"),
                    "source": ev.get("source"),
                    "tokens": ev.get("tokens"),
                    "quality_tier": ev.get("_quality_tier", "gold"),
                    "quality_warnings": ev.get("_quality_warnings", []),
                },
            }
            lines.append(scrub_flywheel_text(json.dumps(row, ensure_ascii=False)))

    elif k == "dpo":
        for dp in ana["dpo_pairs"]:
            row = {
                "messages": dp["prompt_messages"],
                "chosen": {"role": "assistant", "content": scrub_flywheel_text(dp["chosen"])},
                "rejected": {"role": "assistant", "content": scrub_flywheel_text(dp["rejected"])},
                "user_correction": scrub_flywheel_text(dp["user_correction"]),
                "has_revised_chosen": dp["has_revised_chosen"],
                "metadata": {
                    "pair_uid": dp["pair_uid"],
                    "event_uid": dp["event_uid"],
                    "ts_utc": dp["ts_utc"],
                    "track": dp["track"],
                    "track_label": dp["track_label"],
                    "route": dp["route"],
                    "source": dp["source"],
                    "signals": dp["signals"],
                },
            }
            lines.append(scrub_flywheel_text(json.dumps(row, ensure_ascii=False)))

    elif k == "badcases":
        for ev, b_tags in ana["badcase_items"]:
            row = {
                "event_uid": ev.get("event_uid"),
                "ts_utc": ev.get("ts_utc"),
                "badcase_tags": b_tags,
                "status": ev.get("status"),
                "http_status": ev.get("http_status"),
                "finish_reason": ev.get("finish_reason"),
                "track": ev.get("track"),
                "track_label": TRACK_LABELS.get(str(ev.get("track") or ""), "通用"),
                "route": ev.get("route"),
                "mode": ev.get("mode"),
                "source": ev.get("source"),
                "elapsed_sec": ev.get("elapsed_sec"),
                "tokens": ev.get("tokens"),
                "messages": _clean_binary_blobs(ev.get("messages") or []),
                "prompt": scrub_flywheel_text(str(ev.get("prompt") or "")),
                "response": scrub_flywheel_text(str(ev.get("response") or "")),
                "error": scrub_flywheel_text(str(ev.get("error") or "")),
            }
            lines.append(scrub_flywheel_text(json.dumps(row, ensure_ascii=False)))

    else:  # raw
        for ev in ana["events"]:
            lines.append(scrub_flywheel_text(json.dumps(ev, ensure_ascii=False)))

    if not lines:
        return b""
    return ("\n".join(lines) + "\n").encode("utf-8")
