// Lightweight Three.js "Astra Astrolabe" 3D space background.
// Strictly 4 draw calls, zero post-processing/Bloom, zero external textures,
// GPU-driven Keplerian particles, and automatic pause during hidden tab or 3D demo modal.
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';

const ASTROLABE_VERT = `
attribute float aAngle;
attribute float aAlpha;
varying float vAngle;
varying float vAlpha;
void main() {
  vAngle = aAngle;
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ASTROLABE_FRAG = `
precision mediump float;
varying float vAngle;
varying float vAlpha;
uniform float uTime;
uniform vec3 uColorIce;
uniform vec3 uColorWhite;

void main() {
  // Travelling coherent pulse along concentric rings & degree ticks
  float pulseA = pow(0.5 + 0.5 * sin(vAngle * 1.0 - uTime * 0.55), 14.0);
  float pulseB = pow(0.5 + 0.5 * sin(vAngle * 2.0 + uTime * 0.35), 18.0);
  float glow = clamp(pulseA * 0.7 + pulseB * 0.45, 0.0, 1.0);

  vec3 col = mix(uColorIce, uColorWhite, glow * 0.85);
  float alpha = vAlpha * (0.68 + glow * 0.95);
  gl_FragColor = vec4(col, alpha);
}`;

const DUST_BAND_VERT = `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DUST_BAND_FRAG = `
precision mediump float;
varying vec2 vPos;
uniform float uTime;

void main() {
  float r = length(vPos);
  float angle = atan(vPos.y, vPos.x);

  // Delicate concentric gravitational striations
  float radialFade = smoothstep(2.9, 3.8, r) * (1.0 - smoothstep(5.6, 6.6, r));
  float striation = 0.55 + 0.45 * sin(r * 16.0 - uTime * 0.18);
  float azimuthal = 0.65 + 0.35 * sin(angle * 3.0 + r * 1.4 - uTime * 0.22);

  vec3 col = mix(vec3(0.11, 0.36, 0.86), vec3(0.58, 0.77, 0.99), striation);
  float alpha = radialFade * striation * azimuthal * 0.18;
  gl_FragColor = vec4(col, alpha);
}`;

const STAR_VERT = `
attribute float aRadius;
attribute float aAngle;
attribute float aSpeed;
attribute float aTilt;
attribute float aSize;
attribute float aKind; // 0 = cobalt, 1 = ice blue, 2 = pure white hero star
attribute float aPhase;

uniform float uTime;
uniform float uPixelRatio;

varying float vKind;
varying float vTwinkle;
varying float vDepth;

void main() {
  float theta = aAngle + uTime * aSpeed;
  float x = cos(theta) * aRadius;
  float z = sin(theta) * aRadius;
  float y = aTilt + sin(theta * 2.0 + aPhase) * (0.14 * aRadius * 0.18);

  vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float dist = max(-mvPosition.z, 1.0);
  vKind = aKind;
  vTwinkle = 0.72 + 0.28 * sin(uTime * (1.1 + aSpeed * 4.0) + aPhase);
  vDepth = clamp(dist / 18.0, 0.0, 1.0);

  gl_PointSize = clamp((aSize * uPixelRatio * 22.0) / dist, 1.2, 26.0);
}`;

const STAR_FRAG = `
precision mediump float;
varying float vKind;
varying float vTwinkle;
varying float vDepth;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // Soft analytical core + bokeh optical falloff
  float core = exp(-d * d * 28.0);
  float halo = exp(-d * d * 7.5) * 0.52;

  // Subtle 4-point optical diffraction spike for hero stars (aKind > 1.5)
  float spike = 0.0;
  if (vKind > 1.5) {
    float ax = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 6.5);
    float ay = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 6.5);
    spike = (ax + ay) * 0.55;
  }

  vec3 cCobalt = vec3(0.231, 0.510, 0.965); // #3B82F6
  vec3 cIce    = vec3(0.576, 0.773, 0.992); // #93C5FD
  vec3 cWhite  = vec3(0.965, 0.980, 1.000); // #F6FAFF

  vec3 col = mix(cCobalt, cIce, smoothstep(0.0, 1.0, vKind));
  col = mix(col, cWhite, smoothstep(1.0, 2.0, vKind) + core * 0.65);

  float alpha = (core + halo + spike) * vTwinkle * mix(0.95, 0.45, vDepth);
  gl_FragColor = vec4(col, alpha);
}`;

function buildAstrolabeGeometry() {
  const positions = [];
  const angles = [];
  const alphas = [];

  const pushSeg = (x1, y1, z1, x2, y2, z2, ang, a) => {
    positions.push(x1, y1, z1, x2, y2, z2);
    angles.push(ang, ang);
    alphas.push(a, a);
  };

  // 3 concentric orbital rings with varying radii & subtle vertical offsets
  const rings = [
    { r: 3.25, y: 0.08, segs: 160, alpha: 0.34 },
    { r: 4.75, y: 0.0, segs: 192, alpha: 0.42 },
    { r: 6.35, y: -0.1, segs: 220, alpha: 0.26 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.segs; i++) {
      const a0 = (i / ring.segs) * Math.PI * 2;
      const a1 = ((i + 1) / ring.segs) * Math.PI * 2;
      pushSeg(
        Math.cos(a0) * ring.r, ring.y, Math.sin(a0) * ring.r,
        Math.cos(a1) * ring.r, ring.y, Math.sin(a1) * ring.r,
        a0, ring.alpha,
      );
    }
  }

  // Precision astronomical degree ticks (every 5 deg minor, every 30 deg major) on middle ring
  const tickR = 4.75;
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const len = isMajor ? 0.34 : 0.13;
    const r0 = tickR - len * 0.5;
    const r1 = tickR + len * 0.5;
    pushSeg(
      Math.cos(rad) * r0, 0, Math.sin(rad) * r0,
      Math.cos(rad) * r1, 0, Math.sin(rad) * r1,
      rad, isMajor ? 0.58 : 0.26,
    );
  }

  // Tilted meridian arcs spanning the outer ring
  const meridianAngles = [0.25, 1.35, 2.45];
  for (const tiltY of meridianAngles) {
    const r = 5.45;
    const segs = 96;
    const cosY = Math.cos(tiltY);
    const sinY = Math.sin(tiltY);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI - Math.PI * 0.5;
      const a1 = ((i + 1) / segs) * Math.PI - Math.PI * 0.5;
      const lx0 = Math.cos(a0) * r;
      const ly0 = Math.sin(a0) * r * 0.42;
      const lx1 = Math.cos(a1) * r;
      const ly1 = Math.sin(a1) * r * 0.42;
      pushSeg(
        lx0 * cosY, ly0, lx0 * sinY,
        lx1 * cosY, ly1, lx1 * sinY,
        a0, 0.18,
      );
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new Float32BufferAttribute(angles, 1));
  geo.setAttribute('aAlpha', new Float32BufferAttribute(alphas, 1));
  return geo;
}

function buildStarfieldGeometry(count) {
  const positions = new Float32Array(count * 3);
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const speed = new Float32Array(count);
  const tilt = new Float32Array(count);
  const size = new Float32Array(count);
  const kind = new Float32Array(count);
  const phase = new Float32Array(count);

  // Deterministic PRNG for consistent cosmic composition across loads
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const bandRoll = rand();
    // 55% concentrated in astrolabe orbital plane, 45% deep spherical cosmos
    const inBand = bandRoll < 0.55;
    const r = inBand ? 2.2 + Math.pow(rand(), 0.8) * 7.8 : 4.0 + rand() * 14.0;
    const a = rand() * Math.PI * 2;
    const y = inBand ? (rand() - 0.5) * 1.15 : (rand() - 0.5) * 10.5;

    radius[i] = r;
    angle[i] = a;
    // Keplerian-like differential angular speed (slower further out)
    speed[i] = (0.045 / Math.sqrt(Math.max(r, 1.2))) * (0.7 + rand() * 0.6);
    tilt[i] = y;
    phase[i] = rand() * Math.PI * 2;

    const starRoll = rand();
    if (starRoll > 0.94) {
      kind[i] = 2.0; // Hero white star with subtle optical diffraction spikes
      size[i] = 2.4 + rand() * 2.2;
    } else if (starRoll > 0.45) {
      kind[i] = 1.0; // Ice blue
      size[i] = 0.9 + rand() * 1.5;
    } else {
      kind[i] = 0.0; // Deep cobalt dust
      size[i] = 0.7 + rand() * 1.2;
    }

    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRadius', new Float32BufferAttribute(radius, 1));
  geo.setAttribute('aAngle', new Float32BufferAttribute(angle, 1));
  geo.setAttribute('aSpeed', new Float32BufferAttribute(speed, 1));
  geo.setAttribute('aTilt', new Float32BufferAttribute(tilt, 1));
  geo.setAttribute('aSize', new Float32BufferAttribute(size, 1));
  geo.setAttribute('aKind', new Float32BufferAttribute(kind, 1));
  geo.setAttribute('aPhase', new Float32BufferAttribute(phase, 1));
  return geo;
}

export function initAstraBackground(canvas) {
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
      depth: true,
      stencil: false,
    });
  } catch {
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(46, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 60);
  camera.position.set(0, 0.65, 10.2);

  // Astrolabe anchor group biased slightly right-and-up to keep reading center calm
  const astraGroup = new Group();
  astraGroup.position.set(1.45, 0.2, -1.4);
  astraGroup.rotation.set(0.46, -0.25, -0.34);
  scene.add(astraGroup);

  // Draw Call 2: Precision astronomical rings + ticks + meridian arcs (1 merged LineSegments)
  const astrolabeMat = new ShaderMaterial({
    vertexShader: ASTROLABE_VERT,
    fragmentShader: ASTROLABE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uColorIce: { value: new Color(0x60a5fa) },
      uColorWhite: { value: new Color(0xf8fbff) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const astrolabeLines = new LineSegments(buildAstrolabeGeometry(), astrolabeMat);
  astraGroup.add(astrolabeLines);

  // Draw Call 3: Equatorial gravitational dust ring
  const dustMat = new ShaderMaterial({
    vertexShader: DUST_BAND_VERT,
    fragmentShader: DUST_BAND_FRAG,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const dustMesh = new Mesh(new RingGeometry(2.9, 6.6, 96, 1), dustMat);
  dustMesh.rotation.x = Math.PI * 0.5;
  astraGroup.add(dustMesh);

  // Draw Call 4: GPU-driven spectral starfield
  const isMobile = window.innerWidth < 768;
  const starCount = isMobile ? 1200 : 3200;
  const starMat = new ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const stars = new Points(buildStarfieldGeometry(starCount), starMat);
  astraGroup.add(stars);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = 0;
  let paused = false;
  let destroyed = false;
  let targetScroll = 0;
  let curScroll = 0;
  let targetMx = 0;
  let targetMy = 0;
  let curMx = 0;
  let curMy = 0;
  const startTime = performance.now();

  function resize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    starMat.uniforms.uPixelRatio.value = nextDpr;
  }

  function renderFrame(now) {
    if (destroyed) return;
    const t = (now - startTime) * 0.001;

    curScroll += (targetScroll - curScroll) * 0.07;
    curMx += (targetMx - curMx) * 0.05;
    curMy += (targetMy - curMy) * 0.05;

    astrolabeMat.uniforms.uTime.value = t;
    dustMat.uniforms.uTime.value = t;
    starMat.uniforms.uTime.value = t;

    // Gentle orbital precession + scroll-linked camera dolly & pitch
    astrolabeLines.rotation.y = t * 0.025;
    astraGroup.rotation.x = 0.46 + curScroll * 0.34 + curMy * 0.06;
    astraGroup.rotation.y = -0.25 - curScroll * 0.42 + curMx * 0.08;

    camera.position.x = curMx * 0.38;
    camera.position.y = 0.65 - curScroll * 0.85 - curMy * 0.25;
    camera.position.z = 10.2 - curScroll * 1.95;
    camera.lookAt(0.45, -curScroll * 0.45, -1.2);

    renderer.render(scene, camera);
  }

  function loop(now) {
    if (destroyed || paused || document.hidden || reduced.matches) {
      rafId = 0;
      return;
    }
    renderFrame(now);
    rafId = requestAnimationFrame(loop);
  }

  const onPointer = e => {
    targetMx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    targetMy = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
  };
  const onVis = () => {
    if (!document.hidden && !paused && !reduced.matches && !rafId) {
      rafId = requestAnimationFrame(loop);
    }
  };
  const onResize = () => {
    resize();
    if (reduced.matches || paused) renderFrame(performance.now());
  };

  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVis);

  resize();
  renderFrame(performance.now());
  canvas.classList.add('is-ready');
  if (!reduced.matches) rafId = requestAnimationFrame(loop);

  return {
    setScroll(progress) {
      targetScroll = progress;
      if (reduced.matches) {
        curScroll = progress;
        renderFrame(performance.now());
      }
    },
    pause() {
      paused = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resume() {
      paused = false;
      if (!document.hidden && !reduced.matches && !rafId && !destroyed) {
        rafId = requestAnimationFrame(loop);
      }
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose();
    },
  };
}
