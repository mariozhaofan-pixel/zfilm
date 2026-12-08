#!/usr/bin/env python3
"""Cover the head of the front full-body view on a character board with local background colour.

Default layout (ASSET_PREPRODUCTION.md / 02B_CHARACTER_BOARD.md):
  Left: large front close-up portrait (kept 100% untouched).
  Middle: front full-body standing figure (head cleanly masked with local background).
  Right: back full-body standing figure (kept 100% untouched).

Robust 3-stage targeting (immune to stray 4th text/prop columns or shifted panel splits):
  1. Detect panel divider / left portrait boundary `split_1` (typically 0.28..0.54W).
  2. To the right of `split_1`, project foreground mask to extract standing full-body figures
     and take the FIRST TWO standing figures immediately right of `split_1` (never `[-2], [-1]`).
  3. Dual-verify Front vs Back on the head region (`y: 0.03..0.34H` of figure) using left-priority
     plus warm facial skin-tone & feature-contrast scoring, then smoothly fill only the front head
     within strict `[left_limit, right_limit]` bounds so neither left portrait nor right back head
     ever loses a single pixel.

Exit codes: 0 masked, 2 nothing safe to mask (the report says why), 3 Pillow missing.
Requires Pillow.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat
except ImportError:  # pragma: no cover - only without Pillow
    Image = None

THRESHOLD = 26        # largest channel difference that still counts as background
DIVIDER_FILL = 0.92   # thin vertical divider fill ratio


class BoardError(Exception):
    """The board cannot be masked safely; the message says what to pass instead."""


def parse_span(text: str, size: int) -> tuple[int, int]:
    """'0.52:0.74' (fractions) or '1330:1900' (pixels) -> pixel span."""
    a, b = (float(v) for v in text.split(":", 1))
    if max(a, b) <= 1.0:
        a, b = a * size, b * size
    lo, hi = sorted((int(round(a)), int(round(b))))
    if not 0 <= lo < hi <= size:
        raise ValueError(f"span {text} lies outside 0..{size}")
    return lo, hi


def parse_pos(text: str, size: int) -> int:
    value = float(text)
    if value <= 1.0:
        value *= size
    pos = int(round(value))
    if not 0 < pos < size:
        raise ValueError(f"position {text} lies outside 0..{size}")
    return pos


def background(img: "Image.Image", box: tuple[int, int, int, int]) -> tuple[int, int, int]:
    """Robust median background colour sampled from clean top and side strips inside `box`."""
    x0, y0, x1, y1 = box
    x0 = max(0, min(img.width - 1, x0))
    x1 = max(x0 + 1, min(img.width, x1))
    y0 = max(0, min(img.height - 1, y0))
    y1 = max(y0 + 1, min(img.height, y1))
    band_y = max(2, (y1 - y0) // 33)
    band_x = max(2, (x1 - x0) // 45)
    strips = (
        img.crop((x0, y0, x1, min(y1, y0 + band_y))),
        img.crop((x0, y0, min(x1, x0 + band_x), y1)),
        img.crop((max(x0, x1 - band_x), y0, x1, y1)),
    )
    medians = [ImageStat.Stat(strip).median for strip in strips]
    return tuple(int(sorted(m[c] for m in medians)[1]) for c in range(3))


def foreground(img: "Image.Image", bg: tuple[int, int, int], threshold: int = THRESHOLD) -> "Image.Image":
    diff = ImageChops.difference(img, Image.new("RGB", img.size, bg))
    r, g, b = diff.split()
    mask = ImageChops.lighter(ImageChops.lighter(r, g), b)
    mask = mask.point(lambda v: 255 if v > threshold else 0)
    return mask.filter(ImageFilter.MedianFilter(3))


def column_fill(mask: "Image.Image") -> list[float]:
    return [v / 255.0 for v in mask.resize((mask.width, 1), Image.BOX).tobytes()]


def row_fill(mask: "Image.Image") -> list[float]:
    return [v / 255.0 for v in mask.resize((1, mask.height), Image.BOX).tobytes()]


def smooth(values: list[float], radius: int) -> list[float]:
    prefix = [0.0]
    for v in values:
        prefix.append(prefix[-1] + v)
    n = len(values)
    out = []
    for i in range(n):
        lo, hi = max(0, i - radius), min(n, i + radius + 1)
        out.append((prefix[hi] - prefix[lo]) / (hi - lo))
    return out


def detect_and_remove_dividers(
    img: "Image.Image",
    mask: "Image.Image",
    fill: list[float],
) -> list[int]:
    """Detect & erase thin full-height vertical panel divider lines; return divider x positions."""
    W = len(fill)
    thin = max(4, W // 160)
    draw = ImageDraw.Draw(mask)
    divider_xs: list[int] = []

    # 1. Foreground-based dark/contrasting thin dividers
    x = 0
    while x < W:
        if fill[x] < DIVIDER_FILL:
            x += 1
            continue
        end = x
        while end < W and fill[end] >= DIVIDER_FILL:
            end += 1
        beside = [fill[i] for i in (x - 8, x - 5, end + 4, end + 7) if 0 <= i < W]
        if end - x <= thin and beside and min(beside) < 0.55:
            mid = (x + end) // 2
            divider_xs.append(mid)
            for i in range(max(0, x - 3), min(W, end + 3)):
                draw.line([(i, 0), (i, mask.height)], fill=0)
                fill[i] = 0.0
        x = end

    # 2. Bright/white thin vertical seam lines (e.g. white gutter between gray panels)
    gray = img.convert("L")
    col_luma = [v for v in gray.resize((W, 1), Image.BOX).tobytes()]
    # Measure vertical uniformity of bright gutters
    for cx in range(int(0.26 * W), int(0.82 * W)):
        if col_luma[cx] >= 242 and fill[cx] <= 0.08:
            # Confirm it's a sharp bright seam compared to neighbors
            left_l = col_luma[max(0, cx - 8)]
            right_l = col_luma[min(W - 1, cx + 8)]
            if col_luma[cx] - min(left_l, right_l) >= 12:
                if not divider_xs or abs(cx - divider_xs[-1]) > max(10, W // 80):
                    divider_xs.append(cx)

    return sorted(set(divider_xs))


def figure_runs(fill: list[float], merge_gap: int, min_col_fill: float = 0.015) -> list[list[int]]:
    """Runs of columns that hold some foreground, merged across small gaps."""
    runs: list[list[int]] = []
    for x, v in enumerate(fill):
        if v > min_col_fill:
            if runs and x - runs[-1][1] <= merge_gap:
                runs[-1][1] = x + 1
            else:
                runs.append([x, x + 1])
    return runs


def _detect_split_1(
    fill: list[float],
    mask: "Image.Image",
    divider_xs: list[int],
    W: int,
    H: int,
) -> int:
    """Locate right boundary `split_1` of the left portrait panel (typically 0.28W .. 0.54W)."""
    lo_x = int(0.28 * W)
    hi_x = int(0.54 * W)

    # 1. Explicit vertical panel divider in [0.28W, 0.54W]
    cands = [dx for dx in divider_xs if lo_x <= dx <= hi_x]
    if cands:
        # Prefer divider closest to 0.44W that still leaves >= 0.42W on the right
        cands.sort(key=lambda dx: abs(dx - int(0.44 * W)))
        return cands[0]

    # 2. Wide portrait foreground run starting near left edge (`x0 < 0.18W`, `x1 in [0.26W, 0.55W]`)
    all_runs = figure_runs(fill, max(3, W // 250))
    for rx0, rx1 in all_runs:
        if rx0 <= int(0.18 * W) and (rx1 - rx0) >= int(0.22 * W) and int(0.26 * W) <= rx1 <= int(0.56 * W):
            return min(hi_x, rx1 + max(2, W // 300))

    # 3. Clean vertical empty-background valley in [0.30W, 0.52W] after portrait foreground
    sm = smooth(fill, max(2, W // 300))
    # Ensure there is portrait mass to the left
    best_valley = None
    best_val = 1.0
    for x in range(int(0.30 * W), int(0.52 * W)):
        if sm[x] < best_val:
            best_val = sm[x]
            best_valley = x
    if best_valley is not None and best_val <= 0.04:
        return best_valley

    return int(0.36 * W)


def _is_humanoid_standing_figure(
    mask: "Image.Image",
    x0: int,
    x1: int,
    W: int,
    H: int,
) -> tuple[bool, int, int]:
    """Validate that `[x0, x1)` is a standing full-body figure (not a text sidebar or tiny prop)."""
    bw = x1 - x0
    if not (0.04 * W <= bw <= 0.30 * W):
        return False, 0, 0
    sub = mask.crop((x0, 0, x1, H))
    rf = smooth(row_fill(sub), max(2, H // 300))
    on_rows = [y for y, v in enumerate(rf) if v > 0.025]
    if not on_rows:
        return False, 0, 0
    top, bottom = on_rows[0], on_rows[-1]
    fig_h = bottom - top
    if fig_h < 0.52 * H:
        return False, top, bottom

    # Check vertical solidity inside the torso band (y in [top + 0.15*fig_h, top + 0.70*fig_h]):
    # A real human torso has continuous solid foreground rows; sparse text lines have low density or huge gaps.
    t0 = top + int(0.15 * fig_h)
    t1 = top + int(0.70 * fig_h)
    torso_rows = rf[t0:t1]
    if not torso_rows:
        return False, top, bottom
    solid_ratio = sum(1 for v in torso_rows if v >= 0.14) / float(len(torso_rows))
    if solid_ratio < 0.65:
        return False, top, bottom

    # Head-to-torso sanity: a pure full-width text block fills ~85-98% across top 8% too evenly,
    # whereas a standing human head is narrower than the torso/shoulders box width.
    head_band = rf[top : top + max(4, int(0.10 * fig_h))]
    max_head_fill = max(head_band) if head_band else 0.0
    if max_head_fill > 0.94 and (sum(head_band) / max(1, len(head_band))) > 0.85:
        return False, top, bottom

    return True, top, bottom


def _is_warm_skin_pixel(r: int, g: int, b: int) -> bool:
    """Fast RGB + YCbCr warm facial skin classifier (covers fair, East Asian, tan & warm skin tones)."""
    if r <= 80 or g <= 35 or b <= 18:
        return False
    if not (r > g and r > b):
        return False
    if (r - min(g, b)) < 14 or abs(r - g) < 8:
        return False
    # YCbCr bounds
    cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b
    return (75.0 <= cb <= 128.0) and (132.0 <= cr <= 176.0)


def _score_front_face(
    img: "Image.Image",
    mask: "Image.Image",
    x0: int,
    x1: int,
    top: int,
    bottom: int,
) -> dict[str, float]:
    """Compute facial skin-tone ratio & eye/mouth luminance contrast on a figure's head region."""
    fig_h = max(1, bottom - top)
    hy0 = max(0, top)
    hy1 = min(img.height, top + max(10, int(0.18 * fig_h)))
    head_rgb = img.crop((x0, hy0, x1, hy1))
    head_msk = mask.crop((x0, hy0, x1, hy1))

    rgb_px = list(head_rgb.getdata())
    msk_px = list(head_msk.getdata())
    fg_total = 0
    skin_cnt = 0
    lumas: list[float] = []
    for (r, g, b), mv in zip(rgb_px, msk_px):
        if mv > 128:
            fg_total += 1
            if _is_warm_skin_pixel(r, g, b):
                skin_cnt += 1
            lumas.append(0.299 * r + 0.587 * g + 0.114 * b)

    if fg_total == 0:
        return {"skin_ratio": 0.0, "contrast": 0.0, "fg_pixels": 0.0}

    skin_ratio = skin_cnt / float(fg_total)
    mean_l = sum(lumas) / float(len(lumas))
    var_l = sum((v - mean_l) ** 2 for v in lumas) / float(len(lumas))
    contrast = (var_l ** 0.5) / 255.0
    return {
        "skin_ratio": round(skin_ratio, 4),
        "contrast": round(contrast, 4),
        "fg_pixels": float(fg_total),
    }


def plateau(width: list[float], idx: int, lo: int, hi: int) -> int:
    """Middle row of the narrow band around idx (rows within 8% of its width)."""
    limit = width[idx] * 1.08 + 1
    a = idx
    while a - 1 >= lo and width[a - 1] <= limit:
        a -= 1
    b = idx
    while b + 1 < hi and width[b + 1] <= limit:
        b += 1
    return (a + b) // 2


def find_neck(width: list[float], top: int, fig: int) -> tuple[int, str]:
    head_w = max(width[top : top + int(0.09 * fig) + 1])
    lo = top + int(0.07 * fig)
    # Realistic proportions: shoulders are clearly wider than the widest part of the head.
    shoulder = next(
        (y for y in range(top + int(0.09 * fig), min(len(width), top + int(0.38 * fig))) if width[y] >= 1.28 * head_w),
        None,
    )
    if shoulder is not None and shoulder - top >= 0.09 * fig:
        seg = width[lo:shoulder]
        idx = lo + seg.index(min(seg))
        cut = plateau(width, idx, lo, shoulder)
        head_max = max(width[top : idx + 1])
        if head_max >= 1.10 * width[idx]:
            return cut, "neck"
        return shoulder - max(2, int(0.01 * fig)), "shoulder-line"

    # Stylised proportions or long hair beside neck: narrowest row with wider head above & wider body below.
    best = None
    reach = int(0.15 * fig)
    y_hi = min(len(width) - reach - 1, top + int(0.36 * fig))
    for y in range(top + int(0.06 * fig), max(top + int(0.07 * fig), y_hi)):
        above = max(width[top:y])
        below = max(width[y : y + reach])
        if above >= 1.16 * width[y] and below >= 1.16 * width[y]:
            if best is None or width[y] < width[best]:
                best = y
    if best is not None:
        return plateau(width, best, top + int(0.06 * fig), y_hi), "narrowest"

    raise BoardError(
        "no head found on the front view; nothing changed. "
        "If it does have a head, pass --cut-y with the row to cover down to."
    )


def edge_colour(img: "Image.Image", x: int, y: int, step: int, bg: tuple[int, int, int]) -> tuple[int, int, int]:
    """Median of a few pixels just outside the fill box on this row; bg if they are not background."""
    xs = [x + step * k for k in range(1, 7) if 0 <= x + step * k < img.width]
    if not xs:
        return bg
    px = [img.getpixel((xx, y)) for xx in xs]
    colour = tuple(int(sorted(p[c] for p in px)[len(px) // 2]) for c in range(3))
    if max(abs(colour[c] - bg[c]) for c in range(3)) > THRESHOLD * 1.5:
        return bg
    return colour


def mask_front_head(
    img: "Image.Image",
    front: tuple[int, int] | None = None,
    cut_y: int | None = None,
) -> tuple["Image.Image", dict]:
    img = img.convert("RGB")
    W, H = img.size

    # Sample background from the middle standing-figure zone (immune to far-right text sidebars)
    bg = background(img, (int(0.38 * W), 0, int(0.78 * W), H))
    mask = foreground(img, bg)
    upper = mask.crop((0, 0, W, int(H * 0.82)))
    fill = column_fill(upper)
    divider_xs = detect_and_remove_dividers(img, mask, fill)

    split_1 = 0
    back_view: tuple[int, int] | None = None
    skin_scores: dict[str, dict[str, float]] = {}
    selection_reason = "manual"

    if front is not None:
        left_limit, right_limit = front
        cols = [x for x in range(front[0], front[1]) if fill[x] > 0.015]
        if not cols:
            raise BoardError("--front span holds no figure")
        bx0, bx1 = cols[0], cols[-1] + 1
    else:
        split_1 = _detect_split_1(fill, mask, divider_xs, W, H)

        # Find all standing full-body figures strictly to the right of `split_1`
        right_fill = [0.0] * split_1 + fill[split_1:]
        standing: list[tuple[int, int, int, int]] = []  # (x0, x1, top, bottom)
        for rx0, rx1 in figure_runs(right_fill, max(2, W // 350)):
            ok_fig, f_top, f_bot = _is_humanoid_standing_figure(mask, rx0, rx1, W, H)
            if ok_fig:
                standing.append((rx0, rx1, f_top, f_bot))

        if len(standing) < 2:
            # Relax split_1 slightly leftward in case portrait was narrow
            alt_split = int(0.28 * W)
            alt_fill = [0.0] * alt_split + fill[alt_split:]
            standing = []
            for rx0, rx1 in figure_runs(alt_fill, max(2, W // 350)):
                ok_fig, f_top, f_bot = _is_humanoid_standing_figure(mask, rx0, rx1, W, H)
                if ok_fig:
                    standing.append((rx0, rx1, f_top, f_bot))
            if len(standing) >= 2:
                split_1 = max(alt_split, standing[0][0] - max(4, W // 200))

        if len(standing) < 2:
            raise BoardError("could not find separate front and back full-body views; pass --front x0:x1")

        # CRITICAL: Take the FIRST TWO standing figures immediately right of `split_1`
        # (never `[-2], [-1]`, so a stray 4th text/prop column on the right can NEVER shift selection onto Back!)
        fig_a = standing[0]  # (x0, x1, top, bottom) -> expected Front
        fig_b = standing[1]  # (x0, x1, top, bottom) -> expected Back

        score_a = _score_front_face(img, mask, fig_a[0], fig_a[1], fig_a[2], fig_a[3])
        score_b = _score_front_face(img, mask, fig_b[0], fig_b[1], fig_b[2], fig_b[3])
        skin_scores = {"left_standing": score_a, "right_standing": score_b}

        sa = score_a["skin_ratio"]
        sb = score_b["skin_ratio"]
        # Dual-lock: default left-priority (`fig_a`), override to `fig_b` ONLY if `fig_a` has no face skin
        # and `fig_b` unambiguously displays a front face (swapped Front/Back board).
        if sa < 0.04 and sb >= 0.14 and sb >= sa * 3.0:
            chosen, other = fig_b, fig_a
            selection_reason = "skin_override_swapped"
            left_limit = (fig_a[1] + fig_b[0]) // 2
            next_start = standing[2][0] if len(standing) > 2 else W
            right_limit = (fig_b[1] + next_start) // 2
        else:
            chosen, other = fig_a, fig_b
            selection_reason = "left_and_skin_verified" if sa >= sb else "left_primary"
            left_limit = max(split_1 + 2, (split_1 + fig_a[0]) // 2)
            right_limit = (fig_a[1] + fig_b[0]) // 2

        bx0, bx1 = chosen[0], chosen[1]
        back_view = (other[0], other[1])

    figure = mask.crop((bx0, 0, bx1, H))
    rows = smooth(row_fill(figure), max(2, H // 300))
    width = [v * (bx1 - bx0) for v in rows]
    on = [y for y, v in enumerate(width) if v > max(3, 0.02 * (bx1 - bx0))]
    if not on:
        raise BoardError("front view is empty")
    top, bottom = on[0], on[-1]
    fig = bottom - top
    if fig < 0.4 * H:
        raise BoardError("front view is not a full body; nothing changed")

    if cut_y is not None:
        cut, method = cut_y, "manual"
    else:
        cut, method = find_neck(width, top, fig)
    if cut <= top:
        raise BoardError("cut row lies above the front view; nothing changed")
    if cut >= top + 0.45 * fig:
        raise BoardError(
            "cut row would cover too much of the front body; nothing changed. "
            "Pass a --cut-y between chin and collarbone"
        )

    head = figure.crop((0, top, bx1 - bx0, cut)).getbbox()
    if head is None:
        raise BoardError("nothing to cover above the cut row")
    hx0, hx1 = bx0 + head[0], bx0 + head[2]
    pad_x = max(4, int(0.12 * (hx1 - hx0)))
    x0 = max(left_limit, hx0 - pad_x)
    x1 = min(right_limit, hx1 + pad_x)
    y0 = max(0, top - max(3, int(0.01 * fig)))
    y1 = cut

    # Sample local background specifically inside this standing column's clean top/side border
    cell_bg = background(img, (left_limit, 0, right_limit, max(y1 + 10, int(0.4 * H))))

    patch = []
    span = max(1, x1 - x0 - 1)
    for y in range(y0, y1):
        left_c = edge_colour(img, x0, y, -1, cell_bg)
        right_c = edge_colour(img, x1 - 1, y, 1, cell_bg)
        for i in range(x1 - x0):
            t = i / span
            patch.append(tuple(int(round(left_c[c] + (right_c[c] - left_c[c]) * t)) for c in range(3)))

    block = Image.new("RGB", (x1 - x0, y1 - y0))
    block.putdata(patch)
    out = img.copy()
    out.paste(block, (x0, y0))
    report = {
        "split_1": split_1,
        "front_view": [bx0, bx1],
        "back_view": list(back_view) if back_view else None,
        "selection_reason": selection_reason,
        "skin_scores": skin_scores,
        "figure_rows": [top, bottom],
        "cut_y": cut,
        "covered_box": [x0, y0, x1, y1],
        "method": method,
        "background": list(cell_bg),
    }
    return out, report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("board", help="character board image")
    parser.add_argument("-o", "--output", help="output path (default: <name>-front-masked.png beside the board)")
    parser.add_argument("--front", help="front view column, x0:x1 in pixels or fractions of the width")
    parser.add_argument("--cut-y", help="cover down to this row, in pixels or a fraction of the height")
    args = parser.parse_args(argv)
    if Image is None:
        print(json.dumps({"ok": False, "error": "Pillow is not installed (pip install pillow)"}, ensure_ascii=False))
        return 3
    src = Path(args.board)
    try:
        img = Image.open(src)
        img.load()
        front = parse_span(args.front, img.width) if args.front else None
        cut = parse_pos(args.cut_y, img.height) if args.cut_y else None
        out, report = mask_front_head(img, front, cut)
    except (BoardError, ValueError, OSError) as exc:
        print(json.dumps({"ok": False, "board": str(src), "error": str(exc)}, ensure_ascii=False))
        return 2
    dest = Path(args.output) if args.output else src.with_name(f"{src.stem}-front-masked.png")
    try:
        out.save(dest)
    except OSError as exc:
        print(json.dumps({"ok": False, "board": str(src), "error": f"could not write {dest}: {exc}"}, ensure_ascii=False))
        return 2
    print(json.dumps({"ok": True, "board": str(src), "output": str(dest), **report}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
