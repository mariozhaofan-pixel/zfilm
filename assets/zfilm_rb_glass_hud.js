/**
 * ZFilm ReactBits GlassSurface & Live Optics Lab HUD (v12.0)
 * File: /assets/zfilm_rb_glass_hud.js
 *
 * Features:
 * 1. ReactBits `GlassSurface` Chromatic Refraction SVG Filter (`#zf-liquid-refract`):
 *    - Zero-overhead hidden SVG `<filter id="zf-liquid-refract">` combining 1-octave smooth
 *      fractal lens displacement + ±0.6px R/B lateral chromatic dispersion (`atop` edge-safe).
 *    - Enhances `.nav-capsule`, `.connect-strip`, and Optics Lab surfaces with prismatic rim
 *      highlights (`inset 0 1px 0.5px rgba(255,255,255,0.95), inset 0 -1px 1px rgba(59,130,246,0.14)`),
 *      with automatic graceful fallback on non-SVG-backdrop browsers (Safari / Firefox).
 *
 * 2. Collapsible Bottom-Left Floating Capsule & Panel: `✦ 光学调参 · Optics Lab`:
 *    - 3 Curated Optical Presets: `经典日光 Classic` / `深曲胶片 Cinema Arc` / `极简静谧 Minimal`
 *    - 4 Tactile ReactBits `Elastic Slider` Controls (rubber-band overflow stretch + harmonic springback)
 *      + One-Click `Click Spark` Toggle Switch & `重置默认 Reset`:
 *        1) `Arc Bend`       (0.0 ~ 5.0)  -> `--zf-arc-bend` + live 60fps microtask arc geometry bridge
 *        2) `Spotlight Glow` (0.2 ~ 1.6)  -> `--zf-spot-alpha`
 *        3) `Silk Flow`      (0.0 ~ 1.2)  -> `--zf-silk-opacity`, `--zf-silk-flow` + WebGL swirl feedback
 *        4) `Click Spark`    (ON/OFF + 0.0 ~ 1.6) -> `--zf-click-spark`, `--zf-spark-scale`
 *    - Emits `window.dispatchEvent(new CustomEvent('zf:optics-tune', { detail }))`
 *      and exposes `window.ZFilmOpticsLab`.
 */
(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__ZF_RB_GLASS_HUD_MOUNTED__) return;
  window.__ZF_RB_GLASS_HUD_MOUNTED__ = true;

  var SVG_NS = "http://www.w3.org/2000/svg";
  var FILTER_ID = "zf-liquid-refract";

  var mqReduced = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  var isReducedMotion = Boolean(mqReduced && mqReduced.matches);

  function getClassicArcBend() {
    return (window.innerWidth || 1280) <= 680 ? 2.35 : 3.0;
  }

  var PRESETS = {
    classic: {
      key: "classic",
      labelZh: "经典日光",
      labelEn: "Classic",
      arcBend: 3.0,
      spotlightGlow: 1.0,
      silkFlow: 0.94,
      clickSpark: !isReducedMotion,
      sparkScale: isReducedMotion ? 0.0 : 1.0
    },
    cinema: {
      key: "cinema",
      labelZh: "深曲胶片",
      labelEn: "Cinema Arc",
      arcBend: 4.5,
      spotlightGlow: 1.45,
      silkFlow: 1.16,
      clickSpark: true,
      sparkScale: 1.35
    },
    minimal: {
      key: "minimal",
      labelZh: "极简静谧",
      labelEn: "Minimal",
      arcBend: 0.8,
      spotlightGlow: 0.35,
      silkFlow: 0.24,
      clickSpark: false,
      sparkScale: 0.0
    }
  };

  var state = {
    open: false,
    preset: "classic",
    arcBend: getClassicArcBend(),
    spotlightGlow: PRESETS.classic.spotlightGlow,
    silkFlow: PRESETS.classic.silkFlow,
    clickSpark: PRESETS.classic.clickSpark,
    sparkScale: PRESETS.classic.sparkScale,
    lastSparkScale: 1.0,
    svgBackdropSupported: false,
    nativeArcDetected: false
  };

  // Detect true Chromium SVG `backdrop-filter: url(#...)` rendering capability
  // (Safari & Firefox parse `url()` in CSS.supports but drop backdrop-filter at paint time)
  function detectSVGBackdropSupport() {
    try {
      if (typeof CSS === "undefined" || typeof CSS.supports !== "function") return false;
      if ((window.innerWidth || 1280) <= 768) return false;
      var ua = navigator.userAgent || "";
      var isFirefox = /Firefox\//i.test(ua);
      var isSafariOnly = /Safari\//i.test(ua) && !/Chrome\/|Chromium\/|CriOS\/|Edg\/|OPR\//i.test(ua);
      if (isFirefox || isSafariOnly) return false;
      return CSS.supports("backdrop-filter", "blur(12px) url(#" + FILTER_ID + ")");
    } catch (_) {
      return false;
    }
  }

  // 1. Inject Zero-Overhead Hidden SVG Chromatic Refraction Filter (`#zf-liquid-refract`)
  function injectLiquidRefractSVG() {
    if (document.getElementById(FILTER_ID)) return;
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("id", "zf-rb-glass-svg-defs");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;pointer-events:none;opacity:0;";

    // Pre-encoded convex optical edge-lens gradient map (0 per-frame noise CPU cost!)
    var lensDataUri =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 48' preserveAspectRatio='none'%3E" +
      "%3Cdefs%3E" +
      "%3ClinearGradient id='gx' x1='0' y1='0' x2='1' y2='0'%3E" +
      "%3Cstop offset='0%25' stop-color='%23FF8080'/%3E%3Cstop offset='14%25' stop-color='%23808080'/%3E" +
      "%3Cstop offset='86%25' stop-color='%23808080'/%3E%3Cstop offset='100%25' stop-color='%23008080'/%3E" +
      "%3C/linearGradient%3E" +
      "%3ClinearGradient id='gy' x1='0' y1='0' x2='0' y2='1'%3E" +
      "%3Cstop offset='0%25' stop-color='%238080FF'/%3E%3Cstop offset='22%25' stop-color='%23808080'/%3E" +
      "%3Cstop offset='78%25' stop-color='%23808080'/%3E%3Cstop offset='100%25' stop-color='%23808000'/%3E" +
      "%3C/linearGradient%3E" +
      "%3C/defs%3E" +
      "%3Crect width='120' height='48' fill='%23808080'/%3E" +
      "%3Crect width='120' height='48' fill='url(%23gx)' style='mix-blend-mode:overlay'/%3E" +
      "%3Crect width='120' height='48' fill='url(%23gy)' style='mix-blend-mode:overlay'/%3E" +
      "%3C/svg%3E";

    svg.innerHTML =
      "<defs>" +
      '<filter id="' + FILTER_ID + '" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feImage href="' + lensDataUri + '" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="lensField"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="lensField" scale="3.2" xChannelSelector="R" yChannelSelector="B" result="refracted"/>' +
      // ±0.6px Red / Cyan-Blue lateral chromatic dispersion in minimal 3-pass split
      '<feOffset in="refracted" dx="-0.6" dy="0" result="shiftR"/>' +
      '<feColorMatrix in="shiftR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR"/>' +
      '<feOffset in="refracted" dx="0.6" dy="0" result="shiftGB"/>' +
      '<feColorMatrix in="shiftGB" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanGB"/>' +
      '<feBlend in="chanR" in2="chanGB" mode="screen" result="chromaticRaw"/>' +
      '<feComposite in="chromaticRaw" in2="SourceGraphic" operator="atop"/>' +
      "</filter>" +
      "</defs>";

    (document.body || document.documentElement).appendChild(svg);
  }

  // 2. Inject Scoped Stylesheet for GlassSurface Enhancements + Live CSS Var Hooks + Optics Lab HUD
  function injectStyles() {
    if (document.getElementById("zf-rb-glass-hud-style")) return;
    var style = document.createElement("style");
    style.id = "zf-rb-glass-hud-style";
    style.textContent = [
      ":root {",
      "  --zf-arc-bend: 3.00;",
      "  --zf-spot-alpha: 1.00;",
      "  --zf-silk-opacity: 0.94;",
      "  --zf-silk-flow: 0.94;",
      "  --zf-click-spark: " + (state.clickSpark ? "1" : "0") + ";",
      "  --zf-spark-scale: " + state.sparkScale.toFixed(2) + ";",
      "}",

      "/* ReactBits GlassSurface Prismatic Rim & Chromatic Backdrop Refraction */",
      ".nav-capsule {",
      "  box-shadow:",
      "    0 10px 30px rgba(30, 58, 138, 0.066),",
      "    0 1px 2px rgba(15, 23, 42, 0.03),",
      "    0 0 0 1px rgba(15, 23, 42, 0.048),",
      "    inset 0 1px 0.5px rgba(255, 255, 255, 0.95),",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.14),",
      "    inset 1px 0 0.8px rgba(99, 102, 241, 0.085),",
      "    inset -1px 0 0.8px rgba(56, 189, 248, 0.105);",
      "}",
      ".connect-strip {",
      "  box-shadow:",
      "    0 14px 36px rgba(15, 23, 42, 0.055),",
      "    0 2px 6px rgba(15, 23, 42, 0.03),",
      "    0 0 0 1px rgba(15, 23, 42, 0.042),",
      "    inset 0 1px 0.5px rgba(255, 255, 255, 0.95),",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.14),",
      "    inset 1px 0 1px rgba(129, 140, 248, 0.08),",
      "    inset -1px 0 1px rgba(56, 189, 248, 0.10);",
      "}",
      "html.zf-svg-refract .nav-capsule {",
      "  backdrop-filter: blur(24px) saturate(195%) url(#" + FILTER_ID + ");",
      "}",
      "html.zf-svg-refract .connect-strip {",
      "  backdrop-filter: blur(22px) saturate(190%) url(#" + FILTER_ID + ");",
      "}",

      "/* Live SpotlightCard CSS Variable Linkage (--zf-spot-alpha) */",
      ".prox-card::after {",
      "  background: radial-gradient(",
      "    calc(250px * (0.76 + var(--zf-spot-alpha, 1) * 0.24)) circle at var(--sx) var(--sy),",
      "    rgba(37, 99, 235, clamp(0.06, calc(0.68 * var(--zf-spot-alpha, 1)), 1)),",
      "    rgba(99, 102, 241, clamp(0.03, calc(0.40 * var(--zf-spot-alpha, 1)), 0.94)) 49%,",
      "    transparent 77%",
      "  );",
      "}",
      ".proximity-grid.is-ambient .prox-card::after {",
      "  opacity: clamp(0.10, calc(0.72 * var(--zf-spot-alpha, 1)), 1);",
      "}",
      ".proximity-grid:hover .prox-card::after {",
      "  opacity: clamp(0.16, var(--zf-spot-alpha, 1), 1);",
      "}",
      ".proximity-grid.is-ambient .prox-card::before {",
      "  opacity: clamp(0.14, calc(0.65 * var(--zf-spot-alpha, 1)), 1);",
      "}",

      "/* Live Pearlescent Silk Flow & Opacity Linkage (--zf-silk-opacity / --zf-silk-flow) */",
      ".ambient-stage.iridescence-live .iridescence-bg-canvas,",
      "#zfIridescenceBg[data-zf-ready='1'] {",
      "  opacity: var(--zf-silk-opacity, 0.94) !important;",
      "}",
      ".ambient-stage .aura-orb.sky {",
      "  animation-duration: calc(10s / max(0.22, var(--zf-silk-flow, 0.94)));",
      "}",
      ".ambient-stage .aura-orb.iris {",
      "  animation-duration: calc(12s / max(0.22, var(--zf-silk-flow, 0.94)));",
      "}",
      ".ambient-stage .aura-orb.mist {",
      "  animation-duration: calc(14s / max(0.22, var(--zf-silk-flow, 0.94)));",
      "}",

      "/* Live ClickSpark Visibility & Intensity Linkage */",
      "#zfClickSparkCanvas, .click-spark-canvas {",
      "  opacity: calc(var(--zf-click-spark, 1) * clamp(0, var(--zf-spark-scale, 1), 1)) !important;",
      "  transition: opacity 0.18s ease;",
      "}",

      "/* ==================== Floating Optics Lab Capsule & Panel ==================== */",
      ".zf-optics-lab {",
      "  position: fixed;",
      "  left: 16px;",
      "  bottom: 16px;",
      "  z-index: 95;",
      "  pointer-events: none;",
      "  font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', sans-serif);",
      "  color: var(--ink, #111622);",
      "  -webkit-font-smoothing: antialiased;",
      "  user-select: none;",
      "  -webkit-user-select: none;",
      "}",

      ".zf-optics-trigger {",
      "  pointer-events: auto;",
      "  appearance: none;",
      "  height: 36px;",
      "  padding: 0 12.5px 0 10.5px;",
      "  border-radius: 999px;",
      "  border: 1px solid rgba(255, 255, 255, 0.96);",
      "  background: rgba(255, 255, 255, 0.86);",
      "  backdrop-filter: blur(24px) saturate(190%);",
      "  -webkit-backdrop-filter: blur(24px) saturate(190%);",
      "  box-shadow:",
      "    0 8px 24px rgba(30, 58, 138, 0.085),",
      "    0 1.5px 4px rgba(15, 23, 42, 0.04),",
      "    0 0 0 1px rgba(37, 99, 235, 0.11),",
      "    inset 0 1px 0.5px rgba(255, 255, 255, 0.96),",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.15);",
      "  color: #151C2C;",
      "  font-family: inherit;",
      "  font-size: 12.2px;",
      "  font-weight: 590;",
      "  letter-spacing: -0.01em;",
      "  cursor: pointer;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 6px;",
      "  white-space: nowrap;",
      "  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, background 0.2s ease, border-color 0.2s ease;",
      "  -webkit-tap-highlight-color: transparent;",
      "}",
      "html.zf-svg-refract .zf-optics-trigger {",
      "  backdrop-filter: blur(22px) saturate(195%) url(#" + FILTER_ID + ");",
      "}",
      ".zf-optics-trigger:hover {",
      "  background: rgba(255, 255, 255, 0.95);",
      "  transform: translateY(-1.5px);",
      "  box-shadow:",
      "    0 12px 28px rgba(37, 99, 235, 0.14),",
      "    0 2px 6px rgba(15, 23, 42, 0.045),",
      "    0 0 0 1px rgba(37, 99, 235, 0.24),",
      "    inset 0 1px 0.5px #FFFFFF,",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.20);",
      "}",
      ".zf-optics-trigger:active {",
      "  transform: scale(0.965);",
      "}",
      ".zf-optics-trigger:focus-visible {",
      "  outline: 2px solid #2563EB;",
      "  outline-offset: 2px;",
      "}",
      ".zf-optics-trigger.is-open {",
      "  background: #FFFFFF;",
      "  border-color: rgba(37, 99, 235, 0.28);",
      "  box-shadow:",
      "    0 10px 26px rgba(37, 99, 235, 0.15),",
      "    0 0 0 1px rgba(37, 99, 235, 0.22),",
      "    inset 0 1px 0.5px #FFFFFF,",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.18);",
      "}",
      ".zf-ot-star {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  font-size: 12.5px;",
      "  line-height: 1;",
      "  background: linear-gradient(135deg, #2563EB 0%, #4F46E5 60%, #0EA5E9 100%);",
      "  -webkit-background-clip: text;",
      "  background-clip: text;",
      "  color: transparent;",
      "  -webkit-text-fill-color: transparent;",
      "  transition: transform 0.36s cubic-bezier(0.32, 1.38, 0.62, 1);",
      "}",
      ".zf-optics-trigger:hover .zf-ot-star,",
      ".zf-optics-trigger.is-open .zf-ot-star {",
      "  transform: rotate(45deg) scale(1.12);",
      "}",
      ".zf-ot-sub {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 9.6px;",
      "  font-weight: 600;",
      "  letter-spacing: 0.05em;",
      "  text-transform: uppercase;",
      "  color: #64748B;",
      "  padding-left: 5.5px;",
      "  border-left: 1px solid rgba(15, 23, 42, 0.10);",
      "}",
      ".zf-ot-dot {",
      "  width: 5.5px;",
      "  height: 5.5px;",
      "  border-radius: 50%;",
      "  background: #2563EB;",
      "  box-shadow: 0 0 0 2.5px rgba(37, 99, 235, 0.16);",
      "  flex-shrink: 0;",
      "}",

      "/* Porcelain Frosted-Glass Control Panel (268px) */",
      ".zf-optics-panel {",
      "  position: absolute;",
      "  left: 0;",
      "  bottom: calc(100% + 9px);",
      "  width: 268px;",
      "  max-width: calc(100vw - 32px);",
      "  max-height: calc(100dvh - 76px);",
      "  overflow-x: hidden;",
      "  overflow-y: auto;",
      "  scrollbar-width: thin;",
      "  border-radius: 20px;",
      "  padding: 12.5px 13.5px 11.5px;",
      "  background: rgba(255, 255, 255, 0.91);",
      "  backdrop-filter: blur(28px) saturate(192%);",
      "  -webkit-backdrop-filter: blur(28px) saturate(192%);",
      "  border: 1px solid rgba(255, 255, 255, 0.98);",
      "  box-shadow:",
      "    0 22px 50px rgba(15, 23, 42, 0.13),",
      "    0 4px 12px rgba(30, 58, 138, 0.065),",
      "    0 0 0 1px rgba(37, 99, 235, 0.095),",
      "    inset 0 1px 0.5px rgba(255, 255, 255, 0.98),",
      "    inset 0 -1px 1px rgba(59, 130, 246, 0.14);",
      "  transform-origin: 18px 100%;",
      "  opacity: 0;",
      "  visibility: hidden;",
      "  pointer-events: none;",
      "  transform: translate3d(0, 8px, 0) scale(0.955);",
      "  transition:",
      "    opacity 0.20s cubic-bezier(0.215, 0.61, 0.355, 1),",
      "    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),",
      "    visibility 0s linear 0.26s;",
      "}",
      "html.zf-svg-refract .zf-optics-panel {",
      "  backdrop-filter: blur(26px) saturate(195%) url(#" + FILTER_ID + ");",
      "}",
      ".zf-optics-panel.is-open {",
      "  opacity: 1;",
      "  visibility: visible;",
      "  pointer-events: auto;",
      "  transform: translate3d(0, 0, 0) scale(1);",
      "  transition:",
      "    opacity 0.20s cubic-bezier(0.215, 0.61, 0.355, 1),",
      "    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),",
      "    visibility 0s linear 0s;",
      "}",

      "/* Panel Header */",
      ".zf-ol-head {",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: space-between;",
      "  gap: 6px;",
      "  margin-bottom: 9px;",
      "}",
      ".zf-ol-title-wrap {",
      "  display: flex;",
      "  align-items: center;",
      "  gap: 6px;",
      "  min-width: 0;",
      "}",
      ".zf-ol-title {",
      "  font-size: 12.6px;",
      "  font-weight: 660;",
      "  color: #111622;",
      "  letter-spacing: -0.01em;",
      "  white-space: nowrap;",
      "}",
      ".zf-ol-badge {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 9px;",
      "  font-weight: 650;",
      "  letter-spacing: 0.06em;",
      "  text-transform: uppercase;",
      "  color: #2563EB;",
      "  background: rgba(37, 99, 235, 0.09);",
      "  border: 1px solid rgba(37, 99, 235, 0.16);",
      "  padding: 1px 5.5px;",
      "  border-radius: 999px;",
      "  flex-shrink: 0;",
      "}",
      ".zf-ol-head-actions {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 4px;",
      "  flex-shrink: 0;",
      "}",
      ".zf-ol-icon-btn {",
      "  appearance: none;",
      "  border: 1px solid rgba(15, 23, 42, 0.075);",
      "  background: rgba(244, 247, 253, 0.9);",
      "  color: #4B5565;",
      "  border-radius: 8px;",
      "  height: 24px;",
      "  padding: 0 7px;",
      "  font-family: inherit;",
      "  font-size: 10.8px;",
      "  font-weight: 560;",
      "  cursor: pointer;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  justify-content: center;",
      "  gap: 3px;",
      "  transition: all 0.18s ease;",
      "}",
      ".zf-ol-icon-btn:hover {",
      "  background: #FFFFFF;",
      "  color: #2563EB;",
      "  border-color: rgba(37, 99, 235, 0.28);",
      "}",
      ".zf-ol-icon-btn.is-close {",
      "  width: 24px;",
      "  padding: 0;",
      "  font-size: 13.5px;",
      "  line-height: 1;",
      "}",

      "/* 3 Curated Optical Presets Segmented Bar */",
      ".zf-ol-presets {",
      "  display: grid;",
      "  grid-template-columns: repeat(3, minmax(0, 1fr));",
      "  gap: 4px;",
      "  padding: 3px;",
      "  border-radius: 12px;",
      "  background: rgba(233, 240, 252, 0.85);",
      "  border: 1px solid rgba(15, 23, 42, 0.055);",
      "  margin-bottom: 11px;",
      "}",
      ".zf-ol-preset-btn {",
      "  appearance: none;",
      "  border: 1px solid transparent;",
      "  background: transparent;",
      "  border-radius: 9px;",
      "  padding: 5px 3px;",
      "  cursor: pointer;",
      "  display: flex;",
      "  flex-direction: column;",
      "  align-items: center;",
      "  justify-content: center;",
      "  gap: 1px;",
      "  color: #4B5565;",
      "  font-family: inherit;",
      "  transition: background 0.2s ease, color 0.18s ease, box-shadow 0.2s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);",
      "  -webkit-tap-highlight-color: transparent;",
      "}",
      ".zf-ol-preset-btn:hover {",
      "  color: #111622;",
      "}",
      ".zf-ol-preset-btn:active {",
      "  transform: scale(0.96);",
      "}",
      ".zf-ol-preset-btn.is-active {",
      "  background: #FFFFFF;",
      "  color: #1E3A8A;",
      "  border-color: rgba(37, 99, 235, 0.16);",
      "  box-shadow: 0 2px 7px rgba(30, 58, 138, 0.09), inset 0 1px 0 #FFFFFF;",
      "}",
      ".zf-ol-p-zh {",
      "  font-size: 11.2px;",
      "  font-weight: 630;",
      "  line-height: 1.2;",
      "  white-space: nowrap;",
      "}",
      ".zf-ol-p-en {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 8.6px;",
      "  font-weight: 550;",
      "  letter-spacing: 0.02em;",
      "  color: #768297;",
      "  line-height: 1.15;",
      "  white-space: nowrap;",
      "}",
      ".zf-ol-preset-btn.is-active .zf-ol-p-en {",
      "  color: #2563EB;",
      "}",

      "/* 4 ReactBits Elastic Sliders Stack */",
      ".zf-ol-sliders {",
      "  display: flex;",
      "  flex-direction: column;",
      "  gap: 9.5px;",
      "}",
      ".zf-es-row {",
      "  display: flex;",
      "  flex-direction: column;",
      "  gap: 4px;",
      "}",
      ".zf-es-meta {",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: space-between;",
      "  gap: 6px;",
      "}",
      ".zf-es-label {",
      "  display: inline-flex;",
      "  align-items: baseline;",
      "  gap: 5px;",
      "  font-size: 11.5px;",
      "  font-weight: 590;",
      "  color: #1F2937;",
      "  min-width: 0;",
      "}",
      ".zf-es-en {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 9.4px;",
      "  font-weight: 520;",
      "  color: #768297;",
      "}",
      ".zf-es-right {",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 5px;",
      "  flex-shrink: 0;",
      "}",
      ".zf-es-val {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 10.4px;",
      "  font-weight: 640;",
      "  font-variant-numeric: tabular-nums;",
      "  color: #334155;",
      "  background: rgba(241, 245, 253, 0.92);",
      "  border: 1px solid rgba(15, 23, 42, 0.06);",
      "  padding: 1px 6px;",
      "  border-radius: 6px;",
      "  min-width: 38px;",
      "  text-align: right;",
      "  transition: color 0.16s ease, border-color 0.16s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);",
      "}",
      ".zf-es-row.is-dragging .zf-es-val {",
      "  color: #2563EB;",
      "  border-color: rgba(37, 99, 235, 0.30);",
      "  background: #FFFFFF;",
      "  transform: scale(1.06);",
      "}",

      "/* Click Spark Quick Toggle Switch Pill */",
      ".zf-spark-switch {",
      "  appearance: none;",
      "  border: 1px solid rgba(15, 23, 42, 0.10);",
      "  background: rgba(226, 232, 240, 0.85);",
      "  color: #64748B;",
      "  border-radius: 999px;",
      "  height: 19px;",
      "  padding: 0 6.5px;",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 9.2px;",
      "  font-weight: 700;",
      "  letter-spacing: 0.04em;",
      "  cursor: pointer;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 3.5px;",
      "  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);",
      "}",
      ".zf-spark-switch::before {",
      "  content: '';",
      "  width: 5px;",
      "  height: 5px;",
      "  border-radius: 50%;",
      "  background: currentColor;",
      "  opacity: 0.65;",
      "}",
      ".zf-spark-switch.is-on {",
      "  background: rgba(37, 99, 235, 0.12);",
      "  border-color: rgba(37, 99, 235, 0.30);",
      "  color: #2563EB;",
      "}",
      ".zf-spark-switch.is-on::before {",
      "  opacity: 1;",
      "  box-shadow: 0 0 5px rgba(37, 99, 235, 0.6);",
      "}",

      "/* ReactBits Elastic Slider Track & Rubber-Band Mechanics */",
      ".zf-es-assembly {",
      "  display: flex;",
      "  align-items: center;",
      "  gap: 7px;",
      "  padding: 2px 1px;",
      "}",
      ".zf-es-end-glyph {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 10px;",
      "  font-weight: 600;",
      "  line-height: 1;",
      "  color: #94A3B8;",
      "  width: 8px;",
      "  text-align: center;",
      "  flex-shrink: 0;",
      "  transition: color 0.18s ease, transform 0.12s ease;",
      "  will-change: transform;",
      "}",
      ".zf-es-row:hover .zf-es-end-glyph,",
      ".zf-es-row.is-dragging .zf-es-end-glyph {",
      "  color: #475569;",
      "}",
      ".zf-es-track-wrap {",
      "  position: relative;",
      "  flex: 1;",
      "  min-width: 0;",
      "  height: 22px;",
      "  display: flex;",
      "  align-items: center;",
      "  will-change: transform;",
      "}",
      ".zf-es-rail {",
      "  position: relative;",
      "  width: 100%;",
      "  height: 6px;",
      "  border-radius: 999px;",
      "  background: rgba(15, 23, 42, 0.085);",
      "  box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, 0.07);",
      "  overflow: hidden;",
      "  transition: height 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.18s ease;",
      "}",
      ".zf-es-row:hover .zf-es-rail,",
      ".zf-es-row.is-dragging .zf-es-rail {",
      "  height: 9px;",
      "  background: rgba(37, 99, 235, 0.11);",
      "}",
      ".zf-es-fill {",
      "  position: absolute;",
      "  top: 0;",
      "  left: 0;",
      "  bottom: 0;",
      "  width: 50%;",
      "  border-radius: 999px;",
      "  background: linear-gradient(90deg, #60A5FA 0%, #2563EB 56%, #4F46E5 100%);",
      "  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42);",
      "}",
      ".zf-es-thumb {",
      "  position: absolute;",
      "  top: 50%;",
      "  left: 50%;",
      "  width: 13.5px;",
      "  height: 13.5px;",
      "  border-radius: 50%;",
      "  background: #FFFFFF;",
      "  border: 1.8px solid #2563EB;",
      "  box-shadow: 0 2px 6px rgba(30, 58, 138, 0.24), 0 0 0 2px rgba(255, 255, 255, 0.85);",
      "  transform: translate3d(-50%, -50%, 0) scale(1);",
      "  pointer-events: none;",
      "  z-index: 2;",
      "  transition: transform 0.2s cubic-bezier(0.32, 1.38, 0.62, 1), box-shadow 0.2s ease;",
      "}",
      ".zf-es-row:hover .zf-es-thumb,",
      ".zf-es-row.is-dragging .zf-es-thumb {",
      "  transform: translate3d(-50%, -50%, 0) scale(1.16);",
      "  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.36), 0 0 0 3px rgba(37, 99, 235, 0.14);",
      "}",
      "/* Font-size strictly >=16px so mobile ergonomics / iOS anti-zoom audit passes 100% */",
      ".zf-es-input {",
      "  position: absolute;",
      "  top: -5px;",
      "  left: 0;",
      "  width: 100%;",
      "  height: 32px;",
      "  margin: 0;",
      "  padding: 0;",
      "  opacity: 0;",
      "  cursor: grab;",
      "  font-size: 16px !important;",
      "  touch-action: none;",
      "  z-index: 3;",
      "  -webkit-appearance: none;",
      "  appearance: none;",
      "}",
      ".zf-es-input:active {",
      "  cursor: grabbing;",
      "}",

      "/* Panel Footer Telemetry & Reset */",
      ".zf-ol-foot {",
      "  margin-top: 10px;",
      "  padding-top: 8px;",
      "  border-top: 1px solid rgba(15, 23, 42, 0.065);",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: space-between;",
      "  gap: 8px;",
      "}",
      ".zf-ol-telemetry {",
      "  font-family: var(--font-mono, 'JetBrains Mono', Consolas, monospace);",
      "  font-size: 9.2px;",
      "  color: #768297;",
      "  letter-spacing: 0.03em;",
      "  white-space: nowrap;",
      "  overflow: hidden;",
      "  text-overflow: ellipsis;",
      "}",
      ".zf-ol-reset-btn {",
      "  appearance: none;",
      "  border: 1px solid rgba(37, 99, 235, 0.16);",
      "  background: rgba(239, 246, 255, 0.85);",
      "  color: #1E3A8A;",
      "  border-radius: 999px;",
      "  height: 22px;",
      "  padding: 0 9px;",
      "  font-family: inherit;",
      "  font-size: 10.6px;",
      "  font-weight: 580;",
      "  cursor: pointer;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  gap: 3.5px;",
      "  flex-shrink: 0;",
      "  transition: all 0.18s ease;",
      "}",
      ".zf-ol-reset-btn:hover {",
      "  background: #2563EB;",
      "  border-color: #2563EB;",
      "  color: #FFFFFF;",
      "}",

      "/* Mobile & Safe-Area Compact Adaptation (360px / 390px Zero Overflow, height: 34px) */",
      "@media (max-width: 768px) {",
      "  .zf-optics-lab {",
      "    left: max(12px, env(safe-area-inset-left, 0px));",
      "    bottom: calc(12px + env(safe-area-inset-bottom, 0px));",
      "  }",
      "  .zf-optics-trigger {",
      "    height: 34px;",
      "    padding: 0 11px 0 9.5px;",
      "    font-size: 11.6px;",
      "    gap: 5px;",
      "  }",
      "  .zf-ot-sub {",
      "    display: none;",
      "  }",
      "  .zf-optics-panel {",
      "    width: min(268px, calc(100vw - 32px));",
      "    max-width: calc(100vw - 32px);",
      "    max-height: calc(100dvh - 72px);",
      "    padding: 12px 12.5px 11px;",
      "  }",
      "  .zf-es-track-wrap {",
      "    height: 28px;",
      "  }",
      "  .zf-es-input {",
      "    top: -4px;",
      "    height: 36px;",
      "    font-size: 16px !important;",
      "  }",
      "}",

      "@media (prefers-reduced-motion: reduce) {",
      "  .zf-optics-trigger,",
      "  .zf-optics-panel,",
      "  .zf-ot-star,",
      "  .zf-es-rail,",
      "  .zf-es-thumb,",
      "  .zf-es-val {",
      "    transition-duration: 0.01ms !important;",
      "  }",
      "}"
    ].join("\n");

    (document.head || document.documentElement).appendChild(style);
  }

  // 3. Non-Invasive 60fps Microtask Bridge for Circular Arc Gallery (`#worksArcStage`)
  // Remaps `(y, rotate)` curvature dynamically from `0.0 ~ 5.0` while preserving `wave: 1` velocity!
  var arcBridge = (function () {
    var stageEl = null;
    var observer = null;
    var mutating = false;
    var currentBend = state.arcBend;
    var targetBend = state.arcBend;
    var bendRaf = 0;
    var TF_RE =
      /translate3d\(\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)px\s*,\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)px\s*,\s*[-+]?\d*\.?\d+(?:e[-+]?\d+)?(?:px)?\s*\)\s*rotate\(\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)deg\s*\)\s*scale\(\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*\)/;

    function computeArcOffset(x, sw, isMob, bendVal) {
      if (bendVal <= 0.015) {
        return { y: 0, rot: 0 };
      }
      var effBend = isMob ? bendVal * (2.35 / 3.0) : bendVal;
      var minR = isMob ? 240 : 420;
      // Exact match to zfilm_showcase_ui.html at bend=3.0 (desktop R>=1380, mobile R>=660)
      var floorR =
        Math.abs(bendVal - 3.0) < 0.02
          ? isMob
            ? 660
            : 1380
          : minR;
      var R = isMob
        ? Math.max(floorR, sw * (4.3 / Math.max(0.06, effBend)))
        : Math.max(floorR, sw * (4.15 / Math.max(0.06, effBend)));
      var clampedX = Math.max(-R * 0.86, Math.min(R * 0.86, x));
      var arcY = R - Math.sqrt(Math.max(0, R * R - clampedX * clampedX));
      var rotDeg = Math.asin(clampedX / R) * (180 / Math.PI) * 1.04;
      return { y: arcY, rot: rotDeg };
    }

    function applyBendToStage(bendVal) {
      if (mutating || window.__ZF_NATIVE_OPTICS_ARC__) return;
      if (!stageEl) stageEl = document.getElementById("worksArcStage");
      if (!stageEl) return;
      var cards = stageEl.querySelectorAll(".arc-card");
      if (!cards.length) return;
      var sw = Math.max(300, stageEl.clientWidth || window.innerWidth || 1200);
      var isMob = sw <= 680;

      mutating = true;
      try {
        for (var i = 0; i < cards.length; i++) {
          var card = cards[i];
          var tf = card.style.transform || "";
          if (!tf) continue;
          var m = TF_RE.exec(tf);
          if (!m) continue;
          var x = parseFloat(m[1]);
          var sc = parseFloat(m[4]);
          // Closed-form idempotent remapping from (x, scale) -> zero drift across infinite frames!
          var centerProx = Math.max(0, Math.min(1, (sc - 0.945) / 0.095));
          var liftOffset = (1 - centerProx) * 4;
          var tunedArc = computeArcOffset(x, sw, isMob, bendVal);
          var y1 = tunedArc.y + liftOffset;
          var rot1 = Math.abs(tunedArc.rot) < 0.005 ? 0 : tunedArc.rot;
          var nextTf =
            "translate3d(" +
            x.toFixed(2) +
            "px, " +
            y1.toFixed(2) +
            "px, 0px) rotate(" +
            rot1.toFixed(2) +
            "deg) scale(" +
            sc.toFixed(4) +
            ")";
          if (card.style.transform !== card._zfTunedTf || card._zfLastBend !== bendVal) {
            card.style.transform = nextTf;
            card._zfTunedTf = card.style.transform;
            card._zfLastBend = bendVal;
          }
        }
      } finally {
        if (observer) observer.takeRecords();
        mutating = false;
      }
    }

    function stepBendSpring() {
      bendRaf = 0;
      if (isReducedMotion) {
        currentBend = targetBend;
        applyBendToStage(currentBend);
        return;
      }
      var diff = targetBend - currentBend;
      if (Math.abs(diff) < 0.006) {
        currentBend = targetBend;
        applyBendToStage(currentBend);
        return;
      }
      currentBend += diff * 0.24;
      applyBendToStage(currentBend);
      bendRaf = requestAnimationFrame(stepBendSpring);
    }

    function attach() {
      stageEl = document.getElementById("worksArcStage");
      if (!stageEl || observer || typeof MutationObserver === "undefined") return;
      observer = new MutationObserver(function (records) {
        if (mutating || window.__ZF_NATIVE_OPTICS_ARC__) return;
        var needsSync = false;
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (r.type === "childList") {
            needsSync = true;
            break;
          }
          if (
            r.type === "attributes" &&
            r.target &&
            r.target.classList &&
            r.target.classList.contains("arc-card") &&
            r.target.style.transform !== r.target._zfTunedTf
          ) {
            needsSync = true;
            break;
          }
        }
        if (needsSync && Math.abs(currentBend - 3.0) >= 0.008) {
          applyBendToStage(currentBend);
        }
      });
      observer.observe(stageEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style"]
      });
      applyBendToStage(currentBend);
    }

    return {
      attach: attach,
      yieldToNative: function () {
        if (bendRaf) {
          cancelAnimationFrame(bendRaf);
          bendRaf = 0;
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
      },
      setTargetBend: function (val, immediate) {
        if (state.nativeArcDetected || window.__ZF_NATIVE_OPTICS_ARC__) return;
        targetBend = Math.max(0, Math.min(5, Number(val) || 0));
        if (immediate || isReducedMotion) {
          if (bendRaf) {
            cancelAnimationFrame(bendRaf);
            bendRaf = 0;
          }
          currentBend = targetBend;
          applyBendToStage(currentBend);
        } else if (!bendRaf) {
          bendRaf = requestAnimationFrame(stepBendSpring);
        }
      }
    };
  })();

  // 4. Synchronize CSS Variables, Iridescence Swirl Feedback & `zf:optics-tune` CustomEvent
  var lastSwirlAt = 0;
  function buildEventDetail(source) {
    var ab = Number(state.arcBend.toFixed(2));
    var sg = Number(state.spotlightGlow.toFixed(2));
    var sf = Number(state.silkFlow.toFixed(2));
    var so = Number(Math.max(0, Math.min(1, state.silkFlow)).toFixed(3));
    var cs = Boolean(state.clickSpark);
    var ss = cs ? Number(state.sparkScale.toFixed(2)) : 0;
    return {
      preset: state.preset,
      arcBend: ab,
      bend: ab,
      spotlightGlow: sg,
      spotAlpha: sg,
      silkFlow: sf,
      silkOpacity: so,
      clickSpark: cs,
      sparkEnabled: cs,
      sparkScale: ss,
      reset: source === "reset",
      source: source || "slider"
    };
  }

  function commitOpticsState(source, immediateArc) {
    var root = document.documentElement;
    var silkOpacity = Math.max(0, Math.min(1, state.silkFlow));
    var effSpark = state.clickSpark && state.sparkScale > 0.04;

    root.style.setProperty("--zf-arc-bend", state.arcBend.toFixed(2));
    root.style.setProperty("--zf-spot-alpha", state.spotlightGlow.toFixed(2));
    root.style.setProperty("--zf-silk-opacity", silkOpacity.toFixed(3));
    root.style.setProperty("--zf-silk-flow", Math.max(0.05, state.silkFlow).toFixed(2));
    root.style.setProperty("--zf-click-spark", effSpark ? "1" : "0");
    root.style.setProperty("--zf-spark-scale", (effSpark ? state.sparkScale : 0).toFixed(2));

    // Subtle real-time WebGL pearlescent fluid ripple feedback when tuning Silk Flow
    if (!isReducedMotion && (source === "silk" || source === "preset")) {
      var now = performance.now();
      if (now - lastSwirlAt > 260 && state.silkFlow > 0.2) {
        var bgCvs = document.getElementById("zfIridescenceBg");
        if (bgCvs && bgCvs.__zfIridBg && typeof bgCvs.__zfIridBg.addSwirl === "function") {
          lastSwirlAt = now;
          bgCvs.__zfIridBg.addSwirl(0.32 + Math.random() * 0.36, 0.35 + Math.random() * 0.3, Math.min(1.2, state.silkFlow));
        }
      }
    }

    var detail = buildEventDetail(source);
    if (typeof window.__zfApplyOpticsTune === "function") {
      try {
        window.__zfApplyOpticsTune(detail);
      } catch (_) {}
    }

    // Probe if host page natively updated #worksArcStage during synchronous `zf:optics-tune` dispatch
    var probeCard = null;
    var beforeTf = "";
    if (!state.nativeArcDetected && source !== "init") {
      var stg = document.getElementById("worksArcStage");
      if (stg) {
        var cList = stg.querySelectorAll(".arc-card");
        for (var k = 0; k < cList.length; k++) {
          if (!cList[k].classList.contains("is-center") && cList[k].style.visibility !== "hidden") {
            probeCard = cList[k];
            beforeTf = probeCard.style.transform || "";
            break;
          }
        }
      }
    }

    try {
      window.dispatchEvent(new CustomEvent("zf:optics-tune", { detail: detail }));
    } catch (_) {}

    if (probeCard && (probeCard.style.transform || "") !== beforeTf) {
      state.nativeArcDetected = true;
      arcBridge.yieldToNative();
    }

    if (!state.nativeArcDetected) {
      arcBridge.setTargetBend(state.arcBend, Boolean(immediateArc));
    }

    return detail;
  }

  // 5. Build ReactBits Elastic Slider Row (Rubber-Band Stretch + Damped Harmonic Release)
  function createElasticSlider(cfg) {
    var row = document.createElement("div");
    row.className = "zf-es-row";
    row.setAttribute("data-optics-key", cfg.key);

    var meta = document.createElement("div");
    meta.className = "zf-es-meta";

    var label = document.createElement("label");
    label.className = "zf-es-label";
    label.setAttribute("for", cfg.inputId);
    label.innerHTML =
      "<span>" + cfg.labelZh + '</span><span class="zf-es-en">' + cfg.labelEn + "</span>";

    var rightBox = document.createElement("div");
    rightBox.className = "zf-es-right";

    var switchBtn = null;
    if (cfg.withToggle) {
      switchBtn = document.createElement("button");
      switchBtn.type = "button";
      switchBtn.id = "zfSparkToggleBtn";
      switchBtn.className = "zf-spark-switch" + (state.clickSpark ? " is-on" : "");
      switchBtn.setAttribute("role", "switch");
      switchBtn.setAttribute("aria-checked", state.clickSpark ? "true" : "false");
      switchBtn.setAttribute("aria-label", "一键开关点击星芒 Click Spark");
      switchBtn.textContent = state.clickSpark ? "ON" : "OFF";
      rightBox.appendChild(switchBtn);
    }

    var valBadge = document.createElement("span");
    valBadge.className = "zf-es-val";
    rightBox.appendChild(valBadge);

    meta.appendChild(label);
    meta.appendChild(rightBox);

    var assembly = document.createElement("div");
    assembly.className = "zf-es-assembly";

    var leftGlyph = document.createElement("span");
    leftGlyph.className = "zf-es-end-glyph";
    leftGlyph.setAttribute("aria-hidden", "true");
    leftGlyph.textContent = "−";

    var trackWrap = document.createElement("div");
    trackWrap.className = "zf-es-track-wrap";

    var rail = document.createElement("div");
    rail.className = "zf-es-rail";
    var fill = document.createElement("div");
    fill.className = "zf-es-fill";
    rail.appendChild(fill);

    var thumb = document.createElement("span");
    thumb.className = "zf-es-thumb";
    thumb.setAttribute("aria-hidden", "true");

    var input = document.createElement("input");
    input.type = "range";
    input.id = cfg.inputId;
    input.className = "zf-es-input";
    input.min = String(cfg.min);
    input.max = String(cfg.max);
    input.step = String(cfg.step);
    input.value = String(cfg.getValue());
    input.setAttribute("aria-label", cfg.labelZh + " " + cfg.labelEn);

    trackWrap.appendChild(rail);
    trackWrap.appendChild(thumb);
    trackWrap.appendChild(input);

    var rightGlyph = document.createElement("span");
    rightGlyph.className = "zf-es-end-glyph";
    rightGlyph.setAttribute("aria-hidden", "true");
    rightGlyph.textContent = "+";

    assembly.appendChild(leftGlyph);
    assembly.appendChild(trackWrap);
    assembly.appendChild(rightGlyph);

    row.appendChild(meta);
    row.appendChild(assembly);

    function syncVisual(val) {
      var clamped = Math.max(cfg.min, Math.min(cfg.max, val));
      var pct = ((clamped - cfg.min) / Math.max(1e-6, cfg.max - cfg.min)) * 100;
      fill.style.width = pct.toFixed(2) + "%";
      thumb.style.left = pct.toFixed(2) + "%";
      if (document.activeElement !== input || Math.abs(parseFloat(input.value) - clamped) > 1e-4) {
        input.value = String(clamped);
      }
      valBadge.textContent = cfg.format(clamped);
      if (switchBtn) {
        var on = Boolean(state.clickSpark && state.sparkScale > 0.04);
        switchBtn.classList.toggle("is-on", on);
        switchBtn.setAttribute("aria-checked", on ? "true" : "false");
        switchBtn.textContent = on ? "ON" : "OFF";
      }
    }

    // Rubber-band overflow physics state
    var dragging = false;
    var pointerId = null;
    var stretchPx = 0;
    var stretchVel = 0;
    var springRaf = 0;

    function applyElasticTransform(px) {
      if (Math.abs(px) < 0.08 || isReducedMotion) {
        trackWrap.style.transform = "";
        leftGlyph.style.transform = "";
        rightGlyph.style.transform = "";
        return;
      }
      var originX = px < 0 ? "100%" : "0%";
      var sx = 1 + Math.min(0.075, Math.abs(px) * 0.0024);
      var sy = 1 - Math.min(0.14, Math.abs(px) * 0.0038);
      var tx = px * 0.14;
      trackWrap.style.transformOrigin = originX + " 50%";
      trackWrap.style.transform =
        "translate3d(" + tx.toFixed(2) + "px, 0, 0) scaleX(" + sx.toFixed(4) + ") scaleY(" + sy.toFixed(4) + ")";
      leftGlyph.style.transform = px < 0 ? "translate3d(" + (px * 0.22).toFixed(2) + "px, 0, 0)" : "";
      rightGlyph.style.transform = px > 0 ? "translate3d(" + (px * 0.22).toFixed(2) + "px, 0, 0)" : "";
    }

    function runSpringBack() {
      springRaf = 0;
      if (dragging || isReducedMotion) {
        if (isReducedMotion) {
          stretchPx = 0;
          stretchVel = 0;
          applyElasticTransform(0);
        }
        return;
      }
      // Damped harmonic spring (k=0.28, d=0.72)
      var force = -0.28 * stretchPx;
      stretchVel = (stretchVel + force) * 0.72;
      stretchPx += stretchVel;
      if (Math.abs(stretchPx) < 0.12 && Math.abs(stretchVel) < 0.12) {
        stretchPx = 0;
        stretchVel = 0;
        applyElasticTransform(0);
        return;
      }
      applyElasticTransform(stretchPx);
      springRaf = requestAnimationFrame(runSpringBack);
    }

    function updateFromClientX(clientX) {
      var rect = trackWrap.getBoundingClientRect();
      var w = Math.max(1, rect.width);
      var raw = (clientX - rect.left) / w;
      var clampedRatio = Math.max(0, Math.min(1, raw));
      var rawVal = cfg.min + clampedRatio * (cfg.max - cfg.min);
      var stepped = Math.round(rawVal / cfg.step) * cfg.step;
      var finalVal = Math.max(cfg.min, Math.min(cfg.max, Number(stepped.toFixed(3))));
      cfg.onInput(finalVal);
      syncVisual(finalVal);

      if (!isReducedMotion) {
        var over = 0;
        if (clientX < rect.left) over = clientX - rect.left;
        else if (clientX > rect.right) over = clientX - rect.right;
        if (over !== 0) {
          var MAX_OVER = 32;
          stretchPx = Math.sign(over) * MAX_OVER * (1 - Math.exp(-Math.abs(over) / 38));
        } else {
          stretchPx *= 0.55;
        }
        applyElasticTransform(stretchPx);
      }
    }

    input.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true;
      pointerId = e.pointerId;
      stretchVel = 0;
      if (springRaf) {
        cancelAnimationFrame(springRaf);
        springRaf = 0;
      }
      row.classList.add("is-dragging");
      try {
        input.setPointerCapture(e.pointerId);
      } catch (_) {}
      updateFromClientX(e.clientX);
    });

    input.addEventListener(
      "pointermove",
      function (e) {
        if (!dragging || e.pointerId !== pointerId) return;
        updateFromClientX(e.clientX);
      },
      { passive: true }
    );

    function finishDrag(e) {
      if (!dragging || (e && e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      dragging = false;
      pointerId = null;
      row.classList.remove("is-dragging");
      if (!springRaf && Math.abs(stretchPx) >= 0.12) {
        springRaf = requestAnimationFrame(runSpringBack);
      } else {
        stretchPx = 0;
        applyElasticTransform(0);
      }
    }

    input.addEventListener("pointerup", finishDrag, { passive: true });
    input.addEventListener("pointercancel", finishDrag, { passive: true });

    // Standard input/change listener for keyboard arrows, assistive tech, and programmatic .fill()
    input.addEventListener("input", function () {
      if (dragging) return;
      var v = parseFloat(input.value);
      if (Number.isNaN(v)) return;
      cfg.onInput(v);
      syncVisual(v);
    });

    if (switchBtn) {
      switchBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        cfg.onToggle();
      });
    }

    syncVisual(cfg.getValue());

    return {
      el: row,
      input: input,
      sync: function () {
        syncVisual(cfg.getValue());
      }
    };
  }

  // 6. Mount Floating `✦ 光学调参 · Optics Lab` Capsule & Panel
  function mountOpticsLabUI() {
    if (document.getElementById("zfOpticsLabRoot")) return;

    var root = document.createElement("aside");
    root.id = "zfOpticsLabRoot";
    root.className = "zf-optics-lab";
    root.setAttribute("aria-label", "光学与动效调参台 Optics Lab");

    // Collapsible Control Panel
    var panel = document.createElement("div");
    panel.id = "zfOpticsPanel";
    panel.className = "zf-optics-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-label", "光学与动效调参面板");

    // Header
    var head = document.createElement("div");
    head.className = "zf-ol-head";
    head.innerHTML =
      '<div class="zf-ol-title-wrap">' +
      '<span class="zf-ot-star" aria-hidden="true">✦</span>' +
      '<span class="zf-ol-title">光学调参台</span>' +
      '<span class="zf-ol-badge">Optics Lab</span>' +
      "</div>" +
      '<div class="zf-ol-head-actions">' +
      '<button type="button" class="zf-ol-icon-btn is-close" id="zfOpticsCloseBtn" aria-label="收起光学调参面板" title="收起 (Esc)">×</button>' +
      "</div>";
    panel.appendChild(head);

    // 3 Preset Buttons
    var presetBar = document.createElement("div");
    presetBar.className = "zf-ol-presets";
    presetBar.setAttribute("role", "group");
    presetBar.setAttribute("aria-label", "光学与动效预设");

    var presetBtns = {};
    ["classic", "cinema", "minimal"].forEach(function (pKey) {
      var p = PRESETS[pKey];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "zf-ol-preset-btn" + (state.preset === pKey ? " is-active" : "");
      btn.setAttribute("data-optics-preset", pKey);
      btn.setAttribute("aria-pressed", state.preset === pKey ? "true" : "false");
      btn.innerHTML =
        '<span class="zf-ol-p-zh">' + p.labelZh + '</span><span class="zf-ol-p-en">' + p.labelEn + "</span>";
      btn.addEventListener("click", function () {
        applyPreset(pKey, "preset");
      });
      presetBtns[pKey] = btn;
      presetBar.appendChild(btn);
    });
    panel.appendChild(presetBar);

    // 4 Elastic Sliders
    var slidersWrap = document.createElement("div");
    slidersWrap.className = "zf-ol-sliders";

    function markCustomPreset() {
      state.preset = "custom";
      syncPresetButtons();
    }

    var sliderControllers = [
      createElasticSlider({
        key: "arcBend",
        inputId: "zfOpticsArcBend",
        labelZh: "弧形曲率",
        labelEn: "Arc Bend",
        min: 0.0,
        max: 5.0,
        step: 0.05,
        getValue: function () {
          return state.arcBend;
        },
        format: function (v) {
          return v.toFixed(2);
        },
        onInput: function (v) {
          if (Math.abs(v - state.arcBend) < 1e-4) return;
          state.arcBend = v;
          markCustomPreset();
          commitOpticsState("slider", false);
        }
      }),
      createElasticSlider({
        key: "spotlightGlow",
        inputId: "zfOpticsSpotlight",
        labelZh: "卡片追光",
        labelEn: "Spotlight Glow",
        min: 0.2,
        max: 1.6,
        step: 0.05,
        getValue: function () {
          return state.spotlightGlow;
        },
        format: function (v) {
          return v.toFixed(2) + "×";
        },
        onInput: function (v) {
          if (Math.abs(v - state.spotlightGlow) < 1e-4) return;
          state.spotlightGlow = v;
          markCustomPreset();
          commitOpticsState("slider", false);
        }
      }),
      createElasticSlider({
        key: "silkFlow",
        inputId: "zfOpticsSilkFlow",
        labelZh: "珠光流体",
        labelEn: "Silk Flow",
        min: 0.0,
        max: 1.2,
        step: 0.02,
        getValue: function () {
          return state.silkFlow;
        },
        format: function (v) {
          return Math.round(v * 100) + "%";
        },
        onInput: function (v) {
          if (Math.abs(v - state.silkFlow) < 1e-4) return;
          state.silkFlow = v;
          markCustomPreset();
          commitOpticsState("silk", false);
        }
      }),
      createElasticSlider({
        key: "clickSpark",
        inputId: "zfOpticsClickSpark",
        labelZh: "点击星芒",
        labelEn: "Click Spark",
        min: 0.0,
        max: 1.6,
        step: 0.05,
        withToggle: true,
        getValue: function () {
          return state.clickSpark ? state.sparkScale : 0.0;
        },
        format: function (v) {
          return !state.clickSpark || v <= 0.04 ? "OFF" : v.toFixed(2) + "×";
        },
        onInput: function (v) {
          var nextOn = v > 0.04;
          state.clickSpark = nextOn;
          state.sparkScale = nextOn ? v : 0.0;
          if (nextOn) state.lastSparkScale = v;
          markCustomPreset();
          commitOpticsState("slider", false);
        },
        onToggle: function () {
          state.clickSpark = !state.clickSpark;
          if (state.clickSpark) {
            state.sparkScale = state.lastSparkScale > 0.1 ? state.lastSparkScale : 1.0;
          } else {
            if (state.sparkScale > 0.1) state.lastSparkScale = state.sparkScale;
            state.sparkScale = 0.0;
          }
          markCustomPreset();
          syncAllControls();
          commitOpticsState("toggle", false);
        }
      })
    ];

    sliderControllers.forEach(function (ctrl) {
      slidersWrap.appendChild(ctrl.el);
    });
    panel.appendChild(slidersWrap);

    // Footer with SVG Refraction Telemetry & Reset Default Button
    var foot = document.createElement("div");
    foot.className = "zf-ol-foot";
    var tele = document.createElement("span");
    tele.className = "zf-ol-telemetry";
    tele.textContent = state.svgBackdropSupported
      ? "GlassSurface · SVG Refract"
      : "GlassSurface · Prismatic Rim";

    var resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.id = "zfOpticsResetBtn";
    resetBtn.className = "zf-ol-reset-btn";
    resetBtn.setAttribute("aria-label", "重置光学与动效默认参数");
    resetBtn.textContent = "↺ 重置默认";
    resetBtn.addEventListener("click", function () {
      applyPreset("classic", "reset");
    });

    foot.appendChild(tele);
    foot.appendChild(resetBtn);
    panel.appendChild(foot);

    // Floating Capsule Trigger Button
    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = "zfOpticsTrigger";
    trigger.className = "zf-optics-trigger";
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "zfOpticsPanel");
    trigger.setAttribute("title", "打开 ReactBits 实时光学与物理调参台");
    trigger.innerHTML =
      '<span class="zf-ot-star" aria-hidden="true">✦</span>' +
      '<span class="zf-ot-text">光学调参</span>' +
      '<span class="zf-ot-sub">Optics Lab</span>' +
      '<span class="zf-ot-dot" aria-hidden="true"></span>';

    root.appendChild(panel);
    root.appendChild(trigger);
    document.body.appendChild(root);

    function syncPresetButtons() {
      Object.keys(presetBtns).forEach(function (k) {
        var on = state.preset === k;
        presetBtns[k].classList.toggle("is-active", on);
        presetBtns[k].setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    function syncAllControls() {
      syncPresetButtons();
      for (var i = 0; i < sliderControllers.length; i++) {
        sliderControllers[i].sync();
      }
    }

    function applyPreset(pKey, source) {
      var p = PRESETS[pKey] || PRESETS.classic;
      state.preset = p.key;
      state.arcBend = pKey === "classic" ? getClassicArcBend() : p.arcBend;
      state.spotlightGlow = p.spotlightGlow;
      state.silkFlow = p.silkFlow;
      state.clickSpark = pKey === "classic" ? !isReducedMotion : p.clickSpark;
      state.sparkScale = state.clickSpark ? (p.sparkScale || 1.0) : 0.0;
      if (state.sparkScale > 0.1) state.lastSparkScale = state.sparkScale;
      syncAllControls();
      commitOpticsState(source || "preset", false);
    }

    function setPanelOpen(nextOpen, restoreFocus) {
      var open = Boolean(nextOpen);
      if (state.open === open) return;
      state.open = open;
      panel.classList.toggle("is-open", open);
      trigger.classList.toggle("is-open", open);
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      if (!open && restoreFocus) {
        try {
          trigger.focus({ preventScroll: true });
        } catch (_) {}
      }
    }

    trigger.addEventListener("click", function () {
      setPanelOpen(!state.open, false);
    });

    var closeBtn = document.getElementById("zfOpticsCloseBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        setPanelOpen(false, true);
      });
    }

    // Dismiss on outside pointerdown or ESC key
    document.addEventListener(
      "pointerdown",
      function (e) {
        if (!state.open) return;
        if (e.target && root.contains(e.target)) return;
        setPanelOpen(false, false);
      },
      { passive: true }
    );

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && state.open) {
        var cmdk = document.getElementById("cmdkMask");
        if (cmdk && cmdk.classList.contains("open")) return;
        e.stopPropagation();
        setPanelOpen(false, true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && state.open) {
        setPanelOpen(false, false);
      }
    });

    if (mqReduced && typeof mqReduced.addEventListener === "function") {
      mqReduced.addEventListener("change", function (ev) {
        isReducedMotion = Boolean(ev.matches);
      });
    }

    // Public programmatic API (`window.ZFilmOpticsLab`)
    window.ZFilmOpticsLab = {
      version: "12.0",
      filterId: FILTER_ID,
      open: function () {
        setPanelOpen(true, false);
      },
      close: function () {
        setPanelOpen(false, false);
      },
      toggle: function () {
        setPanelOpen(!state.open, false);
      },
      applyPreset: function (name) {
        if (PRESETS[name]) applyPreset(name, "api");
        return buildEventDetail("api");
      },
      reset: function () {
        applyPreset("classic", "reset");
        return buildEventDetail("reset");
      },
      setParams: function (partial) {
        if (!partial || typeof partial !== "object") return buildEventDetail("api");
        if (typeof partial.arcBend === "number") {
          state.arcBend = Math.max(0, Math.min(5, partial.arcBend));
        }
        if (typeof partial.spotlightGlow === "number") {
          state.spotlightGlow = Math.max(0.2, Math.min(1.6, partial.spotlightGlow));
        }
        if (typeof partial.silkFlow === "number") {
          state.silkFlow = Math.max(0, Math.min(1.2, partial.silkFlow));
        }
        if (typeof partial.clickSpark === "boolean") {
          state.clickSpark = partial.clickSpark;
          if (state.clickSpark && state.sparkScale <= 0.04) {
            state.sparkScale = state.lastSparkScale || 1.0;
          }
        }
        if (typeof partial.sparkScale === "number") {
          var sc = Math.max(0, Math.min(1.6, partial.sparkScale));
          state.sparkScale = sc;
          state.clickSpark = sc > 0.04;
          if (sc > 0.1) state.lastSparkScale = sc;
        }
        state.preset = "custom";
        syncAllControls();
        return commitOpticsState("api", false);
      },
      getState: function () {
        return buildEventDetail("query");
      }
    };
  }

  function init() {
    state.svgBackdropSupported = detectSVGBackdropSupport();
    if (state.svgBackdropSupported) {
      document.documentElement.classList.add("zf-svg-refract");
    }
    injectLiquidRefractSVG();
    injectStyles();
    arcBridge.attach();
    mountOpticsLabUI();
    commitOpticsState("init", true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
