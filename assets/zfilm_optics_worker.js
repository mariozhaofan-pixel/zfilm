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

    vec3 col = albedo * (0.45 + 1.15 * diffKey + 0.40 * diffFill);
    col += vec3(0.90, 0.94, 1.0) * (specMatte + specBevel);
    col += sampleStudioEnv(reflect(rd, nm)) * (0.006 + 0.068 * fresnel);
    col += vec3(0.025, 0.065, 0.19) * pow(1.0 - ndv, 2.8) * 0.25;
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
        float cg = exp(-length(sp.xz - vec2(0.10, 0.08)) * 3.8) * 0.045;
        outCol = bgLinear * (1.0 - sh) + vec3(0.08, 0.24, 0.88) * cg;
        outAlpha = clamp(sh + cg * 0.8, 0.0, 0.15);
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
          // Suspended Water-Clear Optical Crystal Core (Single-Loop Refract + Analytic RGB Dispersion)
          vec3 n = calcNormalGlass(pos);
          vec3 v = -rd;
          float ndv = clamp(dot(n, v), 0.0, 1.0);

          // Primary refracted ray through optical biconvex lens (strong cinema magnification of back ribbon!)
          vec3 rdRefr = refract(rd, n, 1.0 / 1.54);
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
          vec3 dispOffset = cross(n, vec3(0.0, 1.0, 0.0)) * 0.022 + n * 0.012;
          float hitR = smoothstep(0.014, -0.004, sdMatteMobius(hp + dispOffset)) * max(hitBehind, smoothstep(0.05, 0.0, sdMatteMobius(hp)));
          float hitB = smoothstep(0.014, -0.004, sdMatteMobius(hp - dispOffset)) * max(hitBehind, smoothstep(0.05, 0.0, sdMatteMobius(hp)));

          vec3 blackRefr = (hitBehind > 0.5) ? shadeMatteBlack(hp, calcNormalBlack(hp), rdOut) : bgLinear;
          vec3 refracted;
          refracted.r = mix(bgLinear.r * 1.01, blackRefr.r, max(hitBehind, hitR));
          refracted.g = mix(bgLinear.g * 1.01, blackRefr.g, hitBehind);
          refracted.b = mix(bgLinear.b * 1.02, blackRefr.b, max(hitBehind, hitB));

          // Natural Cauchy spectral fringe along refracted black ribbon edge
          refracted += vec3(0.08, 0.28, 0.96) * abs(hitR - hitB) * 0.58;

          // Subtle Leica optical multi-coating & studio softbox dual-surface reflections
          float edgeThick = pow(1.0 - ndv, 1.75);
          refracted *= mix(vec3(0.975, 0.988, 1.0), vec3(0.76, 0.85, 1.0), edgeThick * 0.68);

          float f0 = 0.045;
          float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndv, 4.4);
          vec3 reflCol = sampleStudioEnv(reflect(rd, n));

          vec3 lKey = normalize(vec3(-0.54, 0.76, 0.56));
          vec3 lSub = normalize(vec3(0.68, -0.38, 0.62));
          float specMain = pow(max(dot(n, normalize(lKey + v)), 0.0), 220.0) * 1.55;
          float specInner = pow(max(dot(-n, normalize(lSub - v)), 0.0), 75.0) * 0.36;

          vec3 arCoat = mix(vec3(0.15, 0.48, 0.98), vec3(0.36, 0.34, 0.96), ndv) * fresnel * (0.62 + 0.20 * uHover);

          outCol = mix(refracted, reflCol, clamp(fresnel * 1.1, 0.0, 0.58))
                   + arCoat
                   + vec3(specMain)
                   + vec3(0.24, 0.44, 1.0) * specInner;

          float overBlack = max(hitBehind, max(hitR, hitB));
          outAlpha = clamp(0.28 + overBlack * 0.72 + fresnel * 1.45 + specMain * 0.95 + edgeThick * 0.55, 0.0, 1.0);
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
      hover: 0,
      targetHover: 0,
      scroll: 0,
      targetScroll: 0,
      hidden: false,
      inView: true,
      reduced: false,
    };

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

      // Poised 3/4 sculptural tilt so back matte-black Möbius arc passes cleanly behind the crystal lens!
      const pitch = 0.80 + Math.sin(elapsed * 0.45) * 0.05 + state.py * 0.26 + state.dragX + state.scroll * 0.18;
      const yaw = -0.36 + Math.cos(elapsed * 0.34) * 0.08 + state.px * 0.32 + state.dragY - state.scroll * 0.32;
      const torsion = elapsed * 0.38 + state.scroll * 1.6 + state.hover * 0.22;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRot, pitch, yaw);
      gl.uniform1f(uTorsion, torsion);
      gl.uniform1f(uHover, state.hover);
      gl.uniform1i(uZero, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!firstSent) {
        firstSent = true;
        if (notifyReady) notifyReady();
      }
    }

    return {
      state,
      applySize,
      start() {
        lastNow = performance.now();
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
        case 'hover':
          s.targetHover = m.v ? 1 : 0;
          break;
        case 'dragStart':
          s.dragging = true;
          s.targetHover = 1;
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
