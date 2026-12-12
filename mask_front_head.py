#!/usr/bin/env python3
"""Cover the head of the front full-body view on a character board with local background colour.

Default layout (ASSET_PREPRODUCTION.md / 02B_CHARACTER_BOARD.md):
  Left: large front close-up portrait (kept 100% untouched).
  Middle: front full-body standing figure (head cleanly masked with local background).
  Right: back full-body standing figure (kept 100% untouched).

6-layer high-robustness pipeline:
  1. Outer uniform border detection + explicit vertical panel divider detection (white/dark/step)
     + per-panel row-wise vertical-gradient background modeling (immune to uneven panel brightness
     and studio lighting gradients).
  2. Upper-body torso projection (0.08H..0.55H) + adaptive stepped valley thresholding (immune to
     wide skirts/capes/floor shadows and subtle background haze).
  3. True head-top (`y_head_top`) & feet-bottom (`y_feet_bot`) localization with consecutive-row
     solidity & elevated-threshold re-check (eliminates false `figure_rows=[0, H-1]` bugs).
  4. Multi-cue `cut_y` fusion (`neck` + `chin_skin` + relaxed `shoulder-line` + anatomical hard
     guardrails + golden-ratio fallback; retired raw hair-tip-prone `narrowest` heuristic).
  5. Seamless row-wise local background painting strictly bounded within the middle panel so
     vertical dividers, left portrait, and right back view never lose a single pixel.
  6. Optional `cut_y_offset_pct` fine-tuning hook for one-click web UI adjustment.

Exit codes: 0 masked, 2 nothing safe to mask (the report says why), 3 Pillow missing.
Requires Pillow.
"""

from __future__ import annotations

import argparse
import json
import statistics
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


def _img_data(im: "Image.Image"):
    """Pillow 12+ compatible flattened pixel iterator (avoids Pillow 14 getdata deprecation)."""
    fn = getattr(im, "get_flattened_data", None)
    return list(fn()) if fn is not None else list(im.getdata())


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
    if radius <= 0 or not values:
        return list(values)
    prefix = [0.0]
    for v in values:
        prefix.append(prefix[-1] + v)
    n = len(values)
    out = []
    for i in range(n):
        lo, hi = max(0, i - radius), min(n, i + radius + 1)
        out.append((prefix[hi] - prefix[lo]) / (hi - lo))
    return out


# ---------------------------------------------------------------------------
# Layer 1: Outer Border + Vertical Panel Dividers + Per-Panel Row-wise BG
# ---------------------------------------------------------------------------

def _detect_inner_content_box(img: "Image.Image") -> tuple[int, int, int, int]:
    """Detect uniform bright/dark outer margins (e.g. screenshot/print frames) without trimming real content."""
    W, H = img.size
    gray = img.convert("L")
    # Interior reference brightness (median of middle-upper strip away from borders)
    ref_crop = gray.crop((int(0.12 * W), int(0.12 * H), int(0.88 * W), int(0.25 * H)))
    ref_luma = float(ImageStat.Stat(ref_crop).median[0])

    # Downsample for fast row/col uniformity stats
    # Row stats: resize to (48, H)
    row_grid = gray.resize((48, H), Image.BOX).tobytes()
    col_grid = gray.resize((W, 32), Image.BOX).tobytes()

    def _is_border_line(samples: bytes, stride: int, offset: int, count: int) -> bool:
        vals = [samples[offset + i * stride] for i in range(count)]
        mean_v = sum(vals) / float(count)
        var_v = sum((v - mean_v) ** 2 for v in vals) / float(count)
        std_v = var_v ** 0.5
        if std_v > 22.0:
            return False
        # Must be clearly bright white frame or very dark black frame differing from interior
        is_extreme = (mean_v >= 232.0 and mean_v - ref_luma >= 18.0) or (mean_v <= 24.0 and ref_luma - mean_v >= 22.0)
        return is_extreme

    max_bx = max(8, int(0.08 * W))
    max_by = max(8, int(0.08 * H))

    iy0 = 0
    while iy0 < max_by and _is_border_line(row_grid, 1, iy0 * 48, 48):
        iy0 += 1
    iy1 = H
    while iy1 > H - max_by and _is_border_line(row_grid, 1, (iy1 - 1) * 48, 48):
        iy1 -= 1
    ix0 = 0
    while ix0 < max_bx and _is_border_line(col_grid, W, ix0, 32):
        ix0 += 1
    ix1 = W
    while ix1 > W - max_bx and _is_border_line(col_grid, W, ix1 - 1, 32):
        ix1 -= 1

    # Also absorb 1-2px anti-aliased edge transition right inside a detected outer frame
    if iy0 > 0:
        iy0 = min(iy0 + 2, max_by)
    if iy1 < H:
        iy1 = max(iy1 - 2, H - max_by)
    if ix0 > 0:
        ix0 = min(ix0 + 2, max_bx)
    if ix1 < W:
        ix1 = max(ix1 - 2, W - max_bx)

    if ix1 - ix0 < int(0.75 * W) or iy1 - iy0 < int(0.75 * H):
        return (0, 0, W, H)
    return (ix0, iy0, ix1, iy1)


def _detect_vertical_dividers(
    img: "Image.Image",
    inner_box: tuple[int, int, int, int],
) -> list[tuple[int, int, int, str]]:
    """Detect thin full-height vertical panel divider seams (bright, dark, or step-edge).

    Returns sorted list of `(x_lo, x_hi, x_mid, kind)`.
    """
    ix0, iy0, ix1, iy1 = inner_box
    iW = max(1, ix1 - ix0)
    iH = max(1, iy1 - iy0)
    W = img.width

    # Inspect central 86% of inner height to ignore minor top/bottom borders
    sy0 = iy0 + int(0.07 * iH)
    sy1 = iy1 - int(0.07 * iH)
    if sy1 <= sy0 + 10:
        return []

    n_bands = 24
    gray_strip = img.convert("L").crop((0, sy0, W, sy1)).resize((W, n_bands), Image.BOX)
    gbytes = gray_strip.tobytes()

    col_mean = [0.0] * W
    col_std = [0.0] * W
    for x in range(W):
        vals = [gbytes[b * W + x] for b in range(n_bands)]
        m = sum(vals) / float(n_bands)
        v = sum((u - m) ** 2 for u in vals) / float(n_bands)
        col_mean[x] = m
        col_std[x] = v ** 0.5

    x_start = max(ix0 + 8, int(ix0 + 0.25 * iW))
    x_end = min(ix1 - 8, int(ix0 + 0.86 * iW))
    nb_off = max(4, min(10, W // 110))

    raw_hits: list[tuple[int, str]] = []
    for x in range(x_start, x_end):
        left_nb = col_mean[max(ix0, x - nb_off)]
        right_nb = col_mean[min(ix1 - 1, x + nb_off)]
        cm = col_mean[x]
        cs = col_std[x]

        # 1. Bright/white uniform vertical seam (handles both full 255 gutters and 1px anti-aliased white seams)
        if cs <= 18.0 and cm >= 205.0 and (cm - min(left_nb, right_nb)) >= 14.0 and (cm - max(left_nb, right_nb)) >= 8.0:
            raw_hits.append((x, "bright"))
            continue

        # 2. Dark/black uniform vertical seam
        if cs <= 20.0 and cm <= 95.0 and (min(left_nb, right_nb) - cm) >= 22.0:
            raw_hits.append((x, "dark"))
            continue

        # 3. Consistent brightness step-edge across >= 75% vertical bands (different gray panel backgrounds)
        lx = max(ix0 + 2, x - nb_off)
        rx = min(ix1 - 3, x + nb_off)
        if col_std[lx] <= 18.0 and col_std[rx] <= 18.0:
            diffs = [gbytes[b * W + rx] - gbytes[b * W + lx] for b in range(n_bands)]
            pos = sum(1 for d in diffs if d >= 10)
            neg = sum(1 for d in diffs if d <= -10)
            if (pos >= 19 or neg >= 19) and abs(col_mean[rx] - col_mean[lx]) >= 10.0:
                # Confirm x itself is at the local gradient peak
                g_here = abs(col_mean[min(W - 1, x + 1)] - col_mean[max(0, x - 1)])
                g_prev = abs(col_mean[x] - col_mean[max(0, x - 2)])
                g_next = abs(col_mean[min(W - 1, x + 2)] - col_mean[x])
                if g_here >= max(4.0, g_prev, g_next):
                    raw_hits.append((x, "step"))

    if not raw_hits:
        return []

    # Group adjacent hits into spans
    merge_dist = max(6, W // 120)
    spans: list[list] = []
    for x, kind in raw_hits:
        if spans and x - spans[-1][1] <= merge_dist:
            spans[-1][1] = x
            if kind in ("bright", "dark") and spans[-1][2] == "step":
                spans[-1][2] = kind
        else:
            spans.append([x, x, kind])

    max_thick = max(10, W // 60)
    out: list[tuple[int, int, int, str]] = []
    for lo, hi, kind in spans:
        if hi - lo <= max_thick:
            out.append((lo, hi, (lo + hi) // 2, kind))
    return out


def _compute_panel_row_bg(
    img: "Image.Image",
    px0: int,
    px1: int,
    inner_y0: int,
    inner_y1: int,
) -> tuple[tuple[int, int, int], list[tuple[int, int, int]]]:
    """Compute reference panel background RGB and smoothed per-row background `row_bg[0..H-1]`."""
    H = img.height
    pw = max(1, px1 - px0)
    pad = min(4, max(1, pw // 30))
    sx0 = min(px1 - 1, px0 + pad)
    sx1 = max(sx0 + 1, px1 - pad)
    ref_y1 = min(inner_y1, inner_y0 + max(12, int(0.18 * max(1, inner_y1 - inner_y0))))
    panel_bg = background(img, (sx0, inner_y0, sx1, max(inner_y0 + 4, ref_y1)))

    edge_w = max(3, min(18, int(0.06 * pw)))
    l_crop = img.crop((sx0, 0, min(sx1, sx0 + edge_w), H)).resize((1, H), Image.BOX)
    r_crop = img.crop((max(sx0, sx1 - edge_w), 0, sx1, H)).resize((1, H), Image.BOX)
    l_px = _img_data(l_crop)
    r_px = _img_data(r_crop)

    def _dist(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> int:
        return max(abs(c1[0] - c2[0]), abs(c1[1] - c2[1]), abs(c1[2] - c2[2]))

    raw_rows: list[tuple[int, int, int] | None] = [None] * H
    max_bg_drift = 40
    for y in range(inner_y0, inner_y1):
        lc = l_px[y]
        rc = r_px[y]
        ld = _dist(lc, panel_bg)
        rd = _dist(rc, panel_bg)
        if ld <= max_bg_drift and rd <= max_bg_drift:
            raw_rows[y] = ((lc[0] + rc[0]) // 2, (lc[1] + rc[1]) // 2, (lc[2] + rc[2]) // 2)
        elif ld <= max_bg_drift:
            raw_rows[y] = lc
        elif rd <= max_bg_drift:
            raw_rows[y] = rc

    # Fill invalid rows via nearest valid neighbor interpolation (or panel_bg)
    valid_ys = [y for y in range(H) if raw_rows[y] is not None]
    if not valid_ys:
        return panel_bg, [panel_bg] * H

    filled: list[tuple[int, int, int]] = [panel_bg] * H
    first_y = valid_ys[0]
    last_y = valid_ys[-1]
    for y in range(0, first_y):
        filled[y] = raw_rows[first_y]  # type: ignore[assignment]
    for y in range(last_y + 1, H):
        filled[y] = raw_rows[last_y]  # type: ignore[assignment]

    prev_y = first_y
    filled[first_y] = raw_rows[first_y]  # type: ignore[assignment]
    for next_y in valid_ys[1:]:
        c0 = raw_rows[prev_y]  # type: ignore[assignment]
        c1 = raw_rows[next_y]  # type: ignore[assignment]
        filled[next_y] = c1
        span = next_y - prev_y
        if span > 1:
            for y in range(prev_y + 1, next_y):
                t = (y - prev_y) / float(span)
                filled[y] = (
                    int(round(c0[0] + (c1[0] - c0[0]) * t)),
                    int(round(c0[1] + (c1[1] - c0[1]) * t)),
                    int(round(c0[2] + (c1[2] - c0[2]) * t)),
                )
        prev_y = next_y

    # Smooth vertically per channel to eliminate row jitter while tracking true studio gradients
    rad = max(3, H // 80)
    rs = smooth([float(c[0]) for c in filled], rad)
    gs = smooth([float(c[1]) for c in filled], rad)
    bs = smooth([float(c[2]) for c in filled], rad)
    row_bg = [(int(round(rs[y])), int(round(gs[y])), int(round(bs[y]))) for y in range(H)]
    return panel_bg, row_bg


def _panel_foreground_mask(
    img: "Image.Image",
    px0: int,
    px1: int,
    row_bg: list[tuple[int, int, int]],
    threshold: int = THRESHOLD,
) -> "Image.Image":
    """Compute foreground binary mask for `[px0, px1)` against its per-row gradient background."""
    H = img.height
    pw = max(1, px1 - px0)
    crop = img.crop((px0, 0, px1, H))
    bg_col = Image.new("RGB", (1, H))
    bg_col.putdata(row_bg)
    bg_img = bg_col.resize((pw, H), Image.NEAREST)
    diff = ImageChops.difference(crop, bg_img)
    r, g, b = diff.split()
    mask = ImageChops.lighter(ImageChops.lighter(r, g), b)
    mask = mask.point(lambda v: 255 if v > threshold else 0)
    return mask.filter(ImageFilter.MedianFilter(3))


def _build_local_foreground(
    img: "Image.Image",
    inner_box: tuple[int, int, int, int],
    divider_spans: list[tuple[int, int, int, str]],
    threshold: int = THRESHOLD,
) -> tuple["Image.Image", list[tuple[int, int, tuple[int, int, int], list[tuple[int, int, int]]]]]:
    """Build full-image foreground mask using per-panel row-wise background subtraction."""
    W, H = img.size
    ix0, iy0, ix1, iy1 = inner_box
    iW = max(1, ix1 - ix0)

    # Partition [ix0, ix1] into panels
    cuts = [ix0]
    for lo, hi, mid, _kind in divider_spans:
        if ix0 + 20 < mid < ix1 - 20:
            cuts.append(mid)
    cuts.append(ix1)
    cuts = sorted(set(cuts))

    if len(cuts) == 2:
        # No explicit dividers detected: partition into 3 natural zones so left/mid/right bg differences are absorbed
        cuts = [ix0, int(ix0 + 0.42 * iW), int(ix0 + 0.72 * iW), ix1]

    full_mask = Image.new("L", (W, H), 0)
    panel_models: list[tuple[int, int, tuple[int, int, int], list[tuple[int, int, int]]]] = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        if b - a < 10:
            continue
        p_bg, row_bg = _compute_panel_row_bg(img, a, b, iy0, iy1)
        p_mask = _panel_foreground_mask(img, a, b, row_bg, threshold=threshold)
        full_mask.paste(p_mask, (a, 0))
        panel_models.append((a, b, p_bg, row_bg))

    # Zero out outer frame borders & ±3px around every detected divider seam
    draw = ImageDraw.Draw(full_mask)
    if iy0 > 0:
        draw.rectangle((0, 0, W, iy0), fill=0)
    if iy1 < H:
        draw.rectangle((0, iy1, W, H), fill=0)
    if ix0 > 0:
        draw.rectangle((0, 0, ix0, H), fill=0)
    if ix1 < W:
        draw.rectangle((ix1, 0, W, H), fill=0)
    for lo, hi, _mid, _kind in divider_spans:
        draw.rectangle((max(0, lo - 3), 0, min(W - 1, hi + 3), H), fill=0)

    return full_mask, panel_models


def _lookup_panel_row_bg(
    panel_models: list[tuple[int, int, tuple[int, int, int], list[tuple[int, int, int]]]],
    x_center: int,
    fallback_img: "Image.Image",
    box: tuple[int, int, int, int],
) -> tuple[tuple[int, int, int], list[tuple[int, int, int]]]:
    for a, b, p_bg, row_bg in panel_models:
        if a <= x_center < b:
            return p_bg, row_bg
    p_bg = background(fallback_img, box)
    return p_bg, [p_bg] * fallback_img.height


# ---------------------------------------------------------------------------
# Layer 2: Upper-Body Projection + Adaptive Stepped Valley Splitting
# ---------------------------------------------------------------------------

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
    upper_fill: list[float],
    full_fill: list[float],
    divider_spans: list[tuple[int, int, int, str]],
    inner_box: tuple[int, int, int, int],
) -> tuple[int, tuple[int, int, int, str] | None]:
    """Locate right boundary `split_1` of the left portrait panel (0.28W .. 0.56W)."""
    ix0, _iy0, ix1, _iy1 = inner_box
    iW = max(1, ix1 - ix0)
    lo_x = int(ix0 + 0.28 * iW)
    hi_x = int(ix0 + 0.56 * iW)

    # 1. Explicit vertical panel divider in [0.28W, 0.56W] (prefer bright/dark over step)
    cands = [sp for sp in divider_spans if lo_x <= sp[2] <= hi_x]
    if cands:
        cands.sort(key=lambda sp: (0 if sp[3] in ("bright", "dark") else 1, abs(sp[2] - int(ix0 + 0.44 * iW))))
        return cands[0][2], cands[0]

    # 2. Clean vertical empty-background valley in [0.30W, 0.56W] after portrait foreground mass
    sm_u = smooth(upper_fill, max(2, iW // 280))
    sm_f = smooth(full_fill, max(2, iW // 280))
    best_valley = None
    best_val = 1.0
    for x in range(int(ix0 + 0.30 * iW), hi_x):
        left_mass = sum(sm_f[ix0:x]) / float(max(1, x - ix0))
        if left_mass < 0.18:
            continue
        score = 0.65 * sm_u[x] + 0.35 * sm_f[x]
        if score < best_val:
            best_val = score
            best_valley = x
    if best_valley is not None and best_val <= 0.06:
        return best_valley, None

    # 3. Wide portrait foreground run starting near left edge (`x0 <= 0.18W`, `x1 in [0.26W, 0.56W]`)
    for thresh in (0.015, 0.04, 0.07):
        all_runs = figure_runs(full_fill, max(3, iW // 250), min_col_fill=thresh)
        for rx0, rx1 in all_runs:
            if rx0 <= int(ix0 + 0.18 * iW) and (rx1 - rx0) >= int(0.22 * iW) and int(ix0 + 0.26 * iW) <= rx1 <= hi_x:
                return min(hi_x, rx1 + max(2, iW // 300)), None

    return int(ix0 + 0.36 * iW), None


# ---------------------------------------------------------------------------
# Layer 3: Accurate Real Head-Top & Feet-Bottom Localization
# ---------------------------------------------------------------------------

def _silhouette_row_widths(fig_mask: "Image.Image") -> list[float]:
    """Compute hole-filled outer silhouette width per row using C-speed bytes.find/rfind.

    Immune to pale porcelain skin or white shirt collars matching a neutral gray studio backdrop
    between left and right locks of dark hair.
    """
    w, h = fig_mask.size
    raw = fig_mask.tobytes()
    out = [0.0] * h
    for y in range(h):
        row = raw[y * w : (y + 1) * w]
        l = row.find(b"\xff\xff")
        if l < 0:
            continue
        r = row.rfind(b"\xff\xff")
        if r >= l:
            out[y] = float(r + 2 - l)
    return out


def _locate_vertical_bounds(
    fig_mask: "Image.Image",
    col_w: int,
    inner_y0: int,
    inner_y1: int,
) -> tuple[list[float], int, int]:
    """Locate true `(width_profile, y_head_top, y_feet_bot)` immune to top/bottom border haze & hollow faces."""
    H = fig_mask.height
    iH = max(1, inner_y1 - inner_y0)
    rad = max(1, H // 400)
    fill_w = [v * float(col_w) for v in smooth(row_fill(fig_mask), rad)]
    sil_w = smooth(_silhouette_row_widths(fig_mask), rad)
    # Use outer silhouette width where row actually has solid foreground mass, immune to hollow pale skin
    width = [max(fw, sw) if fw >= max(2.0, 0.03 * col_w) else fw for fw, sw in zip(fill_w, sil_w)]

    y_lo_bound = max(3, inner_y0 + 2)
    y_hi_bound = min(H - 3, inner_y1 - 2)
    if y_hi_bound <= y_lo_bound + 10:
        return width, 0, 0

    min_run = 5 if iH >= 480 else 3
    sig_head_w = max(6.0, 0.12 * col_w)
    sig_feet_w = max(6.0, 0.10 * col_w)
    fine_w = max(3.0, 0.05 * col_w)

    # First run of `min_run` consecutive rows with width >= sig_head_w
    top = -1
    consec = 0
    for y in range(y_lo_bound, y_hi_bound):
        if width[y] >= sig_head_w:
            consec += 1
            if consec >= min_run:
                top = y - min_run + 1
                break
        else:
            consec = 0

    if top < 0:
        # Fallback to milder threshold if very slim stylized figure
        on = [y for y in range(y_lo_bound, y_hi_bound) if width[y] > fine_w]
        if not on:
            return width, 0, 0
        return width, on[0], on[-1]

    # Step up slightly to catch the exact crown of the hair without jumping to top-edge noise
    max_up = max(6, int(0.025 * iH))
    stepped = 0
    while top > y_lo_bound and stepped < max_up and width[top - 1] >= fine_w:
        top -= 1
        stepped += 1

    # Last run of `min_run` consecutive rows with width >= sig_feet_w
    bottom = -1
    consec = 0
    for y in range(y_hi_bound - 1, top, -1):
        if width[y] >= sig_feet_w:
            consec += 1
            if consec >= min_run:
                bottom = y + min_run - 1
                break
        else:
            consec = 0

    if bottom < 0:
        on = [y for y in range(top, y_hi_bound) if width[y] > fine_w]
        bottom = on[-1] if on else top

    max_dn = max(6, int(0.025 * iH))
    stepped = 0
    while bottom < y_hi_bound - 1 and stepped < max_dn and width[bottom + 1] >= fine_w:
        bottom += 1
        stepped += 1

    return width, top, bottom


def _is_humanoid_standing_figure(
    mask: "Image.Image",
    x0: int,
    x1: int,
    inner_box: tuple[int, int, int, int],
) -> tuple[bool, int, int]:
    """Validate that `[x0, x1)` is a standing full-body figure (not a text sidebar or tiny prop)."""
    ix0, iy0, ix1, iy1 = inner_box
    iW = max(1, ix1 - ix0)
    iH = max(1, iy1 - iy0)
    bw = x1 - x0
    if not (0.04 * iW <= bw <= 0.34 * iW):
        return False, 0, 0
    sub = mask.crop((x0, 0, x1, mask.height))
    width, top, bottom = _locate_vertical_bounds(sub, bw, iy0, iy1)
    fig_h = bottom - top
    if fig_h < 0.48 * iH:
        return False, top, bottom

    # Check vertical solidity inside the torso band (y in [top + 0.15*fig_h, top + 0.70*fig_h])
    rf = [w / float(max(1, bw)) for w in width]
    t0 = top + int(0.15 * fig_h)
    t1 = top + int(0.70 * fig_h)
    torso_rows = rf[t0:t1]
    if not torso_rows:
        return False, top, bottom
    solid_ratio = sum(1 for v in torso_rows if v >= 0.14) / float(len(torso_rows))
    if solid_ratio < 0.62:
        return False, top, bottom

    # Reject solid rectangular text/label blocks where top 10% fills >85% uniformly
    head_band = rf[top : top + max(4, int(0.10 * fig_h))]
    max_head_fill = max(head_band) if head_band else 0.0
    if max_head_fill > 0.94 and (sum(head_band) / max(1, len(head_band))) > 0.85:
        return False, top, bottom

    return True, top, bottom


def _split_merged_wide_run(
    fill: list[float],
    rx0: int,
    rx1: int,
    iW: int,
) -> list[tuple[int, int]]:
    """If a single run is too wide (>0.26 iW), try splitting it at its deepest interior valley."""
    bw = rx1 - rx0
    if bw <= int(0.26 * iW):
        return [(rx0, rx1)]
    sm = smooth(fill[rx0:rx1], max(2, bw // 30))
    lo = int(0.22 * bw)
    hi = int(0.78 * bw)
    if hi <= lo + 2:
        return [(rx0, rx1)]
    left_peak = max(sm[:lo]) if lo > 0 else 0.0
    right_peak = max(sm[hi:]) if hi < bw else 0.0
    min_idx = lo + min(range(hi - lo), key=lambda k: sm[lo + k])
    min_val = sm[min_idx]
    if min_val <= 0.55 * min(left_peak, right_peak) and min_val <= 0.25:
        split_x = rx0 + min_idx
        return [(rx0, split_x), (split_x + 1, rx1)]
    return [(rx0, rx1)]


def _extract_standing_figures_from_slice(
    mask: "Image.Image",
    upper_fill: list[float],
    x_start: int,
    x_end: int,
    inner_box: tuple[int, int, int, int],
    max_needed: int = 2,
) -> list[tuple[int, int, int, int]]:
    """Adaptive stepped valley search for standing figures inside `[x_start, x_end)`."""
    ix0, _iy0, ix1, _iy1 = inner_box
    iW = max(1, ix1 - ix0)
    merge_gap = max(2, iW // 340)
    slice_fill = [0.0] * x_start + upper_fill[x_start:x_end] + [0.0] * (len(upper_fill) - x_end)

    best_standing: list[tuple[int, int, int, int]] = []
    for min_col in (0.015, 0.035, 0.055, 0.08, 0.11, 0.14):
        runs = figure_runs(slice_fill, merge_gap, min_col_fill=min_col)
        expanded: list[tuple[int, int]] = []
        for rx0, rx1 in runs:
            expanded.extend(_split_merged_wide_run(slice_fill, rx0, rx1, iW))

        cand: list[tuple[int, int, int, int]] = []
        for rx0, rx1 in expanded:
            # Trim zero/noise edges using full mask within [rx0, rx1]
            ok_fig, f_top, f_bot = _is_humanoid_standing_figure(mask, rx0, rx1, inner_box)
            if ok_fig:
                cand.append((rx0, rx1, f_top, f_bot))
        if len(cand) >= max_needed:
            return cand
        if len(cand) > len(best_standing):
            best_standing = cand
    return best_standing


# ---------------------------------------------------------------------------
# Skin Detection & Front-vs-Back Dual-Lock Scoring
# ---------------------------------------------------------------------------

def _is_warm_skin_pixel(r: int, g: int, b: int) -> bool:
    """Fast RGB + YCbCr warm facial skin classifier (covers fair, East Asian, tan & warm skin tones)."""
    if r <= 80 or g <= 35 or b <= 18:
        return False
    if not (r > g and r > b):
        return False
    if (r - min(g, b)) < 14 or abs(r - g) < 8:
        return False
    cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b
    return (75.0 <= cb <= 128.0) and (132.0 <= cr <= 176.0)


def _is_face_skin_pixel(r: int, g: int, b: int) -> bool:
    """Slightly broader facial skin classifier including cool/porcelain studio-lit skin while rejecting gray/white."""
    if _is_warm_skin_pixel(r, g, b):
        return True
    # Cool studio-lit porcelain skin (e.g. R=190, G=166, B=171 -> R > B >= G, Cr ~ 131-145, Cb ~ 125-133)
    if r < 95 or g < 55 or b < 45:
        return False
    if not (r >= g + 8 and r >= b + 6):
        return False
    if (r - min(g, b)) < 12:
        return False
    # Reject near-white collar highlights (very high brightness + tiny chroma)
    if r > 235 and g > 225 and b > 220 and (r - min(g, b)) < 18:
        return False
    cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b
    return (75.0 <= cb <= 133.5) and (131.0 <= cr <= 178.0)


def _score_front_face(
    img: "Image.Image",
    mask: "Image.Image",
    x0: int,
    x1: int,
    top: int,
    bottom: int,
    row_bg: list[tuple[int, int, int]] | None = None,
) -> dict[str, float]:
    """Compute facial skin-tone ratio & eye/mouth luminance contrast on a figure's head region."""
    fig_h = max(1, bottom - top)
    hy0 = max(0, top)
    hy1 = min(img.height, top + max(10, int(0.18 * fig_h)))
    bw = max(1, x1 - x0)
    head_rgb = img.crop((x0, hy0, x1, hy1))
    head_msk = mask.crop((x0, hy0, x1, hy1))

    rgb_px = _img_data(head_rgb)
    msk_px = _img_data(head_msk)
    fg_total = 0
    skin_cnt = 0
    lumas: list[float] = []
    n_rows = hy1 - hy0
    for r_idx in range(n_rows):
        y = hy0 + r_idx
        bg_c = row_bg[y] if (row_bg and 0 <= y < len(row_bg)) else None
        off = r_idx * bw
        for c_idx in range(bw):
            r, g, b = rgb_px[off + c_idx]
            mv = msk_px[off + c_idx]
            is_skin = _is_face_skin_pixel(r, g, b)
            if is_skin and bg_c is not None:
                if max(abs(r - bg_c[0]), abs(g - bg_c[1]), abs(b - bg_c[2])) < 10:
                    is_skin = False
            if mv > 128 or is_skin:
                fg_total += 1
                if is_skin:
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


# ---------------------------------------------------------------------------
# Layer 4: Multi-Cue Fusion `cut_y` (Neck + Chin-Skin + Relaxed Shoulder + Guardrails)
# ---------------------------------------------------------------------------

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


def _detect_chin_skin_bottom(
    img: "Image.Image",
    fig_mask: "Image.Image",
    bx0: int,
    bx1: int,
    top: int,
    fh: int,
    row_bg: list[tuple[int, int, int]] | None = None,
) -> int | None:
    """Locate bottom row `chin_y` of the front face / upper-neck skin zone inside central 55% of head."""
    col_w = bx1 - bx0
    H = img.height
    y0 = max(0, top + int(round(0.03 * fh)))
    y1 = min(H, top + int(round(0.165 * fh)))
    if y1 <= y0 + 6 or col_w < 8:
        return None

    # Center horizontally on the head's foreground core in [0.03*fh, 0.11*fh]
    head_core = fig_mask.crop((0, y0, col_w, min(H, top + int(round(0.11 * fh))))).getbbox()
    if head_core is not None:
        h_cx = bx0 + (head_core[0] + head_core[2]) // 2
        h_w = max(8, head_core[2] - head_core[0])
        band_half = max(4, int(round(min(0.275 * col_w, 0.34 * h_w))))
    else:
        h_cx = (bx0 + bx1) // 2
        band_half = max(4, int(round(0.275 * col_w)))

    sx0 = max(bx0, h_cx - band_half)
    sx1 = min(bx1, h_cx + band_half)
    bw = sx1 - sx0
    if bw < 4:
        return None

    rgb_crop = img.crop((sx0, y0, sx1, y1))
    rgb_px = _img_data(rgb_crop)

    n_rows = y1 - y0
    min_row_skin = max(2, int(round(0.09 * bw)))
    row_skin_counts: list[int] = [0] * n_rows
    for r_idx in range(n_rows):
        y = y0 + r_idx
        bg_c = row_bg[y] if (row_bg and 0 <= y < len(row_bg)) else None
        off = r_idx * bw
        cnt = 0
        for c_idx in range(bw):
            r, g, b = rgb_px[off + c_idx]
            if _is_face_skin_pixel(r, g, b):
                if bg_c is None or max(abs(r - bg_c[0]), abs(g - bg_c[1]), abs(b - bg_c[2])) >= 10:
                    cnt += 1
        row_skin_counts[r_idx] = cnt

    # Group skin rows into vertical runs (bridging tiny 1-2px dark eye/bangs/mouth lines)
    max_gap = max(2, int(round(0.008 * fh)))
    runs: list[list[int]] = []  # [start_rel, end_rel, total_skin_px]
    for r_idx, cnt in enumerate(row_skin_counts):
        if cnt >= min_row_skin:
            if runs and r_idx - runs[-1][1] <= max_gap + 1:
                runs[-1][1] = r_idx
                runs[-1][2] += cnt
            else:
                runs.append([r_idx, r_idx, cnt])

    # Keep runs that start inside the upper/mid face zone (<= top + 0.125 * fh)
    face_start_limit = top + int(round(0.125 * fh))
    min_total_skin = max(12, int(round(0.004 * bw * fh)))
    valid_runs = [
        run for run in runs
        if (y0 + run[0]) <= face_start_limit and run[2] >= min_total_skin
    ]
    if not valid_runs:
        return None

    # Choose the primary face skin run (largest pixel mass)
    best_run = max(valid_runs, key=lambda r: r[2])
    chin_y = y0 + best_run[1]
    return chin_y


def find_neck_fused(
    img: "Image.Image",
    fig_mask: "Image.Image",
    width: list[float],
    bx0: int,
    bx1: int,
    top: int,
    fh: int,
    *,
    row_bg: list[tuple[int, int, int]] | None = None,
    cut_y_offset_pct: float = 0.0,
) -> tuple[int, str, dict[str, int | None]]:
    """Multi-cue fusion for `cut_y`: Cue A (neck) + Cue B (chin_skin) + Cue C (shoulder-line) + Guardrails."""
    col_w = bx1 - bx0
    n_rows = len(width)

    min_cut = top + int(round(0.122 * fh))
    max_cut = top + int(round(0.188 * fh))
    golden_cut = top + int(round(0.142 * fh))

    # --- Cue A: True anatomical neck constriction strictly in [0.110*fh, 0.185*fh] ---
    neck_cand: int | None = None
    neck_lo = min(n_rows - 1, top + int(round(0.110 * fh)))
    neck_hi = min(n_rows - 1, top + int(round(0.185 * fh)))
    head_band_lo = min(n_rows - 1, top + int(round(0.040 * fh)))
    head_band_hi = min(n_rows, top + int(round(0.095 * fh)) + 1)
    head_peak = max(width[head_band_lo:head_band_hi]) if head_band_hi > head_band_lo else 0.0

    best_neck_y: int | None = None
    for y in range(neck_lo, neck_hi + 1):
        sh_lo = min(n_rows - 1, y + max(2, int(round(0.020 * fh))))
        sh_hi = min(n_rows, y + max(4, int(round(0.080 * fh))) + 1)
        if sh_hi <= sh_lo:
            continue
        sh_peak = max(width[sh_lo:sh_hi])
        w_y = max(1.0, width[y])
        if head_peak >= 1.12 * w_y and sh_peak >= 1.18 * w_y:
            if best_neck_y is None or width[y] < width[best_neck_y]:
                best_neck_y = y
    if best_neck_y is not None:
        neck_cand = plateau(width, best_neck_y, neck_lo, neck_hi + 1)

    # --- Cue B: Face / chin skin lower edge (kryptonite for long straight dark hair over dark suit) ---
    chin_y = _detect_chin_skin_bottom(img, fig_mask, bx0, bx1, top, fh, row_bg=row_bg)
    chin_cand: int | None = (chin_y + max(3, int(round(0.010 * fh)))) if chin_y is not None else None

    # --- Cue C: Relaxed shoulder-line expansion (handles sloped school-uniform shoulders) ---
    shoulder_y: int | None = None
    shoulder_cand: int | None = None
    hw_lo = min(n_rows - 1, top + int(round(0.040 * fh)))
    hw_hi = min(n_rows, top + int(round(0.100 * fh)) + 1)
    head_slice = width[hw_lo:hw_hi]
    if head_slice:
        head_med_w = float(statistics.median(head_slice))
        sh_thresh = max(head_med_w * 1.18, head_med_w + 0.06 * col_w)
        scan_lo = min(n_rows - 4, top + int(round(0.115 * fh)))
        scan_hi = min(n_rows - 3, top + int(round(0.240 * fh)))
        for y in range(scan_lo, scan_hi):
            if width[y] >= sh_thresh and width[y + 1] >= sh_thresh and width[y + 2] >= sh_thresh:
                shoulder_y = y
                shoulder_cand = shoulder_y - max(2, int(round(0.008 * fh)))
                break

    # --- Multi-cue fusion ---
    chin_floor = (chin_y + max(3, int(round(0.008 * fh)))) if chin_y is not None else None

    if neck_cand is not None and chin_cand is not None:
        cut = max(neck_cand, chin_floor or chin_cand)
        method = "neck+chin"
    elif shoulder_cand is not None and chin_cand is not None:
        if shoulder_cand >= (chin_floor or chin_cand):
            # Keep tight above collar/bow without dropping far past chin
            cut = min(shoulder_cand, chin_cand + max(3, int(round(0.018 * fh))))
            method = "shoulder+chin"
        else:
            cut = chin_cand
            method = "chin-skin"
    elif chin_cand is not None:
        cut = chin_cand
        method = "chin-skin"
    elif neck_cand is not None:
        cut = neck_cand
        method = "neck"
    elif shoulder_cand is not None:
        cut = shoulder_cand
        method = "shoulder-line"
    else:
        cut = golden_cut
        method = "golden-ratio"

    # Hard anatomical guardrail & chin protection
    cut = max(min_cut, min(max_cut, cut))
    if chin_floor is not None:
        cut = max(cut, min(max_cut, chin_floor))

    # Optional user fine-tuning offset (e.g. +0.018 to mask slightly deeper, -0.018 slightly higher)
    if abs(cut_y_offset_pct) > 1e-6:
        cut = int(round(cut + cut_y_offset_pct * fh))
        cut = max(top + int(round(0.08 * fh)), min(top + int(round(0.32 * fh)), cut))
        method = f"{method}+offset"

    cues = {
        "neck_y": neck_cand,
        "chin_y": chin_y,
        "shoulder_y": shoulder_y,
        "golden_y": golden_cut,
        "min_cut": min_cut,
        "max_cut": max_cut,
    }
    return cut, method, cues


def edge_colour(
    img: "Image.Image",
    x: int,
    y: int,
    step: int,
    ref_bg: tuple[int, int, int],
    min_x: int,
    max_x: int,
) -> tuple[int, int, int]:
    """Median of clean background pixels just outside the fill box on row `y`, staying within `[min_x, max_x)`."""
    xs = [x + step * k for k in range(1, 8) if min_x <= x + step * k < max_x]
    if not xs:
        return ref_bg
    px = [img.getpixel((xx, y)) for xx in xs]
    colour = tuple(int(sorted(p[c] for p in px)[len(px) // 2]) for c in range(3))
    if max(abs(colour[c] - ref_bg[c]) for c in range(3)) > THRESHOLD * 1.5:
        return ref_bg
    return colour


def mask_front_head(
    img: "Image.Image",
    front: tuple[int, int] | None = None,
    cut_y: int | None = None,
    *,
    cut_y_offset_pct: float = 0.0,
) -> tuple["Image.Image", dict]:
    img = img.convert("RGB")
    W, H = img.size

    # Layer 1: Outer border detection + vertical dividers + per-panel row-wise background foreground
    inner_box = _detect_inner_content_box(img)
    ix0, iy0, ix1, iy1 = inner_box
    iW = max(1, ix1 - ix0)
    iH = max(1, iy1 - iy0)

    divider_spans = _detect_vertical_dividers(img, inner_box)
    mask, panel_models = _build_local_foreground(img, inner_box, divider_spans, threshold=THRESHOLD)

    # Layer 2: Upper-body projection (0.08H..0.55H) + full projection
    upper_y0 = iy0 + int(0.08 * iH)
    upper_y1 = iy0 + int(0.55 * iH)
    upper_fill = column_fill(mask.crop((0, upper_y0, W, max(upper_y0 + 2, upper_y1))))
    full_fill = column_fill(mask.crop((0, iy0 + int(0.03 * iH), W, iy0 + int(0.85 * iH))))

    split_1 = ix0
    back_view: tuple[int, int] | None = None
    skin_scores: dict[str, dict[str, float]] = {}
    selection_reason = "manual"
    panel_bounds: tuple[int, int] | None = None

    if front is not None:
        left_limit, right_limit = front
        cols = [x for x in range(front[0], front[1]) if full_fill[x] > 0.015]
        if not cols:
            raise BoardError("--front span holds no figure")
        bx0, bx1 = cols[0], cols[-1] + 1
        panel_bounds = (left_limit, right_limit)
    else:
        split_1, d1_span = _detect_split_1(upper_fill, full_fill, divider_spans, inner_box)
        d1_right = (d1_span[1] + 3) if d1_span is not None else split_1

        # Check for a second explicit vertical divider separating middle (front) and right (back) panels
        d2_cands = [
            sp for sp in divider_spans
            if max(d1_right + int(0.14 * iW), int(ix0 + 0.56 * iW)) <= sp[2] <= int(ix0 + 0.86 * iW)
        ]
        d2_span = None
        if d2_cands:
            d2_cands.sort(key=lambda sp: (0 if sp[3] in ("bright", "dark") else 1, abs(sp[2] - int(ix0 + 0.70 * iW))))
            d2_span = d2_cands[0]

        standing: list[tuple[int, int, int, int]] = []
        used_explicit_panels = False

        if d1_span is not None and d2_span is not None:
            mid_x0 = d1_span[1] + 3
            mid_x1 = d2_span[0] - 3
            rt_x0 = d2_span[1] + 3
            rt_x1 = ix1 - 2
            mid_figs = _extract_standing_figures_from_slice(mask, upper_fill, mid_x0, mid_x1, inner_box, max_needed=1)
            rt_figs = _extract_standing_figures_from_slice(mask, upper_fill, rt_x0, rt_x1, inner_box, max_needed=1)
            if mid_figs and rt_figs:
                # Take the widest valid figure inside each explicit panel
                f_mid = max(mid_figs, key=lambda f: f[1] - f[0])
                f_rt = max(rt_figs, key=lambda f: f[1] - f[0])
                standing = [f_mid, f_rt]
                used_explicit_panels = True

        if len(standing) < 2:
            standing = _extract_standing_figures_from_slice(mask, upper_fill, d1_right, ix1, inner_box, max_needed=2)

        if len(standing) < 2:
            # Relax split_1 leftward in case portrait was narrow
            alt_split = int(ix0 + 0.28 * iW)
            standing = _extract_standing_figures_from_slice(mask, upper_fill, alt_split, ix1, inner_box, max_needed=2)
            if len(standing) >= 2:
                split_1 = max(alt_split, standing[0][0] - max(4, iW // 200))

        if len(standing) < 2:
            raise BoardError("could not find separate front and back full-body views; pass --front x0:x1")

        # CRITICAL: Always take the FIRST TWO standing figures immediately right of `split_1`
        fig_a = standing[0]
        fig_b = standing[1]

        _, rbg_a = _lookup_panel_row_bg(panel_models, (fig_a[0] + fig_a[1]) // 2, img, (fig_a[0], iy0, fig_a[1], iy1))
        _, rbg_b = _lookup_panel_row_bg(panel_models, (fig_b[0] + fig_b[1]) // 2, img, (fig_b[0], iy0, fig_b[1], iy1))
        score_a = _score_front_face(img, mask, fig_a[0], fig_a[1], fig_a[2], fig_a[3], row_bg=rbg_a)
        score_b = _score_front_face(img, mask, fig_b[0], fig_b[1], fig_b[2], fig_b[3], row_bg=rbg_b)
        skin_scores = {"left_standing": score_a, "right_standing": score_b}

        sa = score_a["skin_ratio"]
        sb = score_b["skin_ratio"]
        if sa < 0.04 and sb >= 0.14 and sb >= sa * 3.0:
            chosen, other = fig_b, fig_a
            selection_reason = "skin_override_swapped"
            if used_explicit_panels and d2_span is not None:
                left_limit = d2_span[1] + 3
                right_limit = ix1 - 2
            else:
                left_limit = (fig_a[1] + fig_b[0]) // 2
                next_start = standing[2][0] if len(standing) > 2 else ix1
                right_limit = (fig_b[1] + next_start) // 2
        else:
            chosen, other = fig_a, fig_b
            selection_reason = "left_and_skin_verified" if sa >= sb else "left_primary"
            if used_explicit_panels and d1_span is not None and d2_span is not None:
                left_limit = d1_span[1] + 3
                right_limit = d2_span[0] - 3
            else:
                left_limit = max(d1_right + 2, (d1_right + fig_a[0]) // 2)
                right_limit = (fig_a[1] + fig_b[0]) // 2
                # Never cross an explicit divider if one sits between fig_a and fig_b
                if d2_span is not None and fig_a[1] <= d2_span[0]:
                    right_limit = min(right_limit, d2_span[0] - 3)

        bx0, bx1 = chosen[0], chosen[1]
        back_view = (other[0], other[1])
        panel_bounds = (left_limit, right_limit)

    # Layer 3: True head-top & feet-bottom localization inside `[bx0, bx1)` with fake-top re-threshold guard
    col_w = bx1 - bx0
    p_bg, row_bg = _lookup_panel_row_bg(
        panel_models,
        (bx0 + bx1) // 2,
        img,
        (left_limit, iy0, right_limit, max(iy0 + 20, iy0 + int(0.4 * iH))),
    )
    figure = mask.crop((bx0, 0, bx1, H))
    width, top, bottom = _locate_vertical_bounds(figure, col_w, iy0, iy1)

    # Fake-top guard: if `top` is glued to the very top edge, retry local foreground with stricter thresholds
    if top <= iy0 + 4:
        for strict_th in (38, 48, 58):
            strict_fig = _panel_foreground_mask(img, bx0, bx1, row_bg, threshold=strict_th)
            w_alt, t_alt, b_alt = _locate_vertical_bounds(strict_fig, col_w, iy0, iy1)
            if t_alt > iy0 + 6 and (b_alt - t_alt) >= 0.40 * iH:
                figure, width, top, bottom = strict_fig, w_alt, t_alt, b_alt
                break

    real_fh = bottom - top
    if real_fh <= 0:
        raise BoardError("front view is empty")
    if real_fh < 0.40 * iH:
        raise BoardError("front view is not a full body; nothing changed")
    fh = max(real_fh, int(round(0.65 * iH)))

    # Layer 4: Multi-cue `cut_y` fusion
    cues: dict[str, int | None] = {}
    if cut_y is not None:
        cut, method = cut_y, "manual"
    else:
        cut, method, cues = find_neck_fused(
            img,
            figure,
            width,
            bx0,
            bx1,
            top,
            fh,
            row_bg=row_bg,
            cut_y_offset_pct=cut_y_offset_pct,
        )

    if cut <= top:
        raise BoardError("cut row lies above the front view; nothing changed")
    if cut >= top + 0.45 * fh:
        raise BoardError(
            "cut row would cover too much of the front body; nothing changed. "
            "Pass a --cut-y between chin and collarbone"
        )

    # Layer 5: Seamless local row-wise background fill strictly within `[left_limit, right_limit)`
    head = figure.crop((0, top, col_w, cut)).getbbox()
    if head is None:
        raise BoardError("nothing to cover above the cut row")
    hx0, hx1 = bx0 + head[0], bx0 + head[2]
    pad_x = max(4, int(round(0.14 * (hx1 - hx0))))
    x0 = max(left_limit, hx0 - pad_x)
    x1 = min(right_limit, hx1 + pad_x)
    y0 = max(iy0, top - max(3, int(round(0.012 * fh))))
    y1 = min(iy1, cut)

    if x1 <= x0 or y1 <= y0:
        raise BoardError("computed mask box is empty")

    # Compute local column-specific row background inside the middle panel for seamless gradient fill
    cell_bg, cell_row_bg = _compute_panel_row_bg(img, left_limit, right_limit, iy0, iy1)

    patch = []
    span = max(1, x1 - x0 - 1)
    for y in range(y0, y1):
        ref_c = cell_row_bg[y] if 0 <= y < len(cell_row_bg) else cell_bg
        left_c = edge_colour(img, x0, y, -1, ref_c, left_limit, right_limit)
        right_c = edge_colour(img, x1 - 1, y, 1, ref_c, left_limit, right_limit)
        for i in range(x1 - x0):
            t = i / float(span)
            patch.append((
                int(round(left_c[0] + (right_c[0] - left_c[0]) * t)),
                int(round(left_c[1] + (right_c[1] - left_c[1]) * t)),
                int(round(left_c[2] + (right_c[2] - left_c[2]) * t)),
            ))

    block = Image.new("RGB", (x1 - x0, y1 - y0))
    block.putdata(patch)
    out = img.copy()
    out.paste(block, (x0, y0))
    report = {
        "ok": True,
        "inner_box": list(inner_box),
        "dividers": [sp[2] for sp in divider_spans],
        "split_1": split_1,
        "panel_bounds": list(panel_bounds) if panel_bounds else None,
        "front_view": [bx0, bx1],
        "back_view": list(back_view) if back_view else None,
        "selection_reason": selection_reason,
        "skin_scores": skin_scores,
        "figure_rows": [top, bottom],
        "cut_y": cut,
        "cut_y_offset_pct": round(float(cut_y_offset_pct), 4),
        "cues": cues,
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
    parser.add_argument("--cut-y-offset-pct", type=float, default=0.0, help="fractional height offset for cut_y")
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
        out, report = mask_front_head(img, front, cut, cut_y_offset_pct=args.cut_y_offset_pct)
    except (BoardError, ValueError, OSError) as exc:
        print(json.dumps({"ok": False, "board": str(src), "error": str(exc)}, ensure_ascii=False))
        return 2
    dest = Path(args.output) if args.output else src.with_name(f"{src.stem}-front-masked.png")
    try:
        out.save(dest)
    except OSError as exc:
        print(json.dumps({"ok": False, "board": str(src), "error": f"could not write {dest}: {exc}"}, ensure_ascii=False))
        return 2
    print(json.dumps({"board": str(src), "output": str(dest), **report}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
