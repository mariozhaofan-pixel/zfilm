/**
 * ZFilm v13.0 — Hero Interactive Stage (Daylight Porcelain Edition)
 * Pure zero-dependency Vanilla ES6 port of ReactBits:
 *   1. RubberSegment (#zfHeroLensSegment -> #heroLensNote + 3D Deck lens routing)
 *   2. CardSwap 3D Perspective Studio Deck (#zfHeroDeckRoot, 240Hz 5-axis spring integrator)
 *   3. ReflectiveCard-inspired Anodized Silver-Porcelain Director Studio Pass (Card 0)
 *
 * Hard Invariants:
 *   - Single injected <style id="zf-rb-v13-hero-deck-css">
 *   - Crisp opaque Daylight Porcelain surfaces (zero blur compositing at rest or in motion)
 *   - Demand-driven 240Hz spring loops that stop requestAnimationFrame (raf = 0) at rest
 *   - ResizeObserver responsive auto-scale with zero horizontal overflow (360px..1440px+)
 *   - Full prefers-reduced-motion: reduce compliance
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-hero-deck-css';
  const TAU = Math.PI * 2;
  const STEP = 1 / 240;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ==================== Datasets (100% Verbatim Contract) ==================== */

  const HERO_LENSES = [
    {
      value: 'director',
      label: 'AIGC 导演与创业',
      cardIndex: 0,
      note: '抖音原创 AI 剧集《阿辉·哑月》单集破 1,026 万播放（138.9 万获赞）；OpenAI Codex 与 Anthropic Claude API 双核心官方认证工程师（5 项权威认证），福建师范大学数字媒体技术本科（精通软件工程与网络工程），获福州市首张外籍青年创业居留许可，联合创立福州蚍蜉片场。'
    },
    {
      value: 'fde',
      label: 'FDE 企业 AI 赋能',
      cardIndex: 3,
      note: 'OpenAI Codex & Claude 双认证工程师 · 前沿部署工程师（FDE）/ 项目架构师：深入企业一线完成 TUN 网络基建、跨客户端（Codex / Claude Code / WorkBuddy / 豆包 / ZFilm）双 Skill 部署、飞书 1-Base 四表协同与 120 分钟两段式实训量产。'
    },
    {
      value: 'systems',
      label: '多模 Agent 架构',
      cardIndex: 1,
      note: '自研 ZFilm 影视协同工作台：Astra 6.3 × Opus 5.5 联席圆桌、1,366 张导演知识卡、六层 CV 三格角色正面小头自动遮挡与段落 v1→v2 单变量窄修。'
    },
    {
      value: 'opensource',
      label: '19 仓开源矩阵',
      cardIndex: 2,
      note: '将导演试戏、爆款编剧、翻唱乐句拆段、声音导演 MAPLE、.cube 3D LUT 解算与 DNS/WebRTC 防漏验收沉淀为 19 个可独立安装的 GitHub 公开仓库。'
    }
  ];

  const LENS_AURAS = {
    director: {
      c1: 'rgba(165, 204, 255, 0.46)',
      c2: 'rgba(199, 210, 254, 0.22)'
    },
    fde: {
      c1: 'rgba(147, 197, 253, 0.48)',
      c2: 'rgba(165, 180, 252, 0.26)'
    },
    systems: {
      c1: 'rgba(182, 178, 255, 0.44)',
      c2: 'rgba(186, 230, 253, 0.24)'
    },
    opensource: {
      c1: 'rgba(153, 216, 255, 0.46)',
      c2: 'rgba(191, 219, 254, 0.22)'
    }
  };

  const PERSONA_ASSETS = {
    cutoutSrc: '/assets/mario_hero_cutout.webp?v=14.2',
    portraitSrc: '/assets/mario_director_portrait.webp?v=14.1',
    sheetSrc: '/assets/mario_character_sheet.webp?v=14.1'
  };

  /* ==================== Scoped Daylight Porcelain Styles ==================== */

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
/* ==================== Part A: Hero RubberSegment (Daylight Porcelain) ==================== */
#zfHeroLensSegment {
  max-width: 100%;
  min-width: 0;
}

.zf-hero-rs {
  --rs-track: rgba(15, 23, 42, 0.055);
  --rs-thumb: #FFFFFF;
  --rs-ink: #475569;
  --rs-ink-active: #141821;
  --rs-radius: 13px;
  --rs-inset: 3px;
  --rs-thumb-radius: 10px;
  --rs-h: 38px;
  --rs-font: 12.5px;
  --rs-pad: 14px;
  --rs-min: 44px;
  --rs-ease-out: cubic-bezier(0.23, 1, 0.32, 1);

  position: relative;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  max-width: 100%;
  box-sizing: border-box;
  vertical-align: middle;
  padding: var(--rs-inset);
  border-radius: var(--rs-radius);
  background: var(--rs-track);
  box-shadow:
    inset 0 1px 2px rgba(15, 23, 42, 0.055),
    inset 0 0 0 1px rgba(15, 23, 42, 0.068),
    0 1px 0 rgba(255, 255, 255, 0.85);
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', system-ui, sans-serif);
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  isolation: isolate;
}

.zf-hero-rs__shadow-plate {
  position: absolute;
  top: var(--rs-inset);
  bottom: var(--rs-inset);
  left: var(--rs-inset);
  width: 0;
  z-index: 1;
  border-radius: var(--rs-thumb-radius);
  background: var(--rs-thumb);
  box-shadow:
    0 3px 10px -2px rgba(15, 23, 42, 0.13),
    0 1px 2px rgba(15, 23, 42, 0.06),
    inset 0 0 0 1px rgba(15, 23, 42, 0.065),
    inset 0 1px 0 #FFFFFF;
  pointer-events: none;
  will-change: transform, width;
}

.zf-hero-rs__item {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: calc(var(--rs-h) - var(--rs-inset) * 2);
  min-width: var(--rs-min);
  margin: 0;
  padding: 0 var(--rs-pad);
  letter-spacing: -0.01em;
  border: 0;
  border-radius: var(--rs-thumb-radius);
  background: none;
  color: var(--rs-ink);
  opacity: 0.84;
  font: inherit;
  font-size: var(--rs-font);
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
  transition:
    opacity 160ms ease,
    transform 160ms var(--rs-ease-out);
}

.zf-hero-rs__item[aria-checked='true'] {
  cursor: grab;
}

.zf-hero-rs[data-held],
.zf-hero-rs[data-held] .zf-hero-rs__item {
  cursor: grabbing;
}

.zf-hero-rs__item[data-pressed] {
  transform: scale(0.965);
}

.zf-hero-rs__item:focus-visible {
  outline: 2px solid #2563EB;
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .zf-hero-rs__item[aria-checked='false']:hover {
    opacity: 1;
    color: #1E293B;
  }
}

.zf-hero-rs__thumb {
  position: absolute;
  inset: var(--rs-inset);
  z-index: 3;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  background: var(--rs-thumb);
  color: var(--rs-ink-active);
  pointer-events: none;
  will-change: clip-path;
}

.zf-hero-rs__copy {
  color: var(--rs-ink-active);
  font-weight: 640;
  opacity: 1;
  cursor: default;
}

.zf-hero-rs__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.35;
  flex-shrink: 0;
}

.zf-hero-rs__copy .zf-hero-rs__dot {
  background: #2563EB;
  opacity: 1;
}

#heroLensNote {
  transition: opacity 170ms ease, transform 170ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* ==================== Part B: Frameless Environmental Hero Persona Stage ==================== */
#zfHeroDeckRoot {
  position: relative;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow: visible;
  box-sizing: border-box;
}

.zf-hero-persona {
  --aura-c1: rgba(165, 204, 255, 0.46);
  --aura-c2: rgba(199, 210, 254, 0.22);
  --bg-px: 0px;
  --bg-py: 0px;
  --fg-px: 0px;
  --fg-py: 0px;

  position: relative;
  width: 100%;
  height: clamp(410px, 38.5vw, 492px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: visible;
  user-select: none;
  -webkit-user-select: none;
  pointer-events: none;
}

/* Soft Ambient Backlight Cloud Merged Directly Into Daylight-Porcelain Iridescence */
.zf-persona-aura {
  position: absolute;
  left: -24%;
  right: -20%;
  top: -12%;
  bottom: -6%;
  z-index: 0;
  background:
    radial-gradient(
      ellipse 50% 48% at 54% 44%,
      var(--aura-c1) 0%,
      var(--aura-c2) 45%,
      rgba(243, 246, 252, 0) 76%
    );
  transform: translate3d(var(--bg-px), var(--bg-py), 0);
  transition: background 700ms ease;
  pointer-events: none;
  will-change: transform;
}

/* Whisper-Thin Architectural Optical Aperture Rings & Editorial Background Watermark */
.zf-persona-backdrop-art {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translate3d(var(--bg-px), var(--bg-py), 0);
  pointer-events: none;
  will-change: transform;
}

.zf-persona-rings {
  width: min(440px, 96%);
  height: min(440px, 96%);
  opacity: 0.72;
  overflow: visible;
}

.zf-persona-watermark {
  position: absolute;
  top: 19%;
  right: -2%;
  font-family: var(--font-serif, 'Newsreader', Georgia, serif);
  font-style: italic;
  font-weight: 600;
  font-size: clamp(44px, 4.6vw, 64px);
  line-height: 0.94;
  letter-spacing: -0.03em;
  color: rgba(15, 23, 42, 0.034);
  text-align: right;
  white-space: nowrap;
  pointer-events: none;
}

/* Frameless RGBA Cutout Figure Emerging Organically From Hero Background */
.zf-persona-figure-wrap {
  position: relative;
  z-index: 2;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transform: translate3d(var(--fg-px), var(--fg-py), 0);
  pointer-events: none;
  will-change: transform;
}

.zf-persona-figure {
  display: block;
  height: 103%;
  width: auto;
  max-width: none;
  object-fit: contain;
  object-position: center bottom;
  margin-bottom: -12px;
  filter: drop-shadow(0 20px 38px rgba(30, 58, 138, 0.072));
  -webkit-mask-image: linear-gradient(
    180deg,
    #000000 0%,
    #000000 72%,
    rgba(0, 0, 0, 0.68) 84%,
    rgba(0, 0, 0, 0.20) 94%,
    transparent 100%
  );
  mask-image: linear-gradient(
    180deg,
    #000000 0%,
    #000000 72%,
    rgba(0, 0, 0, 0.68) 84%,
    rgba(0, 0, 0, 0.20) 94%,
    transparent 100%
  );
  pointer-events: none;
  -webkit-user-drag: none;
}

/* Bare Architectural Contact-Sheet Margin Link (Zero Card Chrome) */
.zf-persona-sig {
  position: absolute;
  right: 6px;
  bottom: 6px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 0;
  border: 0;
  background: none;
  font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 10px;
  font-weight: 560;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: rgba(71, 85, 105, 0.72);
  cursor: pointer;
  pointer-events: auto;
  transition: color 180ms ease, opacity 180ms ease;
}

.zf-persona-sig:hover {
  color: #2563EB;
}

.zf-persona-sig:focus-visible {
  outline: 2px solid #2563EB;
  outline-offset: 3px;
  border-radius: 4px;
}

.zf-persona-sig__dot {
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: #10B981;
  opacity: 0.85;
}

/* Full-Resolution Daylight-Porcelain Persona Lightbox */
.zf-persona-lb {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  opacity: 0;
  visibility: hidden;
  transition: opacity 200ms ease, visibility 200ms ease;
}

.zf-persona-lb.is-open {
  opacity: 1;
  visibility: visible;
}

.zf-persona-lb__dialog {
  position: relative;
  width: min(920px, 100%);
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  padding: 14px 16px 15px;
  border-radius: 22px;
  background: linear-gradient(180deg, #FFFFFF 0%, #F5F8FE 100%);
  box-shadow:
    0 32px 72px -16px rgba(15, 23, 42, 0.36),
    inset 0 0 0 1px rgba(255, 255, 255, 0.96);
  transform: translateY(10px) scale(0.98);
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
  box-sizing: border-box;
}

.zf-persona-lb.is-open .zf-persona-lb__dialog {
  transform: translateY(0) scale(1);
}

.zf-persona-lb__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 11px;
}

.zf-persona-lb__tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.055);
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.06);
}

.zf-persona-lb__tab {
  appearance: none;
  border: 0;
  padding: 5.5px 13px;
  border-radius: 999px;
  background: transparent;
  color: #475569;
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', sans-serif);
  font-size: 12.2px;
  font-weight: 620;
  cursor: pointer;
  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease;
}

.zf-persona-lb__tab[aria-selected='true'] {
  background: #FFFFFF;
  color: #141821;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.10), inset 0 0 0 1px rgba(15, 23, 42, 0.06);
}

.zf-persona-lb__close {
  appearance: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.06);
  color: #1E293B;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background 150ms ease, color 150ms ease;
}

.zf-persona-lb__close:hover {
  background: rgba(37, 99, 235, 0.12);
  color: #2563EB;
}

.zf-persona-lb__stage {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  max-height: calc(100vh - 160px);
  border-radius: 15px;
  overflow: hidden;
  background: #E8EEF8;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.08);
}

.zf-persona-lb__stage img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 16%;
}

.zf-persona-lb__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 10px;
  font-size: 12px;
  color: #475569;
}

/* ==================== Responsive Ergonomics (1080 / 768 / 390 — Zero Overflow) ==================== */
@media (max-width: 1080px) {
  .zf-hero-persona {
    height: 355px;
    margin-top: -6px;
  }
  .zf-persona-watermark {
    right: 6%;
    top: 16%;
  }
}

@media (max-width: 768px) {
  .zf-hero-persona {
    height: 295px;
    margin-top: -4px;
  }
  .zf-persona-watermark {
    font-size: 38px;
    right: 4%;
  }
  .zf-persona-sig {
    right: 50%;
    transform: translateX(50%);
    bottom: 2px;
    white-space: nowrap;
  }
}

@media (max-width: 560px) {
  .zf-hero-rs {
    --rs-h: 36px;
    --rs-font: clamp(11px, 3.05vw, 12.2px);
    --rs-pad: 4px;
    --rs-min: 0px;
    --rs-inset: 3px;
    display: grid;
    width: 100%;
  }
  .zf-hero-rs__dot {
    width: 4px;
    height: 4px;
  }
  .zf-hero-rs__item {
    gap: 3.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zf-hero-rs__item,
  #heroLensNote,
  .zf-persona-aura {
    transition: none !important;
  }
}
`;
    document.head.appendChild(style);
  }

  /* ==================== Part A: Vanilla ES6 Port of ReactBits RubberSegment ==================== */

  const RS_DILATE = 0.19;
  const RS_HANDOFF = 0.105;
  const RS_FLICK = 110;
  const RS_MAX_V = 2000;
  const RS_DEADZONE = 4;
  const RS_SLOP = 10;
  const RS_RUBBER = 0.55;

  function cubicBezierY(p1x, p1y, p2x, p2y, t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const cx = 3 * p1x;
    const bx = 3 * (p2x - p1x) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * p1y;
    const by = 3 * (p2y - p1y) - cy;
    const ay = 1 - cy - by;
    let u = t;
    for (let i = 0; i < 5; i++) {
      const x = ((ax * u + bx) * u + cx) * u - t;
      const dx = (3 * ax * u + 2 * bx) * u + cx;
      if (Math.abs(dx) < 1e-6) break;
      u = clamp(u - x / dx, 0, 1);
    }
    return ((ay * u + by) * u + cy) * u;
  }

  const easeOutQuintCurve = t => cubicBezierY(0.23, 1, 0.32, 1, t);

  const rubberBand = (over, dim) => (over * dim * RS_RUBBER) / (dim + RS_RUBBER * Math.abs(over));

  const projectMomentum = (v, glide) => {
    const d = 1 - 0.1 * Math.pow(0.05, glide / 100);
    return ((v / 1000) * d) / (1 - d);
  };

  const velocityFromHistory = (hist, now) => {
    const recent = hist.filter(entry => now - entry[0] <= 100);
    if (recent.length < 2) return 0;
    const t0 = recent[0][0];
    const x0 = recent[0][1];
    const t1 = recent[recent.length - 1][0];
    const x1 = recent[recent.length - 1][1];
    return t1 - t0 >= 8 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
  };

  const nearestSlotIndex = (slots, x) => {
    let best = 0;
    for (let i = 1; i < slots.length; i++) {
      const midI = (slots[i].l + slots[i].r) * 0.5;
      const midB = (slots[best].l + slots[best].r) * 0.5;
      if (Math.abs(midI - x) < Math.abs(midB - x)) best = i;
    }
    return best;
  };

  function createEdgeChannel(initial = 0) {
    return {
      x: initial,
      v: 0,
      mode: 'idle', // 'idle' | 'tween' | 'spring'
      tweenFrom: initial,
      tweenTo: initial,
      tweenStart: 0,
      tweenDur: 0.19,
      target: initial,
      omega: 24,
      zeta: 1,
      onDone: null
    };
  }

  function stepEdgeChannel(ch, now, dt) {
    if (ch.mode === 'idle') return false;
    if (ch.mode === 'tween') {
      const elapsed = Math.max(0, (now - ch.tweenStart) / 1000);
      const progress = clamp(elapsed / Math.max(0.001, ch.tweenDur), 0, 1);
      const prevX = ch.x;
      const eased = easeOutQuintCurve(progress);
      ch.x = ch.tweenFrom + (ch.tweenTo - ch.tweenFrom) * eased;
      if (dt > 0.0001) ch.v = (ch.x - prevX) / dt;
      if (progress >= 1) {
        ch.x = ch.tweenTo;
        ch.mode = 'idle';
        const cb = ch.onDone;
        ch.onDone = null;
        if (cb) cb();
        return ch.mode !== 'idle';
      }
      return true;
    }
    if (ch.mode === 'spring') {
      const k = ch.omega * ch.omega;
      const d = 2 * ch.zeta * ch.omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        ch.v += (k * (ch.target - ch.x) - d * ch.v) * h;
        ch.x += ch.v * h;
      }
      if (Math.abs(ch.target - ch.x) < 0.12 && Math.abs(ch.v) < 1.8) {
        ch.x = ch.target;
        ch.v = 0;
        ch.mode = 'idle';
        const cb = ch.onDone;
        ch.onDone = null;
        if (cb) cb();
        return ch.mode !== 'idle';
      }
      return true;
    }
    return false;
  }

  function mountRubberSegment(container, { items, defaultValue, stretch = 92, squash = 3, glide = 75, inset = 3, thumbRadius = 10, onChange }) {
    if (!container) return null;
    container.innerHTML = '';

    const track = document.createElement('div');
    track.className = 'zf-hero-rs';
    track.setAttribute('role', 'radiogroup');
    track.setAttribute('aria-label', '创作者核心角色视角切换');
    track.setAttribute('data-equal', '');
    track.setAttribute('data-draggable', '');

    const shadowPlate = document.createElement('div');
    shadowPlate.className = 'zf-hero-rs__shadow-plate';
    shadowPlate.setAttribute('aria-hidden', 'true');
    track.appendChild(shadowPlate);

    const itemBtns = [];
    const thumb = document.createElement('div');
    thumb.className = 'zf-hero-rs__thumb';
    thumb.setAttribute('aria-hidden', 'true');

    let activeIndex = Math.max(
      0,
      items.findIndex(item => item.value === defaultValue)
    );

    items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zf-hero-rs__item';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-lens', item.value);
      btn.setAttribute('aria-checked', idx === activeIndex ? 'true' : 'false');
      btn.tabIndex = idx === activeIndex ? 0 : -1;
      btn.innerHTML = `<span class="zf-hero-rs__dot" aria-hidden="true"></span><span>${item.label}</span>`;
      track.appendChild(btn);
      itemBtns.push(btn);

      const copy = document.createElement('span');
      copy.className = 'zf-hero-rs__item zf-hero-rs__copy';
      copy.innerHTML = `<span class="zf-hero-rs__dot" aria-hidden="true"></span><span>${item.label}</span>`;
      thumb.appendChild(copy);
    });

    track.appendChild(thumb);
    container.appendChild(track);

    const edgeL = createEdgeChannel(0);
    const edgeR = createEdgeChannel(0);
    let innerW = 0;
    let slots = items.map(() => ({ l: 0, r: 0 }));
    let box = null;
    let handoffTimer = 0;
    let gen = 0;
    let drag = null;
    let raf = 0;
    let lastTime = 0;

    function writeThumb() {
      const l = Math.max(0, edgeL.x);
      const r = Math.min(innerW, Math.max(l, edgeR.x));
      const rightInset = Math.max(0, innerW - r);
      thumb.style.clipPath = `inset(0 ${rightInset.toFixed(2)}px 0 ${l.toFixed(2)}px round ${thumbRadius}px)`;
      shadowPlate.style.transform = `translate3d(${l.toFixed(2)}px, 0, 0)`;
      shadowPlate.style.width = `${Math.max(0, r - l).toFixed(2)}px`;
    }

    function frame(now) {
      raf = 0;
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      const busyL = stepEdgeChannel(edgeL, now, dt);
      const busyR = stepEdgeChannel(edgeR, now, dt);
      writeThumb();
      if (busyL || busyR) {
        raf = requestAnimationFrame(frame);
      } else {
        lastTime = 0;
      }
    }

    function wake() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function stopChannels() {
      clearTimeout(handoffTimer);
      handoffTimer = 0;
      edgeL.mode = 'idle';
      edgeL.v = 0;
      edgeL.onDone = null;
      edgeR.mode = 'idle';
      edgeR.v = 0;
      edgeR.onDone = null;
    }

    function jumpTo(i) {
      const s = slots[i];
      if (!s) return;
      stopChannels();
      gen += 1;
      edgeL.x = s.l;
      edgeR.x = s.r;
      writeThumb();
    }

    function measure() {
      const rect = track.getBoundingClientRect();
      if (!rect.width) return;
      box = rect;
      slots = items.map((_, i) => {
        const el = itemBtns[i];
        const r = el.getBoundingClientRect();
        return {
          l: r.left - rect.left - inset,
          r: r.right - rect.left - inset
        };
      });
      innerW = Math.max(0, rect.width - inset * 2);
      if (!drag && edgeL.mode === 'idle' && edgeR.mode === 'idle') {
        jumpTo(activeIndex);
      } else {
        writeThumb();
      }
    }

    function syncAria() {
      itemBtns.forEach((btn, idx) => {
        const checked = idx === activeIndex;
        btn.setAttribute('aria-checked', checked ? 'true' : 'false');
        btn.tabIndex = checked ? 0 : -1;
      });
    }

    function commit(nextIdx) {
      if (nextIdx === activeIndex) return;
      activeIndex = nextIdx;
      syncAria();
      if (typeof onChange === 'function') {
        onChange(items[nextIdx], nextIdx);
      }
    }

    function startSpring(ch, to, velocity, omega, zeta, onDone = null) {
      ch.mode = 'spring';
      ch.target = to;
      if (velocity !== null && velocity !== undefined) {
        ch.v = clamp(velocity, -RS_MAX_V, RS_MAX_V);
      } else {
        ch.v = clamp(ch.v, -RS_MAX_V, RS_MAX_V);
      }
      ch.omega = omega;
      ch.zeta = zeta;
      ch.onDone = onDone;
      wake();
    }

    function startTween(ch, to, durationSec) {
      ch.mode = 'tween';
      ch.tweenFrom = ch.x;
      ch.tweenTo = to;
      ch.tweenStart = performance.now();
      ch.tweenDur = durationSec;
      ch.onDone = null;
      wake();
    }

    function land(to, v, flick, withSquash) {
      const b = slots[to];
      if (!b) return;
      if (prefersReducedMotion()) {
        jumpTo(to);
        return;
      }
      const g = ++gen;
      const dir = Math.sign((b.l + b.r) * 0.5 - (edgeL.x + edgeR.x) * 0.5) || 1;
      const lead = dir > 0 ? edgeR : edgeL;
      const leadTo = dir > 0 ? b.r : b.l;
      const trail = dir > 0 ? edgeL : edgeR;
      const trailTo = dir > 0 ? b.l : b.r;

      // SPRING_MOMENTUM (duration 0.4, bounce 0.2 -> omega ~20, zeta ~0.72) vs SPRING_UI (duration 0.3, bounce 0 -> omega ~25, zeta 1.0)
      startSpring(lead, leadTo, v, flick ? 20.5 : 25.5, flick ? 0.72 : 1.0);

      if (!withSquash || squash <= 0) {
        startSpring(trail, trailTo, v, 25.5, 1.0);
        return;
      }
      startSpring(trail, trailTo + dir * squash, v, 26.5, 1.0, () => {
        if (gen === g) {
          startSpring(trail, trailTo, null, 36.0, 1.0);
        }
      });
    }

    function travel(from, to) {
      const a = slots[from];
      const b = slots[to];
      if (!a || !b) return;
      clearTimeout(handoffTimer);
      handoffTimer = 0;
      gen += 1;
      if (prefersReducedMotion()) {
        jumpTo(to);
        return;
      }
      const u = stretch / (100 * Math.sqrt(Math.abs(to - from) || 1));
      startTween(edgeL, b.l + (Math.min(a.l, b.l) - b.l) * u, RS_DILATE);
      startTween(edgeR, b.r + (Math.max(a.r, b.r) - b.r) * u, RS_DILATE);
      handoffTimer = window.setTimeout(() => {
        handoffTimer = 0;
        land(to, null, false, true);
      }, RS_HANDOFF * 1000);
    }

    const localX = e => e.clientX - (box ? box.left : 0) - inset;

    itemBtns.forEach((btn, i) => {
      btn.addEventListener('pointerdown', e => {
        if (drag || e.button !== 0) return;
        box = track.getBoundingClientRect();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        const x = localX(e);
        const onThumb = x >= edgeL.x && x <= edgeR.x;
        drag = {
          id: e.pointerId,
          x0: x,
          slot: i,
          onThumb,
          live: false,
          offset: 0,
          w: 0,
          hist: [[e.timeStamp, x]]
        };
        if (onThumb) {
          stopChannels();
          gen += 1;
        } else if (!prefersReducedMotion()) {
          btn.setAttribute('data-pressed', '');
        }
      });

      btn.addEventListener('keydown', e => {
        const last = items.length - 1;
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = clamp(activeIndex + 1, 0, last);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = clamp(activeIndex - 1, 0, last);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = last;
        if (next === null) return;
        e.preventDefault();
        if (next === activeIndex) return;
        const from = activeIndex;
        commit(next);
        travel(from, next);
        itemBtns[next].focus();
      });

      btn.addEventListener('click', e => {
        // Keyboard / synthetic click (e.detail === 0) or fallback click
        if (i === activeIndex) return;
        if (e.detail === 0) {
          const from = activeIndex;
          commit(i);
          travel(from, i);
        }
      });
    });

    function releaseDrag() {
      const d = drag;
      drag = null;
      track.removeAttribute('data-held');
      if (d && itemBtns[d.slot]) {
        itemBtns[d.slot].removeAttribute('data-pressed');
      }
      return d;
    }

    track.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id || !drag.onThumb) return;
      const x = localX(e);
      drag.hist.push([e.timeStamp, x]);
      if (drag.hist.length > 8) drag.hist.shift();
      if (!drag.live) {
        if (Math.abs(x - drag.x0) < RS_DEADZONE) return;
        drag.live = true;
        drag.offset = drag.x0 - edgeL.x;
        drag.w = edgeR.x - edgeL.x;
        track.setAttribute('data-held', '');
      }
      const l = x - drag.offset;
      const maxL = Math.max(0, innerW - drag.w);
      if (prefersReducedMotion()) {
        const c = clamp(l, 0, maxL);
        edgeL.x = c;
        edgeR.x = c + drag.w;
      } else if (l < 0) {
        edgeL.x = 0;
        edgeR.x = drag.w - rubberBand(-l, drag.w);
      } else if (l > maxL) {
        edgeR.x = innerW;
        edgeL.x = maxL + rubberBand(l - maxL, drag.w);
      } else {
        edgeL.x = l;
        edgeR.x = l + drag.w;
      }
      writeThumb();
    });

    track.addEventListener('pointerup', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = releaseDrag();
      const x = localX(e);
      if (!d.live) {
        if (Math.abs(x - d.x0) <= RS_SLOP && d.slot !== activeIndex) {
          const from = activeIndex;
          commit(d.slot);
          travel(from, d.slot);
        } else if (d.onThumb) {
          land(activeIndex, null, false, false);
        }
        return;
      }
      const v = velocityFromHistory(d.hist, e.timeStamp);
      const flick = Math.abs(v) > RS_FLICK;
      let to = nearestSlotIndex(slots, (edgeL.x + edgeR.x) * 0.5 + projectMomentum(v, glide));
      if (flick && to === activeIndex) {
        to = clamp(to + Math.sign(v), 0, items.length - 1);
      }
      commit(to);
      land(to, v, flick, flick);
    });

    const onPointerCancel = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = releaseDrag();
      if (d && d.onThumb) {
        land(activeIndex, null, false, false);
      }
    };

    track.addEventListener('pointercancel', onPointerCancel);
    track.addEventListener('lostpointercapture', onPointerCancel);

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(track);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }

    return {
      getValue: () => items[activeIndex]?.value,
      setValue: (val, silent = false) => {
        const idx = items.findIndex(item => item.value === val);
        if (idx < 0 || idx === activeIndex) return;
        const from = activeIndex;
        activeIndex = idx;
        syncAria();
        travel(from, idx);
        if (!silent && typeof onChange === 'function') {
          onChange(items[idx], idx);
        }
      },
      destroy: () => {
        cancelAnimationFrame(raf);
        clearTimeout(handoffTimer);
        if (ro) ro.disconnect();
      }
    };
  }

  /* ==================== Part B: Frameless Environmental Hero Persona Stage ==================== */

  let personaLbEl = null;

  function openPersonaLightbox(initialMode = 'sheet') {
    if (typeof document === 'undefined') return;
    if (!personaLbEl) {
      personaLbEl = document.createElement('div');
      personaLbEl.className = 'zf-persona-lb';
      personaLbEl.setAttribute('role', 'dialog');
      personaLbEl.setAttribute('aria-modal', 'true');
      personaLbEl.setAttribute('aria-label', '赵立豪主理人形象与角色设定板高清预览');
      personaLbEl.innerHTML = `
        <div class="zf-persona-lb__dialog">
          <div class="zf-persona-lb__head">
            <div class="zf-persona-lb__tabs" role="tablist" aria-label="形象视图切换">
              <button type="button" class="zf-persona-lb__tab" role="tab" data-lb-mode="sheet" aria-selected="true">三视图设定板 · ZFilm 资产流</button>
              <button type="button" class="zf-persona-lb__tab" role="tab" data-lb-mode="portrait" aria-selected="false">影棚肖像 · Studio</button>
            </div>
            <button type="button" class="zf-persona-lb__close" data-lb-close="1" aria-label="关闭预览">✕</button>
          </div>
          <div class="zf-persona-lb__stage">
            <img data-lb-img="1" src="" alt="赵立豪 Mario Zhao Fan 主理人形象" decoding="async" />
          </div>
          <div class="zf-persona-lb__foot">
            <span data-lb-caption="1"></span>
            <span style="font-family:var(--font-mono, monospace);font-size:11px;color:#64748B;">ESC 或点击空白处关闭</span>
          </div>
        </div>
      `;
      document.body.appendChild(personaLbEl);

      personaLbEl.addEventListener('click', e => {
        if (e.target === personaLbEl || (e.target.closest && e.target.closest('[data-lb-close]'))) {
          personaLbEl.classList.remove('is-open');
          return;
        }
        const tab = e.target.closest && e.target.closest('[data-lb-mode]');
        if (tab && personaLbEl.__applyMode) {
          personaLbEl.__applyMode(tab.getAttribute('data-lb-mode') || 'sheet');
        }
      });

      window.addEventListener('keydown', e => {
        if (e.key === 'Escape' && personaLbEl && personaLbEl.classList.contains('is-open')) {
          personaLbEl.classList.remove('is-open');
        }
      });
    }

    const imgEl = personaLbEl.querySelector('[data-lb-img]');
    const capEl = personaLbEl.querySelector('[data-lb-caption]');
    const tabs = personaLbEl.querySelectorAll('[data-lb-mode]');

    personaLbEl.__applyMode = mode => {
      const isSheet = mode === 'sheet';
      tabs.forEach(btn => {
        btn.setAttribute('aria-selected', btn.getAttribute('data-lb-mode') === (isSheet ? 'sheet' : 'portrait') ? 'true' : 'false');
      });
      if (imgEl) {
        imgEl.src = isSheet ? PERSONA_ASSETS.sheetSrc : PERSONA_ASSETS.portraitSrc;
        imgEl.style.objectPosition = isSheet ? 'center 12%' : 'center 18%';
      }
      if (capEl) {
        capEl.textContent = isSheet
          ? '赵立豪 · Mario Zhao Fan — Daylight-Porcelain 三视图角色设定板（1:1 骨相、双铆钉黑框眼镜、右耳银饰与全黑廓形一致性锁定）'
          : '赵立豪 · Mario Zhao Fan（@晚上睡不赵）— AIGC 导演 · OpenAI Codex & Anthropic Claude 双认证工程师 · FDE 前沿部署架构师';
      }
    };

    personaLbEl.__applyMode(initialMode);
    requestAnimationFrame(() => {
      if (personaLbEl) personaLbEl.classList.add('is-open');
    });
  }

  function mountHeroPersonaBackdrop(rootEl) {
    if (!rootEl) return null;
    rootEl.innerHTML = `
      <div class="zf-hero-persona">
        <div class="zf-persona-aura" aria-hidden="true"></div>
        <div class="zf-persona-backdrop-art" aria-hidden="true">
          <svg class="zf-persona-rings" viewBox="0 0 440 440" fill="none">
            <circle cx="232" cy="212" r="186" stroke="rgba(30, 58, 138, 0.058)" stroke-width="1" />
            <circle cx="232" cy="212" r="134" stroke="rgba(37, 99, 235, 0.055)" stroke-width="1" stroke-dasharray="3 6" />
            <line x1="232" y1="14" x2="232" y2="34" stroke="rgba(30, 58, 138, 0.08)" stroke-width="1" />
            <line x1="410" y1="212" x2="430" y2="212" stroke="rgba(30, 58, 138, 0.08)" stroke-width="1" />
          </svg>
          <div class="zf-persona-watermark">Mario<br/>Zhao Fan</div>
        </div>
        <div class="zf-persona-figure-wrap">
          <img
            class="zf-persona-figure"
            src="${PERSONA_ASSETS.cutoutSrc}"
            alt="赵立豪 Mario Zhao Fan"
            loading="eager"
            fetchpriority="high"
            decoding="async"
            draggable="false"
          />
        </div>
        <button
          type="button"
          class="zf-persona-sig"
          data-open-persona-sheet="1"
          title="查看主理人三视图角色设定板与影棚原片"
        >
          <span class="zf-persona-sig__dot" aria-hidden="true"></span>
          <span>角色设定板 ↗</span>
        </button>
      </div>
    `;

    const stageEl = rootEl.querySelector('.zf-hero-persona');
    const sigBtn = rootEl.querySelector('[data-open-persona-sheet]');
    if (sigBtn) {
      sigBtn.addEventListener('click', () => openPersonaLightbox('sheet'));
    }

    const heroSection = rootEl.closest('.hero') || document.querySelector('.hero') || rootEl;
    let px = 0;
    let py = 0;
    let vx = 0;
    let vy = 0;
    let tx = 0;
    let ty = 0;
    let raf = 0;
    let lastTs = 0;

    const writeParallax = () => {
      if (!stageEl) return;
      stageEl.style.setProperty('--bg-px', `${(px * 10.5).toFixed(2)}px`);
      stageEl.style.setProperty('--bg-py', `${(py * 7.5).toFixed(2)}px`);
      stageEl.style.setProperty('--fg-px', `${(px * -4.2).toFixed(2)}px`);
      stageEl.style.setProperty('--fg-py', `${(py * -2.6).toFixed(2)}px`);
    };

    const stepFrame = now => {
      raf = 0;
      if (prefersReducedMotion()) {
        px = 0;
        py = 0;
        vx = 0;
        vy = 0;
        writeParallax();
        return;
      }
      const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60;
      lastTs = now;
      const omega = TAU * 1.15;
      const k = omega * omega;
      const d = 2 * 0.92 * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        vx += (k * (tx - px) - d * vx) * h;
        px += vx * h;
        vy += (k * (ty - py) - d * vy) * h;
        py += vy * h;
      }
      writeParallax();
      if (
        Math.abs(tx - px) > 0.001 ||
        Math.abs(ty - py) > 0.001 ||
        Math.abs(vx) > 0.002 ||
        Math.abs(vy) > 0.002
      ) {
        raf = requestAnimationFrame(stepFrame);
      } else {
        lastTs = 0;
        px = tx;
        py = ty;
        vx = 0;
        vy = 0;
        writeParallax();
      }
    };

    const wake = () => {
      if (!raf && !prefersReducedMotion()) {
        raf = requestAnimationFrame(stepFrame);
      }
    };

    const onMove = e => {
      if (e.pointerType === 'touch' || prefersReducedMotion()) return;
      const rect = heroSection.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      ty = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      wake();
    };

    const onLeave = e => {
      if (e.pointerType === 'touch') return;
      tx = 0;
      ty = 0;
      wake();
    };

    heroSection.addEventListener('pointermove', onMove, { passive: true });
    heroSection.addEventListener('pointerleave', onLeave, { passive: true });

    const setLensMood = lensKey => {
      if (!stageEl) return;
      const aura = LENS_AURAS[lensKey] || LENS_AURAS.director;
      stageEl.style.setProperty('--aura-c1', aura.c1);
      stageEl.style.setProperty('--aura-c2', aura.c2);
    };

    return {
      setLensMood,
      bringToFront: () => {},
      next: () => {},
      prev: () => {},
      getActiveCard: () => 0,
      destroy: () => {
        cancelAnimationFrame(raf);
        heroSection.removeEventListener('pointermove', onMove);
        heroSection.removeEventListener('pointerleave', onLeave);
      }
    };
  }

  /* ==================== Public Entrypoint: window.mountZFilmHeroStage ==================== */

  function updateLensNote(noteEl, text, animateNote) {
    if (!noteEl) return;
    if (!animateNote || prefersReducedMotion()) {
      noteEl.textContent = text;
      noteEl.style.opacity = '';
      noteEl.style.transform = '';
      return;
    }
    noteEl.textContent = text;
    if (typeof noteEl.animate === 'function') {
      noteEl.animate(
        [
          { opacity: 0.35, transform: 'translate3d(0, 3px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' }
        ],
        { duration: 190, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
  }

  function mountZFilmHeroStage(options = {}) {
    injectStyles();

    const lensRoot =
      typeof options.lensRoot === 'string'
        ? document.querySelector(options.lensRoot)
        : options.lensRoot || document.getElementById('zfHeroLensSegment');

    const noteEl =
      typeof options.noteEl === 'string'
        ? document.querySelector(options.noteEl)
        : options.noteEl || document.getElementById('heroLensNote');

    const deckRoot =
      typeof options.deckRoot === 'string'
        ? document.querySelector(options.deckRoot)
        : options.deckRoot || document.getElementById('zfHeroDeckRoot');

    if (!lensRoot && !deckRoot) return null;

    let deckApi = deckRoot && deckRoot.__zfDeckApi ? deckRoot.__zfDeckApi : null;
    if (deckRoot && (!deckApi || options.force)) {
      if (deckApi && typeof deckApi.destroy === 'function') deckApi.destroy();
      deckApi = mountHeroPersonaBackdrop(deckRoot);
      deckRoot.__zfDeckApi = deckApi;
    }

    let lensApi = lensRoot && lensRoot.__zfLensApi ? lensRoot.__zfLensApi : null;
    if (lensRoot && (!lensApi || options.force)) {
      if (lensApi && typeof lensApi.destroy === 'function') lensApi.destroy();
      const initialLensValue = lensRoot.getAttribute('data-default-lens') || HERO_LENSES[0].value;
      const initialLens = HERO_LENSES.find(l => l.value === initialLensValue) || HERO_LENSES[0];
      updateLensNote(noteEl, initialLens.note, false);
      if (deckApi && typeof deckApi.setLensMood === 'function') {
        deckApi.setLensMood(initialLens.value);
      }

      lensApi = mountRubberSegment(lensRoot, {
        items: HERO_LENSES,
        defaultValue: initialLens.value,
        stretch: 92,
        squash: 3,
        glide: 75,
        inset: 3,
        thumbRadius: 10,
        onChange: selected => {
          const currentNoteEl =
            (typeof options.noteEl === 'string' ? document.querySelector(options.noteEl) : options.noteEl) ||
            document.getElementById('heroLensNote');
          updateLensNote(currentNoteEl, selected.note, true);
          const currentDeckRoot =
            (typeof options.deckRoot === 'string' ? document.querySelector(options.deckRoot) : options.deckRoot) ||
            document.getElementById('zfHeroDeckRoot');
          const activeDeck = deckApi || (currentDeckRoot && currentDeckRoot.__zfDeckApi);
          if (activeDeck && typeof activeDeck.setLensMood === 'function') {
            activeDeck.setLensMood(selected.value);
          }
        }
      });
      lensRoot.__zfLensApi = lensApi;
    } else if (noteEl && !noteEl.textContent.trim()) {
      updateLensNote(noteEl, HERO_LENSES[0].note, false);
    }

    const controller = {
      setLens: val => lensApi && lensApi.setValue(val, false),
      getActiveLens: () => (lensApi ? lensApi.getValue() : HERO_LENSES[0].value),
      bringToFront: idx => deckApi && deckApi.bringToFront(idx),
      nextCard: () => deckApi && deckApi.next(),
      prevCard: () => deckApi && deckApi.prev(),
      getActiveCard: () => (deckApi ? deckApi.getActiveCard() : 0)
    };

    window.__zfHeroStageController = controller;
    return controller;
  }

  window.mountZFilmHeroStage = mountZFilmHeroStage;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountZFilmHeroStage(), { once: true });
  } else {
    mountZFilmHeroStage();
  }
})();
