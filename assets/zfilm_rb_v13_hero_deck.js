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

  const DECK_CARDS = [
    {
      index: 0,
      kind: 'pass',
      shortLabel: '主理人形象',
      code: '01 / 04',
      topBadge: '01 · DIRECTOR & FDE',
      portraitSrc: '/assets/mario_director_portrait.webp?v=14.1',
      sheetSrc: '/assets/mario_character_sheet.webp?v=14.1',
      avatarSrc: '/assets/mario_avatar_sm.webp?v=14.1',
      cnName: '赵立豪',
      enName: 'Mario Zhao Fan',
      handle: '@晚上睡不赵',
      roleCaption: 'AIGC 导演 · Codex & Claude 双认证 FDE',
      sheetCaption: 'ZFilm 三视图角色设定板 · 1:1 骨相与服装锁定',
      subMeta: '闽 · 杭 · 泰 · 日',
      ctaHref: '#contact',
      ctaLabel: '合作直联 ↓'
    },
    {
      index: 1,
      kind: 'media',
      shortLabel: '阿辉·哑月',
      code: '02 / 04',
      eyebrow: '02 · AI ORIGINAL SERIES',
      title: '千万播放 AI 原创剧集 · 《阿辉·哑月》',
      image: '/assets/dy_top1_ahui_ep1.webp',
      alt: '千万播放 AI 原创剧集《阿辉·哑月》海报',
      badge: '1,026.0万单集播放',
      caption: '贯通世界观剧作、四视图定妆锁定与高动态动作分镜',
      metaTag: 'DOUYIN ORIGINAL · EP.01',
      href: 'https://www.douyin.com/video/7695029896212483368',
      external: true,
      ctaLabel: '观看抖音原片 ↗'
    },
    {
      index: 2,
      kind: 'media',
      shortLabel: '19仓开源',
      code: '03 / 04',
      eyebrow: '03 · OPEN-SOURCE AI FILM ECOSYSTEM',
      title: '19 个公开仓库 · 18 套工业级影视 Skill',
      image: '/assets/zfilm_optical_still.webp',
      alt: 'ZFilm 19 个公开开源仓库与 18 套工业级 AI 影视 Skill 生态',
      badge: '19 Public Repos',
      caption: '贯通导演试戏、爆款编剧、翻唱拆段、声音导演 MAPLE、3D LUT 与网络防漏',
      metaTag: 'GITHUB · MARIOZHAOFAN-PIXEL',
      href: '#skills',
      external: false,
      ctaLabel: '浏览 18 套开源 Skill ↓'
    },
    {
      index: 3,
      kind: 'media',
      shortLabel: 'FDE与架构',
      code: '04 / 04',
      eyebrow: '04 · FDE & ENTERPRISE AI ARCHITECTURE',
      title: 'FDE 企业 AI 实训赋能 & ZFilm 架构',
      image: '/assets/zfilm_bento_optics_v12.webp',
      alt: 'FDE 企业 AI 视频工业化赋能与 ZFilm 多模工作台架构图',
      badge: '120m SOP · 19 Repos',
      caption: '网络工程 TUN 基建 · 双 Skill 两段式控质 · 飞书 1-Base 四表协同量产',
      metaTag: 'FDE · PROJECT ARCHITECT',
      href: '#fde-resume',
      external: false,
      ctaLabel: '查看 FDE 赋能沙盘 ↓'
    }
  ];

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

/* ==================== Part B: Hero 3D Perspective CardSwap Studio Deck ==================== */
#zfHeroDeckRoot {
  position: relative;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.zf-deck-shell {
  position: relative;
  width: 100%;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  user-select: none;
  -webkit-user-select: none;
}

.zf-card-swap {
  --swap-tile: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
  --swap-tile-edge: rgba(15, 23, 42, 0.085);
  --swap-tile-highlight: #FFFFFF;
  --swap-shadow:
    0 24px 50px -24px rgba(15, 23, 42, 0.22),
    0 8px 20px -12px rgba(15, 23, 42, 0.10);
  --swap-media-edge: rgba(15, 23, 42, 0.075);
  --swap-ink: #141821;
  --swap-shade: linear-gradient(180deg, rgba(244, 247, 253, 0.78) 0%, rgba(232, 239, 250, 0.88) 100%);

  position: relative;
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  box-sizing: border-box;
}

.zf-card-swap__sizer {
  width: 100%;
  pointer-events: none;
}

.zf-card-swap__stage {
  position: absolute;
  top: 50%;
  left: 50%;
  width: var(--swap-stage-w);
  height: var(--swap-stage-h);
  perspective: 900px;
  transform: translate(-50%, -50%);
  transform-origin: 50% 50%;
  pointer-events: none;
}

.zf-card-swap__slot {
  position: absolute;
  top: var(--swap-oy);
  left: var(--swap-ox);
  width: var(--swap-w);
  height: var(--swap-h);
  margin: calc(var(--swap-h) / -2) 0 0 calc(var(--swap-w) / -2);
  border-radius: var(--swap-radius);
  overflow: hidden;
  isolation: isolate;
  box-shadow: var(--swap-shadow);
  pointer-events: auto;
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  will-change: transform;
}

.zf-card-swap:focus-visible .zf-card-swap__slot[data-front] {
  outline: 2px solid #2563EB;
  outline-offset: 3px;
}

.zf-card-swap__shade {
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: inherit;
  background: var(--swap-shade);
  opacity: 0;
  pointer-events: none;
}

.zf-card-swap__card {
  position: relative;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border-radius: inherit;
  overflow: hidden;
  isolation: isolate;
  background: var(--swap-tile);
  color: var(--swap-ink);
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', system-ui, sans-serif);
}

.zf-card-swap__rim {
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: inherit;
  box-shadow:
    inset 0 0 0 1px var(--swap-tile-edge),
    inset 0 1.5px 0 var(--swap-tile-highlight);
  pointer-events: none;
}

/* ==================== Card 0: ReactBits ProfileCard × ReflectiveCard Director Portrait ==================== */
.zf-card-swap__card--pass {
  --pass-gx: 30%;
  --pass-gy: 22%;
  --pass-glare: 0.55;
  --pc-shift-x: 0px;
  --pc-shift-y: 0px;
  background:
    linear-gradient(155deg, #FFFFFF 0%, #F4F7FE 42%, #EAF0FA 76%, #F9FBFF 100%);
}

.zf-pass__brush {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-image:
    repeating-linear-gradient(
      0deg,
      rgba(255, 255, 255, 0.42) 0px,
      rgba(255, 255, 255, 0.42) 1px,
      rgba(15, 23, 42, 0.012) 1px,
      rgba(15, 23, 42, 0.012) 2px
    );
  pointer-events: none;
}

.zf-pass__glare {
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    radial-gradient(
      280px 195px at var(--pass-gx, 30%) var(--pass-gy, 22%),
      rgba(255, 255, 255, 0.90) 0%,
      rgba(219, 234, 254, 0.34) 40%,
      rgba(255, 255, 255, 0) 74%
    );
  opacity: var(--pass-glare, 0.55);
  pointer-events: none;
}

.zf-pass__body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 11px 14px 11px;
  box-sizing: border-box;
}

.zf-pass__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 26px;
  flex-shrink: 0;
}

.zf-pass__serial {
  display: inline-flex;
  align-items: center;
  gap: 5.5px;
  font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.055em;
  color: #475569;
  white-space: nowrap;
}

.zf-pass__badge-ico {
  width: 13px;
  height: 13px;
  color: #2563EB;
  flex-shrink: 0;
}

/* Segmented Micro-Pill: 肖像 | 设定板 */
.zf-profile__mode-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.055);
  box-shadow:
    inset 0 1px 1.5px rgba(15, 23, 42, 0.05),
    inset 0 0 0 1px rgba(15, 23, 42, 0.06);
  pointer-events: none;
}

.zf-card-swap__slot[data-front] .zf-profile__mode-seg {
  pointer-events: auto;
}

.zf-profile__mode-btn {
  appearance: none;
  border: 0;
  margin: 0;
  padding: 3px 9px;
  border-radius: 999px;
  background: transparent;
  color: #64748B;
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', sans-serif);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.25;
  cursor: pointer;
  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease;
}

.zf-profile__mode-btn[aria-selected='true'] {
  background: #FFFFFF;
  color: #141821;
  box-shadow:
    0 1.5px 4px rgba(15, 23, 42, 0.11),
    inset 0 0 0 1px rgba(15, 23, 42, 0.06);
}

.zf-profile__mode-btn:focus-visible {
  outline: 2px solid #2563EB;
  outline-offset: 1px;
}

/* ReactBits ProfileCard Optical Portrait Stage */
.zf-profile__tile {
  position: relative;
  flex: 1;
  min-height: 0;
  margin-top: 7px;
  border-radius: 13px;
  overflow: hidden;
  isolation: isolate;
  background: linear-gradient(180deg, #E8EEF8 0%, #DDE6F4 100%);
  box-shadow:
    0 8px 20px -10px rgba(15, 23, 42, 0.22),
    inset 0 0 0 1px rgba(15, 23, 42, 0.075);
}

.zf-profile__photo {
  position: absolute;
  inset: -7px;
  width: calc(100% + 14px);
  height: calc(100% + 14px);
  display: block;
  object-fit: cover;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
  transform: translate3d(var(--pc-shift-x, 0px), var(--pc-shift-y, 0px), 0);
  transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform, opacity;
}

.zf-profile__photo--portrait {
  object-position: 50% 18%;
  opacity: 1;
  z-index: 1;
}

.zf-profile__photo--sheet {
  object-position: 50% 12%;
  opacity: 0;
  z-index: 2;
}

.zf-card-swap__card--pass[data-persona-mode='sheet'] .zf-profile__photo--sheet {
  opacity: 1;
}

/* Subtle ReactBits ProfileCard Holographic Foil & Softbox Specular Glare */
.zf-profile__foil {
  position: absolute;
  inset: 0;
  z-index: 3;
  background:
    radial-gradient(
      240px 180px at var(--pass-gx, 30%) var(--pass-gy, 22%),
      rgba(255, 255, 255, 0.42) 0%,
      rgba(191, 219, 254, 0.16) 38%,
      rgba(199, 210, 254, 0.08) 58%,
      rgba(255, 255, 255, 0) 78%
    );
  mix-blend-mode: soft-light;
  opacity: calc(var(--pass-glare, 0.55) * 0.72);
  pointer-events: none;
}

.zf-profile__scrim {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: linear-gradient(
    180deg,
    rgba(15, 23, 42, 0) 54%,
    rgba(15, 23, 42, 0.24) 76%,
    rgba(15, 23, 42, 0.62) 100%
  );
  pointer-events: none;
}

.zf-profile__tile-bar {
  position: absolute;
  left: 11px;
  right: 10px;
  bottom: 9px;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}

.zf-profile__role-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11.2px;
  font-weight: 590;
  letter-spacing: -0.005em;
  color: rgba(255, 255, 255, 0.96);
  text-shadow: 0 1px 3px rgba(15, 23, 42, 0.36);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zf-profile__role-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #34D399;
  box-shadow: 0 0 0 2.5px rgba(52, 211, 153, 0.24);
  flex-shrink: 0;
}

.zf-profile__zoom-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3.5px 8.5px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.90);
  box-shadow:
    0 4px 12px rgba(15, 23, 42, 0.20),
    inset 0 0 0 1px rgba(255, 255, 255, 0.95);
  color: #141821;
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', sans-serif);
  font-size: 10.4px;
  font-weight: 630;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
  pointer-events: none;
  transition: transform 160ms ease, background 160ms ease, color 160ms ease;
}

.zf-card-swap__slot[data-front] .zf-profile__zoom-btn {
  pointer-events: auto;
  cursor: pointer;
}

.zf-profile__zoom-btn svg {
  width: 11px;
  height: 11px;
  flex-shrink: 0;
}

@media (hover: hover) and (pointer: fine) {
  .zf-card-swap__slot[data-front] .zf-profile__zoom-btn:hover {
    background: #FFFFFF;
    color: #2563EB;
    transform: translateY(-1px);
  }
}

.zf-profile__tile-rim {
  position: absolute;
  inset: 0;
  z-index: 6;
  border-radius: inherit;
  box-shadow:
    inset 0 0 0 1px rgba(15, 23, 42, 0.085),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
  pointer-events: none;
}

/* ReactBits ProfileCard Porcelain Identity Footer */
.zf-profile__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(15, 23, 42, 0.068);
  flex-shrink: 0;
}

.zf-profile__user {
  display: flex;
  align-items: center;
  gap: 9.5px;
  min-width: 0;
  flex: 1;
}

.zf-profile__avatar-wrap {
  position: relative;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
}

.zf-profile__avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  background: #E2E8F0;
  box-shadow:
    0 3px 8px rgba(15, 23, 42, 0.12),
    inset 0 0 0 1.5px #FFFFFF,
    0 0 0 1px rgba(15, 23, 42, 0.08);
}

.zf-profile__avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 20%;
  pointer-events: none;
}

.zf-profile__online-dot {
  position: absolute;
  right: -0.5px;
  bottom: -0.5px;
  width: 9.5px;
  height: 9.5px;
  border-radius: 50%;
  background: #10B981;
  box-shadow: 0 0 0 2px #FFFFFF;
}

.zf-profile__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.zf-profile__name-line {
  display: flex;
  align-items: baseline;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.2;
}

.zf-profile__cn {
  font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
  font-size: 15px;
  font-weight: 650;
  color: #141821;
}

.zf-profile__en {
  font-family: var(--font-serif, 'Newsreader', Georgia, serif);
  font-size: 13px;
  font-weight: 500;
  font-style: italic;
  color: #334155;
}

.zf-profile__sub-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #64748B;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.22;
}

.zf-profile__handle {
  font-weight: 620;
  color: #1E3A8A;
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

/* ==================== Cards 1-3: Framed 16:10 Media Architectural Cards ==================== */
.zf-media-card__body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 11px 14px 12px;
  box-sizing: border-box;
}

.zf-media-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 26px;
  flex-shrink: 0;
}

.zf-media-card__eyebrow {
  font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.055em;
  color: #64748B;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zf-media-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8.5px;
  border-radius: 999px;
  background: rgba(37, 99, 235, 0.088);
  box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.17);
  font-size: 10.5px;
  font-weight: 640;
  color: #1E3A8A;
  white-space: nowrap;
  flex-shrink: 0;
}

.zf-media-card__badge::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #2563EB;
}

.zf-media-card__frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  margin-top: 7px;
  border-radius: 11px;
  overflow: hidden;
  background: #E9EFFA;
  flex-shrink: 0;
}

.zf-media-card__frame img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}

.zf-media-card__frame::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px var(--swap-media-edge);
  pointer-events: none;
}

.zf-media-card__title {
  margin: 10px 0 0;
  font-size: 14.5px;
  font-weight: 650;
  line-height: 1.28;
  letter-spacing: -0.015em;
  color: #141821;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zf-media-card__caption {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.44;
  color: #475569;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.zf-media-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 7px;
  border-top: 1px solid rgba(15, 23, 42, 0.068);
}

.zf-media-card__meta {
  font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 9.5px;
  font-weight: 550;
  letter-spacing: 0.045em;
  color: #717A8C;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.zf-media-card__cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4.5px 10.5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #FFFFFF 0%, #F4F7FE 100%);
  box-shadow:
    0 2px 6px rgba(30, 58, 138, 0.08),
    inset 0 0 0 1px rgba(37, 99, 235, 0.22),
    inset 0 1px 0 #FFFFFF;
  font-size: 11.5px;
  font-weight: 620;
  color: #1E3A8A;
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
  pointer-events: none;
  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
}

.zf-card-swap__slot[data-front] .zf-media-card__cta {
  pointer-events: auto;
  cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  .zf-card-swap__slot[data-front] .zf-media-card__cta:hover {
    background: #2563EB;
    color: #FFFFFF;
    box-shadow:
      0 4px 12px rgba(37, 99, 235, 0.26),
      inset 0 0 0 1px #2563EB;
    transform: translateY(-1px);
  }
}

/* ==================== Bottom Deck Pager & Prev/Next Bar ==================== */
.zf-deck-controls {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  max-width: 100%;
  padding: 4px 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.84);
  box-shadow:
    0 8px 20px -12px rgba(15, 23, 42, 0.14),
    inset 0 0 0 1px rgba(15, 23, 42, 0.075),
    inset 0 1px 0 #FFFFFF;
  box-sizing: border-box;
}

.zf-deck-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #475569;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 150ms ease, color 150ms ease, transform 150ms ease;
}

.zf-deck-nav-btn svg {
  width: 14px;
  height: 14px;
}

@media (hover: hover) and (pointer: fine) {
  .zf-deck-nav-btn:hover {
    background: rgba(15, 23, 42, 0.055);
    color: #141821;
  }
}

.zf-deck-nav-btn:active {
  transform: scale(0.93);
}

.zf-deck-nav-btn:focus-visible,
.zf-deck-pill:focus-visible {
  outline: 2px solid #2563EB;
  outline-offset: 2px;
}

.zf-deck-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.zf-deck-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #64748B;
  font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', system-ui, sans-serif);
  font-size: 11.5px;
  font-weight: 560;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease,
    padding 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.zf-deck-pill__num {
  font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 10.5px;
  font-weight: 640;
  font-variant-numeric: tabular-nums;
}

.zf-deck-pill__lbl {
  display: none;
}

.zf-deck-pill[aria-current='true'] {
  padding: 0 11px;
  background: #FFFFFF;
  color: #141821;
  font-weight: 640;
  box-shadow:
    0 2px 6px rgba(15, 23, 42, 0.09),
    inset 0 0 0 1px rgba(37, 99, 235, 0.18);
}

.zf-deck-pill[aria-current='true'] .zf-deck-pill__num {
  color: #2563EB;
}

.zf-deck-pill[aria-current='true'] .zf-deck-pill__lbl {
  display: inline;
}

@media (hover: hover) and (pointer: fine) {
  .zf-deck-pill[aria-current='false']:hover {
    background: rgba(15, 23, 42, 0.045);
    color: #1E293B;
  }
}

/* ==================== Responsive Ergonomics (768 / 390 / 360 — Zero Overflow) ==================== */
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
  .zf-deck-controls {
    gap: 3px;
    padding: 3.5px 4px;
  }
  .zf-deck-pill {
    padding: 0 7.5px;
    font-size: 11px;
  }
  .zf-deck-pill[aria-current='true'] {
    padding: 0 9.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .zf-hero-rs__item,
  #heroLensNote,
  .zf-deck-pill,
  .zf-deck-nav-btn,
  .zf-media-card__cta {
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

  /* ==================== Part B: Vanilla ES6 Port of ReactBits CardSwap 3D Studio Deck ==================== */

  const PERSPECTIVE = 900;
  const PAD = 20;
  const AXES = ['x', 'y', 'z', 'r', 'p'];
  const DOWN = { x: 0, y: 1 };

  function computeStackBounds({ width, height, cardDistance, verticalDistance, depth, skewAmount, visible, hoverSpread }) {
    const slope = Math.tan((skewAmount * Math.PI) / 180);
    const spread = 1 + Math.max(0, hoverSpread);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < visible; i++) {
      const scale = PERSPECTIVE / (PERSPECTIVE + i * depth);
      for (const u of [-width / 2, width / 2]) {
        for (const v of [-height / 2, height / 2]) {
          const x = (i * cardDistance * spread + u) * scale;
          const y = (-i * verticalDistance * spread + v + u * slope) * scale;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return {
      width: Math.ceil(maxX - minX + PAD * 2),
      height: Math.ceil(maxY - minY + PAD * 2),
      originX: PAD - minX,
      originY: PAD - minY
    };
  }

  let personaLbEl = null;

  function openPersonaLightbox(card, initialMode = 'portrait') {
    if (typeof document === 'undefined' || !card) return;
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
              <button type="button" class="zf-persona-lb__tab" role="tab" data-lb-mode="portrait" aria-selected="true">主理人肖像 · Studio</button>
              <button type="button" class="zf-persona-lb__tab" role="tab" data-lb-mode="sheet" aria-selected="false">三视图设定板 · ZFilm 资产流</button>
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
          personaLbEl.__applyMode(tab.getAttribute('data-lb-mode') || 'portrait');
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
        imgEl.src = isSheet ? card.sheetSrc : card.portraitSrc;
        imgEl.style.objectPosition = isSheet ? 'center 12%' : 'center 18%';
      }
      if (capEl) {
        capEl.textContent = isSheet
          ? '赵立豪 · Mario Zhao Fan — Daylight-Porcelain 三视图角色设定板（1:1 骨相、黑框双铆钉眼镜、右耳银饰与全黑廓形一致性锁定）'
          : '赵立豪 · Mario Zhao Fan（@晚上睡不赵）— AIGC 导演 · OpenAI Codex & Anthropic Claude 双认证工程师 · FDE 前沿部署架构师';
      }
    };

    personaLbEl.__applyMode(initialMode);
    requestAnimationFrame(() => {
      if (personaLbEl) personaLbEl.classList.add('is-open');
    });
  }

  function buildPassCardHTML(card) {
    return `
      <div class="zf-card-swap__card zf-card-swap__card--pass" data-persona-mode="portrait">
        <div class="zf-pass__brush" aria-hidden="true"></div>
        <div class="zf-pass__glare" aria-hidden="true"></div>
        <div class="zf-pass__body">
          <div class="zf-pass__top">
            <span class="zf-pass__serial">
              <svg class="zf-pass__badge-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 1.5L10.1 2.9L12.6 2.8L13.2 5.2L15 7L13.9 9.3L14.5 11.7L12.2 12.7L10.8 14.8L8.4 14.1L6 14.8L4.6 12.7L2.3 11.7L2.9 9.3L1.8 7L3.6 5.2L4.2 2.8L6.7 2.9L8 1.5Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
                <path d="M5.7 8.1L7.3 9.7L10.6 6.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <span>${card.topBadge}</span>
            </span>
            <div class="zf-profile__mode-seg" role="tablist" aria-label="主理人肖像与设定板切换">
              <button type="button" class="zf-profile__mode-btn" role="tab" data-persona-view="portrait" aria-selected="true">肖像</button>
              <button type="button" class="zf-profile__mode-btn" role="tab" data-persona-view="sheet" aria-selected="false">设定板</button>
            </div>
          </div>

          <div class="zf-profile__tile">
            <img
              class="zf-profile__photo zf-profile__photo--portrait"
              src="${card.portraitSrc}"
              alt="${card.cnName} ${card.enName} 主理人肖像"
              loading="eager"
              fetchpriority="high"
              decoding="async"
              draggable="false"
            />
            <img
              class="zf-profile__photo zf-profile__photo--sheet"
              src="${card.sheetSrc}"
              alt="${card.cnName} ${card.enName} 三视图角色设定板"
              loading="lazy"
              decoding="async"
              draggable="false"
            />
            <span class="zf-profile__foil" aria-hidden="true"></span>
            <span class="zf-profile__scrim" aria-hidden="true"></span>
            <div class="zf-profile__tile-bar">
              <span class="zf-profile__role-tag">
                <span class="zf-profile__role-dot" aria-hidden="true"></span>
                <span data-persona-role-lbl="1">${card.roleCaption}</span>
              </span>
              <button type="button" class="zf-profile__zoom-btn" data-persona-zoom="1" title="高清检视主理人肖像与三视图设定板" aria-label="高清检视主理人形象">
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M9.8 2.5H13.5V6.2M6.2 13.5H2.5V9.8M13.5 2.5L9.2 6.8M2.5 13.5L6.8 9.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span>高清</span>
              </button>
            </div>
            <span class="zf-profile__tile-rim" aria-hidden="true"></span>
          </div>

          <div class="zf-profile__footer">
            <div class="zf-profile__user">
              <div class="zf-profile__avatar-wrap">
                <div class="zf-profile__avatar">
                  <img src="${card.avatarSrc}" alt="" loading="eager" decoding="async" draggable="false" />
                </div>
                <span class="zf-profile__online-dot" aria-hidden="true"></span>
              </div>
              <div class="zf-profile__meta">
                <div class="zf-profile__name-line">
                  <span class="zf-profile__cn">${card.cnName}</span>
                  <span class="zf-profile__en">${card.enName}</span>
                </div>
                <div class="zf-profile__sub-line">
                  <span class="zf-profile__handle">${card.handle}</span>
                  <span>· ${card.subMeta}</span>
                </div>
              </div>
            </div>
            <a class="zf-media-card__cta" href="${card.ctaHref}">${card.ctaLabel}</a>
          </div>
        </div>
        <span class="zf-card-swap__rim" aria-hidden="true"></span>
      </div>
    `;
  }

  function buildMediaCardHTML(card) {
    const extAttrs = card.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `
      <div class="zf-card-swap__card zf-card-swap__card--media">
        <div class="zf-media-card__body">
          <div class="zf-media-card__top">
            <span class="zf-media-card__eyebrow">${card.eyebrow}</span>
            <span class="zf-media-card__badge">${card.badge}</span>
          </div>
          <div class="zf-media-card__frame">
            <img src="${card.image}" alt="${card.alt}" loading="eager" decoding="async" draggable="false" />
          </div>
          <h3 class="zf-media-card__title">${card.title}</h3>
          <p class="zf-media-card__caption">${card.caption}</p>
          <div class="zf-media-card__footer">
            <span class="zf-media-card__meta">${card.metaTag} · ${card.code}</span>
            <a class="zf-media-card__cta" href="${card.href}"${extAttrs}>${card.ctaLabel}</a>
          </div>
        </div>
        <span class="zf-card-swap__rim" aria-hidden="true"></span>
      </div>
    `;
  }

  function mountCardSwapDeck(rootEl, { cards = DECK_CARDS, onFrontChange } = {}) {
    if (!rootEl) return null;
    rootEl.innerHTML = '';

    const settings = {
      width: 396,
      height: 390,
      dx: 34,
      dy: 32,
      dz: 80,
      skew: 3.5,
      visible: 4,
      delay: 6800,
      autoplay: true,
      pauseOnHover: true,
      draggable: true,
      speed: 1,
      bounce: 0.30,
      parallax: 0.45,
      hoverSpread: 0.14,
      dim: 0.40,
      cardRadius: 20
    };

    settings.bounds = computeStackBounds({
      width: settings.width,
      height: settings.height,
      cardDistance: settings.dx,
      verticalDistance: settings.dy,
      depth: settings.dz,
      skewAmount: settings.skew,
      visible: settings.visible,
      hoverSpread: settings.hoverSpread
    });

    const shell = document.createElement('div');
    shell.className = 'zf-deck-shell';

    const swapRoot = document.createElement('div');
    swapRoot.className = 'zf-card-swap';
    swapRoot.tabIndex = 0;
    swapRoot.setAttribute('role', 'region');
    swapRoot.setAttribute('aria-roledescription', 'carousel');
    swapRoot.setAttribute('aria-label', '赵立豪 Studio 3D 资质与代表作卡组');
    swapRoot.style.setProperty('--swap-w', `${settings.width}px`);
    swapRoot.style.setProperty('--swap-h', `${settings.height}px`);
    swapRoot.style.setProperty('--swap-ox', `${settings.bounds.originX}px`);
    swapRoot.style.setProperty('--swap-oy', `${settings.bounds.originY}px`);
    swapRoot.style.setProperty('--swap-stage-w', `${settings.bounds.width}px`);
    swapRoot.style.setProperty('--swap-stage-h', `${settings.bounds.height}px`);
    swapRoot.style.setProperty('--swap-radius', `${settings.cardRadius}px`);

    const sizer = document.createElement('div');
    sizer.className = 'zf-card-swap__sizer';
    sizer.setAttribute('aria-hidden', 'true');
    swapRoot.appendChild(sizer);

    const stage = document.createElement('div');
    stage.className = 'zf-card-swap__stage';
    swapRoot.appendChild(stage);

    const count = cards.length;
    const slotEls = [];
    const shadeEls = [];
    let passCardEl = null;

    cards.forEach((card, index) => {
      const slotEl = document.createElement('div');
      slotEl.className = 'zf-card-swap__slot';
      slotEl.setAttribute('data-swap-index', String(index));
      slotEl.innerHTML =
        (card.kind === 'pass' ? buildPassCardHTML(card) : buildMediaCardHTML(card)) +
        '<span class="zf-card-swap__shade" aria-hidden="true"></span>';
      stage.appendChild(slotEl);
      slotEls.push(slotEl);
      shadeEls.push(slotEl.querySelector('.zf-card-swap__shade'));
      if (index === 0) {
        passCardEl = slotEl.querySelector('.zf-card-swap__card--pass');
      }
    });

    if (passCardEl && cards[0]) {
      const modeBtns = passCardEl.querySelectorAll('[data-persona-view]');
      const roleLbl = passCardEl.querySelector('[data-persona-role-lbl]');
      const zoomBtn = passCardEl.querySelector('[data-persona-zoom]');
      const setPersonaMode = nextMode => {
        const isSheet = nextMode === 'sheet';
        passCardEl.setAttribute('data-persona-mode', isSheet ? 'sheet' : 'portrait');
        modeBtns.forEach(btn => {
          btn.setAttribute(
            'aria-selected',
            btn.getAttribute('data-persona-view') === (isSheet ? 'sheet' : 'portrait') ? 'true' : 'false'
          );
        });
        if (roleLbl) {
          roleLbl.textContent = isSheet ? (cards[0].sheetCaption || cards[0].roleCaption) : cards[0].roleCaption;
        }
      };
      modeBtns.forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          state.manualHoldUntil = performance.now() + 14000;
          scheduleAuto();
          setPersonaMode(btn.getAttribute('data-persona-view') || 'portrait');
        });
      });
      if (zoomBtn) {
        zoomBtn.addEventListener('click', e => {
          e.stopPropagation();
          state.manualHoldUntil = performance.now() + 16000;
          scheduleAuto();
          openPersonaLightbox(cards[0], passCardEl.getAttribute('data-persona-mode') || 'portrait');
        });
      }
    }

    /* Bottom Deck Pager & Prev/Next Bar */
    const controls = document.createElement('div');
    controls.className = 'zf-deck-controls';
    controls.setAttribute('aria-label', '3D 卡组切换控制栏');

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'zf-deck-nav-btn';
    prevBtn.setAttribute('aria-label', '上一张卡片');
    prevBtn.innerHTML = `
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    controls.appendChild(prevBtn);

    const pillsWrap = document.createElement('div');
    pillsWrap.className = 'zf-deck-pills';

    const pillBtns = cards.map((card, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zf-deck-pill';
      btn.setAttribute('data-deck-target', String(index));
      btn.setAttribute('aria-current', index === 0 ? 'true' : 'false');
      btn.setAttribute('aria-label', `切换至卡片 0${index + 1}：${card.shortLabel}`);
      btn.innerHTML = `<span class="zf-deck-pill__num">0${index + 1}</span><span class="zf-deck-pill__lbl">· ${card.shortLabel}</span>`;
      pillsWrap.appendChild(btn);
      return btn;
    });
    controls.appendChild(pillsWrap);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'zf-deck-nav-btn';
    nextBtn.setAttribute('aria-label', '下一张卡片');
    nextBtn.innerHTML = `
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    controls.appendChild(nextBtn);

    shell.appendChild(swapRoot);
    shell.appendChild(controls);
    rootEl.appendChild(shell);

    /* 240Hz 5-Axis Spring Physics Engine */
    const reduce = prefersReducedMotion();
    const now0 = performance.now();

    const deck = cards.map((_, index) => ({
      el: slotEls[index],
      shade: shadeEls[index],
      index,
      pos: index,
      from: index,
      hold: 0,
      nudge: 0,
      phase: 'rest',
      dir: { x: 0, y: 1 },
      tilt: 0,
      top: 0,
      under: false,
      x: 0,
      y: 0,
      z: 0,
      r: 0,
      p: index,
      v: { x: 0, y: 0, z: 0, r: 0, p: 0 }
    }));

    const state = {
      order: deck.map(c => c.index),
      raf: 0,
      last: 0,
      timer: 0,
      queue: [],
      layers: 0,
      scale: 1,
      hovered: false,
      overCard: false,
      inView: true,
      drag: null,
      spread: 0,
      spreadV: 0,
      px: 0,
      py: 0,
      pvx: 0,
      pvy: 0,
      tx: 0,
      ty: 0,
      glareX: 30,
      glareY: 22,
      glareTargetX: 30,
      glareTargetY: 22,
      glareAmt: 0.55,
      glareTargetAmt: 0.55,
      dragged: false,
      manualHoldUntil: 0
    };

    const slotCoord = position => {
      const q = Math.min(position, settings.visible);
      const spread = 1 + state.spread;
      return {
        x: q * settings.dx * spread,
        y: -q * settings.dy * spread,
        z: -q * settings.dz,
        r: 0,
        p: q
      };
    };

    const clearance = dir => Math.abs(dir.x) * settings.width + Math.abs(dir.y) * settings.height + 12;

    const targetOf = (card, time) => {
      if (card.phase === 'exit') {
        const base = slotCoord(0);
        const reach = clearance(card.dir) * 1.28;
        return {
          x: base.x + card.dir.x * reach,
          y: base.y + card.dir.y * reach,
          z: base.z,
          r: card.tilt,
          p: 0
        };
      }
      if (card.phase === 'enter') {
        const base = slotCoord(0);
        return {
          x: base.x,
          y: base.y + clearance(DOWN) * 1.28,
          z: base.z,
          r: 0,
          p: card.p
        };
      }
      const position = (time < card.hold ? card.from : card.pos) + card.nudge;
      return slotCoord(Math.max(0, position));
    };

    const layerOf = card => {
      if (card.top) return 1000 + card.top;
      if (card.under) return 1;
      return 10 + (count - card.pos) * 2;
    };

    const writeCard = card => {
      const el = card.el;
      if (!el) return;
      el.style.transform = `translate3d(${card.x.toFixed(2)}px, ${card.y.toFixed(2)}px, ${card.z.toFixed(2)}px) rotate(${card.r.toFixed(3)}deg) skewY(${settings.skew}deg)`;
      el.style.zIndex = String(layerOf(card));
      const fade = clamp(settings.visible - card.p, 0, 1);
      el.style.opacity = fade < 1 ? fade.toFixed(3) : '';
      el.style.visibility = fade <= 0.001 ? 'hidden' : '';
      if (card.shade) {
        const depthT = clamp(card.p / Math.max(1, settings.visible - 1), 0, 1);
        card.shade.style.opacity = (settings.dim * 0.65 * depthT).toFixed(3);
      }
      el.style.cursor =
        card.phase === 'drag' ? 'grabbing' : card.pos > 0 ? 'pointer' : settings.draggable ? 'grab' : '';
      if (card.pos === 0) el.setAttribute('data-front', '');
      else el.removeAttribute('data-front');
    };

    const writeStage = () => {
      const ox = settings.bounds.originX + state.px;
      const oy = settings.bounds.originY + state.py;
      stage.style.perspectiveOrigin = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
      if (passCardEl) {
        passCardEl.style.setProperty('--pass-gx', `${state.glareX.toFixed(1)}%`);
        passCardEl.style.setProperty('--pass-gy', `${state.glareY.toFixed(1)}%`);
        passCardEl.style.setProperty('--pass-glare', state.glareAmt.toFixed(3));
        const shiftX = prefersReducedMotion() ? 0 : ((state.glareX - 50) / 50) * -5.2;
        const shiftY = prefersReducedMotion() ? 0 : ((state.glareY - 50) / 50) * -4.2;
        passCardEl.style.setProperty('--pc-shift-x', `${shiftX.toFixed(2)}px`);
        passCardEl.style.setProperty('--pc-shift-y', `${shiftY.toFixed(2)}px`);
      }
    };

    const syncPills = () => {
      const frontIdx = state.order[0];
      pillBtns.forEach((btn, idx) => {
        btn.setAttribute('aria-current', idx === frontIdx ? 'true' : 'false');
      });
      if (typeof onFrontChange === 'function') {
        onFrontChange(frontIdx);
      }
    };

    const integrateCard = (card, target, omega, zeta, dt) => {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of AXES) {
          const velocity = card.v[axis] + (k * (target[axis] - card[axis]) - d * card.v[axis]) * h;
          card.v[axis] = velocity;
          card[axis] += velocity * h;
        }
      }
    };

    const stepScalar = (value, velocity, target, omega, zeta, dt) => {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      let x = value;
      let v = velocity;
      for (let i = 0; i < steps; i++) {
        v += (k * (target - x) - d * v) * h;
        x += v * h;
      }
      return [x, v];
    };

    const frame = time => {
      state.raf = 0;
      const reducedNow = prefersReducedMotion();
      const dt = state.last ? Math.min(0.05, (time - state.last) / 1000) : 1 / 60;
      state.last = time;
      const restOmega = TAU * 1.7 * settings.speed;
      const restZeta = reducedNow ? 1 : 1 - 0.72 * settings.bounce;
      const exitOmega = TAU * 1.9 * settings.speed;
      let busy = false;

      const spreadTarget = state.hovered && !reducedNow ? settings.hoverSpread : 0;
      [state.spread, state.spreadV] = stepScalar(state.spread, state.spreadV, spreadTarget, TAU * 1.4, 0.9, dt);
      [state.px, state.pvx] = stepScalar(state.px, state.pvx, reducedNow ? 0 : state.tx, TAU * 1.1, 1, dt);
      [state.py, state.pvy] = stepScalar(state.py, state.pvy, reducedNow ? 0 : state.ty, TAU * 1.1, 1, dt);

      const glareLerp = 1 - Math.exp(-dt * 12);
      state.glareX += (state.glareTargetX - state.glareX) * glareLerp;
      state.glareY += (state.glareTargetY - state.glareY) * glareLerp;
      state.glareAmt += (state.glareTargetAmt - state.glareAmt) * glareLerp;

      if (
        Math.abs(state.spread - spreadTarget) > 0.0005 ||
        Math.abs(state.spreadV) > 0.0005 ||
        Math.abs(state.px - (reducedNow ? 0 : state.tx)) > 0.05 ||
        Math.abs(state.py - (reducedNow ? 0 : state.ty)) > 0.05 ||
        Math.abs(state.pvx) + Math.abs(state.pvy) > 0.05 ||
        Math.abs(state.glareTargetX - state.glareX) > 0.08 ||
        Math.abs(state.glareTargetY - state.glareY) > 0.08 ||
        Math.abs(state.glareTargetAmt - state.glareAmt) > 0.004
      ) {
        busy = true;
      }

      writeStage();

      for (const card of deck) {
        if (card.phase === 'drag') {
          busy = true;
          writeCard(card);
          continue;
        }
        const target = targetOf(card, time);
        const moving = card.phase === 'exit' || card.phase === 'enter';
        integrateCard(card, target, moving ? exitOmega : restOmega, moving ? 1 : restZeta, dt);
        if (card.phase === 'exit') {
          const base = slotCoord(0);
          const travelled = (card.x - base.x) * card.dir.x + (card.y - base.y) * card.dir.y;
          if (travelled >= clearance(card.dir)) {
            card.phase = 'rest';
            card.top = 0;
            card.hold = 0;
          }
        } else if (card.phase === 'enter') {
          const base = slotCoord(0);
          if (card.y - base.y >= clearance(DOWN)) {
            card.phase = 'rest';
            card.under = false;
            card.hold = 0;
          }
        }
        if (card.hold > time || card.phase !== 'rest') busy = true;
        for (const axis of AXES) {
          const posLimit = axis === 'p' ? 0.002 : axis === 'r' ? 0.02 : 0.08;
          const velLimit = axis === 'p' ? 0.015 : axis === 'r' ? 0.15 : 0.6;
          if (Math.abs(target[axis] - card[axis]) > posLimit || Math.abs(card.v[axis]) > velLimit) {
            busy = true;
          }
        }
        writeCard(card);
      }

      if (busy) {
        state.raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
        state.glareX = state.glareTargetX;
        state.glareY = state.glareTargetY;
        state.glareAmt = state.glareTargetAmt;
        writeStage();
        for (const card of deck) {
          if (card.top && card.phase === 'rest') card.top = 0;
          const target = targetOf(card, time);
          for (const axis of AXES) {
            card[axis] = target[axis];
            card.v[axis] = 0;
          }
          writeCard(card);
        }
      }
    };

    const wake = () => {
      if (!state.raf) state.raf = requestAnimationFrame(frame);
    };

    const isPaused = () =>
      prefersReducedMotion() ||
      !settings.autoplay ||
      count < 2 ||
      (settings.pauseOnHover && (state.overCard || state.hovered)) ||
      Boolean(state.drag) ||
      !state.inView ||
      document.visibilityState === 'hidden' ||
      performance.now() < state.manualHoldUntil;

    const scheduleAuto = () => {
      clearTimeout(state.timer);
      state.timer = 0;
      if (isPaused()) return;
      state.timer = window.setTimeout(() => {
        state.timer = 0;
        if (!isPaused()) shift(1);
      }, settings.delay);
    };

    const clearQueue = () => {
      state.queue.forEach(clearTimeout);
      state.queue = [];
    };

    const settleOrder = (time, staggerMs) => {
      state.order.forEach((index, position) => {
        const card = deck[index];
        if (card.pos === position) return;
        card.from = card.pos;
        card.pos = position;
        card.hold = time + Math.max(0, position) * staggerMs;
      });
    };

    const snapOrderImmediate = newOrder => {
      clearQueue();
      state.order = newOrder;
      state.spread = 0;
      state.spreadV = 0;
      state.order.forEach((index, position) => {
        const card = deck[index];
        card.pos = position;
        card.from = position;
        card.hold = 0;
        card.nudge = 0;
        card.phase = 'rest';
        card.top = 0;
        card.under = false;
        const coord = slotCoord(position);
        for (const axis of AXES) {
          card[axis] = coord[axis];
          card.v[axis] = 0;
        }
        writeCard(card);
      });
      syncPills();
    };

    const shift = (direction, options = {}) => {
      if (count < 2) return;
      if (prefersReducedMotion()) {
        const nextOrder =
          direction > 0
            ? [...state.order.slice(1), state.order[0]]
            : [state.order[count - 1], ...state.order.slice(0, count - 1)];
        snapOrderImmediate(nextOrder);
        return;
      }

      const time = performance.now();
      const staggerMs = (0.048 / settings.speed) * 1000;
      if (direction > 0) {
        const front = deck[state.order[0]];
        state.order = [...state.order.slice(1), front.index];
        settleOrder(time, staggerMs);
        front.phase = 'exit';
        front.dir = options.dir || DOWN;
        front.tilt = options.tilt || 0;
        front.top = ++state.layers;
        front.under = false;
        front.nudge = 0;
        front.hold = 0;
        if (options.velocity) {
          front.v.x = options.velocity.x;
          front.v.y = options.velocity.y;
        }
      } else {
        const back = deck[state.order[count - 1]];
        state.order = [back.index, ...state.order.slice(0, count - 1)];
        settleOrder(time, staggerMs);
        back.phase = 'enter';
        back.top = 0;
        back.under = true;
        back.nudge = 0;
        back.hold = 0;
      }
      deck.forEach(card => {
        if (card.phase === 'rest') card.nudge = 0;
      });
      syncPills();
      wake();
      scheduleAuto();
    };

    const bringToFront = (targetIndex, holdMs = 11000) => {
      if (targetIndex < 0 || targetIndex >= count) return;
      clearQueue();
      state.manualHoldUntil = performance.now() + holdMs;
      const pos = state.order.indexOf(targetIndex);
      if (pos <= 0) {
        scheduleAuto();
        return;
      }
      if (prefersReducedMotion()) {
        const rotated = [...state.order.slice(pos), ...state.order.slice(0, pos)];
        snapOrderImmediate(rotated);
        return;
      }
      if (pos === count - 1) {
        shift(-1);
        return;
      }
      const gap = 96 / settings.speed;
      for (let i = 0; i < pos; i++) {
        state.queue.push(
          window.setTimeout(() => {
            if (state.order[0] !== targetIndex) shift(1);
          }, i * gap)
        );
      }
    };

    /* Responsive Fit (Width-driven so height never deadlocks) */
    const fit = () => {
      const availW = swapRoot.clientWidth || rootEl.clientWidth || settings.bounds.width;
      const scale = clamp(Math.min(1, availW / settings.bounds.width), 0.32, 1);
      state.scale = scale;
      sizer.style.height = `${Math.ceil(settings.bounds.height * scale)}px`;
      stage.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
    };

    /* Pointer Parallax, Specular Glare & Drag-and-Fling */
    const onPointerMove = event => {
      if (event.pointerType !== 'touch') {
        const box = swapRoot.getBoundingClientRect();
        const lx = event.clientX - box.left;
        const ly = event.clientY - box.top;
        const nx = clamp((lx / Math.max(1, box.width)) * 2 - 1, -1, 1);
        const ny = clamp((ly / Math.max(1, box.height)) * 2 - 1, -1, 1);
        state.tx = nx * settings.parallax * 0.32 * settings.bounds.width;
        state.ty = ny * settings.parallax * 0.32 * settings.bounds.height;
        state.hovered = true;

        if (passCardEl && state.order[0] === 0) {
          const pBox = passCardEl.getBoundingClientRect();
          if (pBox.width > 0 && pBox.height > 0) {
            state.glareTargetX = clamp(((event.clientX - pBox.left) / pBox.width) * 100, 0, 100);
            state.glareTargetY = clamp(((event.clientY - pBox.top) / pBox.height) * 100, 0, 100);
            state.glareTargetAmt = 0.88;
          }
        }

        const overCard = Boolean(event.target.closest && event.target.closest('[data-swap-index]'));
        if (overCard !== state.overCard) {
          state.overCard = overCard;
          scheduleAuto();
        }
        wake();
      }

      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      const dx = (event.clientX - drag.startX) / state.scale;
      const dy = (event.clientY - drag.startY) / state.scale;
      if (!drag.active) {
        if (event.pointerType === 'touch') {
          if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 7) {
            state.drag = null;
            return;
          }
          if (Math.abs(dx) < 7) return;
        } else if (Math.hypot(dx, dy) < 5) {
          return;
        }
        drag.active = true;
        state.dragged = true;
        clearQueue();
        const card = deck[drag.index];
        card.phase = 'drag';
        card.v = { x: 0, y: 0, z: 0, r: 0, p: 0 };
        try {
          swapRoot.setPointerCapture(event.pointerId);
        } catch (_) {}
        swapRoot.style.cursor = 'grabbing';
      }
      const card = deck[drag.index];
      const base = slotCoord(0);
      card.x = base.x + dx;
      card.y = base.y + dy;
      card.z = base.z;
      card.r = clamp(dx * 0.035, -9, 9);
      card.p = 0;
      const time = performance.now();
      drag.samples.push({ x: card.x, y: card.y, t: time });
      while (drag.samples.length > 2 && time - drag.samples[0].t > 90) {
        drag.samples.shift();
      }
      const progress = clamp(Math.hypot(dx, dy) / (Math.min(settings.width, settings.height) * 0.3), 0, 1);
      const next = deck[state.order[1]];
      if (next && next.phase === 'rest') {
        next.nudge = -0.22 * progress;
      }
      wake();
    };

    const onPointerLeave = event => {
      if (event.pointerType === 'touch') return;
      if (state.drag && state.drag.active) return;
      state.hovered = false;
      state.overCard = false;
      state.tx = 0;
      state.ty = 0;
      state.glareTargetX = 30;
      state.glareTargetY = 22;
      state.glareTargetAmt = 0.55;
      scheduleAuto();
      wake();
    };

    const onPointerDown = event => {
      state.dragged = false;
      if (!settings.draggable || event.button > 0 || count < 2) return;
      if (event.target.closest && event.target.closest('a, button')) return;
      const target = event.target.closest && event.target.closest('[data-swap-index]');
      if (!target || !swapRoot.contains(target)) return;
      const index = Number(target.getAttribute('data-swap-index'));
      if (index !== state.order[0] || deck[index].phase !== 'rest') return;
      state.drag = {
        id: event.pointerId,
        index,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        samples: []
      };
      scheduleAuto();
    };

    const onPointerUp = event => {
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      state.drag = null;
      swapRoot.style.cursor = '';
      if (!drag.active) {
        scheduleAuto();
        return;
      }
      try {
        swapRoot.releasePointerCapture(event.pointerId);
      } catch (_) {}
      const card = deck[drag.index];
      const base = slotCoord(0);
      const first = drag.samples[0];
      const lastSample = drag.samples[drag.samples.length - 1];
      const span = first && lastSample ? Math.max(0.016, (lastSample.t - first.t) / 1000) : 1;
      const velocity =
        first && lastSample && lastSample !== first
          ? { x: (lastSample.x - first.x) / span, y: (lastSample.y - first.y) / span }
          : { x: 0, y: 0 };
      const offset = { x: card.x - base.x, y: card.y - base.y };
      const distance = Math.hypot(offset.x, offset.y);
      const fling = Math.hypot(velocity.x, velocity.y);
      const next = deck[state.order[1]];
      if (next) next.nudge = 0;

      if (
        event.type !== 'pointercancel' &&
        (distance > Math.min(settings.width, settings.height) * 0.27 || fling > 660)
      ) {
        const aim = { x: offset.x + velocity.x * 0.12, y: offset.y + velocity.y * 0.12 };
        const length = Math.hypot(aim.x, aim.y) || 1;
        card.phase = 'rest';
        state.manualHoldUntil = performance.now() + 9000;
        shift(1, {
          dir: { x: aim.x / length, y: aim.y / length },
          tilt: card.r,
          velocity
        });
      } else {
        card.phase = 'rest';
        card.v.x = velocity.x;
        card.v.y = velocity.y;
        wake();
        scheduleAuto();
      }
    };

    const onClick = event => {
      if (state.dragged) {
        state.dragged = false;
        event.preventDefault();
        return;
      }
      if (event.target.closest && event.target.closest('a, button')) return;
      const target = event.target.closest && event.target.closest('[data-swap-index]');
      if (!target || !swapRoot.contains(target)) return;
      const index = Number(target.getAttribute('data-swap-index'));
      const position = state.order.indexOf(index);
      if (position > 0) {
        bringToFront(index);
      }
    };

    const onKeyDown = event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        clearQueue();
        state.manualHoldUntil = performance.now() + 9000;
        shift(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        clearQueue();
        state.manualHoldUntil = performance.now() + 9000;
        shift(-1);
      }
    };

    prevBtn.addEventListener('click', () => {
      clearQueue();
      state.manualHoldUntil = performance.now() + 9000;
      shift(-1);
    });

    nextBtn.addEventListener('click', () => {
      clearQueue();
      state.manualHoldUntil = performance.now() + 9000;
      shift(1);
    });

    pillBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        bringToFront(idx);
      });
    });

    /* Initial Card Placement */
    if (!reduce) {
      deck.forEach(card => {
        const c0 = slotCoord(0);
        Object.assign(card, c0);
        card.from = 0;
        card.hold = now0 + (card.pos * 64) / settings.speed;
      });
    } else {
      deck.forEach(card => {
        Object.assign(card, slotCoord(card.pos));
      });
    }

    fit();
    writeStage();
    deck.forEach(writeCard);
    if (!reduce) wake();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(swapRoot);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(entries => {
            const latest = entries[entries.length - 1];
            state.inView = latest ? latest.isIntersecting : true;
            scheduleAuto();
          })
        : null;
    if (io) io.observe(swapRoot);

    const onVisibility = () => scheduleAuto();

    swapRoot.addEventListener('pointermove', onPointerMove);
    swapRoot.addEventListener('pointerleave', onPointerLeave);
    swapRoot.addEventListener('pointerdown', onPointerDown);
    swapRoot.addEventListener('pointerup', onPointerUp);
    swapRoot.addEventListener('pointercancel', onPointerUp);
    swapRoot.addEventListener('click', onClick);
    swapRoot.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);
    scheduleAuto();

    return {
      next: () => {
        clearQueue();
        state.manualHoldUntil = performance.now() + 9000;
        shift(1);
      },
      prev: () => {
        clearQueue();
        state.manualHoldUntil = performance.now() + 9000;
        shift(-1);
      },
      bringToFront,
      getActiveCard: () => state.order[0],
      fit,
      destroy: () => {
        cancelAnimationFrame(state.raf);
        clearTimeout(state.timer);
        clearQueue();
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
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
      deckApi = mountCardSwapDeck(deckRoot, {
        cards: DECK_CARDS
      });
      deckRoot.__zfDeckApi = deckApi;
    }

    let lensApi = lensRoot && lensRoot.__zfLensApi ? lensRoot.__zfLensApi : null;
    if (lensRoot && (!lensApi || options.force)) {
      if (lensApi && typeof lensApi.destroy === 'function') lensApi.destroy();
      const initialLensValue = lensRoot.getAttribute('data-default-lens') || HERO_LENSES[0].value;
      const initialLens = HERO_LENSES.find(l => l.value === initialLensValue) || HERO_LENSES[0];
      updateLensNote(noteEl, initialLens.note, false);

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
          if (activeDeck && typeof activeDeck.bringToFront === 'function') {
            activeDeck.bringToFront(selected.cardIndex);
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
