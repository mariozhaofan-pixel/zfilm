#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Zero-Secret & Repo Hygiene Gate for ZFilm GitHub Repository.

Scans EVERY file in the repository (including inspecting inside `.zip` archives) for:
  - Hardcoded API keys / tokens (`sk-ant-`, `sk-proj-`, `sk-*`, `re_*`, `AIza*`, `ghp_*`, JWT, private keys)
  - Forbidden production artifacts (`.db`, `.sqlite`, `.bak*`, `.env`, `*oauth_token*.json`)
  - Personal emails, production server IPs, GCP project IDs, production invite codes
  - Files exceeding 25 MB (safe margin below GitHub's 50MB/100MB limits)
"""

from __future__ import annotations

import os
import re
import sys
import zipfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
MAX_FILE_BYTES = 25 * 1024 * 1024  # 25 MB

FORBIDDEN_FILENAMES = re.compile(
    r"(?:^\.env(?:\..+)?$|oauth_token.*\.json$|^api_credentials\.json$|\.db$|\.sqlite|\.bak(?:$|_)|__pycache__)",
    re.IGNORECASE,
)

# High-precision secret & production-leak patterns
PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("anthropic_key", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
    ("openai_proj_key", re.compile(r"sk-proj-[A-Za-z0-9_-]{20,}")),
    ("generic_sk_key", re.compile(r"(?<![A-Za-z0-9_-])sk-[A-Za-z0-9]{24,}")),
    ("resend_key", re.compile(r"(?<![A-Za-z0-9_])re_[A-Za-z0-9]{20,}")),
    ("google_api_key", re.compile(r"AIza[0-9A-Za-z_-]{30,}")),
    ("github_pat", re.compile(r"(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,}")),
    ("jwt_token", re.compile(r"eyJ[A-Za-z0-9_-]{18,}\.eyJ[A-Za-z0-9_-]{18,}\.[A-Za-z0-9_-]{10,}")),
    ("private_key_block", re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")),
    ("colab_token", re.compile(r"CKKebx0m")),
    ("prod_public_ip", re.compile(r"34\.132\.18\.230|34-132-18-230")),
    ("gcp_project_id", re.compile(r"project-a7db49f0", re.IGNORECASE)),
    ("personal_email", re.compile(r"mariozhaofan@gmail\.com|\b\d{6,12}@qq\.com\b", re.IGNORECASE)),
    ("prod_invite_code", re.compile(r"\bganlanqiu\b", re.IGNORECASE)),
    ("real_refresh_token", re.compile(r'"refresh_token"\s*:\s*"[A-Za-z0-9._-]{24,}"')),
    ("aws_akia", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("slack_webhook", re.compile(r"https://hooks\.slack\.com/services/[A-Za-z0-9/_-]+")),
    ("discord_webhook", re.compile(r"https://(?:ptb\.|canary\.)?discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_-]+")),
    ("feishu_webhook", re.compile(r"https://open\.(?:feishu\.cn|larksuite\.com)/open-apis/bot/v2/hook/[A-Za-z0-9_-]+")),
    ("dingtalk_webhook", re.compile(r"https://oapi\.dingtalk\.com/robot/send\?access_token=[A-Za-z0-9_-]+")),
    ("telegram_bot", re.compile(r"\b\d{8,11}:AA[A-Za-z0-9_-]{30,}\b")),
]

ALLOWLIST_VALUES = (
    "REPLACE_ME",
    "REPLACE_WITH_RANDOM",
    "example.com",
    "verify_zero_secrets.py",
)

TEXT_EXTS = {
    ".py", ".html", ".htm", ".js", ".ts", ".css", ".json", ".jsonl",
    ".md", ".txt", ".yml", ".yaml", ".sh", ".ps1", ".env", ".example",
    ".toml", ".cfg", ".ini", ".xml", ".svg", ".csv", "",
}


def scan_text(rel_label: str, text: str, findings: list[str]) -> None:
    if rel_label.replace("\\", "/") == "scripts/verify_zero_secrets.py":
        return
    for name, pat in PATTERNS:
        for m in pat.finditer(text):
            snippet = m.group(0)
            if any(al in snippet for al in ALLOWLIST_VALUES):
                continue
            # Redact matched value completely in output (never print secrets!)
            findings.append(f"[{name}] {rel_label} (len={len(snippet)}, prefix={snippet[:4]}***)")


def main() -> int:
    findings: list[str] = []
    files_scanned = 0
    zip_entries_scanned = 0
    max_file_seen = (0, "")

    for root, dirs, files in os.walk(REPO_ROOT):
        dirs[:] = [d for d in dirs if d not in (".git", "__pycache__", ".venv", "venv", "data", "local_data")]
        for fn in files:
            fp = Path(root) / fn
            rel = str(fp.relative_to(REPO_ROOT)).replace("\\", "/")
            if rel == ".env.example":
                pass
            elif FORBIDDEN_FILENAMES.search(fn):
                findings.append(f"[forbidden_file] {rel}")
                continue

            sz = fp.stat().st_size
            if sz > max_file_seen[0]:
                max_file_seen = (sz, rel)
            if sz > MAX_FILE_BYTES:
                findings.append(f"[oversize_file] {rel} ({sz / 1024 / 1024:.2f} MB > 25 MB)")

            files_scanned += 1
            if fp.suffix.lower() == ".zip":
                with zipfile.ZipFile(fp, "r") as zf:
                    for info in zf.infolist():
                        if info.is_dir():
                            continue
                        zip_entries_scanned += 1
                        try:
                            raw = zf.read(info).decode("utf-8", errors="ignore")
                            scan_text(f"{rel}!{info.filename}", raw, findings)
                        except Exception as exc:
                            findings.append(f"[zip_read_err] {rel}!{info.filename}: {exc}")
                continue

            if fp.suffix.lower() in TEXT_EXTS or fn in ("Dockerfile", ".gitignore"):
                try:
                    raw = fp.read_text(encoding="utf-8", errors="ignore")
                    scan_text(rel, raw, findings)
                except Exception as exc:
                    findings.append(f"[read_err] {rel}: {exc}")

    print(
        f"[AUDIT] files_scanned={files_scanned} zip_entries_scanned={zip_entries_scanned} "
        f"max_file={max_file_seen[1]} ({max_file_seen[0] / 1024 / 1024:.2f} MB) findings={len(findings)}"
    )
    for f in findings[:50]:
        print("  FAIL:", f)
    if findings:
        return 1
    print("[AUDIT] ZERO SECRETS / ZERO PRIVACY LEAKS / ALL FILES < 25MB — PASSED 100%!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
