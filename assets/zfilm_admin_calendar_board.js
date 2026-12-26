/**
 * ZFilm v13.0 — Form-Free Visual Calendar Spend, Quota & User Activity Board
 * Pure zero-dependency Vanilla ES6 + Scoped Daylight-Porcelain CSS (`#zf-admin-calendar-board-css`).
 *
 * Public API:
 *   - window.mountZFilmAdminCalendarBoard(rootSelector = '#zfAdminCalendarBoardRoot')
 *   - window.zfAdminCalendarFilterUser(username)
 *   - window.zfAdminCalendarRefresh(options)
 *
 * Strict UX & Performance Invariants:
 *   - ZERO form inputs (<input>, <select>, <textarea>, <form>) anywhere inside this board.
 *   - Pure white #FFFFFF porcelain cards on #F6F8FC canvas, hairline 1px solid rgba(15, 23, 42, 0.075).
 *   - Zero backdrop-filter on cards and zero lingering filter: blur(...) (filter: none at rest).
 *   - Demand-driven 240Hz RubberSegment spring physics stopping rAF (raf = 0) immediately on settle.
 *   - Responsive across 1440x940, 768x1024, 390x844, and 360x800 with strict docW === vw.
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-admin-calendar-board-css';
  const ADM_SESSION_KEY = 'zfilm_admin_session_v2';
  const DEFAULT_ROOT_SELECTOR = '#zfAdminCalendarBoardRoot';

  const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

  const LENS_ITEMS = [
    { value: 'cost', label: '耗资 $', shortLabel: '耗资 $' },
    { value: 'users', label: '活跃人数', shortLabel: '活跃' },
    { value: 'tasks', label: '调用次数', shortLabel: '调用' },
    { value: 'saved', label: '缓存/日免省流', shortLabel: '省流 $' }
  ];

  // 1:1 Sapphire-to-Cobalt-to-Mineral palette matching 1924102c.png SVG Donut
  const DONUT_PALETTE = [
    '#0F3C8A', // Deep Navy Sapphire
    '#165DFF', // Vivid Electric Cobalt
    '#4E86F7', // Periwinkle Cobalt
    '#82AEFC', // Sky Ice Cobalt
    '#86909C'  // Cool Mineral Slate
  ];

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function prefersReducedMotion() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toNum(v, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function getUtc8NowParts() {
    const now = new Date(Date.now() + 8 * 3600 * 1000);
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    const ss = String(now.getUTCSeconds()).padStart(2, '0');
    return {
      month: `${y}-${m}`,
      today: `${y}-${m}-${d}`,
      time: `${hh}:${mm}:${ss}`
    };
  }

  function fmtLocalSyncClock() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function fmtInt(v) {
    return Math.round(toNum(v, 0)).toLocaleString('en-US');
  }

  function fmtUsdHero(v) {
    const n = toNum(v, 0);
    const abs = Math.abs(n);
    const sign = n < -1e-6 ? '-' : '';
    if (abs < 1e-6) return '$0.00';
    if (abs >= 100) {
      return sign + '$' + abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (abs >= 1) {
      return sign + '$' + abs.toFixed(2);
    }
    if (abs >= 0.01) {
      return sign + '$' + abs.toFixed(3);
    }
    return sign + '$' + abs.toFixed(4);
  }

  function fmtUsdExact(v, decimals = 4) {
    const n = toNum(v, 0);
    const abs = Math.abs(n);
    const sign = n < -1e-6 ? '-' : '';
    if (abs < 1e-6) return '$0.00';
    if (abs >= 10 && decimals > 2) {
      return sign + '$' + abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return sign + '$' + abs.toFixed(decimals);
  }

  function fmtUsdMicro(v) {
    const n = Math.max(0, toNum(v, 0));
    if (n < 0.0001) return '';
    if (n >= 100) return '$' + Math.round(n);
    if (n >= 10) return '$' + n.toFixed(1);
    if (n >= 1) return '$' + n.toFixed(2);
    if (n >= 0.01) return '$' + n.toFixed(2);
    return '$' + n.toFixed(3);
  }

  function fmtElapsed(sec) {
    const s = Math.max(0, toNum(sec, 0));
    if (s < 0.005) return '0.0s';
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const rem = Math.round(s % 60);
      return `${m}m ${rem}s`;
    }
    if (s >= 10) return `${s.toFixed(1)}s`;
    return `${s.toFixed(2)}s`;
  }

  function fmtTokensShort(toks) {
    const n = Math.max(0, toNum(toks, 0));
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(Math.round(n));
  }

  function parseMonthParts(monthStr) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monthStr || '').trim());
    if (!m) {
      const cur = getUtc8NowParts().month.split('-');
      return { year: Number(cur[0]), month: Number(cur[1]) };
    }
    return { year: Number(m[1]), month: clamp(Number(m[2]), 1, 12) };
  }

  function shiftMonth(monthStr, deltaMonths) {
    const { year, month } = parseMonthParts(monthStr);
    const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
    const ny = d.getUTCFullYear();
    const nm = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${ny}-${nm}`;
  }

  function formatMonthZh(monthStr) {
    const { year, month } = parseMonthParts(monthStr);
    return `${year}年${month}月`;
  }

  function formatDateZhShort(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return String(dateStr || '');
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    const wd = WEEKDAYS_ZH[dt.getUTCDay()] || '';
    return `${Number(m[2])}月${Number(m[3])}日（周${wd}）`;
  }

  function formatMmDd(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    return m ? `${m[2]}-${m[3]}` : String(dateStr || '');
  }

  function enumerateDateRange(startStr, endStr) {
    const a = startStr <= endStr ? startStr : endStr;
    const b = startStr <= endStr ? endStr : startStr;
    const ma = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
    const mb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
    if (!ma || !mb) return [a];
    const cur = new Date(Date.UTC(Number(ma[1]), Number(ma[2]) - 1, Number(ma[3])));
    const end = new Date(Date.UTC(Number(mb[1]), Number(mb[2]) - 1, Number(mb[3])));
    const out = [];
    let guard = 0;
    while (cur <= end && guard < 92) {
      const y = cur.getUTCFullYear();
      const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cur.getUTCDate()).padStart(2, '0');
      out.push(`${y}-${m}-${d}`);
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard++;
    }
    return out;
  }

  /**
   * Build 42-cell (7x6, Sunday-first) calendar matrix for YYYY-MM, matching 816d6a73.png
   */
  function buildCalendarCells42(monthStr) {
    const { year, month } = parseMonthParts(monthStr);
    const firstUtc = new Date(Date.UTC(year, month - 1, 1));
    const startWeekday = firstUtc.getUTCDay(); // 0 = Sunday .. 6 = Saturday
    const gridStart = new Date(Date.UTC(year, month - 1, 1 - startWeekday));
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(gridStart.getTime() + i * 86400000);
      const cy = dt.getUTCFullYear();
      const cm = dt.getUTCMonth() + 1;
      const cd = dt.getUTCDate();
      const mm = String(cm).padStart(2, '0');
      const dd = String(cd).padStart(2, '0');
      const fullDate = `${cy}-${mm}-${dd}`;
      cells.push({
        date: fullDate,
        dayNum: cd,
        mmdd: `${mm}-${dd}`,
        inMonth: cy === year && cm === month,
        weekday: dt.getUTCDay()
      });
    }
    return cells;
  }

  /* ==========================================================================
     1. Scoped Daylight-Porcelain Minimalist Stylesheet Injection
     ========================================================================== */
  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .zfc-board-shell {
        --zfc-canvas: #F6F8FC;
        --zfc-card: #FFFFFF;
        --zfc-ink: #0F172A;
        --zfc-ink-2: #475569;
        --zfc-ink-3: #64748B;
        --zfc-ink-muted: #94A3B8;
        --zfc-cobalt: #2563EB;
        --zfc-cobalt-deep: #1D4ED8;
        --zfc-cobalt-bar: #5B8FF9;
        --zfc-cobalt-active: #165DFF;
        --zfc-emerald: #059669;
        --zfc-border: rgba(15, 23, 42, 0.075);
        --zfc-divider: rgba(15, 23, 42, 0.06);
        --zfc-font-sans: 'Plus Jakarta Sans', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', system-ui, -apple-system, sans-serif;
        --zfc-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        font-family: var(--zfc-font-sans);
        color: var(--zfc-ink);
        font-variant-numeric: tabular-nums;
        padding: 4px 0 12px;
        filter: none;
      }

      .zfc-board-shell *,
      .zfc-board-shell *::before,
      .zfc-board-shell *::after {
        box-sizing: border-box;
      }

      /* Top Minimalist Toolbar */
      .zfc-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px 14px;
        margin-bottom: 14px;
        min-width: 0;
      }

      .zfc-toolbar-left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        min-width: 0;
      }

      .zfc-scope-heading {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 600;
        color: #1E293B;
        letter-spacing: -0.01em;
        margin: 0;
      }

      .zfc-scope-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--zfc-cobalt);
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
        flex-shrink: 0;
      }

      .zfc-chip-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(37, 99, 235, 0.22);
        background: #EFF6FF;
        color: var(--zfc-cobalt-deep);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        white-space: nowrap;
        transition: background 150ms ease, border-color 150ms ease, transform 150ms ease;
      }

      .zfc-chip-btn:hover {
        background: #DBEAFE;
        border-color: rgba(37, 99, 235, 0.36);
      }

      .zfc-chip-btn:active {
        transform: scale(0.97);
      }

      .zfc-chip-btn--user {
        background: #F0F7FF;
        border-color: rgba(29, 78, 216, 0.25);
        color: #1E40AF;
      }

      .zfc-toolbar-right {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        min-width: 0;
        max-width: 100%;
      }

      .zfc-rs-scroll-guard {
        max-width: 100%;
        overflow-x: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      .zfc-rs-scroll-guard::-webkit-scrollbar {
        display: none;
      }

      /* ReactBits RubberSegment — Daylight Porcelain Edition */
      .zfc-rs {
        --rs-track: #EEF2F8;
        --rs-thumb: #FFFFFF;
        --rs-ink: #475569;
        --rs-ink-active: #0F172A;
        --rs-radius: 11px;
        --rs-inset: 3px;
        --rs-thumb-radius: 8px;
        --rs-h: 34px;
        --rs-font: 12.5px;
        --rs-pad: 12px;

        position: relative;
        display: inline-grid;
        grid-auto-flow: column;
        grid-auto-columns: auto;
        vertical-align: middle;
        padding: var(--rs-inset);
        border-radius: var(--rs-radius);
        background: var(--rs-track);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.065);
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      }

      .zfc-rs-plate {
        position: absolute;
        top: var(--rs-inset);
        bottom: var(--rs-inset);
        left: var(--rs-inset);
        width: 0;
        border-radius: var(--rs-thumb-radius);
        background: var(--rs-thumb);
        box-shadow:
          0 1px 3px rgba(15, 23, 42, 0.08),
          0 0 0 1px rgba(15, 23, 42, 0.055);
        pointer-events: none;
        will-change: transform, width;
      }

      .zfc-rs-item {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: calc(var(--rs-h) - var(--rs-inset) * 2);
        min-width: 42px;
        margin: 0;
        padding: 0 var(--rs-pad);
        border: 0;
        border-radius: var(--rs-thumb-radius);
        background: none;
        color: var(--rs-ink);
        opacity: 0.84;
        font-family: inherit;
        font-size: var(--rs-font);
        font-weight: 500;
        line-height: 1;
        letter-spacing: -0.01em;
        white-space: nowrap;
        cursor: pointer;
        outline: none;
        transition: opacity 150ms ease, transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
      }

      .zfc-rs-item[aria-checked="true"] {
        cursor: grab;
      }

      .zfc-rs[data-held] .zfc-rs-item {
        cursor: grabbing;
      }

      .zfc-rs-item[data-pressed] {
        transform: scale(0.96);
      }

      .zfc-rs-item:focus-visible {
        outline: 1.5px solid var(--zfc-cobalt);
        outline-offset: 2px;
      }

      @media (hover: hover) and (pointer: fine) {
        .zfc-rs-item[aria-checked="false"]:hover {
          opacity: 1;
          color: #1E293B;
        }
      }

      .zfc-rs-thumb {
        position: absolute;
        inset: var(--rs-inset);
        z-index: 2;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: auto;
        background: transparent;
        color: var(--rs-ink-active);
        pointer-events: none;
      }

      .zfc-rs-copy {
        color: #1D4ED8;
        font-weight: 600;
        opacity: 1;
        cursor: default;
      }

      .zfc-sync-meta {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--zfc-ink-3);
        white-space: nowrap;
      }

      .zfc-refresh-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid var(--zfc-border);
        background: #FFFFFF;
        color: var(--zfc-ink-2);
        cursor: pointer;
        padding: 0;
        transition: color 150ms ease, border-color 150ms ease, background 150ms ease;
      }

      .zfc-refresh-btn:hover {
        color: var(--zfc-cobalt);
        border-color: rgba(37, 99, 235, 0.28);
        background: #F8FAFF;
      }

      .zfc-refresh-btn[data-loading="1"] svg {
        animation: zfcSpin 0.75s linear infinite;
      }

      @keyframes zfcSpin {
        to { transform: rotate(360deg); }
      }

      /* Base Porcelain Card */
      .zfc-card {
        position: relative;
        background: var(--zfc-card);
        border: 1px solid var(--zfc-border);
        border-radius: 16px;
        box-shadow:
          0 1px 2px rgba(15, 23, 42, 0.025),
          0 10px 26px -18px rgba(15, 23, 42, 0.06);
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        filter: none;
        transition: border-color 180ms ease, box-shadow 180ms ease;
      }

      @media (hover: hover) and (pointer: fine) {
        .zfc-card:hover {
          border-color: rgba(37, 99, 235, 0.18);
          box-shadow:
            0 2px 6px rgba(15, 23, 42, 0.035),
            0 14px 32px -18px rgba(37, 99, 235, 0.09);
        }
      }

      /* Row 1 — 5 Ultra-Clean KPI Cards (1:1 1924102c.png) */
      .zfc-kpi-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 14px;
        margin-bottom: 14px;
        min-width: 0;
      }

      .zfc-kpi-card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 18px 18px 15px;
        min-height: 188px;
      }

      .zfc-kpi-card--active {
        background: linear-gradient(180deg, #F5F9FF 0%, #EEF5FF 100%);
        border: 1.5px solid #93C5FD;
        box-shadow:
          0 2px 6px rgba(37, 99, 235, 0.05),
          0 12px 26px -16px rgba(37, 99, 235, 0.18);
      }

      @media (hover: hover) and (pointer: fine) {
        .zfc-kpi-card--active:hover {
          border-color: #60A5FA;
        }
      }

      .zfc-kpi-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }

      .zfc-kpi-title {
        font-size: 13px;
        font-weight: 500;
        color: #475569;
        border-bottom: 1px dashed rgba(100, 116, 139, 0.35);
        padding-bottom: 1px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-kpi-icon {
        color: #94A3B8;
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
      }

      .zfc-kpi-card--active .zfc-kpi-icon {
        color: #60A5FA;
      }

      .zfc-kpi-head-link {
        border: 0;
        background: none;
        padding: 0;
        color: var(--zfc-cobalt);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }

      .zfc-kpi-head-link:hover {
        text-decoration: underline;
      }

      .zfc-kpi-hero {
        font-size: 28px;
        font-weight: 700;
        line-height: 1.15;
        letter-spacing: -0.025em;
        color: var(--zfc-ink);
        margin-bottom: 10px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-kpi-hero--cobalt {
        color: #165DFF;
      }

      .zfc-kpi-meta {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 12px;
        line-height: 1.4;
        color: var(--zfc-ink-3);
      }

      .zfc-kpi-peak-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        align-self: flex-start;
        margin-top: 2px;
        padding: 1px 0;
        border: 0;
        background: none;
        color: #165DFF;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: left;
      }

      .zfc-kpi-peak-btn:hover {
        text-decoration: underline;
      }

      .zfc-kpi-foot {
        margin-top: 10px;
        padding-top: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 12.5px;
      }

      .zfc-kpi-foot-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border: 0;
        background: none;
        padding: 0;
        color: #1E293B;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
      }

      .zfc-kpi-foot-btn:hover {
        color: var(--zfc-cobalt);
      }

      .zfc-kpi-foot-btn--emerald {
        color: var(--zfc-emerald);
      }

      .zfc-kpi-foot-btn--emerald:hover {
        color: #047857;
      }

      .zfc-kpi-split {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        padding-top: 11px;
        margin-top: 6px;
        border-top: 1px solid var(--zfc-divider);
      }

      .zfc-kpi-split-col {
        min-width: 0;
      }

      .zfc-kpi-split-col + .zfc-kpi-split-col {
        padding-left: 10px;
        border-left: 1px solid var(--zfc-divider);
      }

      .zfc-kpi-split-lbl {
        font-size: 11.5px;
        color: var(--zfc-ink-3);
        margin-bottom: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-kpi-split-val {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--zfc-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Card 5 Mini Model Latency Bars (1:1 1924102c.png bottom of Card 5) */
      .zfc-mini-lat-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 10px;
      }

      .zfc-mini-lat-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 42px auto;
        align-items: center;
        gap: 8px;
        font-size: 11.5px;
      }

      .zfc-mini-lat-name {
        color: var(--zfc-ink-3);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-mini-lat-track {
        display: block;
        width: 100%;
        height: 4.5px;
        border-radius: 999px;
        background: #E2E8F0;
        overflow: hidden;
      }

      .zfc-mini-lat-fill {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: #2563EB;
      }

      .zfc-mini-lat-val {
        font-weight: 600;
        color: var(--zfc-ink);
        white-space: nowrap;
      }

      /* Row 2 — 12-Col Analytics Bento Grid */
      .zfc-analytics-grid {
        display: grid;
        grid-template-columns: repeat(12, minmax(0, 1fr));
        gap: 14px;
        min-width: 0;
      }

      .zfc-col-cal { grid-column: span 5; }
      .zfc-col-bar { grid-column: span 7; }
      .zfc-col-donut { grid-column: span 6; }
      .zfc-col-acct { grid-column: span 6; }

      .zfc-panel {
        padding: 20px 20px 18px;
        display: flex;
        flex-direction: column;
      }

      .zfc-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 14px;
        min-width: 0;
      }

      .zfc-panel-title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .zfc-panel-title {
        font-size: 16px;
        font-weight: 700;
        color: var(--zfc-ink);
        letter-spacing: -0.015em;
        margin: 0;
        white-space: nowrap;
      }

      /* Card A — Monthly Visual Calendar (816d6a73.png) */
      .zfc-cal-nav {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .zfc-step-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        height: 28px;
        padding: 0 7px;
        border-radius: 8px;
        border: 1px solid var(--zfc-border);
        background: #FFFFFF;
        color: var(--zfc-ink-2);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
      }

      .zfc-step-btn:hover {
        background: #F1F5F9;
        color: var(--zfc-ink);
      }

      .zfc-step-btn[data-active="1"] {
        background: #EFF6FF;
        border-color: #93C5FD;
        color: #1D4ED8;
      }

      .zfc-cal-weekdays {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        margin-bottom: 6px;
        text-align: center;
      }

      .zfc-cal-wd {
        font-size: 12px;
        font-weight: 600;
        color: var(--zfc-ink-3);
        padding: 4px 0;
      }

      .zfc-cal-grid {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px 2px;
        flex: 1;
      }

      .zfc-day-cell {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 48px;
        padding: 2px 1px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--zfc-ink);
        font-family: inherit;
        cursor: pointer;
        min-width: 0;
        outline: none;
        transition: background 140ms ease, transform 120ms ease;
      }

      .zfc-day-cell:hover {
        background: #F1F5F9;
      }

      .zfc-day-cell:focus-visible {
        box-shadow: inset 0 0 0 2px var(--zfc-cobalt);
      }

      .zfc-day-cell--muted {
        opacity: 0.42;
      }

      .zfc-day-cell--in-range {
        background: #EFF6FF;
        border-radius: 8px;
      }

      .zfc-day-orb {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        max-width: 100%;
        border-radius: 999px;
        transition: background 150ms ease, color 150ms ease, box-shadow 150ms ease;
      }

      .zfc-day-cell--today:not(.zfc-day-cell--selected) .zfc-day-orb {
        box-shadow: inset 0 0 0 1.5px rgba(37, 99, 235, 0.45);
        background: rgba(37, 99, 235, 0.04);
      }

      /* Exact solid cobalt circle from 816d6a73.png day 26 */
      .zfc-day-cell--selected .zfc-day-orb {
        background: #1664D9;
        color: #FFFFFF;
        box-shadow: 0 4px 12px -3px rgba(22, 100, 217, 0.45);
      }

      .zfc-day-num {
        font-size: 14px;
        font-weight: 600;
        line-height: 1.15;
        color: inherit;
      }

      .zfc-day-sub {
        font-size: 9.5px;
        font-weight: 500;
        line-height: 1.1;
        margin-top: 1px;
        color: var(--zfc-ink-muted);
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: clip;
      }

      .zfc-day-cell--has-val:not(.zfc-day-cell--selected) .zfc-day-sub {
        color: #2563EB;
        font-weight: 600;
      }

      .zfc-day-cell--has-val[data-lens="saved"]:not(.zfc-day-cell--selected) .zfc-day-sub {
        color: var(--zfc-emerald);
      }

      .zfc-day-cell--selected .zfc-day-sub {
        color: rgba(255, 255, 255, 0.92);
      }

      .zfc-day-heat {
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        height: 2.5px;
        border-radius: 999px;
        background: #3B82F6;
        pointer-events: none;
      }

      .zfc-day-cell[data-lens="saved"] .zfc-day-heat {
        background: #10B981;
      }

      .zfc-day-cell--selected .zfc-day-heat {
        display: none;
      }

      .zfc-cal-foot {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid var(--zfc-divider);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 11.5px;
        color: var(--zfc-ink-3);
      }

      /* Card B (Right 7-Col) — 当日信息与用户明细交互台 (Day Info & User Detail Workbench) */
      .zfc-wb-nav {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 5px;
      }

      .zfc-wb-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #EFF6FF;
        border: 1px solid rgba(37, 99, 235, 0.2);
        color: #1D4ED8;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }

      .zfc-wb-badge--peak {
        background: #FEF3C7;
        border-color: rgba(217, 119, 6, 0.26);
        color: #B45309;
      }

      .zfc-day-strip {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
        margin-bottom: 12px;
      }

      .zfc-day-metric {
        background: #F8FAFD;
        border: 1px solid rgba(15, 23, 42, 0.055);
        border-radius: 12px;
        padding: 10px 11px;
        min-width: 0;
      }

      .zfc-day-metric-lbl {
        font-size: 11px;
        font-weight: 500;
        color: var(--zfc-ink-3);
        margin-bottom: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-day-metric-val {
        font-size: 17px;
        font-weight: 700;
        color: var(--zfc-ink);
        line-height: 1.2;
        letter-spacing: -0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-day-metric-sub {
        margin-top: 3px;
        font-size: 11px;
        color: var(--zfc-ink-3);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-wb-subbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 10px;
      }

      .zfc-wb-subbar-right {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }

      .zfc-pill-toggle {
        display: inline-flex;
        align-items: center;
        padding: 2px;
        border-radius: 999px;
        background: #F1F5F9;
        border: 1px solid rgba(15, 23, 42, 0.06);
      }

      .zfc-pill-toggle-btn {
        border: 0;
        background: transparent;
        color: var(--zfc-ink-3);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        transition: background 150ms ease, color 150ms ease, box-shadow 150ms ease;
      }

      .zfc-pill-toggle-btn[aria-pressed="true"] {
        background: #FFFFFF;
        color: var(--zfc-ink);
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
      }

      .zfc-wb-users-scroll {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 288px;
        overflow-y: auto;
        padding-right: 2px;
        flex: 1;
      }

      .zfc-ucard {
        border-radius: 13px;
        border: 1px solid rgba(15, 23, 42, 0.065);
        background: #FAFBFD;
        padding: 10px 12px;
        transition: background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
      }

      .zfc-ucard:hover {
        background: #F5F9FF;
        border-color: rgba(37, 99, 235, 0.22);
      }

      .zfc-ucard[data-expanded="1"],
      .zfc-ucard[data-filtered="1"] {
        background: #FFFFFF;
        border-color: #93C5FD;
        box-shadow: 0 4px 14px -8px rgba(37, 99, 235, 0.18);
      }

      .zfc-ucard-head-btn {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        border: 0;
        background: none;
        padding: 0;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        min-width: 0;
      }

      .zfc-ucard-main {
        flex: 1;
        min-width: 0;
      }

      .zfc-ucard-row1 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 5px;
      }

      .zfc-ucard-id {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex-wrap: wrap;
      }

      .zfc-ucard-time {
        font-size: 11px;
        color: var(--zfc-ink-muted);
        white-space: nowrap;
      }

      .zfc-ucard-stats {
        display: inline-flex;
        align-items: baseline;
        gap: 7px;
        flex-shrink: 0;
        white-space: nowrap;
      }

      .zfc-ucard-usd {
        font-size: 14.5px;
        font-weight: 700;
        color: var(--zfc-ink);
      }

      .zfc-ucard-share {
        font-size: 11px;
        font-weight: 600;
        color: #2563EB;
        background: #EFF6FF;
        padding: 1px 6px;
        border-radius: 999px;
      }

      .zfc-ucard-substats {
        font-size: 11.5px;
        color: var(--zfc-ink-2);
      }

      .zfc-ucard-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 7px;
      }

      .zfc-ucard-models {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 5px;
        min-width: 0;
        flex: 1;
      }

      .zfc-umodel-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 6px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.065);
        font-size: 11px;
        color: #334155;
        white-space: nowrap;
      }

      .zfc-umodel-chip strong {
        color: #0F172A;
        font-weight: 600;
      }

      .zfc-ucard-actions {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }

      .zfc-mini-act-btn {
        border: 1px solid rgba(15, 23, 42, 0.085);
        background: #FFFFFF;
        color: var(--zfc-ink-2);
        border-radius: 7px;
        padding: 3px 8px;
        font-family: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
      }

      .zfc-mini-act-btn:hover,
      .zfc-mini-act-btn[data-active="1"] {
        color: var(--zfc-cobalt);
        border-color: rgba(37, 99, 235, 0.34);
        background: #EFF6FF;
      }

      /* Inline Expanded Per-User Model & Call Stream Drawer */
      .zfc-udrawer {
        margin-top: 9px;
        padding-top: 9px;
        border-top: 1px dashed rgba(15, 23, 42, 0.1);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .zfc-udrawer-sec-title {
        font-size: 11px;
        font-weight: 700;
        color: var(--zfc-ink-3);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .zfc-umodel-table {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .zfc-umodel-row {
        display: grid;
        grid-template-columns: minmax(0, 1.3fr) auto auto auto;
        align-items: center;
        gap: 8px;
        padding: 5px 8px;
        border-radius: 8px;
        background: #F8FAFC;
        font-size: 11.5px;
      }

      .zfc-calls-list {
        display: flex;
        flex-direction: column;
        gap: 5px;
        max-height: 220px;
        overflow-y: auto;
      }

      .zfc-wb-calls-scroll {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 288px;
        overflow-y: auto;
        padding-right: 2px;
        flex: 1;
      }

      .zfc-call-row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 9px;
        width: 100%;
        padding: 7px 10px;
        border-radius: 9px;
        border: 1px solid rgba(15, 23, 42, 0.06);
        background: #FFFFFF;
        font-family: inherit;
        font-size: 11.5px;
        text-align: left;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease;
      }

      .zfc-call-row:hover {
        background: #EFF6FF;
        border-color: rgba(37, 99, 235, 0.28);
      }

      .zfc-call-time {
        font-family: var(--zfc-font-mono);
        font-size: 11px;
        color: var(--zfc-ink-3);
        white-space: nowrap;
      }

      .zfc-call-mid {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .zfc-call-preview {
        color: var(--zfc-ink-2);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }

      .zfc-call-right {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        white-space: nowrap;
        color: var(--zfc-ink-2);
      }

      .zfc-call-right strong {
        color: var(--zfc-ink);
        font-weight: 700;
      }

      .zfc-bars-foot {
        margin-top: 10px;
        padding-top: 9px;
        border-top: 1px solid var(--zfc-divider);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 11.5px;
        color: var(--zfc-ink-3);
      }

      .zfc-bars-foot strong {
        color: var(--zfc-ink);
        font-weight: 700;
      }

      /* Dedicated Clean Pool Progress Bars inside Account Balance Card */
      .zfc-pool-stack {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 14px 0 16px;
        flex: 1;
        justify-content: center;
      }

      .zfc-pool-item {
        background: #FAFBFD;
        border: 1px solid rgba(15, 23, 42, 0.055);
        border-radius: 11px;
        padding: 10px 12px;
      }

      .zfc-pool-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        margin-bottom: 6px;
      }

      .zfc-pool-name {
        font-weight: 600;
        color: #1E293B;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .zfc-pool-val {
        font-weight: 700;
        color: #0F172A;
        white-space: nowrap;
      }

      .zfc-pool-val span {
        font-weight: 500;
        color: var(--zfc-ink-3);
        font-size: 11px;
      }

      .zfc-pool-track {
        display: block;
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: #E2E8F0;
        overflow: hidden;
      }

      .zfc-pool-fill {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #3B82F6 0%, #1D4ED8 100%);
      }

      .zfc-pool-fill--emerald {
        background: linear-gradient(90deg, #34D399 0%, #059669 100%);
      }

      /* Card C — SVG Donut Ring Chart & Legend (1924102c.png bottom-center) */
      .zfc-donut-body {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex: 1;
      }

      .zfc-donut-stage {
        position: relative;
        width: 176px;
        height: 176px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .zfc-donut-svg {
        width: 176px;
        height: 176px;
        transform: rotate(-90deg);
        overflow: visible;
      }

      .zfc-donut-seg {
        fill: none;
        cursor: pointer;
        transition: stroke-width 160ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease;
      }

      .zfc-donut-seg:hover,
      .zfc-donut-seg[data-active="1"] {
        stroke-width: 24;
      }

      .zfc-donut-center {
        position: absolute;
        inset: 28px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        pointer-events: none;
      }

      .zfc-donut-center-kicker {
        font-size: 11.5px;
        color: var(--zfc-ink-3);
        max-width: 112px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-donut-center-val {
        font-size: 19px;
        font-weight: 700;
        color: var(--zfc-ink);
        line-height: 1.25;
        margin: 2px 0;
      }

      .zfc-donut-center-sub {
        font-size: 11px;
        color: var(--zfc-ink-muted);
      }

      .zfc-donut-legend {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .zfc-legend-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        padding: 5px 8px;
        border: 0;
        border-radius: 9px;
        background: transparent;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        min-width: 0;
        transition: background 140ms ease;
      }

      .zfc-legend-row:hover,
      .zfc-legend-row[data-active="1"] {
        background: #F8FAFC;
      }

      .zfc-legend-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1;
      }

      .zfc-legend-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        flex-shrink: 0;
      }

      .zfc-legend-name {
        font-size: 12.5px;
        font-weight: 500;
        color: #1E293B;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-legend-tag {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 6px;
        background: #F1F5F9;
        color: #475569;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.2;
        flex-shrink: 0;
      }

      .zfc-legend-tag--free {
        background: #ECFDF5;
        color: #059669;
      }

      .zfc-legend-right {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-shrink: 0;
        font-size: 12.5px;
      }

      .zfc-legend-pct {
        color: var(--zfc-ink-3);
        min-width: 34px;
        text-align: right;
      }

      .zfc-legend-usd {
        font-weight: 600;
        color: var(--zfc-ink);
        min-width: 58px;
        text-align: right;
      }

      /* Card D — Account Balance Well (1924102c.png bottom-right) + Active Creators */
      .zfc-acct-well {
        background: #F1F4F9;
        border-radius: 12px;
        padding: 15px 16px;
        margin-bottom: 12px;
      }

      .zfc-acct-hero-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 8px;
      }

      .zfc-acct-balance {
        font-size: 26px;
        font-weight: 700;
        color: var(--zfc-ink);
        letter-spacing: -0.025em;
        line-height: 1.15;
      }

      .zfc-acct-status-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        background: #ECFDF5;
        color: #059669;
      }

      .zfc-acct-status-pill--maint {
        background: #FEF3C7;
        color: #B45309;
      }

      .zfc-acct-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .zfc-micro-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 8px;
        border-radius: 6px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.06);
        color: #475569;
        font-size: 11.5px;
        font-weight: 500;
        line-height: 1.25;
      }

      .zfc-dark-cta {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        width: 100%;
        height: 40px;
        border: 0;
        border-radius: 10px;
        background: #14161A;
        color: #FFFFFF;
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background 150ms ease, transform 130ms ease;
      }

      .zfc-dark-cta:hover {
        background: #23272F;
      }

      .zfc-dark-cta:active {
        transform: scale(0.99);
      }

      .zfc-creators-zone {
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid var(--zfc-divider);
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }

      .zfc-creators-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }

      .zfc-creators-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--zfc-ink);
      }

      .zfc-creators-hint {
        font-size: 11.5px;
        color: var(--zfc-ink-muted);
      }

      .zfc-creators-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 196px;
        overflow-y: auto;
        padding-right: 2px;
      }

      .zfc-creator-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 7px 9px;
        border-radius: 11px;
        border: 1px solid rgba(15, 23, 42, 0.045);
        background: #FAFBFD;
        min-width: 0;
        transition: background 140ms ease, border-color 140ms ease;
      }

      .zfc-creator-item:hover {
        background: #F1F6FF;
        border-color: rgba(37, 99, 235, 0.22);
      }

      .zfc-creator-item[data-active="1"] {
        background: #EFF6FF;
        border-color: #60A5FA;
      }

      .zfc-creator-main-btn {
        display: flex;
        align-items: center;
        gap: 9px;
        flex: 1;
        min-width: 0;
        border: 0;
        background: none;
        padding: 0;
        font-family: inherit;
        text-align: left;
        cursor: pointer;
      }

      .zfc-avatar {
        width: 30px;
        height: 30px;
        border-radius: 999px;
        background: linear-gradient(135deg, #DBEAFE 0%, #EFF6FF 100%);
        border: 1px solid rgba(37, 99, 235, 0.2);
        color: #1D4ED8;
        font-size: 12px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .zfc-creator-info {
        display: block;
        flex: 1;
        min-width: 0;
      }

      .zfc-creator-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 4px;
      }

      .zfc-creator-handle {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--zfc-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .zfc-creator-role {
        font-size: 10px;
        font-weight: 600;
        padding: 1px 5px;
        border-radius: 5px;
        background: #EEF2F6;
        color: #475569;
        text-transform: uppercase;
        margin-left: 4px;
      }

      .zfc-creator-metrics {
        font-size: 11.5px;
        color: var(--zfc-ink-2);
        white-space: nowrap;
        flex-shrink: 0;
      }

      .zfc-creator-metrics strong {
        color: var(--zfc-ink);
        font-weight: 700;
      }

      .zfc-creator-bar {
        display: block;
        width: 100%;
        height: 4.5px;
        border-radius: 999px;
        background: #E2E8F0;
        overflow: hidden;
      }

      .zfc-creator-bar-fill {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #3B82F6 0%, #1D4ED8 100%);
      }

      .zfc-creator-space-btn {
        border: 1px solid rgba(15, 23, 42, 0.08);
        background: #FFFFFF;
        color: var(--zfc-ink-2);
        border-radius: 7px;
        padding: 4px 7px;
        font-family: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
        white-space: nowrap;
        transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
      }

      .zfc-creator-space-btn:hover {
        color: var(--zfc-cobalt);
        border-color: rgba(37, 99, 235, 0.3);
        background: #F8FAFF;
      }

      .zfc-empty-note {
        padding: 18px 10px;
        text-align: center;
        font-size: 12px;
        color: var(--zfc-ink-muted);
      }

      /* Floating Viewport-Clamped Porcelain Popover */
      .zfc-popover {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 9990;
        pointer-events: none;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-radius: 11px;
        padding: 9px 12px;
        box-shadow:
          0 10px 28px -8px rgba(15, 23, 42, 0.16),
          0 2px 6px rgba(15, 23, 42, 0.06);
        font-family: var(--zfc-font-sans);
        font-size: 11.5px;
        line-height: 1.45;
        color: var(--zfc-ink);
        max-width: min(260px, calc(100vw - 16px));
        display: none;
        filter: none;
      }

      .zfc-popover-date {
        font-weight: 700;
        color: #0F172A;
        margin-bottom: 3px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .zfc-popover-grid {
        display: grid;
        grid-template-columns: repeat(2, auto);
        gap: 2px 12px;
        color: #475569;
      }

      .zfc-popover-grid strong {
        color: #0F172A;
      }

      /* Responsive Breakpoints (Strict docW === vw across 1440, 768, 390, 360) */
      @media (max-width: 1119px) {
        .zfc-kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .zfc-kpi-card:first-child {
          grid-column: 1 / -1;
          min-height: 156px;
        }
        .zfc-col-cal { grid-column: span 6; }
        .zfc-col-donut { grid-column: span 6; }
        .zfc-col-bar { grid-column: span 12; }
        .zfc-col-acct { grid-column: span 12; }
      }

      @media (max-width: 767px) {
        .zfc-kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .zfc-kpi-card {
          padding: 14px 13px 12px;
          min-height: 158px;
        }
        .zfc-kpi-card:first-child {
          grid-column: 1 / -1;
        }
        .zfc-kpi-hero {
          font-size: 22px;
        }
        .zfc-kpi-split {
          gap: 6px;
        }
        .zfc-kpi-split-col + .zfc-kpi-split-col {
          padding-left: 6px;
        }
        .zfc-kpi-split-val {
          font-size: 12px;
        }
        .zfc-mini-lat-row {
          grid-template-columns: minmax(0, 1fr) 32px auto;
          gap: 5px;
        }
        .zfc-col-cal,
        .zfc-col-bar,
        .zfc-col-donut,
        .zfc-col-acct {
          grid-column: span 12;
        }
        .zfc-panel {
          padding: 16px 14px 14px;
        }
        .zfc-rs {
          --rs-h: 32px;
          --rs-font: 11.5px;
          --rs-pad: 9px;
        }
        .zfc-rs-item {
          min-width: 36px;
        }
        .zfc-day-cell {
          height: 44px;
        }
        .zfc-day-orb {
          width: 36px;
          height: 36px;
        }
        .zfc-day-num {
          font-size: 13px;
        }
        .zfc-day-sub {
          font-size: 8.8px;
        }
        .zfc-day-strip {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 7px;
        }
        .zfc-umodel-row {
          grid-template-columns: minmax(0, 1fr) auto auto;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .zfc-board-shell *,
        .zfc-rs-item,
        .zfc-bar-fill,
        .zfc-donut-seg,
        .zfc-card {
          transition: none !important;
          animation: none !important;
          filter: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     2. Vanilla ES6 Port of ReactBits RubberSegment (240Hz Demand-Driven Spring)
     ========================================================================== */
  function createRubberSegment(mountEl, { items, initialValue, onChange, ariaLabel = '指标透镜切换' }) {
    const DILATE = 0.19;
    const HANDOFF = 0.105;
    const FLICK = 110;
    const MAX_VEL = 2000;
    const DEADZONE = 4;
    const SLOP = 10;
    const RUBBER = 0.55;
    const SQUASH = 3;
    const STRETCH = 95;
    const INSET = 3;

    let currentVal = initialValue || items[0].value;
    let committedIdx = Math.max(0, items.findIndex((it) => it.value === currentVal));

    const track = document.createElement('div');
    track.className = 'zfc-rs';
    track.setAttribute('role', 'radiogroup');
    track.setAttribute('aria-label', ariaLabel);

    const plate = document.createElement('div');
    plate.className = 'zfc-rs-plate';
    plate.setAttribute('aria-hidden', 'true');
    track.appendChild(plate);

    const btnEls = [];
    const isCompactViewport = () => typeof window !== 'undefined' && window.innerWidth <= 430;

    items.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zfc-rs-item';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', idx === committedIdx ? 'true' : 'false');
      btn.tabIndex = idx === committedIdx ? 0 : -1;
      btn.dataset.val = it.value;
      btn.textContent = isCompactViewport() && it.shortLabel ? it.shortLabel : it.label;
      track.appendChild(btn);
      btnEls.push(btn);
    });

    const thumb = document.createElement('div');
    thumb.className = 'zfc-rs-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    const copyEls = items.map((it) => {
      const sp = document.createElement('span');
      sp.className = 'zfc-rs-item zfc-rs-copy';
      sp.textContent = isCompactViewport() && it.shortLabel ? it.shortLabel : it.label;
      thumb.appendChild(sp);
      return sp;
    });
    track.appendChild(thumb);

    mountEl.innerHTML = '';
    mountEl.appendChild(track);

    let slots = [];
    let innerW = 0;
    let boxRect = null;
    let edgeL = 0;
    let edgeR = 0;
    let velL = 0;
    let velR = 0;
    let targetL = 0;
    let targetR = 0;
    let omegaL = 26;
    let zetaL = 1.0;
    let omegaR = 26;
    let zetaR = 1.0;
    let rafId = 0;
    let lastTs = 0;
    let handoffTimer = 0;
    let relaxTimer = 0;
    let drag = null;

    function applyVisualEdges() {
      const l = Math.max(0, edgeL);
      const r = Math.min(innerW, Math.max(l, edgeR));
      const rightInset = Math.max(0, innerW - r);
      plate.style.transform = `translate3d(${l.toFixed(2)}px, 0, 0)`;
      plate.style.width = `${Math.max(0, r - l).toFixed(2)}px`;
      thumb.style.clipPath = `inset(0 ${rightInset.toFixed(2)}px 0 ${l.toFixed(2)}px round 8px)`;
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
    }

    function stepLoop(ts) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.064, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const subStep = 1 / 240;
      let rem = dt;
      while (rem > 1e-6) {
        const h = Math.min(subStep, rem);
        const accL = -omegaL * omegaL * (edgeL - targetL) - 2 * zetaL * omegaL * velL;
        velL += accL * h;
        edgeL += velL * h;

        const accR = -omegaR * omegaR * (edgeR - targetR) - 2 * zetaR * omegaR * velR;
        velR += accR * h;
        edgeR += velR * h;
        rem -= h;
      }
      applyVisualEdges();

      const settled =
        Math.abs(edgeL - targetL) < 0.15 &&
        Math.abs(edgeR - targetR) < 0.15 &&
        Math.abs(velL) < 1.2 &&
        Math.abs(velR) < 1.2;

      if (settled) {
        edgeL = targetL;
        edgeR = targetR;
        velL = 0;
        velR = 0;
        applyVisualEdges();
        rafId = 0;
        lastTs = 0;
        return;
      }
      rafId = requestAnimationFrame(stepLoop);
    }

    function startSpring(toL, toR, { oL = 25, zL = 1.0, oR = 25, zR = 1.0 } = {}) {
      if (prefersReducedMotion()) {
        stopLoop();
        edgeL = targetL = toL;
        edgeR = targetR = toR;
        velL = velR = 0;
        applyVisualEdges();
        return;
      }
      targetL = toL;
      targetR = toR;
      omegaL = oL;
      zetaL = zL;
      omegaR = oR;
      zetaR = zR;
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(stepLoop);
      }
    }

    function jumpTo(idx) {
      clearTimeout(handoffTimer);
      clearTimeout(relaxTimer);
      stopLoop();
      const s = slots[idx];
      if (!s) return;
      edgeL = targetL = s.l;
      edgeR = targetR = s.r;
      velL = velR = 0;
      applyVisualEdges();
    }

    function syncResponsiveLabels() {
      const compact = isCompactViewport();
      items.forEach((it, idx) => {
        const txt = compact && it.shortLabel ? it.shortLabel : it.label;
        if (btnEls[idx] && btnEls[idx].textContent !== txt) btnEls[idx].textContent = txt;
        if (copyEls[idx] && copyEls[idx].textContent !== txt) copyEls[idx].textContent = txt;
      });
    }

    function measure() {
      syncResponsiveLabels();
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      boxRect = rect;
      innerW = Math.max(0, rect.width - INSET * 2);
      slots = btnEls.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          l: r.left - rect.left - INSET,
          r: r.right - rect.left - INSET
        };
      });
      if (!drag && !rafId) {
        jumpTo(committedIdx);
      }
    }

    function syncAria() {
      btnEls.forEach((btn, idx) => {
        const active = idx === committedIdx;
        btn.setAttribute('aria-checked', active ? 'true' : 'false');
        btn.tabIndex = active ? 0 : -1;
      });
    }

    function land(toIdx, initV = null, isFlick = false, withSquash = true) {
      const b = slots[toIdx];
      if (!b) return;
      clearTimeout(handoffTimer);
      clearTimeout(relaxTimer);
      if (prefersReducedMotion()) {
        jumpTo(toIdx);
        return;
      }
      const dir = Math.sign((b.l + b.r) / 2 - (edgeL + edgeR) / 2) || 1;
      if (initV !== null) {
        const cv = clamp(initV, -MAX_VEL, MAX_VEL);
        velL = cv;
        velR = cv;
      }
      const leadO = isFlick ? 21 : 26;
      const leadZ = isFlick ? 0.76 : 1.0;
      const squashOffset = withSquash ? dir * SQUASH : 0;

      if (dir > 0) {
        startSpring(b.l + squashOffset, b.r, { oL: 26, zL: 1.0, oR: leadO, zR: leadZ });
      } else {
        startSpring(b.l, b.r + squashOffset, { oL: leadO, zL: leadZ, oR: 26, zR: 1.0 });
      }

      if (withSquash) {
        relaxTimer = setTimeout(() => {
          startSpring(b.l, b.r, { oL: 34, zL: 1.0, oR: 34, zR: 1.0 });
        }, 165);
      }
    }

    function travel(fromIdx, toIdx) {
      const a = slots[fromIdx];
      const b = slots[toIdx];
      if (!a || !b) return;
      clearTimeout(handoffTimer);
      clearTimeout(relaxTimer);
      if (prefersReducedMotion()) {
        jumpTo(toIdx);
        return;
      }
      const u = STRETCH / (100 * Math.sqrt(Math.abs(toIdx - fromIdx) || 1));
      const dilateL = b.l + (Math.min(a.l, b.l) - b.l) * u;
      const dilateR = b.r + (Math.max(a.r, b.r) - b.r) * u;
      startSpring(dilateL, dilateR, { oL: 30, zL: 1.0, oR: 30, zR: 1.0 });
      handoffTimer = setTimeout(() => land(toIdx, null, false, true), HANDOFF * 1000);
    }

    function commitIndex(nextIdx, notify = true) {
      const prev = committedIdx;
      committedIdx = clamp(nextIdx, 0, items.length - 1);
      currentVal = items[committedIdx].value;
      syncAria();
      if (notify && prev !== committedIdx) {
        onChange?.(currentVal, committedIdx);
      }
      return prev;
    }

    const rubber = (over, dim) => (over * dim * RUBBER) / (dim + RUBBER * Math.abs(over));
    const localX = (e) => e.clientX - (boxRect ? boxRect.left : 0) - INSET;

    function velocityOf(hist, now) {
      const recent = hist.filter(([t]) => now - t <= 100);
      if (recent.length < 2) return 0;
      const [t0, x0] = recent[0];
      const [t1, x1] = recent[recent.length - 1];
      return t1 - t0 >= 8 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
    }

    function nearestSlot(x) {
      let best = 0;
      for (let i = 1; i < slots.length; i++) {
        const dCur = Math.abs((slots[i].l + slots[i].r) / 2 - x);
        const dBest = Math.abs((slots[best].l + slots[best].r) / 2 - x);
        if (dCur < dBest) best = i;
      }
      return best;
    }

    btnEls.forEach((btn, idx) => {
      btn.addEventListener('pointerdown', (e) => {
        if (drag || e.button !== 0) return;
        measure();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        const x = localX(e);
        const onThumb = x >= edgeL && x <= edgeR;
        drag = {
          id: e.pointerId,
          x0: x,
          slot: idx,
          onThumb,
          live: false,
          offset: 0,
          w: 0,
          hist: [[e.timeStamp, x]]
        };
        if (onThumb) {
          clearTimeout(handoffTimer);
          clearTimeout(relaxTimer);
          stopLoop();
        } else if (!prefersReducedMotion()) {
          btn.dataset.pressed = '';
        }
      });

      btn.addEventListener('click', (e) => {
        if (e.detail !== 0 || idx === committedIdx) return;
        const from = commitIndex(idx, true);
        travel(from, idx);
      });

      btn.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = clamp(committedIdx + 1, 0, items.length - 1);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = clamp(committedIdx - 1, 0, items.length - 1);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = items.length - 1;
        if (next === null) return;
        e.preventDefault();
        if (next === committedIdx) return;
        const from = commitIndex(next, true);
        travel(from, next);
        btnEls[next]?.focus();
      });
    });

    track.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || !drag.onThumb) return;
      const x = localX(e);
      drag.hist.push([e.timeStamp, x]);
      if (drag.hist.length > 8) drag.hist.shift();
      if (!drag.live) {
        if (Math.abs(x - drag.x0) < DEADZONE) return;
        drag.live = true;
        drag.offset = drag.x0 - edgeL;
        drag.w = Math.max(24, edgeR - edgeL);
        track.dataset.held = '';
      }
      const l = x - drag.offset;
      const maxL = Math.max(0, innerW - drag.w);
      if (prefersReducedMotion()) {
        edgeL = clamp(l, 0, maxL);
        edgeR = edgeL + drag.w;
      } else if (l < 0) {
        edgeL = 0;
        edgeR = drag.w - rubber(-l, drag.w);
      } else if (l > maxL) {
        edgeR = innerW;
        edgeL = maxL + rubber(l - maxL, drag.w);
      } else {
        edgeL = l;
        edgeR = l + drag.w;
      }
      applyVisualEdges();
    });

    function finishPointer(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      delete track.dataset.held;
      if (btnEls[d.slot]) delete btnEls[d.slot].dataset.pressed;

      if (cancelled) {
        if (d.onThumb) land(committedIdx, null, false, false);
        return;
      }
      const x = localX(e);
      if (!d.live) {
        if (Math.abs(x - d.x0) <= SLOP && d.slot !== committedIdx) {
          const from = commitIndex(d.slot, true);
          travel(from, d.slot);
        } else if (d.onThumb) {
          land(committedIdx, null, false, false);
        }
        return;
      }
      const v = velocityOf(d.hist, e.timeStamp);
      const isFlick = Math.abs(v) > FLICK;
      const proj = ((v / 1000) * 0.88) / 0.12;
      let to = nearestSlot((edgeL + edgeR) / 2 + proj * 0.14);
      if (isFlick && to === committedIdx) {
        to = clamp(to + Math.sign(v), 0, items.length - 1);
      }
      commitIndex(to, true);
      land(to, v, isFlick, isFlick);
    }

    track.addEventListener('pointerup', (e) => finishPointer(e, false));
    track.addEventListener('pointercancel', (e) => finishPointer(e, true));
    track.addEventListener('lostpointercapture', (e) => finishPointer(e, true));

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    if (ro) ro.observe(track);
    requestAnimationFrame(() => measure());

    return {
      setValue(nextVal, { animate = true, notify = false } = {}) {
        const idx = items.findIndex((it) => it.value === nextVal);
        if (idx < 0 || idx === committedIdx) return;
        measure();
        const from = commitIndex(idx, notify);
        if (animate) travel(from, idx);
        else jumpTo(idx);
      },
      getValue() {
        return currentVal;
      },
      measure,
      destroy() {
        clearTimeout(handoffTimer);
        clearTimeout(relaxTimer);
        stopLoop();
        if (ro) ro.disconnect();
      }
    };
  }

  /* ==========================================================================
     3. Auth Session Inspection & Graceful Fallback Telemetry Synthesizer
     ========================================================================== */
  function readSavedAdminToken() {
    try {
      const raw = (localStorage.getItem(ADM_SESSION_KEY) || '').trim();
      if (!raw) return String(window.__zfAdminToken || '').trim();
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        return String(parsed?.token || window.__zfAdminToken || '').trim();
      }
      return raw;
    } catch (_) {
      return String(window.__zfAdminToken || '').trim();
    }
  }

  function isAdminGateLocked() {
    if (typeof document === 'undefined') return false;
    if (document.body && document.body.classList.contains('admin-auth-locked')) return true;
    const mask = document.getElementById('loginMask');
    if (mask && !mask.classList.contains('hidden')) {
      const cs = getComputedStyle(mask);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') return true;
    }
    return false;
  }

  /**
   * Synthesize full calendar-telemetry structure from window.__zfLastOverviewData
   * when running in standalone preview or before backend endpoint responds.
   */
  function synthesizeFallbackTelemetry(monthStr, usernameFilter = '') {
    const nowParts = getUtc8NowParts();
    const month = monthStr || nowParts.month;
    const today = nowParts.today;
    const ov = (typeof window !== 'undefined' && window.__zfLastOverviewData) || {};
    const b = ov.billing || {};
    const ab = ov.aux_billing || b.aux_billing || {};
    const ib = ov.image_billing || b.image_billing || {};

    const spentToday = Math.max(0, toNum(b.spent_today_usd ?? b.today_spent_usd, 0));
    const spentCycle = Math.max(spentToday, toNum(b.spent_usd ?? b.cycle_spent_usd, 0));
    const savedCache = Math.max(0, toNum(b.saved_by_cache_usd ?? b.cache_gross_saved_usd, 0));
    const savedFree = Math.max(0, toNum(ab.estimated_saved_usd, 0));
    const totalSaved = savedCache + savedFree;

    const anthRem = Math.max(0, toNum(b.remaining_usd, 0));
    const anthBudget = Math.max(anthRem, toNum(b.budget_usd, 0));
    const oaiRem = Math.max(0, toNum(ab.remaining_usd ?? ab.credit_remaining_usd, 0));
    const oaiBudget = Math.max(oaiRem, toNum(ab.budget_usd ?? ab.credit_total_usd, 0));
    const imgRemRaw = ib.remaining_usd;
    const imgRem = (imgRemRaw != null && toNum(imgRemRaw, -1) >= 0 && toNum(imgRemRaw, 0) < 1e7) ? toNum(imgRemRaw, 0) : 0;

    const { year, month: mNum } = parseMonthParts(month);
    const daysInMonth = new Date(Date.UTC(year, mNum, 0)).getUTCDate();
    const days = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${month}-${String(d).padStart(2, '0')}`;
      const isToday = ds === today;
      days[ds] = {
        date: ds,
        cost_usd: isToday ? spentToday : 0,
        saved_usd: isToday ? totalSaved : 0,
        task_count: 0,
        ok_count: 0,
        err_count: 0,
        success_rate: 100,
        text_count: 0,
        image_count: 0,
        active_user_count: 0,
        total_tokens: 0,
        avg_elapsed_sec: 0,
        avg_ttft_ms: 0,
        models: [],
        users: []
      };
    }

    const endAnchor = month === nowParts.month ? today : `${month}-${String(daysInMonth).padStart(2, '0')}`;
    const anchorParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endAnchor);
    const anchorUtc = anchorParts
      ? new Date(Date.UTC(Number(anchorParts[1]), Number(anchorParts[2]) - 1, Number(anchorParts[3])))
      : new Date();
    const trend14 = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(anchorUtc.getTime() - i * 86400000);
      const y = dt.getUTCFullYear();
      const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(dt.getUTCDate()).padStart(2, '0');
      const ds = `${y}-${mm}-${dd}`;
      const rec = days[ds] || { cost_usd: 0, saved_usd: 0, task_count: 0, active_user_count: 0 };
      trend14.push({
        date: ds,
        mmdd: `${mm}-${dd}`,
        cost_usd: rec.cost_usd,
        saved_usd: rec.saved_usd,
        task_count: rec.task_count,
        active_user_count: rec.active_user_count
      });
    }

    const t14Total = trend14.reduce((acc, x) => acc + toNum(x.cost_usd, 0), 0);

    return {
      ok: true,
      synthetic: true,
      month,
      today,
      username_filter: usernameFilter,
      available_months: [month],
      period_kpis: {
        cost_usd: spentCycle,
        saved_usd: totalSaved,
        prev_cost_usd: 0,
        delta_cost_usd: spentCycle,
        delta_pct: 0,
        daily_avg_usd: daysInMonth > 0 ? spentCycle / daysInMonth : 0,
        peak_date: spentToday > 0 ? formatMmDd(today) : '--',
        peak_full_date: spentToday > 0 ? today : '',
        peak_cost_usd: spentToday,
        task_count: toNum(ov.error_summary?.total_logs, 0),
        prev_task_count: 0,
        task_delta_pct: 0,
        text_tasks: toNum(ov.error_summary?.total_logs, 0),
        image_tasks: toNum(ib.total_ok, 0),
        ok_tasks: Math.max(0, toNum(ov.error_summary?.total_logs, 0) - toNum(ov.error_summary?.error_logs, 0)),
        err_tasks: toNum(ov.error_summary?.error_logs, 0),
        success_rate_pct: 100,
        avg_cost_per_task: 0,
        text_avg_cost: 0,
        image_avg_cost: 0,
        avg_elapsed_sec: 0,
        text_avg_elapsed_sec: 0,
        image_avg_elapsed_sec: 0,
        avg_ttft_ms: 0,
        dau_today: 0,
        mau_month: 0,
        top_latency_models: []
      },
      days,
      trend_14d: trend14,
      trend_14d_total_usd: t14Total,
      trend_14d_avg_usd: t14Total / 14,
      model_distribution: [],
      active_users_ranking: [],
      account_balance: {
        total_remaining_usd: anthRem + oaiRem + imgRem,
        anthropic_remaining_usd: anthRem,
        anthropic_budget_usd: anthBudget,
        anthropic_next_renew_at: String(b.next_renew_at || ''),
        openai_remaining_usd: oaiRem,
        openai_budget_usd: oaiBudget,
        openai_next_renew_at: String(ab.next_renew_at || ''),
        daily_free_used_tokens: toNum(ab.daily_free_used_tokens ?? ab.used_today_tokens, 0),
        daily_free_limit_tokens: toNum(ab.daily_free_limit_tokens ?? ab.daily_limit_tokens, 11_000_000),
        image_remaining_usd: imgRem,
        openlux_backup_unlimited: true,
        maintenance_active: Boolean(ov.maintenance?.enabled)
      }
    };
  }

  /**
   * Normalize backend payload & safely handle both array and object shapes
   */
  function normalizeTelemetryPayload(raw, fallbackMonth, usernameFilter) {
    if (!raw || typeof raw !== 'object') {
      return synthesizeFallbackTelemetry(fallbackMonth, usernameFilter);
    }
    const nowParts = getUtc8NowParts();
    const month = String(raw.month || fallbackMonth || nowParts.month);
    const today = String(raw.today || nowParts.today);
    const days = raw.days && typeof raw.days === 'object' ? raw.days : {};

    let trendList = [];
    let trendTotal = toNum(raw.trend_14d_total_usd, NaN);
    let trendAvg = toNum(raw.trend_14d_avg_usd, NaN);
    if (Array.isArray(raw.trend_14d)) {
      trendList = raw.trend_14d;
    } else if (raw.trend_14d && Array.isArray(raw.trend_14d.items)) {
      trendList = raw.trend_14d.items;
      if (!Number.isFinite(trendTotal)) trendTotal = toNum(raw.trend_14d.total_usd, NaN);
      if (!Number.isFinite(trendAvg)) trendAvg = toNum(raw.trend_14d.avg_usd, NaN);
    }

    if (!Number.isFinite(trendTotal)) {
      trendTotal = trendList.reduce((acc, x) => acc + toNum(x.cost_usd, 0), 0);
    }
    if (!Number.isFinite(trendAvg)) {
      trendAvg = trendList.length > 0 ? trendTotal / trendList.length : 0;
    }

    return {
      ok: true,
      synthetic: Boolean(raw.synthetic),
      month,
      today,
      username_filter: String(raw.username_filter ?? usernameFilter ?? ''),
      available_months: Array.isArray(raw.available_months) && raw.available_months.length
        ? raw.available_months
        : [month],
      period_kpis: raw.period_kpis && typeof raw.period_kpis === 'object' ? raw.period_kpis : {},
      days,
      trend_14d: trendList,
      trend_14d_total_usd: trendTotal,
      trend_14d_avg_usd: trendAvg,
      model_distribution: Array.isArray(raw.model_distribution) ? raw.model_distribution : [],
      active_users_ranking: Array.isArray(raw.active_users_ranking) ? raw.active_users_ranking : [],
      account_balance: raw.account_balance && typeof raw.account_balance === 'object' ? raw.account_balance : {}
    };
  }

  /* ==========================================================================
     4. Scope Aggregation Engine (Full Month vs. Single Day vs. Custom Range)
     ========================================================================== */
  function computeActiveScopeView(data, state) {
    const pk = data.period_kpis || {};
    const daysMap = data.days || {};

    // Case 1: Full Month Scope
    if (state.scopeMode === 'month' || !state.selectedDate) {
      const taskCount = toNum(pk.task_count, 0);
      const okTasks = toNum(pk.ok_tasks, taskCount);
      const errTasks = toNum(pk.err_tasks, Math.max(0, taskCount - okTasks));
      const srPct = taskCount > 0
        ? toNum(pk.success_rate_pct, (okTasks / taskCount) * 100)
        : 100;

      const topLat = Array.isArray(pk.top_latency_models) && pk.top_latency_models.length
        ? pk.top_latency_models
        : (data.model_distribution || [])
            .filter((m) => toNum(m.avg_elapsed_sec, 0) > 0)
            .slice(0, 2);

      const monthTokens = Object.keys(daysMap)
        .filter((ds) => ds.startsWith(data.month))
        .reduce((acc, ds) => acc + toNum(daysMap[ds]?.total_tokens, 0), 0);

      const monthTextCost = Object.keys(daysMap)
        .filter((ds) => ds.startsWith(data.month))
        .reduce((acc, ds) => acc + toNum(daysMap[ds]?.text_cost_usd, 0), 0);

      const monthImageCost = Object.keys(daysMap)
        .filter((ds) => ds.startsWith(data.month))
        .reduce((acc, ds) => acc + toNum(daysMap[ds]?.image_cost_usd, 0), 0);

      return {
        mode: 'month',
        startDate: `${data.month}-01`,
        endDate: `${data.month}-${String(new Date(Date.UTC(parseMonthParts(data.month).year, parseMonthParts(data.month).month, 0)).getUTCDate()).padStart(2, '0')}`,
        heading: `核心指标 · ${formatMonthZh(data.month)}`,
        workbenchTitle: `${formatMonthZh(data.month)} · 全月创作者消耗与活跃明细`,
        workbenchBadge: `活跃 ${fmtInt(toNum(pk.mau_month ?? (data.active_users_ranking || []).length, 0))} 人`,
        costTitle: '本期耗资',
        creatorsTitle: '本月活跃创作者',
        donutTitle: `${formatMonthZh(data.month)} 模型消耗分布`,
        costUsd: toNum(pk.cost_usd, 0),
        monthTotalCostUsd: toNum(pk.cost_usd, 0),
        textCostUsd: monthTextCost > 0 ? monthTextCost : Math.max(0, toNum(pk.cost_usd, 0) - monthImageCost),
        imageCostUsd: monthImageCost,
        totalTokens: monthTokens,
        savedUsd: toNum(pk.saved_usd, 0),
        deltaLine: buildDeltaLine(toNum(pk.cost_usd, 0), toNum(pk.prev_cost_usd, 0), pk.delta_pct, '较上月'),
        subStatLine: `已统计 ${fmtInt(taskCount)} 次 · 日均 ${fmtUsdExact(toNum(pk.daily_avg_usd, 0), 2)}`,
        peakDateMmDd: pk.peak_date || '',
        peakFullDate: pk.peak_full_date || '',
        peakCostUsd: toNum(pk.peak_cost_usd, 0),
        taskCount,
        taskCompareLine: buildCountDeltaLine(taskCount, toNum(pk.prev_task_count, 0), pk.task_delta_pct),
        textTasks: toNum(pk.text_tasks, taskCount),
        imageTasks: toNum(pk.image_tasks, 0),
        activeUsersCount: toNum(pk.mau_month ?? (data.active_users_ranking || []).length, 0),
        dauToday: toNum(pk.dau_today, 0),
        okTasks,
        errTasks,
        successRatePct: clamp(srPct, 0, 100),
        slaCompareLine: taskCount > 0 ? '全链路网关 SLA 稳定在线' : '本周期暂无调用记录',
        avgCostPerTask: toNum(pk.avg_cost_per_task, taskCount > 0 ? toNum(pk.cost_usd, 0) / taskCount : 0),
        textAvgCost: toNum(pk.text_avg_cost, 0),
        imageAvgCost: toNum(pk.image_avg_cost, 0),
        avgElapsedSec: toNum(pk.avg_elapsed_sec, 0),
        textAvgElapsedSec: toNum(pk.text_avg_elapsed_sec, toNum(pk.avg_elapsed_sec, 0)),
        imageAvgElapsedSec: toNum(pk.image_avg_elapsed_sec, 0),
        avgTtftMs: toNum(pk.avg_ttft_ms, 0),
        topLatencyModels: topLat.slice(0, 2),
        models: data.model_distribution || [],
        users: data.active_users_ranking || []
      };
    }

    // Case 2 & 3: Single Day or Custom Date Range Drilldown
    const dateList = state.scopeMode === 'range' && state.rangeStart && state.rangeEnd
      ? enumerateDateRange(state.rangeStart, state.rangeEnd)
      : [state.selectedDate];

    const isSingle = dateList.length === 1;
    let costUsd = 0;
    let savedUsd = 0;
    let taskCount = 0;
    let okTasks = 0;
    let errTasks = 0;
    let textTasks = 0;
    let imageTasks = 0;
    let textCostUsd = 0;
    let imageCostUsd = 0;
    let totalTokens = 0;
    let weightedElapsed = 0;
    let weightedTtft = 0;
    let ttftWeight = 0;
    let peakFullDate = '';
    let peakCostUsd = -1;

    const modelAgg = new Map();
    const userAgg = new Map();

    dateList.forEach((ds) => {
      const d = daysMap[ds] || {};
      const dc = toNum(d.cost_usd, 0);
      const dsav = toNum(d.saved_usd, 0);
      const dtc = toNum(d.task_count, 0);
      const dok = toNum(d.ok_count, dtc);
      const derr = toNum(d.err_count, Math.max(0, dtc - dok));
      costUsd += dc;
      savedUsd += dsav;
      taskCount += dtc;
      okTasks += dok;
      errTasks += derr;
      textTasks += toNum(d.text_count, 0);
      imageTasks += toNum(d.image_count, 0);
      textCostUsd += toNum(d.text_cost_usd, 0);
      imageCostUsd += toNum(d.image_cost_usd, 0);
      totalTokens += toNum(d.total_tokens, 0);
      weightedElapsed += toNum(d.avg_elapsed_sec, 0) * dtc;
      if (toNum(d.avg_ttft_ms, 0) > 0 && dtc > 0) {
        weightedTtft += toNum(d.avg_ttft_ms, 0) * dtc;
        ttftWeight += dtc;
      }
      if (dc > peakCostUsd) {
        peakCostUsd = dc;
        peakFullDate = ds;
      }

      (Array.isArray(d.models) ? d.models : []).forEach((m) => {
        const key = String(m.model || m.label || 'unknown');
        const cur = modelAgg.get(key) || {
          model: key,
          label: String(m.label || key),
          tag: String(m.tag || '标准'),
          cost_usd: 0,
          saved_usd: 0,
          task_count: 0,
          elapsedSum: 0
        };
        const cnt = toNum(m.count ?? m.task_count, 0);
        cur.cost_usd += toNum(m.cost_usd, 0);
        cur.saved_usd += toNum(m.saved_usd, 0);
        cur.task_count += cnt;
        cur.elapsedSum += toNum(m.avg_elapsed_sec, 0) * cnt;
        modelAgg.set(key, cur);
      });

      (Array.isArray(d.users) ? d.users : []).forEach((u) => {
        const uname = String(u.username || '').trim();
        if (!uname) return;
        const cur = userAgg.get(uname) || {
          user_id: toNum(u.user_id, 0),
          username: uname,
          display_name: String(u.display_name || uname),
          role: String(u.role || 'free'),
          cost_usd: 0,
          saved_usd: 0,
          task_count: 0,
          text_count: 0,
          image_count: 0,
          ok_count: 0,
          err_count: 0,
          text_cost_usd: 0,
          image_cost_usd: 0,
          tokens: 0,
          active_days: 0,
          last_active: String(u.last_active || ''),
          top_model: String(u.top_model || ''),
          modelMap: new Map()
        };
        cur.cost_usd += toNum(u.cost_usd, 0);
        cur.saved_usd += toNum(u.saved_usd, 0);
        cur.task_count += toNum(u.task_count, 0);
        cur.text_count += toNum(u.text_count, 0);
        cur.image_count += toNum(u.image_count, 0);
        cur.ok_count += toNum(u.ok_count, toNum(u.task_count, 0));
        cur.err_count += toNum(u.err_count, 0);
        cur.text_cost_usd += toNum(u.text_cost_usd, 0);
        cur.image_cost_usd += toNum(u.image_cost_usd, 0);
        cur.tokens += toNum(u.tokens, 0);
        cur.active_days += 1;
        if (String(u.last_active || '') > cur.last_active) cur.last_active = String(u.last_active || '');
        (Array.isArray(u.models) ? u.models : []).forEach((um) => {
          const mlbl = String(um.label || um.model || '');
          if (!mlbl) return;
          const prevM = cur.modelMap.get(mlbl) || {
            model: String(um.model || mlbl),
            label: mlbl,
            tag: String(um.tag || ''),
            count: 0,
            cost_usd: 0,
            saved_usd: 0,
            tokens: 0
          };
          prevM.count += toNum(um.count, 0);
          prevM.cost_usd += toNum(um.cost_usd, 0);
          prevM.saved_usd += toNum(um.saved_usd, 0);
          prevM.tokens += toNum(um.tokens, 0);
          cur.modelMap.set(mlbl, prevM);
        });
        userAgg.set(uname, cur);
      });
    });

    const models = Array.from(modelAgg.values())
      .map((m) => ({
        model: m.model,
        label: m.label,
        tag: m.tag,
        cost_usd: m.cost_usd,
        saved_usd: m.saved_usd,
        task_count: m.task_count,
        avg_elapsed_sec: m.task_count > 0 ? m.elapsedSum / m.task_count : 0,
        share_pct: costUsd > 0
          ? (m.cost_usd / costUsd) * 100
          : (taskCount > 0 ? (m.task_count / taskCount) * 100 : 0)
      }))
      .sort((a, b) => (b.cost_usd - a.cost_usd) || (b.task_count - a.task_count));

    const users = Array.from(userAgg.values())
      .map((u) => {
        const uModels = Array.from(u.modelMap.values())
          .map((um) => ({
            ...um,
            share_pct: u.cost_usd > 0
              ? (um.cost_usd / u.cost_usd) * 100
              : (u.task_count > 0 ? (um.count / u.task_count) * 100 : 0)
          }))
          .sort((a, b) => (b.cost_usd - a.cost_usd) || (b.count - a.count));
        return {
          ...u,
          top_model: uModels[0]?.label || u.top_model || '',
          models: uModels
        };
      })
      .sort((a, b) => (b.cost_usd - a.cost_usd) || (b.task_count - a.task_count));

    const singleRec = isSingle ? (daysMap[dateList[0]] || {}) : null;
    const activeUsersCount = isSingle
      ? Math.max(users.length, toNum(singleRec?.active_user_count, 0))
      : users.length;

    const avgElapsedSec = taskCount > 0 ? weightedElapsed / taskCount : 0;
    const avgTtftMs = ttftWeight > 0 ? Math.round(weightedTtft / ttftWeight) : 0;
    const monthDailyAvg = toNum(pk.daily_avg_usd, 0);
    const monthTotalCost = toNum(pk.cost_usd, 0);
    const monthTotalTasks = toNum(pk.task_count, 0);

    // Estimate text vs image cost in drilldown
    let imgCostSum = imageCostUsd;
    if (imgCostSum <= 0 && imageTasks > 0) {
      models.forEach((m) => {
        if (m.tag === '生图' || /image|visual|生图/i.test(m.model + ' ' + m.label)) {
          imgCostSum += m.cost_usd;
        }
      });
    }
    const txtCostSum = textCostUsd > 0 ? textCostUsd : Math.max(0, costUsd - imgCostSum);

    const topLat = models
      .filter((m) => m.avg_elapsed_sec > 0)
      .sort((a, b) => b.avg_elapsed_sec - a.avg_elapsed_sec)
      .slice(0, 2);

    if (isSingle) {
      const ds = dateList[0];
      const isPeak = Boolean(pk.peak_full_date && pk.peak_full_date === ds && costUsd > 0);
      const isToday = ds === data.today;
      return {
        mode: 'day',
        startDate: ds,
        endDate: ds,
        heading: `单日明细 · ${formatDateZhShort(ds)}`,
        workbenchTitle: `${formatDateZhShort(ds)} · 当日概览与用户明细`,
        workbenchBadge: isPeak ? '★ 本月峰值日' : (isToday ? '今日实时' : (monthTotalCost > 0 ? `占全月 ${((costUsd / monthTotalCost) * 100).toFixed(1)}%` : '单日切片')),
        isPeakBadge: isPeak,
        costTitle: `${formatMmDd(ds)} 当日耗资`,
        creatorsTitle: `${formatMmDd(ds)} 活跃创作者`,
        donutTitle: `${formatMmDd(ds)} 模型消耗分布`,
        costUsd,
        monthTotalCostUsd: monthTotalCost,
        textCostUsd: txtCostSum,
        imageCostUsd: imgCostSum,
        totalTokens,
        savedUsd,
        deltaLine: monthTotalCost > 0
          ? `本月累计 ${fmtUsdHero(monthTotalCost)} · ${buildDeltaLine(costUsd, monthDailyAvg, null, '较日均')}`
          : buildDeltaLine(costUsd, monthDailyAvg, null, '较本月日均'),
        subStatLine: monthTotalCost > 0
          ? `当日 ${fmtInt(taskCount)} 次 · 占本月 ${((costUsd / monthTotalCost) * 100).toFixed(1)}%`
          : `当日已统计 ${fmtInt(taskCount)} 次调用`,
        peakDateMmDd: pk.peak_date || '',
        peakFullDate: pk.peak_full_date || '',
        peakCostUsd: toNum(pk.peak_cost_usd, 0),
        isAlreadyPeak: isPeak,
        taskCount,
        taskCompareLine: monthTotalTasks > 0
          ? `占全月调用量 ${((taskCount / monthTotalTasks) * 100).toFixed(1)}%（全月 ${fmtInt(monthTotalTasks)} 次）`
          : '单日实时请求切片',
        textTasks,
        imageTasks,
        activeUsersCount,
        dauToday: activeUsersCount,
        okTasks,
        errTasks,
        successRatePct: taskCount > 0 ? clamp((okTasks / taskCount) * 100, 0, 100) : 100,
        slaCompareLine: taskCount > 0 ? `当日成功 ${fmtInt(okTasks)} 单` : '当日暂无请求',
        avgCostPerTask: taskCount > 0 ? costUsd / taskCount : 0,
        textAvgCost: textTasks > 0 ? txtCostSum / textTasks : 0,
        imageAvgCost: imageTasks > 0 ? imgCostSum / imageTasks : 0,
        avgElapsedSec,
        textAvgElapsedSec: avgElapsedSec,
        imageAvgElapsedSec: toNum(pk.image_avg_elapsed_sec, 0),
        avgTtftMs,
        topLatencyModels: topLat,
        models,
        users
      };
    }

    const d0 = dateList[0];
    const d1 = dateList[dateList.length - 1];
    return {
      mode: 'range',
      startDate: d0,
      endDate: d1,
      heading: `区间明细 · ${formatMmDd(d0)} 至 ${formatMmDd(d1)}（共 ${dateList.length} 天）`,
      workbenchTitle: `${formatMmDd(d0)} 至 ${formatMmDd(d1)}（${dateList.length}天）· 区间信息与用户明细`,
      workbenchBadge: monthTotalCost > 0 ? `占全月 ${((costUsd / monthTotalCost) * 100).toFixed(1)}%` : `${dateList.length} 天聚合`,
      costTitle: `区间耗资（${dateList.length}天）`,
      creatorsTitle: `区间活跃创作者`,
      donutTitle: `${formatMmDd(d0)}~${formatMmDd(d1)} 模型消耗分布`,
      costUsd,
      monthTotalCostUsd: monthTotalCost,
      textCostUsd: txtCostSum,
      imageCostUsd: imgCostSum,
      totalTokens,
      savedUsd,
      deltaLine: `区间日均 ${fmtUsdExact(costUsd / dateList.length, 2)} · 本月累计 ${fmtUsdHero(monthTotalCost)}`,
      subStatLine: monthTotalCost > 0
        ? `共 ${fmtInt(taskCount)} 次 · 占整月 ${((costUsd / monthTotalCost) * 100).toFixed(1)}%`
        : `区间累计 ${fmtInt(taskCount)} 次调用`,
      peakDateMmDd: peakFullDate ? formatMmDd(peakFullDate) : '',
      peakFullDate,
      peakCostUsd: Math.max(0, peakCostUsd),
      taskCount,
      taskCompareLine: `日均 ${(taskCount / dateList.length).toFixed(1)} 次调用`,
      textTasks,
      imageTasks,
      activeUsersCount,
      dauToday: activeUsersCount,
      okTasks,
      errTasks,
      successRatePct: taskCount > 0 ? clamp((okTasks / taskCount) * 100, 0, 100) : 100,
      slaCompareLine: `连续 ${dateList.length} 日聚合表现`,
      avgCostPerTask: taskCount > 0 ? costUsd / taskCount : 0,
      textAvgCost: textTasks > 0 ? txtCostSum / textTasks : 0,
      imageAvgCost: imageTasks > 0 ? imgCostSum / imageTasks : 0,
      avgElapsedSec,
      textAvgElapsedSec: avgElapsedSec,
      imageAvgElapsedSec: toNum(pk.image_avg_elapsed_sec, 0),
      avgTtftMs,
      topLatencyModels: topLat,
      models,
      users
    };
  }

  function buildDeltaLine(cur, base, explicitPct, prefixLabel) {
    if (base <= 1e-6) {
      return cur > 0 ? `${prefixLabel} +${fmtUsdExact(cur, 2)}（基线首期）` : `${prefixLabel} 持平 ($0.00)`;
    }
    const diff = cur - base;
    const pct = explicitPct != null && Number.isFinite(Number(explicitPct))
      ? Number(explicitPct)
      : (diff / base) * 100;
    const sign = diff >= 0 ? '+' : '-';
    const pctSign = pct >= 0 ? '+' : '';
    return `${prefixLabel} ${sign}${fmtUsdExact(Math.abs(diff), 2)} (${pctSign}${pct.toFixed(1)}%)`;
  }

  function buildCountDeltaLine(cur, prev, explicitPct) {
    if (prev <= 0) {
      return cur > 0 ? `本期累计执行 ${fmtInt(cur)} 单` : '等待新创作请求接入';
    }
    const diff = cur - prev;
    const pct = explicitPct != null && Number.isFinite(Number(explicitPct))
      ? Number(explicitPct)
      : (diff / prev) * 100;
    const sign = diff >= 0 ? '+' : '';
    return `较上期 ${sign}${fmtInt(diff)} 次 (${sign}${pct.toFixed(1)}%)`;
  }

  /* ==========================================================================
     5. Metric Lens Formatting Helpers (耗资 $ | 活跃人数 | 调用次数 | 缓存/日免省流)
     ========================================================================== */
  function extractDayMetric(dayRec, lens) {
    if (!dayRec) return 0;
    if (lens === 'users') return toNum(dayRec.active_user_count, 0);
    if (lens === 'tasks') return toNum(dayRec.task_count, 0);
    if (lens === 'saved') return toNum(dayRec.saved_usd, 0);
    return toNum(dayRec.cost_usd, 0);
  }

  function formatDayMicroCell(dayRec, lens) {
    const val = extractDayMetric(dayRec, lens);
    if (val <= 0) return '';
    if (lens === 'users') return `${Math.round(val)}人`;
    if (lens === 'tasks') return `${Math.round(val)}次`;
    if (lens === 'saved') {
      const s = fmtUsdMicro(val);
      return s ? `省${s}` : '';
    }
    return fmtUsdMicro(val);
  }

  function getTrendTitle(lens) {
    if (lens === 'users') return '近 14 日每日活跃创作者';
    if (lens === 'tasks') return '近 14 日每日调用次数';
    if (lens === 'saved') return '近 14 日每日缓存与日免省流';
    return '近 14 日每日消耗';
  }

  /* ==========================================================================
     6. Main Board Controller & DOM Mounting
     ========================================================================== */
  const mountedBoards = new WeakMap();
  let primaryBoardController = null;

  function triggerQuotaCalibrationModal() {
    if (typeof window.zfOpenQuotaCalibrationModal === 'function') {
      window.zfOpenQuotaCalibrationModal();
      return;
    }
    const modal = document.getElementById('zfQuotaCalibModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.setAttribute('aria-hidden', 'false');
      modal.dataset.open = '1';
      return;
    }
    window.dispatchEvent(new CustomEvent('zfilm:open-quota-calibration'));
  }

  function triggerUserInspector(username) {
    const clean = String(username || '').replace(/^@/, '').trim();
    if (!clean) return;
    if (typeof window.zfOpenUserInspector === 'function') {
      window.zfOpenUserInspector(clean);
      return;
    }
    const accessTab = document.querySelector('#secTabsBar .sec-tab[data-sec="access"]');
    if (accessTab) accessTab.click();
    window.dispatchEvent(new CustomEvent('zfilm:open-user-inspector', { detail: { username: clean } }));
  }

  function patchHtmlIfChanged(el, nextHtml, scrollSelectors = []) {
    if (!el) return false;
    if (el._zfcLastHtml === nextHtml) return false;
    const savedScrolls = [];
    for (let i = 0; i < scrollSelectors.length; i += 1) {
      const sub = el.querySelector(scrollSelectors[i]);
      if (sub) {
        savedScrolls.push({ sel: scrollSelectors[i], top: sub.scrollTop, left: sub.scrollLeft });
      }
    }
    el._zfcLastHtml = nextHtml;
    el.innerHTML = nextHtml;
    for (let i = 0; i < savedScrolls.length; i += 1) {
      const s = savedScrolls[i];
      const sub = el.querySelector(s.sel);
      if (sub) {
        sub.scrollTop = s.top;
        sub.scrollLeft = s.left;
      }
    }
    return true;
  }

  function mountZFilmAdminCalendarBoard(rootSelector = DEFAULT_ROOT_SELECTOR, opts = {}) {
    if (typeof document === 'undefined') return null;
    injectStyles();

    const root = typeof rootSelector === 'string'
      ? document.querySelector(rootSelector)
      : rootSelector;
    if (!root) return null;

    const prev = mountedBoards.get(root);
    if (prev) {
      if (opts && opts.forceRemount && typeof prev.destroy === 'function') {
        prev.destroy();
      } else {
        primaryBoardController = prev;
        return prev;
      }
    }

    const nowParts = getUtc8NowParts();
    const state = {
      month: nowParts.month,
      lens: 'cost', // 'cost' | 'users' | 'tasks' | 'saved'
      usernameFilter: '',
      scopeMode: 'month', // 'month' | 'day' | 'range'
      selectedDate: '',
      rangeStart: '',
      rangeEnd: '',
      rangeSelectArmed: false,
      rangePendingStart: '',
      hasUserPickedScope: false,
      wbTab: 'users', // 'users' | 'calls'
      userSort: 'cost', // 'cost' | 'tasks' | 'tokens'
      expandedUsername: '',
      selectedModelLabel: '',
      hoveredDatePreview: '',
      hoveredModelIdx: -1,
      callsCache: new Map(),
      callsLoadingKey: '',
      syncTime: fmtLocalSyncClock(),
      loading: false,
      data: synthesizeFallbackTelemetry(nowParts.month, '')
    };

    root.innerHTML = `
      <div class="zfc-board-shell" data-zfc-board="1">
        <!-- Top Minimalist Toolbar -->
        <div class="zfc-toolbar">
          <div class="zfc-toolbar-left" data-ref="toolbarLeft"></div>
          <div class="zfc-toolbar-right">
            <div class="zfc-rs-scroll-guard" data-ref="lensMount"></div>
            <div class="zfc-sync-meta">
              <span data-ref="syncLabel">数据截至 ${esc(state.syncTime)}</span>
              <button type="button" class="zfc-refresh-btn" data-ref="refreshBtn" title="刷新日历遥测数据" aria-label="刷新日历遥测数据">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
                  <polyline points="21 3 21 9 15 9"/>
                </svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Row 1: 5 Ultra-Clean Interactive KPI Cards -->
        <div class="zfc-kpi-grid" data-ref="kpiGrid"></div>

        <!-- Row 2 & 3: Calendar (5) + Day Info & User Detail Workbench (7) | Model Donut (6) + Clean Account Balance (6) -->
        <div class="zfc-analytics-grid">
          <section class="zfc-card zfc-panel zfc-col-cal" data-ref="calCard" aria-label="月度可视化耗资与活跃日历"></section>
          <section class="zfc-card zfc-panel zfc-col-bar" data-ref="barCard" aria-label="当日概览与创作者消耗明细"></section>
          <section class="zfc-card zfc-panel zfc-col-donut" data-ref="donutCard" aria-label="模型消耗分布"></section>
          <section class="zfc-card zfc-panel zfc-col-acct" data-ref="acctCard" aria-label="全平台账户余额与算力池状态"></section>
        </div>
      </div>
    `;

    const refs = {
      toolbarLeft: root.querySelector('[data-ref="toolbarLeft"]'),
      lensMount: root.querySelector('[data-ref="lensMount"]'),
      syncLabel: root.querySelector('[data-ref="syncLabel"]'),
      refreshBtn: root.querySelector('[data-ref="refreshBtn"]'),
      kpiGrid: root.querySelector('[data-ref="kpiGrid"]'),
      calCard: root.querySelector('[data-ref="calCard"]'),
      barCard: root.querySelector('[data-ref="barCard"]'),
      donutCard: root.querySelector('[data-ref="donutCard"]'),
      acctCard: root.querySelector('[data-ref="acctCard"]')
    };

    const rubberSeg = createRubberSegment(refs.lensMount, {
      items: LENS_ITEMS,
      initialValue: state.lens,
      ariaLabel: '日历指标透镜切换',
      onChange(nextLens) {
        state.lens = nextLens;
        renderAll();
      }
    });

    function shiftDateIso(dateStr, deltaDays) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
      if (!m) return dateStr;
      const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
      return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    }

    function pickBestDefaultDay(data) {
      if (!data || !data.days) return '';
      const monthPrefix = `${data.month}-`;
      const td = String(data.today || '');
      if (td.startsWith(monthPrefix)) {
        const tdRec = data.days[td];
        if (tdRec && (toNum(tdRec.task_count, 0) > 0 || toNum(tdRec.cost_usd, 0) > 0)) {
          return td;
        }
      }
      const activeDates = Object.keys(data.days)
        .filter((ds) => ds.startsWith(monthPrefix))
        .filter((ds) => {
          const r = data.days[ds];
          return r && (toNum(r.task_count, 0) > 0 || toNum(r.cost_usd, 0) > 0);
        })
        .sort();
      return activeDates.length > 0 ? activeDates[activeDates.length - 1] : '';
    }

    function findTrendDayFallback(dateStr) {
      return (state.data.trend_14d || []).find((x) => x.date === dateStr) || null;
    }

    function isDateInActiveRange(dateStr) {
      if (state.scopeMode !== 'range' || !state.rangeStart || !state.rangeEnd) return false;
      const a = state.rangeStart <= state.rangeEnd ? state.rangeStart : state.rangeEnd;
      const b = state.rangeStart <= state.rangeEnd ? state.rangeEnd : state.rangeStart;
      return dateStr >= a && dateStr <= b;
    }

    function isDateSelectedEndpoint(dateStr) {
      if (state.scopeMode === 'day') return dateStr === state.selectedDate;
      if (state.scopeMode === 'range') {
        return dateStr === state.rangeStart || dateStr === state.rangeEnd;
      }
      if (state.rangeSelectArmed && state.rangePendingStart) {
        return dateStr === state.rangePendingStart;
      }
      return false;
    }

    function resetToFullMonth() {
      state.hasUserPickedScope = true;
      state.scopeMode = 'month';
      state.selectedDate = '';
      state.rangeStart = '';
      state.rangeEnd = '';
      state.rangeSelectArmed = false;
      state.rangePendingStart = '';
      state.expandedUsername = '';
      renderAll();
    }

    function handleDateSelection(dateStr, shiftKey = false) {
      if (!dateStr) return;
      state.hasUserPickedScope = true;
      const clickedMonth = dateStr.slice(0, 7);

      // 1. Shift+Click range selection (desktop quick range)
      if (shiftKey && (state.selectedDate || state.rangePendingStart || state.rangeStart)) {
        const anchor = state.rangePendingStart || state.selectedDate || state.rangeStart;
        if (anchor && anchor !== dateStr) {
          state.scopeMode = 'range';
          state.rangeStart = anchor <= dateStr ? anchor : dateStr;
          state.rangeEnd = anchor <= dateStr ? dateStr : anchor;
          state.selectedDate = dateStr;
          state.rangeSelectArmed = false;
          state.rangePendingStart = '';
          if (state.wbTab === 'calls') ensureCallsLoaded(computeActiveScopeView(state.data, state), '');
          renderAll();
          return;
        }
      }

      // 2. Explicit 2-tap Range Selection Mode (mobile & touch friendly)
      if (state.rangeSelectArmed) {
        if (!state.rangePendingStart) {
          state.rangePendingStart = dateStr;
          state.selectedDate = dateStr;
          state.scopeMode = 'day';
          renderAll();
          return;
        }
        const a = state.rangePendingStart <= dateStr ? state.rangePendingStart : dateStr;
        const b = state.rangePendingStart <= dateStr ? dateStr : state.rangePendingStart;
        state.rangePendingStart = '';
        state.rangeSelectArmed = false;
        if (a === b) {
          state.scopeMode = 'day';
          state.selectedDate = a;
        } else {
          state.scopeMode = 'range';
          state.rangeStart = a;
          state.rangeEnd = b;
          state.selectedDate = b;
        }
        if (state.wbTab === 'calls') ensureCallsLoaded(computeActiveScopeView(state.data, state), '');
        renderAll();
        return;
      }

      // 3. Clicking the already-selected single day toggles cleanly back to Full Month Overview
      if (state.scopeMode === 'day' && state.selectedDate === dateStr) {
        resetToFullMonth();
        return;
      }

      // 4. Drill into Single Day (switching month if clicked an adjacent-month cell)
      state.scopeMode = 'day';
      state.selectedDate = dateStr;
      state.rangeStart = '';
      state.rangeEnd = '';
      if (clickedMonth && clickedMonth !== state.month) {
        state.month = clickedMonth;
        fetchTelemetry();
        return;
      }
      if (state.expandedUsername) {
        ensureCallsLoaded(computeActiveScopeView(state.data, state), state.expandedUsername);
      } else if (state.wbTab === 'calls') {
        ensureCallsLoaded(computeActiveScopeView(state.data, state), '');
      }
      renderAll();
    }

    async function ensureCallsLoaded(scope, targetUsername = '', loadOpts = {}) {
      if (isAdminGateLocked() || !scope || !scope.startDate) return;
      const silent = Boolean(loadOpts && loadOpts.silent);
      const forceReload = Boolean(loadOpts && loadOpts.forceReload);
      const effUser = targetUsername || state.usernameFilter || '';
      const cacheKey = `${scope.startDate}..${scope.endDate}::${effUser.toLowerCase()}`;
      if ((!forceReload && state.callsCache.has(cacheKey)) || state.callsLoadingKey === cacheKey) return;

      const hadCached = state.callsCache.has(cacheKey);
      if (!silent && !hadCached) {
        state.callsLoadingKey = cacheKey;
        renderDayWorkbenchCard(scope);
      } else {
        state.callsLoadingKey = silent && hadCached ? '' : cacheKey;
      }

      const qs = new URLSearchParams({
        date: scope.startDate,
        end_date: scope.endDate,
        limit: targetUsername ? '30' : '60'
      });
      if (effUser) qs.set('username', effUser);

      const token = readSavedAdminToken();
      const headers = { Accept: 'application/json' };
      if (token) headers['X-ZFilm-Admin'] = token;

      try {
        const resp = await fetch(`/admin-api/calendar-day-calls?${qs.toString()}`, {
          method: 'GET',
          credentials: 'same-origin',
          headers
        });
        if (resp.ok) {
          const json = await resp.json();
          state.callsCache.set(cacheKey, Array.isArray(json.calls) ? json.calls : []);
        } else if (!hadCached) {
          state.callsCache.set(cacheKey, []);
        }
      } catch (_) {
        if (!hadCached) {
          state.callsCache.set(cacheKey, []);
        }
      } finally {
        if (state.callsLoadingKey === cacheKey) state.callsLoadingKey = '';
        renderDayWorkbenchCard(computeActiveScopeView(state.data, state));
      }
    }

    /* ------------------------------------------------------------------------
       Render Sections
       ------------------------------------------------------------------------ */
    function renderToolbarLeft(scope) {
      const chips = [];
      if (state.usernameFilter) {
        chips.push(`
          <button type="button" class="zfc-chip-btn zfc-chip-btn--user" data-act="clear-user" title="清除创作者轨迹筛选，恢复全站视角">
            <span>📅 @${esc(state.usernameFilter)} 个人月历</span>
            <span aria-hidden="true">✕ 全站</span>
          </button>
        `);
      }
      if (state.selectedModelLabel) {
        chips.push(`
          <button type="button" class="zfc-chip-btn" data-act="clear-model" title="清除模型过滤">
            <span>模型: ${esc(state.selectedModelLabel)}</span>
            <span aria-hidden="true">✕</span>
          </button>
        `);
      }
      if (scope.mode !== 'month') {
        chips.push(`
          <button type="button" class="zfc-chip-btn" data-act="back-month">
            <span aria-hidden="true">↺</span>
            <span>切换整月汇总</span>
          </button>
        `);
      }
      patchHtmlIfChanged(refs.toolbarLeft, `
        <h2 class="zfc-scope-heading">
          <span class="zfc-scope-dot" aria-hidden="true"></span>
          <span>${esc(scope.heading)}</span>
        </h2>
        ${chips.join('')}
      `);
    }

    function renderKpiRow(scope) {
      const activeCardIdx =
        state.lens === 'tasks' ? 2
        : state.lens === 'saved' ? 3
        : state.lens === 'users' ? 2
        : 1;

      const peakHtml = scope.peakFullDate && scope.peakCostUsd > 0
        ? (scope.isAlreadyPeak
            ? `<span class="zfc-kpi-peak-btn" style="cursor:default;">★ 当日即本月峰值 ${esc(fmtUsdHero(scope.peakCostUsd))}</span>`
            : `<button type="button" class="zfc-kpi-peak-btn" data-act="jump-peak" data-date="${esc(scope.peakFullDate)}">峰值 ${esc(scope.peakDateMmDd || formatMmDd(scope.peakFullDate))} ${esc(fmtUsdHero(scope.peakCostUsd))}</button>`)
        : `<span style="font-size:12px;color:#94A3B8;">峰值待产生调用后记录</span>`;

      const card1Foot = scope.mode === 'month'
        ? `<button type="button" class="zfc-kpi-foot-btn" data-act="jump-latest-day"><span>查看最近活跃日明细</span><span aria-hidden="true">›</span></button>`
        : `<button type="button" class="zfc-kpi-foot-btn" data-act="back-month" style="color:#165DFF;"><span>↺ 切换整月汇总 (${esc(fmtUsdHero(scope.monthTotalCostUsd))})</span></button>`;

      const latModels = scope.topLatencyModels && scope.topLatencyModels.length
        ? scope.topLatencyModels
        : [
            { label: 'Astra 6.3 旗舰', avg_elapsed_sec: scope.avgElapsedSec || 0 },
            { label: 'GPT-5.4 日免速审', avg_elapsed_sec: scope.avgElapsedSec > 0 ? scope.avgElapsedSec * 0.52 : 0 }
          ];
      const maxLat = Math.max(1, ...latModels.map((m) => toNum(m.avg_elapsed_sec, 0)));
      const latBarsHtml = latModels.slice(0, 2).map((m) => {
        const sec = toNum(m.avg_elapsed_sec, 0);
        const pct = sec > 0 ? clamp((sec / maxLat) * 86, 14, 100) : 0;
        return `
          <div class="zfc-mini-lat-row">
            <span class="zfc-mini-lat-name" title="${esc(m.label)}">${esc(m.label)}</span>
            <span class="zfc-mini-lat-track"><span class="zfc-mini-lat-fill" style="width:${pct.toFixed(1)}%;"></span></span>
            <span class="zfc-mini-lat-val">${esc(sec > 0 ? fmtElapsed(sec) : '--')}</span>
          </div>
        `;
      }).join('');

      const modelCount = Math.max(0, (scope.models || []).length);

      patchHtmlIfChanged(refs.kpiGrid, `
        <!-- KPI 1: 本期耗资 / 当日耗资 -->
        <article class="zfc-card zfc-kpi-card ${activeCardIdx === 1 ? 'zfc-kpi-card--active' : ''}">
          <div>
            <div class="zfc-kpi-head">
              <span class="zfc-kpi-title">${esc(scope.costTitle)}</span>
              <span class="zfc-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <circle cx="10" cy="10" r="6"/><path d="M14.5 13.5a6 6 0 1 1-5 5"/>
                </svg>
              </span>
            </div>
            <div class="zfc-kpi-hero ${activeCardIdx === 1 ? 'zfc-kpi-hero--cobalt' : ''}">${esc(fmtUsdHero(scope.costUsd))}</div>
            <div class="zfc-kpi-meta">
              <span>${esc(scope.deltaLine)}</span>
              <span>${esc(scope.subStatLine)}</span>
              ${peakHtml}
            </div>
          </div>
          <div class="zfc-kpi-foot">
            ${card1Foot}
          </div>
        </article>

        <!-- KPI 2: 调用任务数 -->
        <article class="zfc-card zfc-kpi-card ${activeCardIdx === 2 ? 'zfc-kpi-card--active' : ''}">
          <div>
            <div class="zfc-kpi-head">
              <span class="zfc-kpi-title">调用任务数</span>
              <span class="zfc-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="5" y="3" width="14" height="18" rx="2"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="12" y2="16"/>
                </svg>
              </span>
            </div>
            <div class="zfc-kpi-hero ${activeCardIdx === 2 ? 'zfc-kpi-hero--cobalt' : ''}">${esc(fmtInt(scope.taskCount))}</div>
            <div class="zfc-kpi-meta">
              <span>${esc(scope.taskCompareLine)}</span>
              <span>对话 ${esc(fmtInt(scope.textTasks))} · 生图 ${esc(fmtInt(scope.imageTasks))}</span>
            </div>
          </div>
          <div class="zfc-kpi-foot">
            <button type="button" class="zfc-kpi-foot-btn" data-act="focus-creators">
              <span>活跃创作者 ${esc(fmtInt(scope.activeUsersCount))} 人</span>
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </article>

        <!-- KPI 3: 任务成功率 -->
        <article class="zfc-card zfc-kpi-card ${activeCardIdx === 3 ? 'zfc-kpi-card--active' : ''}">
          <div>
            <div class="zfc-kpi-head">
              <span class="zfc-kpi-title">任务成功率</span>
              <span class="zfc-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </span>
            </div>
            <div class="zfc-kpi-hero ${activeCardIdx === 3 ? 'zfc-kpi-hero--cobalt' : ''}">${esc(scope.successRatePct.toFixed(2))}%</div>
            <div class="zfc-kpi-meta">
              <span>${esc(scope.slaCompareLine)}</span>
              <span>成功 ${esc(fmtInt(scope.okTasks))} · 异常 ${esc(fmtInt(scope.errTasks))}</span>
            </div>
          </div>
          <div class="zfc-kpi-foot">
            <button type="button" class="zfc-kpi-foot-btn zfc-kpi-foot-btn--emerald" data-act="switch-saved-lens">
              <span>日免+缓存已省 ${esc(fmtUsdHero(scope.savedUsd))}</span>
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </article>

        <!-- KPI 4: 单次均耗 -->
        <article class="zfc-card zfc-kpi-card">
          <div>
            <div class="zfc-kpi-head">
              <span class="zfc-kpi-title">单次均耗</span>
              <span class="zfc-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.3"/>
                </svg>
              </span>
            </div>
            <div class="zfc-kpi-hero">${esc(fmtUsdExact(scope.avgCostPerTask, 4))}</div>
          </div>
          <div class="zfc-kpi-split">
            <div class="zfc-kpi-split-col">
              <div class="zfc-kpi-split-lbl">对话均耗</div>
              <div class="zfc-kpi-split-val">${esc(fmtUsdExact(scope.textAvgCost, 4))}</div>
            </div>
            <div class="zfc-kpi-split-col">
              <div class="zfc-kpi-split-lbl">生图均耗</div>
              <div class="zfc-kpi-split-val">${esc(scope.imageTasks > 0 || scope.imageAvgCost > 0 ? fmtUsdExact(scope.imageAvgCost, 4) : '$0.00')}</div>
            </div>
          </div>
        </article>

        <!-- KPI 5: 平均响应耗时 -->
        <article class="zfc-card zfc-kpi-card">
          <div>
            <div class="zfc-kpi-head">
              <span class="zfc-kpi-title">平均响应耗时</span>
              <button type="button" class="zfc-kpi-head-link" data-act="focus-donut">按模型 (${esc(String(modelCount))})</button>
            </div>
            <div class="zfc-kpi-hero">${esc(fmtElapsed(scope.avgElapsedSec))}</div>
            <div class="zfc-kpi-split" style="padding-top:8px;margin-top:4px;">
              <div class="zfc-kpi-split-col">
                <div class="zfc-kpi-split-lbl">首字 TTFT</div>
                <div class="zfc-kpi-split-val">${esc(scope.avgTtftMs > 0 ? `${Math.round(scope.avgTtftMs)}ms` : '--')}</div>
              </div>
              <div class="zfc-kpi-split-col">
                <div class="zfc-kpi-split-lbl">对话 / 生图</div>
                <div class="zfc-kpi-split-val">${esc(fmtElapsed(scope.textAvgElapsedSec))}</div>
              </div>
            </div>
          </div>
          <div class="zfc-mini-lat-list">
            ${latBarsHtml}
          </div>
        </article>
      `);
    }

    function buildCalendarFootPreviewHtml(activeDaysCount) {
      if (state.hoveredDatePreview) {
        const ds = state.hoveredDatePreview;
        const d = (state.data.days && state.data.days[ds]) || findTrendDayFallback(ds);
        if (d) {
          return `
            <span style="color:#1E293B;">
              <strong>${esc(formatMmDd(ds))}</strong> 耗资 <strong>${esc(fmtUsdHero(toNum(d.cost_usd, 0)))}</strong>
              · 活跃 <strong>${esc(fmtInt(toNum(d.active_user_count, 0)))}</strong> 人
              · <strong>${esc(fmtInt(toNum(d.task_count, 0)))}</strong> 次
              ${toNum(d.saved_usd, 0) > 0 ? ` · <span style="color:#059669;">省 ${esc(fmtUsdHero(toNum(d.saved_usd, 0)))}</span>` : ''}
            </span>
            <span style="color:#2563EB;font-weight:600;">点击联动右侧明细 ›</span>
          `;
        }
      }
      return `
        <span>点击日期联动右侧当日信息与用户明细 · Shift/区间框选多日</span>
        <span>本月活跃 <strong>${esc(String(activeDaysCount))}</strong> 天</span>
      `;
    }

    function renderCalendarCard() {
      const cells = buildCalendarCells42(state.month);
      const daysMap = state.data.days || {};

      let maxMetric = 0;
      let activeDaysCount = 0;
      cells.forEach((c) => {
        if (!c.inMonth) return;
        const rec = daysMap[c.date];
        const m = extractDayMetric(rec, state.lens);
        if (m > maxMetric) maxMetric = m;
        if (rec && (toNum(rec.task_count, 0) > 0 || toNum(rec.cost_usd, 0) > 0)) {
          activeDaysCount += 1;
        }
      });

      const wdHtml = WEEKDAYS_ZH.map((w) => `<div class="zfc-cal-wd">${w}</div>`).join('');

      const cellsHtml = cells.map((c) => {
        const rec = daysMap[c.date] || findTrendDayFallback(c.date);
        const val = extractDayMetric(rec, state.lens);
        const subText = formatDayMicroCell(rec, state.lens);
        const isToday = c.date === state.data.today;
        const isSelected = isDateSelectedEndpoint(c.date);
        const inRange = isDateInActiveRange(c.date) && !isSelected;

        const heatPct = maxMetric > 0 && val > 0 && c.inMonth
          ? clamp((val / maxMetric) * 68, 16, 68)
          : 0;

        const cls = [
          'zfc-day-cell',
          !c.inMonth ? 'zfc-day-cell--muted' : '',
          isToday ? 'zfc-day-cell--today' : '',
          isSelected ? 'zfc-day-cell--selected' : '',
          inRange ? 'zfc-day-cell--in-range' : '',
          subText ? 'zfc-day-cell--has-val' : ''
        ].filter(Boolean).join(' ');

        return `
          <button
            type="button"
            class="${cls}"
            data-cal-date="${esc(c.date)}"
            data-lens="${esc(state.lens)}"
            aria-pressed="${isSelected ? 'true' : 'false'}"
            aria-label="${esc(c.date)} ${esc(subText || '无消耗')}"
          >
            <span class="zfc-day-orb">
              <span class="zfc-day-num">${c.dayNum}</span>
              <span class="zfc-day-sub">${esc(subText || (isToday ? '今日' : ''))}</span>
            </span>
            ${heatPct > 0 ? `<span class="zfc-day-heat" style="width:${heatPct.toFixed(0)}%;"></span>` : ''}
          </button>
        `;
      }).join('');

      const rangeBtnLabel = state.rangeSelectArmed
        ? (state.rangePendingStart ? `选终点 (${formatMmDd(state.rangePendingStart)}→)` : '点选起点…')
        : '区间选日';

      patchHtmlIfChanged(refs.calCard, `
        <div class="zfc-panel-head">
          <div class="zfc-panel-title-wrap">
            <h3 class="zfc-panel-title">${esc(formatMonthZh(state.month))}</h3>
            <button
              type="button"
              class="zfc-step-btn"
              data-act="toggle-range-mode"
              data-active="${state.rangeSelectArmed || state.scopeMode === 'range' ? '1' : '0'}"
              title="点击两次日期可框选任意多日区间（桌面端亦支持 Shift+点击）"
            >${esc(rangeBtnLabel)}</button>
          </div>
          <div class="zfc-cal-nav">
            <button
              type="button"
              class="zfc-step-btn"
              data-act="back-month"
              data-active="${state.scopeMode === 'month' ? '1' : '0'}"
              title="查看整月汇总"
            >整月</button>
            <button type="button" class="zfc-step-btn" data-act="prev-month" aria-label="上个月" title="上个月">◀</button>
            <button type="button" class="zfc-step-btn" data-act="jump-today" title="定位到今日">今</button>
            <button type="button" class="zfc-step-btn" data-act="next-month" aria-label="下个月" title="下个月">▶</button>
          </div>
        </div>
        <div class="zfc-cal-weekdays" aria-hidden="true">${wdHtml}</div>
        <div class="zfc-cal-grid" role="grid">${cellsHtml}</div>
        <div class="zfc-cal-foot" data-ref="calFoot" data-active-days="${activeDaysCount}">
          ${buildCalendarFootPreviewHtml(activeDaysCount)}
        </div>
      `);
    }

    function renderCallRowHtml(c, showUserBadge = true) {
      const timeTxt = c.date && state.scopeMode !== 'day'
        ? `${formatMmDd(c.date)} ${c.time_hms || ''}`.trim()
        : (c.time_hms || c.ts_u8 || '--');
      const uname = String(c.username || '').trim();
      const previewTxt = c.preview || c.route || c.mode || '在线创作请求';
      const isFree = /日免|\$0|free/i.test(String(c.model_tag || '') + ' ' + String(c.model_label || ''));
      const statusDot = c.ok === false
        ? `<span style="color:#DC2626;font-weight:700;">异常 ${esc(String(c.http_status || ''))}</span>`
        : '';
      return `
        <button
          type="button"
          class="zfc-call-row"
          data-open-log-id="${esc(String(c.id))}"
          title="点击打开请求 #${esc(String(c.id))} 完整输入/推演/输出审计抽屉"
        >
          <span class="zfc-call-time">${esc(timeTxt)}</span>
          <span class="zfc-call-mid">
            ${showUserBadge && uname ? `<strong style="color:#1E40AF;white-space:nowrap;">@${esc(uname)}</strong>` : ''}
            <span class="zfc-legend-tag ${isFree ? 'zfc-legend-tag--free' : ''}">${esc(c.model_label || c.model || '模型')}</span>
            ${statusDot}
            <span class="zfc-call-preview">${esc(previewTxt)}</span>
          </span>
          <span class="zfc-call-right">
            ${toNum(c.tokens, 0) > 0 ? `<span>${esc(fmtTokensShort(c.tokens))}</span>` : ''}
            ${toNum(c.elapsed_sec, 0) > 0 ? `<span>${esc(fmtElapsed(c.elapsed_sec))}</span>` : ''}
            <strong>${esc(toNum(c.cost_usd, 0) > 0 ? fmtUsdExact(c.cost_usd, 4) : '$0.00')}</strong>
            <span style="color:#2563EB;">›</span>
          </span>
        </button>
      `;
    }

    function renderDayWorkbenchCard(scope) {
      const pk = state.data.period_kpis || {};
      const rawUsers = Array.isArray(scope.users) ? scope.users : [];

      // Filter users by selected Donut model if active
      const filteredUsers = state.selectedModelLabel
        ? rawUsers.filter((u) => {
            if (String(u.top_model || '') === state.selectedModelLabel) return true;
            return Array.isArray(u.models) && u.models.some((m) => String(m.label || '') === state.selectedModelLabel);
          })
        : rawUsers.slice();

      // Sort users according to userSort ('cost' | 'tasks' | 'tokens')
      filteredUsers.sort((a, b) => {
        if (state.userSort === 'tasks') return (toNum(b.task_count, 0) - toNum(a.task_count, 0)) || (toNum(b.cost_usd, 0) - toNum(a.cost_usd, 0));
        if (state.userSort === 'tokens') return (toNum(b.tokens, 0) - toNum(a.tokens, 0)) || (toNum(b.cost_usd, 0) - toNum(a.cost_usd, 0));
        return (toNum(b.cost_usd, 0) - toNum(a.cost_usd, 0)) || (toNum(b.task_count, 0) - toNum(a.task_count, 0));
      });

      // Header quick navigation buttons
      const navBtns = [];
      if (scope.mode === 'day' && state.selectedDate) {
        navBtns.push(`<button type="button" class="zfc-step-btn" data-act="step-day" data-delta="-1" title="前一天">◀ 前一日</button>`);
        if (state.selectedDate !== state.data.today) {
          navBtns.push(`<button type="button" class="zfc-step-btn" data-act="step-day" data-delta="1" title="后一天">后一日 ▶</button>`);
        }
        if (pk.peak_full_date && pk.peak_full_date !== state.selectedDate && toNum(pk.peak_cost_usd, 0) > 0) {
          navBtns.push(`<button type="button" class="zfc-step-btn" data-act="jump-peak" data-date="${esc(pk.peak_full_date)}" title="跳转到本月峰值日">★ 峰值 ${esc(pk.peak_date || formatMmDd(pk.peak_full_date))}</button>`);
        }
        navBtns.push(`<button type="button" class="zfc-step-btn" data-act="back-month" title="切换到整月全员汇总">整月汇总</button>`);
      } else {
        const latestDay = pickBestDefaultDay(state.data);
        if (latestDay) {
          navBtns.push(`<button type="button" class="zfc-step-btn" data-act="jump-peak" data-date="${esc(latestDay)}">最近活跃 ${esc(formatMmDd(latestDay))}</button>`);
        }
        if (pk.peak_full_date && pk.peak_full_date !== latestDay && toNum(pk.peak_cost_usd, 0) > 0) {
          navBtns.push(`<button type="button" class="zfc-step-btn" data-act="jump-peak" data-date="${esc(pk.peak_full_date)}">★ 峰值 ${esc(pk.peak_date || formatMmDd(pk.peak_full_date))}</button>`);
        }
      }

      // 4-Metric Day/Scope Snapshot Strip
      const stripHtml = `
        <div class="zfc-day-strip">
          <div class="zfc-day-metric">
            <div class="zfc-day-metric-lbl">${esc(scope.mode === 'day' ? '当日耗资构成' : (scope.mode === 'range' ? '区间耗资构成' : '全月耗资构成'))}</div>
            <div class="zfc-day-metric-val" style="color:#165DFF;">${esc(fmtUsdHero(scope.costUsd))}</div>
            <div class="zfc-day-metric-sub">对话 ${esc(fmtUsdHero(scope.textCostUsd))} · 生图 ${esc(fmtUsdHero(scope.imageCostUsd))}</div>
          </div>
          <div class="zfc-day-metric">
            <div class="zfc-day-metric-lbl">任务与成功率</div>
            <div class="zfc-day-metric-val">${esc(fmtInt(scope.taskCount))} <span style="font-size:12px;font-weight:600;color:#475569;">次</span></div>
            <div class="zfc-day-metric-sub">成功 ${esc(fmtInt(scope.okTasks))} · 异常 ${esc(fmtInt(scope.errTasks))} (${esc(scope.successRatePct.toFixed(1))}%)</div>
          </div>
          <div class="zfc-day-metric">
            <div class="zfc-day-metric-lbl">Token 与免费省流</div>
            <div class="zfc-day-metric-val">${esc(fmtTokensShort(scope.totalTokens))}</div>
            <div class="zfc-day-metric-sub" style="color:#059669;font-weight:600;">日免+缓存省 ${esc(fmtUsdHero(scope.savedUsd))}</div>
          </div>
          <div class="zfc-day-metric">
            <div class="zfc-day-metric-lbl">活跃创作者与耗时</div>
            <div class="zfc-day-metric-val">${esc(fmtInt(scope.activeUsersCount))} <span style="font-size:12px;font-weight:600;color:#475569;">人</span></div>
            <div class="zfc-day-metric-sub">均耗 ${esc(fmtElapsed(scope.avgElapsedSec))}${scope.avgTtftMs > 0 ? ` · TTFT ${Math.round(scope.avgTtftMs)}ms` : ''}</div>
          </div>
        </div>
      `;

      // Main Body: either Interactive Expandable User Detail Cards OR Chronological Day Call Stream
      let mainBodyHtml = '';
      if (state.wbTab === 'calls') {
        const effUser = state.usernameFilter || '';
        const cacheKey = `${scope.startDate}..${scope.endDate}::${effUser.toLowerCase()}`;
        const cachedCalls = state.callsCache.get(cacheKey);
        if (!cachedCalls && state.callsLoadingKey === cacheKey) {
          mainBodyHtml = `<div class="zfc-empty-note">正在载入该日期范围的逐笔调用明细…</div>`;
        } else {
          let calls = Array.isArray(cachedCalls) ? cachedCalls : [];
          if (state.selectedModelLabel) {
            calls = calls.filter((c) => String(c.model_label || '') === state.selectedModelLabel);
          }
          mainBodyHtml = calls.length > 0
            ? `<div class="zfc-wb-calls-scroll">${calls.map((c) => renderCallRowHtml(c, true)).join('')}</div>`
            : `<div class="zfc-empty-note">当前选定范围暂无调用流水记录，可在左侧日历点选有金额标注的日期</div>`;
        }
      } else {
        const userMetricVal = (u) => {
          if (state.userSort === 'tasks') return toNum(u.task_count, 0);
          if (state.userSort === 'tokens') return toNum(u.tokens, 0);
          return toNum(u.cost_usd, 0) > 0 ? toNum(u.cost_usd, 0) : toNum(u.task_count, 0) * 0.001;
        };
        const maxUVal = Math.max(1e-6, ...filteredUsers.map(userMetricVal));

        mainBodyHtml = filteredUsers.length > 0
          ? `<div class="zfc-wb-users-scroll" data-ref="creatorsZone">${filteredUsers.map((u) => {
              const uname = String(u.username || '').trim();
              const dname = String(u.display_name || '').trim();
              const role = String(u.role || 'free').toLowerCase();
              const uCost = toNum(u.cost_usd, 0);
              const uSaved = toNum(u.saved_usd, 0);
              const uTasks = toNum(u.task_count, 0);
              const uToks = toNum(u.tokens, 0);
              const sharePct = scope.costUsd > 0
                ? (uCost / scope.costUsd) * 100
                : (scope.taskCount > 0 ? (uTasks / scope.taskCount) * 100 : 0);
              const barPct = clamp((userMetricVal(u) / maxUVal) * 100, 6, 100);
              const monogram = (dname || uname || 'U').slice(0, 1).toUpperCase();
              const isExpanded = state.expandedUsername.toLowerCase() === uname.toLowerCase();
              const isTrajectoryFiltered = state.usernameFilter && state.usernameFilter.toLowerCase() === uname.toLowerCase();
              const lastAct = String(u.last_active || '');
              const timeBadge = scope.mode === 'day'
                ? (lastAct.length >= 16 ? `最后活跃 ${lastAct.slice(11, 19)}` : '')
                : (toNum(u.active_days, 0) > 0 ? `活跃 ${u.active_days} 天 · 最近 ${lastAct.slice(5, 16)}` : lastAct.slice(5, 16));

              const uModels = Array.isArray(u.models) && u.models.length > 0
                ? u.models
                : (u.top_model ? [{ label: u.top_model, count: uTasks, cost_usd: uCost, share_pct: 100 }] : []);

              const modelChipsHtml = uModels.slice(0, 3).map((m) => `
                <span class="zfc-umodel-chip">
                  <span>${esc(m.label)}</span>
                  <strong>${esc(fmtInt(toNum(m.count, 0)))}次 · ${esc(toNum(m.cost_usd, 0) > 0 ? fmtUsdHero(m.cost_usd) : '$0')}</strong>
                </span>
              `).join('') + (uModels.length > 3 ? `<span class="zfc-umodel-chip">+${uModels.length - 3} 模型</span>` : '');

              let drawerHtml = '';
              if (isExpanded) {
                const uCacheKey = `${scope.startDate}..${scope.endDate}::${uname.toLowerCase()}`;
                const uCalls = state.callsCache.get(uCacheKey);
                const isLoadingCalls = state.callsLoadingKey === uCacheKey;
                const modelsTableHtml = uModels.map((m) => `
                  <div class="zfc-umodel-row">
                    <span style="font-weight:600;color:#0F172A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      ${esc(m.label)}
                      ${m.tag ? `<span class="zfc-legend-tag ${/日免|\$0/i.test(m.tag) ? 'zfc-legend-tag--free' : ''}" style="margin-left:4px;">${esc(m.tag)}</span>` : ''}
                    </span>
                    <span style="color:#475569;white-space:nowrap;">${esc(fmtInt(toNum(m.count, 0)))} 次${toNum(m.tokens, 0) > 0 ? ` · ${esc(fmtTokensShort(m.tokens))}` : ''}</span>
                    <span style="color:#059669;white-space:nowrap;">${toNum(m.saved_usd, 0) > 0 ? `省 ${esc(fmtUsdExact(m.saved_usd, 3))}` : ''}</span>
                    <strong style="color:#0F172A;text-align:right;white-space:nowrap;">${esc(fmtUsdExact(toNum(m.cost_usd, 0), 4))} (${Math.round(toNum(m.share_pct, 0))}%)</strong>
                  </div>
                `).join('');

                const callsSectionHtml = isLoadingCalls
                  ? `<div class="zfc-empty-note" style="padding:10px;">正在加载 @${esc(uname)} 的逐笔调用记录…</div>`
                  : (Array.isArray(uCalls) && uCalls.length > 0
                      ? `<div class="zfc-calls-list">${uCalls.map((c) => renderCallRowHtml(c, false)).join('')}</div>`
                      : `<div class="zfc-empty-note" style="padding:8px;">暂无逐笔调用日志明细</div>`);

                drawerHtml = `
                  <div class="zfc-udrawer">
                    <div class="zfc-udrawer-sec-title">
                      <span>模型消耗拆解（对话 ${esc(fmtInt(toNum(u.text_count, 0)))} 次 · 生图 ${esc(fmtInt(toNum(u.image_count, 0)))} 次）</span>
                      <span>Token 总计 ${esc(fmtTokensShort(uToks))}</span>
                    </div>
                    <div class="zfc-umodel-table">${modelsTableHtml}</div>
                    <div class="zfc-udrawer-sec-title" style="margin-top:2px;">
                      <span>最近逐笔调用流水（点击任意记录打开完整输入/输出审计抽屉）</span>
                      <span>${Array.isArray(uCalls) ? `显示最新 ${uCalls.length} 笔` : ''}</span>
                    </div>
                    ${callsSectionHtml}
                  </div>
                `;
              }

              return `
                <div class="zfc-ucard" data-expanded="${isExpanded ? '1' : '0'}" data-filtered="${isTrajectoryFiltered ? '1' : '0'}">
                  <button type="button" class="zfc-ucard-head-btn" data-toggle-user="${esc(uname)}">
                    <span class="zfc-avatar">${esc(monogram)}</span>
                    <span class="zfc-ucard-main">
                      <span class="zfc-ucard-row1">
                        <span class="zfc-ucard-id">
                          <span class="zfc-creator-handle">@${esc(uname)}${dname && dname !== uname ? ` · ${esc(dname)}` : ''}</span>
                          <span class="zfc-creator-role">${esc(role)}</span>
                          ${timeBadge ? `<span class="zfc-ucard-time">${esc(timeBadge)}</span>` : ''}
                        </span>
                        <span class="zfc-ucard-stats">
                          <span class="zfc-ucard-substats">
                            ${esc(fmtInt(uTasks))} 次${uToks > 0 ? ` · ${esc(fmtTokensShort(uToks))}` : ''}${uSaved > 0 ? ` · <span style="color:#059669;">省 ${esc(fmtUsdHero(uSaved))}</span>` : ''}
                          </span>
                          <span class="zfc-ucard-usd">${esc(fmtUsdExact(uCost, 3))}</span>
                          <span class="zfc-ucard-share">${sharePct.toFixed(0)}%</span>
                        </span>
                      </span>
                      <span class="zfc-creator-bar">
                        <span class="zfc-creator-bar-fill" style="width:${barPct.toFixed(1)}%;"></span>
                      </span>
                    </span>
                  </button>
                  <div class="zfc-ucard-foot">
                    <div class="zfc-ucard-models">${modelChipsHtml}</div>
                    <div class="zfc-ucard-actions">
                      <button type="button" class="zfc-mini-act-btn" data-toggle-user="${esc(uname)}" data-active="${isExpanded ? '1' : '0'}">
                        ${isExpanded ? '收起明细 ▴' : '调用明细 ▾'}
                      </button>
                      <button
                        type="button"
                        class="zfc-mini-act-btn"
                        data-creator-filter="${esc(uname)}"
                        data-active="${isTrajectoryFiltered ? '1' : '0'}"
                        title="在左侧月历单独高亮 @${esc(uname)} 的每日消耗轨迹"
                      >${isTrajectoryFiltered ? '✓ 个人月历中' : '📅 TA的月历'}</button>
                      <button
                        type="button"
                        class="zfc-mini-act-btn"
                        data-creator-inspect="${esc(uname)}"
                        title="打开 @${esc(uname)} 的权限、配额与密码抽屉"
                      >权限 ›</button>
                    </div>
                  </div>
                  ${drawerHtml}
                </div>
              `;
            }).join('')}</div>`
          : `<div class="zfc-empty-note" data-ref="creatorsZone">${
              state.selectedModelLabel
                ? `当前日期下没有使用「${esc(state.selectedModelLabel)}」的创作者`
                : '该日暂无用户调用记录，请在左侧日历点击标有金额的活跃日期'
            }</div>`;
      }

      patchHtmlIfChanged(refs.barCard, `
        <div class="zfc-panel-head" style="margin-bottom:11px;">
          <div class="zfc-panel-title-wrap" style="flex-wrap:wrap;">
            <h3 class="zfc-panel-title">${esc(scope.workbenchTitle)}</h3>
            <span class="zfc-wb-badge ${scope.isPeakBadge ? 'zfc-wb-badge--peak' : ''}">${esc(scope.workbenchBadge)}</span>
          </div>
          <div class="zfc-wb-nav">${navBtns.join('')}</div>
        </div>

        ${stripHtml}

        <div class="zfc-wb-subbar">
          <div class="zfc-pill-toggle" role="group" aria-label="用户明细与调用流水切换">
            <button type="button" class="zfc-pill-toggle-btn" data-wb-tab="users" aria-pressed="${state.wbTab === 'users' ? 'true' : 'false'}">
              👥 用户消耗明细 (${esc(String(filteredUsers.length))})
            </button>
            <button type="button" class="zfc-pill-toggle-btn" data-wb-tab="calls" aria-pressed="${state.wbTab === 'calls' ? 'true' : 'false'}">
              🕒 逐笔调用流水 (${esc(fmtInt(scope.taskCount))})
            </button>
          </div>
          <div class="zfc-wb-subbar-right">
            ${state.selectedModelLabel
              ? `<button type="button" class="zfc-chip-btn" data-act="clear-model" style="height:25px;font-size:11px;">模型: ${esc(state.selectedModelLabel)} ✕</button>`
              : ''}
            ${state.wbTab === 'users' ? `
              <div class="zfc-pill-toggle" role="group" aria-label="用户明细排序">
                <button type="button" class="zfc-pill-toggle-btn" data-user-sort="cost" aria-pressed="${state.userSort === 'cost' ? 'true' : 'false'}">按耗资</button>
                <button type="button" class="zfc-pill-toggle-btn" data-user-sort="tasks" aria-pressed="${state.userSort === 'tasks' ? 'true' : 'false'}">按次数</button>
                <button type="button" class="zfc-pill-toggle-btn" data-user-sort="tokens" aria-pressed="${state.userSort === 'tokens' ? 'true' : 'false'}">按Token</button>
              </div>
            ` : ''}
          </div>
        </div>

        ${mainBodyHtml}

        <div class="zfc-bars-foot">
          <span>轻点任意创作者展开分模型账单与逐笔调用 · 点「📅 TA的月历」联动左表个人轨迹</span>
          ${state.usernameFilter
            ? `<button type="button" class="zfc-kpi-head-link" data-act="clear-user">✕ 退出 @${esc(state.usernameFilter)} 个人筛选</button>`
            : `<span>共 <strong>${esc(String(filteredUsers.length))}</strong> 位活跃创作者</span>`}
        </div>
      `, ['.zfc-user-list', '.zfc-calls-list', '.zfc-inline-calls']);
    }

    function renderDonutCard(scope) {
      const rawModels = Array.isArray(scope.models) ? scope.models : [];
      const totalModelCount = rawModels.length;

      let displayModels = [];
      if (rawModels.length <= 5) {
        displayModels = rawModels.map((m, idx) => ({ ...m, color: DONUT_PALETTE[idx % DONUT_PALETTE.length] }));
      } else {
        const top4 = rawModels.slice(0, 4).map((m, idx) => ({ ...m, color: DONUT_PALETTE[idx] }));
        const rest = rawModels.slice(4);
        const restCost = rest.reduce((s, x) => s + toNum(x.cost_usd, 0), 0);
        const restSaved = rest.reduce((s, x) => s + toNum(x.saved_usd, 0), 0);
        const restTasks = rest.reduce((s, x) => s + toNum(x.task_count ?? x.count, 0), 0);
        const restShare = rest.reduce((s, x) => s + toNum(x.share_pct, 0), 0);
        displayModels = [
          ...top4,
          {
            model: '__others__',
            label: `其他 ${rest.length} 个模型`,
            tag: '聚合',
            cost_usd: restCost,
            saved_usd: restSaved,
            task_count: restTasks,
            share_pct: restShare,
            color: DONUT_PALETTE[4]
          }
        ];
      }

      const useSavedMetric = state.lens === 'saved';
      const useTaskFallback = !useSavedMetric && scope.costUsd <= 1e-6 && scope.taskCount > 0;

      const sliceValues = displayModels.map((m) => {
        if (useSavedMetric) return Math.max(0, toNum(m.saved_usd, 0));
        if (useTaskFallback) return Math.max(0, toNum(m.task_count ?? m.count, 0));
        return Math.max(0, toNum(m.cost_usd, 0));
      });
      const totalSliceVal = sliceValues.reduce((a, b) => a + b, 0);

      const R = 66;
      const CIRC = 2 * Math.PI * R;
      const nonZeroCount = sliceValues.filter((v) => v > 0).length;
      const gapPx = nonZeroCount > 1 ? 2.6 : 0;

      let offsetAcc = 0;
      const circlesSvg = [];
      if (totalSliceVal <= 0) {
        circlesSvg.push(`<circle cx="90" cy="90" r="${R}" fill="none" stroke="#E5E9F2" stroke-width="20"/>`);
      } else {
        displayModels.forEach((m, idx) => {
          const v = sliceValues[idx];
          if (v <= 0) return;
          const frac = v / totalSliceVal;
          const segLen = Math.max(1.5, frac * CIRC - gapPx);
          const dashArray = `${segLen.toFixed(2)} ${(CIRC - segLen).toFixed(2)}`;
          const dashOffset = (-offsetAcc).toFixed(2);
          offsetAcc += frac * CIRC;
          const isSelectedModel = state.selectedModelLabel && state.selectedModelLabel === m.label;
          const isHovered = state.hoveredModelIdx === idx || isSelectedModel;
          circlesSvg.push(`
            <circle
              class="zfc-donut-seg"
              cx="90"
              cy="90"
              r="${R}"
              stroke="${m.color}"
              stroke-width="${isHovered ? '24' : '20'}"
              stroke-dasharray="${dashArray}"
              stroke-dashoffset="${dashOffset}"
              data-donut-idx="${idx}"
              data-donut-label="${esc(m.model === '__others__' ? '' : m.label)}"
              data-active="${isHovered ? '1' : '0'}"
            />
          `);
        });
      }

      const selectedIdx = state.selectedModelLabel
        ? displayModels.findIndex((m) => m.label === state.selectedModelLabel)
        : -1;
      const focusIdx = state.hoveredModelIdx >= 0 ? state.hoveredModelIdx : selectedIdx;
      const activeSlice = focusIdx >= 0 && displayModels[focusIdx] ? displayModels[focusIdx] : null;

      const centerKicker = activeSlice
        ? activeSlice.label
        : (useSavedMetric ? '总计省流' : '总消耗');
      const centerVal = activeSlice
        ? fmtUsdHero(useSavedMetric ? activeSlice.saved_usd : activeSlice.cost_usd)
        : fmtUsdHero(useSavedMetric ? scope.savedUsd : scope.costUsd);
      const centerSub = activeSlice
        ? `${fmtInt(toNum(activeSlice.task_count ?? activeSlice.count, 0))} 次调用`
        : `${totalModelCount} 个模型 · USD`;

      const legendHtml = displayModels.length > 0
        ? displayModels.map((m, idx) => {
            const v = sliceValues[idx];
            const pct = totalSliceVal > 0
              ? Math.round((v / totalSliceVal) * 100)
              : Math.round(toNum(m.share_pct, 0));
            const tag = String(m.tag || '');
            const isFree = /日免|\$0|free/i.test(tag + ' ' + m.label);
            const isActiveRow = state.hoveredModelIdx === idx || (state.selectedModelLabel && state.selectedModelLabel === m.label);
            const rightUsd = useSavedMetric
              ? `省 ${fmtUsdExact(toNum(m.saved_usd, 0), 3)}`
              : (toNum(m.cost_usd, 0) > 0
                  ? fmtUsdExact(toNum(m.cost_usd, 0), 4)
                  : `$0.00 (${fmtInt(toNum(m.task_count ?? m.count, 0))}次)`);
            return `
              <button
                type="button"
                class="zfc-legend-row"
                data-donut-idx="${idx}"
                data-donut-label="${esc(m.model === '__others__' ? '' : m.label)}"
                data-active="${isActiveRow ? '1' : '0'}"
                title="点击在右上用户明细中筛选使用该模型的创作者"
              >
                <span class="zfc-legend-left">
                  <span class="zfc-legend-dot" style="background:${m.color};"></span>
                  <span class="zfc-legend-name" title="${esc(m.label)}">${esc(m.label)}</span>
                  ${tag ? `<span class="zfc-legend-tag ${isFree ? 'zfc-legend-tag--free' : ''}">${esc(tag)}</span>` : ''}
                </span>
                <span class="zfc-legend-right">
                  <span class="zfc-legend-pct">${pct}%</span>
                  <span class="zfc-legend-usd">${esc(rightUsd)}</span>
                </span>
              </button>
            `;
          }).join('')
        : `<div class="zfc-empty-note">当前周期暂无模型消耗记录，发起创作后实时点亮环形分布</div>`;

      patchHtmlIfChanged(refs.donutCard, `
        <div class="zfc-panel-head">
          <h3 class="zfc-panel-title">${esc(scope.donutTitle)}</h3>
          ${state.selectedModelLabel
            ? `<button type="button" class="zfc-kpi-head-link" data-act="clear-model">✕ 取消模型过滤</button>`
            : `<span style="font-size:12px;color:#64748B;">点击模型联动筛选创作者</span>`}
        </div>
        <div class="zfc-donut-body">
          <div class="zfc-donut-stage">
            <svg class="zfc-donut-svg" viewBox="0 0 180 180" aria-label="模型消耗环形图">
              ${circlesSvg.join('')}
            </svg>
            <div class="zfc-donut-center">
              <span class="zfc-donut-center-kicker" data-ref="donutKicker">${esc(centerKicker)}</span>
              <span class="zfc-donut-center-val" data-ref="donutVal">${esc(centerVal)}</span>
              <span class="zfc-donut-center-sub" data-ref="donutSub">${esc(centerSub)}</span>
            </div>
          </div>
          <div class="zfc-donut-legend">${legendHtml}</div>
        </div>
      `);
    }

    function renderAccountBalanceCard() {
      const ab = state.data.account_balance || {};
      const totalRem = Math.max(0, toNum(ab.total_remaining_usd, 0));
      const oaiRem = Math.max(0, toNum(ab.openai_remaining_usd, 0));
      const oaiBud = Math.max(oaiRem, toNum(ab.openai_budget_usd, 100));
      const oaiPct = oaiBud > 0 ? clamp((oaiRem / oaiBud) * 100, 0, 100) : 0;

      const anthRem = Math.max(0, toNum(ab.anthropic_remaining_usd, 0));
      const anthBud = Math.max(anthRem, toNum(ab.anthropic_budget_usd, 100));
      const anthPct = anthBud > 0 ? clamp((anthRem / anthBud) * 100, 0, 100) : 0;

      const freeUsed = Math.max(0, toNum(ab.daily_free_used_tokens, 0));
      const freeLimit = Math.max(1, toNum(ab.daily_free_limit_tokens, 11_000_000));
      const freeRemTokens = Math.max(0, freeLimit - freeUsed);
      const freeRemPct = clamp((freeRemTokens / freeLimit) * 100, 0, 100);
      const freeSavedToday = Math.max(0, toNum(ab.daily_free_saved_today_usd, 0));
      const maintOn = Boolean(ab.maintenance_active);

      patchHtmlIfChanged(refs.acctCard, `
        <div class="zfc-panel-head" style="margin-bottom:10px;">
          <h3 class="zfc-panel-title">全平台账户余额与算力池</h3>
          <span class="zfc-acct-status-pill ${maintOn ? 'zfc-acct-status-pill--maint' : ''}">
            ${maintOn ? '● 维护熔断保护中' : '● 算力池健康在线'}
          </span>
        </div>
        <div class="zfc-acct-well" style="margin-bottom:4px;">
          <div class="zfc-acct-hero-row">
            <span class="zfc-acct-balance">${esc(fmtUsdExact(totalRem, 2))}</span>
            <span style="font-size:11.5px;color:#64748B;">可用总额度 · USD</span>
          </div>
          <div class="zfc-acct-pills">
            <span class="zfc-micro-pill">OpenAI <strong>${esc(fmtUsdExact(oaiRem, 2))}</strong></span>
            <span class="zfc-micro-pill">Anthropic <strong>${esc(fmtUsdExact(anthRem, 2))}</strong></span>
            <span class="zfc-micro-pill">日免 ${esc(fmtTokensShort(freeLimit))} 池 <strong style="color:#059669;">余 ${freeRemPct.toFixed(0)}%</strong></span>
            ${ab.openlux_backup_unlimited !== false ? `<span class="zfc-micro-pill">OpenLux <strong>备用无限额</strong></span>` : ''}
          </div>
        </div>

        <div class="zfc-pool-stack">
          <div class="zfc-pool-item">
            <div class="zfc-pool-top">
              <span class="zfc-pool-name">OpenAI 旗舰池 <span class="zfc-legend-tag">${ab.openai_next_renew_at ? `${esc(ab.openai_next_renew_at.slice(5))} 续 $100` : 'Astra 6.3 / Sol 6.2'}</span></span>
              <span class="zfc-pool-val">${esc(fmtUsdExact(oaiRem, 2))} <span>/ ${esc(fmtUsdExact(oaiBud, 2))}</span></span>
            </div>
            <span class="zfc-pool-track"><span class="zfc-pool-fill" style="width:${oaiPct.toFixed(1)}%;"></span></span>
          </div>

          <div class="zfc-pool-item">
            <div class="zfc-pool-top">
              <span class="zfc-pool-name">Anthropic 联席池 <span class="zfc-legend-tag">${ab.anthropic_next_renew_at ? `${esc(ab.anthropic_next_renew_at.slice(5))} 续 $100` : 'Opus 5.5 / Sonnet 5.5'}</span></span>
              <span class="zfc-pool-val">${esc(fmtUsdExact(anthRem, 2))} <span>/ ${esc(fmtUsdExact(anthBud, 2))}</span></span>
            </div>
            <span class="zfc-pool-track"><span class="zfc-pool-fill" style="width:${anthPct.toFixed(1)}%;"></span></span>
          </div>

          <div class="zfc-pool-item">
            <div class="zfc-pool-top">
              <span class="zfc-pool-name">OpenAI 每日免费池 <span class="zfc-legend-tag zfc-legend-tag--free">L1 10M + L2 1M · $0</span></span>
              <span class="zfc-pool-val" style="color:#059669;">余 ${esc(fmtTokensShort(freeRemTokens))} <span>(${freeRemPct.toFixed(0)}%${freeSavedToday > 0 ? ` · 今日已省 ${fmtUsdHero(freeSavedToday)}` : ''})</span></span>
            </div>
            <span class="zfc-pool-track"><span class="zfc-pool-fill zfc-pool-fill--emerald" style="width:${freeRemPct.toFixed(1)}%;"></span></span>
          </div>
        </div>

        <button type="button" class="zfc-dark-cta" id="zfCalOpenQuotaModalBtn" data-act="open-quota-modal">
          <span>查看与校准账户额度</span>
          <span aria-hidden="true">↗</span>
        </button>
      `);
    }

    function renderAll() {
      const scope = computeActiveScopeView(state.data, state);
      refs.syncLabel.textContent = `数据截至 ${state.syncTime}`;
      renderToolbarLeft(scope);
      renderKpiRow(scope);
      renderCalendarCard();
      renderDayWorkbenchCard(scope);
      renderDonutCard(scope);
      renderAccountBalanceCard();
    }

    /* ------------------------------------------------------------------------
       Delegated Event Handling (Zero Inline onclick Attributes!)
       ------------------------------------------------------------------------ */
    function onRootClick(e) {
      const target = e.target.closest('button');
      if (!target || !root.contains(target)) return;

      // Calendar Day Cell
      if (target.dataset.calDate) {
        handleDateSelection(target.dataset.calDate, e.shiftKey);
        return;
      }

      // Expand / Collapse Per-User Inline Model & Call Breakdown
      if (target.dataset.toggleUser) {
        const uname = target.dataset.toggleUser;
        const willOpen = state.expandedUsername.toLowerCase() !== uname.toLowerCase();
        state.expandedUsername = willOpen ? uname : '';
        const scope = computeActiveScopeView(state.data, state);
        if (willOpen) {
          ensureCallsLoaded(scope, uname);
        }
        renderDayWorkbenchCard(scope);
        return;
      }

      // Open Individual Request Audit Drawer (#logDrawer)
      if (target.dataset.openLogId) {
        const logId = Number(target.dataset.openLogId);
        if (Number.isFinite(logId) && logId > 0 && typeof window.zfOpenAuditLogDetail === 'function') {
          window.zfOpenAuditLogDetail(logId);
        }
        return;
      }

      // Workbench View Toggle (👥 用户消耗明细 | 🕒 逐笔调用流水)
      if (target.dataset.wbTab) {
        state.wbTab = target.dataset.wbTab;
        const scope = computeActiveScopeView(state.data, state);
        if (state.wbTab === 'calls') {
          ensureCallsLoaded(scope, '');
        }
        renderDayWorkbenchCard(scope);
        return;
      }

      // User Sort Toggle (按耗资 | 按次数 | 按Token)
      if (target.dataset.userSort) {
        state.userSort = target.dataset.userSort;
        renderDayWorkbenchCard(computeActiveScopeView(state.data, state));
        return;
      }

      // Donut Slice / Legend Row click -> filter users & calls by model
      if (target.dataset.donutIdx !== undefined) {
        const lbl = String(target.dataset.donutLabel || '').trim();
        if (lbl) {
          state.selectedModelLabel = state.selectedModelLabel === lbl ? '' : lbl;
          renderAll();
        } else {
          const idx = Number(target.dataset.donutIdx);
          state.hoveredModelIdx = state.hoveredModelIdx === idx ? -1 : idx;
          renderDonutCard(computeActiveScopeView(state.data, state));
        }
        return;
      }

      // Creator Trajectory Filter
      if (target.dataset.creatorFilter) {
        const uname = target.dataset.creatorFilter;
        if (e.shiftKey) {
          triggerUserInspector(uname);
          return;
        }
        const nextUser = state.usernameFilter.toLowerCase() === uname.toLowerCase() ? '' : uname;
        setUserFilter(nextUser);
        return;
      }

      // Creator Space Inspector
      if (target.dataset.creatorInspect) {
        triggerUserInspector(target.dataset.creatorInspect);
        return;
      }

      // Named Actions
      const act = target.dataset.act;
      if (!act) return;

      if (act === 'back-month') {
        resetToFullMonth();
      } else if (act === 'clear-user') {
        setUserFilter('');
      } else if (act === 'clear-model') {
        state.selectedModelLabel = '';
        renderAll();
      } else if (act === 'step-day') {
        const delta = Number(target.dataset.delta || 0);
        if (state.selectedDate && delta) {
          handleDateSelection(shiftDateIso(state.selectedDate, delta), false);
        }
      } else if (act === 'jump-latest-day') {
        const bestDay = pickBestDefaultDay(state.data) || state.data.today;
        if (bestDay) handleDateSelection(bestDay, false);
      } else if (act === 'prev-month') {
        state.month = shiftMonth(state.month, -1);
        state.hasUserPickedScope = false;
        state.scopeMode = 'month';
        state.selectedDate = '';
        state.rangeStart = '';
        state.rangeEnd = '';
        state.callsCache.clear();
        fetchTelemetry();
      } else if (act === 'next-month') {
        state.month = shiftMonth(state.month, 1);
        state.hasUserPickedScope = false;
        state.scopeMode = 'month';
        state.selectedDate = '';
        state.rangeStart = '';
        state.rangeEnd = '';
        state.callsCache.clear();
        fetchTelemetry();
      } else if (act === 'jump-today') {
        const cur = getUtc8NowParts();
        const monthChanged = state.month !== cur.month;
        state.hasUserPickedScope = true;
        state.month = cur.month;
        state.scopeMode = 'day';
        state.selectedDate = cur.today;
        state.rangeStart = '';
        state.rangeEnd = '';
        state.rangeSelectArmed = false;
        state.rangePendingStart = '';
        if (monthChanged) fetchTelemetry();
        else renderAll();
      } else if (act === 'toggle-range-mode') {
        if (state.rangeSelectArmed) {
          state.rangeSelectArmed = false;
          state.rangePendingStart = '';
        } else {
          state.rangeSelectArmed = true;
          state.rangePendingStart = state.scopeMode === 'day' ? state.selectedDate : '';
        }
        renderCalendarCard();
      } else if (act === 'jump-peak' && target.dataset.date) {
        handleDateSelection(target.dataset.date, false);
      } else if (act === 'focus-creators') {
        const cz = refs.barCard.querySelector('[data-ref="creatorsZone"]') || refs.barCard;
        cz.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
      } else if (act === 'focus-donut') {
        refs.donutCard.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
      } else if (act === 'switch-saved-lens') {
        state.lens = 'saved';
        rubberSeg.setValue('saved', { animate: true, notify: false });
        renderAll();
      } else if (act === 'open-quota-modal') {
        triggerQuotaCalibrationModal();
      }
    }

    function updateCalFootHover(dateStr) {
      if (state.hoveredDatePreview === dateStr) return;
      state.hoveredDatePreview = dateStr;
      const foot = refs.calCard.querySelector('[data-ref="calFoot"]');
      if (foot) {
        const activeDays = Number(foot.dataset.activeDays || 0);
        patchHtmlIfChanged(foot, buildCalendarFootPreviewHtml(activeDays));
      }
    }

    function onRootPointerOver(e) {
      const dayEl = e.target.closest('[data-cal-date]');
      if (dayEl && root.contains(dayEl)) {
        updateCalFootHover(dayEl.dataset.calDate || '');
        return;
      }
      const donutEl = e.target.closest('[data-donut-idx]');
      if (donutEl && root.contains(donutEl)) {
        const idx = Number(donutEl.dataset.donutIdx);
        if (Number.isFinite(idx) && state.hoveredModelIdx !== idx) {
          state.hoveredModelIdx = idx;
          renderDonutCard(computeActiveScopeView(state.data, state));
        }
      }
    }

    function onRootPointerOut(e) {
      const dayEl = e.target.closest('[data-cal-date]');
      if (dayEl) {
        const rel = e.relatedTarget;
        if (!rel || !dayEl.contains(rel)) updateCalFootHover('');
      }
    }

    function onDonutLeave() {
      if (state.hoveredModelIdx !== -1) {
        state.hoveredModelIdx = -1;
        renderDonutCard(computeActiveScopeView(state.data, state));
      }
    }

    refs.refreshBtn.addEventListener('click', () => {
      state.callsCache.clear();
      fetchTelemetry({ silent: false });
    });
    root.addEventListener('click', onRootClick);
    root.addEventListener('pointerover', onRootPointerOver);
    root.addEventListener('pointerout', onRootPointerOut);
    refs.donutCard.addEventListener('pointerleave', onDonutLeave);

    /* ------------------------------------------------------------------------
       Network Fetch + Auth-Gate Coordination (Zero Unauthenticated 401 Noise!)
       ------------------------------------------------------------------------ */
    let fetchGen = 0;
    let lastFetchStartedAt = 0;

    async function fetchTelemetry(fetchOpts = {}) {
      const silent = Boolean(fetchOpts && fetchOpts.silent);
      if (isAdminGateLocked()) {
        state.data = synthesizeFallbackTelemetry(state.month, state.usernameFilter);
        renderAll();
        return state.data;
      }

      const myGen = ++fetchGen;
      lastFetchStartedAt = Date.now();
      state.loading = true;
      if (!silent) {
        refs.refreshBtn.dataset.loading = '1';
      }

      const qs = new URLSearchParams({ month: state.month });
      if (state.usernameFilter) qs.set('username', state.usernameFilter);

      const token = readSavedAdminToken();
      const headers = { Accept: 'application/json' };
      if (token) headers['X-ZFilm-Admin'] = token;

      try {
        const resp = await fetch(`/admin-api/calendar-telemetry?${qs.toString()}`, {
          method: 'GET',
          credentials: 'same-origin',
          headers
        });

        if (myGen !== fetchGen) return state.data;

        if (resp.ok) {
          const json = await resp.json();
          state.data = normalizeTelemetryPayload(json, state.month, state.usernameFilter);
          state.syncTime = fmtLocalSyncClock();
          if (!state.hasUserPickedScope && !state.usernameFilter) {
            const autoDay = pickBestDefaultDay(state.data);
            if (autoDay) {
              state.scopeMode = 'day';
              state.selectedDate = autoDay;
            }
          }
        } else if (!silent) {
          state.data = synthesizeFallbackTelemetry(state.month, state.usernameFilter);
          state.syncTime = fmtLocalSyncClock();
        }
      } catch (_) {
        if (myGen !== fetchGen) return state.data;
        if (!silent) {
          state.data = synthesizeFallbackTelemetry(state.month, state.usernameFilter);
          state.syncTime = fmtLocalSyncClock();
        }
      } finally {
        if (myGen === fetchGen) {
          state.loading = false;
          delete refs.refreshBtn.dataset.loading;
          const curScope = computeActiveScopeView(state.data, state);
          if (state.wbTab === 'calls') ensureCallsLoaded(curScope, '', { silent, forceReload: silent });
          else if (state.expandedUsername) ensureCallsLoaded(curScope, state.expandedUsername, { silent, forceReload: silent });
          renderAll();
          if (!silent) {
            requestAnimationFrame(() => rubberSeg.measure());
          }
        }
      }
      return state.data;
    }

    function setUserFilter(username) {
      const clean = String(username || '').replace(/^@/, '').trim();
      state.usernameFilter = clean;
      state.hasUserPickedScope = true;
      state.scopeMode = 'month';
      state.selectedDate = '';
      state.rangeStart = '';
      state.rangeEnd = '';
      state.rangeSelectArmed = false;
      state.rangePendingStart = '';
      state.callsCache.clear();

      const hostSec = root.closest('.sec-block');
      if (hostSec && hostSec.classList.contains('hidden-sec')) {
        const calTab =
          document.querySelector('#secTabsBar .sec-tab[data-sec="calendar"]') ||
          document.querySelector('#secTabsBar .sec-tab[data-sec="billing"]') ||
          document.querySelector('#secTabsBar .sec-tab[data-sec="all"]');
        if (calTab) calTab.click();
      }

      fetchTelemetry();
    }

    let wasLocked = isAdminGateLocked();
    const authObserver = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          const lockedNow = isAdminGateLocked();
          if (wasLocked && !lockedNow) {
            wasLocked = false;
            fetchTelemetry();
          } else {
            wasLocked = lockedNow;
          }
        })
      : null;

    if (authObserver && document.body) {
      authObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      const loginMask = document.getElementById('loginMask');
      if (loginMask) authObserver.observe(loginMask, { attributes: true, attributeFilter: ['class'] });
    }

    const syncEl = document.getElementById('lastSyncTimeLabel');
    let lastObservedSyncText = syncEl ? syncEl.textContent : '';
    const syncObserver = typeof MutationObserver !== 'undefined' && syncEl
      ? new MutationObserver(() => {
          const txt = syncEl.textContent || '';
          if (txt && txt !== lastObservedSyncText && !isAdminGateLocked() && !state.loading) {
            lastObservedSyncText = txt;
            if (Date.now() - lastFetchStartedAt >= 2500) {
              fetchTelemetry({ silent: true });
            }
          }
        })
      : null;
    if (syncObserver && syncEl) {
      syncObserver.observe(syncEl, { childList: true, characterData: true, subtree: true });
    }

    renderAll();
    if (!wasLocked) {
      fetchTelemetry({ silent: false });
    }

    const controller = {
      root,
      refresh: (refreshOpts = {}) => {
        const silent = Boolean(refreshOpts && refreshOpts.silent);
        if (!silent) {
          state.callsCache.clear();
        }
        return fetchTelemetry({ silent });
      },
      filterUser: (uname) => {
        setUserFilter(uname);
        root.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      },
      getState: () => ({ ...state }),
      destroy() {
        rubberSeg.destroy();
        if (authObserver) authObserver.disconnect();
        if (syncObserver) syncObserver.disconnect();
        root.removeEventListener('click', onRootClick);
        root.removeEventListener('pointerover', onRootPointerOver);
        root.removeEventListener('pointerout', onRootPointerOut);
        refs.donutCard.removeEventListener('pointerleave', onDonutLeave);
        mountedBoards.delete(root);
        if (primaryBoardController === controller) {
          primaryBoardController = null;
        }
      }
    };

    mountedBoards.set(root, controller);
    primaryBoardController = controller;
    return controller;
  }

  /* ==========================================================================
     7. Global Exports & Auto-Mount Hook
     ========================================================================== */
  function ensurePrimaryController() {
    if (primaryBoardController && document.body.contains(primaryBoardController.root)) {
      return primaryBoardController;
    }
    return mountZFilmAdminCalendarBoard(DEFAULT_ROOT_SELECTOR);
  }

  window.mountZFilmAdminCalendarBoard = mountZFilmAdminCalendarBoard;

  window.zfAdminCalendarFilterUser = function zfAdminCalendarFilterUser(username) {
    const ctrl = ensurePrimaryController();
    if (ctrl) ctrl.filterUser(username);
  };

  window.zfAdminCalendarRefresh = function zfAdminCalendarRefresh(opts = {}) {
    const ctrl = ensurePrimaryController();
    if (ctrl) return ctrl.refresh(opts);
    return Promise.resolve(null);
  };

  function tryAutoMount() {
    if (typeof document !== 'undefined' && document.querySelector(DEFAULT_ROOT_SELECTOR)) {
      mountZFilmAdminCalendarBoard(DEFAULT_ROOT_SELECTOR);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tryAutoMount, { once: true });
    } else {
      tryAutoMount();
    }
  }
})();
