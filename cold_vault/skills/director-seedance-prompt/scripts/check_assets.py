#!/usr/bin/env python3
"""Check reference files against a target platform's hard limits before upload.

Reads image dimensions from file headers (PNG, JPEG, GIF, WebP) without extra
dependencies; videos are checked for existence and, when ffprobe is available,
their aspect ratio. Limits live in knowledge/02L_PLATFORM_PROFILES.md.

Also reports JPEG files whose chroma sampling the platform decoder rejects, and,
with --output, reference images larger than the planned output resolution.
"""

from __future__ import annotations

import argparse
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path

PLATFORMS = {
    "seedance-2.5": {"max_aspect": 2.5},
}
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
VIDEO_SUFFIXES = {".mp4", ".mov", ".webm", ".m4v"}
AUDIO_SUFFIXES = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
# Longer side of the output frame in pixels (02L: reference images should not exceed the output resolution).
OUTPUT_LONG_SIDE = {"480p": 854, "720p": 1280, "1080p": 1920}
SOF_MARKERS = (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF)
# Luma sampling of 4:4:4, 4:2:2 and 4:2:0; both chroma planes must be 1x1.
STANDARD_LUMA_SAMPLING = {(1, 1), (2, 1), (2, 2)}


def image_size(data: bytes) -> tuple[int, int] | None:
    """Return (width, height) from an image header, or None if unrecognised."""
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        return struct.unpack(">II", data[16:24])
    if data[:6] in (b"GIF87a", b"GIF89a") and len(data) >= 10:
        return struct.unpack("<HH", data[6:10])
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP" and len(data) >= 30:
        chunk = data[12:16]
        if chunk == b"VP8X":
            w = 1 + int.from_bytes(data[24:27], "little")
            h = 1 + int.from_bytes(data[27:30], "little")
            return w, h
        if chunk == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
        if chunk == b"VP8 ":
            w, h = struct.unpack("<HH", data[26:30])
            return w & 0x3FFF, h & 0x3FFF
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            length = int.from_bytes(data[i + 2:i + 4], "big")
            if marker in SOF_MARKERS:
                h, w = struct.unpack(">HH", data[i + 5:i + 9])
                return w, h
            i += 2 + length
    return None


def jpeg_sampling(data: bytes) -> list[tuple[int, int]] | None:
    """Return the (horizontal, vertical) sampling factors of each JPEG component, or None if not a JPEG."""
    if data[:2] != bytes((0xFF, 0xD8)):
        return None
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        length = int.from_bytes(data[i + 2:i + 4], "big")
        if marker in SOF_MARKERS:
            count = data[i + 9] if i + 9 < len(data) else 0
            factors = []
            for index in range(count):
                offset = i + 10 + index * 3
                if offset + 1 >= len(data):
                    return None
                factors.append((data[offset + 1] >> 4, data[offset + 1] & 0x0F))
            return factors
        i += 2 + length
    return None


def nonstandard_jpeg_sampling(factors: list[tuple[int, int]] | None) -> bool:
    """True for three-component JPEGs outside 4:4:4 / 4:2:2 / 4:2:0 (the platform reports a decode failure)."""
    if not factors or len(factors) != 3:
        return False
    luma, cb, cr = factors
    return not (cb == (1, 1) and cr == (1, 1) and luma in STANDARD_LUMA_SAMPLING)


def video_size(path: Path) -> tuple[int, int] | None:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return None
    result = subprocess.run(
        [ffprobe, "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height", "-of", "csv=p=0:s=x", str(path)],
        capture_output=True, text=True, check=False,
    )
    try:
        w, h = result.stdout.strip().split("x")[:2]
        return int(w), int(h)
    except ValueError:
        return None


def check_file(path: Path, limits: dict, output: str | None = None) -> dict:
    item: dict[str, object] = {"path": str(path), "problems": [], "advice": []}
    if not path.is_file():
        item["problems"].append("missing file")
        return item
    suffix = path.suffix.lower()
    size = None
    if suffix in IMAGE_SUFFIXES:
        with path.open("rb") as handle:
            data = handle.read()
        size = image_size(data)
        if size is None:
            item["problems"].append("unreadable image header")
        factors = jpeg_sampling(data)
        if nonstandard_jpeg_sampling(factors):
            item["problems"].append(
                "non-standard JPEG chroma sampling " + "/".join(f"{h}x{v}" for h, v in factors)
                + "; the platform may report a decode failure. Re-save with "
                "`ffmpeg -i in.jpg -pix_fmt yuvj420p out.jpg` or convert to PNG")
        if size and output and max(size) > OUTPUT_LONG_SIDE[output]:
            item["advice"].append(
                f"longer side {max(size)} exceeds the {output} output ({OUTPUT_LONG_SIDE[output]}); on dense "
                "textures (grass, leaves) this can add fingerprint-like marks. Consider uploading a downscaled "
                f"copy, e.g. `ffmpeg -i in -vf scale={OUTPUT_LONG_SIDE[output]}:-2 out` for landscape, and keep "
                "the original")
    elif suffix in VIDEO_SUFFIXES:
        size = video_size(path)
        if size is None:
            item["note"] = "video dimensions not checked (ffprobe unavailable or unreadable)"
    elif suffix in AUDIO_SUFFIXES:
        item["note"] = "audio not checked: count and length limits are in knowledge/02L_PLATFORM_PROFILES.md"
    else:
        item["problems"].append(f"unsupported file type {suffix or '(none)'}")
    if size:
        w, h = size
        ratio = max(w, h) / max(1, min(w, h))
        item.update({"width": w, "height": h, "aspect": round(ratio, 3)})
        if ratio > limits["max_aspect"] + 1e-9:
            item["problems"].append(
                f"aspect {ratio:.3f} exceeds platform limit {limits['max_aspect']}; crop before upload")
    return item


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="+", help="reference image/video files to check")
    parser.add_argument("--platform", choices=sorted(PLATFORMS), default="seedance-2.5")
    parser.add_argument("--output", choices=sorted(OUTPUT_LONG_SIDE),
                        help="planned output resolution; reference images larger than it get an advisory note")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    limits = PLATFORMS[args.platform]
    report = [check_file(Path(name), limits, args.output) for name in args.files]
    failed = [item for item in report if item["problems"]]
    if args.json:
        print(json.dumps({"platform": args.platform, "files": report,
                          "verdict": "FAIL" if failed else "PASS"}, ensure_ascii=False, indent=2))
    else:
        for item in report:
            status = "FAIL" if item["problems"] else ("UNCHECKED" if "note" in item and "width" not in item else "OK")
            dims = f" {item['width']}x{item['height']} ({item['aspect']})" if "width" in item else ""
            print(f"{status} {item['path']}{dims}")
            for problem in item["problems"]:
                print(f"  - {problem}", file=sys.stderr)
            for advice in item["advice"]:
                print(f"  - advice: {advice}", file=sys.stderr)
            if status == "UNCHECKED":
                print(f"  - {item['note']}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
