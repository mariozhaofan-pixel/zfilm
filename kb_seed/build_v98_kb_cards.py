#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build, audit (0-leak regex + holdout + injection gate), and locally test ZFilm v9.8 KB cards."""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from cards_director import DIRECTOR_CARDS
from cards_scr_ast_gen import ASSET_CARDS, GENERAL_CARDS, SCREENWRITER_CARDS
from sanitizer_audit import audit_cards

OUT_CARDS_JSON = HERE / "zfilm_kb_v98_cards.json"
OUT_AUDIT_JSON = HERE / "zfilm_kb_v98_audit_report.json"

ALLOWED_DOMAINS = {"director", "screenwriter", "asset", "general"}


def build_and_audit() -> tuple[list[dict], dict]:
    all_cards = DIRECTOR_CARDS + SCREENWRITER_CARDS + ASSET_CARDS + GENERAL_CARDS

    # Validate structure, uniqueness, domain, and length density
    seen_ids: set[str] = set()
    seen_titles: set[str] = set()
    errors: list[str] = []

    enriched: list[dict] = []
    for c in all_cards:
        cid = c["id"].strip()
        dom = c["domain"].strip().lower()
        title = c["title"].strip()
        tags = c["tags"].strip()
        content = c["content"].strip()

        if cid in seen_ids:
            errors.append(f"Duplicate id: {cid}")
        seen_ids.add(cid)
        if title in seen_titles:
            errors.append(f"Duplicate title: {title}")
        seen_titles.add(title)
        if dom not in ALLOWED_DOMAINS:
            errors.append(f"Invalid domain for {cid}: {dom}")
        if not (10 <= len(title) <= 120):
            errors.append(f"Title length out of range for {cid}: {len(title)}")
        if not (20 <= len(tags) <= 200):
            errors.append(f"Tags length out of range for {cid}: {len(tags)}")
        if not (340 <= len(content) <= 1200):
            errors.append(f"Content length out of optimal range (340-1200) for {cid}: {len(content)}")

        enriched.append({
            "id": cid,
            "layer": "custom_card",
            "domain": dom,
            "source_file": "admin_custom",
            "title": title,
            "tags": tags,
            "content": content,
            "char_len": len(content),
            "quality_score": 1.35,
        })

    audit = audit_cards(enriched)
    by_dom = Counter(c["domain"] for c in enriched)
    lens = [c["char_len"] for c in enriched]
    summary = {
        "total_cards": len(enriched),
        "by_domain": dict(by_dom),
        "char_len_min": min(lens) if lens else 0,
        "char_len_max": max(lens) if lens else 0,
        "char_len_avg": round(sum(lens) / len(lens), 1) if lens else 0,
        "structural_errors": errors,
        "audit": audit,
        "preserved_mentions": {
            "Seedance": sum(1 for c in enriched if "Seedance" in (c["title"] + c["tags"] + c["content"])),
            "角色板": sum(1 for c in enriched if "角色板" in (c["title"] + c["tags"] + c["content"])),
        },
        "pass": (len(errors) == 0 and audit["clean"]),
    }

    OUT_CARDS_JSON.write_text(json.dumps(enriched, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_AUDIT_JSON.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return enriched, summary


if __name__ == "__main__":
    cards, summary = build_and_audit()
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if not summary["pass"]:
        sys.exit(1)
