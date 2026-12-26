/**
 * ZFilm v13.9 — Minimalist Spatial Credentials & FDE Timeline
 * Pure zero-dependency Vanilla ES6 ports of authentic ReactBits components:
 *   1. Architectural Hairline Pedigree (ultra-low text density, zero nested boxes)
 *   2. BounceCards × TiltedCard 240Hz 3D Physical Badge Fan (2 Flagships front-and-center + 3 Stacked peeking behind)
 *   3. Micro/ChapterRail 120-Minute Interactive Scrubbable FDE Enablement Timeline
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-fde-resume-css';

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const prefersReducedMotion = () =>
    Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==================== 5 Official Badges (Slots 1 & 3 = Front Flagships; Slots 0, 2, 4 = Stacked Behind) ==================== */
  const BADGES = [
    {
      slot: 0,
      flagship: false,
      vendor: 'Claude Academy',
      shortLabel: 'Claude Code in Action',
      fullTitle: 'Anthropic Claude Academy · Claude Code in Action',
      dotColor: '#4E8271',
      img: '/assets/claude_cert_code_in_action.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/f759894081001a31f1ee4216099b2050',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026',
      rx: -0.305,
      ry: 12,
      rot: -10.5,
      baseScale: 0.79,
      zBase: 1
    },
    {
      slot: 1,
      flagship: true,
      vendor: 'OpenAI Academy',
      shortLabel: 'Build with AI - Codex',
      fullTitle: 'OpenAI Academy · Pathway Completion: Build with AI - Codex',
      dotColor: '#059669',
      img: '/assets/openai_cert_codex_pathway.webp?v=13.6',
      verifyUrl: 'https://oaiacademy.credential.net/2bcfa356-b3b2-476a-a63d-eb89cf4a7734#acc.rFEzXN2I',
      metaLine: 'Awarded to MARIO ZHAO FAN · Credential ID 205319876 · Issued Dec 25, 2026',
      rx: -0.132,
      ry: 4,
      rot: -3.6,
      baseScale: 1.04,
      zBase: 5
    },
    {
      slot: 2,
      flagship: false,
      vendor: 'Claude Academy',
      shortLabel: 'AI Fluency for Builders',
      fullTitle: 'Anthropic Claude Academy · AI Fluency for Builders',
      dotColor: '#C46647',
      img: '/assets/claude_cert_builders.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/717fc9cb6a0b1489d878f99c3c3abe79',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026',
      rx: 0,
      ry: -24,
      rot: 1.1,
      baseScale: 0.79,
      zBase: 2
    },
    {
      slot: 3,
      flagship: true,
      vendor: 'Claude Academy',
      shortLabel: 'Building with the Claude API',
      fullTitle: 'Anthropic Claude Academy · Building with the Claude API',
      dotColor: '#D97757',
      img: '/assets/claude_cert_claude_api.webp?v=13.8',
      verifyUrl: 'https://academy.claude.com/verify/791cd3a8c5a68622d07012127c60bb0d',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 27, 2026',
      rx: 0.132,
      ry: 4,
      rot: 3.6,
      baseScale: 1.04,
      zBase: 4
    },
    {
      slot: 4,
      flagship: false,
      vendor: 'Claude Academy',
      shortLabel: 'AI Fluency · Creative Work',
      fullTitle: 'Anthropic Claude Academy · AI Fluency for Creative Work',
      dotColor: '#6C69A8',
      img: '/assets/claude_cert_creative.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/3968cd86c8a12ec877380b5e2b9d56b8',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026',
      rx: 0.305,
      ry: 12,
      rot: 10.5,
      baseScale: 0.79,
      zBase: 1
    }
  ];

  /* ==================== 120-Minute FDE ChapterRail Timeline (Concise, Zero Wall-of-Text) ==================== */
  const FDE_CHAPTERS = [
    {
      start: 0,
      span: 25,
      code: '01',
      title: '网络基建与跨端落盘',
      stack: 'TUN 分流 · DNS/WebRTC 防漏 · Codex / Claude / 豆包',
      gate: '真实写入《00_环境检查.md》',
      prompt: '我使用【客户端名称与版本】，项目目录是【本地工程路径】。先核验本次能否实际读取和写入该目录；能写入时保存 00_环境检查.md 并返回真实路径，本轮只做环境检查。'
    },
    {
      start: 25,
      span: 20,
      code: '02',
      title: '九目录架构与双规则',
      stack: '00_总目录索引 · 总规则 + 三选一光影运镜基线',
      gate: '《片名_接续.md》跨窗零失忆',
      prompt: '使用 Seedance 导演工作流（director-seedance-prompt）。采用剧本【版本路径】，主基线【对白/电影叙事/女频-光影运镜规则.md】，画幅【9:16/16:9】，生成《项目光影运镜规则.md》。'
    },
    {
      start: 45,
      span: 20,
      code: '03',
      title: '算力控本与 A→B 锁景',
      stack: '文生优先（省 60% 盲抽） · 真实 A 图反推同空间 B 图',
      gate: '面部 / 姿态 / 空间参考解耦',
      prompt: '按已采用规则准备生图方案。严守“文生优先 → 跨段复用才生图 → 反打复用才补 B”：依据已确认的真实 A 图门窗与主光方向分步约束同空间 B 图。'
    },
    {
      start: 65,
      span: 35,
      code: '04',
      title: '两段一交付与单变量窄修',
      stack: '编剧 × 导演双 Skill · 独立五栏 .md · 五要素锁死保护项',
      gate: '只改目标镜头，零误伤已过审戏',
      prompt: '以【第 02 段采用稿】为基线，只修 CUT 2 机位推进；原逐字台词、站位、主光与段尾终态严格锁定不变，另存修订版当段 .md 并更新台账。'
    },
    {
      start: 100,
      span: 20,
      code: '05',
      title: '飞书四表与剪辑并行',
      stack: '1 Base × 4 逻辑表同源 · 新建修订留旧片 · 读回校验',
      gate: '每 2 段即时移交后期粗剪',
      prompt: '将本批已验收采用稿与新增资产增量同步至项目飞书 Base（复用同一项目 ID），内容换版新建修订记录并保留历史视频关联，上传后执行云端读回核验。'
    }
  ];
  const TOTAL_MIN = 120;

  function fmtMin(m) {
    const v = Math.round(clamp(m, 0, TOTAL_MIN));
    const hh = Math.floor(v / 60);
    const mm = String(v % 60).padStart(2, '0');
    return `${hh}:${mm}h`;
  }

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .zff-minimal {
        width: 100%;
        max-width: 100%;
        font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
        color: #111622;
        font-variant-numeric: tabular-nums;
      }
      .zff-minimal *, .zff-minimal *::before, .zff-minimal *::after {
        box-sizing: border-box;
      }

      /* ==================== Zone A: Frameless Split Atrium (Pedigree Hairlines × BounceCards Badge Fan) ==================== */
      .zff-atrium {
        display: grid;
        grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
        gap: 32px;
        align-items: center;
        padding: 6px 0 22px;
      }

      /* Left: Clean Editorial Hairline Ledger (Zero Box Clutter) */
      .zff-ledger {
        display: flex;
        flex-direction: column;
        border-top: 1px solid rgba(15, 23, 42, 0.085);
      }
      .zff-ledger-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 14px;
        padding: 14px 2px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.085);
      }
      .zff-ledger-main {
        min-width: 0;
      }
      .zff-ledger-k {
        font-family: var(--font-mono, monospace);
        font-size: 9.8px;
        font-weight: 650;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        color: #2563EB;
        margin-bottom: 3px;
      }
      .zff-ledger-h {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 17.5px;
        font-weight: 600;
        color: #0F172A;
        line-height: 1.28;
        letter-spacing: -0.015em;
      }
      .zff-ledger-s {
        margin-top: 3px;
        font-size: 12.2px;
        color: #526075;
        line-height: 1.45;
      }
      .zff-ledger-s a {
        color: #2563EB;
        font-weight: 560;
        text-decoration: none;
        margin-left: 4px;
      }
      .zff-ledger-s a:hover {
        text-decoration: underline;
      }
      .zff-ledger-tag {
        font-family: var(--font-mono, monospace);
        font-size: 10.5px;
        font-weight: 600;
        color: #64748B;
        white-space: nowrap;
        flex-shrink: 0;
      }

      /* Right: Authentic ReactBits BounceCards × TiltedCard 5-Badge Physical Fan */
      .zff-fan-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-width: 0;
        user-select: none;
        -webkit-user-select: none;
      }
      .zff-bounce-stage {
        position: relative;
        width: 100%;
        height: 238px;
        perspective: 960px;
        touch-action: pan-y;
        -webkit-tap-highlight-color: transparent;
      }
      .zff-bcard {
        --gx: 50%;
        --gy: 50%;
        --glare: 0;
        position: absolute;
        top: 50%;
        left: 50%;
        width: var(--bc-w, 206px);
        height: var(--bc-h, 152px);
        border-radius: 16px;
        padding: 4.5px;
        background: #FFFFFF;
        box-shadow:
          0 18px 40px -14px rgba(15, 23, 42, 0.22),
          0 3px 8px -2px rgba(15, 23, 42, 0.08),
          0 0 0 1px rgba(15, 23, 42, 0.065);
        cursor: pointer;
        transform-style: preserve-3d;
        will-change: transform;
        outline: none;
        transition: box-shadow 220ms ease;
      }
      .zff-bcard[data-flagship="1"] {
        box-shadow:
          0 24px 48px -14px rgba(15, 23, 42, 0.27),
          0 5px 14px -3px rgba(30, 58, 138, 0.10),
          0 0 0 1px rgba(15, 23, 42, 0.075);
      }
      .zff-bcard[data-active="1"] {
        box-shadow:
          0 30px 60px -14px rgba(30, 58, 138, 0.32),
          0 8px 20px -4px rgba(15, 23, 42, 0.12),
          0 0 0 1.5px rgba(37, 99, 235, 0.36);
      }
      .zff-bcard:focus-visible {
        outline: 2px solid #2563EB;
        outline-offset: 3px;
      }
      .zff-bcard-inner {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 11.5px;
        overflow: hidden;
        background: #F1F5F9;
      }
      .zff-bcard-inner img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        pointer-events: none;
        -webkit-user-drag: none;
      }
      /* ReactBits TiltedCard Specular Softbox Glare */
      .zff-bcard-glare {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: radial-gradient(
          farthest-corner circle at var(--gx) var(--gy),
          rgba(255, 255, 255, calc(var(--glare) * 0.52)) 0%,
          rgba(255, 255, 255, calc(var(--glare) * 0.22)) 32%,
          rgba(255, 255, 255, 0) 68%
        );
        mix-blend-mode: screen;
      }

      /* Whisper-Clean Floating Single-Line Caption Pill Under the Fan */
      .zff-fan-bar {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: center;
        padding: 5.5px 8px 5.5px 13px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.86);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(15, 23, 42, 0.075);
        box-shadow: 0 8px 22px -10px rgba(15, 23, 42, 0.10), inset 0 1px 0 #FFFFFF;
      }
      .zff-fan-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .zff-fan-label {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 13.5px;
        font-weight: 600;
        color: #0F172A;
        white-space: nowrap;
      }
      .zff-fan-dots {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0 4px;
      }
      .zff-fan-idx-dot {
        appearance: none;
        width: 6px;
        height: 6px;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.18);
        cursor: pointer;
        transition: width 180ms cubic-bezier(0.22, 1, 0.36, 1), background 180ms ease;
      }
      .zff-fan-idx-dot[data-on="1"] {
        width: 16px;
        background: #2563EB;
      }
      .zff-mini-btn {
        appearance: none;
        border: 1px solid rgba(15, 23, 42, 0.085);
        background: #FFFFFF;
        color: #1E293B;
        border-radius: 999px;
        padding: 3.5px 10px;
        font-family: inherit;
        font-size: 11.3px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        white-space: nowrap;
        transition: border-color 150ms ease, color 150ms ease, background 150ms ease;
      }
      .zff-mini-btn:hover {
        border-color: rgba(37, 99, 235, 0.32);
        color: #1D4ED8;
        background: #EFF6FF;
      }
      .zff-mini-btn--primary {
        background: #EFF6FF;
        border-color: rgba(37, 99, 235, 0.22);
        color: #1D4ED8;
      }

      /* ==================== Zone B: ReactBits Micro/ChapterRail 120-Minute Scrubbable FDE Bar ==================== */
      .zff-rail-card {
        position: relative;
        border-radius: 22px;
        padding: 16px 20px 15px;
        background: rgba(255, 255, 255, 0.88);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.96);
        box-shadow:
          0 12px 32px -18px rgba(15, 23, 42, 0.065),
          0 0 0 1px rgba(15, 23, 42, 0.05),
          inset 0 1px 0 #FFFFFF;
      }
      .zff-rail-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .zff-rail-caption {
        display: flex;
        align-items: baseline;
        gap: 9px;
        flex-wrap: wrap;
      }
      .zff-rail-num {
        font-family: var(--font-mono, monospace);
        font-size: 11px;
        font-weight: 700;
        color: #2563EB;
        background: #EFF6FF;
        padding: 1.5px 7px;
        border-radius: 6px;
      }
      .zff-rail-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 16.8px;
        font-weight: 600;
        color: #0F172A;
      }
      .zff-rail-tag {
        font-size: 11.6px;
        color: #64748B;
      }
      .zff-rail-clock {
        font-family: var(--font-mono, monospace);
        font-size: 11.5px;
        font-weight: 650;
        color: #0F172A;
      }
      .zff-rail-clock span {
        color: #94A3B8;
        font-weight: 500;
      }

      /* Authentic Segmented ChapterRail Scrubber */
      .zff-crail {
        position: relative;
        padding: 8px 0 10px;
        cursor: pointer;
        touch-action: none;
        outline: none;
      }
      .zff-crail-preview {
        position: absolute;
        bottom: calc(100% + 2px);
        transform: translateX(-50%) translateY(4px) scale(0.96);
        padding: 4px 10px;
        border-radius: 8px;
        background: #0F172A;
        color: #FFFFFF;
        font-size: 11px;
        font-weight: 560;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        box-shadow: 0 8px 20px -6px rgba(15, 23, 42, 0.35);
        transition: opacity 140ms ease, transform 140ms ease;
        z-index: 10;
      }
      .zff-crail[data-peeking="1"] .zff-crail-preview {
        opacity: 1;
        transform: translateX(-50%) translateY(0) scale(1);
      }
      .zff-crail-segs {
        position: relative;
        width: 100%;
        height: 8px;
      }
      .zff-crail-seg {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        height: 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.08);
        overflow: hidden;
        transition: height 140ms ease, background 140ms ease;
      }
      .zff-crail-seg[data-hot="1"] {
        height: 11px;
        background: rgba(37, 99, 235, 0.14);
      }
      .zff-crail-fill {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, #2563EB 0%, #4F46E5 100%);
      }
      .zff-crail-thumb {
        position: absolute;
        top: 50%;
        width: 15px;
        height: 15px;
        margin-left: -7.5px;
        margin-top: -8.5px;
        border-radius: 50%;
        background: #FFFFFF;
        border: 2.5px solid #2563EB;
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
        pointer-events: none;
        transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zff-crail[data-peeking="1"] .zff-crail-thumb {
        transform: scale(1.22);
      }

      /* 5 Clickable Minimalist Chapter Labels + 1-Line Spec Footer */
      .zff-chapter-steps {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 6px;
        margin-top: 2px;
      }
      .zff-cstep-btn {
        appearance: none;
        border: 0;
        background: transparent;
        padding: 4px 6px;
        border-radius: 8px;
        text-align: left;
        font-family: inherit;
        font-size: 11.6px;
        font-weight: 540;
        color: #64748B;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: color 150ms ease, background 150ms ease;
      }
      .zff-cstep-btn:hover {
        color: #0F172A;
        background: rgba(15, 23, 42, 0.035);
      }
      .zff-cstep-btn[data-on="1"] {
        color: #1D4ED8;
        font-weight: 650;
        background: #EFF6FF;
      }

      .zff-rail-foot {
        margin-top: 11px;
        padding-top: 10px;
        border-top: 1px solid rgba(15, 23, 42, 0.065);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 12px;
        color: #475569;
      }
      .zff-rail-chips {
        display: flex;
        align-items: center;
        gap: 8px 16px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .zff-rail-chip strong {
        color: #0F172A;
        font-weight: 620;
      }

      /* Full-Resolution Lightbox Modal */
      .zff-cert-modal {
        position: fixed;
        inset: 0;
        z-index: 1200;
        background: rgba(15, 23, 42, 0.54);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .zff-cert-modal.is-open {
        display: flex;
      }
      .zff-cert-dialog {
        width: min(760px, 100%);
        background: #FFFFFF;
        border-radius: 22px;
        padding: 16px 18px 15px;
        box-shadow: 0 28px 70px rgba(15, 23, 42, 0.30), 0 0 0 1px rgba(255, 255, 255, 0.92);
      }
      .zff-cert-dialog-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 11px;
      }
      .zff-cert-dialog-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 16.5px;
        font-weight: 600;
        color: #0F172A;
        margin: 0;
      }
      .zff-modal-nav {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .zff-modal-idx {
        font-family: var(--font-mono, monospace);
        font-size: 11px;
        font-weight: 650;
        color: #475569;
        min-width: 44px;
        text-align: center;
      }
      .zff-cert-dialog-frame {
        width: 100%;
        border-radius: 14px;
        overflow: hidden;
        background: #F1F5F9;
        border: 1px solid rgba(15, 23, 42, 0.08);
      }
      .zff-cert-dialog-frame img {
        width: 100%;
        height: auto;
        max-height: 68vh;
        object-fit: contain;
        display: block;
      }
      .zff-cert-dialog-foot {
        margin-top: 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 12px;
        color: #475569;
      }

      @media (max-width: 1060px) {
        .zff-atrium {
          grid-template-columns: minmax(0, 1fr);
          gap: 18px;
        }
      }
      @media (max-width: 720px) {
        .zff-bounce-stage {
          height: 196px;
        }
        .zff-chapter-steps {
          display: flex;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .zff-chapter-steps::-webkit-scrollbar {
          display: none;
        }
        .zff-cstep-btn {
          flex-shrink: 0;
        }
        .zff-rail-card {
          padding: 14px 14px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .zff-minimal * {
          transition: none !important;
          animation: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== Mount Component ==================== */
  function mountZFilmFdeResume(rootSelector = '#zfFdeResumeRoot') {
    if (typeof document === 'undefined') return null;
    injectStyles();
    const root = typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;
    if (!root) return null;

    if (typeof root.__zfFdeCleanup === 'function') {
      root.__zfFdeCleanup();
    }

    let focusedBadgeIdx = 1; // Default highlight: OpenAI Codex (#01 Flagship)
    let hoveredBadgeIdx = -1;
    let modalBadgeIdx = 1;
    let scrubMinutes = 12; // Inside Chapter 01 (0..25m)
    let peekMinutes = null;

    root.innerHTML = `
      <div class="zff-minimal">
        <!-- Zone A: Minimalist Editorial Hairlines × ReactBits BounceCards 5-Badge Fan -->
        <div class="zff-atrium">
          <div class="zff-ledger">
            <div class="zff-ledger-row">
              <div class="zff-ledger-main">
                <div class="zff-ledger-k">01 · Academic &amp; Engineering</div>
                <div class="zff-ledger-h">福建师范大学 · 数字媒体技术（本科）</div>
                <div class="zff-ledger-s">精通软件工程与网络工程 · 独立架构 ZFilm 多模系统与 18 套开源 Skill</div>
              </div>
              <span class="zff-ledger-tag">SE × NE</span>
            </div>

            <div class="zff-ledger-row">
              <div class="zff-ledger-main">
                <div class="zff-ledger-k">02 · Venture &amp; Film Roots</div>
                <div class="zff-ledger-h">福州首张外籍创业签 · 蚍蜉片场联合创始人</div>
                <div class="zff-ledger-s">《中国日报》/央广网报道 · 腾讯/莉莉丝等早期实拍履历<a href="https://www.xinpianchang.com/u11257154" target="_blank" rel="noopener noreferrer">新片场存证 ↗</a></div>
              </div>
              <span class="zff-ledger-tag">2018–2026</span>
            </div>

            <div class="zff-ledger-row">
              <div class="zff-ledger-main">
                <div class="zff-ledger-k">03 · Dual-Certified FDE</div>
                <div class="zff-ledger-h">OpenAI Codex &amp; Claude API 双认证 · FDE 架构师</div>
                <div class="zff-ledger-s">企业驻场网络分流、跨端 Agent 落盘与飞书 1-Base 四表工业化量产</div>
              </div>
              <span class="zff-ledger-tag">5 Badges</span>
            </div>
          </div>

          <!-- Right: Pure Physical BounceCards × TiltedCard 5-Badge Stage (Zero Table Borders!) -->
          <div class="zff-fan-col">
            <div class="zff-bounce-stage" data-ref="bounceStage" role="region" aria-label="OpenAI 与 Claude 官方认证徽章扇形展台">
              ${BADGES.map((b, i) => `
                <div
                  class="zff-bcard"
                  data-bcard="${i}"
                  data-flagship="${b.flagship ? '1' : '0'}"
                  role="button"
                  tabindex="0"
                  aria-label="${esc(b.fullTitle)} — 点击查看高清证书原件"
                  style="z-index:${b.zBase};"
                >
                  <div class="zff-bcard-inner">
                    <img src="${esc(b.img)}" width="400" height="300" loading="eager" decoding="async" alt="${esc(b.fullTitle)}" draggable="false" />
                    <span class="zff-bcard-glare" aria-hidden="true"></span>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="zff-fan-bar">
              <span class="zff-fan-dot" data-ref="fanDot"></span>
              <span class="zff-fan-label" data-ref="fanLabel"></span>
              <div class="zff-fan-dots" role="tablist" aria-label="切换 5 枚官方认证徽章">
                ${BADGES.map((b, i) => `
                  <button type="button" class="zff-fan-idx-dot" data-pick-badge="${i}" data-on="${i === focusedBadgeIdx ? '1' : '0'}" aria-label="${esc(b.shortLabel)}"></button>
                `).join('')}
              </div>
              <button type="button" class="zff-mini-btn" data-open-active-cert="1">原件</button>
              <a class="zff-mini-btn zff-mini-btn--primary" data-ref="fanVerify" href="#" target="_blank" rel="noopener noreferrer">验真 ↗</a>
            </div>
          </div>
        </div>

        <!-- Zone B: ReactBits Micro/ChapterRail 120-Minute Scrubbable Enterprise AI Enablement Bar -->
        <div class="zff-rail-card">
          <div class="zff-rail-top">
            <div class="zff-rail-caption">
              <span class="zff-rail-num" data-ref="chCode">STAGE 01</span>
              <span class="zff-rail-title" data-ref="chTitle">网络基建与跨端落盘</span>
              <span class="zff-rail-tag">FDE 120 分钟企业驻场 AI 视频实训时间轴（拖动或点选节点）</span>
            </div>
            <div class="zff-rail-clock"><strong data-ref="chNow">0:12h</strong> <span>/ 2:00h SOP</span></div>
          </div>

          <div class="zff-crail" data-ref="chapterRail" role="slider" tabindex="0" aria-label="企业 AI 实训 120 分钟五阶段进度条" aria-valuemin="0" aria-valuemax="120" aria-valuenow="12">
            <div class="zff-crail-preview" data-ref="railPreview">01 · 网络基建与跨端落盘</div>
            <div class="zff-crail-segs">
              ${FDE_CHAPTERS.map((ch, idx) => {
                const leftPct = (ch.start / TOTAL_MIN) * 100;
                const widthPct = (ch.span / TOTAL_MIN) * 100;
                const insetL = idx === 0 ? 0 : 2.5;
                const insetR = idx === FDE_CHAPTERS.length - 1 ? 0 : 2.5;
                return `
                  <span
                    class="zff-crail-seg"
                    data-ch-seg="${idx}"
                    style="left:calc(${leftPct}% + ${insetL}px);width:calc(${widthPct}% - ${insetL + insetR}px);"
                  >
                    <span class="zff-crail-fill" data-ch-fill="${idx}" style="width:0%;"></span>
                  </span>
                `;
              }).join('')}
            </div>
            <span class="zff-crail-thumb" data-ref="railThumb" style="left:10%;"></span>
          </div>

          <div class="zff-chapter-steps">
            ${FDE_CHAPTERS.map((ch, idx) => `
              <button type="button" class="zff-cstep-btn" data-ch-jump="${idx}" data-on="${idx === 0 ? '1' : '0'}">${esc(ch.code)} · ${esc(ch.title)} (${ch.span}m)</button>
            `).join('')}
          </div>

          <div class="zff-rail-foot">
            <div class="zff-rail-chips">
              <span class="zff-rail-chip"><strong>架构：</strong><span data-ref="chStack"></span></span>
              <span class="zff-rail-chip"><strong>门禁：</strong><span data-ref="chGate"></span></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" class="zff-mini-btn zff-mini-btn--primary" data-copy-ch-prompt="1">复制本阶带教口令</button>
              <a class="zff-mini-btn" href="#contact">预约内训 / FDE ↗</a>
            </div>
          </div>
        </div>

        <!-- Lightbox Modal for Full-Resolution Official Certificate Inspection -->
        <div class="zff-cert-modal" data-ref="certModal" role="dialog" aria-modal="true" aria-label="官方认证证书原件预览">
          <div class="zff-cert-dialog">
            <div class="zff-cert-dialog-top">
              <h4 class="zff-cert-dialog-title" data-ref="certModalTitle">Official Credential</h4>
              <div class="zff-modal-nav">
                <button type="button" class="zff-mini-btn" data-modal-step="-1" aria-label="上一张证书">←</button>
                <span class="zff-modal-idx" data-ref="certModalIdx">01 / 05</span>
                <button type="button" class="zff-mini-btn" data-modal-step="1" aria-label="下一张证书">→</button>
                <button type="button" class="zff-mini-btn" data-close-cert="1">关闭 ESC</button>
              </div>
            </div>
            <div class="zff-cert-dialog-frame">
              <img data-ref="certModalImg" src="" alt="Official Certificate" />
            </div>
            <div class="zff-cert-dialog-foot">
              <span data-ref="certModalMeta"></span>
              <a class="pill-btn primary nav-cta" data-ref="certModalVerify" href="#" target="_blank" rel="noopener noreferrer">
                <span>前往官网实时验真 ↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    const refs = {
      bounceStage: root.querySelector('[data-ref="bounceStage"]'),
      bcardEls: Array.from(root.querySelectorAll('[data-bcard]')),
      fanDot: root.querySelector('[data-ref="fanDot"]'),
      fanLabel: root.querySelector('[data-ref="fanLabel"]'),
      fanVerify: root.querySelector('[data-ref="fanVerify"]'),
      idxDots: Array.from(root.querySelectorAll('[data-pick-badge]')),
      chapterRail: root.querySelector('[data-ref="chapterRail"]'),
      railPreview: root.querySelector('[data-ref="railPreview"]'),
      railThumb: root.querySelector('[data-ref="railThumb"]'),
      segEls: Array.from(root.querySelectorAll('[data-ch-seg]')),
      fillEls: Array.from(root.querySelectorAll('[data-ch-fill]')),
      jumpBtns: Array.from(root.querySelectorAll('[data-ch-jump]')),
      chCode: root.querySelector('[data-ref="chCode"]'),
      chTitle: root.querySelector('[data-ref="chTitle"]'),
      chNow: root.querySelector('[data-ref="chNow"]'),
      chStack: root.querySelector('[data-ref="chStack"]'),
      chGate: root.querySelector('[data-ref="chGate"]'),
      certModal: root.querySelector('[data-ref="certModal"]'),
      certModalTitle: root.querySelector('[data-ref="certModalTitle"]'),
      certModalIdx: root.querySelector('[data-ref="certModalIdx"]'),
      certModalImg: root.querySelector('[data-ref="certModalImg"]'),
      certModalMeta: root.querySelector('[data-ref="certModalMeta"]'),
      certModalVerify: root.querySelector('[data-ref="certModalVerify"]')
    };

    /* ==================== 1. Authentic BounceCards × TiltedCard 240Hz Physics Engine ==================== */
    let stageW = Math.max(300, refs.bounceStage.clientWidth || 620);
    let cardW = 204;
    let cardH = 150;
    let pushDist = 56;

    const measureStage = () => {
      stageW = Math.max(290, refs.bounceStage.clientWidth || 620);
      const compact = stageW < 460;
      cardW = compact ? Math.round(clamp(stageW * 0.44, 138, 168)) : Math.round(clamp(stageW * 0.315, 176, 216));
      cardH = Math.round(cardW * 0.742);
      pushDist = compact ? 34 : 58;
      refs.bounceStage.style.setProperty('--bc-w', `${cardW}px`);
      refs.bounceStage.style.setProperty('--bc-h', `${cardH}px`);
    };
    measureStage();

    const pointer = { nx: 0, ny: 0, inside: false };
    const bodies = BADGES.map((b) => ({
      x: b.rx * stageW,
      y: b.ry,
      rot: b.rot,
      scale: prefersReducedMotion() ? b.baseScale : 0.2,
      tiltX: 0,
      tiltY: 0,
      vx: 0,
      vy: 0,
      vr: 0,
      vs: 0,
      vtx: 0,
      vty: 0
    }));

    const syncFanCaption = () => {
      const idx = hoveredBadgeIdx >= 0 ? hoveredBadgeIdx : focusedBadgeIdx;
      const b = BADGES[clamp(idx, 0, BADGES.length - 1)];
      refs.fanDot.style.background = b.dotColor;
      refs.fanDot.style.boxShadow = `0 0 0 3px ${b.dotColor}26`;
      refs.fanLabel.textContent = `${b.vendor} · ${b.shortLabel}`;
      refs.fanVerify.href = b.verifyUrl;
      refs.idxDots.forEach((d, i) => d.setAttribute('data-on', i === idx ? '1' : '0'));
    };
    syncFanCaption();

    const springStep = (val, vel, target, stiffness, damping, dt) => {
      const nextVel = vel + ((target - val) * stiffness - vel * damping) * dt;
      return [val + nextVel * dt, nextVel];
    };

    let fanRaf = 0;
    let lastTs = performance.now();
    let alive = true;

    const tickFan = (now) => {
      fanRaf = 0;
      if (!alive) return;
      const reduce = prefersReducedMotion();
      const dt = Math.min(1 / 30, Math.max(1 / 240, (now - lastTs) / 1000));
      lastTs = now;

      const substeps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / substeps;
      const moveK = 210;
      const moveD = 2 * (reduce ? 1 : 0.74) * Math.sqrt(moveK);
      const popK = 185;
      const popD = 2 * (reduce ? 1 : 0.54) * Math.sqrt(popK);
      const tiltK = 165;
      const tiltD = 2 * 0.82 * Math.sqrt(tiltK);

      const activeHover = hoveredBadgeIdx;
      let energy = 0;

      for (let i = 0; i < BADGES.length; i++) {
        const spec = BADGES[i];
        const body = bodies[i];
        const el = refs.bcardEls[i];
        if (!el) continue;

        let tx = spec.rx * stageW;
        let ty = spec.ry;
        let trot = spec.rot;
        let tscale = spec.baseScale;
        let tTiltX = 0;
        let tTiltY = 0;

        if (activeHover >= 0) {
          if (i === activeHover) {
            ty = spec.ry - 10;
            trot = 0;
            tscale = spec.flagship ? 1.11 : 1.06;
            if (pointer.inside && !reduce) {
              tTiltX = -pointer.ny * 10.5;
              tTiltY = pointer.nx * 10.5;
            }
          } else {
            const dir = i < activeHover ? -1 : 1;
            const distFactor = Math.abs(i - activeHover) === 1 ? 1 : 0.62;
            tx += dir * pushDist * distFactor;
          }
        } else if (i === focusedBadgeIdx && !spec.flagship) {
          // If user tapped a secondary dot on mobile/bar, bring that badge forward cleanly
          ty = -6;
          trot = 0;
          tscale = 1.04;
        }

        if (reduce) {
          body.x = tx; body.y = ty; body.rot = trot; body.scale = tscale;
          body.tiltX = 0; body.tiltY = 0;
          body.vx = body.vy = body.vr = body.vs = body.vtx = body.vty = 0;
        } else {
          for (let k = 0; k < substeps; k++) {
            [body.x, body.vx] = springStep(body.x, body.vx, tx, moveK, moveD, h);
            [body.y, body.vy] = springStep(body.y, body.vy, ty, moveK, moveD, h);
            [body.rot, body.vr] = springStep(body.rot, body.vr, trot, moveK, moveD, h);
            [body.scale, body.vs] = springStep(body.scale, body.vs, tscale, popK, popD, h);
            [body.tiltX, body.vtx] = springStep(body.tiltX, body.vtx, tTiltX, tiltK, tiltD, h);
            [body.tiltY, body.vty] = springStep(body.tiltY, body.vty, tTiltY, tiltK, tiltD, h);
          }
        }

        energy +=
          Math.abs(body.vx) + Math.abs(body.vy) + Math.abs(body.vr) +
          Math.abs(body.vs) * 90 + Math.abs(body.vtx) + Math.abs(body.vty) +
          Math.abs(tx - body.x) + Math.abs(ty - body.y) +
          Math.abs(trot - body.rot) + Math.abs(tscale - body.scale) * 90;

        const isTop = (activeHover >= 0 && i === activeHover) || (activeHover < 0 && i === focusedBadgeIdx && !spec.flagship);
        el.style.zIndex = isTop ? '12' : String(spec.zBase);
        el.setAttribute('data-active', isTop ? '1' : '0');
        el.style.transform =
          `translate(-50%, -50%) translate3d(${body.x.toFixed(2)}px, ${body.y.toFixed(2)}px, 0) ` +
          `rotate(${body.rot.toFixed(2)}deg) rotateX(${body.tiltX.toFixed(2)}deg) rotateY(${body.tiltY.toFixed(2)}deg) ` +
          `scale(${Math.max(0.1, body.scale).toFixed(4)})`;

        if (isTop && pointer.inside) {
          el.style.setProperty('--gx', `${(50 + pointer.nx * 42).toFixed(1)}%`);
          el.style.setProperty('--gy', `${(50 - pointer.ny * 42).toFixed(1)}%`);
          el.style.setProperty('--glare', '0.9');
        } else {
          el.style.setProperty('--glare', '0');
        }
      }

      if (energy > 0.025) {
        fanRaf = window.requestAnimationFrame(tickFan);
      }
    };

    const wakeFan = () => {
      if (fanRaf || !alive) return;
      lastTs = performance.now();
      fanRaf = window.requestAnimationFrame(tickFan);
    };

    // Authentic BounceCards center-proximity picker with 7px hysteresis (zero expanded-card cursor hogging!)
    const pickBadgeAt = (clientX, clientY) => {
      const rect = refs.bounceStage.getBoundingClientRect();
      const px = clientX - rect.left - rect.width / 2;
      const py = clientY - rect.top - rect.height / 2;
      if (Math.abs(py) > cardH * 0.68 || Math.abs(px) > stageW * 0.49) return -1;

      const scoreOf = (idx) => {
        const s = BADGES[idx];
        const sx = s.rx * stageW;
        const sy = s.ry;
        return Math.hypot(px - sx, (py - sy) * 1.28) - (s.flagship ? 7 : 0);
      };

      let best = -1;
      let bestScore = Infinity;
      for (let i = 0; i < BADGES.length; i++) {
        const sc = scoreOf(i);
        if (sc < bestScore) {
          bestScore = sc;
          best = i;
        }
      }
      if (best < 0 || bestScore > cardW * 0.62) return -1;
      if (hoveredBadgeIdx >= 0 && best !== hoveredBadgeIdx) {
        const curScore = scoreOf(hoveredBadgeIdx);
        if (curScore - bestScore < 7) return hoveredBadgeIdx;
      }
      return best;
    };

    const onStagePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const idx = pickBadgeAt(e.clientX, e.clientY);
      if (idx >= 0) {
        const r = refs.bcardEls[idx].getBoundingClientRect();
        pointer.nx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
        pointer.ny = clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1, 1);
        pointer.inside = true;
      } else {
        pointer.inside = false;
      }
      if (idx !== hoveredBadgeIdx) {
        hoveredBadgeIdx = idx;
        if (idx >= 0) focusedBadgeIdx = idx;
        syncFanCaption();
      }
      wakeFan();
    };

    const onStagePointerLeave = () => {
      pointer.inside = false;
      if (hoveredBadgeIdx !== -1) {
        hoveredBadgeIdx = -1;
        // Restore flagship focus if resting
        if (!BADGES[focusedBadgeIdx]?.flagship) focusedBadgeIdx = 1;
        syncFanCaption();
        wakeFan();
      }
    };

    refs.bounceStage.addEventListener('pointermove', onStagePointerMove);
    refs.bounceStage.addEventListener('pointerleave', onStagePointerLeave);

    let stageRo = null;
    if (typeof ResizeObserver === 'function') {
      stageRo = new ResizeObserver(() => {
        measureStage();
        wakeFan();
      });
      stageRo.observe(refs.bounceStage);
    }

    /* ==================== 2. Authentic ReactBits Micro/ChapterRail Engine ==================== */
    const chapterAt = (minVal) =>
      FDE_CHAPTERS.reduce((acc, ch, i) => (ch.start <= minVal ? i : acc), 0);

    const renderChapterRail = () => {
      const idx = chapterAt(scrubMinutes);
      const ch = FDE_CHAPTERS[idx];
      const peekIdx = peekMinutes !== null ? chapterAt(peekMinutes) : -1;

      refs.chCode.textContent = `STAGE ${ch.code}`;
      refs.chTitle.textContent = ch.title;
      refs.chNow.textContent = fmtMin(scrubMinutes);
      refs.chStack.textContent = ch.stack;
      refs.chGate.textContent = ch.gate;
      refs.chapterRail.setAttribute('aria-valuenow', String(Math.round(scrubMinutes)));

      const pct = clamp((scrubMinutes / TOTAL_MIN) * 100, 0, 100);
      refs.railThumb.style.left = `${pct.toFixed(2)}%`;

      FDE_CHAPTERS.forEach((part, i) => {
        const ratio = clamp((scrubMinutes - part.start) / part.span, 0, 1);
        if (refs.fillEls[i]) refs.fillEls[i].style.width = `${(ratio * 100).toFixed(1)}%`;
        if (refs.segEls[i]) refs.segEls[i].setAttribute('data-hot', peekIdx === i ? '1' : '0');
        if (refs.jumpBtns[i]) refs.jumpBtns[i].setAttribute('data-on', idx === i ? '1' : '0');
      });

      if (peekMinutes !== null) {
        const pCh = FDE_CHAPTERS[peekIdx];
        const pPct = clamp((peekMinutes / TOTAL_MIN) * 100, 8, 92);
        refs.railPreview.style.left = `${pPct.toFixed(2)}%`;
        refs.railPreview.textContent = `${pCh.code} · ${pCh.title} · ${fmtMin(peekMinutes)}`;
        refs.chapterRail.setAttribute('data-peeking', '1');
      } else {
        refs.chapterRail.setAttribute('data-peeking', '0');
      }
    };
    renderChapterRail();

    let railDragId = null;
    const locateMinutes = (e) => {
      const r = refs.chapterRail.getBoundingClientRect();
      const raw = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * TOTAL_MIN;
      const snapHit = FDE_CHAPTERS.find((c) => Math.abs(raw - c.start) < 2.2);
      return snapHit ? snapHit.start + 0.5 : raw;
    };

    refs.chapterRail.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      railDragId = e.pointerId;
      try { refs.chapterRail.setPointerCapture(e.pointerId); } catch {}
      const m = locateMinutes(e);
      scrubMinutes = m;
      peekMinutes = m;
      renderChapterRail();
    });
    refs.chapterRail.addEventListener('pointermove', (e) => {
      const m = locateMinutes(e);
      if (e.pointerType !== 'touch' || railDragId === e.pointerId) {
        peekMinutes = m;
      }
      if (railDragId === e.pointerId) {
        scrubMinutes = m;
      }
      renderChapterRail();
    });
    refs.chapterRail.addEventListener('pointerleave', () => {
      if (railDragId === null) {
        peekMinutes = null;
        renderChapterRail();
      }
    });
    const endRailDrag = (e) => {
      if (railDragId !== e.pointerId) return;
      railDragId = null;
      if (e.pointerType !== 'mouse') peekMinutes = null;
      renderChapterRail();
    };
    refs.chapterRail.addEventListener('pointerup', endRailDrag);
    refs.chapterRail.addEventListener('pointercancel', endRailDrag);
    refs.chapterRail.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        scrubMinutes = clamp(scrubMinutes + 10, 0, TOTAL_MIN);
        renderChapterRail();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        scrubMinutes = clamp(scrubMinutes - 10, 0, TOTAL_MIN);
        renderChapterRail();
      }
    });

    /* ==================== 3. Lightbox Modal & Delegated Actions ==================== */
    function openCertModal(idx) {
      const total = BADGES.length;
      const norm = ((idx % total) + total) % total;
      modalBadgeIdx = norm;
      const b = BADGES[norm];
      refs.certModalTitle.textContent = b.fullTitle;
      refs.certModalIdx.textContent = `${String(norm + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      refs.certModalImg.src = b.img;
      refs.certModalImg.alt = b.fullTitle;
      refs.certModalMeta.textContent = b.metaLine;
      refs.certModalVerify.href = b.verifyUrl;
      refs.certModal.classList.add('is-open');
    }
    function closeCertModal() {
      refs.certModal.classList.remove('is-open');
    }
    window.zfOpenCertModal = openCertModal;

    root.addEventListener('click', (e) => {
      if (e.target === refs.certModal) {
        closeCertModal();
        return;
      }
      const cardEl = e.target.closest('[data-bcard]');
      if (cardEl && root.contains(cardEl)) {
        const picked = e.clientX ? pickBadgeAt(e.clientX, e.clientY) : -1;
        const idx = picked >= 0 ? picked : Number(cardEl.getAttribute('data-bcard'));
        focusedBadgeIdx = idx;
        if (!prefersReducedMotion() && bodies[idx]) bodies[idx].vs -= 1.85;
        syncFanCaption();
        wakeFan();
        openCertModal(idx);
        return;
      }

      const btn = e.target.closest('button');
      if (!btn || !root.contains(btn)) return;

      if (btn.dataset.pickBadge !== undefined) {
        focusedBadgeIdx = Number(btn.dataset.pickBadge);
        hoveredBadgeIdx = -1;
        syncFanCaption();
        wakeFan();
        return;
      }
      if (btn.dataset.openActiveCert) {
        openCertModal(hoveredBadgeIdx >= 0 ? hoveredBadgeIdx : focusedBadgeIdx);
        return;
      }
      if (btn.dataset.closeCert) {
        closeCertModal();
        return;
      }
      if (btn.dataset.modalStep) {
        openCertModal(modalBadgeIdx + Number(btn.dataset.modalStep));
        return;
      }
      if (btn.dataset.chJump !== undefined) {
        const cIdx = clamp(Number(btn.dataset.chJump), 0, FDE_CHAPTERS.length - 1);
        scrubMinutes = FDE_CHAPTERS[cIdx].start + FDE_CHAPTERS[cIdx].span * 0.45;
        renderChapterRail();
        return;
      }
      if (btn.dataset.copyChPrompt) {
        const ch = FDE_CHAPTERS[chapterAt(scrubMinutes)];
        if (typeof window.zfCopyText === 'function') {
          window.zfCopyText(ch.prompt, btn);
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ch.prompt).catch(() => {});
        }
        const orig = btn.textContent;
        btn.textContent = '已复制 ✓';
        setTimeout(() => { btn.textContent = orig; }, 1400);
      }
    });

    const onKeyDown = (e) => {
      if (!refs.certModal.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeCertModal();
      else if (e.key === 'ArrowRight') { e.preventDefault(); openCertModal(modalBadgeIdx + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); openCertModal(modalBadgeIdx - 1); }
    };
    document.addEventListener('keydown', onKeyDown);

    wakeFan();

    root.__zfFdeCleanup = () => {
      alive = false;
      window.cancelAnimationFrame(fanRaf);
      if (stageRo) stageRo.disconnect();
      document.removeEventListener('keydown', onKeyDown);
    };

    return { root };
  }

  window.mountZFilmFdeResume = mountZFilmFdeResume;

  function autoMount() {
    if (typeof document !== 'undefined' && document.querySelector('#zfFdeResumeRoot')) {
      mountZFilmFdeResume('#zfFdeResumeRoot');
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount, { once: true });
    } else {
      autoMount();
    }
  }
})();
