#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZFilm Studio — Cross-Platform One-Click Personal Local Workbench Launcher.

Zero cloud server, zero domain, zero email service required:
  1. Auto-creates `.env` from `.env.example` on first run (if absent).
  2. Auto-initializes `./data/zfilm_admin.db` (with a pre-verified local creator/admin
     account so you can log in immediately without Resend/SMTP) and builds the
     1,077-card local SQLite FTS5 knowledge base (`./data/zfilm_kb.sqlite`).
  3. Starts both core backend (:8000) and Studio gateway (:18000), waits for health
     readiness, and automatically opens `http://127.0.0.1:18000` in your browser.
  4. Press Ctrl+C once to cleanly shut down both processes.

Usage:
  python start_workbench.py                 # Start local workbench & open browser
  python start_workbench.py --no-browser    # Start without opening browser
  python start_workbench.py --check         # Self-test dependencies, DB & 1,077-card KB
  python start_workbench.py --bind 0.0.0.0  # Also allow LAN access
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
for _p in (str(REPO_ROOT), str(SCRIPTS_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

REQUIRED_MODULES = ("fastapi", "uvicorn", "httpx", "pydantic")


def _check_dependencies() -> list[str]:
    missing: list[str] = []
    for mod in REQUIRED_MODULES:
        if importlib.util.find_spec(mod) is None:
            missing.append(mod)
    return missing


def _is_port_free(host: str, port: int) -> bool:
    check_host = "127.0.0.1" if host in ("0.0.0.0", "::", "") else host
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((check_host, port)) != 0


def _wait_for_health(url: str, proc: subprocess.Popen[Any], timeout_sec: float = 30.0) -> tuple[bool, str]:
    deadline = time.time() + timeout_sec
    last_err = "starting..."
    while time.time() < deadline:
        if proc.poll() is not None:
            return False, f"process exited early with code {proc.returncode}"
        try:
            req = urllib.request.Request(url, method="GET")
            with urllib.request.urlopen(req, timeout=2.0) as resp:
                if 200 <= resp.status < 300:
                    return True, "ok"
                last_err = f"HTTP {resp.status}"
        except Exception as e:
            last_err = str(e)
        time.sleep(0.5)
    return False, f"timeout ({timeout_sec:.0f}s): {last_err}"


def _detect_unconfigured_api_keys() -> list[str]:
    placeholders: list[str] = []
    for key in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY"):
        val = (os.environ.get(key) or "").strip()
        if not val or "REPLACE" in val.upper():
            placeholders.append(key)
    return placeholders


def _terminate_procs(*procs: subprocess.Popen[Any] | None) -> None:
    for p in procs:
        if p is not None and p.poll() is None:
            try:
                p.terminate()
            except Exception:
                pass
    deadline = time.time() + 5.0
    for p in procs:
        if p is None:
            continue
        rem = max(0.2, deadline - time.time())
        try:
            if p.poll() is None:
                p.wait(timeout=rem)
        except Exception:
            try:
                p.kill()
            except Exception:
                pass


def _print_banner(
    *,
    gateway_url: str,
    admin_url: str,
    data_dir: Path,
    adm_res: dict[str, Any],
    kb_res: dict[str, Any],
    missing_keys: list[str],
    created_env: bool,
) -> None:
    init_user = adm_res.get("admin_username") or os.environ.get("ZFILM_INIT_ADMIN_USER", "admin")
    init_pwd = os.environ.get("ZFILM_INIT_ADMIN_PASSWORD", "ChangeMeNow#2026")
    invite_code = adm_res.get("default_invite_code") or os.environ.get("ZFILM_DEFAULT_INVITE_CODE", "ZFILM2026_DEV")
    total_cards = kb_res.get("total_cards", 0)
    custom_cards = kb_res.get("custom_cards", 0)

    print("\n" + "=" * 66, flush=True)
    print("  ZFilm Studio v9.9 — 个人本地工作台（Local Workbench）", flush=True)
    print("=" * 66, flush=True)
    print(f"  主创作工作台 : {gateway_url}", flush=True)
    print(f"  知识库与后台 : {admin_url}", flush=True)
    print(f"  本地数据目录 : {data_dir}  (100% 存储于本机)", flush=True)
    print(f"  本地知识库   : {total_cards} 张 FTS5 规则卡（含 {custom_cards} 张自定义/精选卡）", flush=True)
    print("-" * 66, flush=True)
    print("  本地主创 / 管理员账号（已免邮箱验证激活，可直接登录）:", flush=True)
    print(f"    账号     : {init_user}", flush=True)
    if adm_res.get("created_admin"):
        print(f"    初始密码 : {init_pwd}", flush=True)
    else:
        print("    密码     : 使用你已设置的密码（首次默认见 .env 的 ZFILM_INIT_ADMIN_PASSWORD）", flush=True)
    print(f"    邀请码   : {invite_code}  (如需注册新号，未配邮件时验证码将直接打印在此终端)", flush=True)
    if created_env or missing_keys:
        print("-" * 66, flush=True)
        print(f"  [提示] 检测到以下模型 API Key 尚未填写真实密钥：{', '.join(missing_keys) or '请检查 .env'}", flush=True)
        print(f"         请编辑 {REPO_ROOT / '.env'} 填入后重启，即可开始 AI 剧本/资产/分镜创作！", flush=True)
        print("         （未填密钥前仍可先浏览界面与 /admin 本地知识库管理）", flush=True)
    print("=" * 66, flush=True)


def main() -> int:
    ap = argparse.ArgumentParser(description="ZFilm Studio One-Click Personal Local Workbench Launcher")
    ap.add_argument("--data-dir", default="", help="Override local data directory (default: ./data)")
    ap.add_argument("--bind", default="127.0.0.1", help="Gateway bind host (default: 127.0.0.1 for local-only)")
    ap.add_argument("--port", type=int, default=0, help="Gateway port (default: ZFILM_GATEWAY_PORT or 18000)")
    ap.add_argument("--backend-port", type=int, default=0, help="Backend port (default: ZFILM_BACKEND_PORT or 8000)")
    ap.add_argument("--no-browser", action="store_true", help="Do not auto-open browser after startup")
    ap.add_argument("--check", action="store_true", help="Self-check environment, DB & 1,077-card KB then exit")
    ap.add_argument("--no-create-env", action="store_true", help="Do not copy .env.example to .env automatically")
    ap.add_argument("--force-rebuild-kb", action="store_true", help="Force rebuild of local zfilm_kb.sqlite")
    args = ap.parse_args()

    if sys.version_info < (3, 10):
        print(f"[ERROR] Python 3.10+ required, current: {sys.version}", file=sys.stderr, flush=True)
        return 1

    missing_mods = _check_dependencies()
    if missing_mods:
        print(f"[ERROR] Missing required Python packages: {', '.join(missing_mods)}", file=sys.stderr, flush=True)
        print("        Please run: pip install -r requirements.txt", file=sys.stderr, flush=True)
        return 1

    import bootstrap_dev as boot

    created_env = boot._ensure_env_file(REPO_ROOT, allow_create=not args.no_create_env)

    data_dir = (
        Path(args.data_dir).resolve()
        if args.data_dir
        else Path(os.environ.get("ZFILM_DATA_DIR") or (REPO_ROOT / "data")).resolve()
    )
    os.environ["ZFILM_DATA_DIR"] = str(data_dir)
    os.environ["ZFILM_DB_PATH"] = str(data_dir / "zfilm_admin.db")
    os.environ["ZFILM_KB_PATH"] = str(data_dir / "zfilm_kb.sqlite")

    adm_res = boot.bootstrap_admin_db(data_dir)
    kb_res = boot.bootstrap_kb_sqlite(data_dir, force_rebuild=args.force_rebuild_kb)

    backend_host = "127.0.0.1"
    backend_port = args.backend_port or int(os.environ.get("ZFILM_BACKEND_PORT") or "8000")
    gateway_host = args.bind or os.environ.get("ZFILM_GATEWAY_HOST") or "127.0.0.1"
    gateway_port = args.port or int(os.environ.get("ZFILM_GATEWAY_PORT") or "18000")
    gateway_url = f"http://127.0.0.1:{gateway_port}/"
    admin_url = f"http://127.0.0.1:{gateway_port}/admin"
    missing_keys = _detect_unconfigured_api_keys()

    if args.check:
        report = {
            "ok": True,
            "mode": "local_workbench_check",
            "python": sys.version.split()[0],
            "dependencies_ok": True,
            "data_dir": str(data_dir),
            "admin_db": adm_res,
            "kb_sqlite": {
                "kb_path": kb_res["kb_path"],
                "total_cards": kb_res["total_cards"],
                "custom_cards": kb_res["custom_cards"],
                "fts_rows": kb_res["fts_rows"],
            },
            "ports": {
                "backend_port": backend_port,
                "backend_port_free": _is_port_free(backend_host, backend_port),
                "gateway_port": gateway_port,
                "gateway_port_free": _is_port_free(gateway_host, gateway_port),
            },
            "unconfigured_api_keys": missing_keys,
            "urls": {"studio": gateway_url, "admin": admin_url},
        }
        print(json.dumps(report, ensure_ascii=False, indent=2), flush=True)
        return 0

    for label, h, p in (("Backend", backend_host, backend_port), ("Gateway", gateway_host, gateway_port)):
        if not _is_port_free(h, p):
            print(f"[ERROR] {label} port {p} is already in use. Close the existing process or pass --port / --backend-port.", file=sys.stderr, flush=True)
            return 1

    upstream = f"http://{backend_host}:{backend_port}"
    env = dict(os.environ)
    env["ZFILM_DATA_DIR"] = str(data_dir)
    env["ZFILM_DB_PATH"] = str(data_dir / "zfilm_admin.db")
    env["ZFILM_KB_PATH"] = str(data_dir / "zfilm_kb.sqlite")
    env["ZFILM_UPSTREAM_URL"] = upstream
    env["PYTHONUNBUFFERED"] = "1"

    p_back: subprocess.Popen[Any] | None = None
    p_gw: subprocess.Popen[Any] | None = None

    def _sig_handler(_signum: int, _frame: Any) -> None:
        raise KeyboardInterrupt()

    try:
        signal.signal(signal.SIGTERM, _sig_handler)
    except Exception:
        pass

    try:
        print(f"[ZFilm] Launching local backend on {upstream} ...", flush=True)
        p_back = subprocess.Popen(
            [
                sys.executable, "-u", str(REPO_ROOT / "zfilm_opus_backend.py"),
                "--host", backend_host, "--port", str(backend_port),
                "--db-path", str(data_dir / "zfilm_admin.db"),
            ],
            cwd=str(REPO_ROOT),
            env=env,
        )
        ok_b, note_b = _wait_for_health(f"{upstream}/health", p_back, timeout_sec=30.0)
        if not ok_b:
            print(f"[ERROR] Local backend failed to become ready: {note_b}", file=sys.stderr, flush=True)
            return 1

        print(f"[ZFilm] Launching local workbench gateway on http://{gateway_host}:{gateway_port} ...", flush=True)
        p_gw = subprocess.Popen(
            [
                sys.executable, "-u", str(REPO_ROOT / "zfilm_live_audit_gateway.py"),
                "--host", gateway_host, "--port", str(gateway_port),
                "--upstream", upstream,
            ],
            cwd=str(REPO_ROOT),
            env=env,
        )
        ok_g, note_g = _wait_for_health(f"http://127.0.0.1:{gateway_port}/health", p_gw, timeout_sec=30.0)
        if not ok_g:
            print(f"[ERROR] Local gateway failed to become ready: {note_g}", file=sys.stderr, flush=True)
            return 1

        _print_banner(
            gateway_url=gateway_url,
            admin_url=admin_url,
            data_dir=data_dir,
            adm_res=adm_res,
            kb_res=kb_res,
            missing_keys=missing_keys,
            created_env=created_env,
        )
        print("  按 Ctrl+C 即可一键安全停止双服务并退出。\n", flush=True)

        if not args.no_browser:
            try:
                webbrowser.open(gateway_url)
            except Exception as e:
                print(f"[WARN] Could not auto-open browser ({e}); please open {gateway_url} manually.", flush=True)

        while True:
            if p_gw.poll() is not None:
                print(f"[ZFilm] Gateway exited with code {p_gw.returncode}.", flush=True)
                return int(p_gw.returncode or 0)
            if p_back.poll() is not None:
                print(f"[ZFilm] Backend exited with code {p_back.returncode}.", flush=True)
                return int(p_back.returncode or 1)
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\n[ZFilm] 正在安全关闭本地工作台双服务...", flush=True)
        return 0
    finally:
        _terminate_procs(p_gw, p_back)
        print("[ZFilm] 已干净退出。", flush=True)


if __name__ == "__main__":
    raise SystemExit(main())
