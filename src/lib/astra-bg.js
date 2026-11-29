// Lightweight Three.js "Astra" 3D Particle Ring & Full-Screen Starfield Background.
// Strictly 2 draw calls, zero screen-crossing wire lines, zero Bloom/post-processing,
// procedural Radial Soft Particle CanvasTexture, astronomical #F4F4F5 + 15% #E2B979 / #A1A1AA + #3F3F46 / #71717A spectrum,
// non-uniform micro-dust + sparse highlight fragments, 2 Cassini dark gaps with Keplerian velocity,
// near-camera bokeh DOF, enlarged concentrated central cluster, and full-screen twinkling starfield.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  PerspectiveCamera,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';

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
uniform float uDim;

void main() {
  float r = length(vPos);
  float angle = atan(vPos.y, vPos.x);

  // Smooth inner build-up and outer cool-mist fade to 0
  float radialEnvelope = smoothstep(2.05, 2.75, r) * (1.0 - smoothstep(5.75, 7.55, r));

  // Two Cassini-style low-density dark ring divisions
  float gap1 = 1.0 - 0.88 * exp(-pow((r - 3.55) / 0.16, 2.0));
  float gap2 = 1.0 - 0.92 * exp(-pow((r - 5.15) / 0.28, 2.0));

  float wave = 0.65 + 0.35 * sin(r * 13.5 - uTime * 0.16);
  float sweep = 0.72 + 0.28 * sin(angle * 2.0 + r * 1.15 - uTime * 0.18);

  vec3 cInner = vec3(0.957, 0.957, 0.961); // #F4F4F5
  vec3 cAmber = vec3(0.886, 0.725, 0.475); // #E2B979
  vec3 cMid   = vec3(0.631, 0.631, 0.667); // #A1A1AA
  vec3 cSlate = vec3(0.247, 0.247, 0.275); // #3F3F46
  vec3 cMist  = vec3(0.443, 0.443, 0.478); // #71717A

  vec3 coreCol = mix(cInner, cAmber, 0.15 * sweep);
  vec3 midCol  = mix(cMid, cSlate, smoothstep(3.8, 5.8, r));
  vec3 col = mix(coreCol, midCol, smoothstep(2.4, 4.1, r));
  col = mix(col, cMist, smoothstep(5.5, 7.3, r));

  float alpha = radialEnvelope * gap1 * gap2 * wave * sweep * 0.115 * uDim;
  gl_FragColor = vec4(col, alpha);
}`;

const PARTICLE_VERT = `
attribute float aRadius;
attribute float aAngle;
attribute float aSpeed;
attribute float aTilt;
attribute float aSize;
attribute float aZone;   // 0 = cluster, 1 = ring, 2 = cosmos star, 3 = hero 4-pt star
attribute float aAccent; // 1 = subtle champagne gold (#E2B979)
attribute float aPhase;

uniform float uTime;
uniform float uPixelRatio;

varying float vRadius;
varying float vZone;
varying float vAccent;
varying float vTwinkle;
varying float vDepth;
varying float vBokeh;
varying float vShade;

void main() {
  float theta = aAngle + uTime * aSpeed;
  float x = cos(theta) * aRadius;
  float z = sin(theta) * aRadius;
  float y = aTilt + sin(theta * 2.0 + aPhase) * (aZone < 1.5 ? 0.06 : 0.14 * aRadius * 0.14);

  vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float dist = max(-mvPosition.z, 1.0);
  // Near-camera lens bokeh depth-of-field on cluster & ring particles
  float nearBokeh = (aZone < 1.5) ? (1.0 - smoothstep(4.2, 8.8, dist)) : 0.0;

  vRadius = aRadius;
  vZone = aZone;
  vAccent = aAccent;
  vTwinkle = aZone > 1.5
    ? (0.72 + 0.28 * sin(uTime * (1.1 + abs(aSpeed) * 4.5) + aPhase))
    : (0.80 + 0.20 * sin(uTime * (0.9 + abs(aSpeed) * 5.0) + aPhase));
  vDepth = clamp(dist / 18.0, 0.0, 1.0);
  vBokeh = nearBokeh;
  vShade = 0.35 + 0.65 * fract(sin(aPhase * 91.7) * 43758.5453);

  float baseSize = (aSize * uPixelRatio * 23.0) / dist;
  float dofScale = 1.0 + nearBokeh * 1.35;
  gl_PointSize = clamp(baseSize * dofScale, 1.3, 32.0);
}`;

const PARTICLE_FRAG = `
precision mediump float;
uniform sampler2D uSprite;
uniform float uDim;

varying float vRadius;
varying float vZone;
varying float vAccent;
varying float vTwinkle;
varying float vDepth;
varying float vBokeh;
varying float vShade;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // Radial Soft Particle texture with optical bokeh falloff near camera
  float rawSprite = texture2D(uSprite, gl_PointCoord).a;
  float softSprite = pow(rawSprite, 0.78);
  float ringShape = mix(softSprite, smoothstep(0.5, 0.02, d) * 0.88, vBokeh * 0.72);

  // Analytical starlight core & delicate 4-point diffraction spikes for full-screen cosmos stars
  float starCore = exp(-d * d * 28.0);
  float starHalo = exp(-d * d * 7.6) * 0.46;
  float spike = 0.0;
  if (vZone > 2.5) {
    float ax = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 6.5);
    float ay = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 6.5);
    spike = (ax + ay) * 0.50;
  }

  vec3 cCore     = vec3(0.957, 0.957, 0.961); // #F4F4F5
  vec3 cWhite    = vec3(0.980, 0.980, 0.988); // #FAFAFC
  vec3 cAmber    = vec3(0.886, 0.725, 0.475); // #E2B979
  vec3 cPlatinum = vec3(0.631, 0.631, 0.667); // #A1A1AA
  vec3 cSlate    = vec3(0.247, 0.247, 0.275); // #3F3F46
  vec3 cMist     = vec3(0.443, 0.443, 0.478); // #71717A

  vec3 col;
  float shapeMask;
  float radialAlpha;
  float dofOpacity = mix(1.0, 0.36, vBokeh);

  if (vZone < 0.5) {
    // Zone 0: Enlarged, gravitationally concentrated central cluster (#F4F4F5 + ~15% #E2B979)
    col = mix(cCore, cAmber, vAccent * 0.86);
    shapeMask = ringShape;
    radialAlpha = mix(0.96, 0.68, smoothstep(0.15, 1.75, vRadius));
  } else if (vZone < 1.5) {
    // Zone 1: Cassini-gap Keplerian ring (#F4F4F5/#E2B979 inner -> #A1A1AA/#3F3F46 mid -> #71717A outer fade)
    vec3 innerCol = mix(cCore, cAmber, vAccent * 0.88);
    vec3 midCol = mix(cSlate, cPlatinum, vShade);
    float tInnerMid = smoothstep(2.05, 3.65, vRadius);
    float tMidOuter = smoothstep(5.55, 7.15, vRadius);
    col = mix(innerCol, midCol, tInnerMid);
    col = mix(col, cMist, tMidOuter);
    shapeMask = ringShape;
    radialAlpha = mix(0.92, 0.78, tInnerMid) * (1.0 - smoothstep(5.85, 7.58, vRadius));
  } else if (vZone < 2.5) {
    // Zone 2: Full-screen spherical cosmos stars
    col = mix(mix(cPlatinum, cCore, vShade), cWhite, vShade * 0.55 + starCore * 0.45);
    col = mix(col, cAmber, vAccent * 0.50);
    shapeMask = mix(softSprite, starCore + starHalo, 0.45);
    radialAlpha = mix(0.95, 0.48, vDepth);
  } else {
    // Zone 3: Sparse full-screen 4-point hero stars
    vec3 heroTint = mix(cWhite, cAmber, vAccent * 0.55);
    col = mix(heroTint, cWhite, starCore * 0.72);
    shapeMask = mix(softSprite, starCore + starHalo, 0.45) + spike;
    radialAlpha = mix(0.98, 0.55, vDepth);
  }

  float alpha = shapeMask * radialAlpha * vTwinkle * dofOpacity * uDim;
  gl_FragColor = vec4(col, alpha);
}`;

function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.06)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function buildRingSystemGeometry(count) {
  const positions = new Float32Array(count * 3);
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const speed = new Float32Array(count);
  const tilt = new Float32Array(count);
  const size = new Float32Array(count);
  const zone = new Float32Array(count);
  const accent = new Float32Array(count);
  const phase = new Float32Array(count);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Sample planetary ring radius with 2 realistic Cassini-style low-density dark gaps
  const sampleRingRadius = () => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = 2.05 + Math.pow(rand(), 0.92) * 5.5;
      const dGap1 = Math.abs(candidate - 3.55);
      const dGap2 = Math.abs(candidate - 5.15);
      let keepProb = 1.0;
      if (dGap1 < 0.15) keepProb *= 0.08;
      if (dGap2 < 0.28) keepProb *= 0.06;
      keepProb *= 0.68 + 0.32 * Math.sin(candidate * 13.5);
      if (rand() < keepProb) return candidate;
    }
    return 2.25 + rand() * 1.1;
  };

  for (let i = 0; i < count; i++) {
    const roll = rand();
    let r;
    let y;
    let zKind;
    let s;
    let acc = 0.0;
    let omega;
    const a = rand() * Math.PI * 2;

    if (roll < 0.17) {
      // Zone 0 (17%): Enlarged, gravitationally concentrated central star cluster (#F4F4F5 + ~15% #E2B979)
      zKind = 0.0;
      r = 0.08 + Math.pow(rand(), 1.15) * 1.67;
      y = (rand() - 0.5) * 0.72 * Math.sqrt(Math.max(0.06, 1.0 - (r / 1.82) ** 2));
      const cRoll = rand();
      s = cRoll > 0.90 ? 1.55 + rand() * 0.75 : 0.52 + rand() * 0.98;
      acc = rand() < 0.15 ? 1.0 : 0.0;
      omega = (0.075 / Math.pow(Math.max(r, 0.9), 1.5)) * (0.88 + rand() * 0.24);
    } else if (roll < 0.64) {
      // Zone 1 (47%): Non-uniform micro-dust + sparse highlight fragments in Cassini-gap Keplerian ring
      zKind = 1.0;
      r = sampleRingRadius();
      const ringThickness = r > 5.8 ? 0.26 : 0.12;
      y = (rand() - 0.5) * ringThickness;
      const dRoll = rand();
      if (dRoll > 0.94) {
        s = 2.0 + rand() * 1.1;
      } else if (dRoll > 0.78) {
        s = 1.15 + rand() * 0.70;
      } else {
        s = 0.45 + rand() * 0.65;
      }
      acc = r < 3.85 && rand() < 0.15 ? 1.0 : 0.0;
      omega = (0.145 / Math.pow(Math.max(r, 0.9), 1.5)) * (0.88 + rand() * 0.24);
    } else if (roll < 0.97) {
      // Zone 2 (33%): Full-screen spherical cosmos twinkling stars across all 4 corners
      zKind = 2.0;
      r = 3.8 + rand() * 14.2;
      y = (rand() - 0.5) * 14.8;
      s = 0.70 + rand() * 1.30;
      acc = rand() < 0.10 ? 1.0 : 0.0;
      omega = (0.042 / Math.sqrt(Math.max(r, 1.2))) * (0.7 + rand() * 0.6);
    } else {
      // Zone 3 (3%): Sparse full-screen 4-point diffraction hero stars
      zKind = 3.0;
      r = 4.2 + rand() * 12.3;
      y = (rand() - 0.5) * 13.6;
      s = 2.3 + rand() * 1.5;
      acc = rand() < 0.15 ? 1.0 : 0.0;
      omega = (0.036 / Math.sqrt(Math.max(r, 1.2))) * (0.7 + rand() * 0.6);
    }

    radius[i] = r;
    angle[i] = a;
    speed[i] = omega;
    tilt[i] = y;
    size[i] = s;
    zone[i] = zKind;
    accent[i] = acc;
    phase[i] = rand() * Math.PI * 2;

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
  geo.setAttribute('aZone', new Float32BufferAttribute(zone, 1));
  geo.setAttribute('aAccent', new Float32BufferAttribute(accent, 1));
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
  renderer.setClearColor(0x09090b, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(46, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 60);
  camera.position.set(0, 0.65, 10.2);

  // Biased right-and-up so Hero typography stays calm and readable
  const astraGroup = new Group();
  astraGroup.position.set(1.38, 0.18, -1.35);
  astraGroup.rotation.set(0.46, -0.25, -0.34);
  scene.add(astraGroup);

  // Draw Call 1: Silky equatorial dust veil with dark Cassini divisions
  const dustMat = new ShaderMaterial({
    vertexShader: DUST_BAND_VERT,
    fragmentShader: DUST_BAND_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uDim: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const dustMesh = new Mesh(new RingGeometry(2.0, 7.6, 112, 1), dustMat);
  dustMesh.rotation.x = Math.PI * 0.5;
  astraGroup.add(dustMesh);

  // Draw Call 2: Unified 4-zone GPU particle system + Radial Soft Particle CanvasTexture
  const spriteTexture = createSoftParticleTexture();
  const isMobile = window.innerWidth < 768;
  const starCount = isMobile ? 2400 : 5600;
  const starMat = new ShaderMaterial({
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uDim: { value: 1 },
      uSprite: { value: spriteTexture },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const stars = new Points(buildRingSystemGeometry(starCount), starMat);
  astraGroup.add(stars);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = 0;
  let paused = false;
  let destroyed = false;
  let targetScroll = 0;
  let curScroll = 0;
  let targetFold = 0;
  let curFold = 0;
  let targetMx = 0;
  let targetMy = 0;
  let curMx = 0;
  let curMy = 0;
  let lastScaleStr = '';
  let lastDimStr = '';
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

    curScroll += (targetScroll - curScroll) * 0.14;
    curFold += (targetFold - curFold) * 0.14;
    curMx += (targetMx - curMx) * 0.045;
    curMy += (targetMy - curMy) * 0.045;

    const ringScale = 1.0 - curFold * 0.16;
    const dimFactor = 1.0 - curFold * 0.22; // ~22% dimmer below hero fold

    dustMat.uniforms.uTime.value = t;
    dustMat.uniforms.uDim.value = dimFactor;
    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uDim.value = dimFactor;

    astraGroup.scale.setScalar(ringScale);
    astraGroup.rotation.x = 0.46 + curScroll * 0.28 + curMy * 0.035;
    astraGroup.rotation.y = -0.25 - curScroll * 0.34 + curMx * 0.045;

    camera.position.x = curMx * 0.22;
    camera.position.y = 0.65 - curScroll * 0.68 - curMy * 0.14;
    camera.position.z = 10.2 - curScroll * 1.35;
    camera.lookAt(0.45, -curScroll * 0.36, -1.2);

    const sStr = ringScale.toFixed(2);
    const dStr = dimFactor.toFixed(2);
    if (sStr !== lastScaleStr) {
      lastScaleStr = sStr;
      canvas.dataset.scale = sStr;
    }
    if (dStr !== lastDimStr) {
      lastDimStr = dStr;
      canvas.dataset.dim = dStr;
    }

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
    setScroll(progress, fold = 0) {
      targetScroll = progress;
      targetFold = fold;
      if (reduced.matches) {
        curScroll = progress;
        curFold = fold;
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
      spriteTexture.dispose();
      renderer.dispose();
    },
  };
}
