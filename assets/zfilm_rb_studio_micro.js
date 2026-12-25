/**
 * ZFilm Studio ReactBits Micro-Interaction Suite (v12.0)
 * File: /assets/zfilm_rb_studio_micro.js
 *
 * Non-invasive progressive enhancement plugin for ZFilm Studio (/studio):
 *  1. Signal Orb + Agent Relay — 18x18px 2D Canvas multi-ring phase-breathing optical orb
 *     (Cobalt idle breath -> Cobalt x Violet counter-rotating Agent Relay -> Emerald completion pulse)
 *  2. Focus Lens — 150x150px 2.4x cinema optical inspection loupe with reticle, vernier ticks &
 *     pixel sampling for character sheets, skin/hair texture & mask_front_head cut-line QA
 *     (Desktop Alt+Move or top-right frosted-glass "🔍 审片镜" toggle; zero click interference when off)
 *  3. Fold Send / Optical Shutter Sweep — 420ms Cobalt -> Indigo-Violet top-rim optical shutter sweep
 *     across #composerBox on Send button click or Enter submission
 */
(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__ZFILM_RB_STUDIO_MICRO__) return;

  var STYLE_ID = "zf-rb-studio-micro-style";
  var LOUPE_SIZE = 150;
  var LOUPE_ZOOM = 2.4;
  var MIN_IMG_WIDTH = 140;
  var MIN_IMG_HEIGHT = 72;
  var SHUTTER_DURATION_MS = 420;
  var COMPLETE_PULSE_MS = 1550;

  var reducedMotionMQ = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  function isReducedMotion() {
    return Boolean(reducedMotionMQ && reducedMotionMQ.matches);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function injectMicroStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = [
      /* 1. Signal Orb + Agent Relay (18x18px 2D Canvas) */
      ".zf-rb-orb-slot{",
      "  display:inline-flex;align-items:center;justify-content:center;",
      "  width:18px;height:18px;flex:0 0 18px;",
      "  position:relative;vertical-align:middle;user-select:none;",
      "}",
      "#composerCollabWrap.zf-rb-has-orb{gap:5px;}",
      ".zf-rb-orb-canvas{",
      "  width:18px;height:18px;display:block;",
      "  pointer-events:auto;cursor:pointer;",
      "}",
      ".live-status-bar.zf-rb-status-has-orb > .live-status-dot{display:none !important;}",
      ".live-status-bar > .zf-rb-orb-slot{margin-right:1px;}",
      "@media (max-width: 440px){",
      "  #composerCollabWrap.zf-rb-has-orb{gap:3.5px;}",
      "  .composer-foot #composerModeBtn{max-width:94px;}",
      "  .composer-foot #composerCollabBtn{max-width:100px;}",
      "}",
      "@media (max-width: 382px){",
      "  .composer-foot > .tool-group:first-child{gap:4px;}",
      "  #composerCollabWrap.zf-rb-has-orb{gap:3px;}",
      "  .composer-foot #composerModeBtn{max-width:82px;}",
      "  .composer-foot #composerCollabBtn{max-width:84px;}",
      "}",

      /* 2. Focus Lens Floating Frosted Toggle Pill & 150x150px Loupe */
      ".zf-rb-lens-btn{",
      "  position:fixed;left:0;top:0;z-index:9997;",
      "  display:none;align-items:center;gap:4px;",
      "  height:26px;padding:0 9.5px;border-radius:999px;",
      "  background:rgba(255,255,255,0.86);",
      "  backdrop-filter:blur(12px) saturate(170%);",
      "  -webkit-backdrop-filter:blur(12px) saturate(170%);",
      "  border:1px solid rgba(37,99,235,0.22);",
      "  box-shadow:0 4px 14px rgba(15,23,42,0.11),inset 0 1px 0 rgba(255,255,255,0.96);",
      "  color:#1E293B;font-family:var(--font-sans,-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif);",
      "  font-size:11.3px;font-weight:600;line-height:1;letter-spacing:0.01em;",
      "  white-space:nowrap;cursor:pointer;user-select:none;",
      "  opacity:0;pointer-events:none;",
      "  transition:opacity 0.16s ease,background 0.16s ease,color 0.16s ease,border-color 0.16s ease,box-shadow 0.16s ease;",
      "}",
      ".zf-rb-lens-btn.is-visible{opacity:1;pointer-events:auto;}",
      ".zf-rb-lens-btn:hover{",
      "  background:rgba(255,255,255,0.97);",
      "  border-color:rgba(37,99,235,0.45);",
      "  color:#1D4ED8;",
      "  box-shadow:0 6px 18px rgba(37,99,235,0.16),inset 0 1px 0 #FFFFFF;",
      "}",
      ".zf-rb-lens-btn.is-active{",
      "  background:linear-gradient(135deg,rgba(37,99,235,0.95) 0%,rgba(79,70,229,0.95) 100%);",
      "  border-color:rgba(191,219,254,0.65);",
      "  color:#FFFFFF;",
      "  box-shadow:0 6px 20px rgba(37,99,235,0.32),0 0 0 2px rgba(99,102,241,0.16);",
      "}",
      ".zf-rb-lens-btn .zf-rb-lens-tag{",
      "  font-family:var(--font-mono,'JetBrains Mono',monospace);",
      "  font-size:9.8px;font-weight:600;opacity:0.82;margin-left:1px;",
      "}",

      ".zf-rb-focus-lens{",
      "  position:fixed;left:0;top:0;",
      "  width:150px;height:150px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);",
      "  border-radius:50%;overflow:hidden;",
      "  pointer-events:none;z-index:9998;",
      "  display:none;opacity:0;",
      "  box-shadow:0 18px 42px rgba(15,23,42,0.24),0 3px 12px rgba(37,99,235,0.18),0 0 0 1.5px rgba(255,255,255,0.92),0 0 0 3px rgba(37,99,235,0.28);",
      "  background:#F1F5F9;",
      "  will-change:transform,opacity;",
      "  transition:opacity 0.12s ease;",
      "}",
      ".zf-rb-focus-lens.is-open{opacity:1;}",
      ".zf-rb-focus-lens canvas{width:100%;height:100%;display:block;border-radius:50%;}",

      /* 3. Fold Send / Optical Shutter Sweep (420ms Cobalt -> Indigo-Violet Top-Rim Sweep) */
      ".zf-rb-shutter-overlay{",
      "  position:absolute;inset:0;border-radius:inherit;",
      "  overflow:hidden;pointer-events:none;z-index:6;",
      "}",
      ".zf-rb-shutter-sweep{",
      "  position:absolute;top:0;left:0;width:76%;height:22px;",
      "  opacity:0;pointer-events:none;",
      "  transform:translate3d(-118%,0,0);",
      "}",
      ".zf-rb-shutter-sweep::before{",
      "  content:'';position:absolute;top:0;left:0;right:0;height:2.8px;",
      "  border-radius:999px;",
      "  background:linear-gradient(90deg,transparent 0%,rgba(37,99,235,0.18) 14%,#2563EB 38%,#38BDF8 52%,#6366F1 70%,#8B5CF6 86%,transparent 100%);",
      "  box-shadow:0 0 12px rgba(59,130,246,0.55),0 0 4px rgba(139,92,246,0.45);",
      "}",
      ".zf-rb-shutter-sweep::after{",
      "  content:'';position:absolute;top:0;left:8%;right:8%;height:18px;",
      "  background:linear-gradient(180deg,rgba(59,130,246,0.16) 0%,rgba(99,102,241,0.05) 52%,transparent 100%);",
      "}",
      ".zf-rb-shutter-overlay.is-sweeping .zf-rb-shutter-sweep{",
      "  animation:zfRbOpticalShutter 420ms cubic-bezier(0.16,1,0.3,1) forwards;",
      "}",
      "@keyframes zfRbOpticalShutter{",
      "  0%{opacity:0;transform:translate3d(-112%,0,0) scaleX(0.76);}",
      "  14%{opacity:1;}",
      "  78%{opacity:0.96;}",
      "  100%{opacity:0;transform:translate3d(146%,0,0) scaleX(1.06);}",
      "}",
      ".send-btn.zf-rb-fold-snap{",
      "  animation:zfRbFoldSendSnap 260ms cubic-bezier(0.22,1,0.36,1);",
      "}",
      "@keyframes zfRbFoldSendSnap{",
      "  0%{transform:scale(1);}",
      "  36%{transform:scale(0.93) translateY(-1px);}",
      "  100%{transform:scale(1) translateY(0);}",
      "}",
      "@media (prefers-reduced-motion: reduce){",
      "  .zf-rb-shutter-overlay.is-sweeping .zf-rb-shutter-sweep{",
      "    animation:none !important;",
      "    width:100%;transform:none !important;",
      "  }",
      "  .zf-rb-shutter-overlay.is-reduced-flash{",
      "    box-shadow:inset 0 2px 0 rgba(37,99,235,0.68);",
      "    transition:box-shadow 180ms ease;",
      "  }",
      "  .send-btn.zf-rb-fold-snap{animation:none !important;}",
      "  .zf-rb-lens-btn,.zf-rb-focus-lens{transition:none !important;}",
      "}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function boot() {
    var composerBox = document.getElementById("composerBox") || document.querySelector(".composer-box");
    var chatScroll = document.getElementById("chatScroll") || document.querySelector(".chat-scroll");
    var chatInner = document.getElementById("chatInner") || document.querySelector(".chat-inner");
    var dvModal = document.getElementById("deliverableViewerModal");

    // Non-invasive guard: if none of /studio's core anchors exist, silently stand down
    if (!composerBox && !chatScroll && !chatInner) return null;

    injectMicroStyles();

    var offs = [];
    function listen(target, evt, fn, opts) {
      if (!target || !target.addEventListener) return;
      target.addEventListener(evt, fn, opts);
      offs.push(function () {
        try { target.removeEventListener(evt, fn, opts); } catch (_) {}
      });
    }

    // =========================================================================
    // 1. ReactBits Signal Orb + Agent Relay (18x18px 2D Canvas)
    // =========================================================================
    var orbInstances = []; // { slot, canvas, ctx, kind }
    var orbState = "idle"; // 'idle' | 'relay' | 'complete'
    var manualOrbOverride = "auto";
    var wasStreaming = false;
    var completeUntilTs = 0;
    var completeStartTs = 0;
    var completeRevertTimer = 0;
    var relayBlend = 0;
    var completeBlend = 0;
    var phaseA = 0.35;
    var phaseB = 2.15;
    var breathPhase = 0;
    var orbRaf = 0;
    var orbLastTs = 0;

    function createOrbInstance(kind) {
      var slot = document.createElement("span");
      slot.className = "zf-rb-orb-slot";
      slot.dataset.rbMicro = "signal-orb";
      slot.dataset.rbOrbKind = kind;

      var cv = document.createElement("canvas");
      cv.className = "zf-rb-orb-canvas";
      cv.setAttribute("aria-hidden", "true");
      slot.appendChild(cv);

      var ctx = null;
      try { ctx = cv.getContext("2d"); } catch (_) {}
      var inst = { slot: slot, canvas: cv, ctx: ctx, kind: kind, dpr: 0 };
      syncOrbCanvasSize(inst);
      return inst;
    }

    function syncOrbCanvasSize(inst) {
      if (!inst || !inst.canvas) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (inst.dpr === dpr) return;
      inst.dpr = dpr;
      var px = Math.max(18, Math.round(18 * dpr));
      inst.canvas.width = px;
      inst.canvas.height = px;
    }

    function updateOrbTooltips() {
      var collabLbl = document.getElementById("composerCollabBtnLabel");
      var engineTxt = collabLbl && collabLbl.textContent
        ? collabLbl.textContent.replace(/\s+/g, " ").trim()
        : "AI 编导引擎";
      var tip = orbState === "relay"
        ? "Agent Relay · 双模协同流式推演中 (" + engineTxt + ")"
        : orbState === "complete"
          ? "Signal Orb · 本轮推演已完成 (" + engineTxt + ")"
          : "Signal Orb · " + engineTxt + " 待命";
      for (var i = 0; i < orbInstances.length; i++) {
        var s = orbInstances[i].slot;
        if (s && s.title !== tip) s.title = tip;
        if (s) s.dataset.rbOrbState = orbState;
      }
    }

    function mountComposerOrb() {
      var collabWrap = document.getElementById("composerCollabWrap");
      var collabBtn = document.getElementById("composerCollabBtn");
      var hostParent = collabWrap || (collabBtn && collabBtn.parentElement);
      if (!hostParent || hostParent.querySelector('.zf-rb-orb-slot[data-rb-orb-kind="composer"]')) return;

      var inst = createOrbInstance("composer");
      if (collabBtn && collabBtn.parentNode === hostParent) {
        hostParent.insertBefore(inst.slot, collabBtn);
      } else {
        hostParent.appendChild(inst.slot);
      }
      hostParent.classList.add("zf-rb-has-orb");

      // Clicking the Signal Orb smoothly opens the adjacent model selector menu without interfering
      listen(inst.slot, "click", function (ev) {
        if (collabBtn && !collabBtn.disabled) {
          ev.stopPropagation();
          collabBtn.click();
        }
      });

      orbInstances.push(inst);
    }

    function syncLiveStatusOrbs() {
      if (!chatInner) return;
      var bars = chatInner.querySelectorAll(".live-status-bar");
      for (var i = 0; i < bars.length; i++) {
        var bar = bars[i];
        if (!bar.querySelector('.zf-rb-orb-slot[data-rb-orb-kind="status"]')) {
          var inst = createOrbInstance("status");
          bar.insertBefore(inst.slot, bar.firstChild);
          bar.classList.add("zf-rb-status-has-orb");
          orbInstances.push(inst);
        }
      }
      // Prune disconnected status orb instances so memory never leaks across re-renders
      for (var j = orbInstances.length - 1; j >= 0; j--) {
        if (orbInstances[j].kind === "status" && !orbInstances[j].slot.isConnected) {
          orbInstances.splice(j, 1);
        }
      }
    }

    function isElementShown(el) {
      if (!el || !el.isConnected) return false;
      if (el.style && el.style.display === "none") return false;
      var cs = window.getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden";
    }

    function detectWorkspaceStreaming() {
      if (manualOrbOverride === "relay") return true;
      if (manualOrbOverride === "idle" || manualOrbOverride === "complete") return false;

      if (composerBox && composerBox.classList.contains("is-streaming-live")) return true;
      var stage = document.getElementById("centerStage");
      if (stage && stage.classList.contains("is-streaming-live")) return true;

      var stopBtn = document.getElementById("stopGenBtn");
      if (stopBtn && isElementShown(stopBtn)) return true;

      if (chatInner) {
        var liveBars = chatInner.querySelectorAll(".live-status-bar, .precip-card, .think-box.is-thinking");
        for (var i = 0; i < liveBars.length; i++) {
          if (isElementShown(liveBars[i])) return true;
        }
      }
      return false;
    }

    function refreshOrbState() {
      syncLiveStatusOrbs();
      var now = performance.now();

      var prevOrbState = orbState;
      if (manualOrbOverride !== "auto") {
        orbState = manualOrbOverride;
        if (orbState === "complete" && completeUntilTs <= now) {
          completeStartTs = now;
          completeUntilTs = now + COMPLETE_PULSE_MS;
        }
      } else {
        var streaming = detectWorkspaceStreaming();
        if (streaming) {
          orbState = "relay";
          wasStreaming = true;
          completeUntilTs = 0;
        } else if (wasStreaming) {
          wasStreaming = false;
          orbState = "complete";
          completeStartTs = now;
          completeUntilTs = now + COMPLETE_PULSE_MS;
          if (completeRevertTimer) clearTimeout(completeRevertTimer);
          completeRevertTimer = setTimeout(function () {
            completeRevertTimer = 0;
            refreshOrbState();
          }, COMPLETE_PULSE_MS + 25);
        } else if (orbState === "complete") {
          if (now >= completeUntilTs) {
            orbState = "idle";
          }
        } else {
          orbState = "idle";
        }
      }

      updateOrbTooltips();
      if (prevOrbState !== orbState && !shouldPauseOrbAnim() && !isReducedMotion()) {
        for (var idx = 0; idx < orbInstances.length; idx++) {
          drawSingleOrb(orbInstances[idx], now);
        }
      }
      ensureOrbLoop();
    }

    function drawSingleOrb(inst, now) {
      var ctx = inst.ctx;
      if (!ctx || !inst.slot.isConnected) return;
      syncOrbCanvasSize(inst);
      var dpr = inst.dpr || 1;
      var S = 18;
      var cx = 9;
      var cy = 9;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S, S);

      var breath = 0.5 + 0.5 * Math.sin(breathPhase);
      var rMix = relayBlend;
      var cMix = completeBlend;
      var idleMix = Math.max(0, 1 - Math.max(rMix, cMix));

      // Ambient optical glow (Canvas radial gradient — zero DOM CSS filter!)
      var glowAlpha = 0.12 * idleMix * (0.75 + 0.5 * breath) + 0.24 * rMix + 0.22 * cMix;
      var glowGrad = ctx.createRadialGradient(cx, cy, 1.2, cx, cy, 8.8);
      if (cMix > 0.45) {
        glowGrad.addColorStop(0, "rgba(16, 185, 129, " + glowAlpha.toFixed(3) + ")");
        glowGrad.addColorStop(1, "rgba(16, 185, 129, 0)");
      } else if (rMix > 0.35) {
        glowGrad.addColorStop(0, "rgba(99, 102, 241, " + glowAlpha.toFixed(3) + ")");
        glowGrad.addColorStop(0.65, "rgba(37, 99, 235, " + (glowAlpha * 0.55).toFixed(3) + ")");
        glowGrad.addColorStop(1, "rgba(37, 99, 235, 0)");
      } else {
        glowGrad.addColorStop(0, "rgba(37, 99, 235, " + glowAlpha.toFixed(3) + ")");
        glowGrad.addColorStop(1, "rgba(37, 99, 235, 0)");
      }
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 8.8, 0, Math.PI * 2);
      ctx.fill();

      // Base precision guide ring
      var baseRingR = 6.55 + 0.35 * rMix + (idleMix * 0.22 * (breath - 0.5));
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = cMix > 0.45
        ? "rgba(16, 185, 129, " + (0.28 + 0.35 * cMix).toFixed(3) + ")"
        : "rgba(37, 99, 235, " + (0.20 + 0.10 * breath).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(cx, cy, baseRingR, 0, Math.PI * 2);
      ctx.stroke();

      // Idle + Relay Outer Ring (Cobalt Blue -> Sky Cyan)
      if (idleMix > 0.02 || rMix > 0.02) {
        var outerAlpha = clamp(idleMix * (0.68 + 0.28 * breath) + rMix * 0.96, 0, 1);
        ctx.lineCap = "round";
        ctx.lineWidth = 1.38 + 0.22 * rMix;
        ctx.strokeStyle = "rgba(37, 99, 235, " + outerAlpha.toFixed(3) + ")";

        if (rMix < 0.25) {
          // Single-ring soft phase breath
          var span = 1.65 + 0.85 * breath;
          ctx.beginPath();
          ctx.arc(cx, cy, baseRingR, phaseA, phaseA + span);
          ctx.stroke();
        } else {
          // Agent Relay Outer Symmetric Dual Arcs (Astra Cobalt)
          var relaySpanA = 1.72;
          for (var k = 0; k < 2; k++) {
            var a0 = phaseA + k * Math.PI;
            ctx.strokeStyle = k === 0
              ? "rgba(37, 99, 235, " + outerAlpha.toFixed(3) + ")"
              : "rgba(14, 165, 233, " + (outerAlpha * 0.9).toFixed(3) + ")";
            ctx.beginPath();
            ctx.arc(cx, cy, 6.95, a0, a0 + relaySpanA);
            ctx.stroke();

            // Leading orbital relay spark node
            var tipA = a0 + relaySpanA;
            var nx = cx + Math.cos(tipA) * 6.95;
            var ny = cy + Math.sin(tipA) * 6.95;
            ctx.fillStyle = "rgba(37, 99, 235, " + outerAlpha.toFixed(3) + ")";
            ctx.beginPath();
            ctx.arc(nx, ny, 1.28, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Agent Relay Inner Counter-Rotating Ring (Opus Violet / Indigo)
      if (rMix > 0.04) {
        var vAlpha = clamp(rMix * 0.95, 0, 1);
        var innerR = 4.45;
        var relaySpanB = 1.85;
        ctx.lineCap = "round";
        ctx.lineWidth = 1.35;
        for (var m = 0; m < 2; m++) {
          var b0 = phaseB + m * Math.PI;
          ctx.strokeStyle = m === 0
            ? "rgba(124, 58, 237, " + vAlpha.toFixed(3) + ")"
            : "rgba(99, 102, 241, " + (vAlpha * 0.88).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(cx, cy, innerR, b0, b0 + relaySpanB);
          ctx.stroke();

          var tipB = b0;
          var vx = cx + Math.cos(tipB) * innerR;
          var vy = cy + Math.sin(tipB) * innerR;
          ctx.fillStyle = "rgba(139, 92, 246, " + vAlpha.toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(vx, vy, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Emerald Completion Pulse Shockwave & Unified Ring
      if (cMix > 0.02) {
        var prog = completeStartTs > 0
          ? clamp((now - completeStartTs) / COMPLETE_PULSE_MS, 0, 1)
          : 0.35;
        var waveEase = 1 - Math.pow(1 - Math.min(1, prog * 1.45), 3);
        var waveR = 3.0 + 5.6 * waveEase;
        var waveAlpha = (1 - Math.min(1, prog * 1.35)) * 0.72 * cMix;
        if (waveAlpha > 0.02) {
          ctx.lineWidth = 1.35;
          ctx.strokeStyle = "rgba(16, 185, 129, " + waveAlpha.toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(5, 150, 105, " + (0.88 * cMix).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(cx, cy, 6.55, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Center Optical Jewel Core
      var coreR = 1.95 + 0.25 * breath * idleMix + 0.28 * Math.sin(phaseA * 2) * rMix + 0.3 * cMix;
      if (cMix > 0.45) {
        ctx.fillStyle = "#10B981";
      } else if (rMix > 0.4) {
        ctx.fillStyle = Math.sin(phaseA - phaseB) > 0 ? "#4F46E5" : "#2563EB";
      } else {
        ctx.fillStyle = "#2563EB";
      }
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.4, coreR), 0, Math.PI * 2);
      ctx.fill();

      // Tiny specular highlight dot
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.beginPath();
      ctx.arc(cx - 0.55, cy - 0.55, 0.62, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function renderAllOrbsStatic() {
      relayBlend = orbState === "relay" ? 1 : 0;
      completeBlend = orbState === "complete" ? 1 : 0;
      breathPhase = 0.8;
      var now = performance.now();
      for (var i = 0; i < orbInstances.length; i++) {
        drawSingleOrb(orbInstances[i], now);
      }
    }

    function shouldPauseOrbAnim() {
      if (document.hidden) return true;
      var b = document.body;
      if (b && (b.classList.contains("auth-locked") || b.classList.contains("maintenance-locked"))) {
        return true;
      }
      return false;
    }

    function tickOrbs(now) {
      orbRaf = 0;
      if (shouldPauseOrbAnim()) {
        orbLastTs = 0;
        return;
      }
      if (isReducedMotion()) {
        renderAllOrbsStatic();
        return;
      }

      var dt = orbLastTs ? clamp((now - orbLastTs) * 0.001, 0.001, 0.05) : 0.016;
      orbLastTs = now;

      if (orbState === "complete" && manualOrbOverride === "auto" && now >= completeUntilTs) {
        orbState = "idle";
        updateOrbTooltips();
      }

      var targetRelay = orbState === "relay" ? 1 : 0;
      var targetComp = orbState === "complete" ? 1 : 0;
      var lerpK = 1 - Math.exp(-dt * 8.5);
      relayBlend += (targetRelay - relayBlend) * lerpK;
      completeBlend += (targetComp - completeBlend) * lerpK;

      breathPhase += dt * (1.85 + 2.4 * relayBlend);
      phaseA += dt * (0.95 + 3.45 * relayBlend);
      phaseB -= dt * (1.15 + 4.35 * relayBlend);

      for (var i = 0; i < orbInstances.length; i++) {
        drawSingleOrb(orbInstances[i], now);
      }

      orbRaf = window.requestAnimationFrame(tickOrbs);
    }

    function ensureOrbLoop() {
      if (!orbInstances.length) return;
      if (isReducedMotion()) {
        if (orbRaf) {
          window.cancelAnimationFrame(orbRaf);
          orbRaf = 0;
        }
        renderAllOrbsStatic();
        return;
      }
      if (shouldPauseOrbAnim()) {
        // Render one clean static frame so orb is ready the moment workspace unlocks
        if (!orbRaf) renderAllOrbsStatic();
        return;
      }
      if (!orbRaf) {
        orbLastTs = 0;
        orbRaf = window.requestAnimationFrame(tickOrbs);
      }
    }

    mountComposerOrb();
    refreshOrbState();

    // =========================================================================
    // 2. ReactBits Focus Lens (150x150px 2.4x Optical Inspection Loupe)
    // =========================================================================
    var lensBtn = document.createElement("button");
    lensBtn.type = "button";
    lensBtn.className = "zf-rb-lens-btn";
    lensBtn.dataset.rbMicro = "focus-lens-toggle";
    lensBtn.setAttribute("aria-pressed", "false");
    lensBtn.setAttribute("aria-label", "开启或关闭 2.4x 光学审片放大镜");
    lensBtn.title = "点击开启/关闭 2.4x 光学审片镜（桌面端也可按住 Alt 键移动鼠标即时检视皮肤毛发与遮挡切线）";
    lensBtn.innerHTML = '<span>🔍 审片镜</span><span class="zf-rb-lens-tag">2.4×</span>';
    document.body.appendChild(lensBtn);

    var loupeEl = document.createElement("div");
    loupeEl.className = "zf-rb-focus-lens";
    loupeEl.dataset.rbMicro = "focus-lens";
    loupeEl.setAttribute("aria-hidden", "true");
    var loupeCanvas = document.createElement("canvas");
    loupeEl.appendChild(loupeCanvas);
    document.body.appendChild(loupeEl);
    var loupeCtx = null;
    try { loupeCtx = loupeCanvas.getContext("2d"); } catch (_) {}
    var loupeDpr = 0;

    var lensPinned = false;
    var lensVisible = false;
    var activeImg = null;
    var pillTargetImg = null;
    var pillHideTimer = 0;
    var lastPointerX = 0;
    var lastPointerY = 0;
    var altHeld = false;
    var lensDrawRaf = 0;

    function syncLoupeCanvasDpr() {
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (loupeDpr === dpr) return;
      loupeDpr = dpr;
      loupeCanvas.width = Math.round(LOUPE_SIZE * dpr);
      loupeCanvas.height = Math.round(LOUPE_SIZE * dpr);
    }
    syncLoupeCanvasDpr();

    function isInspectableStudioImage(el) {
      if (!el || el.tagName !== "IMG" || !el.isConnected) return false;
      if (el.closest(".zf-rb-focus-lens, .composer-box, .sidebar, .topbar")) return false;
      var inChat = Boolean(
        (chatInner && chatInner.contains(el)) ||
        (chatScroll && chatScroll.contains(el))
      );
      var inDv = Boolean(dvModal && !dvModal.classList.contains("hidden") && dvModal.contains(el));
      if (!inChat && !inDv) return false;
      if (!el.complete || !el.naturalWidth || !el.naturalHeight) return false;
      var r = el.getBoundingClientRect();
      return r.width >= MIN_IMG_WIDTH && r.height >= MIN_IMG_HEIGHT;
    }

    function computeImageContentBox(img, rect) {
      var nw = img.naturalWidth || rect.width;
      var nh = img.naturalHeight || rect.height;
      var fit = "";
      try { fit = (window.getComputedStyle(img).objectFit || "").toLowerCase(); } catch (_) {}
      var drawW = rect.width;
      var drawH = rect.height;
      var offX = 0;
      var offY = 0;
      if (fit === "contain" || fit === "scale-down") {
        var sc = Math.min(rect.width / nw, rect.height / nh);
        if (fit === "scale-down") sc = Math.min(1, sc);
        drawW = nw * sc;
        drawH = nh * sc;
        offX = (rect.width - drawW) * 0.5;
        offY = (rect.height - drawH) * 0.5;
      } else if (fit === "cover") {
        var scCov = Math.max(rect.width / nw, rect.height / nh);
        drawW = nw * scCov;
        drawH = nh * scCov;
        offX = (rect.width - drawW) * 0.5;
        offY = (rect.height - drawH) * 0.5;
      }
      return {
        left: rect.left + offX,
        top: rect.top + offY,
        width: Math.max(1, drawW),
        height: Math.max(1, drawH),
        nw: nw,
        nh: nh
      };
    }

    function updatePillButtonUI() {
      lensBtn.classList.toggle("is-active", lensPinned);
      lensBtn.setAttribute("aria-pressed", lensPinned ? "true" : "false");
      lensBtn.innerHTML = lensPinned
        ? '<span>🔍 审片镜</span><span class="zf-rb-lens-tag">ON · 2.4×</span>'
        : '<span>🔍 审片镜</span><span class="zf-rb-lens-tag">2.4×</span>';
    }

    function positionPillOnImage(img) {
      if (!img || !isInspectableStudioImage(img)) {
        hidePillImmediate();
        return;
      }
      var rect = img.getBoundingClientRect();
      // Verify image is at least partially inside the viewport
      if (rect.bottom < 32 || rect.top > window.innerHeight - 32 || rect.right < 40 || rect.left > window.innerWidth - 40) {
        hidePillImmediate();
        return;
      }
      var box = computeImageContentBox(img, rect);
      lensBtn.style.display = "inline-flex";
      var bw = Math.max(82, lensBtn.offsetWidth || 88);
      var bh = Math.max(24, lensBtn.offsetHeight || 26);
      var vw = window.innerWidth || 390;
      var vh = window.innerHeight || 800;

      var x = clamp(box.left + box.width - bw - 8, 8, Math.max(8, vw - bw - 8));
      var y = clamp(box.top + 8, 8, Math.max(8, vh - bh - 8));
      lensBtn.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      lensBtn.classList.add("is-visible");
    }

    function showPillForImage(img) {
      if (pillHideTimer) {
        clearTimeout(pillHideTimer);
        pillHideTimer = 0;
      }
      pillTargetImg = img;
      positionPillOnImage(img);
    }

    function scheduleHidePill(delayMs) {
      if (pillHideTimer) clearTimeout(pillHideTimer);
      pillHideTimer = setTimeout(function () {
        pillHideTimer = 0;
        // Keep pill visible if deliverable viewer modal is currently showing this image
        if (
          pillTargetImg &&
          dvModal &&
          !dvModal.classList.contains("hidden") &&
          dvModal.contains(pillTargetImg) &&
          isInspectableStudioImage(pillTargetImg)
        ) {
          positionPillOnImage(pillTargetImg);
          return;
        }
        if (!lensPinned) {
          hidePillImmediate();
        } else if (pillTargetImg && isInspectableStudioImage(pillTargetImg)) {
          positionPillOnImage(pillTargetImg);
        } else {
          hidePillImmediate();
        }
      }, delayMs || 150);
    }

    function hidePillImmediate() {
      lensBtn.classList.remove("is-visible");
      lensBtn.style.display = "none";
      pillTargetImg = null;
    }

    function drawFocusLensFrame() {
      lensDrawRaf = 0;
      if (!lensVisible || !activeImg || !loupeCtx) return;
      if (!isInspectableStudioImage(activeImg)) {
        closeFocusLens();
        return;
      }

      syncLoupeCanvasDpr();
      var rect = activeImg.getBoundingClientRect();
      var box = computeImageContentBox(activeImg, rect);
      var vw = window.innerWidth || 390;
      var vh = window.innerHeight || 800;

      // Position 150x150 loupe cleanly above cursor/finger and strictly clamped within viewport!
      var half = LOUPE_SIZE * 0.5;
      var lx = lastPointerX - half;
      var ly = lastPointerY - LOUPE_SIZE - 22;
      if (ly < 8) {
        ly = Math.min(vh - LOUPE_SIZE - 8, lastPointerY + 26);
      }
      lx = clamp(lx, 8, Math.max(8, vw - LOUPE_SIZE - 8));
      ly = clamp(ly, 8, Math.max(8, vh - LOUPE_SIZE - 8));
      loupeEl.style.transform = "translate3d(" + lx.toFixed(1) + "px," + ly.toFixed(1) + "px,0)";

      // Compute normalized & natural source pixel coordinates
      var u = clamp((lastPointerX - box.left) / box.width, 0, 1);
      var v = clamp((lastPointerY - box.top) / box.height, 0, 1);
      var srcCx = u * box.nw;
      var srcCy = v * box.nh;

      // Screen-space 2.4x optical magnification mapped directly onto full natural resolution
      var viewCssSpan = LOUPE_SIZE / LOUPE_ZOOM;
      var srcSpanW = Math.max(8, viewCssSpan * (box.nw / box.width));
      var srcSpanH = Math.max(8, viewCssSpan * (box.nh / box.height));
      var sx = srcCx - srcSpanW * 0.5;
      var sy = srcCy - srcSpanH * 0.5;

      var ctx = loupeCtx;
      var dpr = loupeDpr || 1;
      var R = LOUPE_SIZE * 0.5;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

      // Circular optical aperture clip
      ctx.beginPath();
      ctx.arc(R, R, R - 0.5, 0, Math.PI * 2);
      ctx.clip();

      // Neutral cinema inspection backdrop (matches character sheet neutral matte)
      ctx.fillStyle = "#EDF2F7";
      ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

      // Subtle checkerboard grid outside image edge for mask/cutout boundary visibility
      ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
      for (var gy = 0; gy < LOUPE_SIZE; gy += 10) {
        for (var gx = (gy / 10) % 2 === 0 ? 0 : 10; gx < LOUPE_SIZE; gx += 20) {
          ctx.fillRect(gx, gy, 10, 10);
        }
      }

      // Clamp source sub-rectangle safely for 2D drawImage
      var csx = clamp(sx, 0, box.nw);
      var csy = clamp(sy, 0, box.nh);
      var csRight = clamp(sx + srcSpanW, 0, box.nw);
      var csBottom = clamp(sy + srcSpanH, 0, box.nh);
      var csw = csRight - csx;
      var csh = csBottom - csy;

      if (csw > 0.5 && csh > 0.5) {
        var dx = ((csx - sx) / srcSpanW) * LOUPE_SIZE;
        var dy = ((csy - sy) / srcSpanH) * LOUPE_SIZE;
        var dw = (csw / srcSpanW) * LOUPE_SIZE;
        var dh = (csh / srcSpanH) * LOUPE_SIZE;
        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = "high"; } catch (_) {}
        try {
          ctx.drawImage(activeImg, csx, csy, csw, csh, dx, dy, dw, dh);
        } catch (_) {}
      }

      // Optical peripheral glass vignette
      var vig = ctx.createRadialGradient(R, R, R * 0.64, R, R, R);
      vig.addColorStop(0, "rgba(15, 23, 42, 0)");
      vig.addColorStop(0.84, "rgba(15, 23, 42, 0.05)");
      vig.addColorStop(1, "rgba(15, 23, 42, 0.22)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

      // Perimeter bezel degree ticks (every 15 deg, major every 90 deg)
      for (var deg = 0; deg < 360; deg += 15) {
        var rad = (deg * Math.PI) / 180;
        var isMajor = deg % 90 === 0;
        var rOut = R - 2.5;
        var rIn = isMajor ? R - 10.5 : R - 6.5;
        ctx.lineWidth = isMajor ? 1.2 : 0.8;
        ctx.strokeStyle = isMajor ? "rgba(37, 99, 235, 0.78)" : "rgba(15, 23, 42, 0.32)";
        ctx.beginPath();
        ctx.moveTo(R + Math.cos(rad) * rIn, R + Math.sin(rad) * rIn);
        ctx.lineTo(R + Math.cos(rad) * rOut, R + Math.sin(rad) * rOut);
        ctx.stroke();
      }

      // Cinema Crosshair Reticle + Vernier Cut-Line Sub-Ticks (clear 9px center aperture!)
      var gap = 9;
      var armOuter = R - 14;
      // Contrast white backing hairline so crosshair is crisp over dark hair AND bright porcelain skin
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
      ctx.beginPath();
      ctx.moveTo(R - armOuter, R); ctx.lineTo(R - gap, R);
      ctx.moveTo(R + gap, R);      ctx.lineTo(R + armOuter, R);
      ctx.moveTo(R, R - armOuter); ctx.lineTo(R, R - gap);
      ctx.moveTo(R, R + gap);      ctx.lineTo(R, R + armOuter);
      ctx.stroke();

      // Primary Cobalt precision hairline
      ctx.lineWidth = 0.95;
      ctx.strokeStyle = "rgba(37, 99, 235, 0.82)";
      ctx.beginPath();
      ctx.moveTo(R - armOuter, R); ctx.lineTo(R - gap, R);
      ctx.moveTo(R + gap, R);      ctx.lineTo(R + armOuter, R);
      ctx.moveTo(R, R - armOuter); ctx.lineTo(R, R - gap);
      ctx.moveTo(R, R + gap);      ctx.lineTo(R, R + armOuter);
      ctx.stroke();

      // Vernier millimeter ticks along horizontal & vertical axes (ideal for mask_front_head cut-line QA)
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = "rgba(37, 99, 235, 0.66)";
      for (var step = 18; step <= armOuter - 6; step += 10) {
        var tickHalf = step % 20 === 18 ? 3.2 : 2.0;
        ctx.beginPath();
        ctx.moveTo(R - step, R - tickHalf); ctx.lineTo(R - step, R + tickHalf);
        ctx.moveTo(R + step, R - tickHalf); ctx.lineTo(R + step, R + tickHalf);
        ctx.moveTo(R - tickHalf, R - step); ctx.lineTo(R + tickHalf, R - step);
        ctx.moveTo(R - tickHalf, R + step); ctx.lineTo(R + tickHalf, R + step);
        ctx.stroke();
      }

      // Center optical target ring around unobstructed 9px pore/hair sampling window
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "rgba(37, 99, 235, 0.68)";
      ctx.beginPath();
      ctx.arc(R, R, gap, 0, Math.PI * 2);
      ctx.stroke();

      // Bottom Micro-Telemetry Readout Capsule: "2.4× · X,Y"
      var pxX = Math.round(srcCx);
      var pxY = Math.round(srcCy);
      var hudTxt = "2.4× · " + pxX + "," + pxY;
      ctx.font = "600 9.2px 'JetBrains Mono', Consolas, monospace";
      var tw = Math.ceil(ctx.measureText(hudTxt).width) + 12;
      var bx = R - tw * 0.5;
      var by = LOUPE_SIZE - 25;
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(bx, by, tw, 15, 7.5);
      } else {
        ctx.rect(bx, by, tw, 15);
      }
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hudTxt, R, by + 7.8);

      // Inner sapphire chromatic glass rim
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(59, 130, 246, 0.42)";
      ctx.beginPath();
      ctx.arc(R, R, R - 1.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    function scheduleLensDraw() {
      if (!lensDrawRaf) {
        lensDrawRaf = window.requestAnimationFrame(drawFocusLensFrame);
      }
    }

    function openFocusLens(img, clientX, clientY) {
      if (!isInspectableStudioImage(img)) return false;
      activeImg = img;
      var rect = img.getBoundingClientRect();
      lastPointerX = typeof clientX === "number" ? clientX : rect.left + rect.width * 0.5;
      lastPointerY = typeof clientY === "number" ? clientY : rect.top + rect.height * 0.5;
      if (!lensVisible) {
        lensVisible = true;
        loupeEl.style.display = "block";
        // Trigger opacity transition smoothly
        void loupeEl.offsetWidth;
        loupeEl.classList.add("is-open");
      }
      drawFocusLensFrame();
      return true;
    }

    function closeFocusLens() {
      if (!lensVisible && !activeImg) return;
      lensVisible = false;
      activeImg = null;
      if (lensDrawRaf) {
        window.cancelAnimationFrame(lensDrawRaf);
        lensDrawRaf = 0;
      }
      loupeEl.classList.remove("is-open");
      loupeEl.style.display = "none";
    }

    function toggleLensPin(forceVal) {
      lensPinned = typeof forceVal === "boolean" ? forceVal : !lensPinned;
      updatePillButtonUI();
      if (lensPinned) {
        var target = pillTargetImg && isInspectableStudioImage(pillTargetImg)
          ? pillTargetImg
          : findVisibleModalOrChatImage();
        if (target) {
          showPillForImage(target);
          var r = target.getBoundingClientRect();
          openFocusLens(
            target,
            lastPointerX >= r.left && lastPointerX <= r.right ? lastPointerX : r.left + r.width * 0.5,
            lastPointerY >= r.top && lastPointerY <= r.bottom ? lastPointerY : r.top + r.height * 0.42
          );
        }
      } else if (!altHeld) {
        closeFocusLens();
      }
      return lensPinned;
    }

    function findVisibleModalOrChatImage() {
      if (dvModal && !dvModal.classList.contains("hidden")) {
        var dvImg = dvModal.querySelector(".dv-img-stage img");
        if (isInspectableStudioImage(dvImg)) return dvImg;
      }
      if (chatInner) {
        var imgs = chatInner.querySelectorAll("img");
        for (var i = imgs.length - 1; i >= 0; i--) {
          if (isInspectableStudioImage(imgs[i])) return imgs[i];
        }
      }
      return null;
    }

    // Pill button events (never bubble to underlying card/modal!)
    listen(lensBtn, "pointerenter", function () {
      if (pillHideTimer) {
        clearTimeout(pillHideTimer);
        pillHideTimer = 0;
      }
    });
    listen(lensBtn, "pointerleave", function () {
      scheduleHidePill(180);
    });
    listen(lensBtn, "click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleLensPin();
    });

    // Delegated Pointer Tracking across Chat Stream & Deliverable Viewer Modal
    listen(document, "pointermove", function (ev) {
      altHeld = Boolean(ev.altKey);
      var t = ev.target;
      if (t && t.closest && t.closest(".zf-rb-lens-btn")) return;

      var img = t && t.tagName === "IMG" ? t : null;
      if (img && isInspectableStudioImage(img)) {
        lastPointerX = ev.clientX;
        lastPointerY = ev.clientY;
        showPillForImage(img);
        if (lensPinned || ev.altKey) {
          if (!lensVisible || activeImg !== img) {
            openFocusLens(img, ev.clientX, ev.clientY);
          } else {
            scheduleLensDraw();
          }
        } else if (lensVisible) {
          closeFocusLens();
        }
      } else {
        if (lensVisible && ev.pointerType !== "touch") {
          closeFocusLens();
        }
        if (pillTargetImg && ev.pointerType !== "touch") {
          scheduleHidePill(160);
        }
      }
    }, { passive: true });

    // Touch support: tap image shows pill; when pinned ON, finger drag moves 2.4x loupe smoothly!
    listen(document, "touchstart", function (ev) {
      var t = ev.target;
      if (!t || (t.closest && t.closest(".zf-rb-lens-btn"))) return;
      var img = t.tagName === "IMG" ? t : null;
      if (img && isInspectableStudioImage(img)) {
        var touch = ev.touches && ev.touches[0];
        if (touch) {
          lastPointerX = touch.clientX;
          lastPointerY = touch.clientY;
        }
        showPillForImage(img);
        if (lensPinned && touch) {
          openFocusLens(img, touch.clientX, touch.clientY);
        } else {
          scheduleHidePill(2800);
        }
      } else if (!lensPinned && pillTargetImg) {
        hidePillImmediate();
      }
    }, { passive: true });

    listen(document, "touchmove", function (ev) {
      if (!lensPinned) return;
      var touch = ev.touches && ev.touches[0];
      if (!touch) return;
      var elAt = document.elementFromPoint(touch.clientX, touch.clientY);
      var img = (elAt && elAt.tagName === "IMG" && isInspectableStudioImage(elAt))
        ? elAt
        : (activeImg && isInspectableStudioImage(activeImg) ? activeImg : null);
      if (!img) return;
      var r = img.getBoundingClientRect();
      if (touch.clientX >= r.left - 12 && touch.clientX <= r.right + 12 && touch.clientY >= r.top - 12 && touch.clientY <= r.bottom + 12) {
        if (ev.cancelable) ev.preventDefault();
        lastPointerX = touch.clientX;
        lastPointerY = touch.clientY;
        if (!lensVisible || activeImg !== img) {
          openFocusLens(img, touch.clientX, touch.clientY);
        } else {
          scheduleLensDraw();
        }
      }
    }, { passive: false });

    listen(document, "keydown", function (ev) {
      if (ev.key === "Alt") {
        altHeld = true;
        if (pillTargetImg && isInspectableStudioImage(pillTargetImg)) {
          openFocusLens(pillTargetImg, lastPointerX, lastPointerY);
        }
      } else if (ev.key === "Escape") {
        if (lensPinned || lensVisible) {
          lensPinned = false;
          updatePillButtonUI();
          closeFocusLens();
        }
      }
    });

    listen(document, "keyup", function (ev) {
      if (ev.key === "Alt") {
        altHeld = false;
        if (!lensPinned && lensVisible) {
          closeFocusLens();
        }
      }
    });

    listen(window, "blur", function () {
      altHeld = false;
      if (!lensPinned && lensVisible) closeFocusLens();
    });

    function onViewportOrScrollShift() {
      if (pillTargetImg) {
        if (isInspectableStudioImage(pillTargetImg)) positionPillOnImage(pillTargetImg);
        else hidePillImmediate();
      }
      if (lensVisible) {
        if (activeImg && isInspectableStudioImage(activeImg)) scheduleLensDraw();
        else closeFocusLens();
      }
    }
    if (chatScroll) listen(chatScroll, "scroll", onViewportOrScrollShift, { passive: true });
    if (dvModal) {
      var dvBody = document.getElementById("dvBody");
      if (dvBody) listen(dvBody, "scroll", onViewportOrScrollShift, { passive: true });
    }
    listen(window, "resize", function () {
      syncLoupeCanvasDpr();
      onViewportOrScrollShift();
    }, { passive: true });

    // =========================================================================
    // 3. ReactBits Fold Send / Optical Shutter Sweep (420ms Top-Rim Sweep)
    // =========================================================================
    var shutterOverlay = null;
    var lastShutterTs = 0;
    var shutterResetTimer = 0;

    function ensureShutterOverlay() {
      if (!composerBox) return null;
      if (shutterOverlay && shutterOverlay.isConnected) return shutterOverlay;
      var existing = composerBox.querySelector(".zf-rb-shutter-overlay");
      if (existing) {
        shutterOverlay = existing;
        return shutterOverlay;
      }
      shutterOverlay = document.createElement("span");
      shutterOverlay.className = "zf-rb-shutter-overlay";
      shutterOverlay.dataset.rbMicro = "shutter-sweep";
      shutterOverlay.setAttribute("aria-hidden", "true");

      var beam = document.createElement("span");
      beam.className = "zf-rb-shutter-sweep";
      shutterOverlay.appendChild(beam);
      composerBox.appendChild(shutterOverlay);
      return shutterOverlay;
    }
    ensureShutterOverlay();

    function canComposerSubmitNow() {
      var sendBtn = document.getElementById("sendGenBtn");
      if (sendBtn && sendBtn.disabled) return false;
      var inp = document.getElementById("composerInput");
      if (inp && inp.value && inp.value.trim().length > 0) return true;
      var attachRow = document.getElementById("composerAttachRow");
      if (attachRow && attachRow.children && attachRow.children.length > 0) return true;
      var scriptPill = document.getElementById("scriptCtxPill");
      if (scriptPill && isElementShown(scriptPill)) return true;
      return false;
    }

    function triggerShutterSweep() {
      var ov = ensureShutterOverlay();
      if (!ov) return false;
      var now = performance.now();
      if (now - lastShutterTs < 95) return false;
      lastShutterTs = now;

      if (shutterResetTimer) {
        clearTimeout(shutterResetTimer);
        shutterResetTimer = 0;
      }

      if (isReducedMotion()) {
        ov.classList.remove("is-sweeping");
        ov.classList.add("is-reduced-flash");
        shutterResetTimer = setTimeout(function () {
          ov.classList.remove("is-reduced-flash");
          shutterResetTimer = 0;
        }, 200);
        return true;
      }

      ov.classList.remove("is-sweeping");
      void ov.offsetWidth;
      ov.classList.add("is-sweeping");

      var sendBtn = document.getElementById("sendGenBtn");
      if (sendBtn && isElementShown(sendBtn)) {
        sendBtn.classList.remove("zf-rb-fold-snap");
        void sendBtn.offsetWidth;
        sendBtn.classList.add("zf-rb-fold-snap");
        setTimeout(function () {
          sendBtn.classList.remove("zf-rb-fold-snap");
        }, 280);
      }

      shutterResetTimer = setTimeout(function () {
        ov.classList.remove("is-sweeping");
        shutterResetTimer = 0;
      }, SHUTTER_DURATION_MS + 40);
      return true;
    }

    // Capture-phase listeners so we detect submission BEFORE dispatchTurn() clears #composerInput!
    var sendGenBtn = document.getElementById("sendGenBtn");
    if (sendGenBtn) {
      listen(sendGenBtn, "click", function () {
        if (canComposerSubmitNow()) triggerShutterSweep();
      }, true);
    }

    var composerInput = document.getElementById("composerInput");
    if (composerInput) {
      listen(composerInput, "keydown", function (ev) {
        if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
          if (canComposerSubmitNow()) triggerShutterSweep();
        }
      }, true);
    }

    listen(window, "zfilm:shutter-sweep", function () {
      triggerShutterSweep();
    });

    // =========================================================================
    // 4. Lightweight Coalesced DOM & Lifecycle Observers
    // =========================================================================
    var syncScheduled = false;
    var enqueueMicro = typeof queueMicrotask === "function"
      ? queueMicrotask
      : function (fn) { setTimeout(fn, 0); };
    function scheduleMicroSync() {
      if (syncScheduled) return;
      syncScheduled = true;
      enqueueMicro(function () {
        syncScheduled = false;
        mountComposerOrb();
        refreshOrbState();

        // Auto-surface "🔍 审片镜" pill when Deliverable Viewer Modal opens an image (great for mobile & mask_front_head QA)
        if (dvModal && !dvModal.classList.contains("hidden")) {
          var dvImg = dvModal.querySelector(".dv-img-stage img");
          if (dvImg) {
            if (dvImg.complete && dvImg.naturalWidth > 0 && isInspectableStudioImage(dvImg)) {
              showPillForImage(dvImg);
              if (lensPinned && (!lensVisible || activeImg !== dvImg)) {
                openFocusLens(dvImg, lastPointerX, lastPointerY);
              }
            } else if (!dvImg.dataset.rbLensLoadBound) {
              dvImg.dataset.rbLensLoadBound = "1";
              dvImg.addEventListener("load", function () {
                if (dvModal && !dvModal.classList.contains("hidden") && isInspectableStudioImage(dvImg)) {
                  showPillForImage(dvImg);
                }
              }, { once: true });
            }
          }
        } else if (pillTargetImg && dvModal && dvModal.contains(pillTargetImg)) {
          hidePillImmediate();
          if (activeImg && dvModal.contains(activeImg)) closeFocusLens();
        }

        if (lensVisible && activeImg && !isInspectableStudioImage(activeImg)) {
          closeFocusLens();
        }
      });
    }

    if (typeof MutationObserver !== "undefined") {
      var mo = new MutationObserver(scheduleMicroSync);
      var observeTargets = [
        { el: document.body, opts: { attributes: true, attributeFilter: ["class"] } },
        { el: composerBox, opts: { attributes: true, attributeFilter: ["class"] } },
        { el: document.getElementById("stopGenBtn"), opts: { attributes: true, attributeFilter: ["style", "class"] } },
        { el: document.getElementById("composerCollabBtnLabel"), opts: { childList: true, characterData: true, subtree: true } },
        { el: chatInner, opts: { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "src"] } },
        { el: dvModal, opts: { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "src"] } }
      ];
      for (var tIdx = 0; tIdx < observeTargets.length; tIdx++) {
        var item = observeTargets[tIdx];
        if (item.el) {
          try { mo.observe(item.el, item.opts); } catch (_) {}
        }
      }
      offs.push(function () {
        try { mo.disconnect(); } catch (_) {}
      });
    }

    listen(document, "visibilitychange", function () {
      ensureOrbLoop();
    });

    if (reducedMotionMQ) {
      var onMotionChange = function () { ensureOrbLoop(); };
      if (reducedMotionMQ.addEventListener) {
        listen(reducedMotionMQ, "change", onMotionChange);
      } else if (reducedMotionMQ.addListener) {
        reducedMotionMQ.addListener(onMotionChange);
        offs.push(function () {
          try { reducedMotionMQ.removeListener(onMotionChange); } catch (_) {}
        });
      }
    }

    var api = {
      version: "12.0",
      getState: function () {
        return {
          mounted: true,
          orbState: orbState,
          orbCount: orbInstances.length,
          lensVisible: lensVisible,
          lensPinned: lensPinned,
          reducedMotion: isReducedMotion()
        };
      },
      setOrbMode: function (mode) {
        manualOrbOverride = (mode === "idle" || mode === "relay" || mode === "complete") ? mode : "auto";
        refreshOrbState();
        return orbState;
      },
      triggerShutterSweep: triggerShutterSweep,
      openLensForImage: openFocusLens,
      closeLens: closeFocusLens,
      toggleLensPin: toggleLensPin,
      refresh: scheduleMicroSync,
      destroy: function () {
        if (orbRaf) { window.cancelAnimationFrame(orbRaf); orbRaf = 0; }
        if (lensDrawRaf) { window.cancelAnimationFrame(lensDrawRaf); lensDrawRaf = 0; }
        if (pillHideTimer) { clearTimeout(pillHideTimer); pillHideTimer = 0; }
        if (shutterResetTimer) { clearTimeout(shutterResetTimer); shutterResetTimer = 0; }
        if (completeRevertTimer) { clearTimeout(completeRevertTimer); completeRevertTimer = 0; }
        while (offs.length) {
          var fn = offs.pop();
          if (fn) fn();
        }
        for (var i = 0; i < orbInstances.length; i++) {
          if (orbInstances[i].slot && orbInstances[i].slot.parentNode) {
            orbInstances[i].slot.parentNode.removeChild(orbInstances[i].slot);
          }
        }
        orbInstances.length = 0;
        if (lensBtn.parentNode) lensBtn.parentNode.removeChild(lensBtn);
        if (loupeEl.parentNode) loupeEl.parentNode.removeChild(loupeEl);
        if (shutterOverlay && shutterOverlay.parentNode) shutterOverlay.parentNode.removeChild(shutterOverlay);
        delete window.__ZFILM_RB_STUDIO_MICRO__;
        delete window.ZFilmStudioMicro;
      }
    };

    window.__ZFILM_RB_STUDIO_MICRO__ = api;
    window.ZFilmStudioMicro = api;
    return api;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      try { boot(); } catch (_) {}
    }, { once: true });
  } else {
    try { boot(); } catch (_) {}
  }
})();
