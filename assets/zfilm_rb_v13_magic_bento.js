/**
 * ZFilm v13.0 — Section 01 Asymmetric Capabilities MagicBento (`theme="light"`)
 * Pure zero-dependency Vanilla ES6 port of ReactBits MagicBento (Daylight Porcelain Edition).
 *
 * Exposes: window.mountZFilmMagicBento(rootSelector = '#zfMagicBentoRoot')
 * Auto-mounts on DOMContentLoaded.
 *
 * Hard Performance & Safety Invariants:
 * - Zero `backdrop-filter` and zero `filter: blur(...)` (`getComputedStyle(el).filter === 'none'` everywhere).
 * - Demand-driven 240Hz sub-stepped spring loop that halts completely (`raf = 0`) when pointer rests or off-screen.
 * - Strict responsive layout: 4-col (`>= 1040px`, gap 13px), 2-col (`641..1039px`), 1-col (`<= 640px`, `docW === vw`).
 * - Full `prefers-reduced-motion: reduce` compliance.
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-magic-bento-css';
  const GLOW_RGB = '37, 99, 235';
  const STAGGER_MS = 55;
  const FLOW_COOLDOWN_MS = 3200;

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

  /* ==========================================================================
     1. Monotone Cubic Hermite Spline (1:1 from ReactBits MagicBento `curve` & `sampleAt`)
     ========================================================================== */
  const LORA_WIN_RATES = [54.2, 58.6, 61.4, 67.8, 72.5, 78.1, 83.4, 87.9, 91.8];

  function buildSplineCurve(values, width, height) {
    const top = 8;
    const bottom = 4;
    const low = Math.min(...values) * 0.92;
    const high = Math.max(...values) * 1.015;
    const span = Math.max(1e-6, high - low);
    const usableH = Math.max(8, height - top - bottom);

    const points = values.map((value, index) => [
      (index / (values.length - 1)) * width,
      top + (1 - (value - low) / span) * usableH
    ]);

    const count = points.length;
    const slopes = [];
    for (let i = 0; i < count - 1; i++) {
      const dx = points[i + 1][0] - points[i][0];
      slopes.push(dx === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx);
    }

    const tangents = points.map((_, i) => {
      if (i === 0) return slopes[0];
      if (i === count - 1) return slopes[count - 2];
      return slopes[i - 1] * slopes[i] > 0 ? (slopes[i - 1] + slopes[i]) / 2 : 0;
    });

    for (let i = 0; i < count - 1; i++) {
      if (slopes[i] === 0) {
        tangents[i] = 0;
        tangents[i + 1] = 0;
        continue;
      }
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const lenSq = a * a + b * b;
      if (lenSq > 9) {
        const scale = 3 / Math.sqrt(lenSq);
        tangents[i] = scale * a * slopes[i];
        tangents[i + 1] = scale * b * slopes[i];
      }
    }

    let line = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`;
    const samples = [];
    for (let i = 0; i < count - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const third = (x1 - x0) / 3;
      const c1 = [x0 + third, y0 + tangents[i] * third];
      const c2 = [x1 - third, y1 - tangents[i + 1] * third];
      line += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
      for (let step = 0; step < 12; step++) {
        const t = step / 12;
        const u = 1 - t;
        samples.push([
          u * u * u * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * x1,
          u * u * u * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * y1
        ]);
      }
    }
    const endPt = points[count - 1];
    samples.push(endPt);
    const area = `${line} L${width.toFixed(2)},${height.toFixed(2)} L0,${height.toFixed(2)} Z`;
    return { line, area, samples, endPt };
  }

  function sampleSplineAt(samples, x) {
    let index = 1;
    while (index < samples.length - 1 && samples[index][0] < x) index++;
    const [x0, y0] = samples[index - 1];
    const [x1, y1] = samples[index];
    const t = x1 === x0 ? 0 : clamp((x - x0) / (x1 - x0), 0, 1);
    return y0 + (y1 - y0) * t;
  }

  /* ==========================================================================
     2. Film-Engineering Datasets for the 6 Asymmetric Bento Tiles
     ========================================================================== */
  const STORYBOARD_SHOTS = [
    {
      id: 'cut01',
      code: 'CUT 01',
      shortLabel: 'CUT 01 · 35mm 雨夜特写',
      lens: '35mm T1.5 · 雨夜特写',
      lead: '帽檐雨滴滑落，',
      highlight: '指尖抵住黄铜钥匙停顿 2s',
      camera: '侧逆冷蓝 · 呼吸微推',
      status: 'v2 已锁定',
      note: 'Astra 6.3 锁定 35mm 浅景深呼吸感 · Opus 5.5 将直白挽留窄修为指尖停顿潜台词',
      cursorA: { x: '54%', y: '34%' },
      cursorB: { x: '22%', y: '64%' }
    },
    {
      id: 'cut02',
      code: 'CUT 02',
      shortLabel: 'CUT 02 · 跟拍越肩反打',
      lens: '40mm 宽银幕 · 越肩反打',
      lead: '严守 180° 轴线，',
      highlight: '前景虚化肩廓下微侧颌回望',
      camera: '跟拍反打 · 暖钠灯轮廓',
      status: '轴线 ✓',
      note: 'Astra 6.3 校验 180° 视线轴线连贯 · Opus 5.5 锁定前景肩廓物理透视遮挡关系',
      cursorA: { x: '48%', y: '52%' },
      cursorB: { x: '18%', y: '34%' }
    },
    {
      id: 'cut03',
      code: 'CUT 03',
      shortLabel: 'CUT 03 · 逆光微表情收束',
      lens: '85mm T1.8 · 逆光近景',
      lead: '风衣肩线雨珠高光，',
      highlight: '喉结轻滚半秒却终未开口',
      camera: '逆光轮廓 · 定格收束',
      status: '骨相 ✓',
      note: '六层 CV 锚定侧颜骨相零漂移 · Slate MAPLE 留白 1.5s 仅保留远处湿街雨声',
      cursorA: { x: '52%', y: '70%' },
      cursorB: { x: '26%', y: '46%' }
    }
  ];

  const COMPILER_STEPS = [
    {
      label: '01 剧本潜台词与反转校验',
      time: '8ms',
      pass: false,
      diag: 'FTR 潜台词校验：人物动机链与反转钩子自洽，0 处空洞直白台词 · 8ms'
    },
    {
      label: '02 面部/姿态/空间参考隔离',
      time: '11ms',
      pass: false,
      diag: '参考职责解耦：[@面部母图] [@全身姿态] [@十机位空间锚] 独立槽位隔离 · 11ms'
    },
    {
      label: '03 六层CV三格正面小头遮挡',
      time: '18ms',
      pass: false,
      diag: '六层 CV 防串染：已自动检出并遮挡三格角色板正面小头，特写侧颜零漂移 · 18ms'
    },
    {
      label: '04 Seedance五栏分镜编译',
      time: '通过',
      pass: true,
      diag: '五栏分镜编译完成：焦段透视、180° 轴线与局部窄修锁全部通过 Lint（总耗时 37ms）'
    }
  ];

  const FOCAL_LENSES = [
    { tag: '24mm', barLabel: '24mm', full: '24mm', h: 0.44, readout: '24mm · T2.0 空间广角', axis: '180° 轴线锁定' },
    { tag: '28mm', barLabel: '28mm', full: '28mm', h: 0.56, readout: '28mm · T1.8 环境纪实', axis: '180° 轴线锁定' },
    { tag: '35mm', barLabel: '35mm', full: '35mm', h: 0.78, readout: '35mm · T1.5 叙事人文', axis: '180° 轴线锁定' },
    {
      tag: '40mm★',
      barLabel: '40mm★',
      full: '40mm Anamorphic ★',
      h: 0.96,
      peak: true,
      readout: '40mm · T1.8 宽银幕',
      axis: '180° 轴线锁定'
    },
    { tag: '50mm', barLabel: '50mm', full: '50mm', h: 0.68, readout: '50mm · T1.4 标准视场', axis: '180° 轴线锁定' },
    { tag: '85mm', barLabel: '85mm', full: '85mm', h: 0.84, readout: '85mm · T1.8 越肩微表情', axis: '180° 轴线锁定' },
    { tag: '135mm', barLabel: '135mm', full: '135mm', h: 0.60, readout: '135mm · T2.2 远摄压缩', axis: '180° 轴线锁定' }
  ];

  const HUB_SATELLITES = [
    { id: 'webgl2', label: 'WebGL2', x: 18, y: 23, dx: '32%', dy: '27%', note: 'GLSL 双通道视差着色 · Frame #0144' },
    { id: 'three', label: 'Three.js', x: 82, y: 23, dx: '-32%', dy: '27%', note: '三维摄影机视锥与空间深度同步' },
    { id: 'cube', label: '.cube', x: 18, y: 77, dx: '32%', dy: '-27%', note: '33³ 3D LUT 影调空间确定性映射' },
    { id: 'dsp', label: 'DSP', x: 82, y: 77, dx: '-32%', dy: '-27%', note: 'Python 锁帧拟音与原声采样对齐' }
  ];

  const GATEWAY_SWITCHES = [
    { id: 'localfs', label: 'Local FS 双向直连', badge: 'WebView2', defaultOn: true },
    { id: 'quota', label: 'Quota 算力熔断护航', badge: '5m Cache', defaultOn: true }
  ];

  /* ==========================================================================
     3. Crisp Inline Vector Icons (Zero external requests, zero filter)
     ========================================================================== */
  const ICONS = {
    collab:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="1.6" y="2.2" width="8.8" height="6.8" rx="1.6" stroke="currentColor" stroke-width="1.4"/><path d="M5.6 11.2v1a1.6 1.6 0 0 0 1.6 1.6h5.6a1.6 1.6 0 0 0 1.6-1.6V6.8a1.6 1.6 0 0 0-1.6-1.6h-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    compiler:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="4.2" cy="3.8" r="1.7" stroke="currentColor" stroke-width="1.4"/><circle cx="4.2" cy="12.2" r="1.7" stroke="currentColor" stroke-width="1.4"/><circle cx="11.8" cy="8" r="1.7" stroke="currentColor" stroke-width="1.4"/><path d="M4.2 5.6v4.8M5.8 4.3c2.4 0 2.4 3.7 4.3 3.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    flywheel:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 11.8 5.6 8l2.6 2.1 5.6-5.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.6 4.2h3.2v3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    optics:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="2.3" stroke="currentColor" stroke-width="1.3"/><path d="M8 2v2.2M8 11.8V14M2 8h2.2M11.8 8H14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
    render:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 13.6 5v6L8 14.2 2.4 11V5L8 1.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 8v6.2M8 8l5.5-3M8 8 2.5 5" stroke="currentColor" stroke-width="1.2"/></svg>',
    gateway:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8 13.2 4v4.1c0 3.1-2.2 5.4-5.2 6.3-3-0.9-5.2-3.2-5.2-6.3V4L8 1.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="m5.8 8.1 1.5 1.5 3-3.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    branch:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="4.5" cy="3.8" r="1.6" stroke="currentColor" stroke-width="1.4"/><circle cx="4.5" cy="12.2" r="1.6" stroke="currentColor" stroke-width="1.4"/><circle cx="11.5" cy="5.5" r="1.6" stroke="currentColor" stroke-width="1.4"/><path d="M4.5 5.5v5.1M11.5 7.2c0 2.4-2.2 3-7 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    check:
      '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.3 6.3 4.8 8.8 9.8 3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cursorArrow:
      '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path class="mb-cursor-shadow" d="M2.2 2.5 13.4 10.8c.5.4.3 1.2-.4 1.3l-4.6.6-2.2 4.2c-.3.6-1.2.5-1.4-.1L1.2 3.3c-.2-.6.5-1.1 1-.8Z"/><path class="mb-cursor-body" d="M2.2 1.6 13.4 9.9c.5.4.3 1.2-.4 1.3l-4.6.6-2.2 4.2c-.3.6-1.2.5-1.4-.1L1.2 2.4c-.2-.6.5-1.1 1-.8Z" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    folderLink:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.2 4.6a1.4 1.4 0 0 1 1.4-1.4h2.7l1.3 1.5h4.8a1.4 1.4 0 0 1 1.4 1.4v5.5a1.4 1.4 0 0 1-1.4 1.4H3.6a1.4 1.4 0 0 1-1.4-1.4V4.6Z" stroke="currentColor" stroke-width="1.35"/></svg>',
    boltShield:
      '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8.8 2.2 4.3 8.5h3.4l-.6 5.3 4.6-6.3H8.3l.5-5.3Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>',
    frameLock:
      '<svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="2.4" y="6.1" width="9.2" height="6.1" rx="1.5" stroke="currentColor" stroke-width="1.35"/><path d="M4.5 6.1V4.4a2.5 2.5 0 0 1 5 0v1.7" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>'
  };

  /* ==========================================================================
     4. Single Scoped Stylesheet Injection (`<style id="zf-rb-v13-magic-bento-css">`)
        Strictly ZERO `backdrop-filter` and ZERO `filter: blur(...)`!
     ========================================================================== */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .magic-bento {
        --mb-surface: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        --mb-edge: rgba(15, 23, 42, 0.078);
        --mb-highlight: #FFFFFF;
        --mb-shadow: 0 20px 44px -24px rgba(15, 23, 42, 0.16), 0 6px 16px -10px rgba(15, 23, 42, 0.07);
        --mb-tile: linear-gradient(180deg, #FFFFFF 0%, #F6F8FD 100%);
        --mb-tile-edge: rgba(15, 23, 42, 0.08);
        --mb-tile-highlight: #FFFFFF;
        --mb-tile-shadow: 0 4px 10px -5px rgba(15, 23, 42, 0.16);
        --mb-well: rgba(15, 23, 42, 0.032);
        --mb-well-edge: rgba(15, 23, 42, 0.064);
        --mb-ink: #141821;
        --mb-muted: #475569;
        --mb-faint: #717A8C;
        --mb-line: rgba(15, 23, 42, 0.085);
        --mb-secondary: #1E293B;
        --mb-secondary-ink: #FFFFFF;
        --mb-cursor-stroke: #FFFFFF;
        --mb-ring: #FFFFFF;
        --mb-focus: rgba(37, 99, 235, 0.42);
        --mb-glow-rgb: ${GLOW_RGB};
        --mb-accent-rgb: ${GLOW_RGB};
        --mb-accent-ink: #FFFFFF;
        --mb-glow-alpha: 0.60;
        --mb-spot-alpha: 0.045;
        --mb-radius: 20px;
        --mb-inner-radius: 11px;
        --mb-pad: 18px;
        --mb-spot-size: 320px;
        --mb-border-size: 240px;
        --mb-spring: cubic-bezier(0.34, 1.4, 0.64, 1);

        position: relative;
        box-sizing: border-box;
        display: grid;
        grid-auto-flow: row dense;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        grid-auto-rows: 242px;
        gap: 13px;
        width: 100%;
        max-width: 100%;
        color: var(--mb-ink);
        font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif);
        -webkit-tap-highlight-color: transparent;
      }

      @supports (transition-timing-function: linear(0, 1)) {
        .magic-bento {
          --mb-spring: linear(
            0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574,
            1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313,
            1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941,
            0.9953, 0.9966, 0.9978, 0.9988, 1
          );
        }
      }

      /* Desktop (>= 1040px): Interlocking 4x3 Asymmetric ReactBits Mosaic */
      @media (min-width: 1040px) {
        .magic-bento__cell[data-tile="1"] { grid-column: 1 / span 2; grid-row: 1 / span 2; }
        .magic-bento__cell[data-tile="3"] { grid-column: 3 / span 1; grid-row: 1 / span 1; }
        .magic-bento__cell[data-tile="4"] { grid-column: 4 / span 1; grid-row: 1 / span 1; }
        .magic-bento__cell[data-tile="2"] { grid-column: 3 / span 2; grid-row: 2 / span 2; }
        .magic-bento__cell[data-tile="5"] { grid-column: 1 / span 1; grid-row: 3 / span 1; }
        .magic-bento__cell[data-tile="6"] { grid-column: 2 / span 1; grid-row: 3 / span 1; }
      }

      /* Tablet (641px .. 1039px): 2-Column Dense Asymmetric Layout */
      @media (min-width: 641px) and (max-width: 1039px) {
        .magic-bento {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          grid-auto-rows: auto;
          gap: 13px;
        }
        .magic-bento__cell[data-span="2x2"] {
          grid-column: span 2;
          min-height: 372px;
        }
        .magic-bento__cell[data-span="1x1"] {
          grid-column: span 1;
          min-height: 240px;
        }
      }

      /* Mobile (<= 640px): 1-Column Zero-Overflow Layout (docW === vw) */
      @media (max-width: 640px) {
        .magic-bento {
          --mb-pad: 15px;
          --mb-radius: 18px;
          grid-template-columns: minmax(0, 1fr);
          grid-auto-rows: auto;
          gap: 12px;
        }
        .magic-bento__cell {
          grid-column: span 1 !important;
          grid-row: auto !important;
        }
      }

      .magic-bento__cell {
        position: relative;
        min-width: 0;
        min-height: 0;
        max-width: 100%;
        --mb-delay: 0ms;
      }

      .magic-bento[data-intro] .magic-bento__cell {
        opacity: 0;
        transform: translate3d(0, 14px, 0) scale(0.98);
      }

      .magic-bento[data-intro] .magic-bento__cell[data-state="in"] {
        opacity: 1;
        transform: none;
        transition:
          opacity 380ms cubic-bezier(0.22, 1, 0.36, 1) var(--mb-delay),
          transform 680ms var(--mb-spring) var(--mb-delay);
      }

      .magic-bento__card {
        position: relative;
        box-sizing: border-box;
        display: flex;
        width: 100%;
        max-width: 100%;
        height: 100%;
        flex-direction: column;
        overflow: hidden;
        border-radius: var(--mb-radius);
        background: var(--mb-surface);
        box-shadow: var(--mb-shadow);
        color: var(--mb-ink);
        isolation: isolate;
        outline: none;
        transform: translate3d(0, 0, 0) scale(var(--mb-press, 1));
        user-select: none;
        -webkit-user-select: none;
      }

      .magic-bento__card:focus-visible {
        box-shadow: var(--mb-shadow), 0 0 0 2px var(--mb-focus);
      }

      .magic-bento__light {
        position: absolute;
        inset: 0;
        z-index: 1;
        border-radius: inherit;
        background: radial-gradient(
          var(--mb-spot-size) circle at var(--mb-x, -999px) var(--mb-y, -999px),
          rgba(var(--mb-glow-rgb), calc(var(--mb-spot-alpha) * var(--mb-hot, 0) * 1)) 0%,
          rgba(var(--mb-glow-rgb), calc(var(--mb-spot-alpha) * var(--mb-hot, 0) * 0.92)) 18%,
          rgba(var(--mb-glow-rgb), calc(var(--mb-spot-alpha) * var(--mb-hot, 0) * 0.65)) 40%,
          rgba(var(--mb-glow-rgb), calc(var(--mb-spot-alpha) * var(--mb-hot, 0) * 0.28)) 65%,
          rgba(var(--mb-glow-rgb), 0) 100%
        );
        pointer-events: none;
      }

      .magic-bento__rim {
        position: absolute;
        inset: 0;
        z-index: 3;
        border-radius: inherit;
        box-shadow:
          inset 0 0 0 1px var(--mb-edge),
          inset 0 1px 0 var(--mb-highlight);
        pointer-events: none;
      }

      .magic-bento__border {
        position: absolute;
        inset: 0;
        z-index: 4;
        box-sizing: border-box;
        padding: 1.25px;
        border-radius: inherit;
        background:
          radial-gradient(
            var(--mb-border-size) circle at var(--mb-x, -999px) var(--mb-y, -999px),
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-near, 0) * 1)) 0%,
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-near, 0) * 0.94)) 18%,
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-near, 0) * 0.68)) 40%,
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-near, 0) * 0.28)) 65%,
            rgba(var(--mb-glow-rgb), 0) 100%
          ),
          radial-gradient(
            circle at var(--mb-wx, -999px) var(--mb-wy, -999px),
            rgba(var(--mb-glow-rgb), 0) calc(var(--mb-wr, 0px) - 110px),
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-wa, 0) * 0.14)) calc(var(--mb-wr, 0px) - 76px),
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-wa, 0) * 0.42)) calc(var(--mb-wr, 0px) - 46px),
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-wa, 0) * 0.86)) calc(var(--mb-wr, 0px) - 16px),
            rgba(var(--mb-glow-rgb), calc(var(--mb-glow-alpha) * var(--mb-wa, 0))) calc(var(--mb-wr, 0px) - 3px),
            rgba(var(--mb-glow-rgb), 0) var(--mb-wr, 0px)
          );
        -webkit-mask:
          linear-gradient(#000 0 0) content-box,
          linear-gradient(#000 0 0);
        -webkit-mask-composite: xor;
        mask:
          linear-gradient(#000 0 0) content-box exclude,
          linear-gradient(#000 0 0);
        pointer-events: none;
      }

      .magic-bento__content {
        position: relative;
        z-index: 2;
        box-sizing: border-box;
        display: flex;
        min-width: 0;
        min-height: 0;
        flex: 1;
        flex-direction: column;
        gap: 10px;
        padding: var(--mb-pad);
      }

      .magic-bento__header {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 8px;
        color: var(--mb-faint);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        line-height: 16px;
      }

      .magic-bento__icon {
        display: grid;
        width: 24px;
        height: 24px;
        flex: none;
        place-items: center;
        border-radius: 7px;
        background: linear-gradient(180deg, #FFFFFF 0%, #F2F6FD 100%);
        box-shadow:
          0 2px 5px rgba(15, 23, 42, 0.08),
          inset 0 0 0 1px rgba(15, 23, 42, 0.08),
          inset 0 1px 0 #FFFFFF;
        color: #1E3A8A;
      }

      .magic-bento__label {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace);
        text-transform: uppercase;
      }

      .magic-bento__header-tag {
        margin-left: auto;
        flex: none;
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(37, 99, 235, 0.075);
        color: #1E3A8A;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 0;
      }

      .magic-bento__visual {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 104px;
        flex: 1;
        flex-direction: column;
        justify-content: center;
      }

      .magic-bento__cell[data-span="2x2"] .magic-bento__visual {
        min-height: 230px;
      }

      .magic-bento__text {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 3px;
        margin-top: auto;
      }

      .magic-bento__title {
        margin: 0;
        color: var(--mb-ink);
        font-size: 15.5px;
        font-weight: 650;
        letter-spacing: -0.015em;
        line-height: 1.32;
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 1;
        line-clamp: 1;
      }

      .magic-bento__description {
        margin: 0;
        color: var(--mb-muted);
        font-size: 12.5px;
        line-height: 1.48;
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
      }

      @media (max-width: 640px) {
        .magic-bento__title {
          -webkit-line-clamp: 2;
          line-clamp: 2;
        }
        .magic-bento__description {
          -webkit-line-clamp: 3;
          line-clamp: 3;
        }
      }

      .magic-bento__well {
        position: relative;
        box-sizing: border-box;
        border-radius: var(--mb-inner-radius);
        background: var(--mb-well);
        box-shadow: inset 0 0 0 1px var(--mb-well-edge);
      }

      .magic-bento__tile {
        position: relative;
        box-sizing: border-box;
        border-radius: var(--mb-inner-radius);
        background: var(--mb-tile);
        box-shadow: var(--mb-tile-shadow);
      }

      .magic-bento__tile::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        box-shadow:
          inset 0 0 0 1px var(--mb-tile-edge),
          inset 0 1px 0 var(--mb-tile-highlight);
        pointer-events: none;
      }

      /* ======================================================================
         Tile 1 (2x2): Multi-Agent Collaborative 5-Column Seedance Storyboard
         ====================================================================== */
      .magic-bento__collab {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 0;
        flex: 1;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
        overflow: hidden;
        padding: 12px 13px;
      }

      .mb-collab-top {
        display: flex;
        min-width: 0;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .magic-bento__doc-title {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--mb-ink);
        font-size: 12.5px;
        font-weight: 650;
        line-height: 18px;
      }

      .mb-lock-badge {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.22), 0 1px 3px rgba(15, 23, 42, 0.06);
        color: #1E3A8A;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 600;
        line-height: 15px;
      }

      .mb-live-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #10B981;
      }

      .mb-5col-head {
        display: grid;
        grid-template-columns: 56px 102px minmax(0, 1fr) 92px 58px;
        gap: 6px;
        padding: 0 8px;
        color: var(--mb-faint);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10px;
        font-weight: 600;
        line-height: 14px;
      }

      .mb-shot-list {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 6px;
      }

      .mb-shot-row {
        position: relative;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 56px 102px minmax(0, 1fr) 92px 58px;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 8px 8px;
        border: 0;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.78);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.06);
        color: var(--mb-ink);
        font-family: inherit;
        font-size: 11.5px;
        line-height: 1.4;
        text-align: left;
        cursor: pointer;
        transition: background-color 180ms ease, box-shadow 180ms ease;
      }

      .mb-shot-row:hover {
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.24);
      }

      .mb-shot-row[aria-selected="true"] {
        background: #FFFFFF;
        box-shadow:
          inset 0 0 0 1.25px rgba(37, 99, 235, 0.48),
          0 4px 12px -6px rgba(37, 99, 235, 0.22);
      }

      .mb-shot-row:focus-visible {
        outline: 2px solid var(--mb-focus);
        outline-offset: 1px;
      }

      .mb-shot-code {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px 5px;
        border-radius: 5px;
        background: rgba(15, 23, 42, 0.05);
        color: var(--mb-ink);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 650;
      }

      .mb-shot-row[aria-selected="true"] .mb-shot-code {
        background: rgba(37, 99, 235, 0.12);
        color: #1E3A8A;
      }

      .mb-shot-lens,
      .mb-shot-cam {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--mb-muted);
        font-size: 11px;
      }

      .mb-shot-stage {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--mb-ink);
        font-size: 11.5px;
      }

      .mb-shot-status {
        justify-self: end;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.045);
        color: var(--mb-muted);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10px;
        font-weight: 600;
        white-space: nowrap;
      }

      .mb-shot-row[aria-selected="true"] .mb-shot-status {
        background: rgba(37, 99, 235, 0.11);
        color: #2563EB;
      }

      .magic-bento__selection {
        position: relative;
        display: inline;
        padding: 1px 4px 1px 3px;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        transition: background-color 180ms ease, color 180ms ease;
      }

      .mb-shot-row[aria-selected="true"] .magic-bento__selection {
        background: rgba(37, 99, 235, 0.15);
        color: #1E3A8A;
        font-weight: 600;
      }

      .magic-bento__caret {
        display: none;
        width: 1.5px;
        height: 12px;
        margin-left: 2px;
        vertical-align: -2px;
        border-radius: 1px;
        background: rgb(var(--mb-accent-rgb));
      }

      .mb-shot-row[aria-selected="true"] .magic-bento__caret {
        display: inline-block;
      }

      .mb-collab-foot {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 7px;
        padding: 6px 9px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.72);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.055);
        font-size: 11px;
        color: var(--mb-muted);
      }

      .mb-collab-foot-tag {
        flex: none;
        padding: 1px 6px;
        border-radius: 4px;
        background: rgba(37, 99, 235, 0.1);
        color: #1E3A8A;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10px;
        font-weight: 600;
      }

      .mb-collab-foot-note {
        min-width: 0;
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @media (max-width: 600px) {
        .mb-5col-head {
          display: none;
        }
        .mb-shot-row {
          grid-template-columns: auto minmax(0, 1fr) auto;
          grid-template-areas:
            "code lens status"
            "stage stage stage";
          row-gap: 4px;
          padding: 8px 9px;
        }
        .mb-shot-code { grid-area: code; }
        .mb-shot-lens { grid-area: lens; font-weight: 600; color: var(--mb-ink); }
        .mb-shot-status { grid-area: status; }
        .mb-shot-stage { grid-area: stage; white-space: normal; line-height: 1.45; }
        .mb-shot-cam { display: none; }
        .mb-collab-foot-note { white-space: normal; }
      }

      /* Dual Collaborative Cursors (Zero filter: shadow drawn via SVG path!) */
      .magic-bento__cursor {
        position: absolute;
        top: var(--y, 40%);
        left: var(--x, 52%);
        z-index: 3;
        display: flex;
        align-items: flex-start;
        pointer-events: none;
        transition: top 540ms var(--mb-spring), left 540ms var(--mb-spring);
      }

      .magic-bento__cursor svg {
        display: block;
        flex: none;
      }

      .magic-bento__cursor .mb-cursor-shadow {
        fill: rgba(15, 23, 42, 0.18);
      }

      .magic-bento__cursor-name {
        margin: 12px 0 0 -2px;
        padding: 2px 7px;
        border-radius: 7px;
        box-shadow: 0 3px 8px -2px rgba(15, 23, 42, 0.24);
        font-size: 10px;
        font-weight: 600;
        line-height: 14px;
        white-space: nowrap;
      }

      .magic-bento__cursor--primary .mb-cursor-body {
        fill: #2563EB;
        stroke: var(--mb-cursor-stroke);
      }

      .magic-bento__cursor--primary .magic-bento__cursor-name {
        background: #2563EB;
        color: #FFFFFF;
      }

      .magic-bento__cursor--secondary .mb-cursor-body {
        fill: #1E293B;
        stroke: var(--mb-cursor-stroke);
      }

      .magic-bento__cursor--secondary .magic-bento__cursor-name {
        background: #1E293B;
        color: #FFFFFF;
      }

      @media (max-width: 480px) {
        .magic-bento__cursor {
          transform: scale(0.88);
          transform-origin: 0 0;
        }
      }

      /* ======================================================================
         Tile 2 (2x2): 4-Stage Skill & 6-Layer CV Compiler Pipeline
         ====================================================================== */
      .magic-bento__flow {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 0;
        flex: 1;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }

      .magic-bento__flow-trigger {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 9px;
        padding: 8px 10px 8px 8px;
      }

      .magic-bento__flow-glyph {
        display: grid;
        width: 28px;
        height: 28px;
        flex: none;
        place-items: center;
        border-radius: calc(var(--mb-inner-radius) - 3px);
        background: rgba(37, 99, 235, 0.08);
        color: #1E3A8A;
      }

      .magic-bento__flow-copy {
        display: flex;
        min-width: 130px;
        flex: 1;
        flex-direction: column;
      }

      .magic-bento__flow-name {
        overflow: hidden;
        color: var(--mb-ink);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 12px;
        font-weight: 650;
        line-height: 16px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .magic-bento__flow-meta {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow: hidden;
        color: var(--mb-faint);
        font-size: 11px;
        line-height: 15px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .magic-bento__flow-hash {
        padding: 0 5px;
        border-radius: 4px;
        background: rgba(15, 23, 42, 0.05);
        color: #1E3A8A;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 600;
      }

      .mb-replay-btn {
        position: relative;
        z-index: 2;
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 5px;
        margin-left: auto;
        padding: 5px 10px;
        border: 0;
        border-radius: 8px;
        background: rgba(37, 99, 235, 0.09);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.22);
        color: #1E3A8A;
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 15px;
        cursor: pointer;
        transition: background-color 180ms ease, color 180ms ease, transform 180ms var(--mb-spring);
      }

      .mb-replay-btn:hover {
        background: #2563EB;
        color: #FFFFFF;
      }

      .mb-replay-btn:active {
        transform: scale(0.96);
      }

      .mb-replay-btn:focus-visible {
        outline: 2px solid var(--mb-focus);
        outline-offset: 1px;
      }

      .mb-replay-ico {
        display: inline-block;
        font-size: 12.5px;
        line-height: 1;
        transition: transform 480ms var(--mb-spring);
      }

      .mb-replay-btn[data-spinning] .mb-replay-ico {
        transform: rotate(360deg);
      }

      .magic-bento__steps {
        position: relative;
        display: flex;
        min-width: 0;
        flex: 1;
        flex-direction: column;
        justify-content: center;
        gap: 2px;
        margin: 0;
        padding: 6px 0;
        list-style: none;
      }

      .magic-bento__rail {
        position: absolute;
        top: 20px;
        bottom: 20px;
        left: 21px;
        width: 1.5px;
        background: var(--mb-line);
      }

      .magic-bento__rail-fill {
        position: absolute;
        inset: 0;
        background: #2563EB;
        transform-origin: 50% 0;
      }

      .magic-bento__step {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 35px;
        align-items: center;
        gap: 10px;
        padding: 3px 12px 3px 14px;
        border-radius: 8px;
        color: var(--mb-ink);
        font-size: 12.5px;
        font-weight: 500;
        line-height: 17px;
        cursor: pointer;
        transition: background-color 160ms ease;
      }

      .magic-bento__step:hover,
      .magic-bento__step[data-selected] {
        background: rgba(255, 255, 255, 0.72);
      }

      .magic-bento__step-label {
        min-width: 0;
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .magic-bento__status {
        position: relative;
        z-index: 1;
        display: grid;
        width: 16px;
        height: 16px;
        flex: none;
        place-items: center;
        border-radius: 50%;
        background: #F4F6FB;
      }

      .magic-bento__status > * {
        grid-area: 1 / 1;
      }

      .magic-bento__pending {
        width: 12px;
        height: 12px;
        box-sizing: border-box;
        border: 1.5px dashed var(--mb-faint);
        border-radius: 50%;
        opacity: 0;
      }

      .magic-bento__spinner {
        width: 14px;
        height: 14px;
        box-sizing: border-box;
        border: 1.6px solid rgba(37, 99, 235, 0.22);
        border-top-color: #2563EB;
        border-radius: 50%;
        opacity: 0;
      }

      .magic-bento__done {
        display: grid;
        width: 16px;
        height: 16px;
        place-items: center;
        border-radius: 50%;
        background: #2563EB;
        color: #FFFFFF;
      }

      .magic-bento__step-time {
        margin-left: auto;
        flex: none;
        color: var(--mb-muted);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 11.5px;
        font-variant-numeric: tabular-nums;
      }

      .magic-bento__step-time.is-pass {
        padding: 1px 7px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.12);
        color: #047857;
        font-weight: 650;
      }

      .mb-compiler-diag {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 7px;
        padding: 6px 10px;
        border-radius: 8px;
        background: rgba(37, 99, 235, 0.055);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.13);
        color: #1E3A8A;
        font-size: 11px;
        line-height: 1.4;
      }

      .mb-compiler-diag-text {
        min-width: 0;
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @media (max-width: 600px) {
        .mb-compiler-diag-text {
          white-space: normal;
        }
      }

      /* ======================================================================
         Tile 3 (1x1): Interactive Scrubbable LoRA SFT+DPO Spline Chart
         ====================================================================== */
      .magic-bento__chart {
        display: flex;
        min-width: 0;
        min-height: 98px;
        flex: 1;
        flex-direction: column;
        padding: 8px 10px 6px;
        touch-action: pan-y;
        cursor: crosshair;
      }

      .magic-bento__figure {
        display: flex;
        min-width: 0;
        align-items: baseline;
        justify-content: space-between;
        gap: 6px;
        white-space: nowrap;
      }

      .magic-bento__figure-value {
        color: var(--mb-ink);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 15px;
        font-variant-numeric: tabular-nums;
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 18px;
      }

      .magic-bento__figure-note {
        min-width: 0;
        overflow: hidden;
        color: var(--mb-faint);
        text-overflow: ellipsis;
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-variant-numeric: tabular-nums;
        font-weight: 500;
        line-height: 14px;
      }

      .magic-bento__plot {
        position: relative;
        min-height: 68px;
        flex: 1;
        margin-top: 6px;
      }

      .magic-bento__plot svg {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }

      .mb-chart-grid-line {
        stroke: rgba(15, 23, 42, 0.06);
        stroke-width: 1;
        stroke-dasharray: 2 3;
      }

      .magic-bento__chart-area {
        fill: url(#zfMbSplineGrad);
      }

      .magic-bento__chart-line {
        fill: none;
        stroke: rgb(var(--mb-accent-rgb));
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.85;
      }

      .mb-chart-end-dot {
        fill: #2563EB;
        stroke: #FFFFFF;
        stroke-width: 2;
        transition: opacity 150ms ease;
      }

      .magic-bento__chart[data-scrub] .mb-chart-end-dot {
        opacity: 0.25;
      }

      .magic-bento__scrub {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 1px;
        background: linear-gradient(to bottom, rgba(37, 99, 235, 0.08), rgba(37, 99, 235, 0.48));
        opacity: 0;
        pointer-events: none;
        transition: opacity 150ms ease;
      }

      .magic-bento__scrub-dot {
        position: absolute;
        top: 0;
        left: 0;
        width: 8px;
        height: 8px;
        margin: -4px 0 0 -3.5px;
        border-radius: 50%;
        background: #2563EB;
        box-shadow: 0 0 0 2.5px #FFFFFF, 0 1px 4px rgba(37, 99, 235, 0.45);
      }

      .magic-bento__chart[data-scrub] .magic-bento__scrub {
        opacity: 1;
      }

      /* ======================================================================
         Tile 4 (1x1): Interactive 7-Lens Anamorphic Focal Histogram
         ====================================================================== */
      .magic-bento__bars {
        display: flex;
        min-width: 0;
        min-height: 98px;
        flex: 1;
        flex-direction: column;
        padding: 8px 10px 6px;
      }

      .magic-bento__bars-plot {
        display: flex;
        min-width: 0;
        min-height: 70px;
        flex: 1;
        align-items: stretch;
        gap: 4px;
        margin-top: 6px;
      }

      .mb-bar-col {
        position: relative;
        display: flex;
        min-width: 0;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        padding: 2px 0 0;
        border: 0;
        background: transparent;
        font-family: inherit;
        cursor: pointer;
        outline: none;
      }

      .mb-bar-col:focus-visible .magic-bento__bar {
        box-shadow: 0 0 0 2px var(--mb-focus);
      }

      .mb-bar-track {
        display: flex;
        width: 100%;
        flex: 1;
        align-items: flex-end;
      }

      .magic-bento__bar {
        position: relative;
        width: 100%;
        height: calc(var(--h, 0.5) * 100%);
        min-height: 4px;
        border-radius: 4px 4px 2px 2px;
        background: rgba(37, 99, 235, 0.18);
        transform-origin: 50% 100%;
        transition: background-color 180ms ease, transform 200ms var(--mb-spring);
      }

      .mb-bar-col[data-peak] .magic-bento__bar {
        background: rgba(37, 99, 235, 0.46);
      }

      .mb-bar-col[data-selected] .magic-bento__bar {
        background: #2563EB;
      }

      .mb-bar-col:hover .magic-bento__bar {
        background: #1D4ED8;
      }

      .mb-bar-tag {
        display: block;
        max-width: 100%;
        overflow: hidden;
        color: var(--mb-faint);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 9px;
        font-variant-numeric: tabular-nums;
        font-weight: 600;
        letter-spacing: -0.04em;
        line-height: 11px;
        white-space: nowrap;
        transition: color 160ms ease;
      }

      .mb-bar-col[data-selected] .mb-bar-tag,
      .mb-bar-col:hover .mb-bar-tag {
        color: #1E3A8A;
        font-weight: 700;
      }

      /* ======================================================================
         Tile 5 (1x1): Frame-Index Packet Topology Hub
         ====================================================================== */
      .magic-bento__hub {
        position: relative;
        width: 100%;
        min-height: 100px;
        flex: 1;
        overflow: hidden;
      }

      .magic-bento__hub-links {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }

      .magic-bento__hub-links line {
        stroke: rgba(37, 99, 235, 0.22);
        stroke-width: 1.15;
        vector-effect: non-scaling-stroke;
      }

      .magic-bento__hub-links line[data-active-link] {
        stroke: #2563EB;
        stroke-width: 1.6;
      }

      .magic-bento__packet {
        position: absolute;
        top: var(--y);
        left: var(--x);
        z-index: 1;
        width: 5px;
        height: 5px;
        margin: -2.5px 0 0 -2.5px;
        border-radius: 50%;
        background: #2563EB;
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
        opacity: 0;
        pointer-events: none;
      }

      .magic-bento__hub-node {
        position: absolute;
        top: var(--y);
        left: var(--x);
        z-index: 2;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        transform: translate(-50%, -50%);
        padding: 4px 8px;
        border: 0;
        border-radius: 8px;
        color: var(--mb-ink);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 650;
        line-height: 14px;
        white-space: nowrap;
        cursor: pointer;
        transition: box-shadow 180ms ease, color 180ms ease, transform 200ms var(--mb-spring);
      }

      .magic-bento__hub-node:hover,
      .magic-bento__hub-node[data-selected] {
        color: #2563EB;
        box-shadow:
          0 4px 10px -4px rgba(37, 99, 235, 0.28),
          inset 0 0 0 1.2px rgba(37, 99, 235, 0.45);
      }

      .magic-bento__hub-node:active {
        transform: translate(-50%, -50%) scale(0.95);
      }

      .magic-bento__hub-node:focus-visible {
        outline: 2px solid var(--mb-focus);
        outline-offset: 1px;
      }

      .magic-bento__hub-center {
        padding: 5px 10px;
        border-radius: 9px;
        color: #1E3A8A;
        font-size: 11px;
        font-weight: 700;
      }

      /* ======================================================================
         Tile 6 (1x1): Interactive Tactile Porcelain Hardware Switches
         ====================================================================== */
      .magic-bento__shield {
        display: flex;
        width: 100%;
        min-width: 0;
        min-height: 98px;
        flex: 1;
        flex-direction: column;
        justify-content: center;
        gap: 7px;
      }

      .magic-bento__setting {
        display: flex;
        width: 100%;
        min-width: 0;
        height: 36px;
        flex: none;
        align-items: center;
        gap: 8px;
        padding: 0 9px 0 10px;
        border: 0;
        color: var(--mb-ink);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        line-height: 16px;
        text-align: left;
        cursor: pointer;
        transition: transform 180ms var(--mb-spring);
      }

      .magic-bento__setting:active {
        transform: scale(0.985);
      }

      .magic-bento__setting:focus-visible {
        outline: 2px solid var(--mb-focus);
        outline-offset: 1px;
      }

      .mb-setting-ico {
        display: grid;
        flex: none;
        place-items: center;
        color: #1E3A8A;
      }

      .magic-bento__setting-label {
        min-width: 0;
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .magic-bento__switch {
        position: relative;
        width: 30px;
        height: 17px;
        flex: none;
        margin-left: auto;
        border-radius: 999px;
        background: #2563EB;
        box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.14);
        transition: background-color 220ms ease;
      }

      .magic-bento__switch::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 13px;
        height: 13px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.28);
        transform: translate3d(13px, 0, 0);
        transition: transform 320ms var(--mb-spring);
      }

      .magic-bento__switch[data-off] {
        background: rgba(15, 23, 42, 0.14);
      }

      .magic-bento__switch[data-off]::after {
        transform: translate3d(0, 0, 0);
      }

      .mb-gateway-status {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 6px;
        padding: 0 2px;
        color: var(--mb-faint);
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
        font-size: 10.5px;
        line-height: 14px;
      }

      .mb-gateway-dot {
        width: 6px;
        height: 6px;
        flex: none;
        border-radius: 50%;
        background: #10B981;
        transition: background-color 200ms ease;
      }

      .mb-gateway-dot[data-partial] {
        background: #F59E0B;
      }

      .mb-gateway-dot[data-offline] {
        background: #94A3B8;
      }

      .mb-gateway-text {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /* ======================================================================
         Motion Choreography (Strictly gated by [data-motion] & [data-visible])
         ====================================================================== */
      .magic-bento[data-motion] .magic-bento__chart-line {
        stroke-dasharray: 1;
        animation: magic-bento-draw 1050ms cubic-bezier(0.65, 0, 0.35, 1) calc(var(--mb-delay) + 180ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__chart-area {
        animation: magic-bento-fade 650ms ease calc(var(--mb-delay) + 520ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__bar {
        animation: magic-bento-grow 700ms var(--mb-spring) calc(var(--mb-delay) + 160ms + var(--i) * 45ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__cursor {
        animation:
          magic-bento-pop 420ms var(--mb-spring) calc(var(--mb-delay) + 420ms + var(--i) * 140ms) both paused,
          var(--path) 8.5s ease-in-out calc(var(--i) * -2.8s) infinite paused;
      }

      .magic-bento[data-motion] .mb-shot-row[aria-selected="true"] .magic-bento__caret {
        animation: magic-bento-blink 1.05s steps(1) infinite paused;
      }

      .magic-bento[data-motion][data-visible] .mb-shot-row[aria-selected="true"] .magic-bento__caret {
        animation-play-state: running;
      }

      /* 4-Stage Compiler Flow Keyframes */
      .magic-bento[data-motion] .magic-bento__steps[data-anim] .magic-bento__pending {
        animation: magic-bento-wait 1ms linear calc(var(--flow-delay, 220ms) + var(--i) * 310ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__steps[data-anim] .magic-bento__spinner {
        animation:
          magic-bento-run 310ms linear calc(var(--flow-delay, 220ms) + var(--i) * 310ms) both paused,
          magic-bento-spin 640ms linear infinite paused;
      }

      .magic-bento[data-motion] .magic-bento__steps[data-anim] .magic-bento__done {
        animation: magic-bento-check 380ms var(--mb-spring) calc(var(--flow-delay, 220ms) + 310ms + var(--i) * 310ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__steps[data-anim] .magic-bento__step-time {
        animation: magic-bento-fade 260ms ease calc(var(--flow-delay, 220ms) + 310ms + var(--i) * 310ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__steps[data-anim] .magic-bento__rail-fill {
        animation: magic-bento-rail calc(4 * 310ms) linear var(--flow-delay, 220ms) both paused;
      }

      .magic-bento[data-motion] .magic-bento__hub-links line {
        stroke-dasharray: 1;
        animation: magic-bento-draw 680ms cubic-bezier(0.65, 0, 0.35, 1) calc(var(--mb-delay) + 260ms) both paused;
      }

      /* GPU-only packet travel when visible (zero layout thrash: pure translate3d + opacity) */
      .magic-bento[data-motion][data-visible] .magic-bento__packet {
        animation: magic-bento-packet-gpu 2.2s cubic-bezier(0.42, 0, 0.58, 1) calc(var(--i) * 0.55s) infinite;
      }

      .magic-bento[data-motion][data-visible] .magic-bento__card[data-active] .magic-bento__packet {
        animation-duration: 1.35s;
      }

      .magic-bento[data-motion]
        .magic-bento__cell[data-state="in"]
        :is(
          .magic-bento__chart-line,
          .magic-bento__chart-area,
          .magic-bento__bar,
          .magic-bento__pending,
          .magic-bento__done,
          .magic-bento__step-time,
          .magic-bento__rail-fill,
          .magic-bento__hub-links line
        ) {
        animation-play-state: running;
      }

      .magic-bento[data-motion] .magic-bento__cell[data-state="in"] .magic-bento__spinner {
        animation-play-state: running, running;
      }

      .magic-bento[data-motion] .magic-bento__cell[data-state="in"] .magic-bento__cursor {
        animation-play-state: running, paused;
      }

      .magic-bento[data-motion][data-visible] .magic-bento__cell[data-state="in"] .magic-bento__card[data-active] .magic-bento__cursor {
        animation-play-state: running, running;
      }

      @keyframes magic-bento-draw {
        from { stroke-dashoffset: 1; }
        to { stroke-dashoffset: 0; }
      }

      @keyframes magic-bento-fade {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes magic-bento-grow {
        from { transform: scaleY(0); }
        to { transform: scaleY(1); }
      }

      @keyframes magic-bento-pop {
        from { opacity: 0; scale: 0.65; }
        to { opacity: 1; scale: 1; }
      }

      @keyframes magic-bento-blink {
        0% { opacity: 1; }
        50% { opacity: 0; }
      }

      @keyframes magic-bento-wait {
        from { opacity: 1; }
        to { opacity: 0; }
      }

      @keyframes magic-bento-run {
        0% { opacity: 0; }
        2%, 92% { opacity: 1; }
        100% { opacity: 0; }
      }

      @keyframes magic-bento-spin {
        to { transform: rotate(360deg); }
      }

      @keyframes magic-bento-check {
        from { opacity: 0; transform: scale(0.4); }
        to { opacity: 1; transform: scale(1); }
      }

      @keyframes magic-bento-rail {
        from { transform: scaleY(0); }
        to { transform: scaleY(1); }
      }

      @keyframes magic-bento-packet-gpu {
        0% {
          transform: translate3d(0, 0, 0) scale(0.75);
          opacity: 0;
        }
        16% {
          opacity: 1;
        }
        82% {
          opacity: 1;
        }
        100% {
          transform: translate3d(var(--tx, 0px), var(--ty, 0px), 0) scale(1);
          opacity: 0;
        }
      }

      @keyframes magic-bento-path-a {
        0%, 100% { translate: 0 0; }
        32% { translate: 22px -12px; }
        66% { translate: -10px 14px; }
      }

      @keyframes magic-bento-path-b {
        0%, 100% { translate: 0 0; }
        36% { translate: -18px 10px; }
        70% { translate: 14px -12px; }
      }

      @media (prefers-reduced-motion: reduce) {
        .magic-bento .magic-bento__cell,
        .magic-bento .magic-bento__card,
        .magic-bento .magic-bento__cursor,
        .magic-bento .magic-bento__packet,
        .magic-bento .magic-bento__bar,
        .magic-bento .magic-bento__chart-line,
        .magic-bento .magic-bento__chart-area,
        .magic-bento .magic-bento__rail-fill,
        .magic-bento .magic-bento__done,
        .magic-bento .magic-bento__spinner,
        .magic-bento .magic-bento__pending {
          animation: none !important;
          transition: none !important;
          opacity: 1;
          transform: none;
        }
        .magic-bento .magic-bento__pending,
        .magic-bento .magic-bento__spinner,
        .magic-bento .magic-bento__packet {
          opacity: 0 !important;
        }
        .magic-bento .magic-bento__hub-node {
          transform: translate(-50%, -50%) !important;
        }
        .magic-bento .magic-bento__switch::after {
          transform: translate3d(13px, 0, 0) !important;
        }
        .magic-bento .magic-bento__switch[data-off]::after {
          transform: translate3d(0, 0, 0) !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
     5. Builders for the 6 Interactive Film-Engineering Visuals
     ========================================================================== */

  /* --- Tile 1: Multi-Agent Collaborative Storyboard Visual --- */
  function createTile1CollabVisual() {
    const wrap = document.createElement('div');
    wrap.className = 'magic-bento__collab magic-bento__well';

    wrap.innerHTML = `
      <div class="mb-collab-top">
        <span class="magic-bento__doc-title">《阿辉·哑月》S01 · Seedance 五栏分镜台</span>
        <span class="mb-lock-badge"><span class="mb-live-dot" aria-hidden="true"></span>v1 → v2 已锁定</span>
      </div>
      <div class="mb-5col-head" aria-hidden="true">
        <span>镜号</span>
        <span>景别 / 焦段</span>
        <span>动作调度与单变量窄修</span>
        <span>光比运镜</span>
        <span style="text-align:right">状态</span>
      </div>
      <div class="mb-shot-list" role="listbox" aria-label="Seedance 五栏分镜列表">
        ${STORYBOARD_SHOTS.map(
          (shot, idx) => `
          <button
            type="button"
            role="option"
            class="mb-shot-row"
            data-shot-idx="${idx}"
            aria-selected="${idx === 0 ? 'true' : 'false'}"
            title="${shot.shortLabel}"
          >
            <span class="mb-shot-code">${shot.code}</span>
            <span class="mb-shot-lens">${shot.lens}</span>
            <span class="mb-shot-stage">${shot.lead}<span class="magic-bento__selection">${shot.highlight}<span class="magic-bento__caret"></span></span></span>
            <span class="mb-shot-cam">${shot.camera}</span>
            <span class="mb-shot-status">${shot.status}</span>
          </button>
        `
        ).join('')}
      </div>
      <div class="mb-collab-foot">
        <span class="mb-collab-foot-tag" data-collab-code>${STORYBOARD_SHOTS[0].code}</span>
        <span class="mb-collab-foot-note" data-collab-note>${STORYBOARD_SHOTS[0].note}</span>
      </div>
      <span
        class="magic-bento__cursor magic-bento__cursor--primary"
        data-cursor="a"
        aria-hidden="true"
        style="--x:${STORYBOARD_SHOTS[0].cursorA.x}; --y:${STORYBOARD_SHOTS[0].cursorA.y}; --i:0; --path:magic-bento-path-a"
      >
        ${ICONS.cursorArrow}
        <span class="magic-bento__cursor-name">Astra 6.3 主编导</span>
      </span>
      <span
        class="magic-bento__cursor magic-bento__cursor--secondary"
        data-cursor="b"
        aria-hidden="true"
        style="--x:${STORYBOARD_SHOTS[0].cursorB.x}; --y:${STORYBOARD_SHOTS[0].cursorB.y}; --i:1; --path:magic-bento-path-b"
      >
        ${ICONS.cursorArrow}
        <span class="magic-bento__cursor-name">Opus 5.5 审片</span>
      </span>
    `;

    const rows = Array.from(wrap.querySelectorAll('.mb-shot-row'));
    const codeEl = wrap.querySelector('[data-collab-code]');
    const noteEl = wrap.querySelector('[data-collab-note]');
    const cursorA = wrap.querySelector('[data-cursor="a"]');
    const cursorB = wrap.querySelector('[data-cursor="b"]');

    const selectShot = idx => {
      const shot = STORYBOARD_SHOTS[idx];
      if (!shot) return;
      rows.forEach((btn, i) => {
        btn.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });
      if (codeEl) codeEl.textContent = shot.code;
      if (noteEl) noteEl.textContent = shot.note;
      if (cursorA) {
        cursorA.style.setProperty('--x', shot.cursorA.x);
        cursorA.style.setProperty('--y', shot.cursorA.y);
      }
      if (cursorB) {
        cursorB.style.setProperty('--x', shot.cursorB.x);
        cursorB.style.setProperty('--y', shot.cursorB.y);
      }
    };

    rows.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectShot(idx));
    });

    return { el: wrap };
  }

  /* --- Tile 2: 4-Stage Skill & 6-Layer CV Compiler Flow Visual --- */
  function createTile2CompilerVisual(isMotionEnabled) {
    const wrap = document.createElement('div');
    wrap.className = 'magic-bento__flow';
    wrap.style.setProperty('--n', String(COMPILER_STEPS.length));

    wrap.innerHTML = `
      <div class="magic-bento__flow-trigger magic-bento__tile">
        <span class="magic-bento__flow-glyph">${ICONS.branch}</span>
        <span class="magic-bento__flow-copy">
          <span class="magic-bento__flow-name">director-seedance-prompt · v44</span>
          <span class="magic-bento__flow-meta">
            <span class="magic-bento__flow-hash">f029491</span>
            <span>1,366 张知识卡</span>
          </span>
        </span>
        <button type="button" class="mb-replay-btn" data-replay-compiler>
          <span>重放编译流水线</span>
          <span class="mb-replay-ico" aria-hidden="true">↻</span>
        </button>
      </div>
      <ol class="magic-bento__steps magic-bento__well" data-anim style="--flow-delay: 240ms">
        <span class="magic-bento__rail" aria-hidden="true">
          <span class="magic-bento__rail-fill"></span>
        </span>
        ${COMPILER_STEPS.map(
          (step, idx) => `
          <li class="magic-bento__step" style="--i:${idx}" data-step-idx="${idx}" ${idx === 2 ? 'data-selected' : ''}>
            <span class="magic-bento__status" aria-hidden="true">
              <span class="magic-bento__pending"></span>
              <span class="magic-bento__spinner"></span>
              <span class="magic-bento__done">${ICONS.check}</span>
            </span>
            <span class="magic-bento__step-label">${step.label}</span>
            <span class="magic-bento__step-time ${step.pass ? 'is-pass' : ''}">${step.time}</span>
          </li>
        `
        ).join('')}
      </ol>
      <div class="mb-compiler-diag">
        <span class="mb-live-dot" aria-hidden="true"></span>
        <span class="mb-compiler-diag-text" data-compiler-diag>${COMPILER_STEPS[2].diag}</span>
      </div>
    `;

    const stepsList = wrap.querySelector('.magic-bento__steps');
    const stepItems = Array.from(wrap.querySelectorAll('.magic-bento__step'));
    const replayBtn = wrap.querySelector('[data-replay-compiler]');
    const diagText = wrap.querySelector('[data-compiler-diag]');
    let spinTimer = 0;
    let diagTimer = 0;

    const replayPipeline = () => {
      window.clearTimeout(spinTimer);
      window.clearTimeout(diagTimer);

      if (replayBtn) {
        replayBtn.removeAttribute('data-spinning');
        void replayBtn.offsetWidth;
        replayBtn.setAttribute('data-spinning', '');
        spinTimer = window.setTimeout(() => replayBtn.removeAttribute('data-spinning'), 520);
      }

      if (diagText) {
        diagText.textContent = '正在执行 4 级导演规则与六层 CV 防串染编译流水线...';
      }

      if (isMotionEnabled() && stepsList) {
        stepsList.style.setProperty('--flow-delay', '30ms');
        stepsList.removeAttribute('data-anim');
        void stepsList.offsetWidth;
        stepsList.setAttribute('data-anim', '');

        diagTimer = window.setTimeout(() => {
          if (diagText) diagText.textContent = COMPILER_STEPS[3].diag;
        }, 4 * 310 + 140);
      } else if (diagText) {
        diagText.textContent = COMPILER_STEPS[3].diag;
      }
    };

    if (replayBtn) {
      replayBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        replayPipeline();
      });
    }

    stepItems.forEach((li, idx) => {
      li.addEventListener('click', () => {
        stepItems.forEach((el, i) => {
          if (i === idx) el.setAttribute('data-selected', '');
          else el.removeAttribute('data-selected');
        });
        if (diagText && COMPILER_STEPS[idx]) {
          diagText.textContent = COMPILER_STEPS[idx].diag;
        }
      });
    });

    return {
      el: wrap,
      replayPipeline,
      destroy() {
        window.clearTimeout(spinTimer);
        window.clearTimeout(diagTimer);
      }
    };
  }

  /* --- Tile 3: Interactive Scrubbable LoRA SFT+DPO Spline Chart --- */
  function createTile3SplineVisual() {
    const chart = document.createElement('div');
    chart.className = 'magic-bento__chart magic-bento__well';

    const lastVal = LORA_WIN_RATES[LORA_WIN_RATES.length - 1];
    chart.innerHTML = `
      <div class="magic-bento__figure">
        <span class="magic-bento__figure-value" data-chart-val>${lastVal.toFixed(1)}%</span>
        <span class="magic-bento__figure-note" data-chart-note>Epoch 1..9 · DPO盲测胜率</span>
      </div>
      <div class="magic-bento__plot" data-chart-plot>
        <svg aria-hidden="true">
          <defs>
            <linearGradient id="zfMbSplineGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="rgb(${GLOW_RGB})" stop-opacity="0.24"></stop>
              <stop offset="100%" stop-color="rgb(${GLOW_RGB})" stop-opacity="0.01"></stop>
            </linearGradient>
          </defs>
          <line class="mb-chart-grid-line" data-grid-1 x1="0" y1="25%" x2="100%" y2="25%"></line>
          <line class="mb-chart-grid-line" data-grid-2 x1="0" y1="65%" x2="100%" y2="65%"></line>
          <path class="magic-bento__chart-area" data-area-path></path>
          <path class="magic-bento__chart-line" data-line-path pathLength="1"></path>
          <circle class="mb-chart-end-dot" data-end-dot r="3.2" cx="0" cy="0"></circle>
        </svg>
        <span class="magic-bento__scrub" data-scrub-line>
          <span class="magic-bento__scrub-dot" data-scrub-dot></span>
        </span>
      </div>
    `;

    const plot = chart.querySelector('[data-chart-plot]');
    const svg = plot.querySelector('svg');
    const areaPath = plot.querySelector('[data-area-path]');
    const linePath = plot.querySelector('[data-line-path]');
    const endDot = plot.querySelector('[data-end-dot]');
    const scrubLine = plot.querySelector('[data-scrub-line]');
    const scrubDot = plot.querySelector('[data-scrub-dot]');
    const valEl = chart.querySelector('[data-chart-val]');
    const noteEl = chart.querySelector('[data-chart-note]');

    let shape = null;
    let plotW = 0;
    let plotH = 0;

    const rebuild = () => {
      const w = plot.clientWidth;
      const h = plot.clientHeight;
      if (w < 8 || h < 8 || (w === plotW && h === plotH)) return;
      plotW = w;
      plotH = h;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      shape = buildSplineCurve(LORA_WIN_RATES, w, h);
      areaPath.setAttribute('d', shape.area);
      linePath.setAttribute('d', shape.line);
      endDot.setAttribute('cx', shape.endPt[0].toFixed(2));
      endDot.setAttribute('cy', shape.endPt[1].toFixed(2));
    };

    const scrub = ev => {
      if (!shape) rebuild();
      if (!shape || plotW < 8) return;
      const rect = plot.getBoundingClientRect();
      const x = clamp(ev.clientX - rect.left, 0, rect.width);
      const y = sampleSplineAt(shape.samples, (x / Math.max(1, rect.width)) * plotW);
      const pos = (x / Math.max(1, rect.width)) * (LORA_WIN_RATES.length - 1);
      const idx = Math.floor(pos);
      const next = Math.min(LORA_WIN_RATES.length - 1, idx + 1);
      const val = LORA_WIN_RATES[idx] + (LORA_WIN_RATES[next] - LORA_WIN_RATES[idx]) * (pos - idx);
      const epoch = clamp(Math.round(pos) + 1, 1, LORA_WIN_RATES.length);

      chart.setAttribute('data-scrub', '');
      scrubLine.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      scrubDot.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      valEl.textContent = `${val.toFixed(1)}%`;
      noteEl.textContent = `Epoch ${epoch} · DPO盲测胜率`;
    };

    const rest = () => {
      chart.removeAttribute('data-scrub');
      valEl.textContent = `${lastVal.toFixed(1)}%`;
      noteEl.textContent = 'Epoch 1..9 · DPO盲测胜率';
    };

    chart.addEventListener('pointermove', scrub);
    chart.addEventListener('pointerdown', scrub);
    chart.addEventListener('pointerleave', rest);
    chart.addEventListener('pointercancel', rest);

    const ro = new ResizeObserver(rebuild);
    ro.observe(plot);

    return {
      el: chart,
      rebuild,
      destroy() {
        ro.disconnect();
      }
    };
  }

  /* --- Tile 4: Interactive 7-Lens Anamorphic Focal Histogram --- */
  function createTile4FocalVisual() {
    const wrap = document.createElement('div');
    wrap.className = 'magic-bento__bars magic-bento__well';

    let lockedIdx = 3; // 40mm Anamorphic ★

    wrap.innerHTML = `
      <div class="magic-bento__figure">
        <span class="magic-bento__figure-value" data-focal-val>${FOCAL_LENSES[lockedIdx].readout}</span>
        <span class="magic-bento__figure-note" data-focal-note>${FOCAL_LENSES[lockedIdx].axis}</span>
      </div>
      <div class="magic-bento__bars-plot" role="group" aria-label="电影化光学焦段分布">
        ${FOCAL_LENSES.map(
          (lens, idx) => `
          <button
            type="button"
            class="mb-bar-col"
            data-lens-idx="${idx}"
            ${lens.peak ? 'data-peak' : ''}
            ${idx === lockedIdx ? 'data-selected' : ''}
            aria-label="${lens.full}"
            title="${lens.full}"
          >
            <span class="mb-bar-track">
              <span class="magic-bento__bar" style="--h:${lens.h}; --i:${idx}"></span>
            </span>
            <span class="mb-bar-tag">${lens.barLabel}</span>
          </button>
        `
        ).join('')}
      </div>
    `;

    const valEl = wrap.querySelector('[data-focal-val]');
    const noteEl = wrap.querySelector('[data-focal-note]');
    const cols = Array.from(wrap.querySelectorAll('.mb-bar-col'));

    const applyLens = idx => {
      const lens = FOCAL_LENSES[idx];
      if (!lens) return;
      cols.forEach((col, i) => {
        if (i === idx) col.setAttribute('data-selected', '');
        else col.removeAttribute('data-selected');
      });
      valEl.textContent = lens.readout;
      noteEl.textContent = lens.axis;
    };

    cols.forEach((col, idx) => {
      col.addEventListener('pointerenter', () => applyLens(idx));
      col.addEventListener('focus', () => applyLens(idx));
      col.addEventListener('click', () => {
        lockedIdx = idx;
        applyLens(idx);
      });
    });

    wrap.addEventListener('pointerleave', () => applyLens(lockedIdx));

    return { el: wrap };
  }

  /* --- Tile 5: Frame-Index Packet Topology Hub --- */
  function createTile5HubVisual() {
    const hub = document.createElement('div');
    hub.className = 'magic-bento__hub magic-bento__well';

    hub.innerHTML = `
      <svg class="magic-bento__hub-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${HUB_SATELLITES.map(
          (sat, idx) => `<line data-hub-line="${idx}" x1="${sat.x}" y1="${sat.y}" x2="50" y2="50" pathLength="1"></line>`
        ).join('')}
      </svg>
      ${HUB_SATELLITES.map(
        (sat, idx) => `
        <span
          class="magic-bento__packet"
          data-packet="${idx}"
          aria-hidden="true"
          style="--x:${sat.x}%; --y:${sat.y}%; --i:${idx}"
        ></span>
      `
      ).join('')}
      ${HUB_SATELLITES.map(
        (sat, idx) => `
        <button
          type="button"
          class="magic-bento__hub-node magic-bento__tile porcelain-tile"
          data-sat-idx="${idx}"
          style="--x:${sat.x}%; --y:${sat.y}%; --i:${idx + 1}"
          title="${sat.note}"
        >${sat.label}</button>
      `
      ).join('')}
      <button
        type="button"
        class="magic-bento__hub-node magic-bento__hub-center magic-bento__tile porcelain-tile"
        data-hub-center
        style="--x:50%; --y:50%; --i:0"
        title="24.00 fps 帧索引全局同步锁"
      >${ICONS.frameLock}<span data-hub-label>Frame Lock</span></button>
    `;

    const packets = Array.from(hub.querySelectorAll('.magic-bento__packet'));
    const satBtns = Array.from(hub.querySelectorAll('[data-sat-idx]'));
    const lines = Array.from(hub.querySelectorAll('[data-hub-line]'));
    const centerBtn = hub.querySelector('[data-hub-center]');
    const centerLabel = hub.querySelector('[data-hub-label]');

    const updatePacketVectors = () => {
      const w = hub.clientWidth;
      const h = hub.clientHeight;
      if (w < 8 || h < 8) return;
      packets.forEach((pkt, idx) => {
        const sat = HUB_SATELLITES[idx];
        const tx = ((50 - sat.x) / 100) * w;
        const ty = ((50 - sat.y) / 100) * h;
        pkt.style.setProperty('--tx', `${tx.toFixed(1)}px`);
        pkt.style.setProperty('--ty', `${ty.toFixed(1)}px`);
      });
    };

    satBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        satBtns.forEach((b, i) => {
          if (i === idx) b.setAttribute('data-selected', '');
          else b.removeAttribute('data-selected');
        });
        lines.forEach((ln, i) => {
          if (i === idx) ln.setAttribute('data-active-link', '');
          else ln.removeAttribute('data-active-link');
        });
        if (centerLabel) centerLabel.textContent = `${HUB_SATELLITES[idx].label} ✓`;
      });
    });

    if (centerBtn) {
      centerBtn.addEventListener('click', () => {
        satBtns.forEach(b => b.removeAttribute('data-selected'));
        lines.forEach(ln => ln.removeAttribute('data-active-link'));
        if (centerLabel) centerLabel.textContent = 'Frame Lock';
      });
    }

    const ro = new ResizeObserver(updatePacketVectors);
    ro.observe(hub);

    return {
      el: hub,
      destroy() {
        ro.disconnect();
      }
    };
  }

  /* --- Tile 6: Interactive Tactile Porcelain Switches --- */
  function createTile6GatewayVisual() {
    const shield = document.createElement('div');
    shield.className = 'magic-bento__shield';

    const states = GATEWAY_SWITCHES.map(sw => sw.defaultOn);

    shield.innerHTML = `
      ${GATEWAY_SWITCHES.map(
        (sw, idx) => `
        <button
          type="button"
          role="switch"
          aria-checked="${sw.defaultOn ? 'true' : 'false'}"
          class="magic-bento__setting magic-bento__tile"
          data-gw-idx="${idx}"
        >
          <span class="mb-setting-ico">${idx === 0 ? ICONS.folderLink : ICONS.boltShield}</span>
          <span class="magic-bento__setting-label">${sw.label}</span>
          <span class="magic-bento__switch" ${sw.defaultOn ? '' : 'data-off'} style="--i:${idx}"></span>
        </button>
      `
      ).join('')}
      <div class="mb-gateway-status">
        <span class="mb-gateway-dot" data-gw-dot aria-hidden="true"></span>
        <span class="mb-gateway-text" data-gw-text>双链路护航在线 · 7×24h SSE / 5m 缓存</span>
      </div>
    `;

    const switchBtns = Array.from(shield.querySelectorAll('.magic-bento__setting'));
    const dotEl = shield.querySelector('[data-gw-dot]');
    const textEl = shield.querySelector('[data-gw-text]');

    const renderStatus = () => {
      const onCount = states.filter(Boolean).length;
      dotEl.removeAttribute('data-partial');
      dotEl.removeAttribute('data-offline');
      if (onCount === 2) {
        textEl.textContent = '双链路护航在线 · 7×24h SSE / 5m 缓存';
      } else if (onCount === 1) {
        dotEl.setAttribute('data-partial', '');
        textEl.textContent = states[0]
          ? 'Local FS 在线 · 算力熔断已切为手动旁路'
          : '算力熔断在线 · 本地目录直连已暂停';
      } else {
        dotEl.setAttribute('data-offline', '');
        textEl.textContent = '离线沙盒模式 · 点击开关重新挂载网关';
      }
    };

    switchBtns.forEach((btn, idx) => {
      const knob = btn.querySelector('.magic-bento__switch');
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        states[idx] = !states[idx];
        btn.setAttribute('aria-checked', states[idx] ? 'true' : 'false');
        if (states[idx]) knob.removeAttribute('data-off');
        else knob.setAttribute('data-off', '');
        renderStatus();
      });
    });

    return { el: shield };
  }

  /* ==========================================================================
     6. Main Mount Function (`window.mountZFilmMagicBento`)
     ========================================================================== */
  function mountZFilmMagicBento(rootSelector = '#zfMagicBentoRoot') {
    injectStyles();

    const host =
      typeof rootSelector === 'string'
        ? document.querySelector(rootSelector)
        : rootSelector instanceof HTMLElement
          ? rootSelector
          : null;
    if (!host) return null;

    if (typeof host._zfMagicBentoDestroy === 'function') {
      host._zfMagicBentoDestroy();
    }

    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mqReduced.matches;
    const isMotionEnabled = () => !reduced;

    const bento = document.createElement('div');
    bento.className = 'magic-bento';
    if (!reduced) {
      bento.setAttribute('data-motion', '');
      bento.setAttribute('data-intro', '');
    }

    const t1 = createTile1CollabVisual();
    const t2 = createTile2CompilerVisual(isMotionEnabled);
    const t3 = createTile3SplineVisual();
    const t4 = createTile4FocalVisual();
    const t5 = createTile5HubVisual();
    const t6 = createTile6GatewayVisual();

    const TILES = [
      {
        num: 1,
        span: '2x2',
        eyebrow: '01 · Multi-Agent Roundtable',
        tag: 'v1 → v2 Lock',
        icon: ICONS.collab,
        title: '多模协同工作台与双指针审片',
        description:
          'Astra 6.3 与 Opus 5.5 圆桌联席推演五栏分镜，结合实名设定维基与段落 v1→v2 单变量锁定，改戏绝不推翻已过审镜头。',
        visual: t1.el
      },
      {
        num: 2,
        span: '2x2',
        eyebrow: '02 · Skill Compiler & 6-Layer CV',
        tag: '18 Open Skills',
        icon: ICONS.compiler,
        title: 'Skill 规则编译与六层 CV 防串染',
        description:
          '将 18 套影视 Skill 编译为可执行约束，隔离面部、姿态与空间参考职责；自研六层 CV 自动遮挡三格板正面小头根治特写漂移。',
        visual: t2.el,
        onHoverReplay: t2.replayPipeline
      },
      {
        num: 3,
        span: '1x1',
        eyebrow: '03 · BF16 LoRA Flywheel',
        icon: ICONS.flywheel,
        title: '垂类微调盲测飞轮',
        description:
          '自动沉淀编导 SFT 语料、DPO 纠偏对与局部裁切审片样本，在云端 H100 落地原生 16-bit BF16 LoRA 微调与盲测闭环。',
        visual: t3.el
      },
      {
        num: 4,
        span: '1x1',
        eyebrow: '04 · Anamorphic Optics',
        icon: ICONS.optics,
        title: '电影化焦段与轴线控制',
        description:
          '严守真实光学焦段透视、180° 视线轴线、前景遮挡与自然肤质纹理，从机位源头拒绝塑料磨皮与无动机运镜。',
        visual: t4.el
      },
      {
        num: 5,
        span: '1x1',
        eyebrow: '05 · Deterministic A/V',
        icon: ICONS.render,
        title: '程序化确定性音画渲染',
        description:
          '帧索引驱动 WebGL2 / GLSL 着色器、Three.js 视差空间、.cube 3D LUT 色彩解算与 Python DSP 锁帧原声合成。',
        visual: t5.el
      },
      {
        num: 6,
        span: '1x1',
        eyebrow: '06 · Desktop & HA Gateway',
        icon: ICONS.gateway,
        title: '桌面直连与云边高可用网关',
        description:
          'C# / WebView2 原生桌面端双向直连本地工程目录，配合 7×24h 流式推理网关、共享前缀缓存与算力熔断护航。',
        visual: t6.el
      }
    ];

    const cells = [];
    const cards = [];

    TILES.forEach(item => {
      const cell = document.createElement('article');
      cell.className = 'magic-bento__cell';
      cell.setAttribute('data-tile', String(item.num));
      cell.setAttribute('data-span', item.span);

      const card = document.createElement('div');
      card.className = 'magic-bento__card';

      const lightEl = document.createElement('span');
      lightEl.className = 'magic-bento__light';
      lightEl.setAttribute('aria-hidden', 'true');

      const content = document.createElement('div');
      content.className = 'magic-bento__content';

      const header = document.createElement('div');
      header.className = 'magic-bento__header';
      header.innerHTML = `
        <span class="magic-bento__icon porcelain-tile">${item.icon}</span>
        <span class="magic-bento__label">${item.eyebrow}</span>
        ${item.tag ? `<span class="magic-bento__header-tag">${item.tag}</span>` : ''}
      `;

      const visualSlot = document.createElement('div');
      visualSlot.className = 'magic-bento__visual';
      visualSlot.appendChild(item.visual);

      const textBlock = document.createElement('div');
      textBlock.className = 'magic-bento__text';
      textBlock.innerHTML = `
        <h3 class="magic-bento__title">${item.title}</h3>
        <p class="magic-bento__description">${item.description}</p>
      `;

      content.appendChild(header);
      content.appendChild(visualSlot);
      content.appendChild(textBlock);

      const rim = document.createElement('span');
      rim.className = 'magic-bento__rim';
      rim.setAttribute('aria-hidden', 'true');

      const border = document.createElement('span');
      border.className = 'magic-bento__border';
      border.setAttribute('aria-hidden', 'true');

      card.appendChild(lightEl);
      card.appendChild(content);
      card.appendChild(rim);
      card.appendChild(border);
      cell.appendChild(card);
      bento.appendChild(cell);

      cells.push(cell);
      cards.push(card);
    });

    host.innerHTML = '';
    host.appendChild(bento);
    t3.rebuild();

    /* ========================================================================
       7. Demand-Driven 240Hz Physics, Proximity Border Glow & Click Wave Engine
          Sleeps at `raf = 0` whenever pointer settles or component is off-screen!
       ======================================================================== */
    const pointer = { x: -1e5, y: -1e5, inside: false, down: -1 };
    const light = { x: -1e5, y: -1e5, near: 0, ready: false };
    const wave = { x: 0, y: 0, t: -1, duration: 1.05, reach: 800 };
    const states = cards.map(() => ({
      hot: 0,
      press: 1,
      vpress: 0,
      active: false,
      written: Object.create(null)
    }));
    const lastFlow = cards.map(() => 0);

    let rects = [];
    let bounds = null;
    let dirty = true;
    let raf = 0;
    let lastTime = 0;
    let visible = true;
    let entered = reduced;
    let introWaveTimer = 0;
    let settleDelayTimer = 0;

    const writeProp = (el, state, prop, val) => {
      if (state.written[prop] === val) return;
      state.written[prop] = val;
      el.style.setProperty(prop, val);
    };

    const measure = () => {
      dirty = false;
      bounds = bento.getBoundingClientRect();
      rects = cells.map(c => c.getBoundingClientRect());
    };

    const startWave = (x, y, duration) => {
      if (reduced || !bounds) return;
      wave.x = x;
      wave.y = y;
      wave.t = 0;
      wave.duration = duration;
      wave.reach =
        Math.max(
          Math.hypot(x - bounds.left, y - bounds.top),
          Math.hypot(x - bounds.right, y - bounds.top),
          Math.hypot(x - bounds.left, y - bounds.bottom),
          Math.hypot(x - bounds.right, y - bounds.bottom)
        ) + 140;
    };

    const stepFrame = now => {
      raf = 0;
      const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
      lastTime = now;
      if (dirty) measure();
      if (!bounds) return;

      let busy = false;
      const margin = 160;
      const nearTarget =
        !reduced &&
        pointer.inside &&
        pointer.x > bounds.left - margin &&
        pointer.x < bounds.right + margin &&
        pointer.y > bounds.top - margin &&
        pointer.y < bounds.bottom + margin
          ? 1
          : 0;

      if (!light.ready && nearTarget) {
        light.x = pointer.x;
        light.y = pointer.y;
        light.ready = true;
      }

      const follow = 1 - Math.exp(-dt / 0.048);
      light.x += (pointer.x - light.x) * follow;
      light.y += (pointer.y - light.y) * follow;

      const fade = 1 - Math.exp(-dt / (nearTarget > light.near ? 0.11 : 0.22));
      light.near += (nearTarget - light.near) * fade;
      if (Math.abs(nearTarget - light.near) < 0.004) {
        light.near = nearTarget;
      } else {
        busy = true;
      }

      if (nearTarget && Math.abs(pointer.x - light.x) + Math.abs(pointer.y - light.y) > 0.3) {
        busy = true;
      }

      let waveRadius = 0;
      let waveAlpha = 0;
      if (wave.t >= 0 && !reduced) {
        wave.t += dt;
        const progress = Math.min(1, wave.t / wave.duration);
        waveRadius = wave.reach * (1 - Math.pow(1 - progress, 2.2));
        waveAlpha = Math.pow(1 - progress, 1.35);
        if (progress >= 1) {
          wave.t = -1;
          waveAlpha = 0;
        } else {
          busy = true;
        }
      }

      const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / subSteps;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const rect = rects[i];
        const state = states[i];
        if (!card || !rect) continue;

        const lx = light.x - rect.left;
        const ly = light.y - rect.top;
        const px = pointer.x - rect.left;
        const py = pointer.y - rect.top;
        const inside =
          !reduced &&
          pointer.inside &&
          entered &&
          px >= 0 &&
          py >= 0 &&
          px <= rect.width &&
          py <= rect.height;

        if (inside !== state.active) {
          state.active = inside;
          if (inside) {
            card.setAttribute('data-active', '');
            if (TILES[i].onHoverReplay && now - lastFlow[i] > FLOW_COOLDOWN_MS) {
              lastFlow[i] = now;
              TILES[i].onHoverReplay();
            }
          } else {
            card.removeAttribute('data-active');
          }
        }

        const hotTarget = inside ? 1 : 0;
        state.hot += (hotTarget - state.hot) * (1 - Math.exp(-dt / (hotTarget > state.hot ? 0.13 : 0.22)));
        if (Math.abs(hotTarget - state.hot) < 0.004) {
          state.hot = hotTarget;
        } else {
          busy = true;
        }

        const pressTarget = pointer.down === i && !reduced ? 0.985 : 1;
        for (let s = 0; s < subSteps; s++) {
          state.vpress += (420 * (pressTarget - state.press) - 28 * state.vpress) * h;
          state.press += state.vpress * h;
        }
        if (Math.abs(pressTarget - state.press) < 0.0002 && Math.abs(state.vpress) < 0.001) {
          state.press = pressTarget;
          state.vpress = 0;
        } else {
          busy = true;
        }

        writeProp(card, state, '--mb-x', `${lx.toFixed(1)}px`);
        writeProp(card, state, '--mb-y', `${ly.toFixed(1)}px`);
        writeProp(card, state, '--mb-near', light.near.toFixed(3));
        writeProp(card, state, '--mb-hot', state.hot.toFixed(3));
        writeProp(card, state, '--mb-press', state.press.toFixed(4));
        writeProp(card, state, '--mb-wx', `${(wave.x - rect.left).toFixed(1)}px`);
        writeProp(card, state, '--mb-wy', `${(wave.y - rect.top).toFixed(1)}px`);
        writeProp(card, state, '--mb-wr', `${waveRadius.toFixed(1)}px`);
        writeProp(card, state, '--mb-wa', waveAlpha.toFixed(3));
      }

      if (busy && visible) {
        raf = requestAnimationFrame(stepFrame);
      }
    };

    const wake = () => {
      if (raf || !visible || reduced) return;
      lastTime = performance.now();
      raf = requestAnimationFrame(stepFrame);
    };

    const findCardIndex = target => {
      if (!(target instanceof Element)) return -1;
      const card = target.closest('.magic-bento__card');
      return card ? cards.indexOf(card) : -1;
    };

    const onPointerMove = ev => {
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      pointer.inside = true;
      wake();
    };

    const onPointerDown = ev => {
      pointer.x = ev.clientX;
      pointer.y = ev.clientY;
      pointer.inside = true;
      pointer.down = findCardIndex(ev.target);
      wake();
    };

    const onPointerRelease = () => {
      if (pointer.down < 0) return;
      pointer.down = -1;
      wake();
    };

    const onPointerOut = ev => {
      if (ev.relatedTarget) return;
      pointer.inside = false;
      pointer.down = -1;
      wake();
    };

    const onClick = ev => {
      const idx = findCardIndex(ev.target);
      if (idx < 0 || reduced) return;
      if (dirty) measure();
      const card = cards[idx];
      if (!card) return;
      if (ev.detail === 0) {
        const r = card.getBoundingClientRect();
        startWave(r.left + r.width * 0.5, r.top + r.height * 0.5, 1.05);
      } else {
        startWave(ev.clientX, ev.clientY, 1.05);
      }
      wake();
    };

    const markDirty = () => {
      dirty = true;
      if (pointer.inside || wave.t >= 0) wake();
    };

    const enterSection = () => {
      if (entered) return;
      entered = true;
      const now = performance.now();
      for (let i = 0; i < lastFlow.length; i++) lastFlow[i] = now;
      cells.forEach((cell, idx) => {
        cell.style.setProperty('--mb-delay', `${idx * STAGGER_MS}ms`);
        cell.setAttribute('data-state', 'in');
      });
      if (dirty) measure();
      introWaveTimer = window.setTimeout(() => {
        if (bounds && !reduced) {
          startWave(bounds.left + 24, bounds.top + 24, 1.55);
          wake();
        }
      }, 220);
      settleDelayTimer = window.setTimeout(() => {
        cells.forEach(c => c.style.setProperty('--mb-delay', '0ms'));
      }, cells.length * STAGGER_MS + 1800);
    };

    let introGate = null;
    if (!reduced && typeof IntersectionObserver !== 'undefined') {
      introGate = new IntersectionObserver(
        (entries, obs) => {
          if (!entries.some(e => e.isIntersecting)) return;
          obs.disconnect();
          enterSection();
        },
        { threshold: 0.05, rootMargin: '60px 0px' }
      );
      introGate.observe(bento);
    } else {
      cells.forEach(cell => {
        cell.style.setProperty('--mb-delay', '0ms');
        cell.setAttribute('data-state', 'in');
      });
    }

    let visObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      visObserver = new IntersectionObserver(entries => {
        visible = entries.some(e => e.isIntersecting);
        if (visible) {
          bento.setAttribute('data-visible', '');
          dirty = true;
          if (pointer.inside) wake();
        } else {
          bento.removeAttribute('data-visible');
          if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          }
        }
      });
      visObserver.observe(bento);
    } else {
      bento.setAttribute('data-visible', '');
    }

    const resizeObserver = new ResizeObserver(() => {
      dirty = true;
      t3.rebuild();
      if (pointer.inside) wake();
    });
    resizeObserver.observe(bento);

    const onMotionPrefChange = ev => {
      reduced = ev.matches;
      if (reduced) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        bento.removeAttribute('data-motion');
        bento.removeAttribute('data-intro');
        cells.forEach(cell => {
          cell.style.setProperty('--mb-delay', '0ms');
          cell.setAttribute('data-state', 'in');
        });
        cards.forEach((card, i) => {
          card.removeAttribute('data-active');
          card.style.setProperty('--mb-press', '1');
          card.style.setProperty('--mb-near', '0');
          card.style.setProperty('--mb-hot', '0');
          card.style.setProperty('--mb-wa', '0');
          states[i].written = Object.create(null);
        });
      } else {
        bento.setAttribute('data-motion', '');
      }
    };

    if (typeof mqReduced.addEventListener === 'function') {
      mqReduced.addEventListener('change', onMotionPrefChange);
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerRelease, { passive: true });
    window.addEventListener('pointercancel', onPointerRelease, { passive: true });
    window.addEventListener('scroll', markDirty, { passive: true, capture: true });
    window.addEventListener('resize', markDirty, { passive: true });
    document.addEventListener('pointerout', onPointerOut);
    bento.addEventListener('click', onClick);

    const destroy = () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(introWaveTimer);
      window.clearTimeout(settleDelayTimer);
      introGate?.disconnect();
      visObserver?.disconnect();
      resizeObserver.disconnect();
      t2.destroy();
      t3.destroy();
      t5.destroy();
      if (typeof mqReduced.removeEventListener === 'function') {
        mqReduced.removeEventListener('change', onMotionPrefChange);
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerRelease);
      window.removeEventListener('pointercancel', onPointerRelease);
      window.removeEventListener('scroll', markDirty, { capture: true });
      window.removeEventListener('resize', markDirty);
      document.removeEventListener('pointerout', onPointerOut);
      bento.removeEventListener('click', onClick);
      delete host._zfMagicBentoDestroy;
    };

    host._zfMagicBentoDestroy = destroy;
    return { root: bento, destroy };
  }

  window.mountZFilmMagicBento = mountZFilmMagicBento;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      mountZFilmMagicBento('#zfMagicBentoRoot');
    });
  } else {
    mountZFilmMagicBento('#zfMagicBentoRoot');
  }
})();
