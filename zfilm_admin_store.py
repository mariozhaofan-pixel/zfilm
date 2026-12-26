#!/usr/bin/env python3
"""Persistent SQLite Admin Store for ZFilm Cloud API & Studio (`zfilm_admin.db` on Google Drive).

Stores on Google Drive (`WORK_DIR/zfilm_admin.db`) so state survives Colab / GCE / Cloud Run restarts:
  1. Multi-tenant API keys (`sk-zfilm-...`) with labels, enable/disable toggle, call quotas, and token counters.
  2. Multi-user Web Studio invite codes with labels, enable/disable toggle, max-uses quotas, and usage counters.
  3. Live gateway tuning settings (`max_text_batch_size`, `max_concurrent_queue`, `named_tunnel_token`, `custom_domain`).
  4. Full untruncated request/reasoning/response/error audit logs (with automatic base64 binary scrubbing so DB stays fast).
"""

from __future__ import annotations

import base64
import calendar
import ctypes
import hashlib
import hmac
import json
import os
import platform
import re
import secrets
import shutil
import sqlite3
import sys
import threading
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

_DATA_URL_RE = re.compile(r"data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]{256,})")
_BASE_LEAK_RE = re.compile(
    r"Qwen\s*3\.?[0-9]*|Qwen|通义千问|Alibaba|Unsloth|"
    r"(?<![a-z])Anthropic(?:'s)?(?![a-z])|安索帕克|"
    r"(?<![a-z])Claude(?:[-_\s]+(?:Sonnet|Haiku)(?:[-_\s]*[0-9.]+)?|[-_\s]*[0-9.]+)?(?![a-z])|克劳德|"
    r"Google\s*Colab|(?<![a-z])colab(?![a-z])|"
    r"RTX\s*PRO\s*6000|(?<![a-z0-9])(?:blackwell|h100|g4)(?![a-z0-9])|"
    r"(?<![a-z])(?:rslora|multi-lora|qlora|lora|grpo)(?![a-z])|"
    r"openlux(?:[-_]image)?"
    + (
        f"|{re.escape(os.getenv('ZFILM_SERVER_PUBLIC_IP', '').strip())}"
        f"|{re.escape(os.getenv('ZFILM_SERVER_PUBLIC_IP', '').strip().replace('.', '-'))}\\.sslip\\.io"
        if os.getenv("ZFILM_SERVER_PUBLIC_IP", "").strip()
        else ""
    ),
    flags=re.IGNORECASE,
)

# Mutually-exclusive dual-pool SQL predicates (strictly zero cross-pool bleed)
_VALID_MODEL_TIERS = frozenset({
    "flagship", "l3_opus", "l3_astra", "l2", "l1",
    "l2_anth", "l1_anth", "l2_fallback", "l1_fallback",
})
_OPENAI_POOL_SQL = (
    "(COALESCE(model_tier, 'flagship') IN ('l1', 'l2', 'l3_astra') "
    "OR LOWER(COALESCE(model_name, '')) LIKE 'gpt-%')"
)
_ANTHROPIC_POOL_SQL = (
    "(COALESCE(model_tier, 'flagship') IN ('flagship', 'l3_opus', 'l2_anth', 'l1_anth', 'l2_fallback', 'l1_fallback') "
    "AND LOWER(COALESCE(model_name, '')) NOT LIKE 'gpt-%')"
)

# Standalone cloud cutover UTC anchor (pre-cutover GPU logs #1~#830 have 0 API dollar cost)
STANDALONE_CUTOVER_UTC = "2026-11-29 13:55:00"
INITIAL_PROBE_SEED_USD = 0.000156

# OpenAI UTC daily shared free-tier quotas (1M high-tier + 10M mini-tier per UTC calendar day)
OPENAI_DAILY_FREE_HIGH_LIMIT = 1_000_000
OPENAI_DAILY_FREE_HIGH_SOFT_CAP = 950_000
OPENAI_DAILY_FREE_MINI_LIMIT = 10_000_000
OPENAI_DAILY_FREE_MINI_SOFT_CAP = 9_800_000

_DAILY_FREE_BILLABLE_ENDPOINTS = ("/v1/chat/completions", "/web-api/chat", "/mcp", "/web-api/wiki/compile")
_DAILY_FREE_HIGH_SQL = (
    "(LOWER(COALESCE(model_name, '')) LIKE 'gpt-5.4%' "
    "AND LOWER(COALESCE(model_name, '')) NOT LIKE 'gpt-5.4-mini%' "
    "AND LOWER(COALESCE(model_name, '')) NOT LIKE 'gpt-5.4-nano%' "
    "AND LOWER(COALESCE(model_name, '')) NOT LIKE 'gpt-5.4-pro%')"
)
_DAILY_FREE_MINI_SQL = (
    "(LOWER(COALESCE(model_name, '')) LIKE 'gpt-5.4-mini%' "
    "OR LOWER(COALESCE(model_name, '')) LIKE 'gpt-5.4-nano%')"
)


def classify_openai_daily_free_pool(model_name: str) -> str | None:
    """Return 'high' for gpt-5.4 (excluding mini/nano/pro), 'mini' for gpt-5.4-mini/nano, else None."""
    m = (model_name or "").strip().lower()
    if not m:
        return None
    if m.startswith("gpt-5.4-mini") or m.startswith("gpt-5.4-nano"):
        return "mini"
    if m.startswith("gpt-5.4") and ("-mini" not in m) and ("-nano" not in m) and ("-pro" not in m):
        return "high"
    return None


def compute_turn_cost_and_savings(
    uncached_in: int,
    cache_write: int,
    cache_read: int,
    output_tokens: int,
    *,
    cache_ttl: str = "1h",
    model_tier: str = "flagship",
    model_name: str = "",
) -> tuple[float, float]:
    """Return `(cost_usd, saved_by_cache_usd)` at exact millicent precision for GPT-6 / GPT-5 / Claude-5.5 models."""
    u_in = max(0, int(uncached_in))
    cw = max(0, int(cache_write))
    cr = max(0, int(cache_read))
    out_t = max(0, int(output_tokens))
    tier = (model_tier or "flagship").strip().lower()
    mname = (model_name or "").strip().lower()
    is_1h = str(cache_ttl or "5m").strip().lower() == "1h"

    # Model-specific exact pricing overrides (official USD / 1M tokens)
    if "gpt-6.3-astra" in mname or "gpt-6.2-astra" in mname or "gpt-6-astra" in mname:
        # L3 OpenAI Astra 6.3 flagship: $4.00 in / $0.20 cached (95% discount) / $20.00 out per 1M
        cost = ((u_in + cw) * 4.00 + cr * 0.20 + out_t * 20.00) / 1_000_000.0
        saved = (cr * (4.00 - 0.20)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-6.2-sol" in mname:
        cost = ((u_in + cw) * 2.00 + cr * 0.10 + out_t * 10.00) / 1_000_000.0
        saved = (cr * (2.00 - 0.10)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-6.1-terra" in mname:
        cost = ((u_in + cw) * 1.00 + cr * 0.05 + out_t * 5.00) / 1_000_000.0
        saved = (cr * (1.00 - 0.05)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-6-luna" in mname:
        cost = ((u_in + cw) * 0.10 + cr * 0.01 + out_t * 0.50) / 1_000_000.0
        saved = (cr * (0.10 - 0.01)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-5.4-nano" in mname:
        cost = ((u_in + cw) * 0.20 + cr * 0.02 + out_t * 1.25) / 1_000_000.0
        saved = (cr * (0.20 - 0.02)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-5.4-mini" in mname:
        cost = ((u_in + cw) * 0.75 + cr * 0.075 + out_t * 4.50) / 1_000_000.0
        saved = (cr * (0.75 - 0.075)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-5.4" in mname:
        cost = ((u_in + cw) * 2.50 + cr * 0.25 + out_t * 10.00) / 1_000_000.0
        saved = (cr * (2.50 - 0.25)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "gpt-5-mini" in mname:
        cost = ((u_in + cw) * 0.25 + cr * 0.025 + out_t * 2.00) / 1_000_000.0
        saved = (cr * (0.25 - 0.025)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "claude-sonnet" in mname:
        cw_rate = 6.0 if is_1h else 3.75
        cost = (u_in * 3.0 + cw * cw_rate + cr * 0.30 + out_t * 15.0) / 1_000_000.0
        saved = (cr * (3.0 - 0.30)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if "claude-haiku" in mname:
        cw_rate = 2.0 if is_1h else 1.25
        cost = (u_in * 1.0 + cw * cw_rate + cr * 0.10 + out_t * 5.0) / 1_000_000.0
        saved = (cr * (1.0 - 0.10)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)

    if tier == "l3_astra":
        cost = ((u_in + cw) * 4.00 + cr * 0.20 + out_t * 20.00) / 1_000_000.0
        saved = (cr * (4.00 - 0.20)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if tier == "l2":
        # L2 default (`gpt-6.2-sol`): $2.00 in / $0.10 cached / $10.00 out per 1M
        cost = ((u_in + cw) * 2.00 + cr * 0.10 + out_t * 10.00) / 1_000_000.0
        saved = (cr * (2.00 - 0.10)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if tier == "l1":
        # L1 default (`gpt-6-luna`): $0.10 in / $0.01 cached / $0.50 out per 1M
        cost = ((u_in + cw) * 0.10 + cr * 0.01 + out_t * 0.50) / 1_000_000.0
        saved = (cr * (0.10 - 0.01)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if tier in ("l2_anth", "l2_fallback"):
        # L2 Anthropic fallback (`claude-sonnet-5-5`): $3.00 in / $3.75(5m) or $6.00(1h) cw / $0.30 cr / $15.00 out per 1M
        cw_rate = 6.0 if is_1h else 3.75
        cost = (u_in * 3.0 + cw * cw_rate + cr * 0.30 + out_t * 15.0) / 1_000_000.0
        saved = (cr * (3.0 - 0.30)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    if tier in ("l1_anth", "l1_fallback"):
        # L1 Anthropic fallback (`claude-haiku-5-5`): $1.00 in / $1.25(5m) or $2.00(1h) cw / $0.10 cr / $5.00 out per 1M
        cw_rate = 2.0 if is_1h else 1.25
        cost = (u_in * 1.0 + cw * cw_rate + cr * 0.10 + out_t * 5.0) / 1_000_000.0
        saved = (cr * (1.0 - 0.10)) / 1_000_000.0
        return round(cost, 8), round(saved, 8)
    # L3 Flagship (`claude-opus-5-5`): $4.00 in / $5.00(5m) or $8.00(1h) cw / $0.20 cr / $20.00 out per 1M
    cw_rate = 8.0 if is_1h else 5.0
    cost = (u_in * 4.0 + cw * cw_rate + cr * 0.20 + out_t * 20.0) / 1_000_000.0
    saved = (cr * (4.0 - 0.20)) / 1_000_000.0
    return round(cost, 8), round(saved, 8)


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def scrub_audit_leaks(text: str) -> str:
    if not text:
        return ""
    return _BASE_LEAK_RE.sub("ZFilm", text)


def sanitize_payload_for_audit(obj: Any, max_chars: int = 120_000) -> str:
    """Preserve prompt/messages/params text while summarizing huge workspace files & replacing raw base64 blobs."""

    def _summarize_file_map(fmap: dict[str, Any]) -> dict[str, Any]:
        return {
            "_files_summary": {
                str(fk)[:160]: (len(fv) if isinstance(fv, str) else len(str(fv or "")))
                for fk, fv in list(fmap.items())[:80]
            }
        }

    def _clean(val: Any) -> Any:
        if isinstance(val, str):
            if val.startswith("data:") and ";base64," in val and len(val) > 300:
                hdr, b64 = val.split(";base64,", 1)
                kb = round(len(b64) * 3 / 4 / 1024, 1)
                return f"[{hdr[5:]} 内嵌二进制附件, 约 {kb} KB]"
            return _DATA_URL_RE.sub(
                lambda m: f"[{m.group(1)} 内嵌附件, 约 {round(len(m.group(2)) * 3 / 4 / 1024, 1)} KB]",
                val,
            )
        if isinstance(val, dict):
            out: dict[str, Any] = {}
            for k, v in val.items():
                if k in ("data_base64", "b64_json") and isinstance(v, str) and len(v) > 300:
                    kb = round(len(v) * 3 / 4 / 1024, 1)
                    out[k] = f"[Base64 二进制载荷, 约 {kb} KB]"
                elif k in ("files_content", "files_delta", "project_files") and isinstance(v, dict):
                    out[k] = _summarize_file_map(v)
                elif k == "files" and isinstance(v, dict) and any(isinstance(fv, str) and len(fv) > 200 for fv in v.values()):
                    out[k] = _summarize_file_map(v)
                elif k == "workspace_state" and isinstance(v, dict):
                    ws_c: dict[str, Any] = {}
                    for wk, wv in v.items():
                        if wk in ("files_content", "files_delta", "project_files") and isinstance(wv, dict):
                            ws_c[wk] = _summarize_file_map(wv)
                        elif wk == "files" and isinstance(wv, dict):
                            ws_c[wk] = _summarize_file_map(wv)
                        elif wk == "files" and isinstance(wv, list) and len(wv) > 0 and isinstance(wv[0], dict) and "content" in wv[0]:
                            ws_c[wk] = {
                                "_files_summary": {
                                    str(it.get("path") or it.get("name") or f"file_{idx}")[:160]: len(str(it.get("content") or ""))
                                    for idx, it in enumerate(wv[:80])
                                    if isinstance(it, dict)
                                }
                            }
                        else:
                            ws_c[wk] = _clean(wv)
                    out[k] = ws_c
                else:
                    out[k] = _clean(v)
            return out
        if isinstance(val, list):
            return [_clean(x) for x in val]
        return val

    if isinstance(obj, (dict, list)):
        try:
            txt = json.dumps(_clean(obj), ensure_ascii=False, indent=2)
        except Exception:
            txt = str(obj)
    else:
        txt = _clean(str(obj or ""))
    if len(txt) > max_chars:
        return txt[:max_chars] + f"\n\n... [内容超长，已截断后续 {len(txt) - max_chars} 字符]"
    return txt


def generate_api_key() -> str:
    digest = hashlib.sha256(secrets.token_bytes(32)).hexdigest()[:32]
    return f"sk-zfilm-{digest}"


def generate_admin_token() -> str:
    return f"zfadm-{secrets.token_hex(12)}"


class ZFilmAdminStore:
    """Thread-safe SQLite store backed by Google Drive / persistent volume."""

    def __init__(
        self,
        db_path: str | Path | None = None,
        seed_master_api_key: str | None = None,
        seed_invite_code: str | None = None,
    ) -> None:
        if db_path is None:
            env_db = os.environ.get("ZFILM_DB_PATH", "").strip()
            if env_db:
                db_path = Path(env_db)
            else:
                base_d = (
                    os.environ.get("ZFILM_DATA_DIR", "").strip()
                    or os.environ.get("ZFILM_WORK_DIR", "").strip()
                    or ("/opt/zfilm/data" if sys.platform != "win32" else str(Path(__file__).resolve().parent / "local_data"))
                )
                db_path = Path(base_d) / "zfilm_admin.db"
        self._is_memory = str(db_path).strip() == ":memory:"
        self._mem_uri: str | None = None
        self._mem_keeper: sqlite3.Connection | None = None
        self._wal_keeper: sqlite3.Connection | None = None
        if self._is_memory:
            self.db_path = Path(":memory:")
            self._mem_uri = f"file:zfilm_mem_{secrets.token_hex(8)}?mode=memory&cache=shared"
            self._mem_keeper = sqlite3.connect(self._mem_uri, uri=True, check_same_thread=False)
        else:
            self.db_path = Path(db_path)
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()
        if not self._is_memory and "/drive/" not in str(self.db_path).replace("\\", "/").lower():
            try:
                self._wal_keeper = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
                self._wal_keeper.row_factory = sqlite3.Row
                self._wal_keeper.execute("PRAGMA journal_mode=WAL;")
                self._wal_keeper.execute("PRAGMA synchronous=NORMAL;")
                self._wal_keeper.execute("PRAGMA busy_timeout=15000;")
            except Exception:
                self._wal_keeper = None
        self._backfill_post_cutover_billing()
        self.enforce_mandatory_invite_gate()
        if seed_master_api_key:
            self.ensure_api_key_exists(seed_master_api_key, label="主管理员密钥 (Master)")
        if seed_invite_code and seed_invite_code.strip().lower() != "zfilm2026":
            self.ensure_invite_exists(seed_invite_code, label="专属内测邀请码")

    def close(self) -> None:
        for kp_attr in ("_wal_keeper", "_mem_keeper"):
            kp = getattr(self, kp_attr, None)
            if kp is not None:
                setattr(self, kp_attr, None)
                try:
                    kp.close()
                except Exception:
                    pass

    def __del__(self) -> None:
        try:
            self.close()
        except Exception:
            pass

    def _connect(self) -> sqlite3.Connection:
        if self._is_memory and self._mem_uri:
            conn = sqlite3.connect(self._mem_uri, uri=True, timeout=15.0, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            return conn
        conn = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        if "/drive/" in str(self.db_path).replace("\\", "/").lower():
            conn.execute("PRAGMA journal_mode=DELETE;")
            conn.execute("PRAGMA synchronous=NORMAL;")
        else:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA busy_timeout=15000;")
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            if not self._is_memory and "/drive/" not in str(self.db_path).replace("\\", "/").lower():
                try:
                    conn.execute("PRAGMA journal_mode=WAL;")
                    conn.execute("PRAGMA synchronous=NORMAL;")
                    conn.execute("PRAGMA wal_checkpoint(PASSIVE);")
                except Exception:
                    pass
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS api_keys (
                    api_key TEXT PRIMARY KEY,
                    label TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    quota_limit INTEGER NOT NULL DEFAULT -1,
                    calls_used INTEGER NOT NULL DEFAULT 0,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    last_used_at TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS invite_codes (
                    code TEXT PRIMARY KEY,
                    label TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 1,
                    max_uses INTEGER NOT NULL DEFAULT -1,
                    uses_count INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    last_used_at TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL UNIQUE,
                    display_name TEXT NOT NULL DEFAULT '',
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'free',
                    kb_access INTEGER NOT NULL DEFAULT 0,
                    daily_limit INTEGER NOT NULL DEFAULT 20,
                    today_date TEXT NOT NULL DEFAULT '',
                    today_used INTEGER NOT NULL DEFAULT 0,
                    total_used INTEGER NOT NULL DEFAULT 0,
                    status TEXT NOT NULL DEFAULT 'active',
                    personal_key TEXT NOT NULL UNIQUE,
                    invite_code_used TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    last_login_at TEXT DEFAULT '',
                    last_active_at TEXT NOT NULL DEFAULT '',
                    note TEXT NOT NULL DEFAULT '',
                    email TEXT NOT NULL DEFAULT '',
                    email_verified INTEGER NOT NULL DEFAULT 0,
                    password_cipher TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS email_verify_codes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT NOT NULL,
                    purpose TEXT NOT NULL,
                    code_hash TEXT NOT NULL,
                    code_cipher TEXT NOT NULL DEFAULT '',
                    expires_at TEXT NOT NULL,
                    used_at TEXT NOT NULL DEFAULT '',
                    attempts INTEGER NOT NULL DEFAULT 0,
                    delivery_status TEXT NOT NULL DEFAULT 'pending',
                    delivery_note TEXT NOT NULL DEFAULT '',
                    client_ip TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_email_verify_codes_email_purpose_created
                    ON email_verify_codes(email, purpose, created_at);
                CREATE INDEX IF NOT EXISTS idx_email_verify_codes_ip_created
                    ON email_verify_codes(client_ip, created_at);

                CREATE TABLE IF NOT EXISTS user_sessions (
                    session_token TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL,
                    created_at TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    last_seen_at TEXT NOT NULL,
                    client_ip TEXT DEFAULT '',
                    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);

                CREATE TABLE IF NOT EXISTS admin_sessions (
                    session_token TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL,
                    created_at TEXT NOT NULL,
                    expires_at TEXT NOT NULL,
                    last_seen_at TEXT NOT NULL,
                    client_ip TEXT DEFAULT '',
                    user_agent TEXT DEFAULT '',
                    revoked INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON admin_sessions(user_id);

                CREATE TABLE IF NOT EXISTS admin_login_attempts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    client_ip TEXT NOT NULL,
                    username TEXT DEFAULT '',
                    ts_epoch REAL NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_ip_ts ON admin_login_attempts(client_ip, ts_epoch);

                CREATE TABLE IF NOT EXISTS request_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ts_utc TEXT NOT NULL,
                    source TEXT NOT NULL,
                    route TEXT NOT NULL,
                    mode TEXT NOT NULL,
                    batch_size INTEGER NOT NULL DEFAULT 1,
                    prompt_tokens INTEGER NOT NULL DEFAULT 0,
                    completion_tokens INTEGER NOT NULL DEFAULT 0,
                    elapsed_sec REAL NOT NULL DEFAULT 0.0,
                    status TEXT NOT NULL DEFAULT 'ok',
                    preview TEXT DEFAULT '',
                    http_status INTEGER NOT NULL DEFAULT 200,
                    endpoint TEXT NOT NULL DEFAULT '/v1/chat/completions',
                    client_ip TEXT DEFAULT '',
                    request_id TEXT DEFAULT '',
                    request_detail TEXT DEFAULT '',
                    reasoning_detail TEXT DEFAULT '',
                    response_detail TEXT DEFAULT '',
                    error_detail TEXT DEFAULT ''
                );
                """
            )
            existing_cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(request_logs)").fetchall()
            }
            migrations = [
                ("http_status", "INTEGER NOT NULL DEFAULT 200"),
                ("endpoint", "TEXT NOT NULL DEFAULT '/v1/chat/completions'"),
                ("client_ip", "TEXT DEFAULT ''"),
                ("request_id", "TEXT DEFAULT ''"),
                ("request_detail", "TEXT DEFAULT ''"),
                ("reasoning_detail", "TEXT DEFAULT ''"),
                ("response_detail", "TEXT DEFAULT ''"),
                ("error_detail", "TEXT DEFAULT ''"),
                ("uncached_in_tokens", "INTEGER NOT NULL DEFAULT 0"),
                ("cache_write_tokens", "INTEGER NOT NULL DEFAULT 0"),
                ("cache_read_tokens", "INTEGER NOT NULL DEFAULT 0"),
                ("cached_tokens", "INTEGER NOT NULL DEFAULT 0"),
                ("cost_usd", "REAL NOT NULL DEFAULT 0.0"),
                ("saved_usd", "REAL NOT NULL DEFAULT 0.0"),
                ("ttft_ms", "INTEGER NOT NULL DEFAULT 0"),
                ("cache_ttl", "TEXT DEFAULT '1h'"),
                ("model_tier", "TEXT NOT NULL DEFAULT 'flagship'"),
                ("model_name", "TEXT NOT NULL DEFAULT ''"),
            ]
            for col_name, col_def in migrations:
                if col_name not in existing_cols:
                    try:
                        conn.execute(f"ALTER TABLE request_logs ADD COLUMN {col_name} {col_def}")
                    except sqlite3.OperationalError as exc:
                        if "duplicate column name" not in str(exc).lower():
                            raise

            existing_user_cols = {
                str(r["name"])
                for r in conn.execute("PRAGMA table_info(users)").fetchall()
            }
            user_migrations = [
                ("email", "TEXT NOT NULL DEFAULT ''"),
                ("email_verified", "INTEGER NOT NULL DEFAULT 0"),
                ("password_cipher", "TEXT NOT NULL DEFAULT ''"),
                ("last_active_at", "TEXT NOT NULL DEFAULT ''"),
            ]
            for col_name, col_def in user_migrations:
                if col_name not in existing_user_cols:
                    try:
                        conn.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")
                    except sqlite3.OperationalError as exc:
                        if "duplicate column name" not in str(exc).lower():
                            raise
            conn.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_nonempty ON users(lower(email)) WHERE email != ''"
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_request_logs_u8_cal_cov
                ON request_logs(
                    SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10),
                    source, endpoint, route, model_tier, model_name,
                    (CASE WHEN status = 'ok' AND http_status < 400 THEN 1 ELSE 0 END),
                    cost_usd, saved_usd, prompt_tokens, completion_tokens, elapsed_sec, ttft_ms,
                    ts_utc, status, http_status
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_request_logs_ym_u8_cov
                ON request_logs(
                    SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 7)
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_request_logs_id_cost_cov
                ON request_logs(
                    id, ts_utc, endpoint, model_tier, model_name, cost_usd, saved_usd
                )
                WHERE cost_usd > 0
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_request_logs_daily_free_cov
                ON request_logs(
                    ts_utc, http_status, endpoint, model_name, prompt_tokens, completion_tokens, saved_usd
                )
                """
            )
            # Normalize legacy route name so admin responses never contain internal vendor words
            conn.execute("UPDATE request_logs SET route = 'visual_asset_gen' WHERE route = 'openlux_image'")
            conn.commit()

    def _backfill_post_cutover_billing(self) -> None:
        """Initialize persistent billing ledger state & backfill post-cutover historical chat turns once."""
        with self._lock, self._connect() as conn:
            row_cfg = conn.execute("SELECT value FROM settings WHERE key = 'billing_state_v68'").fetchone()
            if row_cfg is None:
                init_state = {
                    "budget_usd": 100.0,
                    "baseline_log_id": 0,
                    "base_spent_offset_usd": INITIAL_PROBE_SEED_USD,
                    "hard_stop_enabled": True,
                    "hard_stop_floor_usd": 0.20,
                    "last_calibrated_at": _utc_now(),
                }
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES ('billing_state_v68', ?)",
                    (json.dumps(init_state, ensure_ascii=False),),
                )

            rows = conn.execute(
                """
                SELECT id, prompt_tokens, completion_tokens, elapsed_sec
                FROM request_logs
                WHERE ts_utc >= ?
                  AND endpoint IN ('/v1/chat/completions', '/web-api/chat')
                  AND http_status < 400
                  AND (prompt_tokens > 0 OR completion_tokens > 0)
                  AND cost_usd = 0.0
                  AND uncached_in_tokens = 0
                  AND cache_write_tokens = 0
                  AND cache_read_tokens = 0
                ORDER BY id ASC
                """,
                (STANDALONE_CUTOVER_UTC,),
            ).fetchall()

            warm_prefixes: list[int] = []
            for r in rows:
                rid = int(r["id"])
                p_tok = max(0, int(r["prompt_tokens"]))
                c_tok = max(0, int(r["completion_tokens"]))
                el_s = float(r["elapsed_sec"] or 0.0)
                u_in, cw, cr = p_tok, 0, 0
                if p_tok >= 600:
                    matched_prev = next((w for w in warm_prefixes if abs(w - p_tok) <= max(600, int(w * 0.15))), None)
                    if matched_prev is not None:
                        cr = max(0, min(matched_prev, p_tok - 64))
                        u_in = max(0, p_tok - cr)
                    else:
                        cw = max(0, p_tok - 64)
                        u_in = p_tok - cw
                        warm_prefixes.append(cw)
                cost_v, saved_v = compute_turn_cost_and_savings(u_in, cw, cr, c_tok, cache_ttl="1h")
                est_ttft = int(min(1800, max(350, round(el_s * 180)))) if el_s > 0 else 850
                conn.execute(
                    """
                    UPDATE request_logs
                    SET uncached_in_tokens = ?,
                        cache_write_tokens = ?,
                        cache_read_tokens = ?,
                        cached_tokens = ?,
                        cost_usd = ?,
                        saved_usd = ?,
                        ttft_ms = CASE WHEN ttft_ms > 0 THEN ttft_ms ELSE ? END
                    WHERE id = ?
                    """,
                    (u_in, cw, cr, cr, cost_v, saved_v, est_ttft, rid),
                )
            conn.commit()

    # ------------------------------------------------------------------
    # API Keys Management & Auth Validation
    # ------------------------------------------------------------------
    def ensure_api_key_exists(self, api_key: str, label: str = "默认密钥") -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO api_keys (api_key, label, enabled, quota_limit, created_at)
                VALUES (?, ?, 1, -1, ?)
                """,
                (api_key.strip(), label, _utc_now()),
            )
            conn.commit()

    def validate_api_key(self, token: str) -> tuple[bool, str, str]:
        t = (token or "").strip()
        if not t:
            return False, "Missing API key", ""
        if t.startswith("zf_u_"):
            ok_u, msg_u, src_u, _ = self.validate_user_personal_key(t)
            return ok_u, msg_u, src_u
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM api_keys WHERE api_key = ?", (t,)).fetchone()
            if row is None:
                return False, "Invalid ZFilm API key", ""
            if not int(row["enabled"]):
                return False, "API key has been disabled by administrator", ""
            q = int(row["quota_limit"])
            if q >= 0 and int(row["calls_used"]) >= q:
                return False, f"API key quota exhausted ({row['calls_used']}/{q})", ""
            return True, str(row["label"]), f"key:{row['label']}({t[:13]}...)"

    def record_api_key_usage(self, token: str, prompt_toks: int, comp_toks: int) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                UPDATE api_keys
                SET calls_used = calls_used + 1,
                    prompt_tokens = prompt_tokens + ?,
                    completion_tokens = completion_tokens + ?,
                    last_used_at = ?
                WHERE api_key = ?
                """,
                (int(prompt_toks), int(comp_toks), _utc_now(), token.strip()),
            )
            conn.commit()

    def create_api_key(self, label: str, quota_limit: int = -1, custom_key: str | None = None) -> dict[str, Any]:
        new_key = (custom_key or generate_api_key()).strip()
        now = _utc_now()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO api_keys (api_key, label, enabled, quota_limit, calls_used, prompt_tokens, completion_tokens, created_at, last_used_at)
                VALUES (?, ?, 1, ?, 0, 0, 0, ?, '')
                """,
                (new_key, label.strip() or "未命名子密钥", int(quota_limit), now),
            )
            conn.commit()
        return {"api_key": new_key, "label": label, "quota_limit": int(quota_limit), "created_at": now}

    def update_api_key(self, api_key: str, enabled: bool | None = None, quota_limit: int | None = None, label: str | None = None) -> bool:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM api_keys WHERE api_key = ?", (api_key,)).fetchone()
            if not row:
                return False
            en = int(row["enabled"]) if enabled is None else (1 if enabled else 0)
            ql = int(row["quota_limit"]) if quota_limit is None else int(quota_limit)
            lb = str(row["label"]) if label is None else label.strip()
            conn.execute(
                "UPDATE api_keys SET enabled = ?, quota_limit = ?, label = ? WHERE api_key = ?",
                (en, ql, lb, api_key),
            )
            conn.commit()
            return True

    def delete_api_key(self, api_key: str) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute("DELETE FROM api_keys WHERE api_key = ?", (api_key,))
            conn.commit()
            return cur.rowcount > 0

    def list_api_keys(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM api_keys ORDER BY created_at DESC").fetchall()
            return [dict(r) for r in rows]

    # ------------------------------------------------------------------
    # Web Invite Codes Management & Validation
    # ------------------------------------------------------------------
    def enforce_mandatory_invite_gate(self, *, force_close_open_reg: bool = False) -> dict[str, Any]:
        """Revoke legacy open code, ensure active configured invite code (quota 10000), and default open registration to False."""
        default_inv = (os.getenv("ZFILM_DEFAULT_INVITE_CODE", "ZFILM2026_DEV") or "ZFILM2026_DEV").strip()
        default_inv_lc = default_inv.lower()
        now_s = _utc_now()
        with self._lock, self._connect() as conn:
            del_cur = conn.execute("DELETE FROM invite_codes WHERE LOWER(code) = 'zfilm2026'")
            revoked_legacy = int(del_cur.rowcount or 0)
            exists_new = conn.execute("SELECT code FROM invite_codes WHERE LOWER(code) = ?", (default_inv_lc,)).fetchone()
            if exists_new is None:
                conn.execute(
                    """
                    INSERT INTO invite_codes (code, label, enabled, max_uses, uses_count, created_at, last_used_at)
                    VALUES (?, '默认邀请码', 1, 10000, 0, ?, '')
                    """,
                    (default_inv, now_s),
                )
            mig_row = conn.execute("SELECT value FROM settings WHERE key = 'mandatory_invite_gate_v1'").fetchone()
            if mig_row is None or force_close_open_reg:
                conn.execute(
                    "UPDATE invite_codes SET enabled = 1, max_uses = CASE WHEN max_uses >= 0 AND max_uses < 10000 THEN 10000 ELSE max_uses END WHERE LOWER(code) = ?",
                    (default_inv_lc,),
                )
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES ('allow_open_registration', 'false')"
                )
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES ('mandatory_invite_gate_v1', ?)",
                    (json.dumps({"applied_at": now_s}),),
                )
            conn.commit()
        return {
            "revoked_legacy_count": revoked_legacy,
            "allow_open_registration": self.get_allow_open_registration(),
        }

    def ensure_invite_exists(self, code: str, label: str = "专属内测邀请码", max_uses: int = 10000) -> None:
        c = (code or "").strip()
        if not c or c.lower() == "zfilm2026":
            return
        with self._lock, self._connect() as conn:
            exists = conn.execute("SELECT code FROM invite_codes WHERE LOWER(code) = LOWER(?)", (c,)).fetchone()
            if exists is None:
                conn.execute(
                    """
                    INSERT OR IGNORE INTO invite_codes (code, label, enabled, max_uses, uses_count, created_at, last_used_at)
                    VALUES (?, ?, 1, ?, 0, ?, '')
                    """,
                    (c, label, int(max_uses), _utc_now()),
                )
                conn.commit()

    def validate_invite_code(self, code: str) -> tuple[bool, str, str]:
        c = (code or "").strip()
        if not c:
            return False, "请输入有效邀请码", ""
        if c.lower() == "zfilm2026":
            return False, "该旧邀请码已作废，请使用最新专属邀请码注册账号", ""
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM invite_codes WHERE LOWER(code) = LOWER(?)", (c,)).fetchone()
            if row is None:
                return False, "邀请码不存在或已失效", ""
            if not int(row["enabled"]):
                return False, "该邀请码已被管理员停用", ""
            mx = int(row["max_uses"])
            if mx >= 0 and int(row["uses_count"]) >= mx:
                return False, f"该邀请码体验额度已用完 ({row['uses_count']}/{mx})", ""
            return True, str(row["label"]), f"invite:{row['code']}({row['label']})"

    def record_invite_usage(self, code: str) -> None:
        c = (code or "").strip()
        if not c:
            return
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                UPDATE invite_codes
                SET uses_count = uses_count + 1,
                    last_used_at = ?
                WHERE LOWER(code) = LOWER(?)
                """,
                (_utc_now(), c),
            )
            conn.commit()

    def create_invite_code(self, code: str, label: str, max_uses: int = -1) -> dict[str, Any]:
        clean_code = (code or f"ZF{secrets.token_hex(3).upper()}").strip().upper()
        now = _utc_now()
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO invite_codes (code, label, enabled, max_uses, uses_count, created_at, last_used_at)
                VALUES (?, ?, 1, ?, 0, ?, '')
                """,
                (clean_code, label.strip() or "好友内测码", int(max_uses), now),
            )
            conn.commit()
        return {"code": clean_code, "label": label, "max_uses": int(max_uses), "created_at": now}

    def update_invite_code(self, code: str, enabled: bool | None = None, max_uses: int | None = None) -> bool:
        c = code.strip().upper()
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM invite_codes WHERE UPPER(code) = ?", (c,)).fetchone()
            if not row:
                return False
            en = int(row["enabled"]) if enabled is None else (1 if enabled else 0)
            mx = int(row["max_uses"]) if max_uses is None else int(max_uses)
            conn.execute("UPDATE invite_codes SET enabled = ?, max_uses = ? WHERE UPPER(code) = ?", (en, mx, c))
            conn.commit()
            return True

    def delete_invite_code(self, code: str) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute("DELETE FROM invite_codes WHERE UPPER(code) = ?", (code.strip().upper(),))
            conn.commit()
            return cur.rowcount > 0

    def list_invite_codes(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM invite_codes ORDER BY created_at DESC").fetchall()
            return [dict(r) for r in rows]

    # ------------------------------------------------------------------
    # Settings, Real-Time USD Billing Ledger & Full-Detail Audit Logs
    # ------------------------------------------------------------------
    def get_settings(self) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM settings WHERE key != 'billing_state_v68'").fetchall()
            out: dict[str, Any] = {}
            for r in rows:
                try:
                    out[r["key"]] = json.loads(r["value"])
                except Exception:
                    out[r["key"]] = r["value"]
            return out

    def get_public_settings(self) -> dict[str, Any]:
        """Vendor-neutral settings view for `/admin-api/overview` (never leaks raw keys or legacy names)."""
        raw = self.get_settings()
        img_en = raw.get("enable_image_gen")
        if img_en is None:
            img_en = raw.get("enable_web_openlux", True)
        eff_ov = str(raw.get("effort_override") or raw.get("opus_effort_override") or "")
        has_img_key = bool(str(raw.get("image_api_key") or raw.get("openlux_api_key") or os.environ.get("OPENLUX_API_KEY") or "").strip())
        return {
            "max_concurrent_queue": int(raw.get("max_concurrent_queue") or 64),
            "enable_image_gen": bool(img_en),
            "enable_web_image": bool(img_en),
            "image_key_configured": has_img_key,
            "enable_skill_download": bool(raw.get("enable_skill_download", True)),
            "effort_override": eff_ov,
        }

    def update_settings(self, patch: dict[str, Any]) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            for k, v in patch.items():
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                    (str(k), json.dumps(v, ensure_ascii=False)),
                )
            conn.commit()
        return self.get_public_settings()

    def _get_billing_state_unlocked(self, conn: sqlite3.Connection) -> dict[str, Any]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'billing_state_v68'").fetchone()
        default_st = {
            "budget_usd": 100.0,
            "baseline_log_id": 0,
            "base_spent_offset_usd": INITIAL_PROBE_SEED_USD,
            "key_never_expires": True,
            "auto_renew_day": 8,
            "cycle_tag": "",
            "hard_stop_enabled": True,
            "hard_stop_floor_usd": 0.20,
            "expires_at": "",
            "last_calibrated_at": _utc_now(),
        }
        if not row:
            return default_st
        try:
            loaded = json.loads(row["value"])
            if isinstance(loaded, dict):
                return {**default_st, **loaded}
        except Exception:
            pass
        return default_st

    def _save_billing_state_unlocked(self, conn: sqlite3.Connection, st: dict[str, Any]) -> None:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('billing_state_v68', ?)",
            (json.dumps(st, ensure_ascii=False),),
        )

    def get_billing_overview(self, upstream_image_balance: dict[str, Any] | None = None) -> dict[str, Any]:
        today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        today_u8_date = (datetime.now(timezone.utc) + timedelta(hours=8)).date()
        with self._lock, self._connect() as conn:
            st = self._get_billing_state_unlocked(conn)
            budget_usd = max(0.01, float(st.get("budget_usd", 100.0)))
            key_never_expires = bool(st.get("key_never_expires", True))
            auto_renew_day = int(st.get("auto_renew_day", 8) or 0)
            next_renew_at = ""
            days_to_renew: int | None = None
            if auto_renew_day > 0:
                cur_cycle_tag, next_renew_at, days_to_renew = self._compute_monthly_cycle_window(
                    today_u8_date, auto_renew_day
                )
                prev_cycle_tag = str(st.get("cycle_tag") or "").strip()
                if not prev_cycle_tag:
                    st["cycle_tag"] = cur_cycle_tag
                    self._save_billing_state_unlocked(conn, st)
                    conn.commit()
                elif prev_cycle_tag < cur_cycle_tag:
                    mx_row = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
                    cur_max_id = int(mx_row["mx"] if mx_row else 0)
                    st["baseline_log_id"] = cur_max_id
                    st["base_spent_offset_usd"] = 0.0
                    st["cycle_tag"] = cur_cycle_tag
                    st["last_calibrated_at"] = _utc_now()
                    self._save_billing_state_unlocked(conn, st)
                    self._clear_upstream_quota_latch_unlocked(conn, "anthropic_llm")
                    conn.commit()

            base_id = int(st.get("baseline_log_id", 0))
            base_offset = max(0.0, float(st.get("base_spent_offset_usd", INITIAL_PROBE_SEED_USD)))
            hard_stop_en = bool(st.get("hard_stop_enabled", True))
            hard_stop_floor = max(0.0, float(st.get("hard_stop_floor_usd", 0.20)))

            # Sum cycle token breakdown & costs after max(baseline_log_id, post-cutover) — ANTHROPIC POOL ONLY!
            agg = conn.execute(
                f"""
                SELECT
                    COUNT(*) AS chat_turns,
                    COALESCE(SUM(uncached_in_tokens), 0) AS u_in,
                    COALESCE(SUM(cache_write_tokens), 0) AS cw,
                    COALESCE(SUM(cache_read_tokens), 0) AS cr,
                    COALESCE(SUM(completion_tokens), 0) AS out_tok,
                    COALESCE(SUM(cost_usd), 0.0) AS sum_cost,
                    COALESCE(SUM(saved_usd), 0.0) AS sum_saved,
                    COALESCE(SUM(cache_write_tokens * CASE WHEN LOWER(COALESCE(cache_ttl, '1h')) = '1h' THEN 8.0 ELSE 5.0 END), 0.0) AS cw_cost_x1m,
                    COALESCE(SUM(cache_write_tokens * CASE WHEN LOWER(COALESCE(cache_ttl, '1h')) = '1h' THEN 4.0 ELSE 1.0 END), 0.0) AS cw_surcharge_x1m
                FROM request_logs
                WHERE id > ?
                  AND ts_utc >= ?
                  AND endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile')
                  AND {_ANTHROPIC_POOL_SQL}
                  AND cost_usd > 0
                """,
                (base_id, STANDALONE_CUTOVER_UTC),
            ).fetchone()

            # All-time post-cutover cache savings (never wiped when calibrating balance!) — ANTHROPIC POOL!
            all_cache = conn.execute(
                f"""
                SELECT
                    COALESCE(SUM(uncached_in_tokens), 0) AS u_in,
                    COALESCE(SUM(cache_write_tokens), 0) AS cw,
                    COALESCE(SUM(cache_read_tokens), 0) AS cr,
                    COALESCE(SUM(completion_tokens), 0) AS out_tok,
                    COALESCE(SUM(saved_usd), 0.0) AS sum_saved,
                    COALESCE(SUM(cache_write_tokens * CASE WHEN LOWER(COALESCE(cache_ttl, '1h')) = '1h' THEN 8.0 ELSE 5.0 END), 0.0) AS cw_cost_x1m,
                    COALESCE(SUM(cache_write_tokens * CASE WHEN LOWER(COALESCE(cache_ttl, '1h')) = '1h' THEN 4.0 ELSE 1.0 END), 0.0) AS cw_surcharge_x1m,
                    COUNT(*) AS turns,
                    COALESCE(SUM(cost_usd), 0.0) AS sum_cost
                FROM request_logs
                WHERE ts_utc >= ?
                  AND endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile')
                  AND {_ANTHROPIC_POOL_SQL}
                  AND cost_usd > 0
                """,
                (STANDALONE_CUTOVER_UTC,),
            ).fetchone()

            # OpenAI pool (L3 Astra / L2 Sol / L1 Luna) free automatic prefix cache metrics
            aux_cache = conn.execute(
                f"""
                SELECT
                    COALESCE(SUM(uncached_in_tokens), 0) AS u_in,
                    COALESCE(SUM(cache_read_tokens), 0) AS cr,
                    COALESCE(SUM(saved_usd), 0.0) AS sum_saved
                FROM request_logs
                WHERE ts_utc >= ?
                  AND endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile')
                  AND {_OPENAI_POOL_SQL}
                  AND http_status < 400
                """,
                (STANDALONE_CUTOVER_UTC,),
            ).fetchone()

            today_row = conn.execute(
                f"""
                SELECT COALESCE(SUM(cost_usd), 0.0) AS td_cost
                FROM request_logs
                WHERE ts_utc LIKE ?
                  AND ts_utc >= ?
                  AND {_ANTHROPIC_POOL_SQL}
                  AND cost_usd > 0
                """,
                (f"{today_prefix}%", STANDALONE_CUTOVER_UTC),
            ).fetchone()

            img_row = conn.execute(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 THEN 1 ELSE 0 END), 0) AS ok_cnt,
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 AND ts_utc LIKE ? THEN 1 ELSE 0 END), 0) AS today_ok,
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 AND (mode LIKE '%02f_masked%' OR response_detail LIKE '%"front_head_masked": true%') THEN 1 ELSE 0 END), 0) AS masked_cnt,
                    COALESCE(SUM(CASE WHEN status != 'ok' OR http_status >= 400 THEN 1 ELSE 0 END), 0) AS fail_cnt
                FROM request_logs
                WHERE endpoint = '/web-api/generate-image' OR route IN ('visual_asset_gen', 'openlux_image')
                """,
                (f"{today_prefix}%",),
            ).fetchone()

            delta_cost = float(agg["sum_cost"] or 0.0)
            spent_cycle_usd = round(base_offset + delta_cost, 6)
            remaining_usd = round(max(0.0, budget_usd - spent_cycle_usd), 6)
            today_spent_usd = round(float(today_row["td_cost"] or 0.0), 6)

            # Use cycle breakdown if non-empty, else cumulative post-cutover breakdown so telemetry stays informative right after calibrate
            use_row = agg if int(agg["chat_turns"] or 0) > 0 else all_cache
            u_in = int(use_row["u_in"] or 0)
            cw = int(use_row["cw"] or 0)
            cr = int(use_row["cr"] or 0)
            out_t = int(use_row["out_tok"] or 0)
            tot_in_all = u_in + cw + cr
            cache_hit_pct = round((cr * 100.0 / tot_in_all), 2) if tot_in_all > 0 else 0.0
            saved_usd_total = max(float(agg["sum_saved"] or 0.0), float(all_cache["sum_saved"] or 0.0))

            cw_cost_usd = float(use_row["cw_cost_x1m"] or 0.0) / 1_000_000.0
            flagship_surcharge_usd = float(use_row["cw_surcharge_x1m"] or 0.0) / 1_000_000.0
            flagship_gross_saved_usd = float(use_row["sum_saved"] or 0.0)

            aux_u_in = int(aux_cache["u_in"] or 0) if aux_cache else 0
            aux_cr = int(aux_cache["cr"] or 0) if aux_cache else 0
            aux_gross_saved_usd = float(aux_cache["sum_saved"] or 0.0) if aux_cache else 0.0
            aux_tot_in = aux_u_in + aux_cr
            aux_hit_pct = round((aux_cr * 100.0 / aux_tot_in), 2) if aux_tot_in > 0 else 0.0

            combined_tot_in = tot_in_all + aux_tot_in
            combined_hit_pct = round(((cr + aux_cr) * 100.0 / combined_tot_in), 2) if combined_tot_in > 0 else 0.0
            cache_gross_saved_usd = round(flagship_gross_saved_usd + aux_gross_saved_usd, 4)
            cache_write_surcharge_usd = round(flagship_surcharge_usd, 4)
            cache_net_saved_usd = round(cache_gross_saved_usd - cache_write_surcharge_usd, 4)
            cache_strategy_mode = (
                "1h_shared_prefix"
                if os.environ.get("ZFILM_PROMPT_CACHE_TTL", "5m").strip().lower() == "1h"
                else "5m_shared_prefix"
            )

            turns_cnt = int(all_cache["turns"] or 0)
            avg_turn_cost = (float(all_cache["sum_cost"] or 0.0) / turns_cnt) if turns_cnt > 0 else 0.032
            est_turns = int(remaining_usd / max(0.002, avg_turn_cost))

            img_ok = int(img_row["ok_cnt"] or 0)
            img_fail = int(img_row["fail_cnt"] or 0)
            img_tot = img_ok + img_fail
            img_rate = round((img_ok * 100.0 / img_tot), 1) if img_tot > 0 else 100.0

            raw_exp = str(st.get("expires_at") or "").strip()
            expires_at = "never" if key_never_expires else raw_exp[:10]
            days_left: int | None = days_to_renew if key_never_expires else None
            expired = False
            if not key_never_expires and expires_at:
                try:
                    exp_d = datetime.strptime(expires_at, "%Y-%m-%d").date()
                    days_left = int((exp_d - today_u8_date).days)
                    expired = days_left < 0
                except Exception:
                    days_left = None
                    expired = False

            return {
                "budget_usd": round(budget_usd, 4),
                "remaining_usd": remaining_usd,
                "spent_cycle_usd": spent_cycle_usd,
                "today_spent_usd": today_spent_usd,
                "key_never_expires": key_never_expires,
                "auto_renew_day": auto_renew_day,
                "next_renew_at": next_renew_at,
                "days_to_renew": days_to_renew,
                "cycle_tag": str(st.get("cycle_tag") or ""),
                "expires_at": expires_at,
                "days_left": days_left,
                "expired": expired,
                "saved_by_cache_usd": round(saved_usd_total, 6),
                "cache_hit_rate_pct": cache_hit_pct,
                "cache_gross_saved_usd": cache_gross_saved_usd,
                "cache_write_surcharge_usd": cache_write_surcharge_usd,
                "cache_net_saved_usd": cache_net_saved_usd,
                "flagship_cache_hit_rate": cache_hit_pct,
                "aux_cache_hit_rate": aux_hit_pct,
                "cache_hit_rate": combined_hit_pct,
                "cache_strategy_mode": cache_strategy_mode,
                "avg_cost_per_turn_usd": round(avg_turn_cost, 6),
                "est_remaining_turns": est_turns,
                "token_breakdown": {
                    "uncached_in": u_in,
                    "cache_write": cw,
                    "cache_read": cr,
                    "output": out_t,
                    "uncached_in_cost_usd": round(u_in * 4.0 / 1_000_000.0, 6),
                    "cache_write_cost_usd": round(cw_cost_usd, 6),
                    "cache_read_cost_usd": round(cr * 0.20 / 1_000_000.0, 6),
                    "output_cost_usd": round(out_t * 20.0 / 1_000_000.0, 6),
                },
                "image_stats": {
                    "total_ok": img_ok,
                    "today_ok": int(img_row["today_ok"] or 0),
                    "masked_ok": int(img_row["masked_cnt"] or 0),
                    "failed": img_fail,
                    "success_rate_pct": img_rate,
                    "upstream_balance": upstream_image_balance,
                },
                "hard_stop_enabled": hard_stop_en,
                "hard_stop_floor_usd": round(hard_stop_floor, 2),
                "last_calibrated_at": str(st.get("last_calibrated_at") or ""),
            }

    def get_v9_ops_summary(self, *, workspace_sync_cached_projects: int = 0) -> dict[str, Any]:
        """Return v9.5 operational summary (wiki compiles, workspace cache, today's OTP health)."""
        try:
            day_limit = max(1, int(os.environ.get("ZFILM_EMAIL_DAILY_LIMIT", "100").strip() or "100"))
        except Exception:
            day_limit = 100
        out: dict[str, Any] = {
            "wiki_compile_count": 0,
            "wiki_compile_cost_usd": 0.0,
            "workspace_sync_cached_projects": max(0, int(workspace_sync_cached_projects or 0)),
            "email_sent_today": 0,
            "email_daily_limit": day_limit,
            "qq_sent_today": 0,
            "qq_verified_today": 0,
            "other_sent_today": 0,
            "other_verified_today": 0,
        }
        try:
            day_start_s = self._utc8_day_start_utc_str() + " UTC"
            with self._lock, self._connect() as conn:
                wk_row = conn.execute(
                    """
                    SELECT
                        COUNT(*) AS cnt,
                        COALESCE(SUM(cost_usd), 0.0) AS sum_cost
                    FROM request_logs
                    WHERE (route = 'wiki_compile' OR endpoint = '/web-api/wiki/compile')
                      AND http_status < 400
                    """
                ).fetchone()
                if wk_row is not None:
                    out["wiki_compile_count"] = int(wk_row["cnt"] or 0)
                    out["wiki_compile_cost_usd"] = round(float(wk_row["sum_cost"] or 0.0), 4)

                em_row = conn.execute(
                    """
                    SELECT
                        COUNT(*) AS total_sent,
                        COALESCE(SUM(CASE WHEN LOWER(email) LIKE '%@qq.com' OR LOWER(email) LIKE '%@foxmail.com' THEN 1 ELSE 0 END), 0) AS qq_sent,
                        COALESCE(SUM(CASE WHEN (LOWER(email) LIKE '%@qq.com' OR LOWER(email) LIKE '%@foxmail.com') AND TRIM(COALESCE(used_at, '')) != '' THEN 1 ELSE 0 END), 0) AS qq_ver,
                        COALESCE(SUM(CASE WHEN NOT (LOWER(email) LIKE '%@qq.com' OR LOWER(email) LIKE '%@foxmail.com') THEN 1 ELSE 0 END), 0) AS oth_sent,
                        COALESCE(SUM(CASE WHEN NOT (LOWER(email) LIKE '%@qq.com' OR LOWER(email) LIKE '%@foxmail.com') AND TRIM(COALESCE(used_at, '')) != '' THEN 1 ELSE 0 END), 0) AS oth_ver
                    FROM email_verify_codes
                    WHERE delivery_status = 'sent'
                      AND created_at >= ?
                    """,
                    (day_start_s,),
                ).fetchone()
                if em_row is not None:
                    out["email_sent_today"] = int(em_row["total_sent"] or 0)
                    out["qq_sent_today"] = int(em_row["qq_sent"] or 0)
                    out["qq_verified_today"] = int(em_row["qq_ver"] or 0)
                    out["other_sent_today"] = int(em_row["oth_sent"] or 0)
                    out["other_verified_today"] = int(em_row["oth_ver"] or 0)
        except Exception:
            pass
        return out

    def check_billing_hard_stop(self) -> tuple[bool, float, float]:
        """Return `(is_blocked, remaining_usd, floor_usd)` driven purely by real upstream Anthropic probe/latch."""
        snap = self.evaluate_site_maintenance()
        for p in snap["admin"].get("all_pools") or []:
            if p.get("pool_key") == "anthropic_llm":
                if p.get("fused"):
                    rem_v = float(p["remaining_usd"]) if p.get("remaining_usd") is not None else 0.0
                    return True, rem_v, float(p.get("floor_usd") or 0.20)
                return False, float(p["remaining_usd"]) if p.get("remaining_usd") is not None else 100.0, float(p.get("floor_usd") or 0.20)
        return False, 100.0, 0.20

    def apply_billing_action(
        self,
        body: dict[str, Any],
        *,
        upstream_image_balance: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        action = str(body.get("action") or "").strip().lower()
        with self._lock, self._connect() as conn:
            st = self._get_billing_state_unlocked(conn)
            mx_row = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
            cur_max_id = int(mx_row["mx"] if mx_row else 0)

            if action == "calibrate":
                rem_val = body.get("remaining_usd", body.get("balance_usd", body.get("amount_usd", body.get("amount", body.get("value")))))
                if rem_val is None:
                    raise ValueError("Missing remaining_usd for calibrate")
                rem_f = max(0.0, float(rem_val))
                if body.get("budget_usd") is not None:
                    bud_f = max(rem_f, float(body["budget_usd"]))
                else:
                    bud_f = max(rem_f, float(st.get("budget_usd", 100.0)))
                st["budget_usd"] = round(bud_f, 4)
                st["baseline_log_id"] = cur_max_id
                st["base_spent_offset_usd"] = round(max(0.0, bud_f - rem_f), 6)
                if "key_never_expires" in body:
                    st["key_never_expires"] = bool(body.get("key_never_expires"))
                if body.get("auto_renew_day") is not None:
                    st["auto_renew_day"] = max(0, min(28, int(body["auto_renew_day"])))
                ard_now = int(st.get("auto_renew_day", 8) or 0)
                if ard_now > 0:
                    today_u8 = (datetime.now(timezone.utc) + timedelta(hours=8)).date()
                    st["cycle_tag"] = self._compute_monthly_cycle_window(today_u8, ard_now)[0]
                if "expires_at" in body:
                    st["expires_at"] = str(body.get("expires_at") or "").strip()[:10]
                st["last_calibrated_at"] = _utc_now()
            elif action == "set_budget":
                bud_val = body.get("budget_usd", body.get("amount_usd", body.get("amount", body.get("value"))))
                if bud_val is None:
                    raise ValueError("Missing budget_usd for set_budget")
                st["budget_usd"] = round(max(0.01, float(bud_val)), 4)
                if "expires_at" in body:
                    st["expires_at"] = str(body.get("expires_at") or "").strip()[:10]
            elif action == "reset_cycle":
                if body.get("budget_usd") is not None:
                    st["budget_usd"] = round(max(0.01, float(body["budget_usd"])), 4)
                st["baseline_log_id"] = cur_max_id
                st["base_spent_offset_usd"] = 0.0
                st["last_calibrated_at"] = _utc_now()
            elif action == "toggle_hard_stop":
                if "enabled" in body or "hard_stop_enabled" in body:
                    en_raw = body.get("enabled") if "enabled" in body else body.get("hard_stop_enabled")
                    st["hard_stop_enabled"] = bool(en_raw)
                else:
                    st["hard_stop_enabled"] = not bool(st.get("hard_stop_enabled", True))
                if body.get("floor_usd") is not None or body.get("hard_stop_floor_usd") is not None:
                    fl_raw = body.get("floor_usd") if body.get("floor_usd") is not None else body.get("hard_stop_floor_usd")
                    st["hard_stop_floor_usd"] = round(max(0.0, float(fl_raw)), 2)
            else:
                raise ValueError(f"Unsupported billing action: {action}")

            self._save_billing_state_unlocked(conn, st)
            self._clear_upstream_quota_latch_unlocked(conn, "anthropic_llm")
            conn.commit()
        return self.get_billing_overview(upstream_image_balance=upstream_image_balance)

    # ------------------------------------------------------------------
    # Image Engine Quota / Billing State & Hard-Stop (`image_billing_state_v1`)
    # ------------------------------------------------------------------
    @staticmethod
    def _utc8_today() -> str:
        return (datetime.now(timezone.utc) + timedelta(hours=8)).strftime("%Y-%m-%d")

    @staticmethod
    def _utc8_day_start_utc_str() -> str:
        now_u8 = datetime.now(timezone.utc) + timedelta(hours=8)
        start_utc = now_u8.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(hours=8)
        return start_utc.strftime("%Y-%m-%d %H:%M:%S")

    def _get_image_billing_state_unlocked(self, conn: sqlite3.Connection) -> dict[str, Any]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'image_billing_state_v1'").fetchone()
        default_st: dict[str, Any] = {
            "budget_usd": None,
            "calibrated_remaining_usd": None,
            "baseline_upstream_used_usd": None,
            "cycle_start_upstream_used_usd": None,
            "today_date": self._utc8_today(),
            "today_start_upstream_used_usd": None,
            "hard_stop_enabled": True,
            "hard_stop_floor_usd": 1.0,
            "calibrated_at": "",
            "note": "",
        }
        if not row:
            return default_st
        try:
            loaded = json.loads(row["value"])
            if isinstance(loaded, dict):
                return {**default_st, **loaded}
        except Exception:
            pass
        return default_st

    def _save_image_billing_state_unlocked(self, conn: sqlite3.Connection, st: dict[str, Any]) -> None:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('image_billing_state_v1', ?)",
            (json.dumps(st, ensure_ascii=False),),
        )

    def get_image_billing_overview(self, upstream_probe: dict[str, Any] | None = None) -> dict[str, Any]:
        today_str = self._utc8_today()
        today_start_utc = self._utc8_day_start_utc_str()

        probe_ok = isinstance(upstream_probe, dict) and bool(upstream_probe.get("available"))
        live_used: float | None = None
        if probe_ok and upstream_probe.get("used_usd") is not None:
            try:
                live_used = round(max(0.0, float(upstream_probe["used_usd"])), 4)
            except Exception:
                live_used = None

        unlimited_quota = True
        granted_usd: float | None = None
        probe_rem: float | None = None
        if probe_ok:
            raw_unlim = upstream_probe.get("unlimited_quota")
            raw_tot = upstream_probe.get("granted_usd") if upstream_probe.get("granted_usd") is not None else upstream_probe.get("total_usd")
            if raw_unlim is not None:
                unlimited_quota = bool(raw_unlim)
            elif raw_tot is not None:
                try:
                    unlimited_quota = float(raw_tot) >= 1e7
                except Exception:
                    unlimited_quota = True
            if not unlimited_quota:
                if raw_tot is not None:
                    try:
                        granted_usd = round(float(raw_tot), 4)
                    except Exception:
                        granted_usd = None
                if upstream_probe.get("remaining_usd") is not None:
                    try:
                        probe_rem = round(float(upstream_probe["remaining_usd"]), 4)
                    except Exception:
                        probe_rem = None

        model_limits_enabled = upstream_probe.get("model_limits_enabled") if probe_ok else None
        model_limits_count = upstream_probe.get("model_limits_count") if probe_ok else None
        expires_at = upstream_probe.get("expires_at") if probe_ok else None

        with self._lock, self._connect() as conn:
            st = self._get_image_billing_state_unlocked(conn)
            dirty = False
            if live_used is not None:
                if st.get("last_known_upstream_used_usd") != live_used:
                    st["last_known_upstream_used_usd"] = live_used
                    dirty = True
                if st.get("cycle_start_upstream_used_usd") is None:
                    st["cycle_start_upstream_used_usd"] = live_used
                    dirty = True
                if st.get("today_date") != today_str or st.get("today_start_upstream_used_usd") is None:
                    st["today_date"] = today_str
                    st["today_start_upstream_used_usd"] = live_used
                    dirty = True
            elif st.get("last_known_upstream_used_usd") is not None:
                try:
                    live_used = round(max(0.0, float(st["last_known_upstream_used_usd"])), 4)
                except Exception:
                    live_used = None
            if dirty:
                self._save_image_billing_state_unlocked(conn, st)
                conn.commit()

            img_row = conn.execute(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 THEN 1 ELSE 0 END), 0) AS ok_cnt,
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 AND ts_utc >= ? THEN 1 ELSE 0 END), 0) AS today_ok,
                    COALESCE(SUM(CASE WHEN status = 'ok' AND http_status < 400 AND (mode LIKE '%02f_masked%' OR response_detail LIKE '%"front_head_masked": true%') THEN 1 ELSE 0 END), 0) AS masked_cnt,
                    COALESCE(SUM(CASE WHEN status != 'ok' OR http_status >= 400 THEN 1 ELSE 0 END), 0) AS fail_cnt
                FROM request_logs
                WHERE endpoint = '/web-api/generate-image' OR route IN ('visual_asset_gen', 'openlux_image')
                """,
                (today_start_utc,),
            ).fetchone()

        img_ok = int(img_row["ok_cnt"] or 0)
        today_ok = int(img_row["today_ok"] or 0)
        img_masked = int(img_row["masked_cnt"] or 0)
        img_fail = int(img_row["fail_cnt"] or 0)
        img_tot = img_ok + img_fail
        img_rate = round((img_ok * 100.0 / img_tot), 1) if img_tot > 0 else 100.0

        today_start = st.get("today_start_upstream_used_usd")
        cycle_start = st.get("cycle_start_upstream_used_usd")
        today_spent_usd = (
            round(max(0.0, live_used - float(today_start)), 4)
            if (live_used is not None and today_start is not None)
            else 0.0
        )
        cycle_spent_usd = (
            round(max(0.0, live_used - float(cycle_start)), 4)
            if (live_used is not None and cycle_start is not None)
            else 0.0
        )

        budget_usd: float | None = None
        remaining_usd: float | None = None
        used_pct: float | None = None
        calibrated = False

        if probe_ok and (not unlimited_quota) and (probe_rem is not None):
            mode = "key_quota"
            remaining_usd = round(max(0.0, probe_rem), 4)
            if granted_usd is not None and granted_usd > 0:
                budget_usd = granted_usd
            elif st.get("budget_usd") is not None:
                budget_usd = round(max(0.01, float(st["budget_usd"])), 4)
            calibrated = True
            if budget_usd and budget_usd > 0:
                used_pct = round(min(100.0, max(0.0, ((budget_usd - remaining_usd) / budget_usd) * 100.0)), 1)
        else:
            mode = "upstream_delta"
            if st.get("budget_usd") is not None:
                try:
                    budget_usd = round(max(0.01, float(st["budget_usd"])), 4)
                except Exception:
                    budget_usd = None
            cal_rem = st.get("calibrated_remaining_usd")
            base_used = st.get("baseline_upstream_used_usd")
            if cal_rem is not None:
                calibrated = True
                cal_rem_f = max(0.0, float(cal_rem))
                delta_since_cal = (
                    max(0.0, live_used - float(base_used))
                    if (live_used is not None and base_used is not None)
                    else 0.0
                )
                remaining_usd = round(max(0.0, cal_rem_f - delta_since_cal), 4)
                if budget_usd and budget_usd > 0:
                    used_pct = round(min(100.0, max(0.0, ((budget_usd - remaining_usd) / budget_usd) * 100.0)), 1)
                elif cal_rem_f > 0:
                    used_pct = round(min(100.0, max(0.0, (delta_since_cal / cal_rem_f) * 100.0)), 1)
                else:
                    used_pct = 100.0
            else:
                calibrated = False
                remaining_usd = None
                if budget_usd and budget_usd > 0:
                    used_pct = round(min(100.0, max(0.0, (cycle_spent_usd / budget_usd) * 100.0)), 1)

        hard_stop_enabled = bool(st.get("hard_stop_enabled", True))
        hard_stop_floor_usd = round(max(0.0, float(st.get("hard_stop_floor_usd", 1.0))), 2)
        hard_stop_triggered = bool(
            hard_stop_enabled and (remaining_usd is not None) and (remaining_usd <= hard_stop_floor_usd)
        )

        unit_price = (today_spent_usd / today_ok) if (today_ok > 0 and today_spent_usd > 0.001) else 0.04
        est_remaining_images = int(remaining_usd / max(0.005, unit_price)) if remaining_usd is not None else None

        return {
            "available": probe_ok,
            "mode": mode,
            "unlimited_quota": unlimited_quota,
            "calibrated": calibrated,
            "upstream_used_usd": live_used,
            "granted_usd": granted_usd,
            "budget_usd": budget_usd,
            "remaining_usd": remaining_usd,
            "today_date": str(st.get("today_date") or today_str),
            "today_spent_usd": today_spent_usd,
            "cycle_spent_usd": cycle_spent_usd,
            "used_pct": used_pct,
            "est_unit_cost_usd": round(unit_price, 4),
            "est_remaining_images": est_remaining_images,
            "hard_stop_enabled": hard_stop_enabled,
            "hard_stop_floor_usd": hard_stop_floor_usd,
            "hard_stop_triggered": hard_stop_triggered,
            "calibrated_at": str(st.get("calibrated_at") or ""),
            "note": str(st.get("note") or ""),
            "model_limits_enabled": model_limits_enabled,
            "model_limits_count": model_limits_count,
            "expires_at": expires_at,
            "total_ok": img_ok,
            "today_ok": today_ok,
            "masked_ok": img_masked,
            "failed": img_fail,
            "success_rate_pct": img_rate,
        }

    def apply_image_billing_action(
        self,
        action: str,
        payload: dict[str, Any] | None = None,
        live_upstream_used_usd: float | None = None,
        upstream_probe: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        act = str(action or "").strip().lower()
        body = payload if isinstance(payload, dict) else {}
        live_u = round(max(0.0, float(live_upstream_used_usd)), 4) if live_upstream_used_usd is not None else None
        today_str = self._utc8_today()

        with self._lock, self._connect() as conn:
            st = self._get_image_billing_state_unlocked(conn)
            if act == "calibrate_balance":
                rem_raw = body.get(
                    "remaining_usd",
                    body.get("calibrated_remaining_usd", body.get("balance_usd", body.get("amount_usd", body.get("value")))),
                )
                if rem_raw is None:
                    raise ValueError("Missing remaining_usd for calibrate_balance")
                rem_f = round(max(0.0, float(rem_raw)), 4)
                st["calibrated_remaining_usd"] = rem_f
                if live_u is not None:
                    st["baseline_upstream_used_usd"] = live_u
                    if st.get("cycle_start_upstream_used_usd") is None:
                        st["cycle_start_upstream_used_usd"] = live_u
                    if st.get("today_start_upstream_used_usd") is None or st.get("today_date") != today_str:
                        st["today_date"] = today_str
                        st["today_start_upstream_used_usd"] = live_u
                bud_raw = body.get("budget_usd")
                if bud_raw is not None and str(bud_raw).strip() != "":
                    st["budget_usd"] = round(max(0.01, float(bud_raw)), 4)
                elif st.get("budget_usd") is None or float(st["budget_usd"]) < rem_f:
                    st["budget_usd"] = round(max(0.01, rem_f), 4) if rem_f > 0 else st.get("budget_usd")
                if body.get("note") is not None:
                    st["note"] = str(body.get("note") or "")[:200]
                st["calibrated_at"] = _utc_now()
            elif act == "set_budget":
                bud_raw = body.get("budget_usd", body.get("amount_usd", body.get("value")))
                if bud_raw is None:
                    raise ValueError("Missing budget_usd for set_budget")
                st["budget_usd"] = round(max(0.01, float(bud_raw)), 4)
            elif act == "reset_cycle":
                if body.get("budget_usd") is not None and str(body.get("budget_usd")).strip() != "":
                    st["budget_usd"] = round(max(0.01, float(body["budget_usd"])), 4)
                if live_u is not None:
                    st["cycle_start_upstream_used_usd"] = live_u
                    st["today_date"] = today_str
                    st["today_start_upstream_used_usd"] = live_u
                if body.get("reset_calibration"):
                    st["calibrated_remaining_usd"] = None
                    st["baseline_upstream_used_usd"] = None
                    st["calibrated_at"] = ""
            elif act == "toggle_hard_stop":
                if "enabled" in body or "hard_stop_enabled" in body:
                    en_raw = body.get("enabled") if "enabled" in body else body.get("hard_stop_enabled")
                    st["hard_stop_enabled"] = bool(en_raw)
                else:
                    st["hard_stop_enabled"] = not bool(st.get("hard_stop_enabled", True))
                fl_raw = body.get("floor_usd") if body.get("floor_usd") is not None else body.get("hard_stop_floor_usd")
                if fl_raw is not None and str(fl_raw).strip() != "":
                    st["hard_stop_floor_usd"] = round(max(0.0, float(fl_raw)), 2)
            else:
                raise ValueError(f"Unsupported image billing action: {act}")

            self._save_image_billing_state_unlocked(conn, st)
            self._clear_upstream_quota_latch_unlocked(conn, "image_engine")
            conn.commit()
        return self.get_image_billing_overview(upstream_probe=upstream_probe)

    def check_image_billing_hard_stop(
        self,
        upstream_probe: dict[str, Any] | None = None,
    ) -> tuple[bool, float | None, float]:
        """OpenLux is a self-use unlimited standby backup image channel (default unused, zero balance cap or fuse)."""
        return False, None, 0.0

    # ------------------------------------------------------------------
    # 3-Tier Smart Routing & Auto-Renewing OpenAI Auxiliary Credit Pool (`aux_billing_state_v1`)
    # ------------------------------------------------------------------
    @staticmethod
    def _compute_monthly_cycle_window(today_u8: Any, renew_day: int) -> tuple[str, str, int]:
        """Return `(cycle_tag, next_renew_at, days_to_renew)` for monthly renewal day (1..28)."""
        d = max(1, min(28, int(renew_day)))
        y, m = today_u8.year, today_u8.month
        if today_u8.day >= d:
            cycle_start = datetime(y, m, d).date()
            ny, nm = (y + 1, 1) if m == 12 else (y, m + 1)
            next_renew = datetime(ny, nm, d).date()
        else:
            py, pm = (y - 1, 12) if m == 1 else (y, m - 1)
            cycle_start = datetime(py, pm, d).date()
            next_renew = datetime(y, m, d).date()
        return cycle_start.strftime("%Y-%m-%d"), next_renew.strftime("%Y-%m-%d"), int((next_renew - today_u8).days)

    def _get_aux_billing_state_unlocked(self, conn: sqlite3.Connection) -> dict[str, Any]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'aux_billing_state_v1'").fetchone()
        mx_row = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
        cur_max_id = int(mx_row["mx"] if mx_row else 0)
        default_st: dict[str, Any] = {
            "enabled": True,
            "allow_l2_writer": False,
            "budget_usd": 100.0,
            "calibrated_remaining_usd": 100.0,
            "baseline_log_id": cur_max_id,
            "key_never_expires": True,
            "auto_renew_day": 13,
            "cycle_tag": "",
            "expires_at": "never",
            "hard_stop_enabled": True,
            "hard_stop_floor_usd": 0.30,
            "calibrated_at": _utc_now(),
        }
        if not row:
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('aux_billing_state_v1', ?)",
                (json.dumps(default_st, ensure_ascii=False),),
            )
            conn.commit()
            return default_st
        try:
            loaded = json.loads(row["value"])
            if isinstance(loaded, dict):
                return {**default_st, **loaded}
        except Exception:
            pass
        return default_st

    def _save_aux_billing_state_unlocked(self, conn: sqlite3.Connection, st: dict[str, Any]) -> None:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('aux_billing_state_v1', ?)",
            (json.dumps(st, ensure_ascii=False),),
        )

    def _get_openai_daily_free_usage_unlocked(
        self,
        conn: sqlite3.Connection,
        *,
        exclude_row_id: int = 0,
    ) -> dict[str, Any]:
        """Compute current UTC calendar-day usage & remaining headroom for the 1M (gpt-5.4) + 10M (gpt-5.4-mini) pools."""
        now_utc = datetime.now(timezone.utc)
        utc_today_str = now_utc.strftime("%Y-%m-%d")
        utc_day_start = f"{utc_today_str} 00:00:00 UTC"
        next_utc_day = (now_utc.date() + timedelta(days=1)).strftime("%Y-%m-%d")
        ex_sql = "AND id != ?" if exclude_row_id > 0 else ""
        ep_sql = "endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile')"

        params_h: tuple[Any, ...] = (utc_day_start, exclude_row_id) if exclude_row_id > 0 else (utc_day_start,)
        row_h = conn.execute(
            f"""
            SELECT
                COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS used_tok,
                COALESCE(SUM(saved_usd), 0.0) AS saved_u
            FROM request_logs
            WHERE ts_utc >= ?
              AND http_status < 400
              AND {ep_sql}
              AND {_DAILY_FREE_HIGH_SQL}
              {ex_sql}
            """,
            params_h,
        ).fetchone()
        row_m = conn.execute(
            f"""
            SELECT
                COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS used_tok,
                COALESCE(SUM(saved_usd), 0.0) AS saved_u
            FROM request_logs
            WHERE ts_utc >= ?
              AND http_status < 400
              AND {ep_sql}
              AND {_DAILY_FREE_MINI_SQL}
              {ex_sql}
            """,
            params_h,
        ).fetchone()

        high_used = max(0, int(row_h["used_tok"] if row_h else 0))
        high_saved_usd = max(0.0, float(row_h["saved_u"] if row_h else 0.0))
        mini_used = max(0, int(row_m["used_tok"] if row_m else 0))
        mini_saved_usd = max(0.0, float(row_m["saved_u"] if row_m else 0.0))

        return {
            "enabled": True,
            "utc_date": utc_today_str,
            "reset_next_utc": f"{next_utc_day}T00:00:00Z",
            "high_pool": {
                "model": "gpt-5.4",
                "used_tokens": high_used,
                "limit_tokens": OPENAI_DAILY_FREE_HIGH_LIMIT,
                "soft_cap_tokens": OPENAI_DAILY_FREE_HIGH_SOFT_CAP,
                "remaining_tokens": max(0, OPENAI_DAILY_FREE_HIGH_LIMIT - high_used),
                "saved_usd_today": round(high_saved_usd, 4),
                "active_free": high_used < OPENAI_DAILY_FREE_HIGH_SOFT_CAP,
            },
            "mini_pool": {
                "model": "gpt-5.4-mini",
                "used_tokens": mini_used,
                "limit_tokens": OPENAI_DAILY_FREE_MINI_LIMIT,
                "soft_cap_tokens": OPENAI_DAILY_FREE_MINI_SOFT_CAP,
                "remaining_tokens": max(0, OPENAI_DAILY_FREE_MINI_LIMIT - mini_used),
                "saved_usd_today": round(mini_saved_usd, 4),
                "active_free": mini_used < OPENAI_DAILY_FREE_MINI_SOFT_CAP,
            },
        }

    def get_openai_daily_free_usage(self) -> dict[str, Any]:
        """Thread-safe snapshot of today's UTC free-tier usage for gpt-5.4 (1M) & gpt-5.4-mini (10M)."""
        with self._lock, self._connect() as conn:
            return self._get_openai_daily_free_usage_unlocked(conn)

    def _compute_cost_with_daily_free_unlocked(
        self,
        conn: sqlite3.Connection,
        *,
        clean_ep: str,
        http_status: int,
        p_tok: int,
        c_tok: int,
        u_in_tok: int,
        cw_tok: int,
        cr_tok: int,
        cache_ttl: str,
        model_tier: str,
        model_name: str,
        exclude_row_id: int = 0,
    ) -> tuple[float, float]:
        """Compute `(cost_usd, saved_usd)` applying UTC daily free-tier $0 offset for gpt-5.4 / gpt-5.4-mini."""
        if clean_ep not in _DAILY_FREE_BILLABLE_ENDPOINTS or http_status >= 400 or (p_tok <= 0 and c_tok <= 0):
            return 0.0, 0.0
        base_cost, base_saved = compute_turn_cost_and_savings(
            u_in_tok,
            cw_tok,
            cr_tok,
            c_tok,
            cache_ttl=cache_ttl,
            model_tier=model_tier,
            model_name=model_name,
        )
        pool_kind = classify_openai_daily_free_pool(model_name)
        if not pool_kind:
            return base_cost, base_saved

        dft = self._get_openai_daily_free_usage_unlocked(conn, exclude_row_id=exclude_row_id)
        pool_obj = dft["high_pool"] if pool_kind == "high" else dft["mini_pool"]
        used_before = int(pool_obj["used_tokens"])
        daily_limit = int(pool_obj["limit_tokens"])
        turn_total = max(0, int(p_tok) + int(c_tok))
        free_rem = max(0, daily_limit - used_before)

        if turn_total <= 0 or free_rem <= 0:
            return base_cost, base_saved
        if turn_total <= free_rem:
            # 100% covered by UTC daily free tier -> $0.00 cost, standard USD credited to saved_usd!
            return 0.0, round(base_saved + base_cost, 8)
        # Straddling daily free limit -> charge only the overage fraction beyond daily_limit
        paid_ratio = float(turn_total - free_rem) / float(turn_total)
        free_ratio = 1.0 - paid_ratio
        adj_cost = round(base_cost * paid_ratio, 8)
        adj_saved = round(base_saved + base_cost * free_ratio, 8)
        return adj_cost, adj_saved

    def get_aux_billing_overview(self) -> dict[str, Any]:
        today_start_utc = self._utc8_day_start_utc_str()
        today_u8_date = (datetime.now(timezone.utc) + timedelta(hours=8)).date()
        with self._lock, self._connect() as conn:
            st = self._get_aux_billing_state_unlocked(conn)
            enabled = bool(st.get("enabled", True))
            allow_l2 = bool(st.get("allow_l2_writer", False))
            budget_usd = max(0.01, float(st.get("budget_usd", 100.0)))
            key_never_expires = bool(st.get("key_never_expires", True))
            auto_renew_day = int(st.get("auto_renew_day", 13) or 0)
            hard_stop_enabled = bool(st.get("hard_stop_enabled", True))
            floor_usd = max(0.0, float(st.get("hard_stop_floor_usd", 0.30)))

            next_renew_at = ""
            days_to_renew: int | None = None
            if auto_renew_day > 0:
                cur_cycle_tag, next_renew_at, days_to_renew = self._compute_monthly_cycle_window(
                    today_u8_date, auto_renew_day
                )
                prev_cycle_tag = str(st.get("cycle_tag") or "").strip()
                if not prev_cycle_tag:
                    st["cycle_tag"] = cur_cycle_tag
                    self._save_aux_billing_state_unlocked(conn, st)
                    conn.commit()
                elif prev_cycle_tag < cur_cycle_tag:
                    # Crossed monthly auto-renewal day -> roll over cycle anchor cleanly
                    mx_row = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
                    cur_max_id = int(mx_row["mx"] if mx_row else 0)
                    st["baseline_log_id"] = cur_max_id
                    st["calibrated_remaining_usd"] = round(budget_usd, 4)
                    st["cycle_tag"] = cur_cycle_tag
                    st["calibrated_at"] = _utc_now()
                    self._save_aux_billing_state_unlocked(conn, st)
                    self._clear_upstream_quota_latch_unlocked(conn, "openai_llm")
                    conn.commit()

            cal_rem = max(0.0, float(st.get("calibrated_remaining_usd", budget_usd)))
            base_id = int(st.get("baseline_log_id", 0))
            raw_exp = str(st.get("expires_at") or "").strip()
            expires_at = "never" if key_never_expires else (raw_exp[:10] if raw_exp else "")

            delta_row = conn.execute(
                f"""
                SELECT COALESCE(SUM(cost_usd), 0.0) AS d_cost
                FROM request_logs
                WHERE id > ?
                  AND {_OPENAI_POOL_SQL}
                  AND cost_usd > 0
                """,
                (base_id,),
            ).fetchone()
            today_row = conn.execute(
                f"""
                SELECT COALESCE(SUM(cost_usd), 0.0) AS td_cost
                FROM request_logs
                WHERE ts_utc >= ?
                  AND {_OPENAI_POOL_SQL}
                  AND cost_usd > 0
                """,
                (today_start_utc,),
            ).fetchone()
            cnt_row = conn.execute(
                """
                SELECT
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND COALESCE(model_tier, 'flagship') IN ('flagship', 'l3_opus') AND LOWER(COALESCE(model_name, '')) NOT LIKE 'gpt-%' THEN 1 ELSE 0 END), 0) AS c_flagship,
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND (model_tier = 'l3_astra' OR LOWER(COALESCE(model_name, '')) LIKE 'gpt-6.3-astra%') THEN 1 ELSE 0 END), 0) AS c_l3_astra,
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND model_tier = 'l2' THEN 1 ELSE 0 END), 0) AS c_l2,
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND model_tier = 'l1' THEN 1 ELSE 0 END), 0) AS c_l1,
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND model_tier IN ('l2_anth', 'l2_fallback') THEN 1 ELSE 0 END), 0) AS c_l2_anth,
                    COALESCE(SUM(CASE WHEN endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile') AND model_tier IN ('l1_anth', 'l1_fallback') THEN 1 ELSE 0 END), 0) AS c_l1_anth,
                    COALESCE(SUM(CASE WHEN endpoint = '/mcp' THEN 1 ELSE 0 END), 0) AS c_mcp
                FROM request_logs
                WHERE ts_utc >= ?
                """,
                (STANDALONE_CUTOVER_UTC,),
            ).fetchone()
            daily_free_tier = self._get_openai_daily_free_usage_unlocked(conn)

        delta_spent = float(delta_row["d_cost"] or 0.0)
        today_spent = float(today_row["td_cost"] or 0.0)
        remaining_usd = round(max(0.0, cal_rem - delta_spent), 4)
        spent_usd = round(max(0.0, budget_usd - remaining_usd), 4)
        used_pct = round(min(100.0, max(0.0, (spent_usd / budget_usd) * 100.0)), 1)

        if key_never_expires:
            days_left: int | None = days_to_renew
            expired = False
            low_balance_warning = bool(remaining_usd <= floor_usd)
            hard_stop_triggered = bool(hard_stop_enabled and low_balance_warning)
        else:
            try:
                exp_d = datetime.strptime(expires_at, "%Y-%m-%d").date()
                days_left = (exp_d - today_u8_date).days
            except Exception:
                days_left = 0
            expired = bool(days_left is not None and days_left < 0)
            low_balance_warning = bool(remaining_usd <= floor_usd)
            hard_stop_triggered = bool(hard_stop_enabled and (expired or low_balance_warning))

        return {
            "enabled": enabled,
            "allow_l2_writer": allow_l2,
            "budget_usd": round(budget_usd, 4),
            "remaining_usd": remaining_usd,
            "spent_usd": spent_usd,
            "today_spent_usd": round(today_spent, 6),
            "used_pct": used_pct,
            "key_never_expires": key_never_expires,
            "auto_renew_day": auto_renew_day,
            "next_renew_at": next_renew_at,
            "days_to_renew": days_to_renew,
            "cycle_tag": str(st.get("cycle_tag") or ""),
            "expires_at": expires_at,
            "days_left": days_left,
            "expired": expired,
            "low_balance_warning": low_balance_warning,
            "hard_stop_enabled": hard_stop_enabled,
            "hard_stop_floor_usd": round(floor_usd, 2),
            "hard_stop_triggered": hard_stop_triggered,
            "tier_counts": {
                "flagship": int(cnt_row["c_flagship"] or 0),
                "l3_astra": int(cnt_row["c_l3_astra"] or 0),
                "l2": int(cnt_row["c_l2"] or 0),
                "l1": int(cnt_row["c_l1"] or 0),
                "l2_anth": int(cnt_row["c_l2_anth"] or 0),
                "l1_anth": int(cnt_row["c_l1_anth"] or 0),
                "mcp": int(cnt_row["c_mcp"] or 0),
            },
            "calibrated_at": str(st.get("calibrated_at") or ""),
            "daily_free_tier": daily_free_tier,
        }

    def resolve_effective_tier(self, requested_tier: str, *, is_writer_core: bool = False) -> str:
        """Resolve v10.0 dual-pool 3-tier execution target:
        - `l3_astra`: OpenAI `gpt-6.3-astra` primary -> Anthropic `claude-opus-5-5` (`flagship`) fallback if OpenAI disabled.
          Downgrades screenwriter to L2 only if admin explicitly enables `allow_l2_writer`.
        - `flagship` / `l3_opus`: Anthropic `claude-opus-5-5` exclusive (Opus lead / roundtable / subagent / fallback).
        - `l2`: OpenAI `gpt-6.2-sol` primary -> Anthropic `claude-sonnet-5-5` (`l2_anth`) fallback on real upstream error.
        - `l1`: OpenAI `gpt-6-luna` primary -> Anthropic `claude-haiku-5-5` (`l1_anth`) fallback on real upstream error.
        For permanent auto-renewing OpenAI keys (`key_never_expires=True`), local date/balance estimates NEVER block
        requests; only manual `enabled=False` or real upstream 429/401/5xx switches to Anthropic fallback.
        """
        req = (requested_tier or "l1").strip().lower()
        ov = self.get_aux_billing_overview()
        if ov.get("key_never_expires", True):
            openai_healthy = bool(ov["enabled"])
        else:
            openai_healthy = bool(ov["enabled"] and (not ov["expired"]) and (not ov["hard_stop_triggered"]))

        if req in ("l1_anth", "l2_anth", "l1_fallback", "l2_fallback"):
            return "l1_anth" if req.startswith("l1") else "l2_anth"
        if req == "l3_astra":
            if is_writer_core and ov["allow_l2_writer"]:
                return "l2" if openai_healthy else "l2_anth"
            return "l3_astra" if openai_healthy else "flagship"
        if req in ("flagship", "l3_opus"):
            if is_writer_core and ov["allow_l2_writer"]:
                return "l2" if openai_healthy else "l2_anth"
            return "flagship"
        if req == "l2":
            return "l2" if openai_healthy else "l2_anth"
        # Default / `l1`: general questions prefer OpenAI L1, fallback Anthropic `claude-haiku-5-5`
        return "l1" if openai_healthy else "l1_anth"

    def apply_aux_billing_action(self, body: dict[str, Any]) -> dict[str, Any]:
        payload = body if isinstance(body, dict) else {}
        act = str(payload.get("action") or "").strip().lower()
        today_u8_date = (datetime.now(timezone.utc) + timedelta(hours=8)).date()
        with self._lock, self._connect() as conn:
            st = self._get_aux_billing_state_unlocked(conn)
            mx_row = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
            cur_max_id = int(mx_row["mx"] if mx_row else 0)

            if act == "calibrate_balance":
                rem_raw = payload.get("remaining_usd", payload.get("balance_usd", payload.get("amount_usd")))
                if rem_raw is None:
                    raise ValueError("Missing remaining_usd for calibrate_balance")
                rem_f = round(max(0.0, float(rem_raw)), 4)
                st["calibrated_remaining_usd"] = rem_f
                bud_raw = payload.get("budget_usd")
                if bud_raw is not None and str(bud_raw).strip() != "":
                    st["budget_usd"] = round(max(0.01, float(bud_raw)), 4)
                else:
                    st["budget_usd"] = round(max(rem_f, float(st.get("budget_usd", 100.0))), 4)
                if "key_never_expires" in payload:
                    st["key_never_expires"] = bool(payload["key_never_expires"])
                if payload.get("auto_renew_day") is not None and str(payload.get("auto_renew_day")).strip() != "":
                    ard = int(payload["auto_renew_day"])
                    st["auto_renew_day"] = 0 if ard <= 0 else max(1, min(28, ard))
                exp_raw = payload.get("expires_at")
                if exp_raw is not None:
                    exp_s = str(exp_raw).strip()
                    if not exp_s or exp_s.lower() == "never":
                        st["key_never_expires"] = True
                        st["expires_at"] = "never"
                    else:
                        exp_d = exp_s[:10]
                        datetime.strptime(exp_d, "%Y-%m-%d")
                        st["expires_at"] = exp_d
                        if "key_never_expires" not in payload:
                            st["key_never_expires"] = False
                ard_now = int(st.get("auto_renew_day", 13) or 0)
                if ard_now > 0:
                    cur_cycle_tag, _, _ = self._compute_monthly_cycle_window(today_u8_date, ard_now)
                    st["cycle_tag"] = cur_cycle_tag
                st["baseline_log_id"] = cur_max_id
                st["calibrated_at"] = _utc_now()
            elif act == "toggle_routing":
                if "enabled" in payload:
                    st["enabled"] = bool(payload["enabled"])
                if "allow_l2_writer" in payload:
                    st["allow_l2_writer"] = bool(payload["allow_l2_writer"])
                if "key_never_expires" in payload:
                    st["key_never_expires"] = bool(payload["key_never_expires"])
                    if st["key_never_expires"]:
                        st["expires_at"] = "never"
                if payload.get("auto_renew_day") is not None and str(payload.get("auto_renew_day")).strip() != "":
                    ard = int(payload["auto_renew_day"])
                    st["auto_renew_day"] = 0 if ard <= 0 else max(1, min(28, ard))
                if "hard_stop_enabled" in payload:
                    st["hard_stop_enabled"] = bool(payload["hard_stop_enabled"])
                fl_raw = payload.get("floor_usd") if payload.get("floor_usd") is not None else payload.get("hard_stop_floor_usd")
                if fl_raw is not None and str(fl_raw).strip() != "":
                    st["hard_stop_floor_usd"] = round(max(0.0, float(fl_raw)), 2)
            else:
                raise ValueError(f"Unsupported aux billing action: {act}")

            self._save_aux_billing_state_unlocked(conn, st)
            self._clear_upstream_quota_latch_unlocked(conn, "openai_llm")
            conn.commit()
        return self.get_aux_billing_overview()

    # ------------------------------------------------------------------
    # Lightweight User Accounts, Roles, Sessions, Email OTP & Personal Keys (`zf_u_`)
    # ------------------------------------------------------------------
    _USERNAME_RE = re.compile(r"^[a-z0-9_.-]{3,32}$")
    _EMAIL_RE = re.compile(r"^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,24}$")

    @staticmethod
    def _vault_keys() -> tuple[bytes, bytes]:
        master = (
            os.environ.get("ZFILM_SECRET_SALT")
            or os.environ.get("ZFILM_ADMIN_TOKEN")
            or "zfilm-v91-vault-key"
        ).encode("utf-8")
        enc_key = hmac.new(master, b"zfilm-v91-enc-key", hashlib.sha256).digest()
        mac_key = hmac.new(master, b"zfilm-v91-mac-key", hashlib.sha256).digest()
        return enc_key, mac_key

    @staticmethod
    def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
        if length <= 0:
            return b""
        chunks: list[bytes] = []
        total = 0
        ctr = 0
        while total < length:
            blk = hmac.new(enc_key, nonce + ctr.to_bytes(4, "big"), hashlib.sha256).digest()
            chunks.append(blk)
            total += len(blk)
            ctr += 1
        return b"".join(chunks)[:length]

    @classmethod
    def _encrypt_secret(cls, plain: str) -> str:
        if plain is None:
            return ""
        text = str(plain)
        if text == "":
            return ""
        pt = text.encode("utf-8")
        enc_key, mac_key = cls._vault_keys()
        nonce = secrets.token_bytes(16)
        ks = cls._keystream(enc_key, nonce, len(pt))
        ct = bytes(a ^ b for a, b in zip(pt, ks))
        tag = hmac.new(mac_key, b"v1" + nonce + ct, hashlib.sha256).digest()[:16]
        b64 = base64.urlsafe_b64encode(nonce + ct + tag).decode("ascii")
        return f"v1${b64}"

    @classmethod
    def _decrypt_secret(cls, cipher: str) -> str:
        c = str(cipher or "").strip()
        if not c or not c.startswith("v1$"):
            return ""
        try:
            raw = base64.urlsafe_b64decode(c[3:].encode("ascii"))
            if len(raw) < 32:
                return ""
            nonce = raw[:16]
            ct = raw[16:-16]
            tag = raw[-16:]
            enc_key, mac_key = cls._vault_keys()
            expected = hmac.new(mac_key, b"v1" + nonce + ct, hashlib.sha256).digest()[:16]
            if not hmac.compare_digest(tag, expected):
                return ""
            ks = cls._keystream(enc_key, nonce, len(ct))
            pt = bytes(a ^ b for a, b in zip(ct, ks))
            return pt.decode("utf-8")
        except Exception:
            return ""

    @staticmethod
    def _normalize_email(email: str) -> str:
        return (email or "").strip().lower()

    _EMAIL_TYPO_DOMAIN_MAP: dict[str, str] = {
        "qq.ocm": "qq.com",
        "qq.con": "qq.com",
        "qq.cmo": "qq.com",
        "qq.cm": "qq.com",
        "qq.co": "qq.com",
        "qq.om": "qq.com",
        "qq.comm": "qq.com",
        "qq.cpm": "qq.com",
        "q.com": "qq.com",
        "qqq.com": "qq.com",
        "foxmial.com": "foxmail.com",
        "foxmail.ocm": "foxmail.com",
        "foxmail.con": "foxmail.com",
        "foxmail.cmo": "foxmail.com",
        "foxmail.cm": "foxmail.com",
        "foxmal.com": "foxmail.com",
        "163.ocm": "163.com",
        "163.con": "163.com",
        "163.cmo": "163.com",
        "163.cm": "163.com",
        "163.co": "163.com",
        "126.ocm": "126.com",
        "126.con": "126.com",
        "126.cmo": "126.com",
        "126.cm": "126.com",
        "gamil.com": "gmail.com",
        "gmial.com": "gmail.com",
        "gmai.com": "gmail.com",
        "gmal.com": "gmail.com",
        "gmail.ocm": "gmail.com",
        "gmail.con": "gmail.com",
        "gmail.cmo": "gmail.com",
        "gmail.cm": "gmail.com",
        "outlok.com": "outlook.com",
        "outllok.com": "outlook.com",
        "outlook.ocm": "outlook.com",
        "outlook.con": "outlook.com",
        "outlook.cmo": "outlook.com",
        "hotmial.com": "hotmail.com",
        "hotmail.ocm": "hotmail.com",
        "hotmail.con": "hotmail.com",
        "icloud.ocm": "icloud.com",
        "icloud.con": "icloud.com",
        "sina.ocm": "sina.com",
        "sina.con": "sina.com",
        "sohu.ocm": "sohu.com",
        "sohu.con": "sohu.com",
        "aliyun.ocm": "aliyun.com",
        "aliyun.con": "aliyun.com",
        "yeah.nte": "yeah.net",
        "yeah.nrt": "yeah.net",
    }
    _EMAIL_TYPO_TLD_MAP: dict[str, str] = {
        "ocm": "com",
        "con": "com",
        "cmo": "com",
        "comm": "com",
        "cpm": "com",
        "vom": "com",
        "xom": "com",
    }

    @classmethod
    def _is_valid_email(cls, email: str) -> bool:
        e = cls._normalize_email(email)
        return bool(e and len(e) <= 120 and cls._EMAIL_RE.match(e))

    @classmethod
    def detect_email_domain_typo(cls, email: str) -> str | None:
        """Detect common domain/TLD typos (e.g. qq.ocm, gmail.con) to prevent hard bounces."""
        e = cls._normalize_email(email)
        if "@" not in e:
            return None
        local, dom = e.rsplit("@", 1)
        if not local or not dom:
            return None
        fixed_dom = cls._EMAIL_TYPO_DOMAIN_MAP.get(dom)
        if fixed_dom:
            return f"{local}@{fixed_dom}"
        if "." in dom:
            head, tld = dom.rsplit(".", 1)
            fixed_tld = cls._EMAIL_TYPO_TLD_MAP.get(tld)
            if fixed_tld and head:
                return f"{local}@{head}.{fixed_tld}"
        return None

    @staticmethod
    def _parse_utc_str(ts: str) -> datetime | None:
        s = str(ts or "").strip()
        if not s:
            return None
        for fmt in (
            "%Y-%m-%d %H:%M:%S UTC",
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%dT%H:%M:%SZ",
            "%Y-%m-%dT%H:%M:%S.%fZ",
            "%Y-%m-%dT%H:%M:%S",
        ):
            try:
                return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
            except Exception:
                continue
        try:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
            return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            return None

    @classmethod
    def _parse_ts_to_epoch(cls, ts: str) -> int:
        dt = cls._parse_utc_str(ts)
        return int(dt.timestamp()) if dt is not None else 0

    def _touch_user_activity_unlocked(
        self,
        conn: sqlite3.Connection,
        *,
        user_id: int | None = None,
        username: str = "",
        source: str = "",
        ts_utc: str = "",
    ) -> None:
        now_s = (ts_utc or "").strip() or _utc_now()
        if user_id is not None and int(user_id) > 0:
            conn.execute("UPDATE users SET last_active_at = ? WHERE id = ?", (now_s, int(user_id)))
            return
        uname = (username or "").strip()
        if not uname and source and str(source).strip().lower().startswith("user:"):
            uname = str(source).strip()[5:].strip()
        if uname:
            conn.execute("UPDATE users SET last_active_at = ? WHERE LOWER(username) = LOWER(?)", (now_s, uname))

    def touch_user_activity(
        self,
        *,
        user_id: int | None = None,
        username: str = "",
        source: str = "",
        ts_utc: str = "",
    ) -> None:
        """Real-time update `users.last_active_at` on every authenticated request or audit event."""
        if user_id is None and not (username or "").strip() and not str(source or "").strip().lower().startswith("user:"):
            return
        with self._lock, self._connect() as conn:
            self._touch_user_activity_unlocked(
                conn,
                user_id=user_id,
                username=username,
                source=source,
                ts_utc=ts_utc,
            )
            conn.commit()

    @staticmethod
    def _hash_email_code(email: str, purpose: str, code: str) -> str:
        payload = f"zfilm-otp-v1|{(email or '').strip().lower()}|{(purpose or '').strip().lower()}|{(code or '').strip()}"
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    @staticmethod
    def _hash_password(password: str) -> str:
        salt = secrets.token_bytes(16)
        n, r, p = 16384, 8, 1
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=32)
        return f"scrypt${n}${r}${p}${salt.hex()}${dk.hex()}"

    @staticmethod
    def _verify_password(password: str, stored_hash: str) -> bool:
        try:
            parts = str(stored_hash or "").split("$")
            if len(parts) != 6 or parts[0] != "scrypt":
                return False
            n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
            salt = bytes.fromhex(parts[4])
            expected = bytes.fromhex(parts[5])
            dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
            return secrets.compare_digest(dk, expected)
        except Exception:
            return False

    @staticmethod
    def _generate_personal_key() -> str:
        return f"zf_u_{secrets.token_hex(16)}"

    @staticmethod
    def _mask_personal_key(key: str) -> str:
        k = str(key or "").strip()
        if len(k) <= 12:
            return k[:4] + "..." if k else ""
        return f"{k[:9]}...{k[-4:]}"

    # ------------------------------------------------------------------
    # Email Auth Channel Settings (`settings.key = 'email_auth_config'`)
    # ------------------------------------------------------------------
    def _load_email_settings_raw_unlocked(self, conn: sqlite3.Connection) -> dict[str, Any]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'email_auth_config'").fetchone()
        if row is None:
            return {}
        try:
            loaded = json.loads(row["value"])
            return loaded if isinstance(loaded, dict) else {}
        except Exception:
            return {}

    def _build_email_settings_view(self, raw: dict[str, Any], *, mask_secrets: bool = False) -> dict[str, Any]:
        db_provider = str(raw.get("provider") or "").strip().lower()
        env_provider = os.environ.get("ZFILM_EMAIL_PROVIDER", "").strip().lower()
        if db_provider in ("smtp", "resend", "cloudflare"):
            provider = db_provider
        elif env_provider in ("smtp", "resend", "cloudflare"):
            provider = env_provider
        elif os.environ.get("ZFILM_RESEND_API_KEY", "").strip() and not os.environ.get("ZFILM_SMTP_HOST", "").strip():
            provider = "resend"
        elif os.environ.get("ZFILM_SMTP_HOST", "").strip():
            provider = "smtp"
        else:
            provider = "cloudflare"

        from_email = (
            str(raw.get("from_email") or "").strip()
            or os.environ.get("ZFILM_EMAIL_FROM", "").strip()
            or os.environ.get("ZFILM_SMTP_FROM", "").strip()
            or "noreply@zfilm.cc"
        )
        from_name = (
            str(raw.get("from_name") or "").strip()
            or os.environ.get("ZFILM_EMAIL_FROM_NAME", "").strip()
            or "晚上睡不赵 · ZFilm"
        )
        smtp_host = (
            str(raw.get("smtp_host") or "").strip()
            or os.environ.get("ZFILM_SMTP_HOST", "").strip()
        )
        raw_port = raw.get("smtp_port")
        if raw_port is not None and str(raw_port).strip() != "":
            try:
                smtp_port = int(raw_port)
            except Exception:
                smtp_port = 465
        else:
            try:
                smtp_port = int(os.environ.get("ZFILM_SMTP_PORT", "465").strip() or "465")
            except Exception:
                smtp_port = 465
        if smtp_port <= 0 or smtp_port > 65535:
            smtp_port = 465

        smtp_user = (
            str(raw.get("smtp_user") or "").strip()
            or os.environ.get("ZFILM_SMTP_USER", "").strip()
        )

        smtp_pass_cipher = str(raw.get("smtp_pass_cipher") or "").strip()
        if not smtp_pass_cipher and str(raw.get("smtp_pass") or "").startswith("v1$"):
            smtp_pass_cipher = str(raw.get("smtp_pass") or "").strip()
        smtp_pass_plain = self._decrypt_secret(smtp_pass_cipher) if smtp_pass_cipher else ""
        if not smtp_pass_plain:
            smtp_pass_plain = (
                os.environ.get("ZFILM_SMTP_PASS", "").strip()
                or os.environ.get("ZFILM_SMTP_PASSWORD", "").strip()
            )

        api_key_cipher = str(raw.get("api_key_cipher") or "").strip()
        if not api_key_cipher and str(raw.get("api_key") or "").startswith("v1$"):
            api_key_cipher = str(raw.get("api_key") or "").strip()
        api_key_plain = self._decrypt_secret(api_key_cipher) if api_key_cipher else ""
        if not api_key_plain:
            if provider == "resend":
                api_key_plain = os.environ.get("ZFILM_RESEND_API_KEY", "").strip()
            elif provider == "cloudflare":
                api_key_plain = (
                    os.environ.get("ZFILM_CF_EMAIL_TOKEN", "").strip()
                    or os.environ.get("ZFILM_CLOUDFLARE_EMAIL_TOKEN", "").strip()
                )
            else:
                api_key_plain = (
                    os.environ.get("ZFILM_RESEND_API_KEY", "").strip()
                    or os.environ.get("ZFILM_CF_EMAIL_TOKEN", "").strip()
                )

        cf_account_id = (
            str(raw.get("cf_account_id") or "").strip()
            or os.environ.get("ZFILM_CF_ACCOUNT_ID", "").strip()
            or os.environ.get("ZFILM_CLOUDFLARE_ACCOUNT_ID", "").strip()
        )
        require_ev = bool(raw.get("require_email_verification", True))
        if "enable_smtp_dual_channel" in raw and raw.get("enable_smtp_dual_channel") is not None:
            enable_smtp_dual = bool(raw.get("enable_smtp_dual_channel"))
        else:
            enable_smtp_dual = bool(provider != "smtp" and os.environ.get("ZFILM_SMTP_HOST", "").strip())
        smtp_domains = (
            str(raw.get("smtp_domains") or "").strip()
            or os.environ.get("ZFILM_SMTP_DOMAINS", "").strip()
            or "qq.com,foxmail.com"
        )
        smtp_from = (
            str(raw.get("smtp_from") or "").strip()
            or os.environ.get("ZFILM_SMTP_FROM", "").strip()
        )
        alert_email = (
            str(raw.get("alert_email") or "").strip().lower()
            or os.environ.get("ZFILM_ALERT_EMAIL", "").strip().lower()
        )

        if provider == "smtp":
            is_configured = bool(smtp_host and smtp_port > 0 and smtp_user and smtp_pass_plain and (from_email or "@" in smtp_user))
        elif provider == "resend":
            is_configured = bool(api_key_plain and from_email)
        elif provider == "cloudflare":
            is_configured = bool(api_key_plain and cf_account_id and from_email)
        else:
            is_configured = False

        has_smtp_pass = bool(smtp_pass_plain)
        has_api_key = bool(api_key_plain)

        return {
            "provider": provider,
            "from_email": from_email,
            "from_name": from_name,
            "alert_email": alert_email,
            "smtp_host": smtp_host,
            "smtp_port": smtp_port,
            "smtp_user": smtp_user,
            "smtp_pass": ("******" if has_smtp_pass else "") if mask_secrets else smtp_pass_plain,
            "smtp_from": smtp_from,
            "smtp_domains": smtp_domains,
            "enable_smtp_dual_channel": enable_smtp_dual,
            "api_key": ("******" if has_api_key else "") if mask_secrets else api_key_plain,
            "cf_account_id": cf_account_id,
            "require_email_verification": require_ev,
            "has_smtp_pass": has_smtp_pass,
            "has_api_key": has_api_key,
            "is_configured": is_configured,
        }

    def get_email_settings(self, mask_secrets: bool = False) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            raw = self._load_email_settings_raw_unlocked(conn)
        return self._build_email_settings_view(raw, mask_secrets=mask_secrets)

    def update_email_settings(self, patch: dict[str, Any]) -> dict[str, Any]:
        body = patch if isinstance(patch, dict) else {}
        with self._lock, self._connect() as conn:
            cur = self._load_email_settings_raw_unlocked(conn)
            updated: dict[str, Any] = {
                "provider": str(cur.get("provider") or "cloudflare").strip().lower(),
                "from_email": str(cur.get("from_email") or "noreply@zfilm.cc").strip(),
                "from_name": str(cur.get("from_name") or "晚上睡不赵 · ZFilm").strip() or "晚上睡不赵 · ZFilm",
                "alert_email": str(cur.get("alert_email") or "").strip().lower(),
                "smtp_host": str(cur.get("smtp_host") or "").strip(),
                "smtp_port": int(cur.get("smtp_port") or 465),
                "smtp_user": str(cur.get("smtp_user") or "").strip(),
                "smtp_pass_cipher": str(cur.get("smtp_pass_cipher") or "").strip(),
                "smtp_from": str(cur.get("smtp_from") or "").strip(),
                "smtp_domains": str(cur.get("smtp_domains") or "qq.com,foxmail.com").strip() or "qq.com,foxmail.com",
                "enable_smtp_dual_channel": bool(cur.get("enable_smtp_dual_channel", False)),
                "api_key_cipher": str(cur.get("api_key_cipher") or "").strip(),
                "cf_account_id": str(cur.get("cf_account_id") or "").strip(),
                "require_email_verification": bool(cur.get("require_email_verification", True)),
            }

            if "provider" in body and body["provider"] is not None:
                prov = str(body["provider"]).strip().lower()
                if prov not in ("smtp", "resend", "cloudflare"):
                    raise ValueError("provider 必须为 smtp | resend | cloudflare")
                updated["provider"] = prov

            if "from_email" in body and body["from_email"] is not None:
                fe = str(body["from_email"]).strip()
                if fe and not self._is_valid_email(fe):
                    raise ValueError("发件人邮箱格式不正确")
                updated["from_email"] = fe

            if "from_name" in body and body["from_name"] is not None:
                updated["from_name"] = str(body["from_name"]).strip()[:80] or "晚上睡不赵 · ZFilm"

            if "alert_email" in body and body["alert_email"] is not None:
                ae = str(body["alert_email"]).strip().lower()[:120]
                if ae and not self._is_valid_email(ae):
                    raise ValueError("熔断告警收件邮箱格式不正确")
                updated["alert_email"] = ae

            if "smtp_host" in body and body["smtp_host"] is not None:
                updated["smtp_host"] = str(body["smtp_host"]).strip()[:160]

            if "smtp_port" in body and body["smtp_port"] is not None and str(body["smtp_port"]).strip() != "":
                try:
                    p_int = int(body["smtp_port"])
                except Exception as exc:
                    raise ValueError("SMTP 端口必须为整数") from exc
                if p_int < 1 or p_int > 65535:
                    raise ValueError("SMTP 端口需在 1~65535 之间")
                updated["smtp_port"] = p_int

            if "smtp_user" in body and body["smtp_user"] is not None:
                updated["smtp_user"] = str(body["smtp_user"]).strip()[:160]

            if "smtp_from" in body and body["smtp_from"] is not None:
                sf = str(body["smtp_from"]).strip()[:160]
                if sf and not self._is_valid_email(sf):
                    raise ValueError("SMTP 发件邮箱格式不正确")
                updated["smtp_from"] = sf

            if "smtp_domains" in body and body["smtp_domains"] is not None:
                raw_doms = str(body["smtp_domains"]).replace("，", ",").replace(";", ",").replace(" ", ",")
                clean_doms = [d.strip().lower() for d in raw_doms.split(",") if d.strip()]
                updated["smtp_domains"] = ",".join(dict.fromkeys(clean_doms)) or "qq.com,foxmail.com"

            if "enable_smtp_dual_channel" in body and body["enable_smtp_dual_channel"] is not None:
                updated["enable_smtp_dual_channel"] = bool(body["enable_smtp_dual_channel"])

            if "cf_account_id" in body and body["cf_account_id"] is not None:
                updated["cf_account_id"] = str(body["cf_account_id"]).strip()[:120]

            if "require_email_verification" in body and body["require_email_verification"] is not None:
                updated["require_email_verification"] = bool(body["require_email_verification"])

            if "smtp_pass" in body and body["smtp_pass"] is not None:
                sp = str(body["smtp_pass"]).strip()
                if sp == "******":
                    pass  # Keep existing encrypted secret
                elif sp == "":
                    updated["smtp_pass_cipher"] = ""
                else:
                    updated["smtp_pass_cipher"] = self._encrypt_secret(sp)

            if "api_key" in body and body["api_key"] is not None:
                ak = str(body["api_key"]).strip()
                if ak == "******":
                    pass  # Keep existing encrypted secret
                elif ak == "":
                    updated["api_key_cipher"] = ""
                else:
                    updated["api_key_cipher"] = self._encrypt_secret(ak)

            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('email_auth_config', ?)",
                (json.dumps(updated, ensure_ascii=False),),
            )
            conn.commit()
        return self._build_email_settings_view(updated, mask_secrets=True)

    # ------------------------------------------------------------------
    # Full-Site Quota Circuit-Breaker Maintenance & Email Alert Deduplication (`maintenance_state_v1`)
    # ------------------------------------------------------------------
    PUBLIC_WECHAT_ID = "MARIOZHAOFAN"
    PUBLIC_GITHUB_URL = "https://github.com/mariozhaofan-pixel/zfilm"

    _POOL_DISPLAY_NAMES: dict[str, str] = {
        "openai_llm": "OpenAI 主力全能通道（主创编导 + 日免分流 + 默认主生图）",
        "anthropic_llm": "Anthropic 旗舰协同通道（圆桌联席 + 专席子 Agent + 备援）",
        "openlux_backup": "OpenLux 视觉备用通道（自用无上限替补 · 默认不使用）",
    }

    def _load_maintenance_state_unlocked(self, conn: sqlite3.Connection) -> dict[str, Any]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'maintenance_state_v1'").fetchone()
        default_st: dict[str, Any] = {
            "auto_on_quota_fuse": True,
            "manual_enabled": False,
            "manual_reason": "",
            "manual_updated_at": "",
            "pool_guards": {"openai_llm": True, "anthropic_llm": True, "openlux_backup": False},
            "upstream_latches": {},
            "notified_pools": [],
            "in_flight_until_epoch": 0.0,
            "retry_after_epoch": 0.0,
            "last_alert_sent_at": "",
            "last_alert_to": "",
            "last_alert_status": "",
            "last_alert_note": "",
        }
        if not row:
            return default_st
        try:
            loaded = json.loads(row["value"])
            if isinstance(loaded, dict):
                merged = {**default_st, **loaded}
                if not isinstance(merged.get("upstream_latches"), dict):
                    merged["upstream_latches"] = {}
                # Never allow standby openlux_backup / legacy image_engine latch to block the site
                merged["upstream_latches"].pop("image_engine", None)
                merged["upstream_latches"].pop("openlux_backup", None)
                if not isinstance(merged.get("notified_pools"), list):
                    merged["notified_pools"] = []
                raw_pg = merged.get("pool_guards") if isinstance(merged.get("pool_guards"), dict) else {}
                merged["pool_guards"] = {
                    "openai_llm": bool(raw_pg.get("openai_llm", True)),
                    "anthropic_llm": bool(raw_pg.get("anthropic_llm", True)),
                    "openlux_backup": False,
                }
                return merged
        except Exception:
            pass
        return default_st

    def _load_upstream_probes_unlocked(self, conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
        row = conn.execute("SELECT value FROM settings WHERE key = 'upstream_probes_v1'").fetchone()
        if not row:
            return {}
        try:
            d = json.loads(row["value"])
            return d if isinstance(d, dict) else {}
        except Exception:
            return {}

    def _save_upstream_probes_unlocked(self, conn: sqlite3.Connection, probes: dict[str, dict[str, Any]]) -> None:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('upstream_probes_v1', ?)",
            (json.dumps(probes, ensure_ascii=False),),
        )

    def get_upstream_probes(self) -> dict[str, dict[str, Any]]:
        with self._lock, self._connect() as conn:
            return self._load_upstream_probes_unlocked(conn)

    def save_upstream_probes(self, probes_map: dict[str, dict[str, Any]]) -> dict[str, Any]:
        """Persist real upstream probe results and auto-calibrate latches (auto-latch on exhaustion, auto-clear on recovery!)."""
        if not isinstance(probes_map, dict):
            return self.evaluate_site_maintenance()
        now_s = _utc_now()
        with self._lock, self._connect() as conn:
            cur_probes = self._load_upstream_probes_unlocked(conn)
            st = self._load_maintenance_state_unlocked(conn)
            latches = dict(st.get("upstream_latches") or {})
            notified = [str(p) for p in (st.get("notified_pools") or []) if p not in ("image_engine", "openlux_backup")]
            st_dirty = False

            for pk, info in probes_map.items():
                if not isinstance(info, dict):
                    continue
                cur_probes[pk] = dict(info)
                if pk not in ("openai_llm", "anthropic_llm"):
                    continue
                p_status = str(info.get("status") or "").strip().lower()
                b_mode = str(info.get("balance_mode") or "").strip().lower()
                rem_v = info.get("remaining_usd")
                fl_v = float(info.get("floor_usd") or (0.30 if pk == "openai_llm" else 0.20))

                is_exhausted = p_status in ("exhausted", "auth_error") or (
                    b_mode == "direct_usd" and rem_v is not None and float(rem_v) <= fl_v
                )
                is_healthy = p_status == "ok" and not (
                    b_mode == "direct_usd" and rem_v is not None and float(rem_v) <= fl_v
                )
                if is_exhausted:
                    prev = latches.get(pk) if isinstance(latches.get(pk), dict) else {}
                    latches[pk] = {
                        "triggered_at": str(prev.get("triggered_at") or now_s),
                        "updated_at": now_s,
                        "detail": str(info.get("detail") or info.get("status_text") or "上游实测额度已耗尽")[:320],
                    }
                    st_dirty = True
                elif is_healthy:
                    if pk in latches:
                        latches.pop(pk, None)
                        st_dirty = True
                    if pk in notified:
                        notified = [x for x in notified if x != pk]
                        st_dirty = True

            self._save_upstream_probes_unlocked(conn, cur_probes)
            if st_dirty:
                st["upstream_latches"] = latches
                st["notified_pools"] = notified
                if not latches:
                    st["retry_after_epoch"] = 0.0
                    st["in_flight_until_epoch"] = 0.0
                self._save_maintenance_state_unlocked(conn, st)
            conn.commit()
        return self.evaluate_site_maintenance()

    def _save_maintenance_state_unlocked(self, conn: sqlite3.Connection, st: dict[str, Any]) -> None:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('maintenance_state_v1', ?)",
            (json.dumps(st, ensure_ascii=False),),
        )

    def _clear_upstream_quota_latch_unlocked(self, conn: sqlite3.Connection, pool_key: str | None = None) -> None:
        st = self._load_maintenance_state_unlocked(conn)
        latches = dict(st.get("upstream_latches") or {})
        notified = [str(p) for p in (st.get("notified_pools") or []) if p]
        changed = False
        if pool_key is None:
            if latches or notified:
                latches = {}
                notified = []
                changed = True
        else:
            if pool_key in latches:
                latches.pop(pool_key, None)
                changed = True
            if pool_key in notified:
                notified = [p for p in notified if p != pool_key]
                changed = True
        if changed:
            st["upstream_latches"] = latches
            st["notified_pools"] = notified
            st["retry_after_epoch"] = 0.0
            st["in_flight_until_epoch"] = 0.0
            self._save_maintenance_state_unlocked(conn, st)

    def record_upstream_quota_fuse(self, pool_key: str, detail: str = "") -> dict[str, Any]:
        """Latch a real upstream billing/quota exhaustion event (`anthropic_llm` | `openai_llm`).
        Standby `openlux_backup` / `image_engine` is exempt by design."""
        pk = str(pool_key or "").strip().lower()
        if pk in ("image_engine", "openlux_backup"):
            return self.evaluate_site_maintenance()
        if pk not in ("openai_llm", "anthropic_llm"):
            pk = "anthropic_llm"
        clean_det = str(detail or "").strip()[:320] or "上游接口返回额度不足或硬限额熔断"
        now_s = _utc_now()
        with self._lock, self._connect() as conn:
            st = self._load_maintenance_state_unlocked(conn)
            latches = dict(st.get("upstream_latches") or {})
            prev = latches.get(pk) if isinstance(latches.get(pk), dict) else {}
            latches[pk] = {
                "triggered_at": str(prev.get("triggered_at") or now_s),
                "updated_at": now_s,
                "detail": clean_det,
            }
            st["upstream_latches"] = latches
            self._save_maintenance_state_unlocked(conn, st)

            probes = self._load_upstream_probes_unlocked(conn)
            cur_p = dict(probes.get(pk) or {})
            cur_p.update({
                "pool_key": pk,
                "status": "exhausted",
                "remaining_usd": 0.0,
                "status_text": "🔴 $0.00 · 上游额度已耗尽",
                "detail": clean_det,
                "probed_at_utc": now_s,
            })
            probes[pk] = cur_p
            self._save_upstream_probes_unlocked(conn, probes)
            conn.commit()
        return self.evaluate_site_maintenance()

    def resolve_alert_recipient_email(self) -> str:
        """Resolve admin alert recipient email (DB `alert_email` -> env `ZFILM_ALERT_EMAIL` -> active admin user email)."""
        em_cfg = self.get_email_settings(mask_secrets=True)
        cfg_alert = self._normalize_email(str(em_cfg.get("alert_email") or ""))
        if cfg_alert and self._is_valid_email(cfg_alert):
            return cfg_alert
        env_alert = self._normalize_email(os.environ.get("ZFILM_ALERT_EMAIL", ""))
        if env_alert and self._is_valid_email(env_alert):
            return env_alert
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT email
                FROM users
                WHERE role = 'admin'
                  AND status = 'active'
                  AND TRIM(COALESCE(email, '')) != ''
                ORDER BY COALESCE(email_verified, 0) DESC, id ASC
                LIMIT 1
                """
            ).fetchone()
            if row and row["email"]:
                cand = self._normalize_email(str(row["email"]))
                if self._is_valid_email(cand):
                    return cand
        return ""

    def evaluate_site_maintenance(self, upstream_image_probe: dict[str, Any] | None = None) -> dict[str, Any]:
        """Evaluate upstream API channels purely from real upstream probes/latches (zero local-consumption guessing!)."""
        dft = self.get_openai_daily_free_usage()
        oai_base = (os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").strip().rstrip("/")
        anth_base = (os.environ.get("ANTHROPIC_BASE_URL") or "https://api.anthropic.com").strip().rstrip("/")
        olux_base = (os.environ.get("OPENLUX_BASE_URL") or "https://api.openlux.ai/v1").strip().rstrip("/")

        def _mask_env_k(env_name: str) -> tuple[bool, str]:
            v = (os.environ.get(env_name) or "").strip()
            if not v:
                return False, "未配置"
            return True, f"{v[:7]}***"

        oai_has_k, oai_mask = _mask_env_k("OPENAI_API_KEY")
        anth_has_k, anth_mask = _mask_env_k("ANTHROPIC_API_KEY")
        olux_has_k, olux_mask = _mask_env_k("OPENLUX_API_KEY")

        default_models_map: dict[str, list[str]] = {
            "openai_llm": [
                f"{os.environ.get('ZFILM_L3_ASTRA_MODEL', 'gpt-6.3-astra')} (L3主编导)",
                f"{os.environ.get('ZFILM_L2_FREE_MODEL', 'gpt-5.4')} 日免1M → {os.environ.get('ZFILM_L2_MODEL', 'gpt-6.2-sol')} (L2)",
                f"{os.environ.get('ZFILM_L1_FREE_MODEL', 'gpt-5.4-mini')} 日免10M → {os.environ.get('ZFILM_L1_MODEL', 'gpt-6-luna')} (L1)",
                "gpt-image-2.6-sunburst / flare (默认主生图)",
            ],
            "anthropic_llm": [
                f"{os.environ.get('ZFILM_OPUS_MODEL', os.environ.get('ANTHROPIC_MODEL', 'claude-opus-5-5'))} (L3圆桌/专席)",
                f"{os.environ.get('ZFILM_L2_ANTHROPIC_MODEL', 'claude-sonnet-5-5')} (L2备援)",
                f"{os.environ.get('ZFILM_L1_ANTHROPIC_MODEL', 'claude-haiku-5-5')} (L1备援)",
            ],
            "openlux_backup": [
                "gpt-image-2.6-sunburst / flare (生图替补)",
                "doubao-seedream-5.0 / gemini-3-pro-image",
            ],
        }

        with self._lock, self._connect() as conn:
            st = self._load_maintenance_state_unlocked(conn)
            latches = dict(st.get("upstream_latches") or {})
            probes = self._load_upstream_probes_unlocked(conn)
            pool_guards = dict(st.get("pool_guards") or {"openai_llm": True, "anthropic_llm": True, "openlux_backup": False})

            def _build_channel_row(
                pk: str,
                *,
                role_tag: str,
                default_base: str,
                has_k: bool,
                masked_k: str,
                default_floor: float,
                is_standby_exempt: bool = False,
            ) -> dict[str, Any]:
                pr = probes.get(pk) if isinstance(probes.get(pk), dict) else {}
                latch = None if is_standby_exempt else (latches.get(pk) if isinstance(latches.get(pk), dict) else None)
                guard_on = False if is_standby_exempt else bool(pool_guards.get(pk, True))

                api_base = str(pr.get("api_base") or default_base)
                key_disp = str(pr.get("api_key_masked") or masked_k)
                models_l = pr.get("models") if isinstance(pr.get("models"), list) and pr.get("models") else default_models_map[pk]
                p_status = str(pr.get("status") or ("ok" if (is_standby_exempt and has_k) else "pending")).strip().lower()
                b_mode = str(pr.get("balance_mode") or ("exempt_standby" if is_standby_exempt else "live_probe")).strip().lower()
                rem_v = pr.get("remaining_usd")
                grant_v = pr.get("granted_usd")
                used_v = pr.get("upstream_used_usd")
                fl_v = 0.0 if is_standby_exempt else float(pr.get("floor_usd") if pr.get("floor_usd") is not None else default_floor)
                lat_ms = pr.get("latency_ms")
                probed_at = str(pr.get("probed_at_utc") or "")

                raw_exhausted = False
                reason = ""
                trigger_src = ""
                if not is_standby_exempt:
                    if latch:
                        raw_exhausted = True
                        trigger_src = "upstream_quota"
                        reason = str(latch.get("detail") or pr.get("detail") or "上游接口返回余额不足 / 额度耗尽")
                    elif p_status in ("exhausted", "auth_error"):
                        raw_exhausted = True
                        trigger_src = "upstream_probe"
                        reason = str(pr.get("detail") or "上游实测余额已耗尽或密钥受限")
                    elif b_mode == "direct_usd" and rem_v is not None and float(rem_v) <= fl_v:
                        raw_exhausted = True
                        trigger_src = "upstream_direct_balance"
                        reason = f"上游直读剩余余额 ${float(rem_v):.4f} ≤ 熔断阈值 ${fl_v:.2f}"

                if is_standby_exempt:
                    status_code = "standby" if (has_k or key_disp != "未配置") else "unconfigured"
                    st_txt = "🔵 备用待命（免余额上限 · 仅主生图异常时替补）" if status_code == "standby" else "⚪ 未配置备用密钥"
                    det_txt = str(pr.get("detail") or "自用备用生图接口，默认不使用，不设上限且永久免熔断")
                    rem_out = None
                elif raw_exhausted:
                    status_code = "exhausted"
                    rem_out = float(rem_v) if (b_mode == "direct_usd" and rem_v is not None) else 0.0
                    st_txt = f"🔴 ${rem_out:.2f} · 上游额度已耗尽"
                    det_txt = reason
                elif p_status == "ok":
                    status_code = "ok"
                    rem_out = round(float(rem_v), 4) if (b_mode == "direct_usd" and rem_v is not None) else None
                    if rem_out is not None:
                        suf = f" / ${float(grant_v):.2f}" if grant_v else ""
                        st_txt = f"🟢 ${rem_out:.4f}{suf}（上游直读）"
                    else:
                        st_txt = "🟢 上游实测可用"
                    det_txt = str(pr.get("detail") or "上游实时探针校验通过")
                elif p_status == "unconfigured":
                    status_code = "unconfigured"
                    rem_out = None
                    st_txt = "⚪ 未配置密钥"
                    det_txt = str(pr.get("detail") or "环境变量未配置该通道 API Key")
                else:
                    status_code = "pending"
                    rem_out = None
                    st_txt = "⏳ 待首次上游探测..."
                    det_txt = str(pr.get("detail") or "点击右上角「立即同步上游真实状态」或等待自动探针完成")

                fused = bool(guard_on and raw_exhausted)
                row_out: dict[str, Any] = {
                    "pool_key": pk,
                    "pool_label": self._POOL_DISPLAY_NAMES[pk],
                    "role_tag": role_tag,
                    "api_base": api_base,
                    "api_key_masked": key_disp,
                    "models": models_l,
                    "enabled": True,
                    "guard_enabled": guard_on,
                    "is_standby_exempt": is_standby_exempt,
                    "status": status_code,
                    "status_text": st_txt,
                    "balance_mode": b_mode,
                    "remaining_usd": rem_out,
                    "granted_usd": round(float(grant_v), 4) if grant_v is not None else None,
                    "upstream_used_usd": round(float(used_v), 4) if used_v is not None else None,
                    "floor_usd": round(fl_v, 2),
                    "raw_exhausted": raw_exhausted,
                    "fused": fused,
                    "trigger_source": trigger_src,
                    "reason": reason or det_txt,
                    "detail": det_txt,
                    "latency_ms": int(lat_ms) if lat_ms is not None else None,
                    "probed_at_utc": probed_at,
                }
                if pk == "openai_llm":
                    row_out["daily_free_tier"] = dft
                return row_out

            all_pools: list[dict[str, Any]] = [
                _build_channel_row(
                    "openai_llm",
                    role_tag="主力推理 + 默认主生图",
                    default_base=oai_base,
                    has_k=oai_has_k,
                    masked_k=oai_mask,
                    default_floor=0.30,
                    is_standby_exempt=False,
                ),
                _build_channel_row(
                    "anthropic_llm",
                    role_tag="圆桌联席 + 专席备援",
                    default_base=anth_base,
                    has_k=anth_has_k,
                    masked_k=anth_mask,
                    default_floor=0.20,
                    is_standby_exempt=False,
                ),
                _build_channel_row(
                    "openlux_backup",
                    role_tag="备用生图替补（免监控）",
                    default_base=olux_base,
                    has_k=olux_has_k,
                    masked_k=olux_mask,
                    default_floor=0.0,
                    is_standby_exempt=True,
                ),
            ]
            fused_pools = [p for p in all_pools if p["fused"]]
            active_keys = {p["pool_key"] for p in fused_pools}

            prev_notified = [str(k) for k in (st.get("notified_pools") or []) if str(k) in active_keys]
            if prev_notified != list(st.get("notified_pools") or []):
                st["notified_pools"] = prev_notified
                if not active_keys:
                    st["retry_after_epoch"] = 0.0
                    st["in_flight_until_epoch"] = 0.0
                self._save_maintenance_state_unlocked(conn, st)
                conn.commit()

            auto_on = bool(st.get("auto_on_quota_fuse", True))
            manual_on = bool(st.get("manual_enabled", False))
            manual_reason = str(st.get("manual_reason") or "").strip()

            quota_fuse_active = bool(auto_on and len(fused_pools) > 0)
            is_active = bool(manual_on or quota_fuse_active)
            reason_type = "quota_fuse" if quota_fuse_active else ("manual" if manual_on else "")

            if quota_fuse_active:
                pub_title = "系统算力补给与例行维护中"
                pub_msg = (
                    "当前站点核心创作算力池已触发安全额度保护并进入补给维护，为避免您在创作中途中断或反复尝试登录失败，"
                    "登录、注册与在线生成通道已临时关闭。站长已收到自动邮件通知，补给完成后将第一时间恢复开放。"
                )
            elif manual_on:
                pub_title = "制片工作台版本升级与维护中"
                pub_msg = manual_reason or (
                    "当前站点正在进行例行版本维护与服务升级，登录、注册与在线创作通道暂时关闭，请勿反复尝试登录。"
                )
            else:
                pub_title = ""
                pub_msg = ""

            triggered_at = str(
                st.get("last_alert_sent_at")
                or st.get("manual_updated_at")
                or (_utc_now() if is_active else "")
            )

        alert_to = self.resolve_alert_recipient_email()
        public_view: dict[str, Any] = {
            "active": is_active,
            "reason_type": reason_type,
            "public_title": pub_title,
            "public_message": pub_msg,
            "wechat_id": self.PUBLIC_WECHAT_ID,
            "github_url": self.PUBLIC_GITHUB_URL,
            "triggered_at": triggered_at if is_active else "",
        }
        admin_view: dict[str, Any] = {
            **public_view,
            "auto_on_quota_fuse": auto_on,
            "manual_enabled": manual_on,
            "manual_reason": manual_reason,
            "pool_guards": pool_guards,
            "quota_fuse_active": quota_fuse_active,
            "fused_pools": fused_pools,
            "all_pools": all_pools,
            "upstream_latches": latches,
            "alert_email": alert_to,
            "notified_pools": prev_notified,
            "last_alert_sent_at": str(st.get("last_alert_sent_at") or ""),
            "last_alert_to": str(st.get("last_alert_to") or ""),
            "last_alert_status": str(st.get("last_alert_status") or ""),
            "last_alert_note": str(st.get("last_alert_note") or ""),
        }
        return {"public": public_view, "admin": admin_view}

    def claim_maintenance_alert_dispatch(
        self,
        upstream_image_probe: dict[str, Any] | None = None,
    ) -> tuple[bool, dict[str, Any] | None]:
        """Atomically claim email notification dispatch if new quota pool(s) entered fuse state."""
        snap = self.evaluate_site_maintenance(upstream_image_probe=upstream_image_probe)
        adm = snap["admin"]
        if not adm.get("quota_fuse_active"):
            return False, None
        fused_pools = list(adm.get("fused_pools") or [])
        if not fused_pools:
            return False, None

        now_ep = time.time()
        with self._lock, self._connect() as conn:
            st = self._load_maintenance_state_unlocked(conn)
            notified = {str(k) for k in (st.get("notified_pools") or []) if k}
            new_pools = [p for p in fused_pools if p["pool_key"] not in notified]
            if not new_pools:
                return False, None
            if now_ep < float(st.get("in_flight_until_epoch") or 0.0):
                return False, None
            if now_ep < float(st.get("retry_after_epoch") or 0.0):
                return False, None
            st["in_flight_until_epoch"] = now_ep + 60.0
            self._save_maintenance_state_unlocked(conn, st)
            conn.commit()

        return True, {
            "new_pools": new_pools,
            "fused_pools": fused_pools,
            "all_pools": adm["all_pools"],
            "alert_email": adm["alert_email"],
            "triggered_at": _utc_now(),
        }

    def complete_maintenance_alert_dispatch(
        self,
        *,
        sent_ok: bool,
        pool_keys: list[str],
        to_email: str,
        note: str,
    ) -> None:
        now_ep = time.time()
        with self._lock, self._connect() as conn:
            st = self._load_maintenance_state_unlocked(conn)
            st["in_flight_until_epoch"] = 0.0
            st["last_alert_to"] = str(to_email or "").strip()
            st["last_alert_status"] = "sent" if sent_ok else "failed"
            st["last_alert_note"] = str(note or "")[:300]
            if sent_ok:
                merged = list(dict.fromkeys([*(st.get("notified_pools") or []), *pool_keys]))
                st["notified_pools"] = merged
                st["last_alert_sent_at"] = _utc_now()
                st["retry_after_epoch"] = 0.0
            else:
                # Cooldown 5 minutes before retrying failed alert email to protect email API limits
                st["retry_after_epoch"] = now_ep + 300.0
            self._save_maintenance_state_unlocked(conn, st)
            conn.commit()

    def apply_maintenance_action(
        self,
        body: dict[str, Any],
        *,
        upstream_image_probe: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        payload = body if isinstance(body, dict) else {}
        act = str(payload.get("action") or "").strip().lower()
        with self._lock, self._connect() as conn:
            st = self._load_maintenance_state_unlocked(conn)
            if act == "set_manual":
                en = bool(payload.get("manual_enabled", payload.get("enabled", False)))
                st["manual_enabled"] = en
                if "manual_reason" in payload or "reason" in payload:
                    raw_r = payload.get("manual_reason") if "manual_reason" in payload else payload.get("reason")
                    st["manual_reason"] = str(raw_r or "").strip()[:260]
                st["manual_updated_at"] = _utc_now()
            elif act == "set_auto_fuse":
                st["auto_on_quota_fuse"] = bool(payload.get("auto_on_quota_fuse", payload.get("enabled", True)))
            elif act == "set_pool_guard":
                pk = str(payload.get("pool_key") or "").strip().lower()
                if pk in ("openai_llm", "anthropic_llm"):
                    pg = dict(st.get("pool_guards") or {"openai_llm": True, "anthropic_llm": True, "openlux_backup": False})
                    pg[pk] = bool(payload.get("enabled", True))
                    pg["openlux_backup"] = False
                    st["pool_guards"] = pg
            elif act == "clear_latches":
                target_pool = str(payload.get("pool_key") or "").strip().lower() or None
                self._clear_upstream_quota_latch_unlocked(conn, target_pool)
                conn.commit()
                return self.evaluate_site_maintenance(upstream_image_probe=upstream_image_probe)
            else:
                raise ValueError(f"Unsupported maintenance action: {act}")
            self._save_maintenance_state_unlocked(conn, st)
            conn.commit()
        return self.evaluate_site_maintenance(upstream_image_probe=upstream_image_probe)

    # ------------------------------------------------------------------
    # Email OTP Anti-Abuse Generation, Verification & Admin Inspection
    # ------------------------------------------------------------------
    def create_email_verify_code(
        self,
        *,
        email: str,
        purpose: str,
        client_ip: str = "",
        invite_code: str = "",
        current_user_id: int | None = None,
    ) -> tuple[bool, str, str, int]:
        norm_email = self._normalize_email(email)
        if not self._is_valid_email(norm_email):
            return False, "", "请输入有效的电子邮箱地址", 0
        suggested_email = self.detect_email_domain_typo(norm_email)
        if suggested_email:
            return False, "", f"邮箱域名疑似拼写错误，您是否想输入 {suggested_email}？", 0

        norm_purpose = (purpose or "").strip().lower()
        if norm_purpose not in ("register", "bind"):
            return False, "", "不支持的验证码用途", 0

        if norm_purpose == "register":
            inv = (invite_code or "").strip()
            if not inv:
                return False, "", "请先填写内测邀请码", 0
            ok_inv, msg_inv, _ = self.validate_invite_code(inv)
            if not ok_inv:
                return False, "", f"内测邀请码无效：{msg_inv}", 0

        norm_ip = (client_ip or "").strip()[:64]
        now_dt = datetime.now(timezone.utc)
        now_s = now_dt.strftime("%Y-%m-%d %H:%M:%S UTC")
        exp_s = (now_dt + timedelta(minutes=15)).strftime("%Y-%m-%d %H:%M:%S UTC")
        recent_cutoff_s = (now_dt - timedelta(minutes=10)).strftime("%Y-%m-%d %H:%M:%S UTC")
        reuse_min_exp_s = (now_dt + timedelta(minutes=3)).strftime("%Y-%m-%d %H:%M:%S UTC")
        day_start_s = self._utc8_day_start_utc_str() + " UTC"

        with self._lock, self._connect() as conn:
            if norm_purpose == "register":
                occ = conn.execute(
                    "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' LIMIT 1",
                    (norm_email,),
                ).fetchone()
                if occ is not None:
                    return False, "", "该邮箱已被注册，请直接登录或更换其他邮箱", 0
            else:
                if current_user_id is not None:
                    occ = conn.execute(
                        "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' AND id != ? LIMIT 1",
                        (norm_email, int(current_user_id)),
                    ).fetchone()
                else:
                    occ = conn.execute(
                        "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' LIMIT 1",
                        (norm_email,),
                    ).fetchone()
                if occ is not None:
                    return False, "", "该邮箱已被其他账号绑定", 0

            # Anti-abuse rate limits: 60s per email, 30s per IP, 8/day per email, 20/day per IP
            last_em = conn.execute(
                "SELECT created_at FROM email_verify_codes WHERE email = ? ORDER BY id DESC LIMIT 1",
                (norm_email,),
            ).fetchone()
            if last_em is not None:
                last_dt = self._parse_utc_str(str(last_em["created_at"] or ""))
                if last_dt is not None:
                    elapsed = (now_dt - last_dt).total_seconds()
                    if elapsed < 60:
                        rem = max(1, int(60 - elapsed))
                        return False, "", f"该邮箱发送过于频繁，请 {rem} 秒后再试", 0

            if norm_ip:
                last_ip = conn.execute(
                    "SELECT created_at FROM email_verify_codes WHERE client_ip = ? ORDER BY id DESC LIMIT 1",
                    (norm_ip,),
                ).fetchone()
                if last_ip is not None:
                    last_ip_dt = self._parse_utc_str(str(last_ip["created_at"] or ""))
                    if last_ip_dt is not None:
                        elapsed_ip = (now_dt - last_ip_dt).total_seconds()
                        if elapsed_ip < 30:
                            rem_ip = max(1, int(30 - elapsed_ip))
                            return False, "", f"当前网络发送过于频繁，请 {rem_ip} 秒后再试", 0

            em_cnt = int(
                conn.execute(
                    "SELECT COUNT(*) AS c FROM email_verify_codes WHERE email = ? AND created_at >= ?",
                    (norm_email, day_start_s),
                ).fetchone()["c"]
            )
            if em_cnt >= 8:
                return False, "", "该邮箱今日验证码发送次数已达上限（8次），请明日再试", 0

            if norm_ip:
                ip_cnt = int(
                    conn.execute(
                        "SELECT COUNT(*) AS c FROM email_verify_codes WHERE client_ip = ? AND created_at >= ?",
                        (norm_ip, day_start_s),
                    ).fetchone()["c"]
                )
                if ip_cnt >= 20:
                    return False, "", "当前 IP 今日验证码发送次数已达上限（20次），请明日再试", 0

            # Idempotent code reuse: if an unused, non-locked code from the last 10 min still has >=3 min left,
            # reuse the exact same 6-digit code and extend validity to now + 15 min (900s), so delayed QQ mails
            # and resent mails carry the exact same code.
            reusable_row = conn.execute(
                """
                SELECT id, code_cipher FROM email_verify_codes
                WHERE email = ? AND purpose = ?
                  AND (used_at IS NULL OR used_at = '')
                  AND attempts < 5
                  AND created_at >= ?
                  AND expires_at >= ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (norm_email, norm_purpose, recent_cutoff_s, reuse_min_exp_s),
            ).fetchone()
            code_plain = ""
            if reusable_row is not None:
                dec_code = self._decrypt_secret(str(reusable_row["code_cipher"] or "")).strip()
                if len(dec_code) == 6 and dec_code.isdigit():
                    code_plain = dec_code
                    conn.execute(
                        "UPDATE email_verify_codes SET expires_at = ? WHERE id = ?",
                        (exp_s, int(reusable_row["id"])),
                    )
            if not code_plain:
                code_plain = f"{secrets.randbelow(1_000_000):06d}"

            code_hash = self._hash_email_code(norm_email, norm_purpose, code_plain)
            code_cipher = self._encrypt_secret(code_plain)
            cur = conn.execute(
                """
                INSERT INTO email_verify_codes (
                    email, purpose, code_hash, code_cipher, expires_at,
                    used_at, attempts, delivery_status, delivery_note, client_ip, created_at
                ) VALUES (?, ?, ?, ?, ?, '', 0, 'pending', '', ?, ?)
                """,
                (norm_email, norm_purpose, code_hash, code_cipher, exp_s, norm_ip, now_s),
            )
            row_id = int(cur.lastrowid or 0)
            conn.commit()
        return True, code_plain, "", row_id

    def mark_email_code_delivery(self, code_id: int, status: str, note: str = "") -> None:
        st = (status or "pending").strip().lower()[:32] or "pending"
        nt = str(note or "").strip()[:300]
        with self._lock, self._connect() as conn:
            conn.execute(
                "UPDATE email_verify_codes SET delivery_status = ?, delivery_note = ? WHERE id = ?",
                (st, nt, int(code_id)),
            )
            conn.commit()

    def _verify_and_consume_email_code_unlocked(
        self,
        conn: sqlite3.Connection,
        *,
        email: str,
        purpose: str,
        code: str,
    ) -> tuple[bool, str]:
        norm_email = self._normalize_email(email)
        norm_purpose = (purpose or "").strip().lower()
        norm_code = (code or "").strip()
        if not norm_email or not norm_code:
            return False, "请输入 6 位邮箱验证码"

        now_s = _utc_now()
        active_rows = conn.execute(
            """
            SELECT * FROM email_verify_codes
            WHERE email = ? AND purpose = ?
              AND (used_at IS NULL OR used_at = '')
              AND expires_at >= ?
            ORDER BY id DESC
            LIMIT 5
            """,
            (norm_email, norm_purpose, now_s),
        ).fetchall()

        if not active_rows:
            latest_row = conn.execute(
                """
                SELECT * FROM email_verify_codes
                WHERE email = ? AND purpose = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (norm_email, norm_purpose),
            ).fetchone()
            if latest_row is None:
                return False, "验证码不存在，请先获取邮箱验证码"
            if str(latest_row["used_at"] or "").strip():
                return False, "验证码已使用，请重新获取"
            return False, "验证码已过期，请重新获取"

        usable_rows = [r for r in active_rows if int(r["attempts"] or 0) < 5]
        if not usable_rows:
            return False, "验证码错误次数过多已作废，请重新获取"

        expected_hash = self._hash_email_code(norm_email, norm_purpose, norm_code)
        matched_row = None
        for r in usable_rows:
            if secrets.compare_digest(expected_hash, str(r["code_hash"] or "")):
                matched_row = r
                break

        if matched_row is None:
            new_att = max(int(r["attempts"] or 0) for r in usable_rows) + 1
            conn.executemany(
                "UPDATE email_verify_codes SET attempts = ? WHERE id = ?",
                [(new_att, int(r["id"])) for r in usable_rows],
            )
            if new_att >= 5:
                return False, "验证码错误已达 5 次上限，当前验证码已作废，请重新获取"
            return False, f"邮箱验证码错误（还可重试 {5 - new_att} 次）"

        # Mark all pending unused codes for this email+purpose as consumed
        conn.execute(
            """
            UPDATE email_verify_codes
            SET used_at = ?
            WHERE email = ? AND purpose = ?
              AND (used_at IS NULL OR used_at = '')
            """,
            (now_s, norm_email, norm_purpose),
        )
        return True, ""

    def verify_and_consume_email_code(self, *, email: str, purpose: str, code: str) -> tuple[bool, str]:
        with self._lock, self._connect() as conn:
            ok, err = self._verify_and_consume_email_code_unlocked(conn, email=email, purpose=purpose, code=code)
            conn.commit()
            return ok, err

    def list_recent_email_codes_admin(self, limit: int = 30) -> list[dict[str, Any]]:
        lim = max(1, min(int(limit), 200))
        now_s = _utc_now()
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM email_verify_codes ORDER BY id DESC LIMIT ?",
                (lim,),
            ).fetchall()
        out: list[dict[str, Any]] = []
        for r in rows:
            used_at = str(r["used_at"] or "")
            expires_at = str(r["expires_at"] or "")
            attempts = int(r["attempts"] or 0)
            is_used = bool(used_at.strip())
            is_locked = (not is_used) and attempts >= 5
            is_expired = (not is_used) and (not is_locked) and (expires_at < now_s)
            if is_used:
                v_status = "used"
            elif is_locked:
                v_status = "locked"
            elif is_expired:
                v_status = "expired"
            else:
                v_status = "pending"
            out.append({
                "id": int(r["id"]),
                "email": str(r["email"] or ""),
                "purpose": str(r["purpose"] or ""),
                "code_plain": self._decrypt_secret(str(r["code_cipher"] or "")),
                "expires_at": expires_at,
                "used_at": used_at,
                "attempts": attempts,
                "delivery_status": str(r["delivery_status"] or "pending"),
                "delivery_note": str(r["delivery_note"] or ""),
                "client_ip": str(r["client_ip"] or ""),
                "created_at": str(r["created_at"] or ""),
                "is_used": is_used,
                "is_expired": is_expired,
                "is_locked": is_locked,
                "verify_status": v_status,
            })
        return out

    def _format_user_public(self, row: sqlite3.Row | dict[str, Any], *, include_full_key: bool = True) -> dict[str, Any]:
        today_str = self._utc8_today()
        row_date = str(row["today_date"] or "")
        today_used = int(row["today_used"] or 0) if row_date == today_str else 0
        pk = str(row["personal_key"] or "")
        keys = row.keys() if hasattr(row, "keys") else ()
        email_val = str(row["email"] or "") if "email" in keys else ""
        email_ver = bool(int(row["email_verified"] or 0)) if "email_verified" in keys else False
        out = {
            "id": int(row["id"]),
            "username": str(row["username"]),
            "display_name": str(row["display_name"] or row["username"]),
            "email": email_val,
            "email_verified": email_ver,
            "role": str(row["role"] or "free"),
            "kb_access": int(row["kb_access"] or 0),
            "daily_limit": int(row["daily_limit"] if row["daily_limit"] is not None else 20),
            "today_used": today_used,
            "status": str(row["status"] or "active"),
            "personal_key_masked": self._mask_personal_key(pk),
            "invite_code_used": str(row["invite_code_used"] or ""),
            "created_at": str(row["created_at"] or ""),
        }
        if include_full_key:
            out["personal_key"] = pk
        return out

    def get_allow_open_registration(self) -> bool:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT value FROM settings WHERE key = 'allow_open_registration'").fetchone()
            if row is None:
                return False
            try:
                return bool(json.loads(row["value"]))
            except Exception:
                return str(row["value"]).strip().lower() in ("true", "1", "yes")

    def set_allow_open_registration(self, enabled: bool) -> bool:
        val = bool(enabled)
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('allow_open_registration', ?)",
                (json.dumps(val),),
            )
            conn.commit()
        return val

    def _create_session_unlocked(self, conn: sqlite3.Connection, user_id: int, client_ip: str = "", ttl_days: int = 30) -> str:
        tok = secrets.token_urlsafe(32)
        now_dt = datetime.now(timezone.utc)
        now_s = now_dt.strftime("%Y-%m-%d %H:%M:%S UTC")
        exp_s = (now_dt + timedelta(days=ttl_days)).strftime("%Y-%m-%d %H:%M:%S UTC")
        conn.execute(
            """
            INSERT INTO user_sessions (session_token, user_id, created_at, expires_at, last_seen_at, client_ip)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (tok, int(user_id), now_s, exp_s, now_s, (client_ip or "")[:64]),
        )
        return tok

    def register_user(
        self,
        *,
        username: str,
        password: str,
        display_name: str = "",
        invite_code: str = "",
        email: str = "",
        email_code: str = "",
        client_ip: str = "",
    ) -> tuple[str, dict[str, Any]]:
        uname = (username or "").strip().lower()
        if not self._USERNAME_RE.match(uname):
            raise ValueError("用户名需为 3~32 位小写字母、数字或 _ . -")
        inv = (invite_code or "").strip()
        if not inv:
            raise ValueError("请填写有效的内测邀请码")
        ok_i, msg_i, _ = self.validate_invite_code(inv)
        if not ok_i:
            raise ValueError(f"邀请码无效：{msg_i}")

        pwd = str(password or "")
        if len(pwd) < 6 or len(pwd) > 128:
            raise ValueError("密码长度需在 6~128 位之间")

        norm_email = self._normalize_email(email)
        if norm_email:
            if not self._is_valid_email(norm_email):
                raise ValueError("请输入有效的电子邮箱地址")
            suggested_email = self.detect_email_domain_typo(norm_email)
            if suggested_email:
                raise ValueError(f"邮箱域名疑似拼写错误，您是否想输入 {suggested_email}？")

        dname = (display_name or "").strip()[:40] or uname
        role = "pro"
        kb_access = 1
        daily_limit = 200
        default_inv_lc = (os.getenv("ZFILM_DEFAULT_INVITE_CODE", "ZFILM2026_DEV") or "ZFILM2026_DEV").strip().lower()
        inv_used = inv.lower() if inv.lower() == default_inv_lc else inv

        pwd_hash = self._hash_password(pwd)
        pwd_cipher = self._encrypt_secret(pwd)
        pk = self._generate_personal_key()
        now_s = _utc_now()
        today_str = self._utc8_today()

        with self._lock, self._connect() as conn:
            exists = conn.execute("SELECT id FROM users WHERE username = ?", (uname,)).fetchone()
            if exists is not None:
                raise FileExistsError("该用户名已被注册")

            email_cfg_raw = self._load_email_settings_raw_unlocked(conn)
            require_ev = bool(email_cfg_raw.get("require_email_verification", True))
            if require_ev and not norm_email:
                raise ValueError("请输入有效的电子邮箱地址")

            if norm_email:
                email_exists = conn.execute(
                    "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' LIMIT 1",
                    (norm_email,),
                ).fetchone()
                if email_exists is not None:
                    raise FileExistsError("该邮箱已被注册，请直接登录或更换其他邮箱")

            if require_ev:
                ok_c, err_c = self._verify_and_consume_email_code_unlocked(
                    conn,
                    email=norm_email,
                    purpose="register",
                    code=email_code,
                )
                if not ok_c:
                    conn.commit()
                    raise ValueError(err_c)

            email_verified_flag = 1 if (require_ev and norm_email) else 0
            cur = conn.execute(
                """
                INSERT INTO users (
                    username, display_name, password_hash, password_cipher, email, email_verified,
                    role, kb_access, daily_limit, today_date, today_used, total_used, status,
                    personal_key, invite_code_used, created_at, last_login_at, note
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'active', ?, ?, ?, ?, '')
                """,
                (
                    uname,
                    dname,
                    pwd_hash,
                    pwd_cipher,
                    norm_email,
                    email_verified_flag,
                    role,
                    kb_access,
                    daily_limit,
                    today_str,
                    pk,
                    inv_used,
                    now_s,
                    now_s,
                ),
            )
            uid = int(cur.lastrowid)
            sess_tok = self._create_session_unlocked(conn, uid, client_ip=client_ip)
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            conn.commit()
        if inv_used:
            self.record_invite_usage(inv_used)
        return sess_tok, self._format_user_public(row, include_full_key=True)

    def login_user(self, *, username: str, password: str, client_ip: str = "") -> tuple[str, dict[str, Any]]:
        ident = (username or "").strip().lower()
        pwd = str(password or "")
        if not ident or not pwd:
            raise ValueError("请输入用户名/邮箱和密码")
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT * FROM users
                WHERE username = ?
                   OR (email != '' AND LOWER(email) = ?)
                LIMIT 1
                """,
                (ident, ident),
            ).fetchone()
            if row is None or not self._verify_password(pwd, str(row["password_hash"] or "")):
                raise ValueError("用户名/邮箱或密码错误")
            if str(row["status"] or "active") != "active":
                raise PermissionError("该账号已被管理员禁用")
            now_s = _utc_now()
            existing_cipher = str(row["password_cipher"] or "").strip() if "password_cipher" in row.keys() else ""
            if not existing_cipher:
                conn.execute(
                    "UPDATE users SET last_login_at = ?, password_cipher = ? WHERE id = ?",
                    (now_s, self._encrypt_secret(pwd), int(row["id"])),
                )
            else:
                conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_s, int(row["id"])))
            sess_tok = self._create_session_unlocked(conn, int(row["id"]), client_ip=client_ip)
            row2 = conn.execute("SELECT * FROM users WHERE id = ?", (int(row["id"]),)).fetchone()
            conn.commit()
        return sess_tok, self._format_user_public(row2, include_full_key=True)

    def bind_user_email(
        self,
        *,
        user_id: int,
        email: str,
        email_code: str,
    ) -> tuple[dict[str, Any] | None, str | None]:
        norm_email = self._normalize_email(email)
        if not self._is_valid_email(norm_email):
            return None, "请输入有效的电子邮箱地址"
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            if row is None:
                return None, "用户不存在"
            if str(row["status"] or "active") != "active":
                return None, "该账号已被管理员禁用"
            dup = conn.execute(
                "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' AND id != ? LIMIT 1",
                (norm_email, int(user_id)),
            ).fetchone()
            if dup is not None:
                return None, "该邮箱已被其他账号绑定"

            ok_c, err_c = self._verify_and_consume_email_code_unlocked(
                conn,
                email=norm_email,
                purpose="bind",
                code=email_code,
            )
            if not ok_c:
                conn.commit()
                return None, err_c

            conn.execute(
                "UPDATE users SET email = ?, email_verified = 1 WHERE id = ?",
                (norm_email, int(user_id)),
            )
            row2 = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            conn.commit()
        return self._format_user_public(row2, include_full_key=True), None

    def validate_session(self, session_token: str) -> dict[str, Any] | None:
        tok = (session_token or "").strip()
        if not tok:
            return None
        now_s = _utc_now()
        today_str = self._utc8_today()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT u.*, s.expires_at
                FROM user_sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.session_token = ?
                """,
                (tok,),
            ).fetchone()
            if row is None:
                return None
            if str(row["expires_at"] or "") < now_s:
                conn.execute("DELETE FROM user_sessions WHERE session_token = ?", (tok,))
                conn.commit()
                return None
            if str(row["status"] or "active") != "active":
                return None
            if str(row["today_date"] or "") != today_str:
                conn.execute(
                    "UPDATE users SET today_date = ?, today_used = 0, last_active_at = ? WHERE id = ?",
                    (today_str, now_s, int(row["id"])),
                )
                conn.execute("UPDATE user_sessions SET last_seen_at = ? WHERE session_token = ?", (now_s, tok))
                conn.commit()
                row = conn.execute("SELECT * FROM users WHERE id = ?", (int(row["id"]),)).fetchone()
            else:
                conn.execute("UPDATE users SET last_active_at = ? WHERE id = ?", (now_s, int(row["id"])))
                conn.execute("UPDATE user_sessions SET last_seen_at = ? WHERE session_token = ?", (now_s, tok))
                conn.commit()
            return self._format_user_public(row, include_full_key=True)

    def logout_session(self, session_token: str) -> None:
        tok = (session_token or "").strip()
        if not tok:
            return
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM user_sessions WHERE session_token = ?", (tok,))
            conn.commit()

    # ------------------------------------------------------------------
    # Admin Account Login, Persistent SQLite Sessions (`zf_adm_*`) & IP Rate Limit
    # ------------------------------------------------------------------
    ADMIN_SESSION_TTL_SEC = 604800  # 7 days
    ADMIN_LOGIN_WINDOW_SEC = 600.0  # 10 minutes
    ADMIN_LOGIN_MAX_FAILURES = 5

    @staticmethod
    def _format_admin_profile(row: sqlite3.Row) -> dict[str, Any]:
        r_keys = row.keys() if hasattr(row, "keys") else ()
        uname = str(row["username"] or "")
        disp = str(row["display_name"] or uname) if "display_name" in r_keys else uname
        email_v = str(row["email"] or "") if "email" in r_keys else ""
        return {
            "id": int(row["id"]),
            "username": uname,
            "nickname": disp,
            "display_name": disp,
            "email": email_v,
            "role": str(row["role"] or "free").strip().lower(),
            "status": str(row["status"] or "active").strip().lower(),
        }

    def admin_login(
        self,
        *,
        username: str,
        password: str,
        client_ip: str = "",
        user_agent: str = "",
    ) -> dict[str, Any]:
        ip = (client_ip or "unknown").strip()[:120] or "unknown"
        ident = (username or "").strip().lstrip("@").strip().lower()
        pwd = str(password or "")
        now_ep = time.time()
        cutoff_ep = now_ep - self.ADMIN_LOGIN_WINDOW_SEC
        now_s = _utc_now()

        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM admin_login_attempts WHERE ts_epoch < ?", (cutoff_ep,))
            fail_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM admin_login_attempts WHERE client_ip = ? AND ts_epoch >= ?",
                (ip, cutoff_ep),
            ).fetchone()
            fail_cnt = int(fail_row["cnt"]) if fail_row else 0
            if fail_cnt >= self.ADMIN_LOGIN_MAX_FAILURES:
                conn.commit()
                return {
                    "ok": False,
                    "status_code": 429,
                    "detail": "登录失败次数过多，请 10 分钟后再试",
                }

            if not ident or not pwd:
                conn.execute(
                    "INSERT INTO admin_login_attempts (client_ip, username, ts_epoch) VALUES (?, ?, ?)",
                    (ip, ident[:80], now_ep),
                )
                conn.commit()
                return {
                    "ok": False,
                    "status_code": 401,
                    "detail": "管理员账号或密码错误",
                }

            row = conn.execute(
                """
                SELECT * FROM users
                WHERE LOWER(username) = ?
                   OR (email != '' AND LOWER(email) = ?)
                LIMIT 1
                """,
                (ident, ident),
            ).fetchone()
            if row is None or not self._verify_password(pwd, str(row["password_hash"] or "")):
                conn.execute(
                    "INSERT INTO admin_login_attempts (client_ip, username, ts_epoch) VALUES (?, ?, ?)",
                    (ip, ident[:80], now_ep),
                )
                conn.commit()
                return {
                    "ok": False,
                    "status_code": 401,
                    "detail": "管理员账号或密码错误",
                }

            role_val = str(row["role"] or "free").strip().lower()
            status_val = str(row["status"] or "active").strip().lower()
            if status_val != "active" or role_val != "admin":
                conn.execute(
                    "INSERT INTO admin_login_attempts (client_ip, username, ts_epoch) VALUES (?, ?, ?)",
                    (ip, ident[:80], now_ep),
                )
                conn.commit()
                return {
                    "ok": False,
                    "status_code": 403,
                    "detail": "权限不足：仅限管理员（Admin）账号进入后台",
                }

            # Successful admin authentication: reset IP failure counter & issue persistent 7d session
            conn.execute("DELETE FROM admin_login_attempts WHERE client_ip = ?", (ip,))
            conn.execute("DELETE FROM admin_sessions WHERE expires_at < ? OR revoked != 0", (now_s,))
            uid = int(row["id"])
            conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_s, uid))
            adm_tok = f"zf_adm_{secrets.token_hex(32)}"
            exp_dt = datetime.now(timezone.utc) + timedelta(seconds=self.ADMIN_SESSION_TTL_SEC)
            exp_s = exp_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
            conn.execute(
                """
                INSERT INTO admin_sessions (session_token, user_id, created_at, expires_at, last_seen_at, client_ip, user_agent, revoked)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0)
                """,
                (adm_tok, uid, now_s, exp_s, now_s, ip, (user_agent or "")[:240]),
            )
            row2 = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            conn.commit()

        return {
            "ok": True,
            "status_code": 200,
            "token": adm_tok,
            "expires_at": exp_s,
            "admin": self._format_admin_profile(row2 or row),
        }

    def validate_admin_session(self, session_token: str) -> dict[str, Any] | None:
        tok = (session_token or "").strip()
        if not tok.startswith("zf_adm_") or len(tok) < 20:
            return None
        now_s = _utc_now()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                """
                SELECT u.*, s.expires_at AS adm_expires_at, s.last_seen_at AS adm_last_seen_at, s.revoked AS adm_revoked
                FROM admin_sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.session_token = ?
                """,
                (tok,),
            ).fetchone()
            if row is None:
                return None
            if int(row["adm_revoked"] or 0) != 0 or str(row["adm_expires_at"] or "") < now_s:
                conn.execute("DELETE FROM admin_sessions WHERE session_token = ?", (tok,))
                conn.commit()
                return None
            if str(row["status"] or "active").strip().lower() != "active" or str(row["role"] or "free").strip().lower() != "admin":
                conn.execute("UPDATE admin_sessions SET revoked = 1 WHERE session_token = ?", (tok,))
                conn.commit()
                return None
            if str(row["adm_last_seen_at"] or "")[:16] != now_s[:16]:
                conn.execute("UPDATE admin_sessions SET last_seen_at = ? WHERE session_token = ?", (now_s, tok))
                conn.commit()
            return {
                "admin": self._format_admin_profile(row),
                "expires_at": str(row["adm_expires_at"] or ""),
                "session_token": tok,
            }

    def revoke_admin_session(self, session_token: str) -> bool:
        tok = (session_token or "").strip()
        if not tok:
            return False
        with self._lock, self._connect() as conn:
            cur = conn.execute("UPDATE admin_sessions SET revoked = 1 WHERE session_token = ?", (tok,))
            conn.commit()
            return cur.rowcount > 0

    def redeem_invite_for_user(self, user_id: int, invite_code: str) -> dict[str, Any]:
        inv = (invite_code or "").strip()
        if not inv:
            raise ValueError("请输入邀请码")
        ok_i, msg_i, _ = self.validate_invite_code(inv)
        if not ok_i:
            raise ValueError(f"邀请码无效：{msg_i}")
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            if row is None:
                raise ValueError("用户不存在")
            cur_role = str(row["role"] or "free")
            new_role = cur_role if cur_role == "admin" else "pro"
            cur_lim = int(row["daily_limit"] if row["daily_limit"] is not None else 20)
            new_lim = cur_lim if cur_lim < 0 else max(200, cur_lim)
            conn.execute(
                """
                UPDATE users
                SET role = ?, kb_access = 1, daily_limit = ?, invite_code_used = ?
                WHERE id = ?
                """,
                (new_role, new_lim, inv, int(user_id)),
            )
            row2 = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            conn.commit()
        self.record_invite_usage(inv)
        return self._format_user_public(row2, include_full_key=True)

    def rotate_user_personal_key(self, user_id: int) -> dict[str, Any]:
        new_key = self._generate_personal_key()
        with self._lock, self._connect() as conn:
            cur = conn.execute("UPDATE users SET personal_key = ? WHERE id = ?", (new_key, int(user_id)))
            if cur.rowcount == 0:
                raise ValueError("用户不存在")
            row = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            conn.commit()
        return self._format_user_public(row, include_full_key=True)

    def validate_user_personal_key(self, token: str) -> tuple[bool, str, str, dict[str, Any] | None]:
        t = (token or "").strip()
        if not t or not t.startswith("zf_u_"):
            return False, "Invalid ZFilm API key", "", None
        today_str = self._utc8_today()
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE personal_key = ?", (t,)).fetchone()
            if row is None:
                return False, "Invalid ZFilm personal API key", "", None
            if str(row["status"] or "active") != "active":
                return False, "账号已被管理员禁用", "", None
            now_s = _utc_now()
            if str(row["today_date"] or "") != today_str:
                conn.execute(
                    "UPDATE users SET today_date = ?, today_used = 0, last_active_at = ? WHERE id = ?",
                    (today_str, now_s, int(row["id"])),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM users WHERE id = ?", (int(row["id"]),)).fetchone()
            else:
                conn.execute("UPDATE users SET last_active_at = ? WHERE id = ?", (now_s, int(row["id"])))
                conn.commit()
            u = self._format_user_public(row, include_full_key=True)
            return True, u["display_name"], f"user:{u['username']}", u

    def check_and_consume_user_daily_limit(self, user_id: int, *, consume: bool = True) -> tuple[bool, str, int, int]:
        today_str = self._utc8_today()
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            if row is None:
                return False, "用户不存在", 0, 0
            if str(row["status"] or "active") != "active":
                return False, "账号已被管理员禁用", 0, 0
            role = str(row["role"] or "free")
            dlim = int(row["daily_limit"] if row["daily_limit"] is not None else 20)
            t_used = int(row["today_used"] or 0) if str(row["today_date"] or "") == today_str else 0
            if role != "admin" and dlim >= 0 and t_used >= dlim:
                return (
                    False,
                    f"今日调用次数已达上限 ({t_used}/{dlim})，请明日再试或在账号面板兑换邀请码升级 Pro",
                    t_used,
                    dlim,
                )
            if consume:
                new_t_used = t_used + 1
                conn.execute(
                    """
                    UPDATE users
                    SET today_date = ?, today_used = ?, total_used = total_used + 1
                    WHERE id = ?
                    """,
                    (today_str, new_t_used, int(user_id)),
                )
                conn.commit()
                return True, "ok", new_t_used, dlim
            return True, "ok", t_used, dlim

    def list_users_admin(self, query: str = "") -> dict[str, Any]:
        q = (query or "").strip().lower()
        today_str = self._utc8_today()
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM users ORDER BY id DESC").fetchall()
            cost_rows = conn.execute(
                """
                SELECT LOWER(source) AS src_low,
                       COALESCE(SUM(cost_usd), 0.0) AS sum_cost,
                       COUNT(*) AS log_cnt,
                       MAX(ts_utc) AS latest_log_ts
                FROM request_logs
                WHERE source LIKE 'user:%'
                GROUP BY LOWER(source)
                """
            ).fetchall()
            cost_map = {
                str(r["src_low"]): (
                    round(float(r["sum_cost"] or 0.0), 6),
                    int(r["log_cnt"] or 0),
                    str(r["latest_log_ts"] or ""),
                )
                for r in cost_rows
            }
            sess_rows = conn.execute(
                """
                SELECT user_id, MAX(last_seen_at) AS latest_seen
                FROM user_sessions
                GROUP BY user_id
                """
            ).fetchall()
            sess_seen_map = {int(r["user_id"]): str(r["latest_seen"] or "") for r in sess_rows}
            reg_row = conn.execute("SELECT value FROM settings WHERE key = 'allow_open_registration'").fetchone()
            allow_reg = False
            if reg_row is not None:
                try:
                    allow_reg = bool(json.loads(reg_row["value"]))
                except Exception:
                    allow_reg = False

        summary = {"total": len(rows), "pro": 0, "free": 0, "admin": 0, "disabled": 0}
        users_out: list[dict[str, Any]] = []
        for r in rows:
            role = str(r["role"] or "free")
            st = str(r["status"] or "active")
            if st != "active":
                summary["disabled"] += 1
            if role in ("pro", "free", "admin"):
                summary[role] += 1

            uname = str(r["username"])
            dname = str(r["display_name"] or uname)
            note = str(r["note"] or "")
            inv_u = str(r["invite_code_used"] or "")
            pk_raw = str(r["personal_key"] or "")
            r_keys = r.keys() if hasattr(r, "keys") else ()
            email_val = str(r["email"] or "") if "email" in r_keys else ""
            email_ver = bool(int(r["email_verified"] or 0)) if "email_verified" in r_keys else False
            pwd_cipher = str(r["password_cipher"] or "") if "password_cipher" in r_keys else ""
            pwd_plain = self._decrypt_secret(pwd_cipher) if pwd_cipher else ""

            if q and (
                q not in uname.lower()
                and q not in dname.lower()
                and q not in email_val.lower()
                and q not in pk_raw.lower()
                and q not in note.lower()
                and q not in inv_u.lower()
                and q not in role.lower()
            ):
                continue

            cost_usd, log_cnt, latest_log_ts = cost_map.get(f"user:{uname.lower()}", (0.0, 0, ""))
            t_used = int(r["today_used"] or 0) if str(r["today_date"] or "") == today_str else 0
            tot_used = max(int(r["total_used"] or 0), log_cnt)
            created_str = str(r["created_at"] or "")
            last_login_str = str(r["last_login_at"] or "")
            last_active_col = str(r["last_active_at"] or "") if "last_active_at" in r_keys else ""
            latest_sess_str = sess_seen_map.get(int(r["id"]), "")

            # Compute true real-time latest activity across users.last_active_at, last_login_at, request_logs, sessions, created_at
            best_ts = 0
            best_str = ""
            for cand_s in (last_active_col, latest_log_ts, last_login_str, latest_sess_str, created_str):
                ep = self._parse_ts_to_epoch(cand_s)
                if ep > best_ts:
                    best_ts = ep
                    best_str = cand_s.strip()
            if not best_str:
                best_str = last_active_col or latest_log_ts or last_login_str or created_str

            users_out.append({
                "id": int(r["id"]),
                "username": uname,
                "display_name": dname,
                "email": email_val,
                "email_verified": email_ver,
                "password_plain": pwd_plain,
                "has_saved_password": bool(pwd_plain),
                "role": role,
                "kb_access": int(r["kb_access"] or 0),
                "kb_enabled": bool(int(r["kb_access"] or 0)),
                "daily_limit": int(r["daily_limit"] if r["daily_limit"] is not None else 20),
                "daily_quota": int(r["daily_limit"] if r["daily_limit"] is not None else 20),
                "today_used": t_used,
                "total_used": tot_used,
                "total_cost_usd": cost_usd,
                "status": st,
                "enabled": st == "active",
                "personal_key": pk_raw,
                "personal_key_masked": self._mask_personal_key(pk_raw),
                "invite_code_used": inv_u,
                "created_at": created_str,
                "last_login_at": last_login_str,
                "last_active_at": best_str,
                "last_active_ts": best_ts,
                "note": note,
            })

        return {
            "ok": True,
            "allow_open_registration": allow_reg,
            "summary": summary,
            "users": users_out,
        }

    def admin_update_user(self, user_id: int, patch: dict[str, Any]) -> tuple[dict[str, Any], str | None]:
        body = patch if isinstance(patch, dict) else {}
        new_personal_key: str | None = None
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (int(user_id),)).fetchone()
            if row is None:
                raise ValueError(f"用户 #{user_id} 不存在")

            role = str(body["role"]).strip().lower() if body.get("role") is not None else str(row["role"] or "free")
            if role not in ("free", "pro", "admin"):
                raise ValueError("role 必须为 free | pro | admin")

            if body.get("kb_access") is not None:
                kb_access = int(bool(body["kb_access"]))
            elif body.get("kb_enabled") is not None:
                kb_access = int(bool(body["kb_enabled"]))
            else:
                kb_access = int(row["kb_access"] or 0)

            if body.get("daily_limit") is not None:
                daily_limit = int(body["daily_limit"])
            elif body.get("daily_quota") is not None:
                daily_limit = int(body["daily_quota"])
            else:
                daily_limit = int(row["daily_limit"] if row["daily_limit"] is not None else 20)

            if body.get("status") is not None:
                status = str(body["status"]).strip().lower()
            elif body.get("enabled") is not None:
                status = "active" if bool(body["enabled"]) else "disabled"
            else:
                status = str(row["status"] or "active")
            if status not in ("active", "disabled"):
                raise ValueError("status 必须为 active | disabled")

            # Prevent locking out the last active admin account
            was_active_admin = (
                str(row["role"] or "free").strip().lower() == "admin"
                and str(row["status"] or "active").strip().lower() == "active"
            )
            will_be_active_admin = (role == "admin" and status == "active")
            if was_active_admin and not will_be_active_admin:
                other_adm = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM users WHERE LOWER(role) = 'admin' AND LOWER(status) = 'active' AND id != ?",
                    (int(user_id),),
                ).fetchone()
                if not other_adm or int(other_adm["cnt"] or 0) <= 0:
                    raise ValueError("系统至少需保留一名启用状态的管理员（Admin）账号，禁止降权或禁用最后一位管理员")

            display_name = (
                (str(body["display_name"]).strip()[:64] or str(row["username"]))
                if body.get("display_name") is not None
                else str(row["display_name"] or row["username"])
            )
            note = str(body["note"])[:200] if body.get("note") is not None else str(row["note"] or "")

            pk = str(row["personal_key"] or "")
            if body.get("rotate_key") or body.get("rotate_api_key") or body.get("rotate_personal_key"):
                new_personal_key = self._generate_personal_key()
                pk = new_personal_key

            r_keys = row.keys() if hasattr(row, "keys") else ()
            email_val = str(row["email"] or "") if "email" in r_keys else ""
            email_verified = int(row["email_verified"] or 0) if "email_verified" in r_keys else 0
            if "email" in body and body.get("email") is not None:
                new_email = self._normalize_email(str(body.get("email") or ""))
                if new_email:
                    if not self._is_valid_email(new_email):
                        raise ValueError("请输入有效的电子邮箱地址")
                    dup = conn.execute(
                        "SELECT id FROM users WHERE LOWER(email) = ? AND email != '' AND id != ? LIMIT 1",
                        (new_email, int(user_id)),
                    ).fetchone()
                    if dup is not None:
                        raise ValueError("该邮箱已被其他用户绑定")
                    email_val = new_email
                    if "email_verified" not in body or body.get("email_verified") is None:
                        email_verified = 1
                else:
                    email_val = ""
                    email_verified = 0
            if "email_verified" in body and body.get("email_verified") is not None:
                email_verified = 1 if (bool(body["email_verified"]) and bool(email_val)) else 0

            pwd_hash = str(row["password_hash"] or "")
            pwd_cipher = str(row["password_cipher"] or "") if "password_cipher" in r_keys else ""
            invalidate_sessions = status != "active"
            raw_new_pwd = body.get("new_password")
            if raw_new_pwd is None or str(raw_new_pwd).strip() == "":
                raw_new_pwd = body.get("reset_password")
            if raw_new_pwd is None or str(raw_new_pwd).strip() == "":
                raw_new_pwd = body.get("password")
            if raw_new_pwd is not None and str(raw_new_pwd).strip() != "":
                new_pwd = str(raw_new_pwd)
                if len(new_pwd) < 6 or len(new_pwd) > 128:
                    raise ValueError("密码长度需在 6~128 位之间")
                pwd_hash = self._hash_password(new_pwd)
                pwd_cipher = self._encrypt_secret(new_pwd)
                invalidate_sessions = True

            conn.execute(
                """
                UPDATE users
                SET display_name = ?, role = ?, kb_access = ?, daily_limit = ?, status = ?, note = ?,
                    personal_key = ?, password_hash = ?, password_cipher = ?,
                    email = ?, email_verified = ?
                WHERE id = ?
                """,
                (
                    display_name,
                    role,
                    kb_access,
                    daily_limit,
                    status,
                    note,
                    pk,
                    pwd_hash,
                    pwd_cipher,
                    email_val,
                    email_verified,
                    int(user_id),
                ),
            )
            if invalidate_sessions:
                conn.execute("DELETE FROM user_sessions WHERE user_id = ?", (int(user_id),))
            if invalidate_sessions or role != "admin" or status != "active":
                conn.execute("UPDATE admin_sessions SET revoked = 1 WHERE user_id = ?", (int(user_id),))
            conn.commit()

        # Fetch enriched admin user record
        all_u = self.list_users_admin()
        updated_u = next((u for u in all_u["users"] if u["id"] == int(user_id)), None)
        if updated_u is None:
            raise ValueError(f"用户 #{user_id} 不存在")
        return updated_u, new_personal_key

    def get_first_enabled_invite_code(self) -> str:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT code FROM invite_codes WHERE enabled = 1 ORDER BY created_at ASC LIMIT 1").fetchone()
            return str(row["code"]) if row else ""

    def get_first_enabled_api_key(self) -> str:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT api_key FROM api_keys WHERE enabled = 1 ORDER BY created_at ASC LIMIT 1").fetchone()
            return str(row["api_key"]) if row else ""

    def collect_cloud_node_telemetry(
        self,
        *,
        uptime_seconds: float,
        active_requests: int = 0,
        completed_requests: int = 0,
        failed_requests: int = 0,
    ) -> dict[str, Any]:
        """Collect real standalone Linux VM memory, swap, disk, CPU load, SQLite WAL & live TTFT/tok_s telemetry."""
        ram_total_mb = ram_used_mb = swap_total_mb = swap_used_mb = 0.0
        meminfo_p = Path("/proc/meminfo")
        if meminfo_p.is_file():
            try:
                kv: dict[str, int] = {}
                for ln in meminfo_p.read_text(encoding="utf-8", errors="ignore").splitlines():
                    parts = ln.split()
                    if len(parts) >= 2 and parts[1].isdigit():
                        kv[parts[0].rstrip(":")] = int(parts[1])
                mt = kv.get("MemTotal", 0)
                ma = kv.get("MemAvailable", kv.get("MemFree", 0))
                st_tot = kv.get("SwapTotal", 0)
                st_free = kv.get("SwapFree", 0)
                ram_total_mb = round(mt / 1024.0, 1)
                ram_used_mb = round(max(0, mt - ma) / 1024.0, 1)
                swap_total_mb = round(st_tot / 1024.0, 1)
                swap_used_mb = round(max(0, st_tot - st_free) / 1024.0, 1)
            except Exception:
                pass
        elif sys.platform == "win32":
            try:
                class _MEMSTAT(ctypes.Structure):
                    _fields_ = [
                        ("dwLength", ctypes.c_ulong),
                        ("dwMemoryLoad", ctypes.c_ulong),
                        ("ullTotalPhys", ctypes.c_ulonglong),
                        ("ullAvailPhys", ctypes.c_ulonglong),
                        ("ullTotalPageFile", ctypes.c_ulonglong),
                        ("ullAvailPageFile", ctypes.c_ulonglong),
                        ("ullTotalVirtual", ctypes.c_ulonglong),
                        ("ullAvailVirtual", ctypes.c_ulonglong),
                        ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
                    ]

                ms = _MEMSTAT()
                ms.dwLength = ctypes.sizeof(_MEMSTAT)
                if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(ms)):
                    ram_total_mb = round(ms.ullTotalPhys / (1024 * 1024), 1)
                    ram_used_mb = round(max(0, ms.ullTotalPhys - ms.ullAvailPhys) / (1024 * 1024), 1)
                    swap_total_mb = round(max(0, ms.ullTotalPageFile - ms.ullTotalPhys) / (1024 * 1024), 1)
                    swap_used_mb = round(max(0, (ms.ullTotalPageFile - ms.ullAvailPageFile) - (ms.ullTotalPhys - ms.ullAvailPhys)) / (1024 * 1024), 1)
            except Exception:
                pass

        load_1m = load_5m = load_15m = 0.0
        if hasattr(os, "getloadavg"):
            try:
                l1, l5, l15 = os.getloadavg()
                load_1m, load_5m, load_15m = round(l1, 2), round(l5, 2), round(l15, 2)
            except Exception:
                pass
        cpu_cores = max(1, int(os.cpu_count() or 2))

        disk_total_gb = disk_used_gb = disk_free_gb = 0.0
        try:
            du = shutil.disk_usage(str(self.db_path.parent))
            disk_total_gb = round(du.total / (1024**3), 2)
            disk_used_gb = round(du.used / (1024**3), 2)
            disk_free_gb = round(du.free / (1024**3), 2)
        except Exception:
            pass

        journal_mode = "WAL"
        avg_ttft_ms = 0
        avg_tok_per_sec = 0.0
        db_size_mb = round(self.db_path.stat().st_size / (1024 * 1024), 2) if self.db_path.is_file() else 0.0

        with self._lock, self._connect() as conn:
            try:
                jm = conn.execute("PRAGMA journal_mode;").fetchone()
                if jm and jm[0]:
                    journal_mode = str(jm[0]).upper()
            except Exception:
                pass
            perf_rows = conn.execute(
                """
                SELECT completion_tokens, elapsed_sec, ttft_ms
                FROM request_logs
                WHERE ts_utc >= ?
                  AND endpoint IN ('/v1/chat/completions', '/web-api/chat')
                  AND status = 'ok'
                  AND http_status < 400
                  AND completion_tokens > 0
                  AND elapsed_sec > 0.1
                ORDER BY id DESC
                LIMIT 30
                """,
                (STANDALONE_CUTOVER_UTC,),
            ).fetchall()
            if perf_rows:
                ttfts = [int(r["ttft_ms"]) for r in perf_rows if int(r["ttft_ms"] or 0) > 0]
                if ttfts:
                    avg_ttft_ms = int(round(sum(ttfts) / len(ttfts)))
                tps_list = [
                    float(r["completion_tokens"]) / max(0.1, float(r["elapsed_sec"]) - (int(r["ttft_ms"] or 0) / 1000.0 * 0.5))
                    for r in perf_rows
                ]
                avg_tok_per_sec = round(sum(tps_list) / len(tps_list), 1)

        ram_pct = round((ram_used_mb * 100.0 / ram_total_mb), 1) if ram_total_mb > 0 else 0.0
        swap_pct = round((swap_used_mb * 100.0 / swap_total_mb), 1) if swap_total_mb > 0 else 0.0
        disk_pct = round((disk_used_gb * 100.0 / disk_total_gb), 1) if disk_total_gb > 0 else 0.0

        return {
            "node_label": "7×24h 独立云服务器常驻节点",
            "architecture": f"{platform.system()} {platform.machine()} · 双守护进程常驻",
            "online": True,
            "uptime_seconds": round(max(0.01, float(uptime_seconds)), 2),
            "sqlite_journal_mode": journal_mode,
            "db_size_mb": db_size_mb,
            "cpu_cores": cpu_cores,
            "load_1m": load_1m,
            "load_5m": load_5m,
            "load_15m": load_15m,
            "cpu_load_pct": round(min(100.0, (load_1m / cpu_cores) * 100.0), 1),
            "ram_used_mb": ram_used_mb,
            "ram_total_mb": ram_total_mb,
            "ram_used_pct": ram_pct,
            "swap_used_mb": swap_used_mb,
            "swap_total_mb": swap_total_mb,
            "swap_used_pct": swap_pct,
            "disk_used_gb": disk_used_gb,
            "disk_free_gb": disk_free_gb,
            "disk_total_gb": disk_total_gb,
            "disk_used_pct": disk_pct,
            "active_requests": int(active_requests),
            "completed_requests": int(completed_requests),
            "failed_requests": int(failed_requests),
            "avg_ttft_ms": avg_ttft_ms,
            "avg_ttft_sec": round(avg_ttft_ms / 1000.0, 2) if avg_ttft_ms > 0 else 0.0,
            "avg_tok_per_sec": avg_tok_per_sec,
        }

    def log_request(
        self,
        source: str,
        route: str,
        mode: str,
        batch_size: int,
        prompt_tokens: int,
        completion_tokens: int,
        elapsed_sec: float,
        status: str = "ok",
        preview: str = "",
        http_status: int = 200,
        endpoint: str = "/v1/chat/completions",
        client_ip: str = "",
        request_id: str = "",
        request_detail: Any = "",
        reasoning_detail: str = "",
        response_detail: str = "",
        error_detail: str = "",
        *,
        uncached_in_tokens: int | None = None,
        cache_write_tokens: int = 0,
        cache_read_tokens: int = 0,
        cache_ttl: str = "1h",
        ttft_ms: int = 0,
        model_tier: str = "flagship",
        model_name: str = "",
    ) -> int:
        req_str = scrub_audit_leaks(sanitize_payload_for_audit(request_detail)) if request_detail else ""
        rsn_str = scrub_audit_leaks(str(reasoning_detail or ""))[:80_000]
        rsp_str = scrub_audit_leaks(str(response_detail or ""))[:120_000]
        err_str = scrub_audit_leaks(str(error_detail or ""))[:40_000]
        raw_prev = scrub_audit_leaks(preview or err_str or req_str)
        safe_prev = (raw_prev or "").replace("\n", " ").strip()[:240]

        norm_route = "visual_asset_gen" if route == "openlux_image" else scrub_audit_leaks(route or "unknown")[:48]
        norm_mode = scrub_audit_leaks(mode or "-")[:64]
        clean_ep = (endpoint or "/")[:96]
        norm_tier = (model_tier or "flagship").strip().lower()
        if norm_tier not in _VALID_MODEL_TIERS:
            norm_tier = "flagship"
        clean_model_name = (model_name or "").strip()[:64]

        p_tok = max(0, int(prompt_tokens))
        c_tok = max(0, int(completion_tokens))
        cw_tok = max(0, int(cache_write_tokens))
        cr_tok = max(0, int(cache_read_tokens))
        u_in_tok = max(0, int(uncached_in_tokens)) if uncached_in_tokens is not None else max(0, p_tok - cw_tok - cr_tok)

        now_ts_utc = _utc_now()
        with self._lock, self._connect() as conn:
            cost_v, saved_v = self._compute_cost_with_daily_free_unlocked(
                conn,
                clean_ep=clean_ep,
                http_status=int(http_status),
                p_tok=p_tok,
                c_tok=c_tok,
                u_in_tok=u_in_tok,
                cw_tok=cw_tok,
                cr_tok=cr_tok,
                cache_ttl=cache_ttl,
                model_tier=norm_tier,
                model_name=clean_model_name,
            )
            cur = conn.execute(
                """
                INSERT INTO request_logs (
                    ts_utc, source, route, mode, batch_size, prompt_tokens, completion_tokens,
                    elapsed_sec, status, preview, http_status, endpoint, client_ip, request_id,
                    request_detail, reasoning_detail, response_detail, error_detail,
                    uncached_in_tokens, cache_write_tokens, cache_read_tokens, cached_tokens,
                    cost_usd, saved_usd, ttft_ms, cache_ttl, model_tier, model_name
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    now_ts_utc,
                    scrub_audit_leaks(source or "anonymous")[:96],
                    norm_route,
                    norm_mode,
                    int(batch_size),
                    p_tok,
                    c_tok,
                    round(float(elapsed_sec), 2),
                    (status or "ok")[:32],
                    safe_prev,
                    int(http_status),
                    clean_ep,
                    (client_ip or "")[:64],
                    (request_id or "")[:64],
                    req_str,
                    rsn_str,
                    rsp_str,
                    err_str,
                    u_in_tok,
                    cw_tok,
                    cr_tok,
                    cr_tok,
                    cost_v,
                    saved_v,
                    max(0, int(ttft_ms)),
                    str(cache_ttl or "1h")[:8],
                    norm_tier,
                    clean_model_name,
                ),
            )
            row_id = int(cur.lastrowid or 0)
            self._touch_user_activity_unlocked(conn, source=source or "", ts_utc=now_ts_utc)
            conn.execute(
                "DELETE FROM request_logs WHERE id NOT IN (SELECT id FROM request_logs ORDER BY id DESC LIMIT 10000)"
            )
            conn.commit()
            return row_id

    def upsert_sidecar_audit(
        self,
        *,
        min_id_exclusive: int,
        source: str,
        route: str,
        mode: str,
        batch_size: int,
        prompt_tokens: int,
        completion_tokens: int,
        elapsed_sec: float,
        status: str,
        preview: str,
        http_status: int,
        endpoint: str,
        client_ip: str,
        request_id: str,
        request_detail: Any,
        reasoning_detail: str,
        response_detail: str,
        error_detail: str,
        uncached_in_tokens: int | None = None,
        cache_write_tokens: int = 0,
        cache_read_tokens: int = 0,
        cache_ttl: str = "1h",
        ttft_ms: int = 0,
        model_tier: str = "flagship",
        model_name: str = "",
    ) -> int:
        """Upgrade a basic row written during this request by upstream `:8000`, or insert a new row if upstream didn't log."""
        req_str = scrub_audit_leaks(sanitize_payload_for_audit(request_detail)) if request_detail else ""
        rsn_str = scrub_audit_leaks(str(reasoning_detail or ""))[:80_000]
        rsp_str = scrub_audit_leaks(str(response_detail or ""))[:120_000]
        err_str = scrub_audit_leaks(str(error_detail or ""))[:40_000]
        safe_prev = scrub_audit_leaks(preview or err_str or req_str or "").replace("\n", " ").strip()[:240]

        norm_route = "visual_asset_gen" if route == "openlux_image" else scrub_audit_leaks(route or "")[:48]
        norm_mode = scrub_audit_leaks(mode or "")[:64]
        clean_rid = (request_id or "").strip()[:64]
        clean_ep = (endpoint or "/")[:96]
        norm_tier = (model_tier or "flagship").strip().lower()
        if norm_tier not in _VALID_MODEL_TIERS:
            norm_tier = "flagship"
        clean_model_name = (model_name or "").strip()[:64]

        p_tok = max(0, int(prompt_tokens))
        c_tok = max(0, int(completion_tokens))
        cw_tok = max(0, int(cache_write_tokens))
        cr_tok = max(0, int(cache_read_tokens))
        u_in_tok = max(0, int(uncached_in_tokens)) if uncached_in_tokens is not None else max(0, p_tok - cw_tok - cr_tok)

        with self._lock, self._connect() as conn:
            row = None
            if clean_rid:
                row = conn.execute(
                    """
                    SELECT id, source, route, mode, batch_size, prompt_tokens, completion_tokens, model_name, model_tier
                    FROM request_logs
                    WHERE request_id = ?
                    ORDER BY id DESC LIMIT 1
                    """,
                    (clean_rid,),
                ).fetchone()
            if row is None:
                row = conn.execute(
                    """
                    SELECT id, source, route, mode, batch_size, prompt_tokens, completion_tokens, model_name, model_tier
                    FROM request_logs
                    WHERE id > ?
                      AND endpoint = ?
                      AND route NOT IN (
                          'skill_download',
                          'visual_asset_gen',
                          'safety_guard',
                          'http_error',
                          'gateway_error',
                          'server_exception'
                      )
                      AND (request_detail IS NULL OR request_detail = '')
                    ORDER BY id DESC LIMIT 1
                    """,
                    (int(min_id_exclusive), clean_ep),
                ).fetchone()
            if row is not None:
                rid = int(row["id"])
                eff_model_name = clean_model_name or str(row["model_name"] or "").strip()[:64]
                eff_p_tok = int(row["prompt_tokens"] or 0) if int(row["prompt_tokens"] or 0) > 0 else p_tok
                eff_c_tok = int(row["completion_tokens"] or 0) if int(row["completion_tokens"] or 0) > 0 else c_tok
                cost_v, saved_v = self._compute_cost_with_daily_free_unlocked(
                    conn,
                    clean_ep=clean_ep,
                    http_status=int(http_status),
                    p_tok=eff_p_tok,
                    c_tok=eff_c_tok,
                    u_in_tok=u_in_tok,
                    cw_tok=cw_tok,
                    cr_tok=cr_tok,
                    cache_ttl=cache_ttl,
                    model_tier=norm_tier,
                    model_name=eff_model_name,
                    exclude_row_id=rid,
                )
                conn.execute(
                    """
                    UPDATE request_logs
                    SET route = CASE WHEN ? != '' THEN ? ELSE route END,
                        mode = CASE WHEN ? != '' THEN ? ELSE mode END,
                        status = ?,
                        preview = CASE WHEN ? != '' THEN ? ELSE preview END,
                        http_status = ?,
                        endpoint = ?,
                        client_ip = ?,
                        request_id = CASE WHEN ? != '' THEN ? ELSE request_id END,
                        request_detail = ?,
                        reasoning_detail = ?,
                        response_detail = ?,
                        error_detail = ?,
                        prompt_tokens = CASE WHEN prompt_tokens > 0 THEN prompt_tokens ELSE ? END,
                        completion_tokens = CASE WHEN completion_tokens > 0 THEN completion_tokens ELSE ? END,
                        elapsed_sec = CASE WHEN elapsed_sec > 0 THEN elapsed_sec ELSE ? END,
                        uncached_in_tokens = ?,
                        cache_write_tokens = ?,
                        cache_read_tokens = ?,
                        cached_tokens = ?,
                        cost_usd = ?,
                        saved_usd = ?,
                        ttft_ms = CASE WHEN ? > 0 THEN ? ELSE ttft_ms END,
                        cache_ttl = ?,
                        model_tier = ?,
                        model_name = CASE WHEN ? != '' THEN ? ELSE model_name END
                    WHERE id = ?
                    """,
                    (
                        norm_route,
                        norm_route,
                        norm_mode,
                        norm_mode,
                        (status or "ok")[:32],
                        safe_prev,
                        safe_prev,
                        int(http_status),
                        clean_ep,
                        (client_ip or "")[:64],
                        clean_rid,
                        clean_rid,
                        req_str,
                        rsn_str,
                        rsp_str,
                        err_str,
                        p_tok,
                        c_tok,
                        round(float(elapsed_sec), 2),
                        u_in_tok,
                        cw_tok,
                        cr_tok,
                        cr_tok,
                        cost_v,
                        saved_v,
                        max(0, int(ttft_ms)),
                        max(0, int(ttft_ms)),
                        str(cache_ttl or "1h")[:8],
                        norm_tier,
                        clean_model_name,
                        clean_model_name,
                        rid,
                    ),
                )
                self._touch_user_activity_unlocked(conn, source=source or "")
                conn.commit()
                return rid

        return self.log_request(
            source=source,
            route=norm_route or route,
            mode=norm_mode or mode,
            batch_size=batch_size,
            prompt_tokens=p_tok,
            completion_tokens=c_tok,
            elapsed_sec=elapsed_sec,
            status=status,
            preview=safe_prev,
            http_status=http_status,
            endpoint=endpoint,
            client_ip=client_ip,
            request_id=request_id,
            request_detail=req_str,
            reasoning_detail=rsn_str,
            response_detail=rsp_str,
            error_detail=err_str,
            uncached_in_tokens=u_in_tok,
            cache_write_tokens=cw_tok,
            cache_read_tokens=cr_tok,
            cache_ttl=cache_ttl,
            ttft_ms=ttft_ms,
            model_tier=norm_tier,
            model_name=clean_model_name,
        )

    def max_log_id(self) -> int:
        with self._lock, self._connect() as conn:
            r = conn.execute("SELECT COALESCE(MAX(id), 0) AS mx FROM request_logs").fetchone()
            return int(r["mx"]) if r else 0

    def _scrub_log_dict(self, d: dict[str, Any]) -> dict[str, Any]:
        out = dict(d)
        if out.get("route") in ("openlux_image", "visual_asset_gen"):
            out["route"] = "image_gen"
        for k in ("route", "mode", "preview", "source", "request_snippet", "response_snippet", "error_snippet", "request_detail", "reasoning_detail", "response_detail", "error_detail"):
            if k in out and isinstance(out[k], str) and out[k]:
                out[k] = scrub_audit_leaks(out[k])
        return out

    def list_recent_logs(
        self,
        limit: int = 100,
        status_filter: str = "all",
        route_filter: str = "all",
        query: str = "",
    ) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        sf = (status_filter or "all").lower()
        if sf == "error":
            clauses.append("(status != 'ok' OR http_status >= 400)")
        elif sf == "ok":
            clauses.append("(status = 'ok' AND http_status < 400)")

        rf = (route_filter or "all").strip()
        if rf and rf != "all":
            if rf in ("openlux_image", "visual_asset_gen", "image_gen", "asset_image"):
                clauses.append("route IN ('openlux_image', 'visual_asset_gen', 'image_gen', 'asset_image')")
            else:
                clauses.append("route = ?")
                params.append(rf)

        q = (query or "").strip()
        if q:
            like = f"%{q}%"
            clauses.append(
                "(source LIKE ? OR endpoint LIKE ? OR mode LIKE ? OR preview LIKE ? OR request_detail LIKE ? OR response_detail LIKE ? OR error_detail LIKE ?)"
            )
            params.extend([like] * 7)

        where_sql = ("WHERE " + " AND ".join(clauses)) if clauses else ""
        lim = max(1, min(int(limit), 300))
        params.append(lim)

        with self._lock, self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT
                    id, ts_utc, source, route, mode, batch_size,
                    prompt_tokens, completion_tokens, elapsed_sec, status, preview,
                    http_status, endpoint, client_ip, request_id,
                    uncached_in_tokens, cache_write_tokens, cache_read_tokens, cached_tokens,
                    ROUND(cost_usd, 6) AS cost_usd,
                    ROUND(saved_usd, 6) AS saved_usd,
                    ttft_ms, cache_ttl, COALESCE(model_tier, 'flagship') AS model_tier,
                    COALESCE(model_name, '') AS model_name,
                    SUBSTR(request_detail, 1, 360) AS request_snippet,
                    SUBSTR(response_detail, 1, 360) AS response_snippet,
                    SUBSTR(error_detail, 1, 360) AS error_snippet,
                    CASE WHEN LENGTH(request_detail) + LENGTH(response_detail) + LENGTH(error_detail) > 0 THEN 1 ELSE 0 END AS has_full_detail
                FROM request_logs
                {where_sql}
                ORDER BY id DESC
                LIMIT ?
                """,
                tuple(params),
            ).fetchall()
            return [self._scrub_log_dict(dict(r)) for r in rows]

    def get_log_detail(self, log_id: int) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM request_logs WHERE id = ?", (int(log_id),)).fetchone()
            return self._scrub_log_dict(dict(row)) if row else None

    def error_summary(self) -> dict[str, int]:
        with self._lock, self._connect() as conn:
            tot = conn.execute("SELECT COUNT(*) AS c FROM request_logs").fetchone()["c"]
            err = conn.execute("SELECT COUNT(*) AS c FROM request_logs WHERE status != 'ok' OR http_status >= 400").fetchone()["c"]
            return {"total_logs": int(tot), "error_logs": int(err)}

    def route_breakdown(self) -> dict[str, int]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT route, COUNT(*) AS cnt FROM request_logs GROUP BY route").fetchall()
            out: dict[str, int] = {}
            for r in rows:
                rk = str(r["route"])
                rk = "image_gen" if rk in ("openlux_image", "visual_asset_gen") else scrub_audit_leaks(rk)
                out[rk] = out.get(rk, 0) + int(r["cnt"])
            return out

    # ------------------------------------------------------------------
    # Form-Free Interactive Calendar Spend, Quota & User Activity Telemetry
    # ------------------------------------------------------------------
    @staticmethod
    def _classify_calendar_task_model(
        endpoint: str,
        route: str,
        model_tier: str,
        model_name: str,
    ) -> tuple[bool, str, str, str]:
        """Return `(is_image, model_key, safe_display_label, tag)` with vendor-safe labels.

        `tag` is strictly one of `"旗舰"` | `"日免 $0"` | `"生图"` | `"标准"`.
        """
        ep_low = (endpoint or "").strip().lower()
        rt_low = (route or "").strip().lower()
        if ep_low == "/web-api/generate-image" or rt_low in (
            "visual_asset_gen",
            "openlux_image",
            "image_gen",
            "asset_image",
        ):
            return True, "Visual Image Engine", "Visual 视觉生图", "生图"

        raw_m = (model_name or "").strip()
        m_low = raw_m.lower()
        tier = (model_tier or "flagship").strip().lower()

        if "gpt-5.4-mini" in m_low or "gpt-5.4-nano" in m_low:
            return False, "gpt-5.4-mini (日免)", "GPT-5.4 Mini 日免", "日免 $0"
        if "gpt-5.4" in m_low and "-pro" not in m_low:
            return False, "gpt-5.4 (日免)", "GPT-5.4 日免", "日免 $0"
        if "astra" in m_low or "gpt-6.3" in m_low:
            return False, "gpt-6.3-astra", "Astra 6.3 旗舰", "旗舰"
        if "sol" in m_low or "gpt-6.2" in m_low:
            return False, "gpt-6.2-sol", "Sol 6.2 专席", "标准"
        if "terra" in m_low or "gpt-6.1" in m_low:
            return False, "gpt-6.1-terra", "Terra 6.1 视觉", "标准"
        if "luna" in m_low or "gpt-6-luna" in m_low or m_low == "gpt-6":
            return False, "gpt-6-luna", "Luna 6.0 极速", "标准"
        if "opus" in m_low:
            return False, "claude-opus-5-5", "Opus 5.5 圆桌", "旗舰"
        if "sonnet" in m_low:
            return False, "claude-sonnet-5-5", "Sonnet 5.5 专席", "标准"
        if "haiku" in m_low:
            return False, "claude-haiku-5-5", "Haiku 5.5 极速", "标准"
        if "gpt-5-mini" in m_low:
            return False, "gpt-5-mini", "GPT-5 Mini", "标准"

        if not m_low or m_low.startswith("zfilm-") or _BASE_LEAK_RE.search(raw_m):
            if tier == "l3_astra":
                return False, "gpt-6.3-astra", "Astra 6.3 旗舰", "旗舰"
            if tier == "l2":
                return False, "gpt-6.2-sol", "Sol 6.2 专席", "标准"
            if tier == "l1":
                return False, "gpt-6-luna", "Luna 6.0 极速", "标准"
            if tier in ("l2_anth", "l2_fallback"):
                return False, "claude-sonnet-5-5", "Sonnet 5.5 专席", "标准"
            if tier in ("l1_anth", "l1_fallback"):
                return False, "claude-haiku-5-5", "Haiku 5.5 极速", "标准"
            return False, "claude-opus-5-5", "Opus 5.5 圆桌", "旗舰"

        safe_m = scrub_audit_leaks(raw_m)[:48] or "gpt-6.3-astra"
        return False, safe_m, safe_m, "标准"

    @staticmethod
    def _new_day_telemetry_bucket(date_str: str) -> dict[str, Any]:
        return {
            "date": date_str,
            "cost_usd": 0.0,
            "saved_usd": 0.0,
            "task_count": 0,
            "ok_count": 0,
            "err_count": 0,
            "text_count": 0,
            "image_count": 0,
            "text_cost_usd": 0.0,
            "image_cost_usd": 0.0,
            "total_tokens": 0,
            "el_sum": 0.0,
            "el_cnt": 0,
            "ttft_sum": 0,
            "ttft_cnt": 0,
            "models": {},
            "users": {},
        }

    @classmethod
    def _finalize_day_telemetry_bucket(cls, b: dict[str, Any]) -> dict[str, Any]:
        n = int(b["task_count"])
        ok_n = int(b["ok_count"])
        err_n = int(b["err_count"])
        pct = round((ok_n * 100.0 / n), 2) if n > 0 else 100.0
        cost_v = float(b["cost_usd"])
        saved_v = float(b["saved_usd"])
        txt_n = int(b["text_count"])
        img_n = int(b["image_count"])
        txt_cost = float(b["text_cost_usd"])
        img_cost = float(b["image_cost_usd"])
        avg_el = round(float(b["el_sum"]) / int(b["el_cnt"]), 2) if int(b["el_cnt"]) > 0 else 0.0
        avg_ttft = int(round(int(b["ttft_sum"]) / int(b["ttft_cnt"]))) if int(b["ttft_cnt"]) > 0 else 0

        models_raw = list(b["models"].values())
        models_raw.sort(key=lambda x: (-round(float(x["cost_usd"]), 6), -int(x["count"]), str(x["label"])))
        models_out: list[dict[str, Any]] = []
        for m in models_raw:
            mc = float(m["cost_usd"])
            mcnt = int(m["count"])
            m_share = (
                round((mc * 100.0 / cost_v), 1)
                if cost_v > 0
                else (round((mcnt * 100.0 / n), 1) if n > 0 else 0.0)
            )
            models_out.append({
                "model": m["model"],
                "label": m["label"],
                "tag": m["tag"],
                "cost_usd": round(mc, 4),
                "saved_usd": round(float(m["saved_usd"]), 4),
                "count": mcnt,
                "task_count": mcnt,
                "share_pct": m_share,
                "avg_elapsed_sec": round(float(m["el_sum"]) / int(m["el_cnt"]), 2) if int(m["el_cnt"]) > 0 else 0.0,
            })

        users_raw = list(b["users"].values())
        users_raw.sort(key=lambda x: (-round(float(x["cost_usd"]), 6), -int(x["task_count"]), -int(x["tokens"]), str(x["username"])))
        users_out: list[dict[str, Any]] = []
        for u in users_raw:
            mc_map: dict[str, list[Any]] = u["model_counts"]
            top_m = ""
            u_models_list: list[dict[str, Any]] = []
            u_cost_tot = float(u["cost_usd"])
            u_cnt_tot = int(u["task_count"])
            if mc_map:
                top_m = max(mc_map.items(), key=lambda kv: (kv[1][1], kv[1][0], kv[0]))[0]
                sorted_um = sorted(mc_map.items(), key=lambda kv: (-round(float(kv[1][1]), 6), -int(kv[1][0]), kv[0]))
                for mlbl, mvals in sorted_um:
                    m_c = int(mvals[0])
                    m_usd = float(mvals[1])
                    m_sav = float(mvals[2]) if len(mvals) > 2 else 0.0
                    m_tok = int(mvals[3]) if len(mvals) > 3 else 0
                    m_tg = str(mvals[4]) if len(mvals) > 4 else ""
                    m_key_s = str(mvals[5]) if len(mvals) > 5 else mlbl
                    u_sh = round((m_usd * 100.0 / u_cost_tot), 1) if u_cost_tot > 0 else (round((m_c * 100.0 / u_cnt_tot), 1) if u_cnt_tot > 0 else 0.0)
                    u_models_list.append({
                        "model": m_key_s,
                        "label": mlbl,
                        "tag": m_tg,
                        "count": m_c,
                        "cost_usd": round(m_usd, 4),
                        "saved_usd": round(m_sav, 4),
                        "tokens": m_tok,
                        "share_pct": u_sh,
                    })
            users_out.append({
                "user_id": int(u["user_id"]),
                "username": u["username"],
                "display_name": u["display_name"],
                "role": u["role"],
                "cost_usd": round(u_cost_tot, 4),
                "saved_usd": round(float(u["saved_usd"]), 4),
                "task_count": u_cnt_tot,
                "text_count": int(u.get("text_count", 0)),
                "image_count": int(u.get("image_count", 0)),
                "ok_count": int(u.get("ok_count", u_cnt_tot)),
                "err_count": int(u.get("err_count", 0)),
                "text_cost_usd": round(float(u.get("text_cost_usd", 0.0)), 4),
                "image_cost_usd": round(float(u.get("image_cost_usd", 0.0)), 4),
                "tokens": int(u["tokens"]),
                "last_active": u["last_active"],
                "top_model": top_m,
                "models": u_models_list,
            })

        d_str = str(b["date"])
        return {
            "date": d_str,
            "mmdd": d_str[5:],
            "cost_usd": round(cost_v, 4),
            "saved_usd": round(saved_v, 4),
            "task_count": n,
            "ok_count": ok_n,
            "err_count": err_n,
            "success_rate": pct,
            "text_count": txt_n,
            "image_count": img_n,
            "text_cost_usd": round(txt_cost, 4),
            "image_cost_usd": round(img_cost, 4),
            "text_avg_cost": round(txt_cost / txt_n, 4) if txt_n > 0 else 0.0,
            "image_avg_cost": round(img_cost / img_n, 4) if img_n > 0 else 0.0,
            "active_user_count": len(users_out),
            "total_tokens": int(b["total_tokens"]),
            "avg_elapsed_sec": avg_el,
            "avg_ttft_ms": avg_ttft,
            "models": models_out,
            "users": users_out,
        }

    def get_calendar_telemetry(
        self,
        *,
        month: str | None = None,
        username: str = "",
        upstream_image_probe: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Single-pass (<15ms) UTC+8 calendar spend, model breakdown, active user trajectory & live quota telemetry."""
        now_u8 = datetime.now(timezone.utc) + timedelta(hours=8)
        today_u8_date = now_u8.date()
        today_str = today_u8_date.strftime("%Y-%m-%d")
        cur_month_str = today_u8_date.strftime("%Y-%m")

        m_raw = (month or "").strip()
        if not m_raw or m_raw.lower() in ("current", "auto"):
            req_month_str = cur_month_str
        else:
            m_match = re.fullmatch(r"(\d{4})-(0[1-9]|1[0-2])", m_raw)
            if not m_match:
                raise ValueError("month 参数格式须为 YYYY-MM（例如 2026-12）")
            req_y_chk = int(m_match.group(1))
            if req_y_chk < 1970 or req_y_chk > 2100:
                raise ValueError("month 年份需在 1970~2100 之间")
            req_month_str = m_raw

        req_year, req_mon = int(req_month_str[:4]), int(req_month_str[5:7])
        days_in_req_month = calendar.monthrange(req_year, req_mon)[1]
        req_month_start = date(req_year, req_mon, 1)
        req_month_end = date(req_year, req_mon, days_in_req_month)

        prev_year, prev_mon = (req_year - 1, 12) if req_mon == 1 else (req_year, req_mon - 1)
        prev_month_str = f"{prev_year:04d}-{prev_mon:02d}"
        prev_month_start = date(prev_year, prev_mon, 1)

        raw_uname = (username or "").strip()
        if raw_uname.startswith("@"):
            raw_uname = raw_uname[1:].strip()
        if raw_uname:
            if raw_uname.lower().startswith(("user:", "key:", "invite:")):
                source_filter_low = raw_uname.lower()
                uname_filter_display = raw_uname[5:].strip() if raw_uname.lower().startswith("user:") else raw_uname
            else:
                source_filter_low = f"user:{raw_uname.lower()}"
                uname_filter_display = raw_uname
        else:
            source_filter_low = ""
            uname_filter_display = ""

        # Precomputed UTC+8 covering-index date window [prev_month_start .. max(req_month_end, today if current month)]
        window_end_u8 = max(req_month_end, today_u8_date) if req_month_str == cur_month_str else req_month_end
        u8_lower = prev_month_start.strftime("%Y-%m-%d")
        u8_upper = window_end_u8.strftime("%Y-%m-%d")
        today_in_main_window = prev_month_start <= today_u8_date <= window_end_u8

        probe_ok = isinstance(upstream_image_probe, dict) and bool(upstream_image_probe.get("available"))
        probe_live_used: float | None = None
        if probe_ok and upstream_image_probe.get("used_usd") is not None:
            try:
                probe_live_used = round(max(0.0, float(upstream_image_probe["used_usd"])), 4)
            except Exception:
                probe_live_used = None

        with self._lock:
            owns_conn = self._wal_keeper is None
            conn = self._connect() if owns_conn else self._wal_keeper
            assert conn is not None
            try:
                raw_cur = conn.cursor()
                raw_cur.row_factory = None

                # 1. Users directory map
                u_rows = raw_cur.execute("SELECT id, username, display_name, role FROM users").fetchall()
                users_map: dict[str, tuple[int, str, str, str]] = {
                    str(r[1]).lower(): (
                        int(r[0]),
                        str(r[1]),
                        str(r[2] or r[1]),
                        str(r[3] or "free"),
                    )
                    for r in u_rows
                }

                # 2. Distinct available YYYY-MM months (<0.2ms via idx_request_logs_ym_u8_cov)
                ym_rows = raw_cur.execute(
                    """
                    SELECT DISTINCT SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 7)
                    FROM request_logs
                    WHERE SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 7) IS NOT NULL
                    """
                ).fetchall()

                # 3. Single-pass covering-index GROUP BY aggregation (zero table heap touches, zero temp B-tree sort)
                agg_head = """
                    SELECT
                        MAX(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours')) AS max_ts_u8,
                        source,
                        endpoint,
                        route,
                        model_tier,
                        model_name,
                        (CASE WHEN status = 'ok' AND http_status < 400 THEN 1 ELSE 0 END) AS is_ok,
                        COUNT(*) AS cnt,
                        COALESCE(SUM(cost_usd), 0.0) AS sum_cost,
                        COALESCE(SUM(CASE WHEN cost_usd <= 0 THEN 1 ELSE 0 END), 0) AS zero_cost_cnt,
                        COALESCE(SUM(saved_usd), 0.0) AS sum_saved,
                        COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS sum_toks,
                        COALESCE(SUM(CASE WHEN elapsed_sec > 0 THEN elapsed_sec ELSE 0.0 END), 0.0) AS el_sum,
                        COALESCE(SUM(CASE WHEN elapsed_sec > 0 THEN 1 ELSE 0 END), 0) AS el_cnt,
                        COALESCE(SUM(CASE WHEN ttft_ms > 0 THEN ttft_ms ELSE 0 END), 0) AS ttft_sum,
                        COALESCE(SUM(CASE WHEN ttft_ms > 0 THEN 1 ELSE 0 END), 0) AS ttft_cnt,
                        SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) AS d_u8
                    FROM request_logs
                    WHERE SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) >= ?
                      AND SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) <= ?
                """
                grp_tail = " GROUP BY d_u8, source, endpoint, route, model_tier, model_name, is_ok"
                if source_filter_low:
                    log_groups = raw_cur.execute(
                        agg_head + " AND LOWER(source) = ?" + grp_tail,
                        (u8_lower, u8_upper, source_filter_low),
                    ).fetchall()
                else:
                    log_groups = raw_cur.execute(
                        agg_head + grp_tail,
                        (u8_lower, u8_upper),
                    ).fetchall()

                today_extra_rows = []
                if not today_in_main_window:
                    td_sql = """
                        SELECT SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10), source
                        FROM request_logs
                        WHERE SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) = ?
                    """
                    if source_filter_low:
                        today_extra_rows = raw_cur.execute(
                            td_sql + " AND LOWER(source) = ? GROUP BY 1, 2",
                            (today_str, source_filter_low),
                        ).fetchall()
                    else:
                        today_extra_rows = raw_cur.execute(
                            td_sql + " GROUP BY 1, 2",
                            (today_str,),
                        ).fetchall()

                # 4. Single-pass combined dual-pool balance delta snapshot (<0.3ms via idx_request_logs_id_cost_cov)
                b_st = self._get_billing_state_unlocked(conn)
                anth_bud = round(max(0.01, float(b_st.get("budget_usd", 100.0))), 4)
                anth_auto_renew_day = int(b_st.get("auto_renew_day", 8) or 0)
                anth_next_renew_at = ""
                need_anth_rollover = False
                if anth_auto_renew_day > 0:
                    anth_cur_tag, anth_next_renew_at, _ = self._compute_monthly_cycle_window(today_u8_date, anth_auto_renew_day)
                    anth_prev_tag = str(b_st.get("cycle_tag") or "").strip()
                    if anth_prev_tag and anth_prev_tag < anth_cur_tag:
                        need_anth_rollover = True
                anth_base_id = int(b_st.get("baseline_log_id", 0))
                anth_base_off = max(0.0, float(b_st.get("base_spent_offset_usd", INITIAL_PROBE_SEED_USD)))

                aux_st = self._get_aux_billing_state_unlocked(conn)
                oai_enabled = bool(aux_st.get("enabled", True))
                oai_bud = round(max(0.01, float(aux_st.get("budget_usd", 100.0))), 4)
                auto_renew_day = int(aux_st.get("auto_renew_day", 13) or 0)
                oai_next_renew_at = ""
                need_aux_rollover = False
                if auto_renew_day > 0:
                    cur_cycle_tag, oai_next_renew_at, _ = self._compute_monthly_cycle_window(today_u8_date, auto_renew_day)
                    prev_cycle_tag = str(aux_st.get("cycle_tag") or "").strip()
                    if prev_cycle_tag and prev_cycle_tag < cur_cycle_tag:
                        need_aux_rollover = True
                oai_cal_rem = max(0.0, float(aux_st.get("calibrated_remaining_usd", oai_bud)))
                oai_base_id = int(aux_st.get("baseline_log_id", 0))

                min_base_id = min(anth_base_id, oai_base_id)
                dual_delta_r = raw_cur.execute(
                    f"""
                    SELECT
                        COALESCE(SUM(CASE
                            WHEN id > ? AND ts_utc >= ?
                                 AND endpoint IN ('/v1/chat/completions', '/web-api/chat', '/mcp', '/web-api/wiki/compile')
                                 AND {_ANTHROPIC_POOL_SQL}
                            THEN cost_usd ELSE 0.0 END), 0.0),
                        COALESCE(SUM(CASE
                            WHEN id > ? AND {_OPENAI_POOL_SQL}
                            THEN cost_usd ELSE 0.0 END), 0.0)
                    FROM request_logs
                    WHERE cost_usd > 0 AND id > ?
                    """,
                    (anth_base_id, STANDALONE_CUTOVER_UTC, oai_base_id, min_base_id),
                ).fetchone()
                anth_delta = float(dual_delta_r[0] or 0.0) if dual_delta_r else 0.0
                oai_delta = float(dual_delta_r[1] or 0.0) if dual_delta_r else 0.0
                anth_rem = round(max(0.0, anth_bud - round(anth_base_off + anth_delta, 6)), 4)
                oai_rem = round(max(0.0, oai_cal_rem - oai_delta), 4)

                dft = self._get_openai_daily_free_usage_unlocked(conn)
                img_st = self._get_image_billing_state_unlocked(conn)
                maint_st = self._load_maintenance_state_unlocked(conn)
                up_probes = self._load_upstream_probes_unlocked(conn)
            finally:
                if owns_conn:
                    conn.close()

        if need_anth_rollover:
            anth_ov_roll = self.get_billing_overview()
            anth_rem = round(float(anth_ov_roll.get("remaining_usd") or 0.0), 4)
            anth_bud = round(float(anth_ov_roll.get("budget_usd") or 0.0), 4)
            anth_next_renew_at = str(anth_ov_roll.get("next_renew_at") or "")

        if need_aux_rollover:
            aux_ov_roll = self.get_aux_billing_overview()
            oai_rem = round(float(aux_ov_roll.get("remaining_usd") or 0.0), 4)
            oai_bud = round(float(aux_ov_roll.get("budget_usd") or 0.0), 4)
            oai_next_renew_at = str(aux_ov_roll.get("next_renew_at") or "")

        # Resolve image remaining balance & unit price without full-table response_detail scan
        img_unlimited = True
        img_rem: float | None = None
        if probe_ok:
            raw_unlim = upstream_image_probe.get("unlimited_quota")
            raw_tot = (
                upstream_image_probe.get("granted_usd")
                if upstream_image_probe.get("granted_usd") is not None
                else upstream_image_probe.get("total_usd")
            )
            if raw_unlim is not None:
                img_unlimited = bool(raw_unlim)
            elif raw_tot is not None:
                try:
                    img_unlimited = float(raw_tot) >= 1e7
                except Exception:
                    img_unlimited = True
            if not img_unlimited and upstream_image_probe.get("remaining_usd") is not None:
                try:
                    img_rem = round(max(0.0, float(upstream_image_probe["remaining_usd"])), 4)
                except Exception:
                    img_rem = None
        if img_rem is None and img_st.get("calibrated_remaining_usd") is not None:
            cal_img_rem = max(0.0, float(img_st["calibrated_remaining_usd"]))
            live_u = probe_live_used
            if live_u is None and img_st.get("last_known_upstream_used_usd") is not None:
                try:
                    live_u = max(0.0, float(img_st["last_known_upstream_used_usd"]))
                except Exception:
                    live_u = None
            base_u = img_st.get("baseline_upstream_used_usd")
            delta_img = max(0.0, live_u - float(base_u)) if (live_u is not None and base_u is not None) else 0.0
            img_rem = round(max(0.0, cal_img_rem - delta_img), 4)
        est_img_unit_usd = 0.04

        # Resolve maintenance / quota fuse active flags cleanly from persisted state + probes
        latches = maint_st.get("upstream_latches") if isinstance(maint_st.get("upstream_latches"), dict) else {}
        pool_guards = maint_st.get("pool_guards") if isinstance(maint_st.get("pool_guards"), dict) else {}
        has_fused_pool = False
        for pk, default_fl in (("openai_llm", 0.30), ("anthropic_llm", 0.20)):
            if not bool(pool_guards.get(pk, True)):
                continue
            pr = up_probes.get(pk) if isinstance(up_probes.get(pk), dict) else {}
            p_st = str(pr.get("status") or "").strip().lower()
            b_md = str(pr.get("balance_mode") or "").strip().lower()
            p_rem = pr.get("remaining_usd")
            p_fl = float(pr.get("floor_usd") if pr.get("floor_usd") is not None else default_fl)
            if (
                pk in latches
                or p_st in ("exhausted", "auth_error")
                or (b_md == "direct_usd" and p_rem is not None and float(p_rem) <= p_fl)
            ):
                has_fused_pool = True
                break
        quota_fuse_active = bool(maint_st.get("auto_on_quota_fuse", True) and has_fused_pool)
        maintenance_active = bool(maint_st.get("manual_enabled", False) or quota_fuse_active)

        avail_set: set[str] = {cur_month_str, req_month_str}
        for r in ym_rows:
            ym_val = str(r[0] or "")
            if len(ym_val) == 7 and re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", ym_val):
                avail_set.add(ym_val)
        available_months = sorted(avail_set)

        # Pre-seed every calendar day in the requested month
        day_buckets: dict[str, dict[str, Any]] = {}
        for day_num in range(1, days_in_req_month + 1):
            ds = f"{req_month_str}-{day_num:02d}"
            day_buckets[ds] = self._new_day_telemetry_bucket(ds)

        prev_cost = 0.0
        prev_tasks = 0

        m_cost = 0.0
        m_saved = 0.0
        m_tasks = 0
        m_ok = 0
        m_err = 0
        m_txt_tasks = 0
        m_img_tasks = 0
        m_txt_cost = 0.0
        m_img_cost = 0.0
        m_el_sum = 0.0
        m_el_cnt = 0
        m_txt_el_sum = 0.0
        m_txt_el_cnt = 0
        m_img_el_sum = 0.0
        m_img_el_cnt = 0
        m_ttft_sum = 0
        m_ttft_cnt = 0
        m_models_acc: dict[str, dict[str, Any]] = {}
        m_users_acc: dict[str, dict[str, Any]] = {}
        today_users_set: set[str] = set()

        for grp in log_groups:
            ts_u8 = str(grp[0] or "")
            if len(ts_u8) < 10:
                continue
            d_str = ts_u8[:10]
            ym_str = ts_u8[:7]

            src = str(grp[1] or "").strip()
            ep_s = str(grp[2] or "")
            rt_s = str(grp[3] or "")
            tier_s = str(grp[4] or "flagship")
            mname_s = str(grp[5] or "")
            is_ok = bool(grp[6])
            cnt = int(grp[7] or 0)
            if cnt <= 0:
                continue
            sum_cost = max(0.0, float(grp[8] or 0.0))
            zero_cost_cnt = max(0, int(grp[9] or 0))
            saved_v = max(0.0, float(grp[10] or 0.0))
            toks = max(0, int(grp[11] or 0))
            el_sum = max(0.0, float(grp[12] or 0.0))
            el_cnt = max(0, int(grp[13] or 0))
            ttft_sum = max(0, int(grp[14] or 0))
            ttft_cnt = max(0, int(grp[15] or 0))

            is_img, m_key, m_lbl, m_tag = self._classify_calendar_task_model(ep_s, rt_s, tier_s, mname_s)
            cost_v = (sum_cost + zero_cost_cnt * est_img_unit_usd) if (is_img and is_ok) else sum_cost

            if ym_str == prev_month_str:
                prev_cost += cost_v
                prev_tasks += cnt

            src_low = src.lower()
            is_user_src = src_low.startswith("user:") and len(src) > 5
            u_low = ""
            u_info: tuple[int, str, str, str] | None = None
            if is_user_src:
                raw_u = src[5:].strip()
                u_low = raw_u.lower()
                u_info = users_map.get(u_low) or (0, raw_u, raw_u, "free")
                if d_str == today_str:
                    today_users_set.add(u_low)

            if ym_str not in (req_month_str, prev_month_str):
                continue

            b = day_buckets.get(d_str)
            if b is None:
                b = self._new_day_telemetry_bucket(d_str)
                day_buckets[d_str] = b

            b["cost_usd"] += cost_v
            b["saved_usd"] += saved_v
            b["task_count"] += cnt
            if is_ok:
                b["ok_count"] += cnt
            else:
                b["err_count"] += cnt
            if is_img:
                b["image_count"] += cnt
                b["image_cost_usd"] += cost_v
            else:
                b["text_count"] += cnt
                b["text_cost_usd"] += cost_v
            b["total_tokens"] += toks
            b["el_sum"] += el_sum
            b["el_cnt"] += el_cnt
            b["ttft_sum"] += ttft_sum
            b["ttft_cnt"] += ttft_cnt

            dm = b["models"].get(m_key)
            if dm is None:
                dm = {
                    "model": m_key,
                    "label": m_lbl,
                    "tag": m_tag,
                    "cost_usd": 0.0,
                    "saved_usd": 0.0,
                    "count": 0,
                    "el_sum": 0.0,
                    "el_cnt": 0,
                }
                b["models"][m_key] = dm
            dm["cost_usd"] += cost_v
            dm["saved_usd"] += saved_v
            dm["count"] += cnt
            dm["el_sum"] += el_sum
            dm["el_cnt"] += el_cnt

            if u_info is not None:
                uid, canon_u, disp_u, role_u = u_info
                du = b["users"].get(u_low)
                if du is None:
                    du = {
                        "user_id": uid,
                        "username": canon_u,
                        "display_name": disp_u,
                        "role": role_u,
                        "cost_usd": 0.0,
                        "saved_usd": 0.0,
                        "task_count": 0,
                        "text_count": 0,
                        "image_count": 0,
                        "ok_count": 0,
                        "err_count": 0,
                        "text_cost_usd": 0.0,
                        "image_cost_usd": 0.0,
                        "tokens": 0,
                        "last_active": ts_u8,
                        "model_counts": {},
                    }
                    b["users"][u_low] = du
                du["cost_usd"] += cost_v
                du["saved_usd"] += saved_v
                du["task_count"] += cnt
                if is_ok:
                    du["ok_count"] += cnt
                else:
                    du["err_count"] += cnt
                if is_img:
                    du["image_count"] += cnt
                    du["image_cost_usd"] += cost_v
                else:
                    du["text_count"] += cnt
                    du["text_cost_usd"] += cost_v
                du["tokens"] += toks
                if ts_u8 > du["last_active"]:
                    du["last_active"] = ts_u8
                mc_entry = du["model_counts"].get(m_lbl)
                if mc_entry is None:
                    du["model_counts"][m_lbl] = [float(cnt), cost_v, saved_v, int(toks), m_tag, m_key]
                else:
                    mc_entry[0] += float(cnt)
                    mc_entry[1] += cost_v
                    mc_entry[2] += saved_v
                    mc_entry[3] += int(toks)

            if ym_str == req_month_str:
                m_cost += cost_v
                m_saved += saved_v
                m_tasks += cnt
                if is_ok:
                    m_ok += cnt
                else:
                    m_err += cnt
                if is_img:
                    m_img_tasks += cnt
                    m_img_cost += cost_v
                    m_img_el_sum += el_sum
                    m_img_el_cnt += el_cnt
                else:
                    m_txt_tasks += cnt
                    m_txt_cost += cost_v
                    m_txt_el_sum += el_sum
                    m_txt_el_cnt += el_cnt
                m_el_sum += el_sum
                m_el_cnt += el_cnt
                m_ttft_sum += ttft_sum
                m_ttft_cnt += ttft_cnt

                mm = m_models_acc.get(m_key)
                if mm is None:
                    mm = {
                        "model": m_key,
                        "label": m_lbl,
                        "tag": m_tag,
                        "cost_usd": 0.0,
                        "saved_usd": 0.0,
                        "task_count": 0,
                        "el_sum": 0.0,
                        "el_cnt": 0,
                        "tokens": 0,
                    }
                    m_models_acc[m_key] = mm
                mm["cost_usd"] += cost_v
                mm["saved_usd"] += saved_v
                mm["task_count"] += cnt
                mm["tokens"] += toks
                mm["el_sum"] += el_sum
                mm["el_cnt"] += el_cnt

                if u_info is not None:
                    uid, canon_u, disp_u, role_u = u_info
                    mu = m_users_acc.get(u_low)
                    if mu is None:
                        mu = {
                            "user_id": uid,
                            "username": canon_u,
                            "display_name": disp_u,
                            "role": role_u,
                            "cost_usd": 0.0,
                            "saved_usd": 0.0,
                            "task_count": 0,
                            "text_count": 0,
                            "image_count": 0,
                            "ok_count": 0,
                            "err_count": 0,
                            "text_cost_usd": 0.0,
                            "image_cost_usd": 0.0,
                            "days": set(),
                            "tokens": 0,
                            "last_active": ts_u8,
                            "model_counts": {},
                        }
                        m_users_acc[u_low] = mu
                    mu["cost_usd"] += cost_v
                    mu["saved_usd"] += saved_v
                    mu["task_count"] += cnt
                    if is_ok:
                        mu["ok_count"] += cnt
                    else:
                        mu["err_count"] += cnt
                    if is_img:
                        mu["image_count"] += cnt
                        mu["image_cost_usd"] += cost_v
                    else:
                        mu["text_count"] += cnt
                        mu["text_cost_usd"] += cost_v
                    mu["days"].add(d_str)
                    mu["tokens"] += toks
                    if ts_u8 > mu["last_active"]:
                        mu["last_active"] = ts_u8
                    mmc = mu["model_counts"].get(m_lbl)
                    if mmc is None:
                        mu["model_counts"][m_lbl] = [float(cnt), cost_v, saved_v, int(toks), m_tag, m_key]
                    else:
                        mmc[0] += float(cnt)
                        mmc[1] += cost_v
                        mmc[2] += saved_v
                        mmc[3] += int(toks)

        if not today_in_main_window:
            for r in today_extra_rows:
                if str(r[0] or "") == today_str:
                    src = str(r[1] or "").strip()
                    if src.lower().startswith("user:") and len(src) > 5:
                        today_users_set.add(src[5:].strip().lower())

        # Determine 14-day trend end date
        if req_month_str == cur_month_str:
            trend_end_date = today_u8_date
        else:
            active_month_dates = [
                ds for ds, bk in day_buckets.items()
                if ds.startswith(req_month_str) and int(bk["task_count"]) > 0
            ]
            trend_end_date = date.fromisoformat(max(active_month_dates)) if active_month_dates else req_month_end

        trend_dates = [trend_end_date - timedelta(days=offset) for offset in range(13, -1, -1)]
        keep_dates: set[str] = {
            f"{req_month_str}-{day_num:02d}" for day_num in range(1, days_in_req_month + 1)
        }
        for td in trend_dates:
            td_s = td.strftime("%Y-%m-%d")
            keep_dates.add(td_s)
            if td_s not in day_buckets:
                day_buckets[td_s] = self._new_day_telemetry_bucket(td_s)

        days_out: dict[str, dict[str, Any]] = {}
        for ds in sorted(keep_dates):
            days_out[ds] = self._finalize_day_telemetry_bucket(day_buckets[ds])

        trend_14d: list[dict[str, Any]] = []
        for td in trend_dates:
            td_s = td.strftime("%Y-%m-%d")
            d_obj = days_out[td_s]
            trend_14d.append({
                "date": td_s,
                "mmdd": td_s[5:],
                "cost_usd": d_obj["cost_usd"],
                "saved_usd": d_obj["saved_usd"],
                "task_count": d_obj["task_count"],
                "active_user_count": d_obj["active_user_count"],
            })
        trend_14d_total_usd = round(sum(float(x["cost_usd"]) for x in trend_14d), 4)
        trend_14d_avg_usd = round(trend_14d_total_usd / 14.0, 4)

        # Peak day within requested month
        month_day_objs = [
            days_out[f"{req_month_str}-{day_num:02d}"]
            for day_num in range(1, days_in_req_month + 1)
        ]
        active_day_objs = [d for d in month_day_objs if d["task_count"] > 0 or d["cost_usd"] > 0]
        if active_day_objs:
            best_day = max(active_day_objs, key=lambda d: (d["cost_usd"], d["task_count"], d["date"]))
            peak_full_date = best_day["date"]
            peak_date = peak_full_date[5:]
            peak_cost_usd = best_day["cost_usd"]
        else:
            peak_full_date = ""
            peak_date = "--"
            peak_cost_usd = 0.0

        if req_month_str == cur_month_str:
            elapsed_calendar_days = max(1, today_u8_date.day)
        elif req_month_str < cur_month_str:
            elapsed_calendar_days = days_in_req_month
        else:
            elapsed_calendar_days = 1

        delta_cost = m_cost - prev_cost
        delta_pct = (
            round((delta_cost / prev_cost) * 100.0, 1)
            if prev_cost > 0
            else (100.0 if m_cost > 0 else 0.0)
        )
        task_delta_pct = (
            round(((m_tasks - prev_tasks) / prev_tasks) * 100.0, 1)
            if prev_tasks > 0
            else (100.0 if m_tasks > 0 else 0.0)
        )

        # Model distribution (sorted descending by cost_usd, then task_count)
        m_models_list = list(m_models_acc.values())
        m_models_list.sort(key=lambda x: (-round(float(x["cost_usd"]), 6), -int(x["task_count"]), str(x["label"])))
        model_distribution: list[dict[str, Any]] = []
        for mm in m_models_list:
            mc = float(mm["cost_usd"])
            mcnt = int(mm["task_count"])
            share_p = (
                round((mc * 100.0 / m_cost), 1)
                if m_cost > 0
                else (round((mcnt * 100.0 / m_tasks), 1) if m_tasks > 0 else 0.0)
            )
            avg_el_m = round(float(mm["el_sum"]) / int(mm["el_cnt"]), 2) if int(mm["el_cnt"]) > 0 else 0.0
            model_distribution.append({
                "model": mm["model"],
                "label": mm["label"],
                "tag": mm["tag"],
                "cost_usd": round(mc, 4),
                "saved_usd": round(float(mm["saved_usd"]), 4),
                "task_count": mcnt,
                "count": mcnt,
                "tokens": int(mm["tokens"]),
                "avg_elapsed_sec": avg_el_m,
                "share_pct": share_p,
            })

        top_latency_models = sorted(
            [
                {
                    "model": md["model"],
                    "label": md["label"],
                    "avg_elapsed_sec": md["avg_elapsed_sec"],
                    "task_count": md["task_count"],
                }
                for md in model_distribution
                if md["avg_elapsed_sec"] > 0
            ],
            key=lambda x: (-float(x["avg_elapsed_sec"]), -int(x["task_count"])),
        )[:5]

        period_kpis: dict[str, Any] = {
            "cost_usd": round(m_cost, 4),
            "saved_usd": round(m_saved, 4),
            "prev_cost_usd": round(prev_cost, 4),
            "delta_cost_usd": round(delta_cost, 4),
            "delta_pct": delta_pct,
            "daily_avg_usd": round(m_cost / elapsed_calendar_days, 4),
            "peak_date": peak_date,
            "peak_full_date": peak_full_date,
            "peak_cost_usd": round(peak_cost_usd, 4),
            "task_count": m_tasks,
            "prev_task_count": prev_tasks,
            "task_delta_pct": task_delta_pct,
            "text_tasks": m_txt_tasks,
            "image_tasks": m_img_tasks,
            "ok_tasks": m_ok,
            "err_tasks": m_err,
            "success_rate_pct": round((m_ok * 100.0 / m_tasks), 2) if m_tasks > 0 else 100.0,
            "avg_cost_per_task": round(m_cost / m_tasks, 4) if m_tasks > 0 else 0.0,
            "text_avg_cost": round(m_txt_cost / m_txt_tasks, 4) if m_txt_tasks > 0 else 0.0,
            "image_avg_cost": round(m_img_cost / m_img_tasks, 4) if m_img_tasks > 0 else 0.0,
            "avg_elapsed_sec": round(m_el_sum / m_el_cnt, 2) if m_el_cnt > 0 else 0.0,
            "text_avg_elapsed_sec": round(m_txt_el_sum / m_txt_el_cnt, 2) if m_txt_el_cnt > 0 else 0.0,
            "image_avg_elapsed_sec": round(m_img_el_sum / m_img_el_cnt, 2) if m_img_el_cnt > 0 else 0.0,
            "avg_ttft_ms": int(round(m_ttft_sum / m_ttft_cnt)) if m_ttft_cnt > 0 else 0,
            "dau_today": len(today_users_set),
            "mau_month": len(m_users_acc),
            "top_latency_models": top_latency_models,
            "trend_14d_total_usd": trend_14d_total_usd,
            "trend_14d_avg_usd": trend_14d_avg_usd,
        }

        # Top 30 active users ranking for selected month
        m_users_list = list(m_users_acc.values())
        m_users_list.sort(
            key=lambda x: (
                -round(float(x["cost_usd"]), 6),
                -int(x["task_count"]),
                -len(x["days"]),
                -int(x["tokens"]),
                str(x["username"]),
            )
        )
        active_users_ranking: list[dict[str, Any]] = []
        for mu in m_users_list[:30]:
            mmc_map: dict[str, list[Any]] = mu["model_counts"]
            top_m_lbl = ""
            mu_models_list: list[dict[str, Any]] = []
            mu_cost_tot = float(mu["cost_usd"])
            mu_cnt_tot = int(mu["task_count"])
            if mmc_map:
                top_m_lbl = max(mmc_map.items(), key=lambda kv: (kv[1][1], kv[1][0], kv[0]))[0]
                sorted_mum = sorted(mmc_map.items(), key=lambda kv: (-round(float(kv[1][1]), 6), -int(kv[1][0]), kv[0]))
                for mlbl, mvals in sorted_mum:
                    m_c = int(mvals[0])
                    m_usd = float(mvals[1])
                    m_sav = float(mvals[2]) if len(mvals) > 2 else 0.0
                    m_tok = int(mvals[3]) if len(mvals) > 3 else 0
                    m_tg = str(mvals[4]) if len(mvals) > 4 else ""
                    m_key_s = str(mvals[5]) if len(mvals) > 5 else mlbl
                    mu_sh = round((m_usd * 100.0 / mu_cost_tot), 1) if mu_cost_tot > 0 else (round((m_c * 100.0 / mu_cnt_tot), 1) if mu_cnt_tot > 0 else 0.0)
                    mu_models_list.append({
                        "model": m_key_s,
                        "label": mlbl,
                        "tag": m_tg,
                        "count": m_c,
                        "cost_usd": round(m_usd, 4),
                        "saved_usd": round(m_sav, 4),
                        "tokens": m_tok,
                        "share_pct": mu_sh,
                    })
            active_users_ranking.append({
                "user_id": int(mu["user_id"]),
                "username": mu["username"],
                "display_name": mu["display_name"],
                "role": mu["role"],
                "cost_usd": round(mu_cost_tot, 4),
                "saved_usd": round(float(mu["saved_usd"]), 4),
                "task_count": mu_cnt_tot,
                "text_count": int(mu.get("text_count", 0)),
                "image_count": int(mu.get("image_count", 0)),
                "ok_count": int(mu.get("ok_count", mu_cnt_tot)),
                "err_count": int(mu.get("err_count", 0)),
                "text_cost_usd": round(float(mu.get("text_cost_usd", 0.0)), 4),
                "image_cost_usd": round(float(mu.get("image_cost_usd", 0.0)), 4),
                "active_days": len(mu["days"]),
                "active_dates": sorted(mu["days"]),
                "tokens": int(mu["tokens"]),
                "last_active": mu["last_active"],
                "top_model": top_m_lbl,
                "models": mu_models_list,
            })

        img_add = img_rem if (img_rem is not None and not img_unlimited) else 0.0

        high_p = dft.get("high_pool") or {}
        mini_p = dft.get("mini_pool") or {}
        df_used = int(high_p.get("used_tokens") or 0) + int(mini_p.get("used_tokens") or 0)
        df_limit = int(high_p.get("limit_tokens") or OPENAI_DAILY_FREE_HIGH_LIMIT) + int(
            mini_p.get("limit_tokens") or OPENAI_DAILY_FREE_MINI_LIMIT
        )

        account_balance: dict[str, Any] = {
            "total_remaining_usd": round(oai_rem + anth_rem + img_add, 4),
            "total_budget_usd": round(oai_bud + anth_bud, 4),
            "anthropic_remaining_usd": anth_rem,
            "anthropic_budget_usd": anth_bud,
            "anthropic_next_renew_at": anth_next_renew_at,
            "openai_remaining_usd": oai_rem,
            "openai_budget_usd": oai_bud,
            "openai_enabled": oai_enabled,
            "openai_next_renew_at": oai_next_renew_at,
            "daily_free_used_tokens": df_used,
            "daily_free_limit_tokens": df_limit,
            "daily_free_remaining_tokens": max(0, df_limit - df_used),
            "daily_free_high_used_tokens": int(high_p.get("used_tokens") or 0),
            "daily_free_high_limit_tokens": int(high_p.get("limit_tokens") or OPENAI_DAILY_FREE_HIGH_LIMIT),
            "daily_free_mini_used_tokens": int(mini_p.get("used_tokens") or 0),
            "daily_free_mini_limit_tokens": int(mini_p.get("limit_tokens") or OPENAI_DAILY_FREE_MINI_LIMIT),
            "daily_free_saved_today_usd": round(
                float(high_p.get("saved_usd_today") or 0.0) + float(mini_p.get("saved_usd_today") or 0.0), 4
            ),
            "image_remaining_usd": img_rem,
            "openlux_backup_unlimited": True,
            "maintenance_active": maintenance_active,
            "quota_fuse_active": quota_fuse_active,
        }

        return {
            "ok": True,
            "month": req_month_str,
            "prev_month": prev_month_str,
            "today": today_str,
            "username_filter": uname_filter_display,
            "available_months": available_months,
            "period_kpis": period_kpis,
            "days": days_out,
            "trend_14d": trend_14d,
            "trend_14d_total_usd": trend_14d_total_usd,
            "trend_14d_avg_usd": trend_14d_avg_usd,
            "model_distribution": model_distribution,
            "active_users_ranking": active_users_ranking,
            "account_balance": account_balance,
        }

    def get_calendar_day_calls(
        self,
        *,
        date_str: str,
        end_date_str: str = "",
        username: str = "",
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Indexed (<3ms) per-day / date-range / per-user request log items for Calendar right-pane drilldown."""
        d_start = (date_str or "").strip()
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])", d_start):
            raise ValueError("date 参数格式须为 YYYY-MM-DD")
        d_end = (end_date_str or "").strip() or d_start
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])", d_end):
            raise ValueError("end_date 参数格式须为 YYYY-MM-DD")
        if d_start > d_end:
            d_start, d_end = d_end, d_start

        raw_u = (username or "").strip().lstrip("@").strip()
        src_low = ""
        if raw_u:
            src_low = raw_u.lower() if raw_u.lower().startswith(("user:", "key:", "invite:")) else f"user:{raw_u.lower()}"

        lim = max(1, min(int(limit or 50), 150))
        clauses = [
            "SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) >= ?",
            "SUBSTR(datetime(SUBSTR(ts_utc, 1, 19), '+8 hours'), 1, 10) <= ?",
        ]
        params: list[Any] = [d_start, d_end]
        if src_low:
            clauses.append("LOWER(source) = ?")
            params.append(src_low)
        params.append(lim)

        where_sql = " AND ".join(clauses)
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT
                    id,
                    datetime(SUBSTR(ts_utc, 1, 19), '+8 hours') AS ts_u8,
                    source,
                    endpoint,
                    route,
                    mode,
                    prompt_tokens,
                    completion_tokens,
                    cached_tokens,
                    elapsed_sec,
                    ttft_ms,
                    status,
                    http_status,
                    ROUND(cost_usd, 6) AS cost_usd,
                    ROUND(saved_usd, 6) AS saved_usd,
                    COALESCE(model_tier, 'flagship') AS model_tier,
                    COALESCE(model_name, '') AS model_name,
                    SUBSTR(COALESCE(preview, ''), 1, 140) AS preview
                FROM request_logs
                WHERE {where_sql}
                ORDER BY id DESC
                LIMIT ?
                """,
                tuple(params),
            ).fetchall()

        out: list[dict[str, Any]] = []
        for r in rows:
            ep_s = str(r["endpoint"] or "")
            rt_s = str(r["route"] or "")
            tier_s = str(r["model_tier"] or "flagship")
            mname_s = str(r["model_name"] or "")
            is_img, m_key, m_lbl, m_tag = self._classify_calendar_task_model(ep_s, rt_s, tier_s, mname_s)
            is_ok = (str(r["status"] or "") == "ok" and int(r["http_status"] or 200) < 400)
            raw_cost = max(0.0, float(r["cost_usd"] or 0.0))
            eff_cost = (0.04 if (is_img and is_ok and raw_cost <= 0) else raw_cost)
            src_s = str(r["source"] or "")
            uname_s = src_s[5:].strip() if src_s.lower().startswith("user:") else src_s
            p_tok = int(r["prompt_tokens"] or 0)
            c_tok = int(r["completion_tokens"] or 0)
            out.append({
                "id": int(r["id"]),
                "ts_u8": str(r["ts_u8"] or ""),
                "time_hms": str(r["ts_u8"] or "")[11:19],
                "date": str(r["ts_u8"] or "")[:10],
                "username": uname_s,
                "source": scrub_audit_leaks(src_s),
                "model": m_key,
                "model_label": m_lbl,
                "model_tag": m_tag,
                "is_image": is_img,
                "route": scrub_audit_leaks(rt_s),
                "mode": scrub_audit_leaks(str(r["mode"] or "")),
                "ok": is_ok,
                "http_status": int(r["http_status"] or 200),
                "tokens": p_tok + c_tok,
                "prompt_tokens": p_tok,
                "completion_tokens": c_tok,
                "cached_tokens": int(r["cached_tokens"] or 0),
                "elapsed_sec": round(max(0.0, float(r["elapsed_sec"] or 0.0)), 2),
                "ttft_ms": int(r["ttft_ms"] or 0),
                "cost_usd": round(eff_cost, 4),
                "saved_usd": round(max(0.0, float(r["saved_usd"] or 0.0)), 4),
                "preview": scrub_audit_leaks(str(r["preview"] or "")).strip(),
            })
        return out
