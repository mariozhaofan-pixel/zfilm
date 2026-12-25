import * as THREE from '/assets/three.module.min.js';

/**
 * ZFilm Optical Stage — Museum-Grade Daylight WebGL & Procedural 3D Sculpture
 * Built for Mario Zhao Fan (晚上睡不赵) · zfilm.cc
 *
 * Layer 1 (#zfBgWebgl):
 *   Full-viewport ambient GLSL liquid-silk & optical film-aperture caustic field
 *   over porcelain white (#F6F9FF), strictly luminance-bounded [0.91, 0.995].
 *
 * Layer 2 (#zfHeroSculpture):
 *   Interactive 3D Anamorphic Cinema Lens & Dispersive Prism Assembly with
 *   procedural studio softbox PMREM environment, 8 articulated iris blades,
 *   instanced 360° calibration ticks & follow-focus teeth, and 54 bokeh motes.
 */

const MAX_PIXEL_RATIO = 2;

const PALETTE = {
  porcelainHex: 0xf6f9ff,
  deepCobalt: '#1E3A8A',
  electricBlue: '#2563EB',
  irisIndigo: '#6366F1',
  softViolet: '#A855F7',
  iceCyan: '#38BDF8',
  titaniumLight: '#E8EEF8',
  titaniumMid: '#C7D3E6',
  slateCobalt: '#293C66',
};

const BG_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BG_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec2 uMouseVel;
  uniform float uScroll;
  uniform float uReducedMotion;

  // Compact 2D Simplex Noise (Ashima / Gustavson)
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
     -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  // Analytic curl-like harmonic flow vector for smooth silk displacement
  vec2 curlSilk(vec2 p, float t) {
    float eps = 0.015;
    float n1 = snoise(p + vec2(0.0, eps) + vec2(t * 0.09, -t * 0.06));
    float n2 = snoise(p - vec2(0.0, eps) + vec2(t * 0.09, -t * 0.06));
    float n3 = snoise(p + vec2(eps, 0.0) + vec2(-t * 0.07, t * 0.08));
    float n4 = snoise(p - vec2(eps, 0.0) + vec2(-t * 0.07, t * 0.08));
    return vec2((n1 - n2), -(n3 - n4)) / (2.0 * eps);
  }

  // Fine caustic interference filaments (film-aperture optical diffraction)
  float opticalCaustic(vec2 p, float t, float phaseShift) {
    float w1 = sin(p.x * 3.1 + p.y * 1.65 + t * 0.42 + phaseShift);
    float w2 = sin(p.x * -2.25 + p.y * 3.45 - t * 0.34 + w1 * 0.68);
    float w3 = cos(length(p - vec2(0.28, -0.06)) * 5.2 - t * 0.28 + w2 * 0.45);
    float ridgeA = pow(1.0 - abs(sin((w1 + w2) * 1.15)), 5.0);
    float ridgeB = pow(1.0 - abs(sin((w2 - w3) * 1.05)), 6.0);
    return clamp(ridgeA * 0.58 + ridgeB * 0.42, 0.0, 1.0);
  }

  // Subtle hash dither to prevent 8-bit gradient banding on porcelain tones
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

    float motionScale = mix(1.0, 0.22, uReducedMotion);
    float t = uTime * 0.36 * motionScale;
    float scrollShift = uScroll * 0.55;

    // Gentle refractive lens ripple centered on pointer
    vec2 toMouse = p - m;
    float distM = length(toMouse);
    float velMag = clamp(length(uMouseVel) * 14.0, 0.0, 1.0);
    float lensEnvelope = exp(-distM * distM * 4.2);
    float rippleWave = sin(distM * 11.5 - uTime * 2.1 * motionScale) * 0.016 * lensEnvelope * (0.45 + velMag * 0.85);
    vec2 refractDir = toMouse / max(distM, 0.001);
    vec2 warpedP = p + refractDir * (rippleWave - 0.022 * lensEnvelope);
    warpedP.y -= scrollShift * 0.22;

    // Breathing silk domain warp
    vec2 flow = curlSilk(warpedP * 0.82 + vec2(0.0, scrollShift * 0.14), t) * 0.13;
    vec2 silkCoord = warpedP * 1.15 + flow;

    float silkA = 0.5 + 0.5 * snoise(silkCoord + vec2(t * 0.14, -t * 0.10));
    float silkB = 0.5 + 0.5 * snoise(silkCoord * 1.45 - flow * 1.35 + vec2(-t * 0.11, t * 0.13));
    float silkFold = smoothstep(0.18, 0.86, silkA * 0.62 + silkB * 0.38);

    // Optical caustic lines with delicate spectral dispersion across RGB phases
    vec2 causticCoord = warpedP * 1.38 + flow * 1.45;
    float cR = opticalCaustic(causticCoord + vec2(0.014, 0.0), t, 0.0);
    float cG = opticalCaustic(causticCoord, t, 0.12);
    float cB = opticalCaustic(causticCoord - vec2(0.016, 0.008), t, 0.25);

    // Subtle film-aperture vignette rings anchored toward the right hero sculpture zone
    vec2 apertureCenter = vec2(0.26 * aspect, 0.04 - scrollShift * 0.18);
    float apertureDist = length(warpedP - apertureCenter);
    float apertureGlow = exp(-apertureDist * apertureDist * 1.65);
    float apertureRing = pow(1.0 - abs(sin(apertureDist * 7.8 - t * 0.45)), 9.0) * exp(-apertureDist * 1.45);

    // ZFilm daylight liquid-glass palette
    vec3 porcelain = vec3(0.9647, 0.9765, 1.0000); // #F6F9FF
    vec3 warmWhite = vec3(0.9725, 0.9804, 1.0000); // #F8FAFF
    vec3 iceSky    = vec3(0.5765, 0.7725, 0.9922); // #93C5FD
    vec3 cobaltMist= vec3(0.3765, 0.6471, 0.9804); // #60A5FA
    vec3 iris      = vec3(0.5059, 0.5490, 0.9725); // #818CF8
    vec3 lavender  = vec3(0.8667, 0.8392, 0.9961); // #DDD6FE

    // Compose airy daylight wash
    vec3 col = mix(porcelain, warmWhite, smoothstep(0.0, 1.0, uv.y));

    // Soft silk ribbons (very restrained alpha so editorial ink reads effortlessly)
    float iceMask = smoothstep(0.28, 0.92, silkA) * (0.45 + 0.55 * apertureGlow);
    float irisMask = smoothstep(0.34, 0.94, silkB) * (0.35 + 0.65 * (1.0 - uv.x * 0.45));
    float lavMask = smoothstep(0.42, 0.96, 1.0 - silkFold) * (0.35 + 0.65 * uv.y);

    col = mix(col, iceSky, iceMask * 0.105);
    col = mix(col, cobaltMist, smoothstep(0.45, 0.95, silkFold) * apertureGlow * 0.075);
    col = mix(col, iris, irisMask * 0.068);
    col = mix(col, lavender, lavMask * 0.14);

    // Delicate caustic interference filaments with micro-dispersion
    vec3 causticTint = vec3(
      mix(warmWhite.r, lavender.r, cR),
      mix(iceSky.g, warmWhite.g, cG * 0.7),
      mix(cobaltMist.b, iris.b, cB)
    );
    float causticStrength = (cR + cG + cB) * 0.3333;
    col = mix(col, causticTint, causticStrength * (0.055 + 0.045 * apertureGlow + 0.03 * lensEnvelope));

    // Luminous specular breath along caustic peaks and aperture diffraction ring
    col += vec3(0.022, 0.026, 0.034) * pow(causticStrength, 2.2);
    col += mix(iceSky, warmWhite, 0.68) * apertureRing * 0.042;
    col += vec3(0.018, 0.022, 0.028) * lensEnvelope * (0.55 + velMag * 0.45);

    // Strict daylight luminance guardrail: keep luminance within [0.915, 0.995]
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float targetLuma = clamp(luma, 0.915, 0.994);
    if (luma > 0.0001) {
      float lift = targetLuma - luma;
      col = clamp(col + vec3(lift), vec3(0.88), vec3(0.998));
    }

    // Subtle 8-bit anti-banding dither
    float dither = (hash12(gl_FragCoord.xy + fract(uTime) * 17.0) - 0.5) / 255.0;
    col = clamp(col + dither, 0.0, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ANAMORPHIC_GLINT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ANAMORPHIC_GLINT_FRAGMENT = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  uniform float uTime;
  uniform float uHover;

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r = length(centered);
    if (r > 1.0) discard;

    float fresnel = pow(1.0 - abs(dot(normalize(vNormalWorld), normalize(vViewDir))), 2.2);
    float sweep = sin(uTime * 0.75) * 0.14;
    float horizStreak = exp(-pow((centered.y - sweep) * 6.4, 2.0)) * exp(-pow(centered.x * 1.18, 2.0));
    float rimArc = smoothstep(0.62, 0.97, r) * (1.0 - smoothstep(0.95, 1.0, r));

    vec3 cyan = vec3(0.220, 0.741, 0.973);   // #38BDF8
    vec3 cobalt = vec3(0.145, 0.388, 0.922); // #2563EB
    vec3 iris = vec3(0.388, 0.400, 0.945);   // #6366F1

    vec3 col = mix(cobalt, cyan, 0.5 + 0.5 * centered.x);
    col = mix(col, iris, rimArc * 0.55);

    float intensity = (horizStreak * (0.20 + 0.12 * uHover) + rimArc * (0.14 + 0.18 * fresnel));
    float alpha = clamp(intensity * (1.0 - smoothstep(0.86, 1.0, r)), 0.0, 0.36);

    gl_FragColor = vec4(col, alpha);
  }
`;

const BOKEH_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aColorMix;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScroll;
  uniform float uHover;

  varying float vColorMix;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;

    // Gentle helical drift along the optical axis
    float angle = t * 0.24;
    float ca = cos(angle);
    float sa = sin(angle);
    vec2 rotXY = mat2(ca, -sa, sa, ca) * pos.xy;
    pos.x = rotXY.x + sin(t * 0.7) * 0.08;
    pos.y = rotXY.y + cos(t * 0.62) * 0.08;
    pos.z += sin(t * 0.45 + uScroll * 2.2) * 0.24;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depth = max(-mvPosition.z, 1.2);
    float breathe = 0.85 + 0.22 * sin(t * 1.15);
    gl_PointSize = clamp(aScale * breathe * (1.0 + uHover * 0.14) * uPixelRatio * (168.0 / depth), 2.5, 44.0);

    vColorMix = aColorMix;
    float depthFade = smoothstep(8.2, 2.8, depth) * smoothstep(1.3, 2.5, depth);
    vAlpha = depthFade * (0.30 + 0.22 * sin(t * 0.9 + 1.1));
  }
`;

const BOKEH_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying float vColorMix;
  varying float vAlpha;

  void main() {
    // Anamorphic oval cinema bokeh disc (slight 1:1.18 vertical stretch)
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    uv.x *= 1.18;
    float r = length(uv);
    if (r > 1.0) discard;

    // Soft translucent core + subtle optical spherical-aberration rim ring
    float core = smoothstep(1.0, 0.18, r) * 0.55;
    float rim = exp(-pow((r - 0.72) * 5.2, 2.0)) * 0.62;
    float shape = clamp(core + rim, 0.0, 1.0) * (1.0 - smoothstep(0.84, 1.0, r));

    vec3 iceCyan = vec3(0.220, 0.741, 0.973);     // #38BDF8
    vec3 electric = vec3(0.145, 0.388, 0.922);    // #2563EB
    vec3 irisIndigo = vec3(0.388, 0.400, 0.945);  // #6366F1
    vec3 softViolet = vec3(0.659, 0.333, 0.969);  // #A855F7

    vec3 col;
    if (vColorMix < 0.33) {
      col = mix(iceCyan, electric, vColorMix / 0.33);
    } else if (vColorMix < 0.66) {
      col = mix(electric, irisIndigo, (vColorMix - 0.33) / 0.33);
    } else {
      col = mix(irisIndigo, softViolet, (vColorMix - 0.66) / 0.34);
    }

    // Brighten center slightly for daylight porcelain clarity
    col = mix(col, vec3(0.95, 0.97, 1.0), core * 0.35);

    gl_FragColor = vec4(col, shape * vAlpha);
  }
`;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getNormalizedScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const maxScroll = Math.max(
    1,
    (document.documentElement?.scrollHeight || 0) - window.innerHeight
  );
  return clamp((window.scrollY || window.pageYOffset || 0) / maxScroll, 0, 1);
}

function isWebGLSupported() {
  try {
    if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
    const probe = document.createElement('canvas');
    const gl =
      probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      probe.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

function createCanvasElement(canvasOrId) {
  if (!canvasOrId || typeof document === 'undefined') return null;
  if (canvasOrId instanceof HTMLCanvasElement) return canvasOrId;
  if (typeof canvasOrId === 'string') {
    const cleanId = canvasOrId.startsWith('#') ? canvasOrId.slice(1) : canvasOrId;
    const el = document.getElementById(cleanId);
    return el instanceof HTMLCanvasElement ? el : null;
  }
  return null;
}

function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = mat[key];
          if (val && typeof val === 'object' && typeof val.dispose === 'function') {
            val.dispose();
          }
        }
        if (typeof mat.dispose === 'function') mat.dispose();
      }
    }
  });
}

/**
 * Procedural High-Key Studio Softbox Environment (baked via PMREMGenerator)
 * Zero external HDRI downloads; creates crisp Leica/Apple studio reflections
 * with subtle ZFilm cobalt/iris/cyan spectral rim highlights.
 */
function buildStudioEnvironment(renderer) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#eef4ff');

  // Enclosing porcelain studio cyclorama dome
  const domeGeo = new THREE.SphereGeometry(24, 32, 24);
  const domeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f1f6ff'),
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const addPanel = (colorHex, intensity, size, pos, lookAtTarget = [0, 0, 0]) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const color = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAtTarget[0], lookAtTarget[1], lookAtTarget[2]);
    envScene.add(mesh);
  };

  // Large overhead daylight studio softbox (primary specular sweep)
  addPanel('#ffffff', 2.8, [16, 10], [0, 12, 2]);
  // Right key pure porcelain softbox
  addPanel('#f8faff', 2.3, [10, 12], [11, 3.5, 7]);
  // Left cool ice-cyan architectural fill strip
  addPanel('#bae6fd', 2.0, [9, 13], [-11, 2.5, 5]);
  // Electric cobalt grazing rim strip for iconic cinema glass refraction
  addPanel('#2563eb', 2.4, [4.5, 14], [-9, -2.5, -8]);
  // Iris indigo grazing rim strip
  addPanel('#6366f1', 2.1, [4.2, 13], [9.5, -1.5, -7.5]);
  // Soft violet upper-back spectral accent
  addPanel('#c084fc', 1.65, [8, 3.5], [2, 8.5, -10]);
  // Ice cyan lower-front optical catchlight strip
  addPanel('#38bdf8', 1.85, [11, 2.4], [0, -5.5, 9]);
  // Porcelain floor bounce card (keeps metallic undersides luminous & clean)
  addPanel('#e6efff', 1.35, [20, 20], [0, -11, 0]);

  // Crisp studio tube accents for razor-sharp specular pinstripes on beveled titanium
  const tubeGeo = new THREE.CylinderGeometry(0.18, 0.18, 12, 12);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff').multiplyScalar(3.4),
  });
  const tubeA = new THREE.Mesh(tubeGeo, tubeMat);
  tubeA.position.set(-5.5, 8.5, 6.5);
  tubeA.rotation.z = Math.PI * 0.36;
  envScene.add(tubeA);

  const tubeB = new THREE.Mesh(tubeGeo, tubeMat);
  tubeB.position.set(6.5, 7.2, 5.5);
  tubeB.rotation.z = -Math.PI * 0.28;
  envScene.add(tubeB);

  const envRT = pmremGenerator.fromScene(envScene, 0.035);
  disposeObject3D(envScene);
  pmremGenerator.dispose();

  return envRT;
}

/**
 * Generates an outward-normal closed biconvex/meniscus lens LatheGeometry
 * centered on Z (after PI/2 X-rotation).
 */
function createAsphericLensGeometry({
  radius = 0.84,
  edgeThickness = 0.11,
  frontBulge = 0.26,
  backBulge = 0.12,
  radialSegments = 88,
  profileSteps = 22,
} = {}) {
  const pts = [];
  const halfEdge = edgeThickness * 0.5;
  const eps = 0.0008;

  // 1. Rear optical surface: center -> outer rim (normals point -Y -> -Z after rotation)
  for (let i = 0; i <= profileSteps; i++) {
    const u = i / profileSteps;
    const r = Math.max(eps, u * radius);
    // Aspheric sag curve (spherical + subtle 4th-order cinema correction)
    const sag = backBulge * Math.pow(1 - u * u, 0.72) * (1 - 0.08 * u * u);
    const y = -halfEdge - sag;
    pts.push(new THREE.Vector2(r, y));
  }

  // 2. Ground cylindrical rim edge: rear rim -> front rim (normals point +R)
  pts.push(new THREE.Vector2(radius, -halfEdge));
  pts.push(new THREE.Vector2(radius, halfEdge));

  // 3. Front convex aspheric surface: outer rim -> center (normals point +Y -> +Z after rotation)
  for (let i = profileSteps; i >= 0; i--) {
    const u = i / profileSteps;
    const r = Math.max(eps, u * radius);
    const sag = frontBulge * Math.pow(1 - u * u, 0.68) * (1 - 0.06 * u * u);
    const y = halfEdge + sag;
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a precision machined cinema lens barrel ring via LatheGeometry
 * oriented along the Z optical axis.
 */
function createLatheRingGeometry(profilePoints, radialSegments = 96) {
  const vecs = profilePoints.map(([r, z]) => new THREE.Vector2(r, z));
  const geo = new THREE.LatheGeometry(vecs, radialSegments);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single curved cinema iris aperture blade anchored at local pivot (0, 0).
 * Rotating blade.rotation.z positively sweeps the blade smoothly inward toward
 * the optical center at (-pivotRadius, 0) without ever protruding outside the barrel.
 */
function createIrisBladeGeometry(pivotRadius = 0.88) {
  const outerR = 0.915;
  const arcSteps = 12;
  const maxArcAngle = 0.94;
  const shape = new THREE.Shape();

  // Start near pivot heel
  shape.moveTo(-0.08, -0.04);
  shape.quadraticCurveTo(0.04, -0.05, 0.04, 0.04);

  // Outer curved arc hugging the internal barrel wall
  for (let i = 1; i <= arcSteps; i++) {
    const a = (i / arcSteps) * maxArcAngle;
    const x = -pivotRadius + outerR * Math.cos(a);
    const y = outerR * Math.sin(a);
    shape.lineTo(x, y);
  }

  // Smooth rounded tip & crisp cinema aperture chord edge returning to pivot
  const tipX = -pivotRadius + outerR * Math.cos(maxArcAngle);
  const tipY = outerR * Math.sin(maxArcAngle);
  shape.quadraticCurveTo(tipX - 0.06, tipY - 0.04, tipX - 0.05, tipY - 0.14);
  shape.quadraticCurveTo(-0.24, 0.34, -0.14, 0.04);
  shape.quadraticCurveTo(-0.12, -0.03, -0.08, -0.04);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0075);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a beveled octagonal dispersive optical prism core.
 */
function createDispersivePrismGeometry(radius = 0.33, depth = 0.22) {
  const sides = 8;
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 12,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Layer 1: Full-Viewport Ambient GLSL Breathing Silk & Optical Caustics Stage
 */
function createBackgroundStage(canvas, sharedState) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setClearColor(PALETTE.porcelainHex, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0.58, 0.48) },
    uMouseVel: { value: new THREE.Vector2(0, 0) },
    uScroll: { value: 0 },
    uReducedMotion: { value: sharedState.reducedMotion ? 1 : 0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: BG_VERTEX_SHADER,
    fragmentShader: BG_FRAGMENT_SHADER,
    uniforms,
    depthWrite: false,
    depthTest: false,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  let contextLost = false;
  const smoothMouse = new THREE.Vector2(0.58, 0.48);
  const prevMouse = new THREE.Vector2(0.58, 0.48);
  const smoothVel = new THREE.Vector2(0, 0);

  const resize = () => {
    const parent = canvas.parentElement;
    const width = Math.max(1, canvas.clientWidth || parent?.clientWidth || window.innerWidth);
    const height = Math.max(1, canvas.clientHeight || parent?.clientHeight || window.innerHeight);
    const pr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    renderer.setPixelRatio(pr);
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width * pr, height * pr);
  };

  resize();

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  }
  window.addEventListener('resize', resize, { passive: true });

  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    resize();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  const update = (dt, elapsed) => {
    if (contextLost) return;
    const damp = 1 - Math.exp(-dt * 4.2);
    prevMouse.copy(smoothMouse);
    smoothMouse.x += (sharedState.pointerNorm.x - smoothMouse.x) * damp;
    smoothMouse.y += (1 - sharedState.pointerNorm.y - smoothMouse.y) * damp;

    const instVx = (smoothMouse.x - prevMouse.x) / Math.max(dt, 0.008);
    const instVy = (smoothMouse.y - prevMouse.y) / Math.max(dt, 0.008);
    const velDamp = 1 - Math.exp(-dt * 6.0);
    smoothVel.x += (clamp(instVx, -2.5, 2.5) - smoothVel.x) * velDamp;
    smoothVel.y += (clamp(instVy, -2.5, 2.5) - smoothVel.y) * velDamp;

    uniforms.uTime.value = elapsed;
    uniforms.uMouse.value.copy(smoothMouse);
    uniforms.uMouseVel.value.copy(smoothVel);
    uniforms.uScroll.value = sharedState.smoothScroll;
    uniforms.uReducedMotion.value = sharedState.reducedMotion ? 1 : 0;

    renderer.render(scene, camera);
  };

  const destroy = () => {
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    disposeObject3D(scene);
    renderer.dispose();
  };

  return { renderer, scene, camera, uniforms, resize, update, destroy };
}

/**
 * Layer 2: Interactive 3D Anamorphic Cinema Optical Sculpture Stage
 */
function createHeroSculptureStage(canvas, sharedState) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  // Porcelain clear RGB with alpha=0 ensures transmissive glass refracts clean
  // daylight porcelain instead of black over transparent canvas regions.
  renderer.setClearColor(PALETTE.porcelainHex, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 45);
  camera.position.set(0, 0.08, 6.2);

  // Bake procedural daylight studio softbox environment
  const envRT = buildStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // Sculptural daylight studio lighting rig
  const hemiLight = new THREE.HemisphereLight('#ffffff', '#dbeafe', 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffffff', 1.35);
  keyLight.position.set(4.5, 6.0, 5.5);
  scene.add(keyLight);

  const rimBlueLight = new THREE.DirectionalLight('#60a5fa', 1.2);
  rimBlueLight.position.set(-5.2, 2.2, -4.5);
  scene.add(rimBlueLight);

  const irisCoreLight = new THREE.PointLight('#818cf8', 1.85, 11, 1.6);
  irisCoreLight.position.set(0.6, 0.4, 2.2);
  scene.add(irisCoreLight);

  // Master interactive root group
  const sculptureRoot = new THREE.Group();
  scene.add(sculptureRoot);

  // Subtle tilt carrier for float & drag choreography
  const assemblyGroup = new THREE.Group();
  sculptureRoot.add(assemblyGroup);

  // --- Shared Physical Materials ---
  const anamorphicGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f8ff'),
    transmission: 0.95,
    ior: 1.54,
    thickness: 2.1,
    roughness: 0.035,
    metalness: 0.0,
    iridescence: 0.92,
    iridescenceIOR: 1.38,
    iridescenceThicknessRange: [180, 540],
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    dispersion: 0.62,
    attenuationColor: new THREE.Color('#93c5fd'),
    attenuationDistance: 1.35,
    envMapIntensity: 1.5,
  });

  const rearDoubletGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef4ff'),
    transmission: 0.93,
    ior: 1.58,
    thickness: 1.7,
    roughness: 0.04,
    metalness: 0.0,
    iridescence: 0.78,
    iridescenceIOR: 1.34,
    iridescenceThicknessRange: [220, 480],
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    dispersion: 0.45,
    attenuationColor: new THREE.Color('#818cf8'),
    attenuationDistance: 1.3,
    envMapIntensity: 1.4,
  });

  const prismCrystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef2ff'),
    transmission: 0.92,
    ior: 1.66,
    thickness: 2.2,
    roughness: 0.02,
    metalness: 0.0,
    iridescence: 1.0,
    iridescenceIOR: 1.44,
    iridescenceThicknessRange: [140, 620],
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    dispersion: 0.85,
    attenuationColor: new THREE.Color('#6366f1'),
    attenuationDistance: 0.92,
    envMapIntensity: 1.75,
  });

  const titaniumSatinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cad6ea'),
    metalness: 0.88,
    roughness: 0.23,
    clearcoat: 0.48,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.25,
  });

  const titaniumSilverMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d9e4f5'),
    metalness: 0.9,
    roughness: 0.17,
    clearcoat: 0.5,
    clearcoatRoughness: 0.12,
    iridescence: 0.16,
    iridescenceIOR: 1.3,
    envMapIntensity: 1.4,
  });

  const anodizedCobaltMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(PALETTE.electricBlue),
    metalness: 0.84,
    roughness: 0.24,
    clearcoat: 0.6,
    clearcoatRoughness: 0.14,
    iridescence: 0.28,
    iridescenceIOR: 1.38,
    envMapIntensity: 1.45,
  });

  const deepCobaltTickMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.deepCobalt),
    metalness: 0.65,
    roughness: 0.26,
  });

  const irisBladeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1d2e54'),
    metalness: 0.84,
    roughness: 0.26,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
    iridescence: 0.26,
    iridescenceIOR: 1.36,
    envMapIntensity: 1.2,
  });

  const accentCyanMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PALETTE.iceCyan),
    emissive: new THREE.Color('#2563eb'),
    emissiveIntensity: 0.55,
    metalness: 0.3,
    roughness: 0.18,
  });

  // =========================================================================
  // 1. PRECISION ANODIZED TITANIUM CINEMA BARREL HOUSING
  // =========================================================================
  const housingGroup = new THREE.Group();
  assemblyGroup.add(housingGroup);

  // Main stepped outer barrel (Lathe profile along Z, outward normals)
  const mainBarrelProfile = [
    [0.86, -0.78],
    [0.94, -0.78],
    [0.98, -0.72],
    [0.98, -0.58],
    [1.06, -0.52],
    [1.06, -0.24],
    [1.02, -0.20],
    [1.02, 0.14],
    [1.10, 0.20],
    [1.10, 0.50],
    [1.14, 0.56],
    [1.14, 0.72],
    [1.07, 0.78],
    [0.96, 0.78],
    [0.92, 0.68],
    [0.90, 0.28],
    [0.90, -0.34],
    [0.86, -0.66],
    [0.86, -0.78],
  ];
  const mainBarrelMesh = new THREE.Mesh(
    createLatheRingGeometry(mainBarrelProfile, 96),
    titaniumSatinMat
  );
  housingGroup.add(mainBarrelMesh);

  // Polished chamfered front retaining bezel
  const frontBezelProfile = [
    [0.86, 0.66],
    [0.96, 0.66],
    [1.06, 0.76],
    [1.06, 0.81],
    [0.98, 0.84],
    [0.89, 0.78],
    [0.86, 0.66],
  ];
  const frontBezelMesh = new THREE.Mesh(
    createLatheRingGeometry(frontBezelProfile, 96),
    titaniumSilverMat
  );
  housingGroup.add(frontBezelMesh);

  // Rear PL-inspired bayonet flange + cobalt index groove
  const rearCollarProfile = [
    [0.74, -0.92],
    [0.90, -0.92],
    [0.94, -0.86],
    [0.94, -0.77],
    [0.84, -0.77],
    [0.74, -0.84],
    [0.74, -0.92],
  ];
  const rearCollarMesh = new THREE.Mesh(
    createLatheRingGeometry(rearCollarProfile, 84),
    titaniumSilverMat
  );
  housingGroup.add(rearCollarMesh);

  // Subtle recessed cobalt optical trim ring at front lip
  const frontAccentTrim = new THREE.Mesh(
    new THREE.TorusGeometry(1.115, 0.015, 18, 96),
    anodizedCobaltMat
  );
  frontAccentTrim.position.z = 0.54;
  housingGroup.add(frontAccentTrim);

  // Second fine iris-silver witness ring near rear collar
  const rearAccentTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.985, 0.012, 16, 84),
    anodizedCobaltMat
  );
  rearAccentTrim.position.z = -0.64;
  housingGroup.add(rearAccentTrim);

  // =========================================================================
  // 2. COBALT FOLLOW-FOCUS GEAR RING (72 Instanced Micro-Teeth)
  // =========================================================================
  const focusRingGroup = new THREE.Group();
  assemblyGroup.add(focusRingGroup);

  const focusBandProfile = [
    [1.03, -0.22],
    [1.095, -0.20],
    [1.095, 0.12],
    [1.03, 0.14],
    [1.03, -0.22],
  ];
  const focusBandMesh = new THREE.Mesh(
    createLatheRingGeometry(focusBandProfile, 96),
    anodizedCobaltMat
  );
  focusRingGroup.add(focusBandMesh);

  const toothCount = 72;
  const toothGeo = new THREE.BoxGeometry(0.032, 0.022, 0.25);
  const gearTeethMesh = new THREE.InstancedMesh(toothGeo, titaniumSilverMat, toothCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < toothCount; i++) {
    const angle = (i / toothCount) * Math.PI * 2;
    const r = 1.105;
    dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, -0.04);
    dummy.rotation.set(0, 0, angle);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    gearTeethMesh.setMatrixAt(i, dummy.matrix);
  }
  gearTeethMesh.instanceMatrix.needsUpdate = true;
  focusRingGroup.add(gearTeethMesh);

  // =========================================================================
  // 3. 360° CALIBRATION SCALE RING (96 Instanced Micro-Ticks + Index Gem)
  // =========================================================================
  const scaleRingGroup = new THREE.Group();
  assemblyGroup.add(scaleRingGroup);

  const tickCount = 96;
  const tickGeo = new THREE.BoxGeometry(0.012, 0.011, 0.08);
  const ticksMesh = new THREE.InstancedMesh(tickGeo, deepCobaltTickMat, tickCount);
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 8 === 0;
    const isMedium = !isMajor && i % 4 === 0;
    const r = 1.106;
    dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.35);
    dummy.rotation.set(0, 0, angle);
    dummy.scale.set(
      isMajor ? 1.45 : 1.0,
      isMajor ? 1.5 : isMedium ? 1.15 : 0.78,
      isMajor ? 1.65 : isMedium ? 1.15 : 0.72
    );
    dummy.updateMatrix();
    ticksMesh.setMatrixAt(i, dummy.matrix);
  }
  ticksMesh.instanceMatrix.needsUpdate = true;
  scaleRingGroup.add(ticksMesh);

  // Luminous cinema index witness dot at 12 o'clock
  const witnessGem = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 18, 18),
    accentCyanMat
  );
  witnessGem.position.set(0, 1.122, 0.35);
  scaleRingGroup.add(witnessGem);

  // =========================================================================
  // 4. 8 ARTICULATED IRIS APERTURE BLADES (Nodal Plane)
  // =========================================================================
  const irisGroup = new THREE.Group();
  irisGroup.position.z = -0.05;
  assemblyGroup.add(irisGroup);

  const bladeCount = 8;
  const bladePivotRadius = 0.88;
  const bladeGeo = createIrisBladeGeometry(bladePivotRadius);
  const irisBlades = [];

  for (let i = 0; i < bladeCount; i++) {
    const baseAngle = (i / bladeCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(
      Math.cos(baseAngle) * bladePivotRadius,
      Math.sin(baseAngle) * bladePivotRadius,
      (i - bladeCount * 0.5) * 0.0024 // Micro-stagger prevents overlapping Z-fighting
    );
    pivot.rotation.z = baseAngle;

    const bladeMesh = new THREE.Mesh(bladeGeo, irisBladeMat);
    pivot.add(bladeMesh);
    irisGroup.add(pivot);
    irisBlades.push(bladeMesh);
  }

  // Thin internal retaining ring framing the iris assembly
  const irisRetainerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.895, 0.014, 16, 84),
    titaniumSilverMat
  );
  irisRetainerRing.position.z = 0.02;
  irisGroup.add(irisRetainerRing);

  // =========================================================================
  // 5. CORE DISPERSIVE ANAMORPHIC OPTICAL ASSEMBLY
  // =========================================================================
  const opticsGroup = new THREE.Group();
  assemblyGroup.add(opticsGroup);

  // Front precision biconvex aspheric anamorphic glass element
  const frontLensGeo = createAsphericLensGeometry({
    radius: 0.87,
    edgeThickness: 0.14,
    frontBulge: 0.29,
    backBulge: 0.11,
    radialSegments: 96,
    profileSteps: 24,
  });
  const frontLensMesh = new THREE.Mesh(frontLensGeo, anamorphicGlassMat);
  frontLensMesh.position.z = 0.50;
  // Subtle vertical anamorphic oval proportion
  frontLensMesh.scale.set(0.97, 1.035, 1.0);
  opticsGroup.add(frontLensMesh);

  // Rear biconvex optical doublet element
  const rearLensGeo = createAsphericLensGeometry({
    radius: 0.78,
    edgeThickness: 0.12,
    frontBulge: 0.15,
    backBulge: 0.21,
    radialSegments: 84,
    profileSteps: 20,
  });
  const rearLensMesh = new THREE.Mesh(rearLensGeo, rearDoubletGlassMat);
  rearLensMesh.position.z = -0.52;
  opticsGroup.add(rearLensMesh);

  // Floating Internal Sculpted Optical Waveguide & Dispersive Crystal Prism
  const prismCoreGroup = new THREE.Group();
  prismCoreGroup.position.z = 0.12;
  opticsGroup.add(prismCoreGroup);

  // Twisted Möbius-Torus optical waveguide resonator
  const waveguideGeo = new THREE.TorusKnotGeometry(0.35, 0.068, 160, 28, 2, 3);
  waveguideGeo.scale(1.0, 1.0, 0.62);
  const waveguideMesh = new THREE.Mesh(waveguideGeo, prismCrystalMat);
  prismCoreGroup.add(waveguideMesh);

  // Central beveled octagonal crystal prism
  const innerPrismMesh = new THREE.Mesh(
    createDispersivePrismGeometry(0.25, 0.18),
    prismCrystalMat
  );
  prismCoreGroup.add(innerPrismMesh);

  // Hair-thin luminous cobalt inner resonator wire
  const coreHaloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.007, 14, 96),
    anodizedCobaltMat
  );
  coreHaloRing.rotation.x = Math.PI * 0.18;
  prismCoreGroup.add(coreHaloRing);

  // Subtle anamorphic optical coating horizontal glint plane at front vertex
  const glintUniforms = {
    uTime: { value: 0 },
    uHover: { value: 0 },
  };
  const glintMat = new THREE.ShaderMaterial({
    vertexShader: ANAMORPHIC_GLINT_VERTEX,
    fragmentShader: ANAMORPHIC_GLINT_FRAGMENT,
    uniforms: glintUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const glintPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 1.74), glintMat);
  glintPlane.position.z = 0.87;
  opticsGroup.add(glintPlane);

  // =========================================================================
  // 6. FLOATING PRECISION ORBITAL RETICLE ARCS
  // =========================================================================
  const orbitalGroup = new THREE.Group();
  assemblyGroup.add(orbitalGroup);

  const outerOrbitA = new THREE.Mesh(
    new THREE.TorusGeometry(1.46, 0.0075, 14, 120),
    titaniumSilverMat
  );
  outerOrbitA.rotation.set(0.54, -0.32, 0.18);
  orbitalGroup.add(outerOrbitA);

  const outerOrbitB = new THREE.Mesh(
    new THREE.TorusGeometry(1.64, 0.005, 12, 120, Math.PI * 1.45),
    anodizedCobaltMat
  );
  outerOrbitB.rotation.set(-0.48, 0.42, 0.9);
  orbitalGroup.add(outerOrbitB);

  // Micro optical calibration satellites riding the orbital arcs
  const nodeGeo = new THREE.SphereGeometry(0.022, 16, 16);
  const orbitNodeA = new THREE.Mesh(nodeGeo, accentCyanMat);
  orbitNodeA.position.set(1.46, 0, 0);
  outerOrbitA.add(orbitNodeA);

  const orbitNodeB = new THREE.Mesh(nodeGeo, anodizedCobaltMat);
  orbitNodeB.position.set(-1.46, 0, 0);
  outerOrbitA.add(orbitNodeB);

  // =========================================================================
  // 7. FLOATING OPTICAL BOKEH & LIGHT-RAY MICRO-MOTES (54 Particles)
  // =========================================================================
  const moteCount = 54;
  const motePositions = new Float32Array(moteCount * 3);
  const moteScales = new Float32Array(moteCount);
  const motePhases = new Float32Array(moteCount);
  const moteSpeeds = new Float32Array(moteCount);
  const moteColors = new Float32Array(moteCount);

  // Deterministic golden-angle distribution for balanced, museum-clean composition
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < moteCount; i++) {
    const t = (i + 0.5) / moteCount;
    const theta = i * goldenAngle * 2.3;
    const radius = 1.25 + (i % 7) * 0.18 + Math.sin(i * 1.9) * 0.16;
    const z = (t - 0.5) * 3.1;
    motePositions[i * 3] = Math.cos(theta) * radius;
    motePositions[i * 3 + 1] = Math.sin(theta) * radius * 0.92;
    motePositions[i * 3 + 2] = z;

    moteScales[i] = 0.24 + ((i * 37) % 100) / 100 * 0.44;
    motePhases[i] = i * 0.87;
    moteSpeeds[i] = 0.35 + ((i * 53) % 100) / 100 * 0.48;
    moteColors[i] = (i * 0.6180339887) % 1;
  }

  const bokehGeo = new THREE.BufferGeometry();
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  bokehGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));
  bokehGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  bokehGeo.setAttribute('aSpeed', new THREE.BufferAttribute(moteSpeeds, 1));
  bokehGeo.setAttribute('aColorMix', new THREE.BufferAttribute(moteColors, 1));

  const bokehUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) },
    uScroll: { value: 0 },
    uHover: { value: 0 },
  };

  const bokehMat = new THREE.ShaderMaterial({
    vertexShader: BOKEH_VERTEX_SHADER,
    fragmentShader: BOKEH_FRAGMENT_SHADER,
    uniforms: bokehUniforms,
    transparent: true,
    depthWrite: false,
  });

  const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
  scene.add(bokehPoints);

  // =========================================================================
  // INTERACTION STATE (Spring-Damped Parallax + Elastic Click-Drag Inspection)
  // =========================================================================
  let isDragging = false;
  let isHovering = false;
  let isVisible = true;
  let contextLost = false;
  let activePointerId = null;
  let lastDragX = 0;
  let lastDragY = 0;

  // Elastic spring state for drag offset (returns gracefully to 0 on release)
  const dragAngle = { x: 0, y: 0 };
  const dragVelocity = { x: 0, y: 0 };
  const targetDrag = { x: 0, y: 0 };

  const parallax = { x: 0, y: 0 };
  let hoverBlend = 0;
  let apertureCurrent = 0.24;

  // Base resting 3/4 isometric cinema pose revealing full stepped barrel, cobalt focus gear & internal prism
  const basePose = { x: 0.27, y: -0.64, z: -0.13 };

  canvas.style.touchAction = 'pan-y';
  canvas.style.cursor = 'grab';

  const onPointerEnter = () => {
    isHovering = true;
    if (!isDragging) canvas.style.cursor = 'grab';
  };

  const onPointerLeave = () => {
    isHovering = false;
    if (!isDragging) canvas.style.cursor = 'grab';
  };

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    activePointerId = e.pointerId;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    canvas.style.cursor = 'grabbing';
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture rejection
    }
  };

  const onPointerMoveCanvas = (e) => {
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;

    targetDrag.y += dx * 0.0095;
    targetDrag.x = clamp(targetDrag.x + dy * 0.0075, -0.82, 0.82);
  };

  const endDrag = (e) => {
    if (!isDragging) return;
    if (activePointerId !== null && e?.pointerId !== undefined && e.pointerId !== activePointerId) {
      return;
    }
    isDragging = false;
    activePointerId = null;
    canvas.style.cursor = 'grab';
    // Elastic return target resets cleanly to neutral pose
    targetDrag.x = 0;
    targetDrag.y = 0;
  };

  canvas.addEventListener('pointerenter', onPointerEnter, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMoveCanvas);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  window.addEventListener('pointerup', endDrag, { passive: true });

  // ResizeObserver & responsive camera framing
  const resize = () => {
    const parent = canvas.parentElement;
    const width = Math.max(1, canvas.clientWidth || parent?.clientWidth || 520);
    const height = Math.max(1, canvas.clientHeight || parent?.clientHeight || 520);
    const pr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

    renderer.setPixelRatio(pr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    // Auto-frame camera distance smoothly for narrow portrait or wide containers
    const minAspect = Math.min(camera.aspect, 1.0);
    camera.position.z = clamp(6.05 / Math.max(minAspect, 0.68), 5.6, 8.2);
    camera.updateProjectionMatrix();

    bokehUniforms.uPixelRatio.value = pr;
  };

  resize();

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  }
  window.addEventListener('resize', resize, { passive: true });

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === canvas) {
            isVisible = entry.isIntersecting;
          }
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(canvas);
  }

  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
    resize();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  const setHover = (hovering) => {
    isHovering = Boolean(hovering);
  };

  // Frame update
  const update = (dt, elapsed) => {
    if (contextLost || !isVisible) return;

    const motionScale = sharedState.reducedMotion ? 0.25 : 1.0;
    const t = elapsed * motionScale;
    const scroll = sharedState.smoothScroll;

    // Hover blend
    const hoverTarget = isHovering || isDragging ? 1 : 0;
    hoverBlend += (hoverTarget - hoverBlend) * (1 - Math.exp(-dt * 5.5));

    // Spring-damped pointer parallax
    const pxTarget = (sharedState.pointerNorm.x - 0.5) * (isHovering ? 0.42 : 0.24);
    const pyTarget = (sharedState.pointerNorm.y - 0.5) * (isHovering ? 0.34 : 0.18);
    const pDamp = 1 - Math.exp(-dt * 4.8);
    parallax.x += (pxTarget - parallax.x) * pDamp;
    parallax.y += (pyTarget - parallax.y) * pDamp;

    // Elastic spring dynamics for click-drag inspection & release return
    if (isDragging) {
      const dragFollow = 1 - Math.exp(-dt * 18.0);
      dragVelocity.x = (targetDrag.x - dragAngle.x) * 14.0;
      dragVelocity.y = (targetDrag.y - dragAngle.y) * 14.0;
      dragAngle.x += (targetDrag.x - dragAngle.x) * dragFollow;
      dragAngle.y += (targetDrag.y - dragAngle.y) * dragFollow;
    } else {
      // Underdamped smooth elastic return to neutral pose
      const stiffness = 14.5;
      const damping = 5.4;
      const ax = (targetDrag.x - dragAngle.x) * stiffness - dragVelocity.x * damping;
      const ay = (targetDrag.y - dragAngle.y) * stiffness - dragVelocity.y * damping;
      dragVelocity.x += ax * dt;
      dragVelocity.y += ay * dt;
      dragAngle.x += dragVelocity.x * dt;
      dragAngle.y += dragVelocity.y * dt;
    }

    // Idle sculptural float & graceful exhibition rotation
    const idleYaw = Math.sin(t * 0.42) * 0.24 + Math.cos(t * 0.23) * 0.08;
    const idlePitch = Math.sin(t * 0.35 + 0.8) * 0.085;
    const idleRoll = Math.sin(t * 0.28) * 0.04;
    const floatY = Math.sin(t * 0.88) * 0.065;

    sculptureRoot.position.y = floatY;
    sculptureRoot.position.x = parallax.x * 0.18;
    sculptureRoot.rotation.x = basePose.x + idlePitch + parallax.y * 0.65 + dragAngle.x + scroll * 0.24;
    sculptureRoot.rotation.y = basePose.y + idleYaw + parallax.x * 0.75 + dragAngle.y - scroll * 0.35;
    sculptureRoot.rotation.z = basePose.z + idleRoll - parallax.x * 0.14;

    // Scroll & drag linked cinema focus ring choreography
    focusRingGroup.rotation.z = scroll * Math.PI * 1.45 + dragAngle.y * 0.65 + Math.sin(t * 0.5) * 0.08;
    scaleRingGroup.rotation.z = -scroll * 0.42 + Math.sin(t * 0.32) * 0.03;

    // 8 articulated iris blades: breathe organically, open wider on hover, modulate with scroll
    const breathWave = 0.5 + 0.5 * Math.sin(t * 0.72);
    const scrollStop = Math.sin(scroll * Math.PI * 1.35) * 0.26;
    const targetAperture = clamp(
      0.42 + breathWave * 0.13 + scrollStop - hoverBlend * 0.26,
      0.08,
      0.66
    );
    apertureCurrent += (targetAperture - apertureCurrent) * (1 - Math.exp(-dt * 6.0));
    for (let i = 0; i < irisBlades.length; i++) {
      irisBlades[i].rotation.z = apertureCurrent;
    }

    // Counter-rotating internal dispersive prism & Möbius waveguide
    waveguideMesh.rotation.x = t * 0.34 + scroll * 0.8;
    waveguideMesh.rotation.y = -t * 0.48 - dragAngle.y * 0.5;
    waveguideMesh.rotation.z = t * 0.22;

    innerPrismMesh.rotation.x = -t * 0.28;
    innerPrismMesh.rotation.y = t * 0.62 + scroll * 1.1;
    innerPrismMesh.rotation.z = -t * 0.18;

    coreHaloRing.rotation.z = t * 0.4;
    coreHaloRing.rotation.y = Math.sin(t * 0.55) * 0.35;

    // Subtle floating orbital reticle motion
    outerOrbitA.rotation.z = 0.18 + t * 0.14;
    outerOrbitB.rotation.z = 0.9 - t * 0.19 - scroll * 0.6;

    // Dynamic prism catchlight orbit
    irisCoreLight.position.x = Math.cos(t * 0.7) * 1.4;
    irisCoreLight.position.y = Math.sin(t * 0.55) * 1.1;

    // Update shaders
    glintUniforms.uTime.value = elapsed;
    glintUniforms.uHover.value = hoverBlend;
    bokehUniforms.uTime.value = elapsed;
    bokehUniforms.uScroll.value = scroll;
    bokehUniforms.uHover.value = hoverBlend;

    renderer.render(scene, camera);
  };

  const destroy = () => {
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerup', endDrag);
    canvas.removeEventListener('pointerenter', onPointerEnter);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMoveCanvas);
    canvas.removeEventListener('pointerup', endDrag);
    canvas.removeEventListener('pointercancel', endDrag);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);

    disposeObject3D(scene);
    envRT.dispose();
    renderer.dispose();
  };

  return {
    renderer,
    scene,
    camera,
    sculptureRoot,
    irisBlades,
    focusRingGroup,
    prismCoreGroup,
    resize,
    setHover,
    update,
    destroy,
  };
}

let activeController = null;

/**
 * Initialize the coordinated ZFilm dual-canvas WebGL optical stage.
 * Gracefully degrades to a no-op controller if WebGL or target canvases are absent.
 */
export function initZFilmOpticalStage({
  bgCanvasId = 'zfBgWebgl',
  heroCanvasId = 'zfHeroSculpture',
} = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { active: false, destroy() {} };
  }

  // Prevent duplicate animation loops if auto-init and manual init both run
  if (activeController && activeController.active) {
    return activeController;
  }

  const bgCanvas = createCanvasElement(bgCanvasId);
  const heroCanvas = createCanvasElement(heroCanvasId);

  if ((!bgCanvas && !heroCanvas) || !isWebGLSupported()) {
    return {
      active: false,
      bgStage: null,
      heroStage: null,
      setScroll() {},
      setHover() {},
      resize() {},
      destroy() {},
    };
  }

  const motionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  const sharedState = {
    pointerNorm: { x: 0.58, y: 0.48 },
    targetScroll: getNormalizedScroll(),
    smoothScroll: getNormalizedScroll(),
    reducedMotion: Boolean(motionQuery?.matches),
  };

  const bgStage = bgCanvas ? createBackgroundStage(bgCanvas, sharedState) : null;
  const heroStage = heroCanvas ? createHeroSculptureStage(heroCanvas, sharedState) : null;

  if (!bgStage && !heroStage) {
    return {
      active: false,
      bgStage: null,
      heroStage: null,
      setScroll() {},
      setHover() {},
      resize() {},
      destroy() {},
    };
  }

  let rafId = 0;
  let destroyed = false;
  let lastTime = performance.now();
  let elapsed = 0;

  const onWindowPointerMove = (e) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    sharedState.pointerNorm.x = clamp(e.clientX / w, 0, 1);
    sharedState.pointerNorm.y = clamp(e.clientY / h, 0, 1);
  };

  const onWindowScroll = () => {
    sharedState.targetScroll = getNormalizedScroll();
  };

  const onMotionChange = (e) => {
    sharedState.reducedMotion = Boolean(e.matches);
  };

  const tick = (now) => {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);

    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
    lastTime = now;
    elapsed += dt;

    // Exponential scroll damping shared by silk waves & cinema lens mechanics
    const scrollDamp = 1 - Math.exp(-dt * 6.5);
    sharedState.smoothScroll += (sharedState.targetScroll - sharedState.smoothScroll) * scrollDamp;

    if (bgStage) bgStage.update(dt, elapsed);
    if (heroStage) heroStage.update(dt, elapsed);
  };

  const onVisibilityChange = () => {
    if (destroyed) return;
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      lastTime = performance.now();
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    }
  };

  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
  window.addEventListener('scroll', onWindowScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (motionQuery?.addEventListener) {
    motionQuery.addEventListener('change', onMotionChange);
  }

  // Kick off render loop unless initially hidden
  if (!document.hidden) {
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  const controller = {
    active: true,
    bgStage,
    heroStage,
    setScroll(normalizedProgress) {
      sharedState.targetScroll = clamp(Number(normalizedProgress) || 0, 0, 1);
    },
    setHover(hovering) {
      if (heroStage) heroStage.setHover(hovering);
    },
    resize() {
      if (bgStage) bgStage.resize();
      if (heroStage) heroStage.resize();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controller.active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('scroll', onWindowScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (motionQuery?.removeEventListener) {
        motionQuery.removeEventListener('change', onMotionChange);
      }
      if (bgStage) bgStage.destroy();
      if (heroStage) heroStage.destroy();
      if (activeController === controller) {
        activeController = null;
      }
    },
  };

  activeController = controller;
  return controller;
}

// Auto-initialize on DOMContentLoaded if standard ZFilm stage canvases exist
function autoInitZFilmStage() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('zfBgWebgl') || document.getElementById('zfHeroSculpture')) {
    initZFilmOpticalStage();
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInitZFilmStage, { once: true });
  } else {
    autoInitZFilmStage();
  }
}

export default initZFilmOpticalStage;
