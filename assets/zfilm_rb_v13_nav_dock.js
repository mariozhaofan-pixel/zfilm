/*!
 * ZFilm v13.0 — ReactBits CardNav + Contact Dock (Daylight Porcelain Edition)
 * Zero-dependency Vanilla ES6 port of ReactBits CardNav & Dock.
 * Owns:
 *   - window.mountZFilmCardNav(rootSelector = '#zfCardNavRoot')
 *   - window.mountZFilmContactDock(rootSelector = '#zfContactDockRoot')
 */
(() => {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-nav-dock-css';

  const URLS = {
    douyin: 'https://www.douyin.com/user/MS4wLjABAAAA3ypcXvfLajYvQDBq9VBvGt_gKzSLOKRoA4qEsX8veTU',
    xpc: 'https://www.xinpianchang.com/u11257154',
    githubProfile: 'https://github.com/mariozhaofan-pixel',
    githubRepos: 'https://github.com/mariozhaofan-pixel?tab=repositories',
    githubZfilm: 'https://github.com/mariozhaofan-pixel/zfilm',
    studio: '/studio',
    email: 'mariozhaofan@gmail.com',
    wechat: 'MARIOZHAOFAN'
  };

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ==================== Shared Action Helpers ==================== */
  function triggerCopy(text, btn) {
    if (typeof window.zfCopyText === 'function') {
      window.zfCopyText(text, btn);
    } else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    if (btn) {
      btn.classList.add('copied-flash');
      window.clearTimeout(btn.__zfV13CopyTimer);
      btn.__zfV13CopyTimer = window.setTimeout(() => {
        btn.classList.remove('copied-flash');
      }, 1450);
    }
  }

  function triggerOpenCmdk() {
    if (typeof window.zfOpenCmdk === 'function') {
      window.zfOpenCmdk();
      return;
    }
    const mask = document.getElementById('cmdkMask');
    if (mask) {
      mask.classList.add('open');
      const input = document.getElementById('cmdkInput');
      if (input) window.setTimeout(() => input.focus(), 20);
    }
  }

  function triggerSwitchWorksTrack(trackKey) {
    if (typeof window.zfSwitchWorksTrack === 'function') {
      window.zfSwitchWorksTrack(trackKey);
      return;
    }
    const btn = document.querySelector(`#workTrackBar [data-wtrack="${trackKey}"]`);
    if (btn) btn.click();
  }

  function isStudioInMaintenance() {
    if (window.__ZFILM_MAINTENANCE__ && window.__ZFILM_MAINTENANCE__.active) return true;
    const navBtn = document.getElementById('navStudioBtn');
    return Boolean(navBtn && navBtn.classList.contains('is-maint'));
  }

  function handleStudioNavigation(event) {
    if (!isStudioInMaintenance()) return false;
    event.preventDefault();
    const wrap = document.getElementById('maintNoticeWrap');
    if (wrap) {
      wrap.classList.add('active');
      wrap.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }
    return true;
  }

  /* ==================== Crisp Inline Architectural SVGs ==================== */
  function getBrandLogoSvgMarkup(assignId) {
    const idAttr = assignId ? ' id="zfBrandLogo"' : '';
    return `<svg${idAttr} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="zfV13NavBrandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1E3A8A" />
          <stop offset="52%" stop-color="#2563EB" />
          <stop offset="100%" stop-color="#6366F1" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="10" fill="url(#zfV13NavBrandGrad)" />
      <path d="M24.8 8.8a11.4 11.4 0 1 0 7.2 18 9.2 9.2 0 0 1-7.2-18Z" fill="#FFFFFF" opacity="0.18" />
      <path d="M12.2 13.8h15.2L14.6 26.4h13.4" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="29.6" cy="11.6" r="1.5" fill="#BFDBFE" />
    </svg>`;
  }

  const ICONS = {
    arrowDiagOut: `<svg class="card-nav__arrow-icon card-nav__arrow-icon--out" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5L11.5 4.5M5.8 4.5h5.7v5.7"/></svg>`,
    arrowDiagIn: `<svg class="card-nav__arrow-icon card-nav__arrow-icon--in" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5L11.5 4.5M5.8 4.5h5.7v5.7"/></svg>`,
    search: `<svg class="zf-v13-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
    copy: `<svg class="zf-v13-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5 15H4a1.6 1.6 0 0 1-1.6-1.6v-9A1.6 1.6 0 0 1 4 2.8h9A1.6 1.6 0 0 1 14.6 4.4V5"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.8"/><path d="m4 7 8 6 8-6"/></svg>`,
    wechat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.6 15.8c-3.8 0-6.8-2.5-6.8-5.6 0-3.2 3-5.7 6.8-5.7 3.8 0 6.8 2.5 6.8 5.7 0 .5-.1 1-.2 1.4"/><path d="M5.4 14.9 3.8 17l2.6-1.2"/><path d="M15.4 19.3c3.1 0 5.8-2 5.8-4.6s-2.7-4.6-5.8-4.6-5.8 2-5.8 4.6 2.7 4.6 5.8 4.6Z"/><path d="m18.5 18.6 1.7 1.6-.6-2.1"/><circle cx="7.4" cy="9.7" r=".85" fill="currentColor" stroke="none"/><circle cx="11.6" cy="9.7" r=".85" fill="currentColor" stroke="none"/><circle cx="13.7" cy="14.4" r=".75" fill="currentColor" stroke="none"/><circle cx="17.1" cy="14.4" r=".75" fill="currentColor" stroke="none"/></svg>`,
    douyin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.2 3.5v11.1a3.9 3.9 0 1 1-3.3-3.84"/><path d="M14.2 3.5c.75 2.65 2.75 4.55 5.3 4.95"/></svg>`,
    xpc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.6"/><path d="M7.2 4.5v15M16.8 4.5v15M3 9h4.2M3 15h4.2M16.8 9H21M16.8 15H21"/><polygon points="10.4,9.6 14.8,12 10.4,14.4" fill="currentColor" stroke="none"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.49.09.67-.21.67-.47v-1.7c-2.73.59-3.3-1.17-3.3-1.17-.45-1.13-1.09-1.43-1.09-1.43-.89-.61.07-.6.07-.6.99.07 1.51 1.01 1.51 1.01.88 1.5 2.3 1.07 2.86.82.09-.64.34-1.07.62-1.32-2.18-.25-4.47-1.09-4.47-4.85 0-1.07.38-1.95 1.01-2.64-.1-.25-.44-1.25.1-2.6 0 0 .82-.26 2.7 1.01a9.35 9.35 0 0 1 4.92 0c1.88-1.27 2.7-1.01 2.7-1.01.54 1.35.2 2.35.1 2.6.63.69 1.01 1.57 1.01 2.64 0 3.77-2.3 4.6-4.49 4.84.35.31.67.91.67 1.84v2.73c0 .26.18.57.68.47A9.8 9.8 0 0 0 12 2.2Z"/></svg>`,
    zfilmTile: `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="zfV13DockBrandGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="54%" stop-color="#2563EB"/><stop offset="100%" stop-color="#6366F1"/></linearGradient></defs><rect x="2" y="2" width="36" height="36" rx="10" fill="url(#zfV13DockBrandGrad)"/><path d="M24.6 9.4a10.8 10.8 0 1 0 6.8 17 8.7 8.7 0 0 1-6.8-17Z" fill="#FFFFFF" opacity="0.2"/><path d="M12.6 14.2h14.6L15 26.2h12.8" fill="none" stroke="#FFFFFF" stroke-width="2.55" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.2" cy="12" r="1.5" fill="#BFDBFE"/></svg>`
  };

  /* ==================== Scoped Single Style Injection ==================== */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* ==================== ZFilm V13 ReactBits CardNav (Daylight Porcelain Glass) ==================== */
      .zf-cn-host {
        position: sticky;
        top: 10px;
        z-index: 110;
        width: 100%;
        max-width: 100%;
        padding: 0 20px;
        box-sizing: border-box;
        pointer-events: none;
      }
      .zf-cn-host[data-inside-shell] {
        position: relative;
        top: 0;
        padding: 0;
      }

      .card-nav.zf-v13-cn {
        --cn-max: 1220px;
        --cn-bar: 56px;
        --cn-inset: 7px;
        --cn-gap: 8px;
        --cn-radius: 24px;
        --cn-card: 176px;
        --cn-panel: rgba(255, 255, 255, 0.87);
        --cn-edge: rgba(15, 23, 42, 0.078);
        --cn-highlight: rgba(255, 255, 255, 0.98);
        --cn-shadow: 0 22px 48px -22px rgba(15, 23, 42, 0.16), 0 6px 16px -10px rgba(15, 23, 42, 0.08);
        --cn-shadow-open: 0 28px 60px -20px rgba(15, 23, 42, 0.24), 0 10px 24px -10px rgba(30, 58, 138, 0.10);
        --cn-text: #141821;
        --cn-secondary: #475569;
        --cn-muted: #717A8C;
        --cn-accent: #2563EB;
        --cn-accent-deep: #1E3A8A;
        --cn-hover: rgba(15, 23, 42, 0.045);
        --cn-ring: rgba(37, 99, 235, 0.48);
        --cn-tile: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        --cn-tile-rim: inset 0 0 0 1px rgba(15, 23, 42, 0.076), inset 0 1px 0 #FFFFFF, 0 8px 20px -14px rgba(15, 23, 42, 0.14);
        --cn-blur: blur(22px) saturate(1.7);

        position: relative;
        width: 100%;
        max-width: var(--cn-max);
        height: var(--cn-bar);
        margin: 0 auto;
        font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', system-ui, sans-serif);
        font-size: 13.5px;
        line-height: 1.4;
        color: var(--cn-text);
        pointer-events: auto;
        -webkit-tap-highlight-color: transparent;
      }

      .zf-v13-cn .card-nav__panel {
        position: absolute;
        top: 0;
        right: 0;
        left: 0;
        z-index: 10;
        height: var(--cn-bar);
        border-radius: var(--cn-radius);
        overflow: hidden;
        background: var(--cn-panel);
        box-shadow: var(--cn-shadow);
        -webkit-backdrop-filter: var(--cn-blur);
        backdrop-filter: var(--cn-blur);
        transition: box-shadow 0.28s ease, background-color 0.28s ease;
      }
      .zf-v13-cn[data-open] .card-nav__panel {
        background: rgba(250, 252, 255, 0.94);
        box-shadow: var(--cn-shadow-open);
      }

      .zf-v13-cn .card-nav__rim {
        position: absolute;
        inset: 0;
        z-index: 4;
        border-radius: inherit;
        box-shadow:
          inset 0 0 0 1px var(--cn-edge),
          inset 0 1px 0 var(--cn-highlight);
        pointer-events: none;
      }

      .zf-v13-cn .card-nav__bar {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        height: var(--cn-bar);
        padding: 0 9px 0 13px;
        box-sizing: border-box;
      }

      .zf-v13-cn .card-nav__left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex-shrink: 0;
      }

      .zf-v13-cn .brand {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex-shrink: 0;
        color: var(--cn-text);
        text-decoration: none;
        outline: none;
        border-radius: 10px;
      }
      .zf-v13-cn .brand-emblem {
        width: 28px;
        height: 28px;
        flex-shrink: 0;
        display: inline-flex;
        transition: transform 0.36s cubic-bezier(0.32, 1.38, 0.62, 1);
      }
      .zf-v13-cn .brand:hover .brand-emblem {
        transform: rotate(-7deg) scale(1.07);
      }
      .zf-v13-cn .brand-emblem svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .zf-v13-cn .brand-text {
        display: flex;
        align-items: baseline;
        gap: 7px;
        white-space: nowrap;
      }
      .zf-v13-cn .brand-cn {
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', 'Noto Serif SC', Georgia, serif);
        font-weight: 600;
        font-size: 15px;
        color: var(--cn-text);
        letter-spacing: -0.01em;
      }
      .zf-v13-cn .brand-en {
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
        font-size: 9.8px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--cn-muted);
      }

      /* ReactBits Morphing 2-Line Spring Burger Button */
      .zf-v13-cn .card-nav__menu {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        height: 36px;
        min-height: 36px;
        padding: 0 12px 0 11px;
        border: 0;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.036);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.072), inset 0 1px 0 rgba(255, 255, 255, 0.85);
        color: var(--cn-text);
        font-family: inherit;
        font-size: 12.2px;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        flex-shrink: 0;
        transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
      }
      .zf-v13-cn .card-nav__menu:hover {
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.26), 0 3px 10px -4px rgba(30, 58, 138, 0.14);
      }
      .zf-v13-cn[data-open] .card-nav__menu {
        background: rgba(37, 99, 235, 0.09);
        color: var(--cn-accent-deep);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.65);
      }

      .zf-v13-cn .card-nav__burger {
        position: relative;
        width: 15px;
        height: 12px;
        flex-shrink: 0;
      }
      .zf-v13-cn .card-nav__line {
        position: absolute;
        left: 0;
        width: 100%;
        height: 1.6px;
        border-radius: 2px;
        background: currentColor;
        transition:
          transform 0.5s cubic-bezier(0.22, 1, 0.36, 1),
          top 0.5s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-v13-cn .card-nav__line--top {
        top: 2.25px;
      }
      .zf-v13-cn .card-nav__line--bottom {
        top: 8.25px;
      }
      .zf-v13-cn[data-open] .card-nav__line--top {
        top: 5.25px;
        transform: rotate(45deg);
      }
      .zf-v13-cn[data-open] .card-nav__line--bottom {
        top: 5.25px;
        transform: rotate(-45deg);
      }

      .zf-v13-cn .card-nav__menu-label {
        position: relative;
        display: inline-grid;
        overflow: hidden;
        line-height: 1.2;
      }
      .zf-v13-cn .card-nav__word {
        grid-area: 1 / 1;
        transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-v13-cn .card-nav__word--close {
        transform: translateY(115%);
      }
      .zf-v13-cn[data-open] .card-nav__word--open {
        transform: translateY(-115%);
      }
      .zf-v13-cn[data-open] .card-nav__word--close {
        transform: translateY(0);
      }

      /* Center Quick Links + Scroll-Spy Active Pill (Desktop >= 1080px) */
      .zf-v13-cn #mainNavLinks {
        position: relative;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.028);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.055);
        font-size: 12.4px;
        font-weight: 540;
        color: var(--cn-secondary);
        flex-shrink: 0;
      }
      .zf-v13-cn #mainNavLinks .nav-active-pill {
        position: absolute;
        top: 3px;
        left: 0;
        height: calc(100% - 6px);
        width: 68px;
        border-radius: 999px;
        background: linear-gradient(180deg, #FFFFFF 0%, #EEF4FF 100%);
        border: 1px solid rgba(37, 99, 235, 0.20);
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.11), inset 0 1px 0 #FFFFFF;
        pointer-events: none;
        z-index: 0;
        opacity: 0;
        transition:
          transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
          width 0.34s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.2s ease;
        will-change: transform, width;
      }
      .zf-v13-cn #mainNavLinks .nav-active-pill.is-active {
        opacity: 1;
      }
      .zf-v13-cn #mainNavLinks a {
        position: relative;
        z-index: 1;
        padding: 5px 11px;
        border-radius: 999px;
        white-space: nowrap;
        color: inherit;
        text-decoration: none;
        transition: color 0.18s ease;
      }
      .zf-v13-cn #mainNavLinks a:hover {
        color: var(--cn-text);
      }
      .zf-v13-cn #mainNavLinks a.is-current {
        color: var(--cn-accent-deep);
        font-weight: 620;
      }

      /* Right Action Cluster (Zero Nested backdrop-filter) */
      .zf-v13-cn .card-nav__right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .zf-v13-ico {
        width: 14px;
        height: 14px;
        display: inline-block;
        flex-shrink: 0;
      }

      .zf-v13-cn #cmdkOpenBtn {
        appearance: none;
        min-width: 34px;
        min-height: 36px;
        height: 36px;
        padding: 0 11px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.082);
        background: #F5F8FE;
        color: var(--cn-secondary);
        font-family: inherit;
        font-size: 12px;
        font-weight: 540;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        flex-shrink: 0;
        box-shadow: inset 0 1px 0 #FFFFFF;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
      }
      .zf-v13-cn #cmdkOpenBtn:hover {
        background: #FFFFFF;
        color: var(--cn-text);
        border-color: rgba(37, 99, 235, 0.28);
      }
      .zf-v13-cn .cmdk-kbd {
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        padding: 1px 5px;
        border-radius: 5px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.08);
        color: var(--cn-muted);
      }

      .zf-v13-cn .zf-nav-gh-btn,
      .zf-v13-cn #navStudioBtn {
        appearance: none;
        min-height: 36px;
        height: 36px;
        padding: 0 13px;
        border-radius: 999px;
        font-family: inherit;
        font-size: 12.3px;
        font-weight: 580;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        white-space: nowrap;
        text-decoration: none;
        cursor: pointer;
        flex-shrink: 0;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, background-color 0.18s ease, border-color 0.18s ease;
      }
      .zf-v13-cn .zf-nav-gh-btn {
        border: 1px solid rgba(15, 23, 42, 0.086);
        background: #FFFFFF;
        color: var(--cn-text);
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.03), inset 0 1px 0 #FFFFFF;
      }
      .zf-v13-cn .zf-nav-gh-btn:hover {
        border-color: rgba(37, 99, 235, 0.30);
        box-shadow: 0 6px 16px -6px rgba(30, 58, 138, 0.14), inset 0 1px 0 #FFFFFF;
      }
      .zf-v13-cn .zf-nav-gh-btn svg {
        width: 14.5px;
        height: 14.5px;
        flex-shrink: 0;
      }

      .zf-v13-cn #navStudioBtn {
        border: 1px solid rgba(29, 78, 216, 0.92);
        background: linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%);
        color: #FFFFFF;
        box-shadow: 0 6px 16px -4px rgba(37, 99, 235, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.28);
      }
      .zf-v13-cn #navStudioBtn:hover {
        background: linear-gradient(180deg, #2B6BF3 0%, #1E40AF 100%);
        box-shadow: 0 10px 22px -6px rgba(37, 99, 235, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.36);
      }
      .zf-v13-cn #navStudioBtn.is-maint {
        background: #FFFBEB;
        border-color: rgba(217, 119, 6, 0.32);
        color: #92400E;
        box-shadow: 0 4px 12px rgba(180, 83, 9, 0.08), inset 0 1px 0 #FFFFFF;
      }
      .zf-v13-cn #navStudioBtn .live-dot {
        width: 6.5px;
        height: 6.5px;
        border-radius: 50%;
        background: #34D399;
        box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.24);
        flex-shrink: 0;
      }
      .zf-v13-cn #navStudioBtn .live-dot.maint {
        background: #F59E0B;
        box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.22);
      }

      /* Focus Ring Accessibility */
      .zf-v13-cn .card-nav__menu:focus-visible,
      .zf-v13-cn .brand:focus-visible,
      .zf-v13-cn #mainNavLinks a:focus-visible,
      .zf-v13-cn #cmdkOpenBtn:focus-visible,
      .zf-v13-cn .zf-nav-gh-btn:focus-visible,
      .zf-v13-cn #navStudioBtn:focus-visible,
      .zf-v13-cn .card-nav__link:focus-visible {
        outline: 2px solid var(--cn-ring);
        outline-offset: 2px;
      }

      /* Expanded 3-Card Architectural Drawer */
      .zf-v13-cn .card-nav__content {
        position: absolute;
        top: var(--cn-bar);
        right: 0;
        left: 0;
        z-index: 2;
        display: flex;
        flex-direction: column;
        gap: var(--cn-gap);
        padding: 2px var(--cn-inset) var(--cn-inset);
        box-sizing: border-box;
        visibility: hidden;
        pointer-events: none;
      }
      .zf-v13-cn[data-shown] .card-nav__content {
        visibility: visible;
        pointer-events: auto;
      }

      .zf-v13-cn .card-nav__cards {
        display: flex;
        gap: var(--cn-gap);
      }

      .zf-v13-cn .card-nav__card {
        position: relative;
        display: flex;
        flex: 1 1 0;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        min-height: var(--cn-card);
        padding: 15px 16px 13px;
        border-radius: calc(var(--cn-radius) - var(--cn-inset));
        box-sizing: border-box;
        background: var(--cn-tile);
        box-shadow: var(--cn-tile-rim);
        color: var(--cn-text);
        transform-origin: 50% 0;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      .zf-v13-cn .card-nav__card-head {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding-bottom: 10px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.064);
      }
      .zf-v13-cn .card-nav__label {
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
        font-size: 15.5px;
        font-weight: 600;
        letter-spacing: -0.012em;
        color: var(--cn-text);
      }
      .zf-v13-cn .card-nav__description {
        margin: 0;
        color: var(--cn-muted);
        font-size: 12.2px;
        line-height: 1.45;
      }

      .zf-v13-cn .card-nav__links {
        display: flex;
        flex-direction: column;
        gap: 3px;
        margin: auto 0 0;
        padding: 0;
        list-style: none;
      }

      .zf-v13-cn .card-nav__link {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        padding: 5.5px 8px;
        margin: 0 -4px;
        border: 1px solid transparent;
        border-radius: 10px;
        background: none;
        color: var(--cn-text);
        font-family: inherit;
        font-size: 13px;
        font-weight: 540;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        outline: none;
        box-sizing: border-box;
        transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
      }
      .zf-v13-cn .card-nav__link:hover {
        background: rgba(37, 99, 235, 0.065);
        color: var(--cn-accent-deep);
      }
      .zf-v13-cn .card-nav__link.copied-flash {
        background: #ECFDF5 !important;
        border-color: rgba(16, 185, 129, 0.38) !important;
        color: #065F46 !important;
      }

      .zf-v13-cn .card-nav__arrow {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 18px;
        height: 18px;
        border-radius: 6px;
        background: rgba(37, 99, 235, 0.08);
        color: var(--cn-accent);
        overflow: hidden;
      }
      .zf-v13-cn .card-nav__arrow-icon {
        position: absolute;
        inset: 2px;
        width: 14px;
        height: 14px;
        transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-v13-cn .card-nav__arrow-icon--in {
        transform: translate(-115%, 115%);
      }
      .zf-v13-cn .card-nav__link:hover .card-nav__arrow-icon--out,
      .zf-v13-cn .card-nav__link:focus-visible .card-nav__arrow-icon--out {
        transform: translate(115%, -115%);
      }
      .zf-v13-cn .card-nav__link:hover .card-nav__arrow-icon--in,
      .zf-v13-cn .card-nav__link:focus-visible .card-nav__arrow-icon--in {
        transform: translate(0, 0);
      }
      .zf-v13-cn .card-nav__link-text {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /* Responsive Breakpoints for CardNav */
      @media (min-width: 1080px) and (max-width: 1190px) {
        .zf-v13-cn .brand-en {
          display: none;
        }
      }
      @media (max-width: 1079.98px) {
        .zf-v13-cn #mainNavLinks {
          display: none !important;
        }
      }
      @media (max-width: 767.98px) {
        .zf-cn-host {
          top: 8px;
          padding: 0 12px;
        }
        .zf-cn-host[data-inside-shell] {
          padding: 0;
        }
        .zf-v13-cn .brand-en {
          display: none;
        }
        .zf-v13-cn .card-nav__cards {
          flex-direction: column;
          max-height: calc(100vh - 86px);
          max-height: calc(100dvh - 86px);
          overflow-y: auto;
        }
        .zf-v13-cn .card-nav__card {
          flex: none;
          min-height: 0;
          gap: 8px;
          padding: 12px 14px 10px;
        }
        .zf-v13-cn .card-nav__card-head {
          padding-bottom: 7px;
        }
        .zf-v13-cn .card-nav__links {
          gap: 1px;
        }
        .zf-v13-cn .card-nav__link {
          padding: 5px 6px;
          font-size: 12.6px;
        }
      }
      @media (max-width: 559.98px) {
        .zf-v13-cn .card-nav__bar {
          padding: 0 6px 0 10px;
          gap: 6px;
        }
        .zf-v13-cn .card-nav__left {
          gap: 7px;
        }
        .zf-v13-cn .card-nav__menu {
          padding: 0 10px 0 9px;
          font-size: 11.8px;
        }
        .zf-v13-cn #cmdkOpenBtn {
          width: 34px;
          padding: 0;
        }
        .zf-v13-cn #cmdkOpenBtn .cmdk-label,
        .zf-v13-cn #cmdkOpenBtn .cmdk-kbd {
          display: none;
        }
        .zf-v13-cn .zf-nav-gh-btn {
          width: 34px;
          min-width: 34px;
          padding: 0;
        }
        .zf-v13-cn .zf-nav-gh-btn .zf-gh-txt {
          display: none;
        }
        .zf-v13-cn #navStudioBtn {
          padding: 0 10.5px;
          font-size: 11.8px;
        }
      }

      /* ==================== ZFilm V13 Studio Colophon & ReactBits Dock ==================== */
      .zf-colophon {
        position: relative;
        margin-top: 16px;
        padding: 20px 24px;
        border-radius: 24px;
        background: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.076),
          inset 0 1px 0 #FFFFFF,
          0 20px 44px -24px rgba(15, 23, 42, 0.16),
          0 6px 16px -10px rgba(15, 23, 42, 0.07);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        box-sizing: border-box;
        max-width: 100%;
        overflow: visible;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      .zf-colophon__info {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .zf-colophon__eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-family: var(--font-mono, monospace);
        font-size: 10.2px;
        font-weight: 600;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        color: #2563EB;
      }
      .zf-colophon__eyebrow-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #10B981;
        box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18);
      }
      .zf-colophon__title {
        margin: 0;
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
        font-size: 18.5px;
        font-weight: 600;
        line-height: 1.35;
        color: #141821;
        letter-spacing: -0.015em;
      }
      .zf-colophon__sub {
        margin: 0;
        font-size: 12.6px;
        line-height: 1.5;
        color: #475569;
      }

      .zf-colophon__chips {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 6px;
        max-width: 100%;
      }
      .zf-copy-chip {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 36px;
        max-width: 100%;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.085);
        background: rgba(15, 23, 42, 0.026);
        box-shadow: inset 0 1px 0 #FFFFFF;
        color: #141821;
        font-family: var(--font-mono, monospace);
        font-size: 12px;
        font-weight: 560;
        cursor: pointer;
        outline: none;
        box-sizing: border-box;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
      }
      .zf-copy-chip:hover {
        background: #FFFFFF;
        border-color: rgba(37, 99, 235, 0.30);
        color: #1E3A8A;
        box-shadow: 0 6px 16px -8px rgba(30, 58, 138, 0.18), inset 0 1px 0 #FFFFFF;
      }
      .zf-copy-chip:focus-visible {
        outline: 2px solid rgba(37, 99, 235, 0.48);
        outline-offset: 2px;
      }
      .zf-copy-chip.copied-flash {
        background: #ECFDF5 !important;
        border-color: rgba(16, 185, 129, 0.44) !important;
        color: #065F46 !important;
      }
      .zf-copy-chip__ico {
        width: 14px;
        height: 14px;
        color: #2563EB;
        flex-shrink: 0;
        display: inline-flex;
      }
      .zf-copy-chip__ico svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .zf-copy-chip__txt {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .zf-copy-chip__copy {
        width: 13px;
        height: 13px;
        color: #717A8C;
        flex-shrink: 0;
        display: inline-flex;
      }
      .zf-copy-chip__copy svg {
        width: 100%;
        height: 100%;
      }

      /* Right Desktop ReactBits Cosine-Squared Spring Magnification Dock */
      .zf-colophon__dock-stage {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        flex: 0 0 auto;
        min-width: 436px;
        height: 70px;
        overflow: visible;
      }

      .dock.zf-rb-dock {
        --dock-panel: linear-gradient(180deg, #EEF3FC 0%, #E6EDF9 100%);
        --dock-panel-edge: rgba(15, 23, 42, 0.082);
        --dock-panel-highlight: rgba(255, 255, 255, 0.95);
        --dock-panel-shadow: 0 18px 36px -20px rgba(15, 23, 42, 0.22), 0 4px 12px -6px rgba(15, 23, 42, 0.09);
        --dock-tile: linear-gradient(180deg, #FFFFFF 0%, #F5F8FE 100%);
        --dock-tile-edge: rgba(15, 23, 42, 0.085);
        --dock-tile-highlight: #FFFFFF;
        --dock-tile-shadow: 0 6px 14px -6px rgba(15, 23, 42, 0.20), 0 2px 4px rgba(15, 23, 42, 0.05);
        --dock-ink: #1E293B;
        --dock-label-bg: #FFFFFF;
        --dock-label-ink: #141821;
        --dock-dot: rgba(37, 99, 235, 0.52);
        --dock-accent: #2563EB;

        position: relative !important;
        left: auto !important;
        bottom: auto !important;
        top: auto !important;
        right: auto !important;
        transform: none !important;
        z-index: 12;
        display: flex;
        align-items: flex-end;
        gap: var(--dock-gap);
        height: var(--dock-thickness);
        padding: var(--dock-pad);
        box-sizing: border-box;
        border-radius: calc(var(--dock-base) * var(--dock-round) * 0.5 + var(--dock-pad));
        background: var(--dock-panel);
        box-shadow:
          inset 0 0 0 1px var(--dock-panel-edge),
          inset 0 1px 0 var(--dock-panel-highlight),
          var(--dock-panel-shadow);
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        touch-action: manipulation;
        overflow: visible;
      }

      .dock.zf-rb-dock::before {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: 100%;
        height: calc(var(--dock-reach) + 10px);
        display: none;
      }
      .dock.zf-rb-dock:hover::before {
        display: block;
      }

      .dock.zf-rb-dock .dock-item {
        position: relative;
        display: block;
        flex: none;
        width: var(--dock-base);
        height: var(--dock-base);
        min-height: 0;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 0;
        background: none !important;
        box-shadow: none !important;
        transform: none !important;
        color: var(--dock-ink);
        font: inherit;
        text-decoration: none;
        cursor: pointer;
        outline: none;
        overflow: visible;
        -webkit-tap-highlight-color: transparent;
        user-select: none;
      }
      .dock.zf-rb-dock .dock-item:hover,
      .dock.zf-rb-dock .dock-item:focus-visible {
        z-index: 5;
      }

      .dock.zf-rb-dock .dock-tile {
        position: absolute;
        top: 0;
        left: 0;
        width: var(--dock-base);
        height: var(--dock-base);
        transform-origin: 0 0;
        pointer-events: none;
        will-change: transform;
      }

      .dock.zf-rb-dock .dock-face {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        border-radius: calc(var(--dock-base) * var(--dock-round) * 0.5);
        background: var(--dock-tile);
        box-shadow:
          inset 0 0 0 1px var(--dock-tile-edge),
          inset 0 1px 0 var(--dock-tile-highlight),
          var(--dock-tile-shadow);
        color: #1E3A8A;
        transition: box-shadow 0.18s ease, background-color 0.18s ease, color 0.18s ease;
      }
      .dock.zf-rb-dock .dock-face svg {
        width: 46%;
        height: 46%;
        display: block;
      }
      .dock.zf-rb-dock .dock-item[data-dock-studio] .dock-face svg {
        width: 66%;
        height: 66%;
      }
      .dock.zf-rb-dock .dock-item:hover .dock-face {
        color: #2563EB;
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.28),
          inset 0 1px 0 #FFFFFF,
          0 10px 20px -8px rgba(30, 58, 138, 0.26);
      }
      .dock.zf-rb-dock .dock-item:active .dock-face {
        background: #EEF3FC;
      }
      .dock.zf-rb-dock .dock-item.copied-flash .dock-face {
        background: #ECFDF5;
        color: #059669;
        box-shadow:
          inset 0 0 0 1.5px rgba(16, 185, 129, 0.5),
          inset 0 1px 0 #FFFFFF;
      }
      .dock.zf-rb-dock .dock-item:focus-visible .dock-face {
        outline: 2px solid var(--dock-accent);
        outline-offset: 3px;
      }

      /* Active Dot Indicators */
      .dock.zf-rb-dock .dock-dot {
        position: absolute;
        left: 50%;
        top: calc(100% + 3px);
        margin-left: -2px;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--dock-dot);
        pointer-events: none;
      }
      .dock.zf-rb-dock .dock-dot--live {
        background: #10B981;
        box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.20);
      }

      /* Floating Porcelain Tooltip Bubbles */
      .dock.zf-rb-dock .dock-label {
        position: absolute;
        bottom: calc(100% + 12px);
        left: 50%;
        transform: translate(-50%, 5px);
        padding: 6.5px 11px;
        border-radius: 10px;
        background: var(--dock-label-bg);
        color: var(--dock-label-ink);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.088),
          0 12px 26px -8px rgba(15, 23, 42, 0.22),
          0 3px 8px -3px rgba(15, 23, 42, 0.08);
        font-family: var(--font-sans, system-ui, sans-serif);
        font-size: 11.8px;
        font-weight: 580;
        line-height: 1.2;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        z-index: 30;
        transition: opacity 0.16s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
      }
      /* Anchor edge tooltips so hover never overflows left or right viewport */
      .dock.zf-rb-dock .dock-item[data-edge-left] .dock-label {
        left: -2px;
        transform: translate(0, 5px);
      }
      .dock.zf-rb-dock .dock-item[data-edge-right] .dock-label {
        left: auto;
        right: -2px;
        transform: translate(0, 5px);
      }
      .dock.zf-rb-dock .dock-item:focus-visible .dock-label {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .dock.zf-rb-dock .dock-item[data-edge-left]:focus-visible .dock-label,
      .dock.zf-rb-dock .dock-item[data-edge-right]:focus-visible .dock-label {
        transform: translate(0, 0);
      }
      @media (hover: hover) {
        .dock.zf-rb-dock .dock-item:hover .dock-label {
          opacity: 1;
          transform: translate(-50%, 0);
        }
        .dock.zf-rb-dock .dock-item[data-edge-left]:hover .dock-label,
        .dock.zf-rb-dock .dock-item[data-edge-right]:hover .dock-label {
          transform: translate(0, 0);
        }
      }
      .dock.zf-rb-dock .dock-item[data-hop] .dock-label {
        opacity: 0;
      }

      /* Mobile 2-Column Tactile Dock Grid (<= 768px) */
      .zf-dock-mobile-grid {
        display: none;
      }

      @media (max-width: 1024px) and (min-width: 768.02px) {
        .zf-colophon {
          flex-direction: column;
          align-items: flex-start;
        }
        .zf-colophon__dock-stage {
          width: 100%;
          min-width: 0;
          justify-content: flex-start;
        }
      }

      @media (max-width: 768px) {
        .zf-colophon {
          flex-direction: column;
          align-items: stretch;
          padding: 16px 15px;
          gap: 14px;
          border-radius: 20px;
        }
        .zf-colophon__title {
          font-size: 16.5px;
        }
        .zf-colophon__dock-stage {
          display: none !important;
        }
        .zf-dock-mobile-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          width: 100%;
          box-sizing: border-box;
        }
        .zf-m-dock-btn {
          appearance: none;
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          min-width: 0;
          min-height: 50px;
          padding: 8px 10px;
          border-radius: 14px;
          border: 1px solid rgba(15, 23, 42, 0.082);
          background: linear-gradient(180deg, #FFFFFF 0%, #F6F9FE 100%);
          box-shadow: inset 0 1px 0 #FFFFFF, 0 4px 10px -6px rgba(15, 23, 42, 0.12);
          color: #141821;
          font-family: inherit;
          text-align: left;
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
          transition: border-color 0.18s ease, background-color 0.18s ease;
        }
        .zf-m-dock-btn:active {
          background: #EEF3FC;
        }
        .zf-m-dock-btn.copied-flash {
          background: #ECFDF5 !important;
          border-color: rgba(16, 185, 129, 0.44) !important;
          color: #065F46 !important;
        }
        .zf-m-dock-ico {
          width: 32px;
          height: 32px;
          border-radius: 9px;
          background: rgba(37, 99, 235, 0.075);
          color: #1E3A8A;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .zf-m-dock-ico svg {
          width: 17px;
          height: 17px;
          display: block;
        }
        .zf-m-dock-ico[data-studio-ico] {
          background: transparent;
        }
        .zf-m-dock-ico[data-studio-ico] svg {
          width: 28px;
          height: 28px;
        }
        .zf-m-dock-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
          flex: 1 1 auto;
        }
        .zf-m-dock-k {
          font-family: var(--font-mono, monospace);
          font-size: 9.5px;
          font-weight: 600;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: #717A8C;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .zf-m-dock-v {
          font-size: 12px;
          font-weight: 600;
          color: #141821;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .zf-v13-cn .card-nav__line,
        .zf-v13-cn .card-nav__word,
        .zf-v13-cn .card-nav__arrow-icon,
        .zf-v13-cn #mainNavLinks .nav-active-pill,
        .dock.zf-rb-dock .dock-label {
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 1. ReactBits CardNav Component ==================== */
  const CARD_NAV_DRAWER_ITEMS = [
    {
      label: '01 · FDE 履历与视听代表作',
      description: '福师大数媒双工底座 · 福州创业与蚍蜉片场 · 千万播放剧集',
      links: [
        { label: 'FDE 个人履历与 120m 企业实训沙盘', href: '#fde-resume' },
        { label: '抖音 1,026万播放 AI 代表作', href: '#works', switchTrack: 'aigc' },
        { label: '新片场 17 部商业实拍 · 赵立豪 ↗', href: URLS.xpc, external: true },
        { label: '抖音 @晚上睡不赵 ↗', href: URLS.douyin, external: true }
      ]
    },
    {
      label: '02 · ZFilm 多模制片系统',
      description: 'Astra 6.3 × Opus 5.5 联席圆桌与单变量窄修',
      links: [
        { label: '六维视听与工程闭环', href: '#capabilities' },
        { label: '在线试玩 AgentRelay 与窄修沙盒', href: '#workbench' },
        { label: '打开 ZFilm 在线创作台 ↗', href: URLS.studio, isStudio: true },
        { label: 'ZFilm 主仓库源码 ↗', href: URLS.githubZfilm, external: true }
      ]
    },
    {
      label: '03 · 18 套开源 Skill 与企业合作',
      description: '跨客户端 Skill 工具链 · 企业 AI 赋能 · 架构/FDE 岗位直联',
      links: [
        { label: '3D 文件夹 + 流式 18 Skill 展台', href: '#skills' },
        { label: 'GitHub 全部 19 个公开仓 ↗', href: URLS.githubRepos, external: true },
        { label: '复制邮箱 mariozhaofan@gmail.com', copyValue: URLS.email },
        { label: '复制微信 MARIOZHAOFAN', copyValue: URLS.wechat }
      ]
    }
  ];

  const INLINE_NAV_SECTIONS = [
    { id: 'fde-resume', label: 'FDE与履历' },
    { id: 'capabilities', label: '能力闭环' },
    { id: 'workbench', label: 'ZFilm 沙盒' },
    { id: 'skills', label: '18 开源 Skill' },
    { id: 'works', label: '弧形作品展' },
    { id: 'contact', label: '合作直联' }
  ];

  function mountZFilmCardNav(rootSelector = '#zfCardNavRoot') {
    injectStyles();
    const host = typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;
    if (!host) return null;

    if (typeof host.__zfV13CardNavCleanup === 'function') {
      host.__zfV13CardNavCleanup();
    }

    host.classList.add('zf-cn-host');
    const parentShell = host.parentElement && host.parentElement.closest('.nav-shell');
    if (parentShell) {
      host.setAttribute('data-inside-shell', '');
    } else {
      host.removeAttribute('data-inside-shell');
    }

    const assignBrandLogoId = !document.getElementById('zfBrandLogo');

    const drawerCardsHtml = CARD_NAV_DRAWER_ITEMS.map((card, cIdx) => {
      const linksHtml = card.links
        .map((lnk) => {
          const arrowBadge = `<span class="card-nav__arrow" aria-hidden="true">${ICONS.arrowDiagOut}${ICONS.arrowDiagIn}</span>`;
          const textSpan = `<span class="card-nav__link-text">${lnk.label}</span>`;
          if (lnk.copyValue) {
            return `<li><button type="button" class="card-nav__link" data-cn-copy="${lnk.copyValue}" tabindex="-1">${arrowBadge}${textSpan}</button></li>`;
          }
          const extAttrs = lnk.external ? ' target="_blank" rel="noopener noreferrer"' : '';
          const trackAttr = lnk.switchTrack ? ` data-switch-track="${lnk.switchTrack}"` : '';
          const studioAttr = lnk.isStudio ? ' data-cn-studio="1"' : '';
          return `<li><a href="${lnk.href}" class="card-nav__link"${extAttrs}${trackAttr}${studioAttr} tabindex="-1">${arrowBadge}${textSpan}</a></li>`;
        })
        .join('');

      return `
        <div class="card-nav__card" data-cn-card="${cIdx}">
          <div class="card-nav__card-head">
            <span class="card-nav__label">${card.label}</span>
            <p class="card-nav__description">${card.description}</p>
          </div>
          <ul class="card-nav__links">${linksHtml}</ul>
        </div>
      `;
    }).join('');

    const inlineLinksHtml = INLINE_NAV_SECTIONS.map(
      (s) => `<a href="#${s.id}" data-nav-sec="${s.id}">${s.label}</a>`
    ).join('');

    host.innerHTML = `
      <div class="card-nav zf-v13-cn" id="zfCardNav">
        <nav class="card-nav__panel" aria-label="主导航与架构目录">
          <div class="card-nav__bar">
            <div class="card-nav__left">
              <a href="#top" class="brand" aria-label="赵立豪 Mario Zhao Fan 回到顶部">
                <span class="brand-emblem">${getBrandLogoSvgMarkup(assignBrandLogoId)}</span>
                <span class="brand-text">
                  <span class="brand-cn">赵立豪</span>
                  <span class="brand-en">Mario Zhao Fan · 晚上睡不赵</span>
                </span>
              </a>

              <button
                type="button"
                class="card-nav__menu"
                id="zfCardNavMenuBtn"
                aria-expanded="false"
                aria-controls="zfCardNavContent"
              >
                <span class="card-nav__burger" aria-hidden="true">
                  <span class="card-nav__line card-nav__line--top"></span>
                  <span class="card-nav__line card-nav__line--bottom"></span>
                </span>
                <span class="card-nav__menu-label">
                  <span class="card-nav__word card-nav__word--open">目录</span>
                  <span class="card-nav__word card-nav__word--close" aria-hidden="true">收起</span>
                </span>
              </button>
            </div>

            <div class="nav-links" id="mainNavLinks" role="navigation" aria-label="页面分区快捷导航">
              <span class="nav-active-pill" id="navActivePill" aria-hidden="true"></span>
              ${inlineLinksHtml}
            </div>

            <div class="card-nav__right">
              <button
                type="button"
                class="cmdk-trigger"
                id="cmdkOpenBtn"
                aria-label="快速检索 19 个公开仓库与作品"
                title="快速导航与检索 19 个公开仓库 (Ctrl+K / ⌘K)"
              >
                ${ICONS.search}
                <span class="cmdk-label">快搜</span>
                <kbd class="cmdk-kbd">⌘K</kbd>
              </button>

              <a
                class="zf-nav-gh-btn"
                href="${URLS.githubProfile}"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub @mariozhaofan-pixel"
              >
                ${ICONS.github}
                <span class="zf-gh-txt">GitHub</span>
              </a>

              <a id="navStudioBtn" class="pill-btn primary nav-cta" href="${URLS.studio}">
                <span id="navStudioDot" class="live-dot"></span>
                <span id="navStudioLabel">进入创作台</span>
              </a>
            </div>
          </div>

          <div id="zfCardNavContent" class="card-nav__content" aria-hidden="true">
            <div class="card-nav__cards">
              ${drawerCardsHtml}
            </div>
          </div>

          <span class="card-nav__rim" aria-hidden="true"></span>
        </nav>
      </div>
    `;

    const rootEl = host.querySelector('#zfCardNav');
    const panelEl = host.querySelector('.card-nav__panel');
    const contentEl = host.querySelector('#zfCardNavContent');
    const menuBtn = host.querySelector('#zfCardNavMenuBtn');
    const wordOpen = host.querySelector('.card-nav__word--open');
    const wordClose = host.querySelector('.card-nav__word--close');
    const cardEls = Array.from(host.querySelectorAll('.card-nav__card'));
    const drawerActionEls = Array.from(contentEl.querySelectorAll('.card-nav__link'));
    const cmdkBtn = host.querySelector('#cmdkOpenBtn');
    const studioBtn = host.querySelector('#navStudioBtn');
    const studioDot = host.querySelector('#navStudioDot');
    const studioLbl = host.querySelector('#navStudioLabel');

    // Sync initial maintenance state if already present on window
    if (window.__ZFILM_MAINTENANCE__ && window.__ZFILM_MAINTENANCE__.active) {
      studioBtn.classList.remove('primary');
      studioBtn.classList.add('is-maint');
      studioDot.classList.add('maint');
      studioLbl.textContent = '维护中';
    }

    /* 240Hz Demand-Driven Spring Height & Card Rise Integrator (CardNav.jsx port) */
    const SPRING_STAGGER = 0.10;
    const SPRING_BOUNCE = 0.18;
    const SPRING_SPEED = 1.0;
    const BAR_H = 56;

    let isOpen = false;
    let raf = 0;
    let lastTime = 0;
    const state = {
      p: 0,
      v: 0,
      height: contentEl.offsetHeight || 0,
      bar: BAR_H
    };

    const renderSpring = (settled) => {
      panelEl.style.height = `${state.bar + Math.max(0, state.p) * state.height}px`;
      const count = cardEls.length;
      const lag = count > 1 ? Math.min(SPRING_STAGGER, 0.7 / (count - 1)) : 0;
      const span = 1 - lag * (count - 1);

      cardEls.forEach((card, index) => {
        const local = clamp((state.p - index * lag) / Math.max(span, 0.05), 0, 1);
        const e = easeOutCubic(local);
        if (settled && state.p === 1) {
          card.style.transform = 'none';
          card.style.opacity = '1';
        } else {
          card.style.transform = `translate3d(0, ${(1 - e) * 26}px, 0) scale(${0.97 + 0.03 * e})`;
          card.style.opacity = `${e}`;
        }
        card.style.filter = '';
      });
    };

    const tick = (now) => {
      raf = 0;
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      const target = isOpen ? 1 : 0;

      if (prefersReducedMotion()) {
        state.p = target;
        state.v = 0;
      } else {
        const k = 160 * SPRING_SPEED * SPRING_SPEED;
        const zeta = isOpen ? 1 - 0.68 * SPRING_BOUNCE : 1;
        const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          state.v += (-k * (state.p - target) - 2 * zeta * Math.sqrt(k) * state.v) * h;
          state.p += state.v * h;
        }
      }

      const done = Math.abs(state.p - target) < 0.0005 && Math.abs(state.v) < 0.002;
      if (done) {
        state.p = target;
        state.v = 0;
      }

      renderSpring(done);

      if (done && target === 0) {
        rootEl.removeAttribute('data-shown');
      }
      if (!done) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    const wakeSpring = () => {
      if (!raf) {
        lastTime = 0;
        raf = window.requestAnimationFrame(tick);
      }
    };

    const setOpen = (next) => {
      const nextBool = Boolean(next);
      if (nextBool === isOpen) return;
      isOpen = nextBool;

      if (isOpen) {
        rootEl.setAttribute('data-open', '');
        rootEl.setAttribute('data-shown', '');
      } else {
        rootEl.removeAttribute('data-open');
      }

      menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      contentEl.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      if (wordOpen) wordOpen.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      if (wordClose) wordClose.setAttribute('aria-hidden', isOpen ? 'false' : 'true');

      drawerActionEls.forEach((el) => {
        if (isOpen) el.removeAttribute('tabindex');
        else el.setAttribute('tabindex', '-1');
      });

      state.height = contentEl.offsetHeight || 0;
      wakeSpring();
    };

    renderSpring(true);

    let contentRo = null;
    if (typeof ResizeObserver === 'function') {
      contentRo = new ResizeObserver(() => {
        state.height = contentEl.offsetHeight || 0;
        renderSpring(raf === 0);
      });
      contentRo.observe(contentEl);
    }

    const onMenuClick = () => setOpen(!isOpen);
    menuBtn.addEventListener('click', onMenuClick);

    const onOutsidePointerDown = (event) => {
      if (!isOpen) return;
      const target = event.target;
      if (target instanceof Node && rootEl.contains(target)) return;
      setOpen(false);
    };

    const onEscapeKeyDown = (event) => {
      if (!isOpen || event.key !== 'Escape') return;
      setOpen(false);
      menuBtn.focus();
    };

    document.addEventListener('pointerdown', onOutsidePointerDown);
    document.addEventListener('keydown', onEscapeKeyDown);

    // Drawer item actions
    drawerActionEls.forEach((el) => {
      el.addEventListener('click', (event) => {
        const copyVal = el.getAttribute('data-cn-copy');
        const switchTrack = el.getAttribute('data-switch-track');
        const isStudio = el.hasAttribute('data-cn-studio');

        if (copyVal) {
          triggerCopy(copyVal, el);
          window.setTimeout(() => setOpen(false), 220);
          return;
        }
        if (switchTrack) {
          triggerSwitchWorksTrack(switchTrack);
        }
        if (isStudio) {
          handleStudioNavigation(event);
        }
        setOpen(false);
      });
    });

    // Right actions
    cmdkBtn.addEventListener('click', () => {
      setOpen(false);
      triggerOpenCmdk();
    });

    studioBtn.addEventListener('click', (event) => {
      setOpen(false);
      handleStudioNavigation(event);
    });

    const brandEl = host.querySelector('.brand');
    if (brandEl) {
      brandEl.addEventListener('click', () => setOpen(false));
    }

    /* Smooth Scroll-Spy Active Pill for #mainNavLinks */
    const navEl = host.querySelector('#mainNavLinks');
    const pillEl = host.querySelector('#navActivePill');
    const inlineLinkEls = Array.from(navEl.querySelectorAll('a[data-nav-sec]'));
    let navHovered = false;
    let currentSecId = null;
    let spyRaf = 0;

    const getSecEntries = () =>
      inlineLinkEls
        .map((link) => {
          const id = link.getAttribute('data-nav-sec') || '';
          return { id, link, sec: document.getElementById(id) };
        })
        .filter((item) => item.sec);

    const syncPillToLink = (linkEl) => {
      if (!pillEl || !linkEl || window.innerWidth < 1080) {
        if (pillEl) pillEl.classList.remove('is-active');
        return;
      }
      const w = linkEl.offsetWidth;
      const l = linkEl.offsetLeft;
      if (w < 8) {
        pillEl.classList.remove('is-active');
        return;
      }
      pillEl.style.width = `${w}px`;
      pillEl.style.transform = `translate3d(${l}px, 0, 0)`;
      pillEl.classList.add('is-active');
    };

    const evaluateSpy = (force) => {
      spyRaf = 0;
      if (window.innerWidth < 1080) {
        if (currentSecId !== '') {
          currentSecId = '';
          if (pillEl) pillEl.classList.remove('is-active');
        }
        return;
      }
      const entries = getSecEntries();
      if (!entries.length) return;

      const sy = window.scrollY || window.pageYOffset || 0;
      const probeY = sy + Math.min(250, window.innerHeight * 0.34);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const nearBottom = sy >= maxScroll - 52;

      let picked = null;
      if (nearBottom) {
        picked = entries[entries.length - 1];
      } else {
        for (const item of entries) {
          const secTop = item.sec.getBoundingClientRect().top + sy;
          if (probeY >= secTop - 44) picked = item;
        }
      }

      const nextId = picked ? picked.id : '';
      if (nextId !== currentSecId || force) {
        currentSecId = nextId;
        inlineLinkEls.forEach((a) => {
          a.classList.toggle('is-current', a.getAttribute('data-nav-sec') === currentSecId);
        });
        if (!navHovered) {
          if (picked) syncPillToLink(picked.link);
          else if (pillEl) pillEl.classList.remove('is-active');
        }
      }
    };

    const onScroll = () => {
      if (!spyRaf && window.innerWidth >= 1080) {
        spyRaf = window.requestAnimationFrame(() => evaluateSpy(false));
      }
    };
    const onResize = () => evaluateSpy(true);

    inlineLinkEls.forEach((link) => {
      link.addEventListener('mouseenter', () => {
        navHovered = true;
        syncPillToLink(link);
      });
      link.addEventListener('click', () => {
        setOpen(false);
        window.setTimeout(() => evaluateSpy(true), 80);
      });
    });

    navEl.addEventListener('mouseleave', () => {
      navHovered = false;
      const activeLink = inlineLinkEls.find((a) => a.getAttribute('data-nav-sec') === currentSecId);
      if (activeLink) syncPillToLink(activeLink);
      else if (pillEl) pillEl.classList.remove('is-active');
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.requestAnimationFrame(() => evaluateSpy(true));
    window.setTimeout(() => evaluateSpy(true), 220);

    host.__zfV13CardNavCleanup = () => {
      window.cancelAnimationFrame(raf);
      window.cancelAnimationFrame(spyRaf);
      if (contentRo) contentRo.disconnect();
      document.removeEventListener('pointerdown', onOutsidePointerDown);
      document.removeEventListener('keydown', onEscapeKeyDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };

    return { setOpen, refresh: () => evaluateSpy(true) };
  }

  /* ==================== 2. ReactBits Contact Colophon & Dock Component ==================== */
  const DOCK_ITEMS = [
    {
      key: 'email',
      label: '复制邮箱 · mariozhaofan@gmail.com',
      copiedLabel: '已复制 mariozhaofan@gmail.com ✓',
      mobileKey: 'Email · 复制',
      mobileVal: 'mariozhaofan@gmail.com',
      copyValue: URLS.email,
      edgeLeft: true,
      icon: ICONS.mail,
      active: true
    },
    {
      key: 'wechat',
      label: '复制微信 · MARIOZHAOFAN',
      copiedLabel: '已复制微信 MARIOZHAOFAN ✓',
      mobileKey: 'WeChat · 复制',
      mobileVal: 'MARIOZHAOFAN',
      copyValue: URLS.wechat,
      icon: ICONS.wechat,
      active: true
    },
    {
      key: 'douyin',
      label: '抖音 @晚上睡不赵 · 1,026万播放代表作',
      mobileKey: '抖音 · AI成片',
      mobileVal: '@晚上睡不赵',
      href: URLS.douyin,
      external: true,
      icon: ICONS.douyin,
      active: true
    },
    {
      key: 'xpc',
      label: '新片场 · 赵立豪 · 17部实拍',
      mobileKey: '新片场 · 17部实拍',
      mobileVal: '赵立豪',
      href: URLS.xpc,
      external: true,
      icon: ICONS.xpc,
      active: true
    },
    {
      key: 'github',
      label: 'GitHub @mariozhaofan-pixel · 19仓',
      mobileKey: 'GitHub · 19仓',
      mobileVal: '@mariozhaofan-pixel',
      href: URLS.githubProfile,
      external: true,
      edgeRight: true,
      icon: ICONS.github,
      active: true
    },
    {
      key: 'studio',
      label: 'ZFilm 在线创作台 · /studio',
      mobileKey: 'ZFilm Studio',
      mobileVal: '进入创作台 /studio',
      href: URLS.studio,
      isStudio: true,
      edgeRight: true,
      icon: ICONS.zfilmTile,
      active: true,
      liveDot: true
    }
  ];

  function mountZFilmContactDock(rootSelector = '#zfContactDockRoot') {
    injectStyles();
    const host = typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;
    if (!host) return null;

    if (typeof host.__zfV13DockCleanup === 'function') {
      host.__zfV13DockCleanup();
    }

    const existingContact = document.getElementById('contact');
    const needsContactId = !existingContact || existingContact === host;
    const colophonIdAttr = needsContactId && existingContact !== host ? ' id="contact"' : '';

    const desktopTilesHtml = DOCK_ITEMS.map((item, idx) => {
      const edgeAttr = item.edgeRight
        ? ' data-edge-right="1"'
        : item.edgeLeft
          ? ' data-edge-left="1"'
          : '';
      const studioAttr = item.isStudio ? ' data-dock-studio="1"' : '';
      const dotClass = item.liveDot ? 'dock-dot dock-dot--live' : 'dock-dot';
      const inner = `
        <span class="dock-tile">
          <span class="dock-face">${item.icon}</span>
        </span>
        ${item.active ? `<span class="${dotClass}" aria-hidden="true"></span>` : ''}
        <span class="dock-label" aria-hidden="true">${item.label}</span>
      `;
      if (item.href) {
        const extAttrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${item.href}" class="dock-item" data-dock-idx="${idx}" aria-label="${item.label}"${extAttrs}${edgeAttr}${studioAttr}>${inner}</a>`;
      }
      return `<button type="button" class="dock-item" data-dock-idx="${idx}" data-dock-copy="${item.copyValue}" aria-label="${item.label}"${edgeAttr}>${inner}</button>`;
    }).join('');

    const mobileTilesHtml = DOCK_ITEMS.map((item, idx) => {
      const studioIcoAttr = item.isStudio ? ' data-studio-ico="1"' : '';
      const inner = `
        <span class="zf-m-dock-ico"${studioIcoAttr} aria-hidden="true">${item.icon}</span>
        <span class="zf-m-dock-meta">
          <span class="zf-m-dock-k">${item.mobileKey}</span>
          <span class="zf-m-dock-v">${item.mobileVal}</span>
        </span>
      `;
      if (item.href) {
        const extAttrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        const studioAttr = item.isStudio ? ' data-m-studio="1"' : '';
        return `<a href="${item.href}" class="zf-m-dock-btn" data-mdock-idx="${idx}"${extAttrs}${studioAttr}>${inner}</a>`;
      }
      return `<button type="button" class="zf-m-dock-btn" data-mdock-idx="${idx}" data-mdock-copy="${item.copyValue}">${inner}</button>`;
    }).join('');

    host.innerHTML = `
      <div${colophonIdAttr} class="zf-colophon">
        <div class="zf-colophon__info">
          <span class="zf-colophon__eyebrow">
            <span class="zf-colophon__eyebrow-dot" aria-hidden="true"></span>
            <span>Direct Contact &amp; Studio Colophon</span>
          </span>
          <h3 class="zf-colophon__title">开放 FDE 驻场架构、企业 AI 视频内训、岗位沟通与项目合作</h3>
          <p class="zf-colophon__sub">AIGC 导演 · OpenAI Codex &amp; Claude 双认证工程师 · FDE 前沿部署与项目架构师（软件工程 × 网络工程）· 企业 AI 视频管线与 120m 实训赋能</p>

          <div class="zf-colophon__chips">
            <button type="button" class="zf-copy-chip" data-chip-copy="${URLS.email}" aria-label="复制邮箱 ${URLS.email}">
              <span class="zf-copy-chip__ico" aria-hidden="true">${ICONS.mail}</span>
              <span class="zf-copy-chip__txt">${URLS.email}</span>
              <span class="zf-copy-chip__copy" aria-hidden="true">${ICONS.copy}</span>
            </button>

            <button type="button" class="zf-copy-chip" data-chip-copy="${URLS.wechat}" aria-label="复制微信 ${URLS.wechat}">
              <span class="zf-copy-chip__ico" aria-hidden="true">${ICONS.wechat}</span>
              <span class="zf-copy-chip__txt">微信 ${URLS.wechat}</span>
              <span class="zf-copy-chip__copy" aria-hidden="true">${ICONS.copy}</span>
            </button>
          </div>
        </div>

        <div class="zf-colophon__dock-stage">
          <div
            class="dock dock--bottom zf-rb-dock"
            role="toolbar"
            aria-label="合作直联与平台主页 Dock"
            aria-orientation="horizontal"
          >
            ${desktopTilesHtml}
          </div>
        </div>

        <div class="zf-dock-mobile-grid" role="group" aria-label="合作直联与平台主页">
          ${mobileTilesHtml}
        </div>
      </div>
    `;

    // Bind left one-click copy chips
    const chipBtns = Array.from(host.querySelectorAll('[data-chip-copy]'));
    chipBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-chip-copy');
        if (val) triggerCopy(val, btn);
      });
    });

    // Bind mobile 2-column grid tiles
    const mobileBtns = Array.from(host.querySelectorAll('.zf-m-dock-btn'));
    mobileBtns.forEach((btn) => {
      btn.addEventListener('click', (event) => {
        const copyVal = btn.getAttribute('data-mdock-copy');
        if (copyVal) {
          triggerCopy(copyVal, btn);
          return;
        }
        if (btn.hasAttribute('data-m-studio')) {
          handleStudioNavigation(event);
        }
      });
    });

    /* Authentic ReactBits Dock 240Hz Cosine-Squared Spring & Parabolic Hop Physics */
    const dockEl = host.querySelector('.zf-rb-dock');
    const stageEl = host.querySelector('.zf-colophon__dock-stage');
    const itemEls = Array.from(dockEl.querySelectorAll('.dock-item'));

    const RAW_BASE = 52;
    const RAW_PEAK = 74;
    const RAW_THICKNESS = 68;
    const RAW_GAP = 10;
    const RAW_DISTANCE = 185;
    const ROUNDNESS = 0.48;
    const MASS = 0.1;
    const STIFFNESS = 160;
    const DAMPING = 13;
    const HOP_RATIO = 0.36;
    const HOP_TIME = 0.38;

    const rawMaxLen =
      DOCK_ITEMS.length * RAW_BASE +
      RAW_GAP * (DOCK_ITEMS.length - 1) +
      (RAW_THICKNESS - RAW_BASE) +
      (RAW_PEAK - RAW_BASE);

    let fit = 1;
    const getSettings = () => ({
      base: RAW_BASE * fit,
      peak: RAW_PEAK * fit,
      thickness: RAW_THICKNESS * fit,
      gap: RAW_GAP * fit,
      distance: RAW_DISTANCE * fit
    });

    const applyDockCssVars = () => {
      const s = getSettings();
      dockEl.style.setProperty('--dock-base', `${s.base}px`);
      dockEl.style.setProperty('--dock-thickness', `${s.thickness}px`);
      dockEl.style.setProperty('--dock-gap', `${s.gap}px`);
      dockEl.style.setProperty('--dock-pad', `${(s.thickness - s.base) / 2}px`);
      dockEl.style.setProperty('--dock-reach', `${s.peak - s.base}px`);
      dockEl.style.setProperty('--dock-round', `${ROUNDNESS}`);
    };
    applyDockCssVars();

    const motion = new Map();
    const pointer = { x: 0, y: 0, inside: false };
    let focusedIdx = -1;
    let lastBase = RAW_BASE;
    let raf = 0;
    let lastTime = 0;
    let alive = true;
    let inViewport = true;

    const getEntry = (idx) => {
      let st = motion.get(idx);
      if (!st) {
        st = {
          size: getSettings().base,
          velocity: 0,
          lift: 0,
          rise: 0,
          launch: 0,
          gravity: 0,
          hopping: false,
          drawn: ''
        };
        motion.set(idx, st);
      }
      return st;
    };

    const snapAllToRest = () => {
      const s = getSettings();
      itemEls.forEach((node, idx) => {
        const st = getEntry(idx);
        st.size = s.base;
        st.velocity = 0;
        st.lift = 0;
        st.rise = 0;
        st.hopping = false;
        st.drawn = '';
        node.removeAttribute('data-hop');
        node.style.width = `${s.base}px`;
        node.style.height = `${s.base}px`;
        const tile = node.firstElementChild;
        if (tile) tile.style.transform = 'translate3d(0, 0, 0) scale(1)';
      });
    };

    const tick = (now) => {
      raf = 0;
      if (!alive || window.innerWidth <= 768 || !inViewport) {
        if (!inViewport) snapAllToRest();
        return;
      }

      const s = getSettings();
      const dt = Math.min(1 / 30, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (s.base !== lastBase) {
        const ratio = s.base / lastBase;
        motion.forEach((st) => {
          st.size *= ratio;
          st.velocity *= ratio;
        });
        lastBase = s.base;
      }

      const rect = dockEl.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const count = itemEls.length;
      let cursor = -(count * s.base + s.gap * Math.max(0, count - 1)) / 2;
      const rest = itemEls.map(() => {
        const mid = cursor + s.base / 2;
        cursor += s.base + s.gap;
        return mid;
      });

      let focus = null;
      if (pointer.inside) focus = pointer.x - center;
      else if (rest[focusedIdx] !== undefined) focus = rest[focusedIdx];

      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      const k = STIFFNESS / MASS;
      const c = DAMPING / MASS;
      const reduce = prefersReducedMotion();
      let moving = false;

      itemEls.forEach((node, idx) => {
        const st = getEntry(idx);
        const reach = focus === null ? 1 : Math.abs(focus - rest[idx]) / s.distance;
        const target =
          s.base + (s.peak - s.base) * (reach < 1 ? Math.pow(Math.cos((reach * Math.PI) / 2), 2) : 0);

        if (reduce) {
          st.size = target;
          st.velocity = 0;
          st.lift = 0;
          st.hopping = false;
        } else {
          for (let i = 0; i < steps; i++) {
            st.velocity = (st.velocity + h * k * (target - st.size)) / (1 + h * c + h * h * k);
            st.size += st.velocity * h;
            if (!st.hopping) continue;
            st.rise -= st.gravity * h;
            st.lift += st.rise * h;
            if (st.lift > 0) continue;
            st.lift = 0;
            st.rise *= -0.36;
            if (st.rise < st.launch * 0.2) {
              st.rise = 0;
              st.hopping = false;
              node.removeAttribute('data-hop');
            }
          }
        }

        if (Math.abs(st.velocity) < 0.01 && Math.abs(target - st.size) < 0.01) {
          st.size = target;
          st.velocity = 0;
        } else {
          moving = true;
        }
        if (st.hopping) moving = true;

        const size = Math.max(1, st.size);
        const drawn = `${size.toFixed(2)} ${st.lift.toFixed(2)}`;
        if (drawn === st.drawn) return;
        st.drawn = drawn;

        const liftY = -st.lift;
        const tile = node.firstElementChild;
        node.style.width = `${size}px`;
        node.style.height = `${size}px`;
        if (tile) {
          tile.style.transform = `translate3d(0, ${liftY}px, 0) scale(${size / s.base})`;
        }
      });

      if (moving) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    const wakeDock = () => {
      if (raf || !alive || window.innerWidth <= 768 || !inViewport) return;
      lastTime = performance.now();
      raf = window.requestAnimationFrame(tick);
    };

    const triggerHop = (idx) => {
      const node = itemEls[idx];
      if (!node || prefersReducedMotion() || window.innerWidth <= 768) return;
      const st = getEntry(idx);
      if (st.hopping) return;
      const height = st.size * HOP_RATIO;
      st.gravity = (8 * height) / (HOP_TIME * HOP_TIME);
      st.launch = (st.gravity * HOP_TIME) / 2;
      st.rise = st.launch;
      st.hopping = true;
      node.setAttribute('data-hop', '');
      wakeDock();
    };

    const onPointerMove = (event) => {
      if (event.pointerType === 'touch') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      wakeDock();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      wakeDock();
    };

    dockEl.addEventListener('pointermove', onPointerMove);
    dockEl.addEventListener('pointerdown', onPointerMove);
    dockEl.addEventListener('pointerleave', onPointerLeave);
    dockEl.addEventListener('pointercancel', onPointerLeave);

    itemEls.forEach((node, idx) => {
      const cfg = DOCK_ITEMS[idx];
      const lblEl = node.querySelector('.dock-label');

      node.addEventListener('focus', () => {
        if (node.matches(':focus-visible')) {
          focusedIdx = idx;
          wakeDock();
        }
      });
      node.addEventListener('blur', () => {
        if (focusedIdx === idx) {
          focusedIdx = -1;
          wakeDock();
        }
      });

      node.addEventListener('keydown', (event) => {
        let nextIdx;
        if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + itemEls.length) % itemEls.length;
        else if (event.key === 'ArrowRight') nextIdx = (idx + 1) % itemEls.length;
        else if (event.key === 'Home') nextIdx = 0;
        else if (event.key === 'End') nextIdx = itemEls.length - 1;
        if (nextIdx !== undefined) {
          event.preventDefault();
          itemEls[nextIdx].focus();
        }
      });

      node.addEventListener('click', (event) => {
        triggerHop(idx);
        if (cfg.copyValue) {
          triggerCopy(cfg.copyValue, node);
          if (lblEl && cfg.copiedLabel) {
            lblEl.textContent = cfg.copiedLabel;
            window.clearTimeout(node.__zfLblTimer);
            node.__zfLblTimer = window.setTimeout(() => {
              lblEl.textContent = cfg.label;
            }, 1500);
          }
          return;
        }
        if (cfg.isStudio) {
          handleStudioNavigation(event);
        }
      });
    });

    let stageRo = null;
    if (typeof ResizeObserver === 'function' && stageEl) {
      const measureFit = () => {
        if (window.innerWidth <= 768) return;
        const avail = Math.max(240, (stageEl.clientWidth || host.clientWidth || 460) - 8);
        const nextFit = Math.round(clamp(avail / rawMaxLen, 0.62, 1) * 1000) / 1000;
        if (nextFit !== fit) {
          fit = nextFit;
          applyDockCssVars();
          wakeDock();
        }
      };
      measureFit();
      stageRo = new ResizeObserver(measureFit);
      stageRo.observe(stageEl);
    }

    let dockIo = null;
    if (typeof IntersectionObserver === 'function') {
      dockIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.target === host) {
              inViewport = entry.isIntersecting;
              if (!inViewport && raf) {
                window.cancelAnimationFrame(raf);
                raf = 0;
                pointer.inside = false;
                snapAllToRest();
              }
            }
          });
        },
        { threshold: 0.01 }
      );
      dockIo.observe(host);
    }

    snapAllToRest();

    host.__zfV13DockCleanup = () => {
      alive = false;
      window.cancelAnimationFrame(raf);
      if (stageRo) stageRo.disconnect();
      if (dockIo) dockIo.disconnect();
      dockEl.removeEventListener('pointermove', onPointerMove);
      dockEl.removeEventListener('pointerdown', onPointerMove);
      dockEl.removeEventListener('pointerleave', onPointerLeave);
      dockEl.removeEventListener('pointercancel', onPointerLeave);
    };

    return { hop: triggerHop };
  }

  /* ==================== Global Exports & Auto-Mount ==================== */
  window.mountZFilmCardNav = mountZFilmCardNav;
  window.mountZFilmContactDock = mountZFilmContactDock;

  function autoMountV13NavAndDock() {
    if (document.querySelector('#zfCardNavRoot')) {
      mountZFilmCardNav('#zfCardNavRoot');
    }
    if (document.querySelector('#zfContactDockRoot')) {
      mountZFilmContactDock('#zfContactDockRoot');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMountV13NavAndDock, { once: true });
  } else {
    autoMountV13NavAndDock();
  }
})();
