#!/usr/bin/env python3
"""Universal Multi-Format Document Parser for ZFilm Studio (`/web-api/parse-doc`).

Supported Formats:
  - `.docx` (Microsoft Word screenplays, treatments, project bibles)
  - `.pdf` (PDF scripts, storyboards, research papers — via PyMuPDF `fitz` or `pypdf`)
  - `.xlsx` / `.xlsm` (Excel character sheets, shot lists — via `openpyxl`)
  - `.csv` / `.tsv` (Tabular asset/shot sheets)
  - `.epub` (Novels & reference books — stdlib `zipfile` + HTML stripper, zero external deps!)
  - `.srt` / `.vtt` / `.ass` (Reference film subtitles — strips noisy timecode clutter or keeps clean beats)
  - `.json` / `.jsonl` (Structured canvas/prompt exports)
  - `.txt` / `.md` / `.rtf` (Auto-detects UTF-8, UTF-8-SIG, UTF-16, GB18030/GBK so old Chinese scripts never garble!)
"""

from __future__ import annotations

import csv
import html
import io
import json
import re
import zipfile
from pathlib import Path
from typing import Any


def decode_text_bytes(raw: bytes) -> str:
    if not raw:
        return ""
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw.decode("utf-8-sig", errors="replace")
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        try:
            return raw.decode("utf-16")
        except UnicodeDecodeError:
            pass
    # Only try BOM-less UTF-16 if null bytes are prevalent (avoid misdecoding even-length GBK as Hangul UTF-16!)
    sample = raw[:4096]
    if len(raw) % 2 == 0 and sample.count(b"\x00") > max(4, len(sample) // 8):
        for enc in ("utf-16-le", "utf-16-be"):
            try:
                return raw.decode(enc)
            except UnicodeDecodeError:
                continue
    for enc in ("utf-8", "gb18030", "big5", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _parse_rtf(raw: bytes) -> str:
    txt = decode_text_bytes(raw)
    # Strip non-body RTF metadata header groups (fonttbl/colortbl/stylesheet/info)
    txt = re.sub(r"\{\\(?:fonttbl|colortbl|stylesheet|info|pict)\b[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", "", txt, flags=re.IGNORECASE)
    # Decode RTF Unicode escapes (`\uNNNN?`) and hex byte escapes (`\'xx`)
    def _u_repl(m: re.Match[str]) -> str:
        n = int(m.group(1))
        if n < 0:
            n += 65536
        return chr(n) if 0 <= n <= 0x10FFFF else ""
    txt = re.sub(r"\\u(-?\d+)[? ]?", _u_repl, txt)
    def _hex_run_repl(m: re.Match[str]) -> str:
        bs = bytes(int(h, 16) for h in re.findall(r"\\'([0-9a-fA-F]{2})", m.group(0)))
        return decode_text_bytes(bs)
    txt = re.sub(r"(?:\\'[0-9a-fA-F]{2})+", _hex_run_repl, txt)
    txt = re.sub(r"\\(?:par|line)\b ?", "\n", txt)
    txt = re.sub(r"\\tab\b ?", "\t", txt)
    txt = re.sub(r"\\[a-zA-Z]+-?\d* ?|\\[^a-zA-Z\s]|[{}]", "", txt)
    return re.sub(r"\n{3,}", "\n\n", txt).strip()


def _strip_html_tags(raw_html: str) -> str:
    txt = re.sub(r"<(script|style)[^>]*>[\s\S]*?</\1>", "", raw_html, flags=re.IGNORECASE)
    txt = re.sub(r"</?(p|div|br|h[1-6]|li|tr)[^>]*>", "\n", txt, flags=re.IGNORECASE)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = html.unescape(txt)
    return re.sub(r"\n{3,}", "\n\n", txt).strip()


def _parse_docx(raw: bytes) -> str:
    try:
        import docx  # type: ignore

        doc = docx.Document(io.BytesIO(raw))
        parts: list[str] = []
        for p in doc.paragraphs:
            t = p.text.strip()
            if t:
                parts.append(t)
        for tbl in doc.tables:
            for row in tbl.rows:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells]
                if any(cells):
                    parts.append(" | ".join(cells))
        return "\n\n".join(parts)
    except ImportError:
        # Pure-stdlib fallback reading `word/document.xml` directly from `.docx` zip!
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            xml_bytes = zf.read("word/document.xml")
        xml_str = decode_text_bytes(xml_bytes)
        xml_str = re.sub(r"</w:p>", "\n", xml_str)
        xml_str = re.sub(r"<[^>]+>", "", xml_str)
        return re.sub(r"\n{3,}", "\n\n", html.unescape(xml_str)).strip()


def _parse_pdf(raw: bytes) -> str:
    try:
        import fitz  # PyMuPDF

        doc = fitz.open(stream=raw, filetype="pdf")
        pages = []
        for idx, page in enumerate(doc, start=1):
            t = page.get_text("text").strip()
            if t:
                pages.append(f"--- [第 {idx} 页] ---\n{t}")
        return "\n\n".join(pages)
    except ImportError:
        pass

    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(raw))
        pages = []
        for idx, page in enumerate(reader.pages, start=1):
            t = (page.extract_text() or "").strip()
            if t:
                pages.append(f"--- [第 {idx} 页] ---\n{t}")
        return "\n\n".join(pages)
    except ImportError as exc:
        raise RuntimeError("服务端缺少 PDF 解析组件 (pymupdf / pypdf)") from exc


def _parse_xlsx(raw: bytes) -> str:
    import openpyxl  # type: ignore

    wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True, read_only=True)
    sheets_out: list[str] = []
    for name in wb.sheetnames:
        ws = wb[name]
        rows_txt: list[str] = [f"### 工作表：{name}"]
        for row in ws.iter_rows(values_only=True):
            vals = [str(v).strip() if v is not None else "" for v in row]
            if any(vals):
                rows_txt.append(" | ".join(vals))
        if len(rows_txt) > 1:
            sheets_out.append("\n".join(rows_txt))
    return "\n\n".join(sheets_out)


def _parse_epub(raw: bytes) -> str:
    chunks: list[str] = []
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        names = sorted(
            n for n in zf.namelist() if n.lower().endswith((".xhtml", ".html", ".htm")) and "nav" not in n.lower()
        )
        for name in names:
            t = _strip_html_tags(decode_text_bytes(zf.read(name)))
            if len(t) > 20:
                chunks.append(t)
    return "\n\n".join(chunks)


def _parse_subtitles(text: str, ext: str) -> str:
    lines_out: list[str] = []
    if ext == ".ass":
        for line in text.splitlines():
            if line.startswith("Dialogue:"):
                parts = line.split(",", 9)
                if len(parts) == 10:
                    start_t, end_t, dialogue = parts[1].strip(), parts[2].strip(), parts[9].strip()
                    clean_d = re.sub(r"\{[^}]*\}", "", dialogue).replace("\\N", " ").strip()
                    if clean_d:
                        lines_out.append(f"[{start_t}-{end_t}] {clean_d}")
        return "\n".join(lines_out)

    # .srt / .vtt
    blocks = re.split(r"\r?\n\r?\n", text.strip())
    for b in blocks:
        b_lines = [x.strip() for x in b.splitlines() if x.strip() and x.strip() != "WEBVTT"]
        if not b_lines:
            continue
        if b_lines[0].isdigit():
            b_lines = b_lines[1:]
        if not b_lines:
            continue
        if "-->" in b_lines[0]:
            ts = b_lines[0].split("-->")[0].strip()[:8]
            body = " ".join(b_lines[1:]).strip()
            body = re.sub(r"<[^>]+>", "", body)
            if body:
                lines_out.append(f"[{ts}] {body}")
        else:
            lines_out.append(" ".join(b_lines))
    return "\n".join(lines_out)


def split_into_sections(text: str, max_section_chars: int = 8000) -> list[dict[str, Any]]:
    """Split long novels/scripts into selectable chapters/episodes so users can feed target chapters cleanly."""
    clean = text.strip()
    if len(clean) <= max_section_chars:
        return [{"index": 1, "title": "全文内容", "chars": len(clean), "content": clean}]

    heading_re = re.compile(
        r"(?m)^(?:#{1,3}\s+.+|第[零一二三四五六七八九十百千万0-9]+[章节集回场幕][^\n]{0,40}|---\s*\[第\s*\d+\s*页\]\s*---|\d+-\d+\s+[^\n]{1,35})$"
    )
    matches = list(heading_re.finditer(clean))
    sections: list[dict[str, Any]] = []

    if len(matches) >= 2:
        bounds = [0] + [m.start() for m in matches] + [len(clean)]
        buf = ""
        buf_title = "开篇 / 前言"
        for i in range(len(bounds) - 1):
            seg = clean[bounds[i] : bounds[i + 1]].strip()
            if not seg:
                continue
            first_line = seg.splitlines()[0].strip()[:42]
            if len(buf) + len(seg) <= max_section_chars:
                if not buf:
                    buf_title = first_line
                buf = f"{buf}\n\n{seg}".strip() if buf else seg
            else:
                if buf:
                    sections.append({"index": len(sections) + 1, "title": buf_title, "chars": len(buf), "content": buf})
                buf = seg
                buf_title = first_line
        if buf:
            sections.append({"index": len(sections) + 1, "title": buf_title, "chars": len(buf), "content": buf})
        if sections:
            return sections[:160]

    # Fallback fixed-size paragraph chunking
    for start in range(0, len(clean), max_section_chars):
        chunk = clean[start : start + max_section_chars]
        idx = len(sections) + 1
        sections.append(
            {
                "index": idx,
                "title": f"片段 {idx} ({start + 1}~{min(len(clean), start + max_section_chars)} 字)",
                "chars": len(chunk),
                "content": chunk,
            }
        )
    return sections[:160]


def parse_uploaded_document(filename: str, raw_bytes: bytes) -> dict[str, Any]:
    ext = Path(filename).suffix.lower()
    if ext == ".docx":
        extracted = _parse_docx(raw_bytes)
    elif ext == ".pdf":
        extracted = _parse_pdf(raw_bytes)
    elif ext in (".xlsx", ".xlsm"):
        extracted = _parse_xlsx(raw_bytes)
    elif ext == ".epub":
        extracted = _parse_epub(raw_bytes)
    elif ext in (".srt", ".vtt", ".ass"):
        extracted = _parse_subtitles(decode_text_bytes(raw_bytes), ext)
    elif ext in (".csv", ".tsv"):
        delim = "\t" if ext == ".tsv" else ","
        rows = list(csv.reader(io.StringIO(decode_text_bytes(raw_bytes)), delimiter=delim))
        extracted = "\n".join(" | ".join(c.strip() for c in r) for r in rows if any(c.strip() for c in r))
    elif ext in (".json", ".jsonl"):
        raw_txt = decode_text_bytes(raw_bytes).strip()
        if ext == ".jsonl":
            objs = [json.loads(line) for line in raw_txt.splitlines() if line.strip()]
            extracted = json.dumps(objs[:100], ensure_ascii=False, indent=2)
        else:
            extracted = json.dumps(json.loads(raw_txt), ensure_ascii=False, indent=2)
    elif ext == ".rtf":
        extracted = _parse_rtf(raw_bytes)
    else:
        extracted = decode_text_bytes(raw_bytes).strip()

    extracted = re.sub(r"\r\n?", "\n", extracted)
    extracted = re.sub(r"\n{3,}", "\n\n", extracted).strip()
    sections = split_into_sections(extracted)
    return {
        "filename": filename,
        "extension": ext or ".txt",
        "total_chars": len(extracted),
        "estimated_tokens": max(1, int(len(extracted) * 0.68)),
        "section_count": len(sections),
        "sections": sections,
        "full_text": extracted,
        "preview": extracted[:800],
    }
