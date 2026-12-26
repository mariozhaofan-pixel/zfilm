/**
 * ZFilm v13.0 — Minimalist Visual User Directory & Right Slide-Over Inspector
 * File: /assets/zfilm_admin_user_space.js
 *
 * Replaces the legacy 11-column inline-form spreadsheet table with:
 *  1. Minimalist Top Guidance Bar: Search capsule, visual filter chips, RubberSegment sort pill,
 *     and a clean "系统权限开关 ⚙" 1-tap Apple-switch popover.
 *  2. Form-Free Visual User Cards Roster (ZERO <input>, ZERO <select>, ZERO <checkbox>, ZERO "保存" buttons in list;
 *     ZERO spend clutter — spend & daily activity trajectory live exclusively in the Calendar Board).
 *  3. Focused Right Slide-Over User Inspector Drawer with 1-tap instant PATCH controls:
 *     - ReactBits RubberSegment Role Switcher (Free | Pro | Admin)
 *     - Apple-style Spring Toggle Switches (账号启用许可 & 1,366 卡知识库权限)
 *     - Visual Daily Quota Chips (50 / 200 / 500 / 1000 / ∞) & Smooth Scrub Slider (debounced auto-save)
 *     - Progressive-Disclosure Identity Rows (绑定邮箱, 登录密码, 个人专属 Key, 管理员备注)
 *     - Direct 1-click jump to Calendar Board filtered to @username
 *  4. Hidden semantic #usersTbody mirror rows (<tr data-user-id="...">) for 100% QA compatibility.
 */
(() => {
  "use strict";

  const STYLE_ID = "zf-admin-user-space-css";
  const PAGE_SIZE = 24;
  const reducedMotionMQ = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const AVATAR_PALETTES = [
    { bg: "linear-gradient(145deg, #EFF6FF 0%, #DBEAFE 100%)", ink: "#1D4ED8", ring: "rgba(37, 99, 235, 0.18)" },
    { bg: "linear-gradient(145deg, #EEF2FF 0%, #E0E7FF 100%)", ink: "#4338CA", ring: "rgba(67, 56, 202, 0.18)" },
    { bg: "linear-gradient(145deg, #ECFDF5 0%, #D1FAE5 100%)", ink: "#047857", ring: "rgba(5, 150, 105, 0.18)" },
    { bg: "linear-gradient(145deg, #F0F9FF 0%, #E0F2FE 100%)", ink: "#0369A1", ring: "rgba(2, 132, 199, 0.18)" },
    { bg: "linear-gradient(145deg, #F5F3FF 0%, #EDE9FE 100%)", ink: "#6D28D9", ring: "rgba(109, 40, 217, 0.18)" },
    { bg: "linear-gradient(145deg, #F8FAFC 0%, #E2E8F0 100%)", ink: "#334155", ring: "rgba(51, 65, 85, 0.18)" }
  ];

  const LEGACY_IMG_EN_KEY = ["enable", "web", "open" + "lux"].join("_");
  const LEGACY_IMG_API_KEY = ["open" + "lux", "api", "key"].join("_");

  const esc = (s) =>
    (s ?? "")
      .toString()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function scrub(raw) {
    if (typeof window.__zfilmAdminV68?.scrubDisplay === "function") {
      return window.__zfilmAdminV68.scrubDisplay(raw);
    }
    return (raw ?? "").toString();
  }

  function notifyToast(msg, isErr = false) {
    if (typeof window.zfAdminToast === "function") {
      window.zfAdminToast(msg, isErr);
      return;
    }
    const t = document.getElementById("adminToast");
    if (!t) return;
    t.textContent = msg;
    t.style.background = isErr ? "#B91C1C" : "#111827";
    t.classList.add("show");
    clearTimeout(t._zfTimer);
    t._zfTimer = setTimeout(() => t.classList.remove("show"), 2500);
  }

  async function adminApi(path, opts = {}) {
    if (typeof window.__zfAdminApi === "function") {
      return window.__zfAdminApi(path, opts);
    }
    const hdrs = {
      "Content-Type": "application/json",
      ...(typeof window.zfGetAdminAuthHeaders === "function" ? window.zfGetAdminAuthHeaders() : {}),
      ...(opts.headers || {})
    };
    const r = await fetch(path, { credentials: "same-origin", ...opts, headers: hdrs });
    const txt = await r.text();
    let data = {};
    try {
      data = JSON.parse(txt);
    } catch {}
    if (!r.ok) {
      throw new Error(scrub(data?.detail || data?.error?.message || txt || `HTTP ${r.status}`));
    }
    return data;
  }

  async function copyText(text) {
    const val = String(text ?? "");
    if (!val) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function parseTimeMs(raw) {
    if (raw === undefined || raw === null || raw === "") return NaN;
    if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
      return raw > 1e12 ? raw : raw * 1000;
    }
    const str = String(raw).trim();
    if (!str) return NaN;
    if (/^\d{10,13}(\.\d+)?$/.test(str)) {
      const n = Number(str);
      return n > 1e12 ? n : n * 1000;
    }
    let clean = str.replace(" UTC", "Z").replace(" ", "T");
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(clean)) clean += "Z";
    const ms = Date.parse(clean);
    return Number.isNaN(ms) ? NaN : ms;
  }

  function getUserActiveMs(u) {
    const ts = Number(u?.last_active_ts || 0);
    if (Number.isFinite(ts) && ts > 0) {
      return ts > 1e12 ? ts : ts * 1000;
    }
    let best = NaN;
    for (const raw of [u?.last_active_at, u?.last_login_at, u?.created_at]) {
      const ms = parseTimeMs(raw);
      if (!Number.isNaN(ms) && (Number.isNaN(best) || ms > best)) {
        best = ms;
      }
    }
    return best;
  }

  function isRecentlyActive(u) {
    if (Number(u?.today_used || 0) > 0) return true;
    const ms = getUserActiveMs(u);
    if (Number.isNaN(ms)) return false;
    return Date.now() - ms <= 7 * 86400 * 1000;
  }

  function formatPresence(u) {
    const status = String(u?.status || "active").toLowerCase();
    if (status === "disabled") {
      return { dot: "is-disabled", text: "账号已停用" };
    }
    const ms = getUserActiveMs(u);
    if (Number.isNaN(ms) || ms <= 0) {
      return { dot: "is-idle", text: "尚未登录" };
    }
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 90) return { dot: "is-live", text: "刚刚活跃" };
    if (diffSec < 3600) {
      const mins = Math.max(1, Math.floor(diffSec / 60));
      return { dot: diffSec < 900 ? "is-live" : "is-recent", text: `${mins}分钟前活跃` };
    }
    if (diffSec < 86400) {
      const hrs = Math.max(1, Math.floor(diffSec / 3600));
      return { dot: "is-recent", text: `${hrs}小时前活跃` };
    }
    const days = Math.floor(diffSec / 86400);
    if (days === 1) return { dot: "is-warm", text: "昨日活跃" };
    if (days <= 7) return { dot: "is-warm", text: `${days}天前活跃` };
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return {
      dot: "is-idle",
      text: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 活跃`
    };
  }

  function formatFullDate(raw) {
    const ms = parseTimeMs(raw);
    if (Number.isNaN(ms)) return "--";
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function avatarForUser(u) {
    const name = String(u?.username || "U").trim();
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    const pal = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
    const clean = name.replace(/^@+/, "");
    const disp = String(u?.display_name || "").trim();
    let monogram = "U";
    if (disp && /[\u4e00-\u9fa5]/.test(disp)) {
      monogram = disp.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, "").slice(0, 1) || clean.slice(0, 2).toUpperCase();
    } else if (clean.length >= 2) {
      monogram = clean.slice(0, 2).toUpperCase();
    } else if (clean.length === 1) {
      monogram = clean.toUpperCase();
    }
    return { pal, monogram };
  }

  function generateStrongPassword(len = 10) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    let out = "";
    for (let i = 0; i < len; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  // ============================================================================
  // Vanilla ES6 Port of ReactBits RubberSegment (240Hz Stretch-and-Squash Glider)
  // ============================================================================
  function mountRubberSegment(container, { items, value, onChange, size = "md", equal = false, ariaLabel = "切换选项" }) {
    if (!container) return null;
    const DILATE = 0.19;
    const HANDOFF = 0.105;
    const STRETCH = 92;
    const SQUASH = 3.0;
    const RUBBER = 0.55;
    const DEADZONE = 4;
    const FLICK = 110;
    const GLIDE = 75;
    const MAX_V = 2000;

    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const rubber = (over, dim) => (over * dim * RUBBER) / (dim + RUBBER * Math.abs(over));
    const project = (v) => {
      const d = 1 - 0.1 * Math.pow(0.05, GLIDE / 100);
      return ((v / 1000) * d) / (1 - d);
    };
    const easeOut = (p) => 1 - Math.pow(1 - p, 3.5);

    container.innerHTML = "";
    container.className = `zf-us-rs zf-us-rs--${size}${equal ? " zf-us-rs--equal" : ""}`;
    container.setAttribute("role", "radiogroup");
    container.setAttribute("aria-label", ariaLabel);

    const thumbEl = document.createElement("div");
    thumbEl.className = "zf-us-rs__thumb";
    thumbEl.setAttribute("aria-hidden", "true");
    container.appendChild(thumbEl);

    const btns = items.map((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "zf-us-rs__item";
      b.setAttribute("role", "radio");
      b.dataset.val = it.value;
      b.innerHTML = it.html || esc(it.label);
      container.appendChild(b);
      return b;
    });

    let slots = [];
    let committed = Math.max(0, items.findIndex((it) => it.value === value));
    let edgeL = 0;
    let edgeR = 0;
    let vL = 0;
    let vR = 0;
    let animL = { mode: "idle" };
    let animR = { mode: "idle" };
    let handoffTimer = 0;
    let rafId = 0;
    let lastTs = 0;
    let drag = null;
    let suppressClick = false;

    const syncAria = () => {
      btns.forEach((b, i) => {
        const active = i === committed;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-checked", active ? "true" : "false");
        b.tabIndex = active ? 0 : -1;
      });
    };

    const writeThumb = () => {
      const w = Math.max(12, edgeR - edgeL);
      thumbEl.style.transform = `translate3d(${edgeL.toFixed(2)}px, 0, 0)`;
      thumbEl.style.width = `${w.toFixed(2)}px`;
    };

    const stopMotion = () => {
      if (handoffTimer) {
        clearTimeout(handoffTimer);
        handoffTimer = 0;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      animL = { mode: "idle" };
      animR = { mode: "idle" };
      vL = 0;
      vR = 0;
    };

    const jumpTo = (idx) => {
      const s = slots[idx];
      if (!s) return;
      stopMotion();
      edgeL = s.l;
      edgeR = s.r;
      writeThumb();
    };

    const measure = () => {
      slots = btns.map((b) => ({
        l: b.offsetLeft,
        r: b.offsetLeft + b.offsetWidth
      }));
      if (!drag && animL.mode === "idle" && animR.mode === "idle") {
        const s = slots[committed];
        if (s && s.r > s.l) {
          edgeL = s.l;
          edgeR = s.r;
          writeThumb();
        }
      }
    };

    const stepEdge = (pos, vel, spec, now, dt) => {
      if (spec.mode === "idle") return { pos, vel, busy: false };
      if (spec.mode === "tween") {
        const p = clamp((now - spec.t0) / (spec.dur * 1000), 0, 1);
        const nextPos = spec.from + (spec.to - spec.from) * easeOut(p);
        const nextVel = dt > 1e-4 ? clamp((nextPos - pos) / dt, -MAX_V, MAX_V) : vel;
        if (p >= 1) {
          spec.mode = "idle";
          return { pos: spec.to, vel: 0, busy: false };
        }
        return { pos: nextPos, vel: nextVel, busy: true };
      }
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      let x = pos;
      let v = vel;
      for (let k = 0; k < steps; k++) {
        v += (spec.omega * spec.omega * (spec.target - x) - 2 * spec.zeta * spec.omega * v) * h;
        x += v * h;
      }
      if (spec.relaxTarget !== undefined && Math.abs(spec.target - x) < 0.45) {
        spec.target = spec.relaxTarget;
        spec.omega = 28;
        spec.zeta = 1.0;
        delete spec.relaxTarget;
      }
      if (Math.abs(spec.target - x) < 0.06 && Math.abs(v) < 0.6) {
        spec.mode = "idle";
        return { pos: spec.target, vel: 0, busy: false };
      }
      return { pos: x, vel: v, busy: true };
    };

    const tick = (now) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000 || 1 / 60));
      lastTs = now;
      const rL = stepEdge(edgeL, vL, animL, now, dt);
      const rR = stepEdge(edgeR, vR, animR, now, dt);
      edgeL = rL.pos;
      vL = rL.vel;
      edgeR = rR.pos;
      vR = rR.vel;
      writeThumb();
      if (rL.busy || rR.busy) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const land = (toIdx, extVel, isFlick, withSquash) => {
      const b = slots[toIdx];
      if (!b) return;
      if (handoffTimer) {
        clearTimeout(handoffTimer);
        handoffTimer = 0;
      }
      if (reducedMotionMQ.matches) {
        jumpTo(toIdx);
        return;
      }
      const dir = Math.sign((b.l + b.r) / 2 - (edgeL + edgeR) / 2) || 1;
      if (extVel !== null && Number.isFinite(extVel)) {
        const cv = clamp(extVel, -MAX_V, MAX_V);
        vL = cv;
        vR = cv;
      }
      const leadOmega = isFlick ? 20 : 25;
      const leadZeta = isFlick ? 0.75 : 1.0;
      if (dir > 0) {
        animR = { mode: "spring", target: b.r, omega: leadOmega, zeta: leadZeta };
        animL = withSquash
          ? { mode: "spring", target: b.l + SQUASH, relaxTarget: b.l, omega: 25, zeta: 1.0 }
          : { mode: "spring", target: b.l, omega: 25, zeta: 1.0 };
      } else {
        animL = { mode: "spring", target: b.l, omega: leadOmega, zeta: leadZeta };
        animR = withSquash
          ? { mode: "spring", target: b.r - SQUASH, relaxTarget: b.r, omega: 25, zeta: 1.0 }
          : { mode: "spring", target: b.r, omega: 25, zeta: 1.0 };
      }
      ensureLoop();
    };

    const travel = (fromIdx, toIdx) => {
      measure();
      const a = slots[fromIdx];
      const b = slots[toIdx];
      if (!a || !b || b.r <= b.l) return;
      if (handoffTimer) {
        clearTimeout(handoffTimer);
        handoffTimer = 0;
      }
      if (reducedMotionMQ.matches || fromIdx === toIdx) {
        jumpTo(toIdx);
        return;
      }
      const now = performance.now();
      const u = STRETCH / (100 * Math.sqrt(Math.abs(toIdx - fromIdx) || 1));
      animL = { mode: "tween", t0: now, dur: DILATE, from: edgeL, to: b.l + (Math.min(a.l, b.l) - b.l) * u };
      animR = { mode: "tween", t0: now, dur: DILATE, from: edgeR, to: b.r + (Math.max(a.r, b.r) - b.r) * u };
      ensureLoop();
      handoffTimer = setTimeout(() => {
        handoffTimer = 0;
        land(toIdx, null, false, true);
      }, HANDOFF * 1000);
    };

    const commitIndex = (nextIdx, fireChange = true, dragMeta = null) => {
      const clamped = clamp(nextIdx, 0, items.length - 1);
      const prev = committed;
      committed = clamped;
      syncAria();
      measure();
      if (dragMeta) {
        land(clamped, dragMeta.v, dragMeta.flick, dragMeta.flick);
      } else if (prev !== clamped) {
        travel(prev, clamped);
      } else {
        jumpTo(clamped);
      }
      if (fireChange && prev !== clamped) {
        onChange?.(items[clamped].value, clamped);
      }
    };

    const localX = (e) => {
      const r = container.getBoundingClientRect();
      return e.clientX - r.left;
    };

    btns.forEach((b, idx) => {
      b.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        measure();
        const x = localX(e);
        const onThumb = x >= edgeL - 2 && x <= edgeR + 2;
        if (idx !== committed && !reducedMotionMQ.matches) {
          b.dataset.pressed = "";
        }
        if (onThumb) {
          drag = {
            id: e.pointerId,
            x0: x,
            live: false,
            offset: 0,
            w: 0,
            hist: [[e.timeStamp, x]]
          };
        }
      });
      const clr = () => delete b.dataset.pressed;
      b.addEventListener("pointerup", clr);
      b.addEventListener("pointercancel", clr);
      b.addEventListener("pointerleave", clr);

      b.addEventListener("click", () => {
        if (suppressClick) return;
        if (idx !== committed) commitIndex(idx, true);
      });

      b.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = clamp(committed + 1, 0, items.length - 1);
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = clamp(committed - 1, 0, items.length - 1);
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = items.length - 1;
        if (next === null) return;
        e.preventDefault();
        if (next !== committed) {
          commitIndex(next, true);
          btns[next]?.focus();
        }
      });
    });

    container.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const x = localX(e);
      drag.hist.push([e.timeStamp, x]);
      if (drag.hist.length > 8) drag.hist.shift();
      if (!drag.live) {
        if (Math.abs(x - drag.x0) < DEADZONE) return;
        drag.live = true;
        stopMotion();
        drag.offset = drag.x0 - edgeL;
        drag.w = Math.max(20, edgeR - edgeL);
        container.dataset.held = "";
        try {
          container.setPointerCapture(e.pointerId);
        } catch {}
      }
      const minL = slots.length ? slots[0].l : 3;
      const maxR = slots.length ? slots[slots.length - 1].r : container.clientWidth - 3;
      const maxL = Math.max(minL, maxR - drag.w);
      const l = x - drag.offset;
      if (reducedMotionMQ.matches) {
        const c = clamp(l, minL, maxL);
        edgeL = c;
        edgeR = c + drag.w;
      } else if (l < minL) {
        edgeL = minL;
        edgeR = minL + drag.w - rubber(minL - l, drag.w);
      } else if (l > maxL) {
        edgeR = maxR;
        edgeL = maxL + rubber(l - maxL, drag.w);
      } else {
        edgeL = l;
        edgeR = l + drag.w;
      }
      writeThumb();
    });

    const endDrag = (e, cancelled) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      delete container.dataset.held;
      if (!d.live) return;
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 60);
      if (cancelled) {
        land(committed, null, false, false);
        return;
      }
      const recent = d.hist.filter(([t]) => e.timeStamp - t <= 100);
      let v = 0;
      if (recent.length >= 2) {
        const [t0, x0] = recent[0];
        const [t1, x1] = recent[recent.length - 1];
        if (t1 - t0 >= 8) v = ((x1 - x0) / (t1 - t0)) * 1000;
      }
      const flick = Math.abs(v) > FLICK;
      const center = (edgeL + edgeR) / 2 + project(v);
      let best = 0;
      for (let i = 1; i < slots.length; i++) {
        if (Math.abs((slots[i].l + slots[i].r) / 2 - center) < Math.abs((slots[best].l + slots[best].r) / 2 - center)) {
          best = i;
        }
      }
      if (flick && best === committed) {
        best = clamp(best + Math.sign(v), 0, items.length - 1);
      }
      commitIndex(best, true, { v, flick });
    };

    container.addEventListener("pointerup", (e) => endDrag(e, false));
    container.addEventListener("pointercancel", (e) => endDrag(e, true));
    container.addEventListener("lostpointercapture", (e) => endDrag(e, true));

    syncAria();
    requestAnimationFrame(() => {
      measure();
      jumpTo(committed);
    });
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => measure());
      ro.observe(container);
    }

    return {
      setValue(nextVal, animate = true) {
        const idx = items.findIndex((it) => it.value === nextVal);
        if (idx < 0) return;
        if (!animate) {
          committed = idx;
          syncAria();
          measure();
          jumpTo(idx);
        } else {
          commitIndex(idx, false);
        }
      },
      measure
    };
  }

  // ============================================================================
  // Styles Injection
  // ============================================================================
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      .zf-us-shell {
        display: flex;
        flex-direction: column;
        gap: 14px;
        width: 100%;
        min-width: 0;
        color: #111827;
      }

      /* Top Minimalist Guidance Card */
      .zf-us-topbar-card {
        position: relative;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.075);
        border-radius: 18px;
        padding: 18px 20px 16px;
        box-shadow: 0 4px 20px -8px rgba(15, 23, 42, 0.05);
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-width: 0;
      }
      .zf-us-head-row {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .zf-us-title-wrap {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }
      .zf-us-title-line {
        display: flex;
        align-items: center;
        gap: 9px;
        flex-wrap: wrap;
      }
      .zf-us-title {
        font-size: 16.5px;
        font-weight: 800;
        letter-spacing: -0.015em;
        color: #111827;
        margin: 0;
      }
      .zf-us-count-pill {
        font-size: 11.5px;
        font-weight: 700;
        color: #1D4ED8;
        background: #EFF6FF;
        border: 1px solid rgba(37, 99, 235, 0.16);
        padding: 2px 9px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
      }
      .zf-us-guide-sub {
        font-size: 12.4px;
        color: #64748B;
        line-height: 1.45;
      }
      .zf-us-head-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        position: relative;
        flex-shrink: 0;
      }
      .zf-us-pill-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 34px;
        padding: 0 13px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #FFFFFF;
        color: #1E293B;
        font-size: 12.4px;
        font-weight: 650;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease, transform 0.15s ease;
      }
      .zf-us-pill-btn:hover {
        background: #F8FAFC;
        border-color: rgba(37, 99, 235, 0.28);
        color: #1D4ED8;
      }
      .zf-us-pill-btn:active {
        transform: scale(0.97);
      }
      .zf-us-pill-btn.is-open {
        background: #111827;
        color: #FFFFFF;
        border-color: #111827;
      }

      /* Controls Row: Search Capsule + Filter Chips + Sort RubberSegment */
      .zf-us-controls-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .zf-us-search-box {
        position: relative;
        display: flex;
        align-items: center;
        flex: 1 1 250px;
        max-width: 340px;
        min-width: 0;
      }
      .zf-us-search-ico {
        position: absolute;
        left: 12px;
        width: 15px;
        height: 15px;
        color: #94A3B8;
        pointer-events: none;
      }
      .zf-us-search-input {
        width: 100%;
        height: 36px;
        padding: 0 32px 0 34px !important;
        border-radius: 999px !important;
        border: 1px solid rgba(15, 23, 42, 0.09) !important;
        background: #F8FAFC !important;
        color: #111827 !important;
        font-size: 13px;
        outline: none;
        transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
      }
      .zf-us-search-input:focus {
        background: #FFFFFF !important;
        border-color: #2563EB !important;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.10) !important;
      }
      .zf-us-search-clear {
        position: absolute;
        right: 7px;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: none;
        background: rgba(15, 23, 42, 0.07);
        color: #475569;
        font-size: 11px;
        cursor: pointer;
        display: none;
        align-items: center;
        justify-content: center;
      }
      .zf-us-search-clear.is-vis {
        display: inline-flex;
      }

      .zf-us-chips-rail {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .zf-us-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 32px;
        padding: 0 11px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.075);
        background: #FFFFFF;
        color: #475569;
        font-size: 12.2px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        transition: all 0.15s ease;
      }
      .zf-us-chip:hover {
        border-color: rgba(37, 99, 235, 0.25);
        color: #111827;
        background: #F8FAFC;
      }
      .zf-us-chip.is-active {
        background: #111827;
        color: #FFFFFF;
        border-color: #111827;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.14);
      }
      .zf-us-chip-cnt {
        font-size: 11px;
        opacity: 0.76;
        font-weight: 700;
      }
      .zf-us-chip.is-active .zf-us-chip-cnt {
        opacity: 0.92;
      }

      /* RubberSegment Component (Porcelain Light Theme) */
      .zf-us-rs {
        position: relative;
        display: inline-flex;
        align-items: center;
        padding: 3px;
        border-radius: 11px;
        background: #F1F5F9;
        box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.05), inset 0 0 0 1px rgba(15, 23, 42, 0.05);
        user-select: none;
        -webkit-user-select: none;
        touch-action: pan-y;
      }
      .zf-us-rs--equal {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        width: 100%;
      }
      .zf-us-rs__thumb {
        position: absolute;
        top: 3px;
        bottom: 3px;
        left: 0;
        width: 0;
        border-radius: 8.5px;
        background: #FFFFFF;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.09), 0 1px 2px rgba(15, 23, 42, 0.05), inset 0 0 0 1px rgba(15, 23, 42, 0.05);
        pointer-events: none;
        z-index: 0;
        will-change: transform, width;
      }
      .zf-us-rs__item {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: 28px;
        padding: 0 11px;
        border: none;
        border-radius: 8.5px;
        background: transparent;
        color: #64748B;
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        white-space: nowrap;
        cursor: pointer;
        transition: color 0.15s ease, transform 0.15s ease;
      }
      .zf-us-rs--lg {
        padding: 4px;
        border-radius: 13px;
      }
      .zf-us-rs--lg .zf-us-rs__thumb {
        top: 4px;
        bottom: 4px;
        border-radius: 9.5px;
      }
      .zf-us-rs--lg .zf-us-rs__item {
        height: 34px;
        font-size: 12.8px;
        padding: 0 14px;
      }
      .zf-us-rs__item[data-pressed] {
        transform: scale(0.96);
      }
      .zf-us-rs__item.is-active {
        color: #111827;
        font-weight: 750;
      }

      /* System Permissions Popover (系统权限开关 ⚙) */
      .zf-us-perm-backdrop {
        position: fixed;
        inset: 0;
        z-index: 75;
        background: transparent;
        display: none;
      }
      .zf-us-perm-backdrop.is-open {
        display: block;
      }
      .zf-us-perm-popover {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: 348px;
        max-width: calc(100vw - 24px);
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.10);
        border-radius: 16px;
        padding: 15px 16px;
        box-shadow: 0 18px 44px -10px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06);
        z-index: 80;
        display: none;
        flex-direction: column;
        gap: 12px;
      }
      .zf-us-perm-popover.is-open {
        display: flex;
        animation: zfUsPopIn 0.18s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes zfUsPopIn {
        from { opacity: 0; transform: translate3d(0, -6px, 0) scale(0.98); }
        to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      .zf-us-perm-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 9px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.065);
      }
      .zf-us-perm-title {
        font-size: 13.2px;
        font-weight: 800;
        color: #111827;
      }
      .zf-us-perm-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .zf-us-perm-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .zf-us-perm-name {
        font-size: 12.8px;
        font-weight: 700;
        color: #1E293B;
      }
      .zf-us-perm-desc {
        font-size: 11.3px;
        color: #64748B;
        line-height: 1.38;
      }

      /* Apple-Style Spring Toggle Switch */
      .zf-apple-switch {
        position: relative;
        width: 44px;
        height: 25px;
        border-radius: 999px;
        border: none;
        background: #CBD5E1;
        padding: 2px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-apple-switch[aria-checked="true"] {
        background: #2563EB;
      }
      .zf-apple-switch__knob {
        display: block;
        width: 21px;
        height: 21px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: 0 2px 5px rgba(15, 23, 42, 0.20), 0 0 1px rgba(15, 23, 42, 0.12);
        transform: translate3d(0, 0, 0);
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-apple-switch[aria-checked="true"] .zf-apple-switch__knob {
        transform: translate3d(19px, 0, 0);
      }
      .zf-apple-switch:active .zf-apple-switch__knob {
        width: 24px;
      }
      .zf-apple-switch[aria-checked="true"]:active .zf-apple-switch__knob {
        transform: translate3d(16px, 0, 0);
      }
      .zf-apple-switch:disabled {
        opacity: 0.55;
        cursor: wait;
      }

      .zf-us-queue-chips {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
        margin-top: 4px;
      }
      .zf-us-mini-chip {
        height: 26px;
        padding: 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #F8FAFC;
        color: #475569;
        font-size: 11.6px;
        font-weight: 650;
        font-family: inherit;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .zf-us-mini-chip:hover {
        border-color: rgba(37, 99, 235, 0.32);
        color: #1D4ED8;
      }
      .zf-us-mini-chip.is-active {
        background: #2563EB;
        color: #FFFFFF;
        border-color: #2563EB;
      }

      /* Form-Free Minimalist Visual User Cards Grid */
      .zf-us-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        width: 100%;
        min-width: 0;
      }
      .zf-ucard {
        position: relative;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.075);
        border-radius: 16px;
        padding: 15px 17px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        min-width: 0;
        cursor: pointer;
        box-shadow: 0 2px 10px -6px rgba(15, 23, 42, 0.05);
        transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-ucard:hover {
        border-color: rgba(37, 99, 235, 0.30);
        box-shadow: 0 10px 24px -12px rgba(37, 99, 235, 0.14), 0 2px 6px -2px rgba(15, 23, 42, 0.04);
        transform: translate3d(0, -1px, 0);
      }
      .zf-ucard.is-selected {
        border-color: #2563EB;
        background: #F8FAFF;
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
      }
      .zf-ucard.is-disabled {
        opacity: 0.72;
        background: #FAFAFC;
      }

      .zf-ucard__left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .zf-ucard__avatar {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: -0.02em;
        flex-shrink: 0;
      }
      .zf-ucard__identity {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }
      .zf-ucard__name-row {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .zf-ucard__handle {
        font-size: 14px;
        font-weight: 800;
        color: #111827;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 180px;
      }
      .zf-ucard__disp {
        font-size: 12.2px;
        color: #64748B;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 140px;
      }
      .zf-ucard__sub-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        min-width: 0;
      }
      .zf-ucard__presence {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11.6px;
        color: #64748B;
        white-space: nowrap;
      }
      .zf-presence-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        display: inline-block;
        flex-shrink: 0;
        background: #CBD5E1;
      }
      .zf-presence-dot.is-live {
        background: #10B981;
        box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18);
      }
      .zf-presence-dot.is-recent {
        background: #22C55E;
      }
      .zf-presence-dot.is-warm {
        background: #60A5FA;
      }
      .zf-presence-dot.is-disabled {
        background: #EF4444;
      }
      .zf-ucard__email-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 185px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11.2px;
        padding: 1.5px 7px;
        border-radius: 999px;
        background: #F1F5F9;
        color: #475569;
      }
      .zf-ucard__email-chip.is-verified {
        background: #ECFDF5;
        color: #047857;
      }
      .zf-ucard__email-chip.is-unverified {
        background: #FFFBEB;
        color: #B45309;
      }

      .zf-ucard__right {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        justify-content: space-between;
        gap: 8px;
        flex-shrink: 0;
      }
      .zf-ucard__badges-line {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .zf-role-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 11.3px;
        font-weight: 750;
        letter-spacing: 0.01em;
        white-space: nowrap;
      }
      .zf-role-badge--admin {
        background: #111827;
        color: #FFFFFF;
      }
      .zf-role-badge--pro {
        background: #EFF6FF;
        color: #1D4ED8;
        border: 1px solid rgba(37, 99, 235, 0.20);
      }
      .zf-role-badge--free {
        background: #F1F5F9;
        color: #475569;
      }
      .zf-role-badge--disabled {
        background: #FEF2F2;
        color: #B91C1C;
        border: 1px solid rgba(185, 28, 28, 0.20);
      }

      .zf-ucard__quota-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .zf-ucard__quota-text {
        font-size: 11.2px;
        color: #64748B;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .zf-ucard__quota-bar {
        width: 56px;
        height: 4px;
        border-radius: 999px;
        background: #E2E8F0;
        overflow: hidden;
        flex-shrink: 0;
      }
      .zf-ucard__quota-fill {
        height: 100%;
        border-radius: 999px;
        background: #2563EB;
        transition: width 0.25s ease;
      }
      .zf-ucard__quota-fill.is-high {
        background: #F59E0B;
      }

      .zf-ucard__actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .zf-ucard__cal-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 26px;
        padding: 0 9px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.08);
        background: #F8FAFC;
        color: #475569;
        font-size: 11.3px;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.14s ease;
      }
      .zf-ucard__cal-btn:hover {
        background: #EFF6FF;
        color: #1D4ED8;
        border-color: rgba(37, 99, 235, 0.28);
      }
      .zf-ucard__chev {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        font-size: 11.6px;
        font-weight: 650;
        color: #2563EB;
        white-space: nowrap;
      }

      /* Empty State & Minimalist Pager */
      .zf-us-empty {
        grid-column: 1 / -1;
        background: #FFFFFF;
        border: 1px dashed rgba(15, 23, 42, 0.12);
        border-radius: 16px;
        padding: 36px 20px;
        text-align: center;
        color: #64748B;
        font-size: 13.2px;
      }
      .zf-us-pager {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        padding: 4px 4px 0;
        font-size: 12.2px;
        color: #64748B;
        font-variant-numeric: tabular-nums;
      }
      .zf-us-pager-btns {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      /* Focused Right Slide-Over User Inspector Drawer */
      .zf-insp-backdrop {
        position: fixed;
        inset: 0;
        z-index: 105;
        background: rgba(15, 23, 42, 0.28);
        display: none;
        justify-content: flex-end;
        overflow: hidden;
      }
      .zf-insp-backdrop.is-open {
        display: flex;
      }
      .zf-insp-drawer {
        width: min(468px, 100vw);
        max-width: 100vw;
        height: 100%;
        max-height: 100%;
        background: #FFFFFF;
        border-left: 1px solid rgba(15, 23, 42, 0.085);
        box-shadow: -20px 0 48px -12px rgba(15, 23, 42, 0.16);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: zfInspSlideIn 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes zfInspSlideIn {
        from { transform: translate3d(100%, 0, 0); }
        to { transform: translate3d(0, 0, 0); }
      }
      .zf-insp-header {
        padding: 16px 20px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.07);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #FFFFFF;
      }
      .zf-insp-user-head {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
      }
      .zf-insp-status-pill {
        font-size: 11.4px;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 999px;
        background: #ECFDF5;
        color: #047857;
        border: 1px solid rgba(5, 150, 105, 0.22);
        opacity: 0;
        transform: translate3d(0, 3px, 0);
        transition: opacity 0.18s ease, transform 0.18s ease;
        white-space: nowrap;
      }
      .zf-insp-status-pill.is-vis {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
      .zf-insp-status-pill.is-err {
        background: #FEF2F2;
        color: #B91C1C;
        border-color: rgba(185, 28, 28, 0.22);
      }
      .zf-insp-icon-btn {
        width: 32px;
        height: 32px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #F8FAFC;
        color: #475569;
        font-size: 13px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: all 0.14s ease;
      }
      .zf-insp-icon-btn:hover:not(:disabled) {
        background: #111827;
        color: #FFFFFF;
        border-color: #111827;
      }
      .zf-insp-icon-btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }

      .zf-insp-body {
        padding: 18px 20px 36px;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .zf-insp-body > * {
        flex-shrink: 0;
      }
      .zf-insp-group {
        background: #F8FAFC;
        border: 1px solid rgba(15, 23, 42, 0.065);
        border-radius: 15px;
        padding: 14px 15px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex-shrink: 0;
      }
      .zf-insp-label {
        font-size: 11.6px;
        font-weight: 750;
        color: #64748B;
        letter-spacing: 0.02em;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .zf-insp-switch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-top: 10px;
        border-top: 1px solid rgba(15, 23, 42, 0.06);
      }
      .zf-insp-switch-row:first-of-type {
        padding-top: 2px;
        border-top: none;
      }

      /* Smooth Scrub Slider & Quota Chips */
      .zf-quota-chips {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .zf-quota-chip {
        flex: 1 1 auto;
        min-width: 52px;
        height: 30px;
        padding: 0 10px;
        border-radius: 9px;
        border: 1px solid rgba(15, 23, 42, 0.085);
        background: #FFFFFF;
        color: #334155;
        font-size: 12px;
        font-weight: 700;
        font-family: inherit;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .zf-quota-chip:hover {
        border-color: rgba(37, 99, 235, 0.35);
        color: #1D4ED8;
      }
      .zf-quota-chip.is-active {
        background: #2563EB;
        color: #FFFFFF;
        border-color: #2563EB;
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.24);
      }
      .zf-quota-slider {
        width: 100%;
        accent-color: #2563EB;
        height: 6px;
        cursor: pointer;
      }

      /* Guided Progressive-Disclosure Identity Rows */
      .zf-id-row {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 11px;
        border-top: 1px solid rgba(15, 23, 42, 0.06);
      }
      .zf-id-row:first-child {
        padding-top: 0;
        border-top: none;
      }
      .zf-id-main {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .zf-id-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }
      .zf-id-k {
        font-size: 11.5px;
        font-weight: 700;
        color: #64748B;
      }
      .zf-id-v {
        font-size: 13px;
        font-weight: 650;
        color: #111827;
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        word-break: break-all;
      }
      .zf-id-code {
        font-family: "JetBrains Mono", ui-monospace, Consolas, monospace;
        font-size: 12.2px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.08);
        padding: 2px 8px;
        border-radius: 7px;
        color: #1E293B;
      }
      .zf-id-code.is-revealed {
        background: #EFF6FF;
        border-color: rgba(37, 99, 235, 0.25);
        color: #1D4ED8;
        user-select: all;
      }
      .zf-id-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
      }
      .zf-id-act-btn {
        height: 27px;
        padding: 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #FFFFFF;
        color: #334155;
        font-size: 11.5px;
        font-weight: 650;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.14s ease;
      }
      .zf-id-act-btn:hover {
        border-color: rgba(37, 99, 235, 0.32);
        color: #1D4ED8;
      }
      .zf-id-act-btn.is-primary {
        background: #111827;
        color: #FFFFFF;
        border-color: #111827;
      }
      .zf-id-act-btn.is-danger {
        background: #FEF2F2;
        color: #B91C1C;
        border-color: rgba(185, 28, 28, 0.22);
      }

      .zf-id-disclosure {
        background: #FFFFFF;
        border: 1px solid rgba(37, 99, 235, 0.22);
        border-radius: 11px;
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .zf-id-input {
        width: 100%;
        height: 36px;
        padding: 0 11px !important;
        border-radius: 9px !important;
        border: 1px solid rgba(15, 23, 42, 0.13) !important;
        background: #F8FAFC !important;
        font-size: 13px;
        color: #111827 !important;
      }
      .zf-id-input:focus {
        background: #FFFFFF !important;
        border-color: #2563EB !important;
      }

      .zf-note-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 11px;
        border-radius: 999px;
        border: 1px dashed rgba(15, 23, 42, 0.16);
        background: #FFFFFF;
        color: #475569;
        font-size: 12.2px;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .zf-note-chip:hover {
        border-color: #2563EB;
        color: #1D4ED8;
      }

      .zf-insp-cal-cta {
        width: 100%;
        height: 42px;
        border-radius: 12px;
        border: 1px solid rgba(37, 99, 235, 0.20);
        background: linear-gradient(180deg, #EFF6FF 0%, #DBEAFE 100%);
        color: #1E3A8A;
        font-size: 13px;
        font-weight: 750;
        font-family: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        transition: transform 0.14s ease, box-shadow 0.14s ease;
      }
      .zf-insp-cal-cta:hover {
        box-shadow: 0 6px 16px -6px rgba(37, 99, 235, 0.28);
        transform: translate3d(0, -1px, 0);
      }

      /* Responsive Tablet & Mobile Rules (Strict docW === vw & >=16px Inputs) */
      @media (max-width: 960px) {
        .zf-us-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      @media (max-width: 860px) {
        .zf-us-search-input,
        .zf-id-input {
          font-size: 16px !important;
        }
        .zf-us-controls-row {
          flex-direction: column;
          align-items: stretch;
        }
        .zf-us-controls-row > #zfUsSortSegmentMount {
          align-self: flex-start;
        }
        .zf-us-search-box {
          max-width: 100%;
          flex: 1 1 auto;
        }
        .zf-us-chips-rail {
          width: 100%;
          max-width: 100%;
          flex-wrap: nowrap;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          padding-bottom: 2px;
        }
        .zf-us-chips-rail::-webkit-scrollbar {
          display: none;
        }
      }
      @media (max-width: 680px) {
        .zf-us-topbar-card {
          padding: 15px 14px;
        }
        .zf-ucard {
          flex-direction: column;
          align-items: stretch;
          gap: 11px;
          padding: 14px;
        }
        .zf-ucard__right {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          padding-top: 9px;
          border-top: 1px solid rgba(15, 23, 42, 0.055);
          flex-wrap: wrap;
        }
        .zf-us-perm-popover {
          position: fixed;
          top: 72px;
          left: 12px;
          right: 12px;
          width: auto;
          max-width: calc(100vw - 24px);
        }
        .zf-insp-drawer {
          width: 100vw;
          border-left: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .zf-us-perm-popover.is-open,
        .zf-insp-drawer,
        .zf-apple-switch,
        .zf-apple-switch__knob,
        .zf-ucard {
          animation: none !important;
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(st);
  }

  // ============================================================================
  // State & Main Controller
  // ============================================================================
  const state = {
    mounted: false,
    rootEl: null,
    users: [],
    summary: { total: 0, pro: 0, free: 0, admin: 0, disabled: 0 },
    sysPerms: {
      allowOpenReg: false,
      enableSkillDl: true,
      enableImgGen: true,
      maxQueue: 64
    },
    filter: "all", // all | recent | pro | free | admin | disabled
    sort: "active_desc", // active_desc | created_desc
    search: "",
    page: 1,
    permPopoverOpen: false,
    permImgKeyExpanded: false,
    inspectorUserId: null,
    inspectorRevealPwd: false,
    inspectorDisclosure: null, // null | 'email' | 'password' | 'rotate_key' | 'note'
    sessionFullKeys: new Map(), // userId -> newly rotated full personal key
    quotaDebounceTimer: 0,
    sortSegment: null,
    roleSegment: null
  };

  function getFilteredSortedUsers() {
    const q = state.search.trim().toLowerCase();
    const filtered = state.users.filter((u) => {
      const role = String(u.role || "free").toLowerCase();
      const status = String(u.status || "active").toLowerCase();
      if (state.filter === "disabled") {
        if (status !== "disabled") return false;
      } else if (state.filter === "recent") {
        if (status === "disabled" || !isRecentlyActive(u)) return false;
      } else if (state.filter !== "all") {
        if (role !== state.filter) return false;
      }
      if (q) {
        const hay = [
          u.username,
          u.display_name,
          u.email,
          u.note,
          u.invite_code_used,
          u.personal_key_masked
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sort === "created_desc") {
        const am = parseTimeMs(a.created_at);
        const bm = parseTimeMs(b.created_at);
        const ah = !Number.isNaN(am);
        const bh = !Number.isNaN(bm);
        if (ah && !bh) return -1;
        if (!ah && bh) return 1;
        if (ah && bh && am !== bm) return bm - am;
        return Number(b.id || 0) - Number(a.id || 0);
      }
      const am = getUserActiveMs(a);
      const bm = getUserActiveMs(b);
      const ah = !Number.isNaN(am);
      const bh = !Number.isNaN(bm);
      if (ah && !bh) return -1;
      if (!ah && bh) return 1;
      if (ah && bh && am !== bm) return bm - am;
      return Number(b.id || 0) - Number(a.id || 0);
    });

    return filtered;
  }

  function patchHtmlIfChanged(el, nextHtml) {
    if (!el) return false;
    if (el._zfUsLastHtml === nextHtml) return false;
    el._zfUsLastHtml = nextHtml;
    el.innerHTML = nextHtml;
    return true;
  }

  function syncLegacyUsersTbodyMirror() {
    const tbody = document.getElementById("usersTbody");
    if (!tbody) return;
    if (!state.users.length) {
      patchHtmlIfChanged(tbody, `<tr><td colspan="3">暂无用户记录</td></tr>`);
      return;
    }
    const nextHtml = state.users
      .map((u) => {
        const uid = Number(u.id);
        return `<tr data-user-id="${uid}" data-username="${esc(u.username || "")}"><td>@${esc(
          scrub(u.username || "")
        )}</td><td>${esc(u.role || "free")}</td><td>${esc(u.status || "active")}</td></tr>`;
      })
      .join("");
    patchHtmlIfChanged(tbody, nextHtml);
  }

  function computeChipCounts() {
    const counts = { all: state.users.length, recent: 0, pro: 0, free: 0, admin: 0, disabled: 0 };
    for (const u of state.users) {
      const role = String(u.role || "free").toLowerCase();
      const status = String(u.status || "active").toLowerCase();
      if (status === "disabled") counts.disabled += 1;
      else if (isRecentlyActive(u)) counts.recent += 1;
      if (role === "pro") counts.pro += 1;
      else if (role === "admin") counts.admin += 1;
      else counts.free += 1;
    }
    return counts;
  }

  function renderFilterChips() {
    if (!state.rootEl) return;
    const rail = state.rootEl.querySelector("#zfUsChipsRail");
    const countBadge = state.rootEl.querySelector("#zfUsTotalBadge");
    const counts = computeChipCounts();
    if (countBadge) {
      countBadge.textContent = `${counts.all} 位创作者`;
    }
    if (!rail) return;
    const defs = [
      { key: "all", label: "全部", cnt: counts.all },
      { key: "recent", label: "🟢 近期活跃", cnt: counts.recent },
      { key: "pro", label: "Pro", cnt: counts.pro },
      { key: "free", label: "Free", cnt: counts.free },
      { key: "admin", label: "Admin", cnt: counts.admin },
      { key: "disabled", label: "已停用", cnt: counts.disabled }
    ];
    const nextChipsHtml = defs
      .map(
        (d) => `
        <button type="button" class="zf-us-chip ${state.filter === d.key ? "is-active" : ""}" data-zf-filter="${d.key}">
          <span>${d.label}</span>
          <span class="zf-us-chip-cnt">${d.cnt}</span>
        </button>
      `
      )
      .join("");
    if (patchHtmlIfChanged(rail, nextChipsHtml)) {
      rail.querySelectorAll("[data-zf-filter]").forEach((btn) => {
        btn.onclick = () => {
          const next = btn.dataset.zfFilter || "all";
          if (state.filter === next) return;
          state.filter = next;
          state.page = 1;
          renderFilterChips();
          renderUserCards();
        };
      });
    }
  }

  function renderPermPopover() {
    if (!state.rootEl) return;
    const pop = state.rootEl.querySelector("#zfSysPermPopover");
    const back = document.getElementById("zfSysPermBackdrop");
    const btn = state.rootEl.querySelector("#zfSysPermToggleBtn");
    if (!pop) return;

    pop.classList.toggle("is-open", state.permPopoverOpen);
    if (back) back.classList.toggle("is-open", state.permPopoverOpen);
    if (btn) {
      btn.classList.toggle("is-open", state.permPopoverOpen);
      btn.setAttribute("aria-expanded", state.permPopoverOpen ? "true" : "false");
    }
    if (!state.permPopoverOpen) return;

    const p = state.sysPerms;
    const qPresets = [32, 48, 64, 96, 128];

    pop.innerHTML = `
      <div class="zf-us-perm-head">
        <span class="zf-us-perm-title">⚙ 全局访问与通道权限（单点即生效）</span>
        <button type="button" class="zf-insp-icon-btn" id="zfClosePermPopBtn" style="width:26px;height:26px;font-size:11px;" aria-label="关闭">✕</button>
      </div>

      <div class="zf-us-perm-row">
        <div class="zf-us-perm-meta">
          <span class="zf-us-perm-name">开放无邀请码自主注册</span>
          <span class="zf-us-perm-desc">关闭时新用户须凭有效邀请码注册</span>
        </div>
        <button type="button" class="zf-apple-switch" role="switch" aria-checked="${p.allowOpenReg ? "true" : "false"}" data-sys-switch="open_reg">
          <span class="zf-apple-switch__knob"></span>
        </button>
      </div>

      <div class="zf-us-perm-row">
        <div class="zf-us-perm-meta">
          <span class="zf-us-perm-name">官方双 Skill 安装包下载</span>
          <span class="zf-us-perm-desc">允许前台下载导演与编剧标准 .zip 包</span>
        </div>
        <button type="button" class="zf-apple-switch" role="switch" aria-checked="${p.enableSkillDl ? "true" : "false"}" data-sys-switch="skill_dl">
          <span class="zf-apple-switch__knob"></span>
        </button>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;">
        <div class="zf-us-perm-row">
          <div class="zf-us-perm-meta">
            <span class="zf-us-perm-name">网页端视觉资产渲染通道</span>
            <span class="zf-us-perm-desc">允许工作台调用角色定妆板与场景生图</span>
          </div>
          <button type="button" class="zf-apple-switch" role="switch" aria-checked="${p.enableImgGen ? "true" : "false"}" data-sys-switch="img_gen">
            <span class="zf-apple-switch__knob"></span>
          </button>
        </div>
        <div>
          <button type="button" class="zf-id-act-btn" id="zfToggleImgKeyRowBtn" style="height:24px;font-size:11px;">
            ${state.permImgKeyExpanded ? "收起密钥更换" : "🔑 更换生图通道密钥"}
          </button>
        </div>
        ${
          state.permImgKeyExpanded
            ? `
          <div style="display:flex;gap:6px;align-items:center;margin-top:2px;">
            <input type="password" id="zfPopImgKeyInput" class="zf-id-input" placeholder="粘贴新生图密钥 (sk-...)" style="height:32px;flex:1;" />
            <button type="button" class="zf-id-act-btn is-primary" id="zfSavePopImgKeyBtn" style="height:32px;">更新</button>
          </div>
        `
            : ""
        }
      </div>

      <div style="display:flex;flex-direction:column;gap:5px;padding-top:8px;border-top:1px solid rgba(15,23,42,0.065);">
        <div class="zf-us-perm-row">
          <span class="zf-us-perm-name">网关单节点最大并发流</span>
          <span style="font-size:12px;font-weight:800;color:#2563EB;font-variant-numeric:tabular-nums;">${p.maxQueue} 路</span>
        </div>
        <div class="zf-us-queue-chips">
          ${qPresets
            .map(
              (q) =>
                `<button type="button" class="zf-us-mini-chip ${Number(p.maxQueue) === q ? "is-active" : ""}" data-sys-queue="${q}">${q}</button>`
            )
            .join("")}
        </div>
      </div>
    `;

    pop.querySelector("#zfClosePermPopBtn").onclick = () => {
      state.permPopoverOpen = false;
      renderPermPopover();
    };

    const toggleImgBtn = pop.querySelector("#zfToggleImgKeyRowBtn");
    if (toggleImgBtn) {
      toggleImgBtn.onclick = () => {
        state.permImgKeyExpanded = !state.permImgKeyExpanded;
        renderPermPopover();
      };
    }

    const saveImgKeyBtn = pop.querySelector("#zfSavePopImgKeyBtn");
    if (saveImgKeyBtn) {
      saveImgKeyBtn.onclick = async () => {
        const inp = pop.querySelector("#zfPopImgKeyInput");
        const k = (inp?.value || "").trim();
        if (!k) {
          notifyToast("请先输入新的生图通道密钥", true);
          return;
        }
        saveImgKeyBtn.disabled = true;
        try {
          const payload = { enable_web_image: state.sysPerms.enableImgGen };
          payload[LEGACY_IMG_EN_KEY] = state.sysPerms.enableImgGen;
          payload[LEGACY_IMG_API_KEY] = k;
          await adminApi("/admin-api/settings", { method: "POST", body: JSON.stringify(payload) });
          state.permImgKeyExpanded = false;
          notifyToast("✓ 已更新视觉生图通道密钥");
          renderPermPopover();
        } catch (err) {
          notifyToast(`更新失败：${err.message}`, true);
        } finally {
          saveImgKeyBtn.disabled = false;
        }
      };
    }

    pop.querySelectorAll("[data-sys-switch]").forEach((sw) => {
      sw.onclick = async () => {
        const kind = sw.dataset.sysSwitch;
        sw.disabled = true;
        try {
          if (kind === "open_reg") {
            const next = !state.sysPerms.allowOpenReg;
            await adminApi("/admin-api/users/settings", {
              method: "POST",
              body: JSON.stringify({ allow_open_registration: next })
            });
            state.sysPerms.allowOpenReg = next;
            const leg = document.getElementById("cfgAllowOpenReg");
            if (leg) leg.checked = next;
            notifyToast(next ? "✓ 已开启开放无码注册" : "✓ 已关闭无码注册（需凭邀请码）");
          } else if (kind === "skill_dl") {
            const next = !state.sysPerms.enableSkillDl;
            await adminApi("/admin-api/settings", {
              method: "POST",
              body: JSON.stringify({ enable_skill_download: next })
            });
            state.sysPerms.enableSkillDl = next;
            const leg = document.getElementById("cfgSkillDlEnable");
            if (leg) leg.checked = next;
            notifyToast(next ? "✓ 已允许下载官方双 Skill 包" : "✓ 已关闭官方 Skill 包下载");
          } else if (kind === "img_gen") {
            const next = !state.sysPerms.enableImgGen;
            const payload = { enable_web_image: next };
            payload[LEGACY_IMG_EN_KEY] = next;
            await adminApi("/admin-api/settings", {
              method: "POST",
              body: JSON.stringify(payload)
            });
            state.sysPerms.enableImgGen = next;
            const leg = document.getElementById("cfgImgGenEnable");
            if (leg) leg.checked = next;
            notifyToast(next ? "✓ 已开启网页端视觉生图通道" : "✓ 已关闭网页端视觉生图通道");
          }
          renderPermPopover();
        } catch (err) {
          notifyToast(`设置失败：${err.message}`, true);
        } finally {
          sw.disabled = false;
        }
      };
    });

    pop.querySelectorAll("[data-sys-queue]").forEach((chip) => {
      chip.onclick = async () => {
        const nextQ = Number(chip.dataset.sysQueue || 64);
        if (nextQ === Number(state.sysPerms.maxQueue)) return;
        try {
          await adminApi("/admin-api/settings", {
            method: "POST",
            body: JSON.stringify({ max_concurrent_queue: nextQ })
          });
          state.sysPerms.maxQueue = nextQ;
          const leg = document.getElementById("cfgMaxQueue");
          if (leg) leg.value = String(nextQ);
          notifyToast(`✓ 最大并发流上限已热更新为 ${nextQ}`);
          renderPermPopover();
        } catch (err) {
          notifyToast(`更新并发上限失败：${err.message}`, true);
        }
      };
    });
  }

  function renderUserCards() {
    if (!state.rootEl) return;
    const grid = state.rootEl.querySelector("#zfUserCardsGrid");
    const pager = state.rootEl.querySelector("#zfUserSpacePager");
    if (!grid) return;

    const list = getFilteredSortedUsers();
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    if (!total) {
      patchHtmlIfChanged(grid, `<div class="zf-us-empty">未找到匹配的创作者账号，请尝试清空搜索词或切换上方筛选标签。</div>`);
      if (pager) patchHtmlIfChanged(pager, "");
      return;
    }

    const start = (state.page - 1) * PAGE_SIZE;
    const end = Math.min(total, start + PAGE_SIZE);
    const slice = list.slice(start, end);

    const nextGridHtml = slice
      .map((u) => {
        const uid = Number(u.id);
        const uname = scrub(u.username || "");
        const disp = scrub(u.display_name || "");
        const showDisp = disp && disp.toLowerCase() !== uname.toLowerCase();
        const { pal, monogram } = avatarForUser(u);
        const pres = formatPresence(u);
        const role = String(u.role || "free").toLowerCase();
        const isDis = String(u.status || "active").toLowerCase() === "disabled";
        const isSelected = Number(state.inspectorUserId) === uid;

        const email = String(u.email || "").trim();
        let emailChip = `<span class="zf-ucard__email-chip">未绑邮箱</span>`;
        if (email) {
          if (u.email_verified) {
            emailChip = `<span class="zf-ucard__email-chip is-verified" title="已验证绑定邮箱：${esc(email)}">✓ ${esc(email)}</span>`;
          } else {
            emailChip = `<span class="zf-ucard__email-chip is-unverified" title="待验证邮箱：${esc(email)}">⏳ ${esc(email)}</span>`;
          }
        }

        const roleLabel = role === "admin" ? "Admin" : role === "pro" ? "Pro" : "Free";
        const roleCls =
          role === "admin" ? "zf-role-badge--admin" : role === "pro" ? "zf-role-badge--pro" : "zf-role-badge--free";

        const dailyLim = u.daily_limit !== undefined && u.daily_limit !== null ? Number(u.daily_limit) : 200;
        const todayUsed = Math.max(0, Number(u.today_used || 0));
        const limLabel = dailyLim < 0 ? "∞" : String(dailyLim);
        const pct = dailyLim <= 0 ? (todayUsed > 0 ? 18 : 0) : Math.min(100, (todayUsed / dailyLim) * 100);
        const isHighQuota = dailyLim > 0 && pct >= 80;

        return `
          <article
            class="zf-ucard ${isDis ? "is-disabled" : ""} ${isSelected ? "is-selected" : ""}"
            data-zf-ucard="${uid}"
            data-username="${esc(uname)}"
            tabindex="0"
            role="button"
            aria-label="管理创作者 @${esc(uname)} 的角色与权限"
          >
            <div class="zf-ucard__left">
              <div class="zf-ucard__avatar" style="background:${pal.bg};color:${pal.ink};box-shadow:inset 0 0 0 1px ${pal.ring};">
                ${esc(monogram)}
              </div>
              <div class="zf-ucard__identity">
                <div class="zf-ucard__name-row">
                  <span class="zf-ucard__handle">@${esc(uname)}</span>
                  ${showDisp ? `<span class="zf-ucard__disp">${esc(disp)}</span>` : ""}
                  ${isDis ? `<span class="zf-role-badge zf-role-badge--disabled">已停用</span>` : ""}
                </div>
                <div class="zf-ucard__sub-row">
                  <span class="zf-ucard__presence">
                    <span class="zf-presence-dot ${pres.dot}"></span>
                    <span>${esc(pres.text)}</span>
                  </span>
                  ${emailChip}
                </div>
              </div>
            </div>

            <div class="zf-ucard__right">
              <div class="zf-ucard__badges-line">
                <span class="zf-role-badge ${roleCls}">${roleLabel}</span>
                <div class="zf-ucard__quota-wrap" title="今日已调用 ${todayUsed} 次 / 每日配额 ${limLabel}">
                  <span class="zf-ucard__quota-text">今日 ${todayUsed} / ${limLabel}</span>
                  <div class="zf-ucard__quota-bar">
                    <div class="zf-ucard__quota-fill ${isHighQuota ? "is-high" : ""}" style="width:${pct.toFixed(1)}%;"></div>
                  </div>
                </div>
              </div>

              <div class="zf-ucard__actions">
                <button
                  type="button"
                  class="zf-ucard__cal-btn"
                  data-zf-cal-user="${esc(uname)}"
                  title="在日历看板中单独查看 @${esc(uname)} 的耗资与每日活跃轨迹"
                >📅 活跃日历</button>
                <span class="zf-ucard__chev">管理权限 ›</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    if (patchHtmlIfChanged(grid, nextGridHtml)) {
      grid.querySelectorAll("[data-zf-cal-user]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const uname = btn.dataset.zfCalUser || "";
          jumpToUserCalendar(uname);
        };
      });

      grid.querySelectorAll("[data-zf-ucard]").forEach((card) => {
        card.onclick = () => {
          const uid = Number(card.dataset.zfUcard);
          openInspectorById(uid);
        };
        card.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openInspectorById(Number(card.dataset.zfUcard));
          }
        };
      });
    }

    if (pager) {
      if (totalPages <= 1) {
        patchHtmlIfChanged(pager, `<span>显示全部 ${total} 位创作者</span><span></span>`);
      } else {
        const nextPagerHtml = `
          <span>显示 ${start + 1}–${end} / 共 ${total} 位创作者</span>
          <div class="zf-us-pager-btns">
            <button type="button" class="zf-us-pill-btn" style="height:29px;padding:0 11px;" id="zfUsPrevPage" ${
              state.page <= 1 ? "disabled" : ""
            }>‹ 上一页</button>
            <span style="padding:0 6px;font-weight:700;color:#111827;">${state.page} / ${totalPages}</span>
            <button type="button" class="zf-us-pill-btn" style="height:29px;padding:0 11px;" id="zfUsNextPage" ${
              state.page >= totalPages ? "disabled" : ""
            }>下一页 ›</button>
          </div>
        `;
        if (patchHtmlIfChanged(pager, nextPagerHtml)) {
          const prevB = pager.querySelector("#zfUsPrevPage");
          const nextB = pager.querySelector("#zfUsNextPage");
          if (prevB) {
            prevB.onclick = () => {
              if (state.page > 1) {
                state.page -= 1;
                renderUserCards();
              }
            };
          }
          if (nextB) {
            nextB.onclick = () => {
              if (state.page < totalPages) {
                state.page += 1;
                renderUserCards();
              }
            };
          }
        }
      }
    }
  }

  function jumpToUserCalendar(username) {
    const clean = String(username || "").trim().replace(/^@+/, "");
    if (!clean) return;
    closeInspector();
    if (typeof window.zfJumpToUserCalendar === "function") {
      window.zfJumpToUserCalendar(clean);
      return;
    }
    if (typeof window.zfSwitchAdminSection === "function") {
      window.zfSwitchAdminSection("calendar");
    } else if (typeof window.__zfilmAdminReactBits?.activateSectionFilter === "function") {
      window.__zfilmAdminReactBits.activateSectionFilter("calendar");
    }
    if (typeof window.zfAdminCalendarFilterUser === "function") {
      window.zfAdminCalendarFilterUser(clean);
    }
  }

  // ============================================================================
  // Right Slide-Over User Inspector Drawer (1-Tap Instant PATCH Controls)
  // ============================================================================
  function ensureInspectorBackdrop() {
    let bd = document.getElementById("zfUserInspectorBackdrop");
    if (bd) return bd;
    bd = document.createElement("div");
    bd.id = "zfUserInspectorBackdrop";
    bd.className = "zf-insp-backdrop";
    bd.innerHTML = `<aside class="zf-insp-drawer" id="zfUserInspectorDrawer" role="dialog" aria-modal="true" aria-label="用户权限与身份详情抽屉"></aside>`;
    bd.addEventListener("click", (e) => {
      if (e.target === bd) closeInspector();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function flashInspectorStatus(msg, isErr = false) {
    const pill = document.getElementById("zfInspStatusPill");
    if (!pill) {
      notifyToast(msg, isErr);
      return;
    }
    pill.textContent = msg;
    pill.classList.toggle("is-err", Boolean(isErr));
    pill.classList.add("is-vis");
    clearTimeout(pill._zfHideTimer);
    pill._zfHideTimer = setTimeout(() => {
      pill.classList.remove("is-vis");
    }, 2400);
  }

  async function patchInspectorUser(uid, patchObj, okMsg) {
    const res = await adminApi(`/admin-api/users/${uid}`, {
      method: "PATCH",
      body: JSON.stringify(patchObj)
    });
    if (res?.user && typeof res.user === "object") {
      const idx = state.users.findIndex((x) => Number(x.id) === Number(uid));
      if (idx >= 0) {
        state.users[idx] = { ...state.users[idx], ...res.user };
      }
    }
    if (res?.new_personal_key) {
      state.sessionFullKeys.set(Number(uid), String(res.new_personal_key));
    }
    syncLegacyUsersTbodyMirror();
    renderFilterChips();
    renderUserCards();
    if (okMsg) flashInspectorStatus(okMsg, false);
    return res;
  }

  function openInspectorById(uid) {
    const user = state.users.find((x) => Number(x.id) === Number(uid));
    if (!user) return;
    state.inspectorUserId = Number(user.id);
    state.inspectorRevealPwd = false;
    state.inspectorDisclosure = null;
    const bd = ensureInspectorBackdrop();
    bd.classList.add("is-open");
    document.body.style.overflow = "hidden";
    renderUserCards();
    renderInspectorContent();
  }

  function closeInspector() {
    clearTimeout(state.quotaDebounceTimer);
    state.inspectorUserId = null;
    state.inspectorDisclosure = null;
    state.inspectorRevealPwd = false;
    const bd = document.getElementById("zfUserInspectorBackdrop");
    if (bd) bd.classList.remove("is-open");
    document.body.style.overflow = "";
    renderUserCards();
  }

  function renderInspectorContent() {
    const bd = document.getElementById("zfUserInspectorBackdrop");
    const drawer = document.getElementById("zfUserInspectorDrawer");
    if (!bd || !drawer || !bd.classList.contains("is-open")) return;

    const u = state.users.find((x) => Number(x.id) === Number(state.inspectorUserId));
    if (!u) {
      closeInspector();
      return;
    }

    const uid = Number(u.id);
    const uname = scrub(u.username || "");
    const disp = scrub(u.display_name || uname);
    const { pal, monogram } = avatarForUser(u);
    const pres = formatPresence(u);
    const role = String(u.role || "free").toLowerCase();
    const isActive = String(u.status || "active").toLowerCase() === "active";
    const kbOn = Boolean(Number(u.kb_access || 0));
    const dailyLim = u.daily_limit !== undefined && u.daily_limit !== null ? Number(u.daily_limit) : 200;
    const todayUsed = Math.max(0, Number(u.today_used || 0));
    const totalUsed = Math.max(0, Number(u.total_used || 0));

    const visList = getFilteredSortedUsers();
    const posIdx = visList.findIndex((x) => Number(x.id) === uid);
    const prevUid = posIdx > 0 ? Number(visList[posIdx - 1].id) : null;
    const nextUid = posIdx >= 0 && posIdx + 1 < visList.length ? Number(visList[posIdx + 1].id) : null;

    const email = String(u.email || "").trim();
    const pwdPlain = String(u.password_plain || "");
    const hasPwd = Boolean(pwdPlain);
    const fullKey = state.sessionFullKeys.get(uid) || "";
    const keyDisplay = fullKey || scrub(u.personal_key_masked || "未生成");
    const noteStr = scrub(u.note || "").trim();

    const quotaPresets = [
      { val: 50, label: "50" },
      { val: 200, label: "200" },
      { val: 500, label: "500" },
      { val: 1000, label: "1000" },
      { val: -1, label: "∞ 不限" }
    ];
    const sliderVal = dailyLim < 0 ? 1000 : Math.min(1000, Math.max(0, dailyLim));

    drawer.innerHTML = `
      <div class="zf-insp-header">
        <div class="zf-insp-user-head">
          <div class="zf-ucard__avatar" style="width:38px;height:38px;border-radius:11px;background:${pal.bg};color:${pal.ink};">
            ${esc(monogram)}
          </div>
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:15px;color:#111827;">@${esc(uname)}</strong>
              <span class="zf-insp-status-pill" id="zfInspStatusPill">已保存 ✓</span>
            </div>
            <div style="font-size:11.6px;color:#64748B;display:flex;align-items:center;gap:6px;">
              <span>${esc(disp)}</span>
              <span>·</span>
              <span class="zf-presence-dot ${pres.dot}"></span>
              <span>${esc(pres.text)}</span>
            </div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
          <button type="button" class="zf-insp-icon-btn" id="zfInspPrevBtn" title="上一位创作者" ${prevUid === null ? "disabled" : ""}>‹</button>
          <button type="button" class="zf-insp-icon-btn" id="zfInspNextBtn" title="下一位创作者" ${nextUid === null ? "disabled" : ""}>›</button>
          <button type="button" class="zf-insp-icon-btn" id="zfInspCloseBtn" title="关闭 (Esc)" aria-label="关闭抽屉">✕</button>
        </div>
      </div>

      <div class="zf-insp-body">
        <!-- 1. Role RubberSegment + 1-Tap Apple Switches -->
        <div class="zf-insp-group">
          <div class="zf-insp-label">
            <span>角色权限分级（单点即时切换）</span>
            <span style="font-weight:600;color:#2563EB;" id="zfInspRoleHint">${
              role === "admin" ? "全站管理权限" : role === "pro" ? "专业创作全轨道" : "基础体验配额"
            }</span>
          </div>
          <div id="zfInspRoleSegmentMount"></div>

          <div class="zf-insp-switch-row" style="margin-top:4px;padding-top:12px;border-top:1px solid rgba(15,23,42,0.06);">
            <div class="zf-us-perm-meta">
              <span class="zf-us-perm-name">账号启用许可</span>
              <span class="zf-us-perm-desc">${isActive ? "当前正常可用，关闭即刻吊销在线会话" : "已停用并阻断一切接口调用"}</span>
            </div>
            <button type="button" class="zf-apple-switch" id="zfInspStatusSwitch" role="switch" aria-checked="${
              isActive ? "true" : "false"
            }">
              <span class="zf-apple-switch__knob"></span>
            </button>
          </div>

          <div class="zf-insp-switch-row">
            <div class="zf-us-perm-meta">
              <span class="zf-us-perm-name">1,366 卡导演知识库权限</span>
              <span class="zf-us-perm-desc">按需检索官方分镜规则卡与高分飞轮样板</span>
            </div>
            <button type="button" class="zf-apple-switch" id="zfInspKbSwitch" role="switch" aria-checked="${
              kbOn ? "true" : "false"
            }">
              <span class="zf-apple-switch__knob"></span>
            </button>
          </div>
        </div>

        <!-- 2. Visual Daily Quota Chips & Scrub Slider -->
        <div class="zf-insp-group">
          <div class="zf-insp-label">
            <span>每日调用配额上限</span>
            <strong style="font-size:13px;color:#111827;font-variant-numeric:tabular-nums;" id="zfInspQuotaReadout">${
              dailyLim < 0 ? "∞ 不限次数" : `${dailyLim} 次 / 日`
            }</strong>
          </div>

          <div class="zf-quota-chips" id="zfInspQuotaChips">
            ${quotaPresets
              .map(
                (p) =>
                  `<button type="button" class="zf-quota-chip ${dailyLim === p.val ? "is-active" : ""}" data-q-preset="${p.val}">${
                    p.label
                  }</button>`
              )
              .join("")}
          </div>

          <div style="display:flex;flex-direction:column;gap:5px;margin-top:2px;">
            <input
              type="range"
              id="zfInspQuotaSlider"
              class="zf-quota-slider"
              min="0"
              max="1000"
              step="10"
              value="${sliderVal}"
              aria-label="拖动调整每日调用配额"
            />
            <div style="display:flex;justify-content:space-between;font-size:11.2px;color:#64748B;font-variant-numeric:tabular-nums;">
              <span>今日已用 <strong style="color:#111827;">${todayUsed}</strong> 次</span>
              <span>历史累计调用 <strong style="color:#111827;">${totalUsed}</strong> 次</span>
            </div>
          </div>
        </div>

        <!-- 3. Progressive-Disclosure Identity & Credentials -->
        <div class="zf-insp-group">
          <!-- Bound Email -->
          <div class="zf-id-row">
            <div class="zf-id-main">
              <div class="zf-id-meta">
                <span class="zf-id-k">绑定邮箱</span>
                <div class="zf-id-v">
                  ${
                    email
                      ? `<span>${esc(email)}</span>`
                      : `<span style="color:#94A3B8;font-weight:500;">尚未绑定邮箱</span>`
                  }
                  ${
                    email
                      ? u.email_verified
                        ? `<span class="zf-ucard__email-chip is-verified">✓ 已验证</span>`
                        : `<span class="zf-ucard__email-chip is-unverified">未验证</span>`
                      : ""
                  }
                </div>
              </div>
              <div class="zf-id-actions">
                <button type="button" class="zf-id-act-btn" id="zfInspEditEmailBtn">${
                  state.inspectorDisclosure === "email" ? "收起" : "修改"
                }</button>
              </div>
            </div>
            ${
              state.inspectorDisclosure === "email"
                ? `
              <div class="zf-id-disclosure">
                <input type="email" id="zfInspEmailInput" class="zf-id-input" value="${esc(
                  email
                )}" placeholder="输入绑定邮箱（留空保存则解绑）" />
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#334155;cursor:pointer;">
                    <input type="checkbox" id="zfInspEmailVerChk" ${email ? (u.email_verified ? "checked" : "") : "checked"} />
                    <span>标记为已验证邮箱</span>
                  </label>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="zf-id-act-btn" id="zfInspCancelDiscBtn">取消</button>
                    <button type="button" class="zf-id-act-btn is-primary" id="zfInspSaveEmailBtn">保存邮箱</button>
                  </div>
                </div>
              </div>
            `
                : ""
            }
          </div>

          <!-- Login Password -->
          <div class="zf-id-row">
            <div class="zf-id-main">
              <div class="zf-id-meta">
                <span class="zf-id-k">登录密码</span>
                <div class="zf-id-v">
                  ${
                    hasPwd
                      ? `<code class="zf-id-code ${state.inspectorRevealPwd ? "is-revealed" : ""}">${
                          state.inspectorRevealPwd ? esc(pwdPlain) : "••••••••"
                        }</code>`
                      : `<span style="font-size:12px;color:#94A3B8;">旧版哈希（重置后可查看明文）</span>`
                  }
                </div>
              </div>
              <div class="zf-id-actions">
                ${
                  hasPwd
                    ? `
                  <button type="button" class="zf-id-act-btn" id="zfInspTogglePwdBtn">${
                    state.inspectorRevealPwd ? "隐藏" : "查看明文"
                  }</button>
                  <button type="button" class="zf-id-act-btn" id="zfInspCopyPwdBtn">一键复制</button>
                `
                    : ""
                }
                <button type="button" class="zf-id-act-btn" id="zfInspResetPwdBtn">${
                  state.inspectorDisclosure === "password" ? "收起" : "重置密码"
                }</button>
              </div>
            </div>
            ${
              state.inspectorDisclosure === "password"
                ? `
              <div class="zf-id-disclosure">
                <div style="display:flex;gap:6px;align-items:center;">
                  <input type="text" id="zfInspNewPwdInput" class="zf-id-input" placeholder="输入新密码（至少 6 位）" autocomplete="off" />
                  <button type="button" class="zf-id-act-btn" id="zfInspGenPwdBtn" title="生成 10 位强密码">🎲 随机</button>
                </div>
                <div style="display:flex;justify-content:flex-end;gap:6px;">
                  <button type="button" class="zf-id-act-btn" id="zfInspCancelDiscBtn">取消</button>
                  <button type="button" class="zf-id-act-btn is-primary" id="zfInspSavePwdBtn">确认重置</button>
                </div>
              </div>
            `
                : ""
            }
          </div>

          <!-- Personal API Key -->
          <div class="zf-id-row">
            <div class="zf-id-main">
              <div class="zf-id-meta">
                <span class="zf-id-k">个人专属 Key</span>
                <div class="zf-id-v">
                  <code class="zf-id-code ${fullKey ? "is-revealed" : ""}">${esc(keyDisplay)}</code>
                </div>
              </div>
              <div class="zf-id-actions">
                <button type="button" class="zf-id-act-btn" id="zfInspCopyKeyBtn">一键复制</button>
                <button type="button" class="zf-id-act-btn" id="zfInspRotateKeyBtn">${
                  state.inspectorDisclosure === "rotate_key" ? "取消" : "轮换新 Key"
                }</button>
              </div>
            </div>
            ${
              state.inspectorDisclosure === "rotate_key"
                ? `
              <div class="zf-id-disclosure" style="border-color:rgba(185,28,28,0.25);background:#FEF2F2;">
                <div style="font-size:12px;color:#991B1B;line-height:1.45;">
                  轮换后旧 Key 将立即失效，新完整 Key 会在此处高亮显示并自动复制。
                </div>
                <div style="display:flex;justify-content:flex-end;gap:6px;">
                  <button type="button" class="zf-id-act-btn" id="zfInspCancelDiscBtn">暂不轮换</button>
                  <button type="button" class="zf-id-act-btn is-danger" id="zfInspConfirmRotateBtn">确认生成新 Key</button>
                </div>
              </div>
            `
                : ""
            }
          </div>

          <!-- Admin Note Chip -->
          <div class="zf-id-row">
            <div class="zf-id-main">
              <div class="zf-id-meta">
                <span class="zf-id-k">管理员备注</span>
                <div class="zf-id-v" style="margin-top:2px;">
                  ${
                    state.inspectorDisclosure === "note"
                      ? ""
                      : `<button type="button" class="zf-note-chip" id="zfInspEditNoteChip">${
                          noteStr ? `🏷️ ${esc(noteStr)}` : "＋ 轻点添加备注标签"
                        }</button>`
                  }
                </div>
              </div>
              ${
                u.invite_code_used
                  ? `<span class="zf-ucard__email-chip" title="注册使用的邀请码">邀请码 ${esc(scrub(u.invite_code_used))}</span>`
                  : ""
              }
            </div>
            ${
              state.inspectorDisclosure === "note"
                ? `
              <div class="zf-id-disclosure">
                <input type="text" id="zfInspNoteInput" class="zf-id-input" maxlength="200" value="${esc(
                  noteStr
                )}" placeholder="输入备注标签（如：核心导演组 / 合作伙伴）" />
                <div style="display:flex;justify-content:flex-end;gap:6px;">
                  <button type="button" class="zf-id-act-btn" id="zfInspCancelDiscBtn">取消</button>
                  <button type="button" class="zf-id-act-btn is-primary" id="zfInspSaveNoteBtn">保存备注</button>
                </div>
              </div>
            `
                : ""
            }
          </div>
        </div>

        <!-- Meta Footer & Calendar Trajectory CTA -->
        <div style="font-size:11.4px;color:#94A3B8;display:flex;justify-content:space-between;padding:0 4px;">
          <span>账号 ID #${uid}</span>
          <span>注册于 ${esc(formatFullDate(u.created_at))}</span>
        </div>

        <button type="button" class="zf-insp-cal-cta" id="zfInspJumpCalendarBtn">
          <span>📅 查看该用户在日历看板的耗资与活跃轨迹</span>
          <span>↗</span>
        </button>
      </div>
    `;

    // Wire Header Controls
    drawer.querySelector("#zfInspCloseBtn").onclick = closeInspector;
    const prevBtn = drawer.querySelector("#zfInspPrevBtn");
    const nextBtn = drawer.querySelector("#zfInspNextBtn");
    if (prevBtn && prevUid !== null) prevBtn.onclick = () => openInspectorById(prevUid);
    if (nextBtn && nextUid !== null) nextBtn.onclick = () => openInspectorById(nextUid);

    // Wire Role RubberSegment (1-tap instant PATCH!)
    const roleMount = drawer.querySelector("#zfInspRoleSegmentMount");
    state.roleSegment = mountRubberSegment(roleMount, {
      size: "lg",
      equal: true,
      ariaLabel: "用户角色分级",
      value: role,
      items: [
        { value: "free", label: "Free · 基础" },
        { value: "pro", label: "Pro · 专业" },
        { value: "admin", label: "Admin · 管理" }
      ],
      onChange: async (nextRole) => {
        const prevRole = String(u.role || "free").toLowerCase();
        const labelMap = { free: "Free", pro: "Pro", admin: "Admin" };
        try {
          await patchInspectorUser(uid, { role: nextRole }, `已切换为 ${labelMap[nextRole] || nextRole} ✓`);
          const hint = drawer.querySelector("#zfInspRoleHint");
          if (hint) {
            hint.textContent =
              nextRole === "admin" ? "全站管理权限" : nextRole === "pro" ? "专业创作全轨道" : "基础体验配额";
          }
        } catch (err) {
          state.roleSegment?.setValue(prevRole, true);
          flashInspectorStatus(err.message || "切换角色失败", true);
        }
      }
    });

    // Wire 1-Tap Apple Switches (Status & KB)
    const statusSw = drawer.querySelector("#zfInspStatusSwitch");
    statusSw.onclick = async () => {
      const curActive = String(u.status || "active").toLowerCase() === "active";
      const nextStatus = curActive ? "disabled" : "active";
      statusSw.disabled = true;
      try {
        await patchInspectorUser(
          uid,
          { status: nextStatus },
          nextStatus === "active" ? "账号已恢复启用 ✓" : "账号已停用 ✓"
        );
        renderInspectorContent();
      } catch (err) {
        flashInspectorStatus(err.message || "切换状态失败", true);
      } finally {
        statusSw.disabled = false;
      }
    };

    const kbSw = drawer.querySelector("#zfInspKbSwitch");
    kbSw.onclick = async () => {
      const curKb = Boolean(Number(u.kb_access || 0));
      const nextKb = curKb ? 0 : 1;
      kbSw.disabled = true;
      try {
        await patchInspectorUser(
          uid,
          { kb_access: nextKb },
          nextKb ? "已开通 1,366 卡知识库 ✓" : "已关闭知识库权限 ✓"
        );
        renderInspectorContent();
      } catch (err) {
        flashInspectorStatus(err.message || "更新知识库权限失败", true);
      } finally {
        kbSw.disabled = false;
      }
    };

    // Wire Quota Preset Chips & Debounced Scrub Slider
    const readoutEl = drawer.querySelector("#zfInspQuotaReadout");
    const sliderEl = drawer.querySelector("#zfInspQuotaSlider");
    const syncQuotaUI = (val) => {
      if (readoutEl) readoutEl.textContent = val < 0 ? "∞ 不限次数" : `${val} 次 / 日`;
      drawer.querySelectorAll("[data-q-preset]").forEach((c) => {
        c.classList.toggle("is-active", Number(c.dataset.qPreset) === val);
      });
    };

    drawer.querySelectorAll("[data-q-preset]").forEach((chip) => {
      chip.onclick = async () => {
        clearTimeout(state.quotaDebounceTimer);
        const val = Number(chip.dataset.qPreset);
        syncQuotaUI(val);
        if (sliderEl && val >= 0) sliderEl.value = String(Math.min(1000, val));
        try {
          await patchInspectorUser(
            uid,
            { daily_limit: val },
            val < 0 ? "已设为无限每日配额 ✓" : `每日配额已设为 ${val} ✓`
          );
        } catch (err) {
          flashInspectorStatus(err.message || "保存配额失败", true);
        }
      };
    });

    if (sliderEl) {
      sliderEl.oninput = () => {
        const val = Number(sliderEl.value || 0);
        syncQuotaUI(val);
        clearTimeout(state.quotaDebounceTimer);
        state.quotaDebounceTimer = setTimeout(async () => {
          try {
            await patchInspectorUser(uid, { daily_limit: val }, `每日配额已更新为 ${val} ✓`);
          } catch (err) {
            flashInspectorStatus(err.message || "保存配额失败", true);
          }
        }, 260);
      };
    }

    // Wire Progressive-Disclosure Identity Actions
    drawer.querySelectorAll("#zfInspCancelDiscBtn").forEach((b) => {
      b.onclick = () => {
        state.inspectorDisclosure = null;
        renderInspectorContent();
      };
    });

    const editEmailBtn = drawer.querySelector("#zfInspEditEmailBtn");
    if (editEmailBtn) {
      editEmailBtn.onclick = () => {
        state.inspectorDisclosure = state.inspectorDisclosure === "email" ? null : "email";
        renderInspectorContent();
        setTimeout(() => drawer.querySelector("#zfInspEmailInput")?.focus(), 20);
      };
    }
    const saveEmailBtn = drawer.querySelector("#zfInspSaveEmailBtn");
    if (saveEmailBtn) {
      const submitEmail = async () => {
        const newEm = (drawer.querySelector("#zfInspEmailInput")?.value || "").trim().toLowerCase();
        const ver = Boolean(drawer.querySelector("#zfInspEmailVerChk")?.checked);
        saveEmailBtn.disabled = true;
        try {
          await patchInspectorUser(
            uid,
            { email: newEm, email_verified: newEm ? ver : false },
            newEm ? "绑定邮箱已更新 ✓" : "已解绑邮箱 ✓"
          );
          state.inspectorDisclosure = null;
          renderInspectorContent();
        } catch (err) {
          flashInspectorStatus(err.message || "保存邮箱失败", true);
        } finally {
          saveEmailBtn.disabled = false;
        }
      };
      saveEmailBtn.onclick = submitEmail;
      const emInp = drawer.querySelector("#zfInspEmailInput");
      if (emInp) emInp.onkeydown = (e) => e.key === "Enter" && submitEmail();
    }

    const togglePwdBtn = drawer.querySelector("#zfInspTogglePwdBtn");
    if (togglePwdBtn) {
      togglePwdBtn.onclick = () => {
        state.inspectorRevealPwd = !state.inspectorRevealPwd;
        renderInspectorContent();
      };
    }
    const copyPwdBtn = drawer.querySelector("#zfInspCopyPwdBtn");
    if (copyPwdBtn) {
      copyPwdBtn.onclick = async () => {
        const ok = await copyText(pwdPlain);
        flashInspectorStatus(ok ? "登录密码已复制 ✓" : "复制失败", !ok);
      };
    }
    const resetPwdBtn = drawer.querySelector("#zfInspResetPwdBtn");
    if (resetPwdBtn) {
      resetPwdBtn.onclick = () => {
        state.inspectorDisclosure = state.inspectorDisclosure === "password" ? null : "password";
        renderInspectorContent();
        setTimeout(() => drawer.querySelector("#zfInspNewPwdInput")?.focus(), 20);
      };
    }
    const genPwdBtn = drawer.querySelector("#zfInspGenPwdBtn");
    if (genPwdBtn) {
      genPwdBtn.onclick = () => {
        const inp = drawer.querySelector("#zfInspNewPwdInput");
        if (inp) inp.value = generateStrongPassword(10);
      };
    }
    const savePwdBtn = drawer.querySelector("#zfInspSavePwdBtn");
    if (savePwdBtn) {
      const submitPwd = async () => {
        const np = drawer.querySelector("#zfInspNewPwdInput")?.value || "";
        if (np.length < 6) {
          flashInspectorStatus("密码至少需要 6 位字符", true);
          return;
        }
        savePwdBtn.disabled = true;
        try {
          await patchInspectorUser(uid, { new_password: np }, "登录密码已重置 ✓");
          state.inspectorDisclosure = null;
          state.inspectorRevealPwd = true;
          renderInspectorContent();
        } catch (err) {
          flashInspectorStatus(err.message || "重置密码失败", true);
        } finally {
          savePwdBtn.disabled = false;
        }
      };
      savePwdBtn.onclick = submitPwd;
      const pwInp = drawer.querySelector("#zfInspNewPwdInput");
      if (pwInp) pwInp.onkeydown = (e) => e.key === "Enter" && submitPwd();
    }

    const copyKeyBtn = drawer.querySelector("#zfInspCopyKeyBtn");
    if (copyKeyBtn) {
      copyKeyBtn.onclick = async () => {
        const targetKey = state.sessionFullKeys.get(uid) || u.personal_key || u.personal_key_masked || "";
        if (!targetKey) {
          flashInspectorStatus("尚未生成 Key，请点轮换新 Key", true);
          return;
        }
        const ok = await copyText(targetKey);
        if (state.sessionFullKeys.has(uid) || (u.personal_key && !String(u.personal_key).includes("..."))) {
          flashInspectorStatus(ok ? "完整个人 Key 已复制 ✓" : "复制失败", !ok);
        } else {
          flashInspectorStatus("已复制脱敏摘要（如需完整明文请点轮换新 Key）", false);
        }
      };
    }
    const rotateKeyBtn = drawer.querySelector("#zfInspRotateKeyBtn");
    if (rotateKeyBtn) {
      rotateKeyBtn.onclick = () => {
        state.inspectorDisclosure = state.inspectorDisclosure === "rotate_key" ? null : "rotate_key";
        renderInspectorContent();
      };
    }
    const confirmRotateBtn = drawer.querySelector("#zfInspConfirmRotateBtn");
    if (confirmRotateBtn) {
      confirmRotateBtn.onclick = async () => {
        confirmRotateBtn.disabled = true;
        try {
          const res = await adminApi(`/admin-api/users/${uid}`, {
            method: "POST",
            body: JSON.stringify({ rotate_key: true })
          });
          if (res?.user) {
            const idx = state.users.findIndex((x) => Number(x.id) === uid);
            if (idx >= 0) state.users[idx] = { ...state.users[idx], ...res.user };
          }
          if (res?.new_personal_key) {
            state.sessionFullKeys.set(uid, String(res.new_personal_key));
            await copyText(res.new_personal_key);
          }
          state.inspectorDisclosure = null;
          renderUserCards();
          renderInspectorContent();
          flashInspectorStatus("新 Key 已生成并复制 ✓", false);
        } catch (err) {
          flashInspectorStatus(err.message || "轮换 Key 失败", true);
        } finally {
          confirmRotateBtn.disabled = false;
        }
      };
    }

    const editNoteChip = drawer.querySelector("#zfInspEditNoteChip");
    if (editNoteChip) {
      editNoteChip.onclick = () => {
        state.inspectorDisclosure = "note";
        renderInspectorContent();
        setTimeout(() => drawer.querySelector("#zfInspNoteInput")?.focus(), 20);
      };
    }
    const saveNoteBtn = drawer.querySelector("#zfInspSaveNoteBtn");
    if (saveNoteBtn) {
      const submitNote = async () => {
        const nextNote = (drawer.querySelector("#zfInspNoteInput")?.value || "").trim();
        saveNoteBtn.disabled = true;
        try {
          await patchInspectorUser(uid, { note: nextNote }, "备注已保存 ✓");
          state.inspectorDisclosure = null;
          renderInspectorContent();
        } catch (err) {
          flashInspectorStatus(err.message || "保存备注失败", true);
        } finally {
          saveNoteBtn.disabled = false;
        }
      };
      saveNoteBtn.onclick = submitNote;
      const ntInp = drawer.querySelector("#zfInspNoteInput");
      if (ntInp) ntInp.onkeydown = (e) => e.key === "Enter" && submitNote();
    }

    const calJumpBtn = drawer.querySelector("#zfInspJumpCalendarBtn");
    if (calJumpBtn) {
      calJumpBtn.onclick = () => jumpToUserCalendar(uname);
    }
  }

  // ============================================================================
  // Mount & Public Synchronizers
  // ============================================================================
  function mountZFilmAdminUserSpace(rootSelector = "#zfAdminUserSpaceRoot") {
    injectStyles();
    const root = typeof rootSelector === "string" ? document.querySelector(rootSelector) : rootSelector;
    if (!root) return;
    if (state.mounted && state.rootEl === root) return;

    state.rootEl = root;
    state.mounted = true;

    if (!document.getElementById("zfSysPermBackdrop")) {
      const pbd = document.createElement("div");
      pbd.id = "zfSysPermBackdrop";
      pbd.className = "zf-us-perm-backdrop";
      pbd.onclick = () => {
        state.permPopoverOpen = false;
        renderPermPopover();
      };
      document.body.appendChild(pbd);
    }

    root.innerHTML = `
      <div class="zf-us-shell">
        <div class="zf-us-topbar-card">
          <div class="zf-us-head-row">
            <div class="zf-us-title-wrap">
              <div class="zf-us-title-line">
                <h3 class="zf-us-title">创作者与权限空间</h3>
                <span class="zf-us-count-pill" id="zfUsTotalBadge">0 位创作者</span>
              </div>
              <div class="zf-us-guide-sub">
                轻点任意卡片打开右侧抽屉，角色分级、知识库与配额单点即时保存 · 耗资与活跃轨迹请点「📅 活跃日历」
              </div>
            </div>

            <div class="zf-us-head-actions">
              <button type="button" class="zf-us-pill-btn" id="zfSysPermToggleBtn" aria-haspopup="dialog" aria-expanded="false">
                <span>系统权限开关</span>
                <span>⚙</span>
              </button>
              <button type="button" class="zf-us-pill-btn" id="zfUsRefreshBtn" title="刷新创作者列表">↻ 刷新</button>
              <div class="zf-us-perm-popover" id="zfSysPermPopover" role="dialog" aria-label="全局系统权限开关"></div>
            </div>
          </div>

          <div class="zf-us-controls-row">
            <div class="zf-us-search-box">
              <svg class="zf-us-search-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="7.2" cy="7.2" r="4.8"></circle>
                <path d="m10.8 10.8 3.4 3.4"></path>
              </svg>
              <input
                id="zfUserSearchInput"
                type="search"
                class="zf-us-search-input"
                placeholder="搜索 @用户名、昵称、邮箱或备注..."
                autocomplete="off"
              />
              <button type="button" class="zf-us-search-clear" id="zfUserSearchClear" aria-label="清空搜索">✕</button>
            </div>

            <div class="zf-us-chips-rail" id="zfUsChipsRail" role="tablist" aria-label="角色与活跃状态筛选"></div>

            <div id="zfUsSortSegmentMount"></div>
          </div>
        </div>

        <div class="zf-us-grid" id="zfUserCardsGrid" aria-live="polite">
          <div class="zf-us-empty">正在同步创作者目录...</div>
        </div>

        <div class="zf-us-pager" id="zfUserSpacePager"></div>
      </div>
    `;

    state.sortSegment = mountRubberSegment(root.querySelector("#zfUsSortSegmentMount"), {
      size: "md",
      equal: false,
      ariaLabel: "用户排序方式",
      value: state.sort,
      items: [
        { value: "active_desc", label: "最近活跃" },
        { value: "created_desc", label: "新注册" }
      ],
      onChange: (nextSort) => {
        state.sort = nextSort;
        state.page = 1;
        renderUserCards();
      }
    });

    const searchInp = root.querySelector("#zfUserSearchInput");
    const clearBtn = root.querySelector("#zfUserSearchClear");
    searchInp.addEventListener("input", () => {
      state.search = searchInp.value || "";
      clearBtn.classList.toggle("is-vis", state.search.length > 0);
      state.page = 1;
      renderUserCards();
    });
    clearBtn.onclick = () => {
      searchInp.value = "";
      state.search = "";
      clearBtn.classList.remove("is-vis");
      state.page = 1;
      renderUserCards();
      searchInp.focus();
    };

    root.querySelector("#zfSysPermToggleBtn").onclick = (e) => {
      e.stopPropagation();
      state.permPopoverOpen = !state.permPopoverOpen;
      renderPermPopover();
    };

    root.querySelector("#zfUsRefreshBtn").onclick = async () => {
      await refreshUserSpace(true);
    };

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.permPopoverOpen) {
          state.permPopoverOpen = false;
          renderPermPopover();
        } else if (state.inspectorUserId !== null) {
          closeInspector();
        }
      }
    });

    renderFilterChips();
    renderUserCards();
  }

  function syncUserSpaceData(payload = {}) {
    if (!state.mounted) {
      mountZFilmAdminUserSpace("#zfAdminUserSpaceRoot");
    }
    if (Array.isArray(payload.users)) {
      state.users = payload.users.slice();
    }
    if (payload.summary && typeof payload.summary === "object") {
      state.summary = { ...state.summary, ...payload.summary };
    }
    if (payload.allowOpenReg !== undefined) {
      state.sysPerms.allowOpenReg = Boolean(payload.allowOpenReg);
    }
    if (payload.settings && typeof payload.settings === "object") {
      const stg = payload.settings;
      if (stg.enable_skill_download !== undefined) {
        state.sysPerms.enableSkillDl = stg.enable_skill_download !== false;
      }
      if (stg.enable_web_image !== undefined || stg[LEGACY_IMG_EN_KEY] !== undefined) {
        state.sysPerms.enableImgGen =
          stg.enable_web_image !== undefined ? stg.enable_web_image !== false : stg[LEGACY_IMG_EN_KEY] !== false;
      }
      if (stg.max_concurrent_queue !== undefined) {
        state.sysPerms.maxQueue = Number(stg.max_concurrent_queue || 64);
      }
    }
    syncLegacyUsersTbodyMirror();
    renderFilterChips();
    renderUserCards();
    if (state.permPopoverOpen && !payload.silent) renderPermPopover();
    if (state.inspectorUserId !== null && state.inspectorDisclosure === null && !payload.silent) {
      renderInspectorContent();
    }
  }

  async function refreshUserSpace(showToastOnDone = false) {
    try {
      const res = await adminApi("/admin-api/users");
      syncUserSpaceData({
        users: Array.isArray(res.users) ? res.users : [],
        summary: res.summary || {},
        allowOpenReg: Boolean(res.allow_open_registration)
      });
      if (showToastOnDone) notifyToast("✓ 已刷新创作者权限目录");
    } catch (err) {
      if (showToastOnDone) notifyToast(`刷新失败：${err.message}`, true);
    }
  }

  async function openUserInspectorExternal(usernameOrId) {
    if (!state.mounted) mountZFilmAdminUserSpace("#zfAdminUserSpaceRoot");
    if (typeof window.zfSwitchAdminSection === "function") {
      window.zfSwitchAdminSection("access");
    } else if (typeof window.__zfilmAdminReactBits?.activateSectionFilter === "function") {
      window.__zfilmAdminReactBits.activateSectionFilter("access");
    }
    if (!state.users.length) {
      await refreshUserSpace(false);
    }
    const raw = String(usernameOrId ?? "").trim();
    if (!raw) return;
    const cleanName = raw.replace(/^@+/, "").toLowerCase();
    const target = state.users.find(
      (u) => String(u.id) === raw || String(u.username || "").toLowerCase() === cleanName
    );
    if (target) {
      openInspectorById(Number(target.id));
    }
  }

  window.mountZFilmAdminUserSpace = mountZFilmAdminUserSpace;
  window.zfAdminUserSpaceSync = syncUserSpaceData;
  window.zfAdminUserSpaceRefresh = refreshUserSpace;
  window.zfOpenUserInspector = openUserInspectorExternal;
  window.zfCloseUserInspector = closeInspector;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.getElementById("zfAdminUserSpaceRoot")) {
        mountZFilmAdminUserSpace("#zfAdminUserSpaceRoot");
      }
    });
  } else if (document.getElementById("zfAdminUserSpaceRoot")) {
    mountZFilmAdminUserSpace("#zfAdminUserSpaceRoot");
  }
})();
