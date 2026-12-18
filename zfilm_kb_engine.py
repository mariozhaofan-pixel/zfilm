#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZFilm Cloud On-Demand Knowledge Base Engine (`zfilm_kb.sqlite`, stdlib + SQLite FTS5).

Design guarantees:
  1. Zero heavy dependencies: pure Python stdlib + SQLite WAL + FTS5 with CJK bigram + ASCII tokenization (<15ms).
  2. Strict 1h Prompt Cache compatibility: `format_tail_injection(hits)` is designed to be appended ONLY to the
     tail of the latest user message, never mutating the cached `system` prefix.
  3. Hard security & compliance isolation:
     - Never indexes held-out evaluation works (`浮生裂隙` / `世顶杀`).
     - Never indexes or returns forbidden vendor/infra words (`claude|anthropic|opus|qwen|unsloth|lora|colab|openlux` + optional `ZFILM_SERVER_PUBLIC_IP`).
     - Strictly skips internal `openlux-image` pack in `zfilm_skill_packs.json`.
     - Preserves all administrator `custom_card` rows across full index rebuilds.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent

VALID_DOMAINS: tuple[str, ...] = ("director", "screenwriter", "asset", "style", "qc", "general")
ALLOWED_SKILL_PACKS: frozenset[str] = frozenset({"director-seedance-prompt", "viral-screenwriter"})

_SERVER_PUBLIC_IP = (os.getenv("ZFILM_SERVER_PUBLIC_IP", "") or "").strip()
_SERVER_PUBLIC_IP_PAT = (
    f"|{re.escape(_SERVER_PUBLIC_IP)}|{re.escape(_SERVER_PUBLIC_IP.replace('.', '-'))}\\.sslip\\.io"
    if _SERVER_PUBLIC_IP
    else ""
)
RE_HOLDOUT_FORBIDDEN = re.compile(r"浮生裂隙|世顶杀")
RE_VENDOR_FORBIDDEN = re.compile(
    r"claude|anthropic|opus|qwen|unsloth|lora|colab|openlux|"
    r"higgsfield|gemini|\bcursor\b|openai|chatgpt|google|deepmind" + _SERVER_PUBLIC_IP_PAT,
    flags=re.IGNORECASE,
)
_VENDOR_SCRUB_LIST: list[tuple[re.Pattern[str], str]] = []
if _SERVER_PUBLIC_IP:
    _VENDOR_SCRUB_LIST.append(
        (
            re.compile(
                f"{re.escape(_SERVER_PUBLIC_IP)}|{re.escape(_SERVER_PUBLIC_IP.replace('.', '-'))}\\.sslip\\.io",
                flags=re.IGNORECASE,
            ),
            "[internal]",
        )
    )
_VENDOR_SCRUB_LIST.extend(
    [
        (re.compile(r"openlux[-_]?image|openlux", flags=re.IGNORECASE), "zfilm-visual"),
        (re.compile(r"higgsfield(?:\.ai)?", flags=re.IGNORECASE), "zfilm-visual"),
        (
            re.compile(
                r"claude(?:[-_\s]*(?:code|opus|sonnet|haiku|[0-9.]+))*|anthropic(?:'s)?|"
                r"opus(?:\s*[-_0-9.]+)?|qwen(?:\s*[-_0-9.a-z]*)?|unsloth|"
                r"(?:rs|q|multi[-_])?lora|"
                r"google(?:[-_\s]*(?:colab|deepmind|gemini))?|deepmind|colab(?:\s*pro\+?)?|"
                r"gemini(?:[-_\s]*(?:pro|flash|ultra|[0-9.]+))*|"
                r"openai(?:'s)?|chatgpt|\bcursor\b",
                flags=re.IGNORECASE,
            ),
            "ZFilm",
        ),
    ]
)
RE_VENDOR_SCRUB_SUBS: tuple[tuple[re.Pattern[str], str], ...] = tuple(_VENDOR_SCRUB_LIST)

RE_FLYWHEEL_DIRTY = re.compile(
    r"<zfilm_tool\b|<tool_call\b|<function=|\[undefined\]|例行版本维护|未能生成有效内容|请求失败：network error",
    flags=re.IGNORECASE,
)
RE_TRIVIAL_PROMPT = re.compile(
    r"^(?:你好|您好|在吗|hello|hi|hey|ok|测试|test|Reply\s+only\s+with\s+OK)[\s。！!？?]*$",
    flags=re.IGNORECASE,
)
RE_CJK_RUN = re.compile(r"[\u4e00-\u9fff]+")
RE_ASCII_TOK = re.compile(r"[a-z0-9][a-z0-9_.-]{0,30}", flags=re.IGNORECASE)
RE_MD_HEADING = re.compile(r"^(#{1,4})\s+(.+?)\s*$", flags=re.MULTILINE)

_STOP_BIGRAMS: frozenset[str] = frozenset({
    "的是", "一个", "我们", "可以", "进行", "需要", "不要", "如果", "或者", "以及",
    "但是", "因为", "所以", "这个", "那个", "什么", "怎么", "如何", "使用", "当前",
    "以下", "以上", "其中", "包括", "相关", "通过", "根据", "按照", "必须", "应该",
})


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def resolve_default_kb_path() -> Path:
    env_p = os.environ.get("ZFILM_KB_PATH", "").strip()
    if env_p:
        return Path(env_p)
    env_data = (os.environ.get("ZFILM_DATA_DIR", "").strip() or os.environ.get("ZFILM_WORK_DIR", "").strip())
    if env_data:
        return Path(env_data) / "zfilm_kb.sqlite"
    vps_data = Path("/opt/zfilm/data")
    if sys.platform != "win32" and vps_data.is_dir() and os.access(vps_data, os.W_OK):
        return vps_data / "zfilm_kb.sqlite"
    return HERE / "data" / "zfilm_kb.sqlite"


def sanitize_kb_text(text: str) -> str:
    """Scrub forbidden vendor/infra words so indexed cards and outputs strictly have 0 hits."""
    if not text:
        return ""
    s = str(text)
    for pat, repl in RE_VENDOR_SCRUB_SUBS:
        s = pat.sub(repl, s)
    # Final safety sweep in case any substring survived
    if RE_VENDOR_FORBIDDEN.search(s):
        s = RE_VENDOR_FORBIDDEN.sub("ZFilm", s)
    return s


def contains_holdout(text: str) -> bool:
    return bool(text and RE_HOLDOUT_FORBIDDEN.search(text))


def normalize_domain(domain: str | None) -> str:
    d = (domain or "").strip().lower()
    if d in VALID_DOMAINS:
        return d
    if d in ("writer", "script", "screenplay", "dialogue"):
        return "screenwriter"
    if d in ("storyboard", "seedance", "director_storyboard", "director_vl", "vl"):
        return "director"
    if d in ("asset_board", "character", "prop", "scene", "image", "visual_asset"):
        return "asset"
    if d in ("lighting", "camera", "look", "aesthetic"):
        return "style"
    if d in ("validator", "audit", "check", "review", "critique"):
        return "qc"
    return "general"


def infer_kb_domain(text: str, route: str = "") -> str | None:
    """Infer target KB domain from user text and/or gateway route."""
    r = (route or "").strip().lower()
    if r in ("screenwriter", "writer"):
        return "screenwriter"
    if r in ("asset_board", "visual_asset_gen"):
        return "asset"
    if r in ("validator",):
        return "qc"
    if r in ("director", "director_vl"):
        # Refine director sub-domains
        t = text or ""
        if re.search(r"角色板|身份板|三视图|资产预制|02F|02B|定妆|空镜基准|道具图", t, re.I):
            return "asset"
        if re.search(r"光影|影调|色温|焦段|镜头质感|写实|风格规则|民俗写实奇幻|folk-fantasy-realism|style|lighting", t, re.I):
            return "style"
        if re.search(r"验收|审片|校验|穿帮|反轴|核查|质检|validator", t, re.I):
            return "qc"
        return "director"

    t = text or ""
    if re.search(r"角色板|身份板|三视图|资产预制|02F|02B|定妆|静态资产|道具图", t, re.I):
        return "asset"
    if re.search(r"Seedance|五栏|运镜与时间轴|分镜|CUT\s*\d+|机位|轴线|视听拆戏|画面写作|01B|方言|口音|萌宝|萌宠|画布执行|05I|05H|02M", t, re.I):
        return "director"
    if re.search(r"剧本|编剧|对白|台词|潜台词|人设|梗概|大纲|短剧|改稿|诊断|场面调度|可演对手戏|场景质感|scene-performance|scene-texture|九维评估|剧作方法卡|project-evaluation|craft-|Coffee\s*Break", t, re.I):
        return "screenwriter"
    if re.search(r"光影|色温|影调|氛围|视觉风格|胶片|实拍质感|民俗写实奇幻|folk-fantasy-realism", t, re.I):
        return "style"
    if re.search(r"验收|审片|校验|穿帮|合规|质检|扣分", t, re.I):
        return "qc"
    return None


# Compatibility alias for callers checking `infer_query_domain`
infer_query_domain = infer_kb_domain


def tokenize_for_fts(text: str, *, for_query: bool = False) -> str:
    """Produce space-separated CJK bigrams + ASCII words for SQLite FTS5 unicode61."""
    if not text:
        return ""
    tokens: list[str] = []
    seen: set[str] = set()

    def _add(tok: str) -> None:
        if not tok:
            return
        if for_query:
            if tok in seen:
                return
            seen.add(tok)
        tokens.append(tok)

    for m in RE_ASCII_TOK.finditer(text.lower()):
        w = m.group(0).strip("._-")
        if len(w) >= 2:
            _add(w)

    for m in RE_CJK_RUN.finditer(text):
        run = m.group(0)
        n = len(run)
        if n == 1:
            _add(run)
        else:
            for i in range(n - 1):
                bg = run[i : i + 2]
                if for_query and bg in _STOP_BIGRAMS:
                    continue
                _add(bg)

    if for_query:
        return " ".join(tokens[:28])
    return " ".join(tokens)


def _classify_skill_domain(skill_name: str, rel_path: str, title: str, content: str) -> str:
    low_path = (rel_path or "").lower()
    low_title = (title or "").lower()
    if skill_name == "viral-screenwriter":
        return "screenwriter"
    if any(k in low_path for k in ("asset-preproduction", "02b_character", "02f_", "character_board", "prop", "scene_board")):
        return "asset"
    if any(k in low_path for k in ("style", "lighting", "04a_", "texture", "camera", "look", "folk-fantasy-realism")):
        return "style"
    if any(k in low_path for k in ("qc", "validator", "audit", "checklist", "qa", "review", "02k_")):
        return "qc"
    if any(k in low_path for k in ("01b_picture_writing", "05i_regional_accents", "05h_child_pet_performance", "02m_canvas_execution", "seedance_25_action")):
        return "director"
    if re.search(r"角色板|身份板|三视图|资产预制|盖头|02F|02B", title + " " + content[:240], re.I):
        return "asset"
    if re.search(r"验收|质检|校验|核查|穿帮|自检|红线清单", low_title, re.I):
        return "qc"
    if re.search(r"光影|色温|影调|实拍质感|风格|民俗写实奇幻", low_title, re.I):
        return "style"
    if skill_name == "director-seedance-prompt":
        return "director"
    return "general"


def _extract_tags(domain: str, rel_path: str, title: str, content: str) -> str:
    tags: list[str] = [domain]
    stem = Path(rel_path).stem if rel_path else ""
    low_rel = (rel_path or "").lower()
    if stem and stem.lower() not in ("skill", "readme", "index"):
        tags.append(sanitize_kb_text(stem)[:32])
    path_tag_rules: tuple[tuple[str, tuple[str, ...]], ...] = (
        ("01b_picture_writing", ("01B", "画面写作", "并发动作")),
        ("seedance_25_action", ("动作样例", "武戏")),
        ("scene-performance", ("scene-performance", "场面调度", "可演对手戏")),
        ("scene-texture", ("scene-texture", "场景质感")),
        ("05i_regional_accents", ("05I", "方言", "口音")),
        ("05h_child_pet_performance", ("05H", "萌宝", "萌宠")),
        ("02m_canvas_execution", ("02M", "画布执行")),
        ("folk-fantasy-realism", ("民俗写实奇幻", "folk-fantasy-realism")),
        ("project-evaluation", ("九维评估", "project-evaluation")),
        ("craft-", ("剧作方法卡", "craft")),
    )
    for needle, extra_tags in path_tag_rules:
        if needle in low_rel:
            for tg in extra_tags:
                if tg not in tags and len(tags) < 8:
                    tags.append(tg)
    for kw in (
        "Seedance", "01B", "02F", "02B", "02K", "02I", "02M", "04A", "05H", "05I",
        "画面写作", "场面调度", "可演对手戏", "场景质感",
        "五栏", "轴线", "分镜", "运镜", "画布执行", "方言", "口音", "萌宝", "萌宠",
        "民俗写实奇幻", "九维评估", "剧作方法卡",
        "角色身份板", "资产预制", "三视图", "对白", "潜台词", "剧本诊断", "短剧", "反轴",
        "光影", "声音设计", "微表演", "翻唱", "口型同步", "节拍", "局部窄修",
    ):
        if kw.lower() in (title + "\n" + content[:600]).lower() and kw not in tags:
            tags.append(kw)
        if len(tags) >= 8:
            break
    return ",".join(tags)


def _chunk_markdown_sections(
    text: str,
    *,
    doc_title: str,
    min_chars: int = 300,
    max_chars: int = 1400,
) -> list[tuple[str, str]]:
    """Split markdown text by `##`/`###` headings into 300~1400 char chunks."""
    clean = (text or "").replace("\r\n", "\n").strip()
    if not clean:
        return []
    # Strip YAML frontmatter
    if clean.startswith("---\n"):
        end_fm = clean.find("\n---\n", 4)
        if end_fm != -1:
            clean = clean[end_fm + 5 :].strip()

    matches = list(RE_MD_HEADING.finditer(clean))
    raw_sections: list[tuple[str, str]] = []
    if not matches:
        raw_sections.append((doc_title, clean))
    else:
        if matches[0].start() > 40:
            raw_sections.append((doc_title, clean[: matches[0].start()].strip()))
        for idx, m in enumerate(matches):
            sec_title = m.group(2).strip()
            start = m.start()
            end = matches[idx + 1].start() if idx + 1 < len(matches) else len(clean)
            sec_body = clean[start:end].strip()
            if sec_body:
                raw_sections.append((sec_title, sec_body))

    # Merge tiny sections (<min_chars) with adjacent section when combined <= max_chars
    merged: list[tuple[str, str]] = []
    for title, body in raw_sections:
        if merged and len(merged[-1][1]) < min_chars and (len(merged[-1][1]) + len(body) + 2) <= max_chars:
            prev_t, prev_b = merged[-1]
            merged[-1] = (prev_t, prev_b + "\n\n" + body)
        else:
            merged.append((title, body))

    # Split oversized sections (>max_chars) cleanly along paragraph boundaries
    chunks: list[tuple[str, str]] = []
    for title, body in merged:
        if len(body) <= max_chars:
            chunks.append((title, body))
            continue
        paras = [p.strip() for p in re.split(r"\n{2,}", body) if p.strip()]
        buf = ""
        part_idx = 1
        for p in paras:
            if len(p) > max_chars:
                if buf:
                    chunks.append((f"{title} ({part_idx})" if part_idx > 1 else title, buf))
                    part_idx += 1
                    buf = ""
                for off in range(0, len(p), max_chars - 80):
                    seg = p[off : off + max_chars - 80].strip()
                    if seg:
                        chunks.append((f"{title} ({part_idx})", seg))
                        part_idx += 1
                continue
            if buf and len(buf) + len(p) + 2 > max_chars:
                chunks.append((f"{title} ({part_idx})" if part_idx > 1 else title, buf))
                part_idx += 1
                buf = p
            else:
                buf = (buf + "\n\n" + p) if buf else p
        if buf:
            if chunks and len(buf) < min_chars and (len(chunks[-1][1]) + len(buf) + 2) <= max_chars:
                chunks[-1] = (chunks[-1][0], chunks[-1][1] + "\n\n" + buf)
            else:
                chunks.append((f"{title} ({part_idx})" if part_idx > 1 else title, buf))
    return chunks


def _extract_flywheel_user_prompt(ev: dict[str, Any]) -> str:
    raw = str(ev.get("prompt") or "").strip()
    if not raw:
        msgs = ev.get("messages") or []
        if isinstance(msgs, list):
            for m in reversed(msgs):
                if isinstance(m, dict) and m.get("role") == "user":
                    c = m.get("content")
                    if isinstance(c, str):
                        raw = c.strip()
                    elif isinstance(c, list):
                        raw = "\n".join(str(x.get("text") or "") for x in c if isinstance(x, dict) and x.get("type") == "text").strip()
                    if raw:
                        break
    m = re.search(r"【本轮(?:用户指令|具体创作/修订指令)】\s*\n+([\s\S]+)$", raw)
    if m:
        raw = m.group(1).strip()
    return raw


class ZFilmKBEngine:
    """Thread-safe SQLite FTS5 On-Demand Knowledge Base Engine."""

    def __init__(self, db_path: str | Path | None = None) -> None:
        self.db_path = Path(db_path) if db_path else resolve_default_kb_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        return conn

    def _init_schema(self) -> None:
        with self._lock:
            conn = self._connect()
            try:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS kb_cards (
                        id TEXT PRIMARY KEY,
                        layer TEXT NOT NULL,
                        domain TEXT NOT NULL,
                        source_file TEXT NOT NULL DEFAULT '',
                        title TEXT NOT NULL,
                        tags TEXT NOT NULL DEFAULT '',
                        content TEXT NOT NULL,
                        tokens_text TEXT NOT NULL DEFAULT '',
                        char_len INTEGER NOT NULL DEFAULT 0,
                        quality_score REAL NOT NULL DEFAULT 1.0,
                        created_at TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_kb_cards_layer ON kb_cards(layer);
                    CREATE INDEX IF NOT EXISTS idx_kb_cards_domain ON kb_cards(domain);

                    CREATE VIRTUAL TABLE IF NOT EXISTS kb_fts USING fts5(
                        card_id UNINDEXED,
                        layer UNINDEXED,
                        domain UNINDEXED,
                        title_tok,
                        tags_tok,
                        body_tok,
                        tokenize='unicode61'
                    );

                    CREATE TABLE IF NOT EXISTS kb_meta (
                        key TEXT PRIMARY KEY,
                        value TEXT NOT NULL
                    );
                    """
                )
                conn.commit()
            finally:
                conn.close()

    def _insert_card_unlocked(self, conn: sqlite3.Connection, card: dict[str, Any]) -> None:
        title_tok = tokenize_for_fts(card["title"])
        tags_tok = tokenize_for_fts(card["tags"])
        body_tok = tokenize_for_fts(card["content"])
        conn.execute(
            """
            INSERT OR REPLACE INTO kb_cards
            (id, layer, domain, source_file, title, tags, content, tokens_text, char_len, quality_score, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                card["id"],
                card["layer"],
                card["domain"],
                card["source_file"],
                card["title"],
                card["tags"],
                card["content"],
                title_tok[:200],
                len(card["content"]),
                float(card.get("quality_score", 1.0)),
                card["created_at"],
                card["updated_at"],
            ),
        )
        conn.execute("DELETE FROM kb_fts WHERE card_id = ?", (card["id"],))
        conn.execute(
            """
            INSERT INTO kb_fts (card_id, layer, domain, title_tok, tags_tok, body_tok)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (card["id"], card["layer"], card["domain"], title_tok, tags_tok, body_tok),
        )

    def _load_skill_rule_cards(self, skill_packs_path: Path | None) -> list[dict[str, Any]]:
        cards: list[dict[str, Any]] = []
        now = _utc_now()
        sp = skill_packs_path or (HERE / "zfilm_skill_packs.json")
        if not sp.is_file():
            return cards
        try:
            raw = json.loads(sp.read_text(encoding="utf-8"))
        except Exception:
            return cards

        for sk in raw.get("skills") or []:
            if not isinstance(sk, dict):
                continue
            sk_name = str(sk.get("name") or "").strip()
            # Strictly allow ONLY director-seedance-prompt & viral-screenwriter; skip openlux-image!
            if sk_name not in ALLOWED_SKILL_PACKS:
                continue

            docs: list[tuple[str, str]] = []
            if sk.get("skillMd"):
                docs.append((f"{sk_name}/SKILL.md", str(sk["skillMd"])))
            refs = sk.get("references") or {}
            if isinstance(refs, dict):
                for rel_p, body in sorted(refs.items()):
                    if body and str(body).strip():
                        docs.append((f"{sk_name}/{rel_p}", str(body)))

            for src_file, md_txt in docs:
                if contains_holdout(md_txt):
                    continue
                safe_md = sanitize_kb_text(md_txt)
                doc_stem = Path(src_file).stem
                chunks = _chunk_markdown_sections(safe_md, doc_title=doc_stem, min_chars=300, max_chars=1400)
                for c_idx, (c_title, c_body) in enumerate(chunks):
                    if len(c_body) < 80:
                        continue
                    if contains_holdout(c_title) or contains_holdout(c_body):
                        continue
                    clean_title = sanitize_kb_text(c_title)[:120]
                    clean_body = sanitize_kb_text(c_body)
                    dom = _classify_skill_domain(sk_name, src_file, clean_title, clean_body)
                    tags = _extract_tags(dom, src_file, clean_title, clean_body)
                    cid = "sr_" + hashlib.sha1(f"{src_file}|{c_idx}|{clean_title}".encode("utf-8")).hexdigest()[:14]
                    cards.append({
                        "id": cid,
                        "layer": "skill_rule",
                        "domain": dom,
                        "source_file": sanitize_kb_text(src_file),
                        "title": clean_title,
                        "tags": tags,
                        "content": clean_body,
                        "quality_score": 1.15 if src_file.endswith("SKILL.md") else 1.0,
                        "created_at": now,
                        "updated_at": now,
                    })
        return cards

    def _load_extra_doc_cards(self, extra_docs_path: Path | None) -> list[dict[str, Any]]:
        """Load portable extra docs (`zfilm_kb_extra_docs.json`) split by `skill_rule` or `case_study`."""
        cards: list[dict[str, Any]] = []
        now = _utc_now()
        ed = extra_docs_path or (HERE / "zfilm_kb_extra_docs.json")
        if not ed.is_file():
            return cards
        try:
            raw = json.loads(ed.read_text(encoding="utf-8"))
        except Exception:
            return cards

        for doc in raw.get("docs") or []:
            if not isinstance(doc, dict):
                continue
            md_txt = str(doc.get("content") or "").strip()
            src_file = str(doc.get("source_file") or doc.get("id") or "extra_doc").strip()
            title_prefix = str(doc.get("title_prefix") or "").strip()
            if not md_txt or contains_holdout(md_txt) or contains_holdout(src_file) or contains_holdout(title_prefix):
                continue

            doc_kind = str(doc.get("kind") or "skill_rule").strip().lower()
            if doc_kind not in ("skill_rule", "case_study"):
                doc_kind = "skill_rule"
            dom = normalize_domain(str(doc.get("domain") or ("screenwriter" if doc_kind == "case_study" else "director")))
            safe_md = sanitize_kb_text(md_txt)
            doc_stem = Path(src_file).stem or str(doc.get("id") or "extra_doc")

            min_c = 350 if doc_kind == "case_study" else 300
            max_c = 1400
            base_score = float(doc.get("quality_score") or (0.98 if doc_kind == "case_study" else 1.12))

            base_tags: list[str] = []
            raw_tags = doc.get("tags") or []
            if isinstance(raw_tags, list):
                for t in raw_tags:
                    ts = sanitize_kb_text(str(t).strip())
                    if ts and ts not in base_tags:
                        base_tags.append(ts)
            if doc_kind == "case_study" and "case_study" not in base_tags:
                base_tags.append("case_study")

            chunks = _chunk_markdown_sections(safe_md, doc_title=doc_stem, min_chars=min_c, max_chars=max_c)
            for c_idx, (c_title, c_body) in enumerate(chunks):
                if len(c_body) < 80:
                    continue
                if contains_holdout(c_title) or contains_holdout(c_body):
                    continue
                full_title = f"{title_prefix} · {c_title}" if (title_prefix and title_prefix not in c_title) else c_title
                clean_title = sanitize_kb_text(full_title)[:120]
                clean_body = sanitize_kb_text(c_body)
                if RE_VENDOR_FORBIDDEN.search(clean_title) or RE_VENDOR_FORBIDDEN.search(clean_body):
                    continue

                extracted = _extract_tags(dom, src_file, clean_title, clean_body).split(",")
                merged_tags: list[str] = []
                for tg in base_tags + extracted:
                    tgs = tg.strip()
                    if tgs and tgs not in merged_tags:
                        merged_tags.append(tgs)
                    if len(merged_tags) >= 8:
                        break

                prefix_id = "cs_" if doc_kind == "case_study" else "ed_"
                cid = prefix_id + hashlib.sha1(f"{src_file}|{c_idx}|{clean_title}".encode("utf-8")).hexdigest()[:14]
                cards.append({
                    "id": cid,
                    "layer": "skill_rule",
                    "domain": dom,
                    "source_file": sanitize_kb_text(src_file),
                    "title": clean_title,
                    "tags": ",".join(merged_tags),
                    "content": clean_body,
                    "quality_score": base_score,
                    "created_at": now,
                    "updated_at": now,
                })
        return cards

    def _load_flywheel_exemplar_cards(self, flywheel_jsonl_path: Path | None, max_cards: int = 120) -> list[dict[str, Any]]:
        now = _utc_now()
        cand_paths: list[Path] = []
        if flywheel_jsonl_path:
            cand_paths.append(Path(flywheel_jsonl_path))
        else:
            env_fw = os.environ.get("ZFILM_FLYWHEEL_DIR", "").strip()
            if env_fw:
                p = Path(env_fw)
                cand_paths.append(p if p.suffix.lower() == ".jsonl" else (p / "raw_events_all.jsonl"))
            cand_paths.append(Path("/opt/zfilm/data/training_flywheel/raw_events_all.jsonl"))
            cand_paths.append(HERE / "backups_20261129" / "raw_events_all.jsonl")

        fw_path = next((p for p in cand_paths if p.is_file()), None)
        if fw_path is None:
            return []

        scored: list[tuple[float, dict[str, Any]]] = []
        seen_fps: set[str] = set()
        try:
            with open(fw_path, "r", encoding="utf-8", errors="replace") as f:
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
                    if str(ev.get("status") or "") != "ok" or int(ev.get("http_status") or 200) >= 400:
                        continue
                    ep = str(ev.get("endpoint") or "")
                    if ep not in ("/v1/chat/completions", "/web-api/chat"):
                        continue
                    rsp = str(ev.get("response") or "").strip()
                    if len(rsp) < 400:
                        continue
                    if RE_FLYWHEEL_DIRTY.search(rsp):
                        continue
                    prompt_u = _extract_flywheel_user_prompt(ev)
                    if not prompt_u or RE_TRIVIAL_PROMPT.match(prompt_u):
                        continue
                    # Strict holdout & forbidden check across raw event
                    joined_chk = prompt_u + "\n" + rsp
                    if contains_holdout(joined_chk) or RE_VENDOR_FORBIDDEN.search(joined_chk):
                        continue

                    fp = hashlib.sha1(re.sub(r"\s+", "", rsp)[:240].encode("utf-8", errors="replace")).hexdigest()[:16]
                    if fp in seen_fps:
                        continue
                    seen_fps.add(fp)

                    track = str(ev.get("track") or "")
                    route = str(ev.get("route") or "")
                    dom = normalize_domain(track if track and track != "general" else (infer_kb_domain(prompt_u + "\n" + rsp[:400], route) or "general"))

                    # Quality score favoring structured high-value deliverables
                    q_score = 1.0
                    if "【运镜与时间轴】" in rsp and "CUT " in rsp:
                        q_score += 0.65
                    if "【资产提示词】" in rsp or "角色身份板" in rsp:
                        q_score += 0.50
                    if "△" in rsp and dom == "screenwriter":
                        q_score += 0.50
                    if 700 <= len(rsp) <= 6000:
                        q_score += 0.25

                    p_snip = sanitize_kb_text(prompt_u.replace("\n", " ").strip())[:180]
                    r_snip = sanitize_kb_text(rsp)[:680].strip()
                    condensed = f"【典型需求】{p_snip}\n【高分示范节选】\n{r_snip}"
                    if len(condensed) > 900:
                        condensed = condensed[:897] + "..."
                    if contains_holdout(condensed) or RE_VENDOR_FORBIDDEN.search(condensed):
                        continue

                    title = f"高分样板 · {p_snip[:34]}"
                    uid = str(ev.get("event_uid") or fp)
                    cid = "pf_" + hashlib.sha1(uid.encode("utf-8", errors="replace")).hexdigest()[:14]
                    card = {
                        "id": cid,
                        "layer": "private_flywheel",
                        "domain": dom,
                        "source_file": fw_path.name,
                        "title": title,
                        "tags": _extract_tags(dom, "", title, condensed),
                        "content": condensed,
                        "quality_score": round(q_score, 3),
                        "created_at": str(ev.get("ts_utc") or now),
                        "updated_at": now,
                    }
                    scored.append((q_score, card))
        except Exception:
            return []

        scored.sort(key=lambda x: (-x[0], x[1]["id"]))
        return [c for _, c in scored[:max_cards]]

    def build_index(
        self,
        skill_packs_path: str | Path | None = None,
        flywheel_jsonl_path: str | Path | None = None,
        extra_docs_path: str | Path | None = None,
    ) -> dict[str, Any]:
        """Rebuild `skill_rule` (including extra docs) and `private_flywheel` layers while preserving all `custom_card` rows."""
        t0 = time.perf_counter()
        sp_path = Path(skill_packs_path) if skill_packs_path else None
        fw_path = Path(flywheel_jsonl_path) if flywheel_jsonl_path else None
        ed_path = Path(extra_docs_path) if extra_docs_path else None

        skill_cards = self._load_skill_rule_cards(sp_path)
        extra_cards = self._load_extra_doc_cards(ed_path)
        flywheel_cards = self._load_flywheel_exemplar_cards(fw_path, max_cards=120)
        built_at = _utc_now()

        with self._lock:
            conn = self._connect()
            try:
                # Snapshot existing custom cards so they are 100% preserved
                custom_rows = [
                    dict(r)
                    for r in conn.execute("SELECT * FROM kb_cards WHERE layer = 'custom_card'").fetchall()
                ]
                conn.execute("DELETE FROM kb_cards WHERE layer IN ('skill_rule', 'private_flywheel')")
                conn.execute("DELETE FROM kb_fts")

                for c in skill_cards:
                    self._insert_card_unlocked(conn, c)
                for c in extra_cards:
                    self._insert_card_unlocked(conn, c)
                for c in flywheel_cards:
                    self._insert_card_unlocked(conn, c)
                for c in custom_rows:
                    self._insert_card_unlocked(conn, c)

                conn.execute(
                    "INSERT OR REPLACE INTO kb_meta (key, value) VALUES ('built_at', ?)",
                    (built_at,),
                )
                conn.commit()
            finally:
                conn.close()

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        return {"elapsed_ms": elapsed_ms, "stats": self.get_stats()}

    def search(
        self,
        query: str,
        domain: str | None = None,
        include_private: bool = True,
        top_k: int = 4,
        max_chars: int = 2600,
    ) -> list[dict[str, Any]]:
        """Fast (<15ms) FTS5 BM25 + domain/tag weighted search."""
        q_clean = (query or "").strip()
        if not q_clean:
            return []
        toks = tokenize_for_fts(q_clean, for_query=True).split()
        if not toks:
            return []

        fts_query = " OR ".join(f'"{t.replace(chr(34), "")}"' for t in toks if t)
        if not fts_query:
            return []

        norm_dom = normalize_domain(domain) if (domain and str(domain).strip().lower() not in ("", "all", "auto")) else None
        limit_cand = max(int(top_k or 4) * 10, 36)

        with self._lock:
            conn = self._connect()
            try:
                sql = """
                    SELECT c.id, c.layer, c.domain, c.source_file, c.title, c.tags, c.content, c.quality_score,
                           bm25(kb_fts, 0.0, 0.0, 0.0, 4.0, 3.0, 1.0) AS raw_bm25
                    FROM kb_fts
                    JOIN kb_cards c ON c.id = kb_fts.card_id
                    WHERE kb_fts MATCH ?
                """
                params: list[Any] = [fts_query]
                if not include_private:
                    sql += " AND c.layer = 'skill_rule'"
                sql += " ORDER BY raw_bm25 ASC LIMIT ?"
                params.append(limit_cand)
                rows = conn.execute(sql, params).fetchall()
            except sqlite3.OperationalError:
                return []
            finally:
                conn.close()

        q_low = q_clean.lower()
        ranked: list[tuple[float, dict[str, Any]]] = []
        for r in rows:
            content = sanitize_kb_text(str(r["content"] or ""))
            title = sanitize_kb_text(str(r["title"] or ""))
            if contains_holdout(title) or contains_holdout(content):
                continue
            # SQLite bm25 returns negative numbers (more negative = better match)
            base_score = max(0.01, -float(r["raw_bm25"] or 0.0))
            boost = float(r["quality_score"] or 1.0)
            c_dom = str(r["domain"] or "general")
            c_layer = str(r["layer"] or "skill_rule")
            if norm_dom:
                if c_dom == norm_dom:
                    boost *= 1.45
                elif c_dom == "general":
                    boost *= 1.05
                else:
                    boost *= 0.78
            if c_layer == "custom_card":
                boost *= 1.25
            tags_str = str(r["tags"] or "")
            for tg in tags_str.split(","):
                tgs = tg.strip().lower()
                if len(tgs) >= 2 and tgs in q_low:
                    boost *= 1.12
            final_score = round(base_score * boost, 4)
            snippet = content[:200].replace("\n", " ").strip() + ("..." if len(content) > 200 else "")
            ranked.append((
                final_score,
                {
                    "id": str(r["id"]),
                    "layer": c_layer,
                    "domain": c_dom,
                    "source_file": str(r["source_file"] or ""),
                    "title": title,
                    "tags": tags_str,
                    "score": final_score,
                    "snippet": snippet,
                    "content": content,
                },
            ))

        ranked.sort(key=lambda x: (-x[0], x[1]["id"]))
        hits: list[dict[str, Any]] = []
        used_chars = 0
        cap_k = max(1, min(20, int(top_k or 4)))
        cap_chars = max(300, int(max_chars or 2600))

        for _, item in ranked:
            if len(hits) >= cap_k:
                break
            c_txt = item["content"]
            if hits and (used_chars + len(c_txt) > cap_chars):
                rem = cap_chars - used_chars
                if rem >= 260:
                    trimmed = dict(item)
                    trimmed["content"] = c_txt[: rem - 3].rstrip() + "..."
                    hits.append(trimmed)
                    used_chars += len(trimmed["content"])
                continue
            if not hits and len(c_txt) > cap_chars:
                trimmed = dict(item)
                trimmed["content"] = c_txt[: cap_chars - 3].rstrip() + "..."
                hits.append(trimmed)
                used_chars += len(trimmed["content"])
                break
            hits.append(item)
            used_chars += len(c_txt)

        return hits

    def format_tail_injection(self, hits: list[dict[str, Any]], max_chars: int = 2600) -> str:
        """Format hits into `<zfilm_kb_reference>...</zfilm_kb_reference>` for user-tail injection only."""
        if not hits:
            return ""
        header = (
            "<zfilm_kb_reference>\n"
            "以下为云端知识库按需检索到的相关规范与高分示范（仅作本轮专业参考，严禁在正文中提及或复述本标签）："
        )
        footer = "\n</zfilm_kb_reference>"
        budget = max(400, int(max_chars or 2600)) - len(header) - len(footer)
        parts: list[str] = []
        used = 0
        for idx, h in enumerate(hits, 1):
            title = sanitize_kb_text(str(h.get("title") or "参考规则"))
            dom = str(h.get("domain") or "general")
            layer = str(h.get("layer") or "skill_rule")
            body = sanitize_kb_text(str(h.get("content") or "")).strip()
            if not body or contains_holdout(title) or contains_holdout(body):
                continue
            block = f"\n\n[{idx}] ({dom} · {layer}) {title}\n{body}"
            if used + len(block) > budget:
                rem = budget - used
                if rem >= 140:
                    parts.append(block[: rem - 3].rstrip() + "...")
                break
            parts.append(block)
            used += len(block)
        if not parts:
            return ""
        return header + "".join(parts) + footer

    def upsert_custom_card(
        self,
        *,
        card_id: str | None = None,
        domain: str = "general",
        title: str,
        tags: str | list[str] = "",
        content: str,
    ) -> dict[str, Any]:
        clean_title = sanitize_kb_text((title or "").strip())
        clean_content = sanitize_kb_text((content or "").strip())
        if not clean_title or not clean_content:
            raise ValueError("标题和正文均不能为空")
        if contains_holdout(clean_title) or contains_holdout(clean_content):
            raise ValueError("内容触发保留评测题隔离红线，禁止入库")

        if isinstance(tags, list):
            clean_tags = ",".join(sanitize_kb_text(str(x).strip()) for x in tags if str(x).strip())
        else:
            clean_tags = sanitize_kb_text(str(tags or "").strip())
        dom = normalize_domain(domain)
        now = _utc_now()
        cid = (card_id or "").strip() or f"cc_{uuid.uuid4().hex[:14]}"

        with self._lock:
            conn = self._connect()
            try:
                existing = conn.execute("SELECT created_at, layer FROM kb_cards WHERE id = ?", (cid,)).fetchone()
                if existing and existing["layer"] != "custom_card":
                    raise ValueError("仅允许编辑自定义私有卡 (custom_card)")
                created_at = str(existing["created_at"]) if existing else now
                card = {
                    "id": cid,
                    "layer": "custom_card",
                    "domain": dom,
                    "source_file": "admin_custom",
                    "title": clean_title[:160],
                    "tags": clean_tags[:200],
                    "content": clean_content[:4000],
                    "quality_score": 1.35,
                    "created_at": created_at,
                    "updated_at": now,
                }
                self._insert_card_unlocked(conn, card)
                conn.commit()
            finally:
                conn.close()

        return {
            "id": card["id"],
            "layer": card["layer"],
            "domain": card["domain"],
            "source_file": card["source_file"],
            "title": card["title"],
            "tags": card["tags"],
            "content": card["content"],
            "char_len": len(card["content"]),
            "created_at": card["created_at"],
            "updated_at": card["updated_at"],
        }

    def delete_custom_card(self, card_id: str) -> bool:
        cid = (card_id or "").strip()
        if not cid:
            return False
        with self._lock:
            conn = self._connect()
            try:
                cur = conn.execute("DELETE FROM kb_cards WHERE id = ? AND layer = 'custom_card'", (cid,))
                deleted = cur.rowcount > 0
                if deleted:
                    conn.execute("DELETE FROM kb_fts WHERE card_id = ?", (cid,))
                conn.commit()
                return deleted
            finally:
                conn.close()

    def list_custom_cards(self) -> list[dict[str, Any]]:
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    "SELECT id, layer, domain, source_file, title, tags, content, char_len, created_at, updated_at "
                    "FROM kb_cards WHERE layer = 'custom_card' ORDER BY updated_at DESC"
                ).fetchall()
                return [dict(r) for r in rows]
            finally:
                conn.close()

    def get_stats(self) -> dict[str, Any]:
        with self._lock:
            conn = self._connect()
            try:
                total = int(conn.execute("SELECT COUNT(*) FROM kb_cards").fetchone()[0])
                by_layer = {"skill_rule": 0, "private_flywheel": 0, "custom_card": 0}
                for row in conn.execute("SELECT layer, COUNT(*) AS cnt FROM kb_cards GROUP BY layer").fetchall():
                    by_layer[str(row["layer"])] = int(row["cnt"])
                by_domain: dict[str, int] = {}
                for row in conn.execute("SELECT domain, COUNT(*) AS cnt FROM kb_cards GROUP BY domain ORDER BY cnt DESC").fetchall():
                    by_domain[str(row["domain"])] = int(row["cnt"])
                meta_row = conn.execute("SELECT value FROM kb_meta WHERE key = 'built_at'").fetchone()
                built_at = str(meta_row["value"]) if meta_row else ""
            finally:
                conn.close()

        size_bytes = self.db_path.stat().st_size if self.db_path.is_file() else 0
        return {
            "total_cards": total,
            "by_layer": by_layer,
            "by_domain": by_domain,
            "db_size_mb": round(size_bytes / (1024 * 1024), 3),
            "built_at": built_at,
            "db_path": str(self.db_path),
        }


_DEFAULT_ENGINE_LOCK = threading.Lock()
_DEFAULT_ENGINE: ZFilmKBEngine | None = None


def get_default_kb_engine(db_path: str | Path | None = None) -> ZFilmKBEngine:
    global _DEFAULT_ENGINE
    if db_path is not None:
        return ZFilmKBEngine(db_path=db_path)
    with _DEFAULT_ENGINE_LOCK:
        if _DEFAULT_ENGINE is None:
            _DEFAULT_ENGINE = ZFilmKBEngine()
        return _DEFAULT_ENGINE


get_kb_engine = get_default_kb_engine


if __name__ == "__main__":
    eng = ZFilmKBEngine()
    res = eng.build_index()
    print(json.dumps({"ok": True, **res}, ensure_ascii=False, indent=2))
