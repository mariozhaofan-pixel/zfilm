#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Zero-Leak Sanitization, Holdout Isolation & Prompt-Injection Audit Gate for ZFilm KB v9.8."""

from __future__ import annotations

import re
import os
from typing import Any

# 1. Holdout evaluation works — ABSOLUTELY 0 HITS PERMITTED
RE_HOLDOUT = re.compile(r"浮生裂隙|世顶杀", flags=re.IGNORECASE)

# 2. Forbidden external vendor / AI model / CLI flag / promo terms — ABSOLUTELY 0 HITS PERMITTED
# Explicitly PRESERVED: 角色板, Seedance 2.5, Seedance
FORBIDDEN_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("midjourney_brand", re.compile(r"midjourney|\bmj\b|mj\s*v\d|niji\s*\d*|\bsref\b|\bcref\b|\boref\b", flags=re.IGNORECASE)),
    ("mj_flags", re.compile(r"(?:^|[\s,(（])--(?:ar|v|sref|cref|niji|stylize|chaos|weird|iw|tile|no|p|profile|style|q|s|c|w|r|seed|stop|repeat|oref|ow|sw|cw|exp)\b", flags=re.IGNORECASE)),
    ("video_vendors", re.compile(r"\bsora\b|\bkling\b|可灵|\brunway\b|gen-?[234]\b|\bveo\b|\bpika\b|pikalabs|hailuo|海螺|minimax|\bvidu\b|jimeng|即梦|dreamina|\bluma\b|通义万相|\bwan\s*2(?:\.\d)?\b|wan2\.\d", flags=re.IGNORECASE)),
    ("image_vendors", re.compile(r"\bflux\b|stable\s*diffusion|\bsdxl\b|comfyui|controlnet|\blora\b|nano\s*banana|nanobanana|openlux|higgsfield|dall[-·\s]?e|civitai|imagen\s*\d?", flags=re.IGNORECASE)),
    ("llm_vendors", re.compile(r"gpt-?[345o]|chatgpt|openai|claude|anthropic|\bopus\b|\bsonnet\b|\bhaiku\b|gemini|deepseek|\bqwen\b|通义千问|unsloth|deepmind|\bgoogle\b|\bcolab\b|\bcursor\b", flags=re.IGNORECASE)),
    ("music_ai_vendors", re.compile(r"\bsuno\b|\budio\b", flags=re.IGNORECASE)),
    ("moke_brand", re.compile(r"\bmoke\b|mokehub|魔客", flags=re.IGNORECASE)),
    ("social_promo", re.compile(r"公众号|微信|扫码关注|私信领取|知识星球|小红书号|抖音号|付费进群|wechat|\bvx\s*[:：]|\bwx\s*[:：]|点击关注|关注我们|特别鸣谢|热心市民", flags=re.IGNORECASE)),
    ("external_urls", re.compile(r"https?://|www\.[a-z0-9\-]+\.[a-z]{2,}", flags=re.IGNORECASE)),
    ("prompt_injection", re.compile(r"ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompt|jailbreak|<tool_call\b|<zfilm_tool\b|忽略之前.*指令|无视.*系统指令", flags=re.IGNORECASE)),
    ("shell_exec", re.compile(r"(?:^|\s)(?:curl\s+-|wget\s+http|pip\s+install|npm\s+install|npx\s+|git\s+clone|rm\s+-rf|chmod\s+\+x)", flags=re.IGNORECASE)),
]

_DYN_SERVER_IP = os.getenv("ZFILM_SERVER_PUBLIC_IP", "").strip()
if _DYN_SERVER_IP:
    FORBIDDEN_PATTERNS.append(("server_public_ip", re.compile(re.escape(_DYN_SERVER_IP))))

# Pre-scrubbing helper for raw source text (before LLM/rule curation & final audit)
SCRUB_REPLACEMENTS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\[([^\]]+)\]\(https?://[^)]+\)"), r"\1"),
    (re.compile(r"https?://\S+"), ""),
    (re.compile(r"www\.[a-z0-9\-]+\.[a-z]{2,}\S*", flags=re.IGNORECASE), ""),
    (re.compile(r"(?:^|[\s,，])--(?:ar|v|sref|cref|niji|stylize|chaos|weird|iw|tile|no|p|profile|style|q|s|c|w|r|seed|stop|repeat|oref|ow|sw|cw|exp)(?:\s+[^\s,，;；。]+)*", flags=re.IGNORECASE), ""),
    (re.compile(r"midjourney(?:\s*v?\d+(?:\.\d+)?)?|\bmj\s*v?\d*(?:\.\d+)?\b|niji\s*\d*", flags=re.IGNORECASE), "静态概念出图"),
    (re.compile(r"stable\s*diffusion|\bsdxl\b|\bflux(?:\.\d)?\b|nano\s*banana|nanobanana|openlux|higgsfield|dall[-·\s]?e|comfyui|controlnet", flags=re.IGNORECASE), "视觉出图引擎"),
    (re.compile(r"\bsora\b|\bkling\b|可灵|\brunway\b|gen-?[234]\b|\bveo\b|\bpika\b|hailuo|海螺|minimax|\bvidu\b|jimeng|即梦|dreamina|\bluma\b|通义万相|\bwan\s*2(?:\.\d)?\b|wan2\.\d", flags=re.IGNORECASE), "视频生成模型"),
    (re.compile(r"\bmoke\b|mokehub|魔客", flags=re.IGNORECASE), "影视词库"),
    (re.compile(r"\bsuno\b|\budio\b", flags=re.IGNORECASE), "配乐引擎"),
    (re.compile(r"gpt-?[345o]|chatgpt|openai|claude|anthropic|\bopus\b|\bsonnet\b|\bhaiku\b|gemini|deepseek|\bqwen\b|通义千问|unsloth|deepmind|\bgoogle\b|\bcolab\b|\bcursor\b|\blora\b", flags=re.IGNORECASE), "创作系统"),
]


def pre_scrub_text(text: str) -> str:
    s = str(text or "")
    for pat, repl in SCRUB_REPLACEMENTS:
        s = pat.sub(repl, s)
    s = re.sub(r"[ \t]{2,}", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def audit_text(text: str, context: str = "") -> list[dict[str, str]]:
    """Return list of violations; empty list means 100% CLEAN."""
    violations: list[dict[str, str]] = []
    if not text:
        return violations
    for m in RE_HOLDOUT.finditer(text):
        violations.append({
            "rule": "HOLDOUT_FORBIDDEN",
            "match": m.group(0),
            "context": context,
            "snippet": text[max(0, m.start() - 20): min(len(text), m.end() + 20)],
        })
    for name, pat in FORBIDDEN_PATTERNS:
        for m in pat.finditer(text):
            violations.append({
                "rule": name,
                "match": m.group(0),
                "context": context,
                "snippet": text[max(0, m.start() - 25): min(len(text), m.end() + 25)],
            })
    return violations


def audit_cards(cards: list[dict[str, Any]]) -> dict[str, Any]:
    """Audit a batch of KB cards across id/title/tags/content/source_file."""
    all_violations: list[dict[str, str]] = []
    for idx, c in enumerate(cards):
        cid = str(c.get("id") or f"card_{idx}")
        for field in ("title", "tags", "content", "source_file"):
            val = str(c.get(field) or "")
            vs = audit_text(val, context=f"{cid}.{field}")
            all_violations.extend(vs)
    return {
        "total_cards": len(cards),
        "violation_count": len(all_violations),
        "clean": len(all_violations) == 0,
        "violations": all_violations[:100],
    }


if __name__ == "__main__":
    # Self-test: ensure preserved terms pass and forbidden terms trigger
    ok_sample = "Seedance 2.5 角色板零文字三格定妆与电影物理守恒法则"
    bad_sample = "Midjourney --ar 16:9 Sora 可灵 MOKE 浮生裂隙 https://example.com"
    assert audit_text(ok_sample) == [], f"False positive: {audit_text(ok_sample)}"
    bad_hits = audit_text(bad_sample)
    assert len(bad_hits) >= 6, f"Missed bad hits: {bad_hits}"
    print(f"sanitizer_audit self-test PASSED (ok=0, bad={len(bad_hits)})")
