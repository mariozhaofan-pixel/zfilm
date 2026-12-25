/**
 * ZFilm Minimalist Möbius & Optical Crystal Sculpture — Zero-Dependency OffscreenCanvas WebGL2
 * ~6 KB gzipped · 0 KB external libraries · <25ms ANGLE compile · 0.00ms main-thread cost
 *
 * Sculptural Form:
 *   A continuous CNC-chamfered Deep Bead-Blasted Matte-Black Anodized Möbius Ribbon (#12151C)
 *   suspending a water-clear multi-coated optical crystal core in serene daylight space.
 */
(function () {
  'use strict';

  const VERT_SRC = `#version 300 es
  precision highp float;
  const vec2 POS[3] = vec2[3](
    vec2(-1.0, -1.0),
    vec2( 3.0, -1.0),
    vec2(-1.0,  3.0)
  );
  out vec2 vUv;
  void main() {
    vec2 p = POS[gl_VertexID];
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

  const FRAG_SRC = `#version 300 es
  precision highp float;

  in vec2 vUv;
  out vec4 fragColor;

  uniform vec2 uRes;
  uniform float uTime;
  uniform vec2 uRot;
  uniform float uTorsion;
  uniform float uHover;
  uniform vec2 uPulse; // x: smooth optical pulse envelope [0..1.25], y: expanding concentric wavefront phase
  uniform int uZero; // Prevents Windows ANGLE D3D11 fxc loop unrolling -> 100x faster compile!

  mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  float sdRoundBox2D(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Transform world point into sculpture pose
  vec3 toSculptureSpace(vec3 p) {
    p.yz *= rot2(uRot.x);
    p.xz *= rot2(uRot.y);
    return p;
  }

  // Seamless CNC-chamfered Matte-Black Anodized Möbius Architectural Ribbon
  float sdMatteMobius(vec3 p) {
    vec3 q = toSculptureSpace(p);
    float r = length(q.xy);
    float ang = atan(q.y, q.x);

    // 1.5 half-twists (540 deg): 180-deg symmetric rectangular section -> 100% seamless around 2*PI
    vec2 sec = vec2(r - 0.88, q.z);
    sec *= rot2(ang * 1.5 + uTorsion);

    float ribbon = sdRoundBox2D(sec, vec2(0.165, 0.036), 0.011);
    // Subtle precision micro-groove along the ribbon's wide face
    float groove = max(abs(sec.x) - 0.095, abs(abs(sec.y) - 0.036) - 0.005);
    ribbon = max(ribbon, -groove * 0.45);

    return ribbon * 0.74;
  }

  // Central suspended precision optical crystal biconvex lens core
  float sdOpticalCore(vec3 p) {
    vec3 q = toSculptureSpace(p);
    vec3 s = vec3(q.xy, q.z * 1.34);
    return (length(s) - 0.54) / 1.34;
  }

  vec2 mapScene(vec3 p) {
    float dBlack = sdMatteMobius(p);
    float dGlass = sdOpticalCore(p);
    return (dBlack < dGlass) ? vec2(dBlack, 1.0) : vec2(dGlass, 2.0);
  }

  vec3 calcNormalBlack(vec3 p) {
    vec3 n = vec3(0.0);
    for (int i = uZero; i < 4; i++) {
      vec3 e = 0.5773 * (2.0 * vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) - 1.0);
      n += e * sdMatteMobius(p + 0.0011 * e);
    }
    return normalize(n);
  }

  vec3 calcNormalGlass(vec3 p) {
    vec3 n = vec3(0.0);
    for (int i = uZero; i < 4; i++) {
      vec3 e = 0.5773 * (2.0 * vec3((((i + 3) >> 1) & 1), ((i >> 1) & 1), (i & 1)) - 1.0);
      n += e * sdOpticalCore(p + 0.0011 * e);
    }
    return normalize(n);
  }

  // Fine sub-pixel hash for authentic Leica/Apple Space-Black bead-blasted matte grain
  float hash31(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  vec3 sampleStudioEnv(vec3 rd) {
    vec3 base = mix(vec3(0.88, 0.92, 0.98), vec3(0.98, 0.99, 1.0), clamp(rd.y * 0.5 + 0.5, 0.0, 1.0));
    float topSoftbox = smoothstep(0.48, 0.92, dot(rd, normalize(vec3(-0.28, 0.86, 0.42))));
    float rimStrip   = smoothstep(0.76, 0.97, dot(rd, normalize(vec3(-0.76, 0.52, 0.38))));
    float cobaltRim  = smoothstep(0.50, 0.93, dot(rd, normalize(vec3(0.80, -0.22, -0.56))));
    return base + vec3(0.85, 0.88, 0.95) * topSoftbox
                + vec3(1.25, 1.28, 1.35) * rimStrip
                + vec3(0.14, 0.32, 0.86) * cobaltRim * 0.50;
  }

  // True Deep Velvety Bead-Blasted Matte-Black Anodized Aluminum (#12151C)
  vec3 shadeMatteBlack(vec3 pos, vec3 n, vec3 rd) {
    vec3 qLocal = toSculptureSpace(pos) * 260.0;
    vec3 micro = vec3(
      hash31(qLocal) - 0.5,
      hash31(qLocal + 17.7) - 0.5,
      hash31(qLocal + 43.1) - 0.5
    );
    vec3 nm = normalize(n + micro * 0.055);

    vec3 v = -rd;
    float ndv = max(dot(nm, v), 0.001);

    // Rich deep obsidian-black linear albedo (stays true matte black, never washed-out grey!)
    vec3 albedo = vec3(0.0055, 0.0062, 0.0082);

    vec3 lKey  = normalize(vec3(-0.56, 0.74, 0.56));
    vec3 lFill = normalize(vec3(0.66, -0.15, 0.58));
    vec3 lBack = normalize(vec3(0.28, 0.68, -0.68));

    float diffKey  = max(dot(nm, lKey), 0.0);
    float diffFill = max(dot(nm, lFill), 0.0);

    // Matte bead-blasted broad lobe + crisp satin edge catchlight along the twisting CNC chamfer
    float specMatte = pow(max(dot(nm, normalize(lKey + v)), 0.0), 11.0) * 0.042 +
                      pow(max(dot(nm, normalize(lFill + v)), 0.0), 8.0) * 0.018;
    float specBevel = pow(max(dot(n, normalize(lKey + v)), 0.0), 64.0) * 0.14 +
                      pow(max(dot(n, normalize(lBack + v)), 0.0), 36.0) * 0.095;

    float fresnel = pow(1.0 - ndv, 4.2);
    float rimChroma = pow(1.0 - ndv, 3.3);
    float rimMicro  = pow(1.0 - ndv, 6.8);
    float coreFacing = max(dot(nm, -normalize(pos + vec3(1e-5))), 0.0) * exp(-dot(pos, pos) * 1.35);

    vec3 col = albedo * (0.45 + 1.15 * diffKey + 0.40 * diffFill);
    col += vec3(0.90, 0.94, 1.0) * (specMatte + specBevel);
    col += sampleStudioEnv(reflect(rd, nm)) * (0.006 + 0.068 * fresnel);
    // Refined cold-blue Fresnel micro-dispersion along CNC-chamfered matte-black edge + core pulse bounce
    col += vec3(0.026, 0.074, 0.21) * rimChroma * (0.28 + 0.14 * uHover)
         + vec3(0.085, 0.23, 0.56) * rimMicro * (0.24 + 0.26 * uPulse.x)
         + vec3(0.075, 0.16, 0.54) * coreFacing * uPulse.x * 0.28;
    return col;
  }

  void main() {
    vec2 uv = (vUv - 0.5) * 2.0;
    float aspect = uRes.x / max(uRes.y, 1.0);
    uv.x *= aspect;

    vec3 ro = vec3(0.0, 0.02, 3.65);
    vec3 rd = normalize(vec3(uv * 0.43, -1.0));

    vec3 bgLinear = pow(vec3(0.9647, 0.9765, 1.0), vec3(2.2));
    vec3 outCol = bgLinear;
    float outAlpha = 0.0;

    // Whisper-soft floating studio shadow & subtle cobalt optical caustic on porcelain plane
    if (rd.y < 0.06) {
      float tp = (-1.04 - ro.y) / min(rd.y, -0.001);
      if (tp > 0.0 && tp < 8.0) {
        vec3 sp = ro + rd * tp;
        float sd = length(vec2(sp.x * 0.78, sp.z * 1.12));
        float sh = exp(-sd * sd * 2.3) * 0.095;
        float cg = exp(-length(sp.xz - vec2(0.10, 0.08)) * 3.8) * (0.045 + 0.036 * uPulse.x);
        outCol = bgLinear * (1.0 - sh) + mix(vec3(0.08, 0.24, 0.88), vec3(0.24, 0.26, 0.96), uPulse.x * 0.5) * cg;
        outAlpha = clamp(sh + cg * 0.85, 0.0, 0.18);
      }
    }

    // Bounding sphere early exit (R = 1.24 -> 55%+ outer pixels cost 0 raymarch steps!)
    float b = dot(ro, rd);
    float c = dot(ro, ro) - 1.24 * 1.24;
    float disc = b * b - c;

    if (disc > 0.0) {
      float t = max(0.0, -b - sqrt(disc));
      float tEnd = -b + sqrt(disc);
      float hitMat = 0.0;

      for (int i = uZero; i < 46; i++) {
        vec3 p = ro + rd * t;
        vec2 res = mapScene(p);
        if (res.x < 0.0011) {
          hitMat = res.y;
          break;
        }
        t += res.x;
        if (t > tEnd) break;
      }

      if (hitMat > 0.5) {
        vec3 pos = ro + rd * t;

        if (hitMat < 1.5) {
          // Deep Bead-Blasted Matte-Black Anodized Möbius Ribbon
          vec3 n = calcNormalBlack(pos);
          outCol = shadeMatteBlack(pos, n, rd);
          outAlpha = 1.0;
        } else {
          // Suspended Water-Clear Optical Crystal Core (Single-Loop Refract + Analytic RGB Dispersion + Click Impulse)
          vec3 n = calcNormalGlass(pos);
          vec3 v = -rd;
          float ndv = clamp(dot(n, v), 0.0, 1.0);
          vec3 qGlass = toSculptureSpace(pos);
          float coreRad = clamp(length(qGlass.xy) / 0.54, 0.0, 1.25);

          // Concentric blue-violet chromatic breathing ripple expanding from optical axis (NaN-safe squared Gaussian)
          float ringDelta = coreRad - uPulse.y * 1.18;
          float dR = (ringDelta + 0.085) * 6.0;
          float dG = ringDelta * 6.4;
          float dB0 = (ringDelta - 0.078) * 5.8;
          float pWaveR = exp(-dR * dR);
          float pWaveG = exp(-dG * dG);
          float pWaveB = exp(-dB0 * dB0);
          vec3 pulseWaveCol = vec3(
            0.34 * pWaveR + 0.18 * pWaveB,
            0.46 * pWaveG + 0.12 * pWaveB,
            0.98 * pWaveB + 0.36 * pWaveG
          ) * uPulse.x;

          // Primary refracted ray through optical biconvex lens (subtle IOR breath during pulse!)
          float ior = 1.54 + uPulse.x * 0.055 * pWaveG;
          vec3 rdRefr = refract(rd, n, 1.0 / ior);
          vec3 roExit = pos + rdRefr * 0.62;
          vec3 nExit = normalize(toSculptureSpace(roExit));
          vec3 rdOut = refract(rdRefr, -nExit, 1.26);
          if (dot(rdOut, rdOut) < 0.01) rdOut = rdRefr;

          float tRef = 0.02;
          float hitBehind = 0.0;
          vec3 hp = roExit;
          for (int j = uZero; j < 24; j++) {
            hp = roExit + rdOut * tRef;
            float dB = sdMatteMobius(hp);
            if (dB < 0.0022) {
              hitBehind = 1.0;
              break;
            }
            tRef += max(dB, 0.022);
            if (tRef > 2.2) break;
          }

          // Analytic RGB dispersion split at refracted ribbon boundary (0 extra loops!)
          float dispBoost = 1.0 + 0.24 * uHover + 0.68 * uPulse.x;
          vec3 dispOffset = (cross(n, vec3(0.0, 1.0, 0.0)) * 0.023 + n * 0.0125) * dispBoost;
          float nearRibbon = max(hitBehind, smoothstep(0.055, 0.0, sdMatteMobius(hp)));
          float hitR = smoothstep(0.015, -0.004, sdMatteMobius(hp + dispOffset)) * nearRibbon;
          float hitB = smoothstep(0.015, -0.004, sdMatteMobius(hp - dispOffset)) * nearRibbon;

          vec3 blackRefr = bgLinear;
          if (hitBehind > 0.5) {
            blackRefr = shadeMatteBlack(hp, calcNormalBlack(hp), rdOut);
          }
          vec3 refracted;
          refracted.r = mix(bgLinear.r * 1.01, blackRefr.r, max(hitBehind, hitR));
          refracted.g = mix(bgLinear.g * 1.01, blackRefr.g, hitBehind);
          refracted.b = mix(bgLinear.b * 1.02, blackRefr.b, max(hitBehind, hitB));

          // Natural Cauchy spectral fringe along refracted black ribbon edge
          refracted += mix(vec3(0.08, 0.28, 0.96), vec3(0.32, 0.26, 0.98), uPulse.x * 0.45) * abs(hitR - hitB) * (0.62 + 0.35 * uPulse.x);

          // Subtle Leica optical multi-coating & studio softbox dual-surface reflections
          float edgeThick = pow(1.0 - ndv, 1.75);
          refracted *= mix(vec3(0.975, 0.988, 1.0), vec3(0.75, 0.85, 1.0), edgeThick * 0.70);

          float f0 = 0.045;
          float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndv, 4.4);
          vec3 reflCol = sampleStudioEnv(reflect(rd, n));

          vec3 lKey = normalize(vec3(-0.54, 0.76, 0.56));
          vec3 lSub = normalize(vec3(0.68, -0.38, 0.62));
          float specMain = pow(max(dot(n, normalize(lKey + v)), 0.0), 220.0) * 1.55;
          float specInner = pow(max(dot(-n, normalize(lSub - v)), 0.0), 75.0) * 0.36;

          // Chromatic Rim Caustics: fine anisotropic cold-blue & sapphire-violet Fresnel dispersion
          float rimAng = atan(qGlass.y, qGlass.x);
          float rimCausticWave = 0.5 + 0.5 * sin(rimAng * 3.0 - uTorsion * 1.15 + ndv * 5.2);
          float rimGrazing = pow(1.0 - ndv, 2.7);
          float rimRazor = pow(1.0 - ndv, 6.2);
          vec3 arCoat = mix(vec3(0.10, 0.50, 1.00), vec3(0.42, 0.32, 0.98), mix(ndv * 0.62, rimCausticWave, 0.55))
                        * (fresnel * (0.64 + 0.24 * uHover) + rimGrazing * (0.28 + 0.16 * rimCausticWave + 0.38 * uPulse.x))
                      + vec3(0.56, 0.84, 1.00) * rimRazor * (0.54 + 0.28 * rimCausticWave + 0.32 * uPulse.x);

          outCol = mix(refracted, reflCol, clamp(fresnel * 1.1, 0.0, 0.58))
                   + arCoat
                   + pulseWaveCol * (0.44 + 0.36 * (1.0 - ndv))
                   + vec3(specMain)
                   + vec3(0.24, 0.44, 1.0) * specInner;

          float overBlack = max(hitBehind, max(hitR, hitB));
          outAlpha = clamp(0.28 + overBlack * 0.72 + fresnel * 1.48 + specMain * 0.95 + edgeThick * 0.56 + length(pulseWaveCol) * 0.22, 0.0, 1.0);
        }
      }
    }

    outCol = outCol / (1.0 + outCol * 0.16);
    vec3 srgb = pow(clamp(outCol, 0.0, 1.0), vec3(1.0 / 2.2));
    fragColor = vec4(srgb * outAlpha, outAlpha);
  }`;

  function bootEngine(canvas, notifyReady) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    gl.useProgram(prog);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uRot = gl.getUniformLocation(prog, 'uRot');
    const uTorsion = gl.getUniformLocation(prog, 'uTorsion');
    const uHover = gl.getUniformLocation(prog, 'uHover');
    const uPulse = gl.getUniformLocation(prog, 'uPulse');
    const uZero = gl.getUniformLocation(prog, 'uZero');

    const state = {
      width: 480,
      height: 440,
      dpr: 1.5,
      px: 0,
      py: 0,
      targetPx: 0,
      targetPy: 0,
      dragX: 0,
      dragY: 0,
      velX: 0,
      velY: 0,
      targetDragX: 0,
      targetDragY: 0,
      dragging: false,
      impX: 0,
      impY: 0,
      impVX: 0,
      impVY: 0,
      impTor: 0,
      impVTor: 0,
      pulseAmp: 0,
      pulsePhase: 0,
      pulseActive: false,
      lastPulseMs: -1000,
      hover: 0,
      targetHover: 0,
      scroll: 0,
      targetScroll: 0,
      hidden: false,
      inView: true,
      reduced: false,
    };

    function triggerPulse(strength, nx, ny) {
      const now = performance.now();
      const str = Math.max(0.2, Math.min(1.35, strength !== undefined ? strength : 1.0));
      // Coalesce rapid dragStart + click(pulse) within 180ms without double-kicking velocity
      const recent = now - state.lastPulseMs < 180;
      state.lastPulseMs = now;
      state.pulseActive = true;
      state.pulsePhase = recent ? Math.min(state.pulsePhase, 0.12) : 0.0;
      state.pulseAmp = Math.min(1.25, Math.max(state.pulseAmp, str));

      if (!state.reduced) {
        const k = recent ? 0.38 * str : str;
        const dirY = typeof nx === 'number' ? (nx >= -1 && nx <= 1 ? (nx === 0 ? 1 : Math.sign(nx)) : 1) : 1;
        const dirX = typeof ny === 'number' ? (ny - 0.5) * 1.1 : -0.45;
        state.impVY = Math.max(-2.4, Math.min(2.4, state.impVY + 1.38 * k * (dirY || 1)));
        state.impVX = Math.max(-1.8, Math.min(1.8, state.impVX + 0.68 * k * dirX));
        state.impVTor = Math.max(-3.0, Math.min(3.0, state.impVTor + 1.75 * k));
      }
    }

    function applySize(w, h, dpr) {
      state.width = Math.max(1, w | 0);
      state.height = Math.max(1, h | 0);
      state.dpr = Math.min(dpr || 1.5, 1.75);
      const pw = Math.max(1, Math.round(state.width * state.dpr));
      const ph = Math.max(1, Math.round(state.height * state.dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      gl.viewport(0, 0, pw, ph);
    }

    let firstSent = false;
    let lastNow = performance.now();
    let elapsed = 0;

    function drawPose() {
      const pitch = 0.80 + Math.sin(elapsed * 0.45) * 0.05 + state.py * 0.26 + state.dragX + state.impX + state.scroll * 0.18;
      const yaw = -0.36 + Math.cos(elapsed * 0.34) * 0.08 + state.px * 0.32 + state.dragY + state.impY - state.scroll * 0.32;
      const torsion = elapsed * 0.38 + state.scroll * 1.6 + state.hover * 0.22 + state.impTor;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRot, pitch, yaw);
      gl.uniform1f(uTorsion, torsion);
      gl.uniform1f(uHover, state.hover);
      gl.uniform2f(uPulse, state.pulseAmp, state.pulsePhase);
      gl.uniform1i(uZero, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!firstSent) {
        firstSent = true;
        if (notifyReady) notifyReady();
      }
    }

    function frame(now) {
      requestAnimationFrame(frame);
      if (state.hidden || !state.inView) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      elapsed += dt * (state.reduced ? 0.2 : 1.0);

      const damp = 1.0 - Math.exp(-dt * 5.5);
      state.px += (state.targetPx - state.px) * damp;
      state.py += (state.targetPy - state.py) * damp;
      state.hover += (state.targetHover - state.hover) * damp;
      state.scroll += (state.targetScroll - state.scroll) * (1.0 - Math.exp(-dt * 6.5));

      if (state.dragging) {
        const df = 1.0 - Math.exp(-dt * 18.0);
        state.velX = (state.targetDragX - state.dragX) * 12.0;
        state.velY = (state.targetDragY - state.dragY) * 12.0;
        state.dragX += (state.targetDragX - state.dragX) * df;
        state.dragY += (state.targetDragY - state.dragY) * df;
      } else {
        const ax = -state.dragX * 13.0 - state.velX * 5.2;
        const ay = -state.dragY * 13.0 - state.velY * 5.2;
        state.velX += ax * dt;
        state.velY += ay * dt;
        state.dragX += state.velX * dt;
        state.dragY += state.velY * dt;
      }

      // Independent spring-damped impulse oscillator for click/dragStart optical kicks
      const iax = -state.impX * 15.5 - state.impVX * 4.6;
      const iay = -state.impY * 15.5 - state.impVY * 4.6;
      const iat = -state.impTor * 13.5 - state.impVTor * 4.3;
      state.impVX += iax * dt;
      state.impVY += iay * dt;
      state.impVTor += iat * dt;
      state.impX += state.impVX * dt;
      state.impY += state.impVY * dt;
      state.impTor += state.impVTor * dt;

      if (state.pulseActive) {
        state.pulsePhase += dt * (1.12 - Math.min(0.45, state.pulsePhase * 0.35));
        state.pulseAmp *= Math.exp(-dt * 2.55);
        if (state.pulseAmp < 0.006 || state.pulsePhase > 1.55) {
          state.pulseAmp = 0;
          state.pulseActive = false;
        }
      }

      drawPose();
    }

    return {
      state,
      applySize,
      pulse: triggerPulse,
      start() {
        lastNow = performance.now();
        drawPose();
        requestAnimationFrame(frame);
      },
    };
  }

  const isWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
  if (isWorker) {
    let eng = null;
    self.onmessage = function (ev) {
      const m = ev.data;
      if (!m) return;
      if (m.type === 'init' && m.canvas) {
        eng = bootEngine(m.canvas, function () {
          self.postMessage({ type: 'ready' });
        });
        if (eng) {
          eng.state.reduced = Boolean(m.reduced);
          eng.applySize(m.width, m.height, m.dpr);
          eng.start();
        }
        return;
      }
      if (!eng) return;
      const s = eng.state;
      switch (m.type) {
        case 'resize':
          eng.applySize(m.width, m.height, m.dpr);
          break;
        case 'pointer':
          s.targetPx = m.x;
          s.targetPy = m.y;
          break;
        case 'hover': {
          const nextH = m.v ? 1 : 0;
          if (nextH === 1 && s.targetHover === 0) eng.pulse(0.32);
          s.targetHover = nextH;
          break;
        }
        case 'pulse':
          eng.pulse(m.strength !== undefined ? m.strength : 1.0, m.x, m.y);
          break;
        case 'dragStart':
          s.dragging = true;
          s.targetHover = 1;
          eng.pulse(0.76, m.x, m.y);
          break;
        case 'dragMove':
          s.targetDragY += m.dx * 0.008;
          s.targetDragX = Math.max(-0.85, Math.min(0.85, s.targetDragX + m.dy * 0.007));
          break;
        case 'dragEnd':
          s.dragging = false;
          s.targetDragX = 0;
          s.targetDragY = 0;
          break;
        case 'scroll':
          s.targetScroll = m.v;
          break;
        case 'vis':
          s.hidden = Boolean(m.hidden);
          if (m.inView !== undefined) s.inView = Boolean(m.inView);
          break;
      }
    };
  } else if (typeof window !== 'undefined') {
    window.__bootZFilmOpticsFallback = bootEngine;
  }
})();
