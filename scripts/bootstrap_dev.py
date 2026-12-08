#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZFilm Studio One-Command Collaborator Bootstrap & Local Launcher.

What this script does (zero external dependencies beyond `.env` API keys):
  1. Loads `.env` (or creates `.env` from `.env.example` if missing).
  2. Initializes `./data/zfilm_admin.db` and creates the first `role='admin'` account
     from `ZFILM_INIT_ADMIN_USER` / `ZFILM_INIT_ADMIN_PASSWORD` / `ZFILM_INIT_ADMIN_EMAIL`.
  3. Builds `./data/zfilm_kb.sqlite` (SQLite FTS5 CJK bigram index) from:
       - `zfilm_skill_packs.json` (built-in dual creative skills + ASSET_PREPRODUCTION.md)
       - `zfilm_kb_extra_docs.json` (extended cinematic & storyboard specs)
       - `kb_seed/zfilm_kb_v98_cards.json` (68 curated v9.8 production rule cards)
  4. With `--init-only`: exits after verification. Otherwise starts backend (:8000) & gateway (:18000).
"""

from __future__ import annotations

import argparse
import json
import os
import secrets
import shutil
import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


def _load_dotenv_file(env_path: Path) -> None:
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        ln = raw.strip()
        if not ln or ln.startswith("#") or "=" not in ln:
            continue
        k, v = ln.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def _ensure_env_file(repo_root: Path, *, allow_create: bool) -> bool:
    env_p = repo_root / ".env"
    ex_p = repo_root / ".env.example"
    created = False
    if not env_p.is_file() and allow_create and ex_p.is_file():
        shutil.copy2(ex_p, env_p)
        created = True
    _load_dotenv_file(env_p)
    if not os.environ.get("ZFILM_ADMIN_TOKEN") or "REPLACE" in os.environ.get("ZFILM_ADMIN_TOKEN", ""):
        os.environ["ZFILM_ADMIN_TOKEN"] = f"zfadm-{secrets.token_hex(16)}"
    return created


def bootstrap_admin_db(data_dir: Path) -> dict[str, Any]:
    import zfilm_admin_store as st_mod

    data_dir.mkdir(parents=True, exist_ok=True)
    db_path = data_dir / "zfilm_admin.db"
    store = st_mod.ZFilmAdminStore(db_path=db_path)

    # Ensure initial admin user exists
    init_user = (os.getenv("ZFILM_INIT_ADMIN_USER", "admin") or "admin").strip().lstrip("@").lower()
    init_pwd = (os.getenv("ZFILM_INIT_ADMIN_PASSWORD", "ChangeMeNow#2026") or "ChangeMeNow#2026").strip()
    init_email = (os.getenv("ZFILM_INIT_ADMIN_EMAIL", "admin@example.com") or "admin@example.com").strip().lower()

    created_admin = False
    with store._lock, store._connect() as conn:
        adm_row = conn.execute(
            "SELECT id, username, role, status FROM users WHERE LOWER(role) = 'admin' AND LOWER(status) = 'active' LIMIT 1"
        ).fetchone()
        if adm_row is None:
            existing = conn.execute("SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1", (init_user,)).fetchone()
            now_s = st_mod._utc_now()
            if existing is not None:
                conn.execute(
                    "UPDATE users SET role = 'admin', status = 'active', kb_access = 1 WHERE id = ?",
                    (int(existing["id"]),),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO users (
                        username, display_name, password_hash, password_cipher,
                        role, kb_access, daily_limit, status, personal_key,
                        created_at, email, email_verified
                    ) VALUES (?, ?, ?, ?, 'admin', 1, 9999, 'active', ?, ?, ?, 1)
                    """,
                    (
                        init_user,
                        init_user.upper(),
                        store._hash_password(init_pwd),
                        store._encrypt_secret(init_pwd),
                        store._generate_personal_key(),
                        now_s,
                        init_email,
                    ),
                )
            conn.commit()
            created_admin = True
        adm_cnt = int(
            conn.execute("SELECT COUNT(*) FROM users WHERE LOWER(role) = 'admin' AND LOWER(status) = 'active'").fetchone()[0]
        )

    return {
        "db_path": str(db_path),
        "created_admin": created_admin,
        "admin_username": init_user,
        "active_admin_count": adm_cnt,
        "default_invite_code": store.get_first_enabled_invite_code(),
    }


def bootstrap_kb_sqlite(data_dir: Path, *, force_rebuild: bool = False) -> dict[str, Any]:
    import zfilm_kb_engine as kb_mod

    data_dir.mkdir(parents=True, exist_ok=True)
    kb_path = data_dir / "zfilm_kb.sqlite"
    engine = kb_mod.ZFilmKBEngine(db_path=kb_path)

    stats_before = engine.get_stats()
    need_build = force_rebuild or int(stats_before.get("total_cards") or 0) == 0
    if need_build:
        engine.build_index(
            skill_packs_path=REPO_ROOT / "zfilm_skill_packs.json",
            extra_docs_path=REPO_ROOT / "zfilm_kb_extra_docs.json",
        )

    # Seed curated v9.8 rule cards (`kb_seed/zfilm_kb_v98_cards.json`) into `custom_card` layer
    seed_path = REPO_ROOT / "kb_seed" / "zfilm_kb_v98_cards.json"
    seeded_count = 0
    if seed_path.is_file():
        cards = json.loads(seed_path.read_text(encoding="utf-8"))
        if isinstance(cards, dict) and isinstance(cards.get("cards"), list):
            cards = cards["cards"]
        if isinstance(cards, list):
            for c in cards:
                if not isinstance(c, dict):
                    continue
                cid = str(c.get("card_id") or c.get("id") or "").strip()
                title = str(c.get("title") or "").strip()
                content = str(c.get("content") or c.get("body") or "").strip()
                domain = str(c.get("domain") or "general").strip().lower()
                tags = c.get("tags") or ""
                if not title or not content:
                    continue
                engine.upsert_custom_card(
                    card_id=cid or None,
                    domain=domain,
                    title=title,
                    tags=tags,
                    content=content,
                )
                seeded_count += 1

    stats_after = engine.get_stats()
    with sqlite3.connect(str(kb_path), timeout=15.0) as conn:
        fts_cnt = int(conn.execute("SELECT COUNT(*) FROM kb_fts").fetchone()[0])
    return {
        "kb_path": str(kb_path),
        "total_cards": int(stats_after.get("total_cards") or 0),
        "custom_cards": int((stats_after.get("by_layer") or {}).get("custom_card") or 0),
        "fts_rows": fts_cnt,
        "seeded_v98_cards": seeded_count,
        "by_domain": stats_after.get("by_domain") or {},
    }


def launch_local_servers(data_dir: Path) -> int:
    backend_host = os.getenv("ZFILM_BACKEND_HOST", "127.0.0.1")
    backend_port = os.getenv("ZFILM_BACKEND_PORT", "8000")
    gateway_host = os.getenv("ZFILM_GATEWAY_HOST", "0.0.0.0")
    gateway_port = os.getenv("ZFILM_GATEWAY_PORT", "18000")
    upstream = f"http://{backend_host}:{backend_port}"

    env = dict(os.environ)
    env["ZFILM_DATA_DIR"] = str(data_dir)
    env["ZFILM_DB_PATH"] = str(data_dir / "zfilm_admin.db")
    env["ZFILM_KB_PATH"] = str(data_dir / "zfilm_kb.sqlite")
    env["ZFILM_UPSTREAM_URL"] = upstream

    print(f"\n[ZFilm] Starting Backend on http://{backend_host}:{backend_port} ...", flush=True)
    p_back = subprocess.Popen(
        [sys.executable, "-u", str(REPO_ROOT / "zfilm_opus_backend.py"),
         "--host", backend_host, "--port", backend_port, "--db-path", str(data_dir / "zfilm_admin.db")],
        cwd=str(REPO_ROOT),
        env=env,
    )
    time.sleep(2.0)

    print(f"[ZFilm] Starting Gateway on http://{gateway_host}:{gateway_port} -> {upstream} ...", flush=True)
    print(f"[ZFilm] Studio UI : http://127.0.0.1:{gateway_port}/", flush=True)
    print(f"[ZFilm] Admin UI  : http://127.0.0.1:{gateway_port}/admin", flush=True)
    p_gw = subprocess.Popen(
        [sys.executable, "-u", str(REPO_ROOT / "zfilm_live_audit_gateway.py"),
         "--host", gateway_host, "--port", gateway_port, "--upstream", upstream],
        cwd=str(REPO_ROOT),
        env=env,
    )
    try:
        return p_gw.wait()
    except KeyboardInterrupt:
        print("\n[ZFilm] Shutting down services...", flush=True)
        return 0
    finally:
        for proc in (p_gw, p_back):
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except Exception:
                    proc.kill()


def main() -> int:
    ap = argparse.ArgumentParser(description="ZFilm Studio Collaborator Bootstrap & Local Launcher")
    ap.add_argument("--data-dir", default="", help="Override data directory (default: ZFILM_DATA_DIR or ./data)")
    ap.add_argument("--init-only", action="store_true", help="Initialize DB + KB SQLite only, do not launch servers")
    ap.add_argument("--force-rebuild-kb", action="store_true", help="Force full rebuild of zfilm_kb.sqlite")
    ap.add_argument("--no-create-env", action="store_true", help="Do not copy .env.example to .env automatically")
    args = ap.parse_args()

    created_env = _ensure_env_file(REPO_ROOT, allow_create=not args.no_create_env)
    if created_env:
        print("[WARN] Created `.env` from `.env.example`. Please fill in your ANTHROPIC_API_KEY / OPENAI_API_KEY / OPENLUX_API_KEY!", flush=True)

    data_dir = Path(args.data_dir).resolve() if args.data_dir else Path(os.getenv("ZFILM_DATA_DIR") or (REPO_ROOT / "data")).resolve()
    os.environ["ZFILM_DATA_DIR"] = str(data_dir)
    os.environ["ZFILM_DB_PATH"] = str(data_dir / "zfilm_admin.db")
    os.environ["ZFILM_KB_PATH"] = str(data_dir / "zfilm_kb.sqlite")

    adm_res = bootstrap_admin_db(data_dir)
    kb_res = bootstrap_kb_sqlite(data_dir, force_rebuild=args.force_rebuild_kb)
    print(json.dumps({"ok": True, "data_dir": str(data_dir), "admin_db": adm_res, "kb_sqlite": kb_res}, ensure_ascii=False, indent=2), flush=True)

    if args.init_only:
        return 0
    return launch_local_servers(data_dir)


if __name__ == "__main__":
    raise SystemExit(main())
