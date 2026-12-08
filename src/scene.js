// Pooja Decor — real-time 3D stage: the bungalow, the door, and the living room.
// One persistent WebGL scene. Scroll drives a camera along a smooth path; the
// door leaves are physical hinges driven by a critically damped spring (no bounce).
// Interior styles swap by a soft "re-cladding" sweep across the same room.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

/* ---------- seeded random so textures look the same every visit ---------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---------- procedural material textures (canvas) ---------- */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function woodTex(base, dark, light, seed = 1, vertical = true) {
  return canvasTex(512, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, wob = 4 + r() * 14, a = 0.04 + r() * 0.12;
      g.strokeStyle = r() > 0.5 ? dark : light; g.globalAlpha = a; g.lineWidth = 0.6 + r() * 2.6;
      g.beginPath();
      for (let y = 0; y <= h; y += 16) { const xx = x + Math.sin(y / (60 + r() * 4) + i) * wob * 0.3 + Math.sin(y / 290 + i * 0.7) * wob; y ? g.lineTo(xx, y) : g.moveTo(xx, y); }
      g.stroke();
    }
    // a few knots / cathedral arcs
    for (let k = 0; k < 3; k++) {
      const cx = r() * w, cy = r() * h; g.strokeStyle = dark;
      for (let j = 1; j < 9; j++) { g.globalAlpha = 0.07; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cy, j * 5, j * 26, 0, 0, Math.PI * 2); g.stroke(); }
    }
    g.globalAlpha = 1;
    if (!vertical) { /* caller rotates via uv */ }
  });
}
function marbleTex(base, vein, seed = 7, goldVein = null) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, base); grd.addColorStop(1, shade(base, -6));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // cloudy undertone
    for (let i = 0; i < 40; i++) { g.globalAlpha = 0.035; g.fillStyle = vein; g.beginPath(); g.ellipse(r() * w, r() * h, 60 + r() * 220, 30 + r() * 90, r() * 3, 0, 7); g.fill(); }
    const drawVein = (col, width, alpha, blur) => {
      g.filter = `blur(${blur}px)`; g.strokeStyle = col; g.globalAlpha = alpha; g.lineWidth = width;
      let x = r() * w, y = -20, ang = 1.0 + r() * 0.5; g.beginPath(); g.moveTo(x, y);
      while (y < h + 20 && x > -60 && x < w + 60) { ang += (r() - 0.5) * 0.5; x += Math.cos(ang) * 12; y += Math.abs(Math.sin(ang)) * 14 + 4; g.lineTo(x, y); }
      g.stroke(); g.filter = 'none';
    };
    for (let i = 0; i < 7; i++) drawVein(vein, 6 + r() * 10, 0.08, 6);
    for (let i = 0; i < 9; i++) drawVein(vein, 1 + r() * 2.2, 0.45, 0.6);
    if (goldVein) for (let i = 0; i < 3; i++) drawVein(goldVein, 1.2, 0.5, 0.4);
    g.globalAlpha = 1;
  });
}
function stoneTex(base, seed = 3) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.05 + r() * 0.06; g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.globalAlpha = 0.18; g.strokeStyle = '#5b4a36'; g.lineWidth = 2;
    const rows = 4; for (let j = 0; j < rows; j++) {
      const y = (j / rows) * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      const off = j % 2 ? w / 4 : 0; for (let x = off; x < w; x += w / 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / rows); g.stroke(); }
    }
    g.globalAlpha = 1;
  });
}
function shade(hex, pct) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, clamp01(hsl.l + pct / 100)); return '#' + c.getHexString(); }
function softDot() {
  return canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, { srgb: false });
}

/* ---------- geometry: a real fluted (scalloped) panel with analytic normals ---------- */
function flutedGeo(w, h, pitch, depth, seg = 8) {
  const n = Math.max(1, Math.round(w / pitch)), p = w / n;
  const pos = [], nor = [], uv = [], idx = [];
  for (let f = 0; f < n; f++) {
    const base = pos.length / 3;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg, x = -w / 2 + (f + t) * p;
      const z = depth * Math.sin(Math.PI * t);
      const dz = depth * Math.PI / p * Math.cos(Math.PI * t);
      const nl = Math.hypot(dz, 1);
      for (let row = 0; row < 2; row++) {
        pos.push(x, row ? h / 2 : -h / 2, z); nor.push(-dz / nl, 0, 1 / nl); uv.push((x + w / 2) / w, row);
      }
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}

export class Stage {
  constructor(canvas, content, { mobile = false, reduced = false, onProgress = () => {} } = {}) {
    this.canvas = canvas; this.content = content; this.mobile = mobile; this.reduced = reduced;
    this.styleIndex = 0; this.progress = 0; this.smoothP = 0; this.time = 0;
    this.pointer = new THREE.Vector2(); this.pointerS = new THREE.Vector2();
    this.listeners = []; this.running = false; this.visible = true;
    this.doorAngle = [0, 0]; this.doorVel = [0, 0];
    this.sweep = null; this.breath = 0;
    onProgress(0.1);

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.localClippingEnabled = true;

    const scene = this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.22;
    scene.fog = new THREE.Fog(0x2a2230, 28, 95);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    onProgress(0.25);
    this.buildSky(); this.buildExterior(); onProgress(0.45);
    this.buildDoor(); this.buildInterior(); onProgress(0.7);
    this.buildStyles(); this.buildMotes(); onProgress(0.85);

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.applyStyleInstant(0);
    this.resize(); window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
    this.clock = new THREE.Clock();
    onProgress(1);
  }

  /* ======================= EXTERIOR ======================= */
  buildSky() {
    const geo = new THREE.SphereGeometry(150, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#1f2343') }, mid: { value: new THREE.Color('#7d4f63') }, hor: { value: new THREE.Color('#f0a25c') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top,mid,hor; varying vec3 vP; void main(){ float y=vP.y; vec3 c=mix(hor,mid,smoothstep(-0.02,0.18,y)); c=mix(c,top,smoothstep(0.15,0.6,y)); float glow=pow(max(0.,1.-abs(vP.x+0.55)),6.)*smoothstep(0.25,0.,y); c+=vec3(1.,.62,.3)*glow*.35; gl_FragColor=vec4(c,1.); }'
    });
    this.scene.add(new THREE.Mesh(geo, mat));
  }

  buildExterior() {
    const S = this.scene, ext = this.ext = new THREE.Group(); S.add(ext);
    const stoneMap = stoneTex('#e9dcc4'); stoneMap.repeat.set(4, 2);
    const stone = new THREE.MeshStandardMaterial({ map: stoneMap, roughness: 0.92, color: 0xf1e6d2 });
    const walnutMap = woodTex('#6b3f22', '#2e1709', '#9a6a43', 11);
    const louverWood = new THREE.MeshStandardMaterial({ map: walnutMap, roughness: 0.6 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.45, metalness: 0.6 });
    const glowGlass = new THREE.MeshStandardMaterial({ color: 0x1a120c, emissive: 0xffb36b, emissiveIntensity: 0.8, roughness: 0.3 });
    const box = (w, h, d, m, x, y, z, cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; ext.add(o); return o; };

    // ground + path
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: 0x2d3a22, roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; ext.add(lawn);
    const pathMap = stoneTex('#cbbfa9', 9); pathMap.repeat.set(1, 5);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 18), new THREE.MeshStandardMaterial({ map: pathMap, roughness: 0.85 }));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.012, 9.6); path.receiveShadow = true; ext.add(path);

    // plinth & steps
    box(18, 0.3, 2.2, stone, 0, 0.15, 1.1, false);
    box(4.2, 0.15, 0.6, stone, 0, 0.075, 2.5, false);

    // facade with a door opening: x -1.15..1.15, y 0.3..4.3 ; wall front face at z=0
    const T = 0.4, H = 7.4;
    box(6.85, H, T, stone, -4.575, H / 2, -T / 2); // left mass
    box(6.85, H, T, stone, 4.575, H / 2, -T / 2);  // right mass
    box(2.3, H - 4.3, T, stone, 0, 4.3 + (H - 4.3) / 2, -T / 2); // lintel
    // door surround (bronze)
    box(0.16, 4.15, 0.5, darkMetal, -1.23, 0.3 + 2.07, -0.15);
    box(0.16, 4.15, 0.5, darkMetal, 1.23, 0.3 + 2.07, -0.15);
    box(2.62, 0.16, 0.5, darkMetal, 0, 4.38, -0.15);

    // inter-floor band (canopy over door) and cantilevered roof slab
    box(18.6, 0.32, 1.6, stone, 0, 4.62, 0.6);
    box(19.4, 0.5, 3.6, stone, 0, 7.6, 1.2);
    // downlights in the canopy soffit
    const dl = new THREE.MeshBasicMaterial({ color: 0xffd7a0 });
    for (const x of [-6, -3, 3, 6, -1.2, 1.2]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), dl); d.rotation.x = Math.PI / 2; d.position.set(x, 4.455, 0.9); ext.add(d); }

    // upper floor: warm glass band behind vertical walnut louvers
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.5), glowGlass); glass.position.set(0, 6.05, 0.01); ext.add(glass);
    const slat = new THREE.BoxGeometry(0.07, 2.7, 0.16);
    const slats = new THREE.InstancedMesh(slat, louverWood, 44); slats.castShadow = true; slats.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 44; i++) { m4.setPosition(-4.73 + i * 0.22, 6.05, 0.2); slats.setMatrixAt(i, m4); }
    ext.add(slats);

    // ground floor side windows (curtained glow) with mullions
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x120c08, emissive: 0xf2a65f, emissiveIntensity: 0.55, roughness: 0.2 }));
      win.position.set(sx * 5.6, 2.2, 0.01); ext.add(win);
      for (let i = 0; i <= 4; i++) box(0.05, 3.3, 0.08, darkMetal, sx * 5.6 - 1.6 + i * 0.8, 2.2, 0.04);
      box(3.3, 0.06, 0.1, darkMetal, sx * 5.6, 0.58, 0.05); box(3.3, 0.06, 0.1, darkMetal, sx * 5.6, 3.82, 0.05);
    }

    // brass lanterns flanking the door, each a real light grazing the stone
    const brass = this.brass = new THREE.MeshStandardMaterial({ color: 0xb8925a, metalness: 1, roughness: 0.32 });
    this.lanterns = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(sx * 1.75, 2.75, 0.16);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.2), new THREE.MeshStandardMaterial({ color: 0x24180e, emissive: 0xffc27a, emissiveIntensity: 1.3 }));
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), brass); cap.position.y = 0.28;
      const foot = cap.clone(); foot.position.y = -0.28;
      g.add(body, cap, foot); ext.add(g);
      const L = new THREE.PointLight(0xffb36b, 1.5, 5, 2); L.position.set(sx * 1.75, 2.75, 0.45); ext.add(L);
      this.lanterns.push(L);
    }

    // planting: low hedges and slim cypress silhouettes
    const leaf = new THREE.MeshStandardMaterial({ color: 0x23331c, roughness: 0.95 });
    for (const sx of [-1, 1]) {
      const hedge = new THREE.Mesh(new RoundedBoxGeometry(5.2, 0.7, 0.9, 3, 0.3), leaf); hedge.position.set(sx * 4.6, 0.65, 1.7); hedge.castShadow = hedge.receiveShadow = true; ext.add(hedge);
      for (const k of [0, 1]) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), leaf); c.scale.set(0.7, 2.8 + k * 0.6, 0.7);
        c.position.set(sx * (9.4 + k * 1.4), 2.6 + k * 0.3, 2.2 - k * 1.5); c.castShadow = true; ext.add(c);
      }
    }

    // golden-hour sun: low, from camera-left, raking the facade so louvers throw long shadows
    const sun = this.sun = new THREE.DirectionalLight(0xffa860, 1.7);
    sun.position.set(-16, 9, 14); sun.target.position.set(0, 2, 0); S.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(this.mobile ? 1024 : 2048, this.mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -4, near: 1, far: 60 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    S.add(sun);
    this.hemi = new THREE.HemisphereLight(0x8a90c0, 0x2a2118, 0.4); S.add(this.hemi);
  }

  /* ======================= THE DOOR ======================= */
  buildDoor() {
    const wood = woodTex('#6a3d1f', '#2a1306', '#a0703f', 21);
    const flMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.48, color: 0xeedccc });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x3a2112, roughness: 0.6 });
    const brass = this.brass;
    this.leaves = [];
    const W = 1.14, H = 4.0, D = 0.09;
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 1.14, 0.3, -0.12); this.scene.add(pivot);
      const leaf = new THREE.Group(); leaf.position.x = -side * W / 2; pivot.add(leaf);
      const core = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), backMat); core.position.y = H / 2; core.castShadow = core.receiveShadow = true; leaf.add(core);
      for (const face of [1, -1]) {
        const f = new THREE.Mesh(flutedGeo(W - 0.06, H - 0.06, 0.075, 0.02, 8), flMat);
        f.position.set(0, H / 2, face * (D / 2 + 0.0005)); if (face < 0) f.rotation.y = Math.PI; f.castShadow = true; f.receiveShadow = true; leaf.add(f);
      }
      // tall brass pull near the meeting stile, both faces
      for (const face of [1, -1]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 1.5, 16), brass);
        bar.position.set(side * (W / 2 - 0.14), 1.95, face * 0.12); bar.castShadow = true; leaf.add(bar);
        for (const yy of [1.3, 2.6]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 8), brass); st.rotation.x = Math.PI / 2; st.position.set(side * (W / 2 - 0.14), yy, face * 0.08); leaf.add(st); }
      }
      this.leaves.push({ pivot, side });
    }
  }

  /* ======================= THE LIVING ROOM ======================= */
  buildInterior() {
    const S = this.scene, room = this.room = new THREE.Group(); S.add(room);
    const RW = 9.6, RD = 10.4, RH = 4.8, Z0 = -0.4, ZB = Z0 - RD;
    this.ZB = ZB;
    const plaster = this.plaster = new THREE.MeshStandardMaterial({ color: 0xefe6d8, roughness: 0.95 });
    const ceilMat = this.ceilMat = new THREE.MeshStandardMaterial({ color: 0xf4ede2, roughness: 1 });
    const plane = (w, h, m, x, y, z, rx, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; room.add(o); return o; };
    plane(RD, RH, plaster, -RW / 2, RH / 2, (Z0 + ZB) / 2, 0, Math.PI / 2);
    plane(RD, RH, plaster, RW / 2, RH / 2, (Z0 + ZB) / 2, 0, -Math.PI / 2);
    plane(RW, RD, ceilMat, 0, RH, (Z0 + ZB) / 2, Math.PI / 2, 0);
    plane(RW, RH, plaster, 0, RH / 2, ZB - 0.01, 0, 0);
    // inner face of the front wall (keeps interior light inside)
    const inner = new THREE.Mesh(new THREE.BoxGeometry(RW, RH, 0.05), plaster); inner.position.set(0, RH / 2, Z0 - 0.03); room.add(inner);
    // cut the door out of that inner face by covering with two side pieces + top instead
    room.remove(inner);
    for (const [w, x] of [[(RW - 2.3) / 2, -(2.3 + (RW - 2.3) / 2) / 2 - 0.0], [(RW - 2.3) / 2, (2.3 + (RW - 2.3) / 2) / 2]]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), plaster); o.position.set(x < 0 ? -1.15 - w / 2 : 1.15 + w / 2, RH / 2, Z0 - 0.001); o.rotation.y = Math.PI; room.add(o);
    }
    { const o = new THREE.Mesh(new THREE.PlaneGeometry(2.3, RH - 4.3), plaster); o.position.set(0, 4.3 + (RH - 4.3) / 2, Z0 - 0.001); o.rotation.y = Math.PI; room.add(o); }

    // dropped ceiling with perimeter cove (emissive strip = indirect light)
    const tray = new THREE.Mesh(new THREE.BoxGeometry(RW - 1.6, 0.18, RD - 1.6), ceilMat); tray.position.set(0, RH - 0.38, (Z0 + ZB) / 2); room.add(tray);
    this.coveMat = new THREE.MeshBasicMaterial({ color: 0xffc98a });
    const cove = new THREE.Mesh(new THREE.BoxGeometry(RW - 1.5, 0.03, RD - 1.5), this.coveMat); cove.position.set(0, RH - 0.29, (Z0 + ZB) / 2); room.add(cove);

    // furniture shared by all styles (colours re-tint per style)
    this.sofaMat = new THREE.MeshStandardMaterial({ color: 0xe9dfcf, roughness: 0.95 });
    this.tableMat = new THREE.MeshStandardMaterial({ color: 0xb8925a, metalness: 0.9, roughness: 0.3 });
    this.rugMat = new THREE.MeshStandardMaterial({ color: 0xd7c8b0, roughness: 1 });
    this.potMat = new THREE.MeshStandardMaterial({ color: 0xcfc2ad, roughness: 0.8 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3c5a2c, roughness: 0.8 });
    const sofa = new THREE.Group(); sofa.position.set(0, 0, ZB + 1.55);
    const rb = (w, h, d, x, y, z, m = this.sofaMat, r = 0.08) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; sofa.add(o); return o; };
    rb(3.4, 0.38, 1.0, 0, 0.27, 0); rb(3.4, 0.7, 0.26, 0, 0.72, -0.4); rb(0.26, 0.58, 1.0, -1.83, 0.42, 0); rb(0.26, 0.58, 1.0, 1.83, 0.42, 0);
    for (const x of [-1.1, 0, 1.1]) rb(1.06, 0.16, 0.78, x, 0.53, 0.06, this.sofaMat, 0.07);
    for (const x of [-1.3, 1.3]) { const c = rb(0.45, 0.42, 0.14, x, 0.82, -0.18, this.potMat, 0.07); c.rotation.z = x * 0.08; }
    room.add(sofa); this.sofa = sofa;
    for (const sx of [-1, 1]) { // armchairs facing inward
      const a = new THREE.Group(); a.position.set(sx * 2.85, 0, ZB + 3.6); a.rotation.y = -sx * Math.PI / 2.6;
      const p = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.08), this.sofaMat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; a.add(o); };
      p(0.9, 0.38, 0.85, 0, 0.27, 0); p(0.9, 0.6, 0.2, 0, 0.66, -0.34); room.add(a);
    }
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 48), this.tableMat); table.position.set(0, 0.4, ZB + 3.3); table.castShadow = table.receiveShadow = true; room.add(table);
    const tbase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.38, 32), this.tableMat); tbase.position.set(0, 0.19, ZB + 3.3); tbase.castShadow = true; room.add(tbase);
    const rug = new THREE.Mesh(new RoundedBoxGeometry(5, 0.015, 3.6, 2, 0.006), this.rugMat); rug.position.set(0, 0.012, ZB + 2.9); rug.receiveShadow = true; room.add(rug);
    // plants in the two back corners
    for (const sx of [-1, 1]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.6, 24), this.potMat); pot.position.set(sx * 3.9, 0.3, ZB + 0.9); pot.castShadow = true; room.add(pot);
      const r = rng(sx > 0 ? 5 : 8);
      for (let i = 0; i < 9; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), leafMat); l.scale.set(0.12, 0.55 + r() * 0.3, 0.32);
        l.position.set(sx * 3.9 + (r() - 0.5) * 0.4, 1.0 + r() * 0.8, ZB + 0.9 + (r() - 0.5) * 0.4); l.rotation.set((r() - 0.5) * 0.9, r() * 3, (r() - 0.5) * 0.9); l.castShadow = true; room.add(l);
      }
    }

    // lights: soft key, front fill, a grazing wall-washer (reveals flutes), and a spill out of the door
    this.key = new THREE.PointLight(0xffd2a0, 22, 16, 1.6); this.key.position.set(0, 2.7, ZB + 5.2); room.add(this.key);
    this.fill = new THREE.PointLight(0xffe3c2, 1.6, 9, 1.8); this.fill.position.set(0, 2.6, -3.2); room.add(this.fill);
    const wash = this.wash = new THREE.SpotLight(0xffd6a6, 16, 9, 0.75, 0.85, 1.4);
    wash.position.set(0, RH - 0.45, ZB + 2.2); wash.target.position.set(0, 0.6, ZB); room.add(wash, wash.target);
    wash.castShadow = !this.mobile; wash.shadow.mapSize.set(1024, 1024); wash.shadow.bias = -0.0006; wash.shadow.normalBias = 0.015;
    const spill = this.spill = new THREE.SpotLight(0xffc888, 30, 18, 0.5, 0.7, 1.5);
    spill.position.set(0, 3.4, -4.5); spill.target.position.set(0, 0, 6); room.add(spill, spill.target);
    spill.castShadow = true; spill.shadow.mapSize.set(1024, 1024); spill.shadow.bias = -0.0008;
    this.wallZ = ZB;
  }

  /* ======================= 4 STYLE "CLADDINGS" ======================= */
  buildStyles() {
    const ZB = this.ZB, RW = 9.6;
    this.clipIn = new THREE.Plane(V(-1, 0, 0), -99); // keeps x <= c
    this.clipOut = new THREE.Plane(V(1, 0, 0), 99);  // keeps x >= -c
    const make = (opts) => { const m = new THREE.MeshStandardMaterial(opts); return m; };
    const mk = (g, geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const brass = make({ color: 0xc19a5e, metalness: 1, roughness: 0.28 });
    const gold = make({ color: 0xd6b26a, metalness: 1, roughness: 0.22 });
    const floor = (map, rough, rep, color = 0xffffff) => { map.repeat.set(...rep); return make({ map, roughness: rough, color }); };
    const wallH = 4.4, fw = 5.6;

    const groups = this.styleGroups = [];
    // 01 Walnut Warmth
    {
      const g = new THREE.Group();
      const wal = make({ map: woodTex('#734626', '#2b1407', '#a3713f', 31), roughness: 0.5, color: 0xf4e4d4 });
      mk(g, flutedGeo(fw, wallH, 0.09, 0.028, 8), wal, 0, wallH / 2, ZB + 0.02);
      const ch = make({ color: 0x1d1a17, roughness: 0.55 });
      for (const sx of [-1, 1]) { mk(g, flutedGeo((RW - fw) / 2 - 0.1, wallH, 0.05, 0.016, 6), ch, sx * (fw / 2 + (RW - fw) / 4 + 0.05), wallH / 2, ZB + 0.02); mk(g, new THREE.BoxGeometry(0.035, wallH, 0.05), brass, sx * (fw / 2 + 0.02), wallH / 2, ZB + 0.04); }
      const cove = make({ color: 0x111, emissive: 0xffb466, emissiveIntensity: 1.6 }); mk(g, new THREE.BoxGeometry(fw, 0.03, 0.05), cove, 0, wallH + 0.02, ZB + 0.1);
      mk(g, new THREE.PlaneGeometry(RW, 10.4), floor(marbleTex('#efe7da', '#b9a98f', 41), 0.18, [3, 3]), 0, 0.005, ZB + 5.2).rotation.x = -Math.PI / 2;
      // pendant: brass ring
      const ring = mk(g, new THREE.TorusGeometry(0.55, 0.025, 12, 64), make({ color: 0x222, emissive: 0xffc27a, emissiveIntensity: 1.3 }), 0, 3.1, ZB + 3.3); ring.rotation.x = Math.PI / 2;
      mk(g, new THREE.CylinderGeometry(0.004, 0.004, 1.3, 4), brass, 0, 3.8, ZB + 3.3);
      groups.push(g);
    }
    // 02 Italian Marble Luxe
    {
      const g = new THREE.Group();
      const mar = make({ map: marbleTex('#f6f3ee', '#8f8a86', 52, '#c9a96a'), roughness: 0.08, metalness: 0 });
      const n = 4, pw = RW / n;
      for (let i = 0; i < n; i++) { const m = mar.clone(); m.map = mar.map.clone(); m.map.offset.set(i * 0.37, 0); m.map.needsUpdate = true; mk(g, new THREE.BoxGeometry(pw - 0.03, wallH + 0.4, 0.04), m, -RW / 2 + pw * (i + 0.5), (wallH + 0.4) / 2, ZB + 0.03); }
      for (let i = 1; i < n; i++) mk(g, new THREE.BoxGeometry(0.03, wallH + 0.4, 0.06), gold, -RW / 2 + pw * i, (wallH + 0.4) / 2, ZB + 0.05);
      mk(g, new THREE.PlaneGeometry(RW, 10.4), floor(marbleTex('#f3f0ea', '#a7a19b', 61), 0.12, [2, 2]), 0, 0.005, ZB + 5.2).rotation.x = -Math.PI / 2;
      // crystal pendant: cluster of glowing drops
      const r = rng(4), cm = make({ color: 0xffffff, emissive: 0xfff0d8, emissiveIntensity: 1.2, roughness: 0.05 });
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, rad = 0.15 + r() * 0.42; mk(g, new THREE.SphereGeometry(0.035 + r() * 0.03, 10, 8), cm, Math.cos(a) * rad, 2.75 + r() * 0.6, ZB + 3.3 + Math.sin(a) * rad); }
      mk(g, new THREE.CylinderGeometry(0.5, 0.5, 0.02, 40), gold, 0, 3.45, ZB + 3.3);
      groups.push(g);
    }
    // 03 Charcoal Noir
    {
      const g = new THREE.Group();
      const ch = make({ color: 0x1a1817, roughness: 0.6 });
      const sl = new THREE.BoxGeometry(0.06, wallH, 0.07), n = Math.floor(RW / 0.1);
      const inst = new THREE.InstancedMesh(sl, ch, n); inst.castShadow = inst.receiveShadow = true; const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { m4.setPosition(-RW / 2 + 0.05 + i * 0.1, wallH / 2, ZB + 0.05); inst.setMatrixAt(i, m4); }
      g.add(inst);
      mk(g, new THREE.BoxGeometry(RW, wallH, 0.02), make({ color: 0x0b0a0a, roughness: 0.9 }), 0, wallH / 2, ZB + 0.005);
      const stone = make({ map: marbleTex('#3a3937', '#6d6a66', 77), roughness: 0.35 });
      mk(g, new THREE.BoxGeometry(3.2, wallH, 0.12), stone, 0, wallH / 2, ZB + 0.12);
      const lin = make({ color: 0x111, emissive: 0xffbf73, emissiveIntensity: 2.2 });
      for (const sx of [-1, 1]) mk(g, new THREE.BoxGeometry(0.03, wallH - 0.6, 0.03), lin, sx * 1.66, wallH / 2, ZB + 0.19);
      mk(g, new THREE.PlaneGeometry(RW, 10.4), floor(marbleTex('#2c2a28', '#55504a', 83), 0.3, [2, 2]), 0, 0.005, ZB + 5.2).rotation.x = -Math.PI / 2;
      mk(g, new THREE.BoxGeometry(1.6, 0.025, 0.06), lin, 0, 3.0, ZB + 3.3);
      mk(g, new THREE.CylinderGeometry(0.004, 0.004, 1.8, 4), brass, -0.7, 3.9, ZB + 3.3); mk(g, new THREE.CylinderGeometry(0.004, 0.004, 1.8, 4), brass, 0.7, 3.9, ZB + 3.3);
      groups.push(g);
    }
    // 04 Ivory Calm
    {
      const g = new THREE.Group();
      const iv = make({ color: 0xf0e7d6, roughness: 0.7 });
      mk(g, flutedGeo(fw, wallH, 0.1, 0.03, 8), iv, 0, wallH / 2, ZB + 0.02);
      const oak = make({ map: woodTex('#c9a676', '#8a6a42', '#e2c79c', 91), roughness: 0.6 });
      const back = make({ color: 0x2b2118, roughness: 1 });
      for (const sx of [-1, 1]) {
        const w = (RW - fw) / 2, cx = sx * (fw / 2 + w / 2);
        mk(g, new THREE.BoxGeometry(w, wallH, 0.02), back, cx, wallH / 2, ZB + 0.01);
        const cnt = Math.floor(w / 0.1), inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.065, wallH, 0.05), oak, cnt); inst.castShadow = inst.receiveShadow = true; const m4 = new THREE.Matrix4();
        for (let i = 0; i < cnt; i++) { m4.setPosition(cx - w / 2 + 0.05 + i * (w / cnt), wallH / 2, ZB + 0.05); inst.setMatrixAt(i, m4); }
        g.add(inst);
      }
      mk(g, new THREE.PlaneGeometry(RW, 10.4), floor(woodTex('#cfae80', '#9a7a52', '#e6cca4', 95), 0.55, [6, 3]), 0, 0.005, ZB + 5.2).rotation.x = -Math.PI / 2;
      const paper = make({ color: 0xfff6e6, emissive: 0xffe2b8, emissiveIntensity: 0.55, roughness: 1 });
      mk(g, new THREE.SphereGeometry(0.42, 32, 20), paper, 0, 3.0, ZB + 3.3);
      mk(g, new THREE.CylinderGeometry(0.004, 0.004, 1.4, 4), brass, 0, 3.95, ZB + 3.3);
      groups.push(g);
    }
    groups.forEach((g) => { g.visible = false; this.room.add(g); });

    // a soft vertical "fresh light" that rides the seam during a re-cladding sweep
    const seamMat = new THREE.MeshBasicMaterial({ map: softDot(), color: 0xffe3b8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.seam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 6.5), seamMat); this.seam.position.set(0, 2.3, ZB + 0.6); this.room.add(this.seam);

    // hotspot anchors (world space), per style
    this.hotAnchors = [V(0, 2.3, ZB + 0.1), V(-2.6, 4.45, ZB + 2.5), V(-1.9, 0.02, ZB + 5.2), V(1.3, 0.75, ZB + 1.6)];
  }

  setClip(group, plane) {
    group.traverse((o) => { if (o.material) { o.material.clippingPlanes = plane ? [plane] : null; o.material.needsUpdate = true; } });
  }

  /* ======================= DUST MOTES ======================= */
  buildMotes() {
    const N = this.mobile ? 220 : 420, pos = new Float32Array(N * 3), seed = new Float32Array(N); const r = rng(99);
    for (let i = 0; i < N; i++) {
      const outside = i < N * 0.35;
      pos[i * 3] = (r() - 0.5) * (outside ? 4 : 8.5);
      pos[i * 3 + 1] = 0.3 + r() * (outside ? 4 : 4.2);
      pos[i * 3 + 2] = outside ? 0.2 + r() * 6 : -0.6 - r() * 9.6;
      seed[i] = r() * 100;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.moteMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, col: { value: new THREE.Color(0xffd9a0) }, map: { value: softDot() }, px: { value: this.renderer.getPixelRatio() }, glow: { value: 0.0 } },
      vertexShader: `attribute float seed; uniform float t,px; varying float a;
        void main(){ vec3 p=position; float s=seed;
          p.x+=sin(t*.11+s)*.35+sin(t*.31+s*2.)*.08; p.y+=sin(t*.07+s*1.3)*.25+mod(t*.02+s,1.)*.0; p.z+=cos(t*.09+s)*.3;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          a=.35+.65*(.5+.5*sin(t*.6+s*3.)); gl_PointSize=(14.+8.*fract(s))*px/(-mv.z); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 col; uniform float glow; varying float a;
        void main(){ vec4 c=texture2D(map,gl_PointCoord); gl_FragColor=vec4(col, c.a*a*glow); }`,
    });
    this.motes = new THREE.Points(g, this.moteMat); this.motes.frustumCulled = false; this.scene.add(this.motes);
  }

  /* ======================= STYLE STATE ======================= */
  styleLook(i) { return this.content.styles[i].scene; }
  applyStyleInstant(i) {
    this.styleIndex = i;
    this.styleGroups.forEach((g, k) => { g.visible = k === i; this.setClip(g, null); });
    const L = this.styleLook(i);
    this.look = { sofa: new THREE.Color(L.sofa), table: new THREE.Color(L.table), rug: new THREE.Color(L.rug), pot: new THREE.Color(L.pot), wall: new THREE.Color(L.sideWall), ceil: new THREE.Color(L.ceiling), light: new THREE.Color(L.light), cove: new THREE.Color(L.cove), mote: new THREE.Color(L.mote), key: L.key, exposure: L.exposure, tableMetal: L.tableMetal };
    this.lookTarget = this.look;
    this.applyLook(1);
  }
  applyLook(k) {
    const a = this.look, b = this.lookTarget;
    const lerpC = (x, y) => x.lerp(y, k);
    lerpC(a.sofa, b.sofa); lerpC(a.table, b.table); lerpC(a.rug, b.rug); lerpC(a.pot, b.pot); lerpC(a.wall, b.wall); lerpC(a.ceil, b.ceil); lerpC(a.light, b.light); lerpC(a.cove, b.cove); lerpC(a.mote, b.mote);
    a.key += (b.key - a.key) * k; a.exposure += (b.exposure - a.exposure) * k; a.tableMetal += (b.tableMetal - a.tableMetal) * k;
    this.sofaMat.color.copy(a.sofa); this.tableMat.color.copy(a.table); this.tableMat.metalness = a.tableMetal; this.rugMat.color.copy(a.rug); this.potMat.color.copy(a.pot);
    this.plaster.color.copy(a.wall); this.ceilMat.color.copy(a.ceil); this.coveMat.color.copy(a.cove);
    this.key.color.copy(a.light); this.fill.color.copy(a.light); this.wash.color.copy(a.light);
    this.key.intensity = a.key * 0.28; this.moteMat.uniforms.col.value.copy(a.mote);
  }

  setStyle(i, { instant = false } = {}) {
    if (i === this.styleIndex && !this.sweep) return;
    if (instant || this.reduced) { this.sweep = null; this.applyStyleInstant(i); return; }
    const from = this.sweep ? this.sweep.to : this.styleIndex;
    if (this.sweep) { this.styleGroups[this.sweep.from].visible = false; this.setClip(this.styleGroups[this.sweep.from], null); }
    const L = this.styleLook(i);
    this.lookTarget = { sofa: new THREE.Color(L.sofa), table: new THREE.Color(L.table), rug: new THREE.Color(L.rug), pot: new THREE.Color(L.pot), wall: new THREE.Color(L.sideWall), ceil: new THREE.Color(L.ceiling), light: new THREE.Color(L.light), cove: new THREE.Color(L.cove), mote: new THREE.Color(L.mote), key: L.key, exposure: L.exposure, tableMetal: L.tableMetal };
    const dir = i > from ? 1 : -1;
    this.sweep = { from, to: i, t: 0, dur: 1.6, dir };
    const gIn = this.styleGroups[i], gOut = this.styleGroups[from];
    gIn.visible = true; gOut.visible = true;
    this.setClip(gIn, this.clipIn); this.setClip(gOut, this.clipOut);
    this.styleIndex = i; this.breath = 1;
  }
  stepSweep(dt) {
    const s = this.sweep; if (!s) return;
    s.t += dt / s.dur; const e = easeInOut(s.t);
    const edge = 6.2, x = s.dir > 0 ? -edge + 2 * edge * e : edge - 2 * edge * e;
    if (s.dir > 0) { this.clipIn.normal.set(-1, 0, 0); this.clipIn.constant = x; this.clipOut.normal.set(1, 0, 0); this.clipOut.constant = -x; }
    else { this.clipIn.normal.set(1, 0, 0); this.clipIn.constant = -x; this.clipOut.normal.set(-1, 0, 0); this.clipOut.constant = x; }
    this.seam.position.x = x; this.seam.material.opacity = Math.sin(Math.PI * clamp01(s.t)) * 0.55;
    if (s.t >= 1) {
      this.styleGroups[s.from].visible = false; this.setClip(this.styleGroups[s.from], null); this.setClip(this.styleGroups[s.to], null);
      this.seam.material.opacity = 0; this.sweep = null;
    }
  }

  /* ======================= CAMERA PATH ======================= */
  // keyframes: [progress, camera position, look target]
  static KEYS = [
    [0.00, V(0, 1.62, 17), V(0, 2.7, 0)],
    [0.15, V(0, 1.62, 9.0), V(0, 2.35, 0)],
    [0.55, V(0, 1.6, 4.6), V(0, 2.1, -2)],
    [0.70, V(0, 1.58, 1.0), V(0, 1.9, -7)],
    [0.86, V(0, 1.5, -1.7), V(0, 1.75, -10.8)],
    [1.00, V(0, 1.5, -1.9), V(0, 1.75, -10.8)],
  ];
  buildPath() {
    const K = Stage.KEYS;
    this.posCurve = new THREE.CatmullRomCurve3(K.map((k) => k[1]), false, 'centripetal');
    this.lookCurve = new THREE.CatmullRomCurve3(K.map((k) => k[2]), false, 'centripetal');
  }
  pathU(p) { const K = Stage.KEYS; for (let i = 0; i < K.length - 1; i++) { if (p <= K[i + 1][0]) { const t = (p - K[i][0]) / (K[i + 1][0] - K[i][0]); return (i + t) / (K.length - 1); } } return 1; }

  setProgress(p) { this.progress = clamp01(p); }
  jumpTo(p) { this.progress = this.smoothP = clamp01(p); const a = p > 0.55 ? 88 * Math.PI / 180 : 0; this.doorAngle = [a, a]; this.doorVel = [0, 0]; this.visible = true; }

  /* ======================= FRAME ======================= */
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false); this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    // keep a constant horizontal field so the door stays framed on phones
    const hfov = (w / h < 1 ? 74 : 62) * Math.PI / 180;
    this.camera.fov = Math.min(78, 2 * Math.atan(Math.tan(hfov / 2) / this.camera.aspect) * 180 / Math.PI);
    this.camera.updateProjectionMatrix();
  }

  tick() {
    const dt = Math.min(0.1, this.clock.getDelta()); this.time += dt;
    if (!this.posCurve) this.buildPath();
    // critically damped follow of scroll: the camera has mass
    const target = this.reduced ? (this.progress < 0.5 ? 0 : 1) : this.progress;
    this.smoothP = this.reduced ? target : damp(this.smoothP, target, 3.2, dt);
    const p = this.smoothP;

    // door: spring-driven hinges (zeta = 1, no overshoot); right leaf trails a touch
    const open = easeInOut(smooth(0.15, 0.55, p)) * (88 * Math.PI / 180);
    for (let k = 0; k < 2; k++) {
      const goal = this.reduced ? (p > 0.5 ? 88 * Math.PI / 180 : 0) : open;
      const w0 = k ? 5.2 : 6.0; // natural frequency (rad/s)
      const acc = w0 * w0 * (goal - this.doorAngle[k]) - 2 * w0 * this.doorVel[k];
      this.doorVel[k] += acc * dt; this.doorAngle[k] += this.doorVel[k] * dt;
      const L = this.leaves[k]; L.pivot.rotation.y = L.side < 0 ? this.doorAngle[k] : -this.doorAngle[k];
    }
    const openAmt = this.doorAngle[0] / (88 * Math.PI / 180);

    // camera along the path + tiny breathing handheld drift + pointer parallax
    const u = this.pathU(p);
    const pos = this.posCurve.getPoint(Math.min(1, u)), look = this.lookCurve.getPoint(Math.min(1, u));
    this.pointerS.x = damp(this.pointerS.x, this.pointer.x, 2.0, dt); this.pointerS.y = damp(this.pointerS.y, this.pointer.y, 2.0, dt);
    const t = this.time, hand = this.reduced ? 0 : 1;
    this.breath = damp(this.breath, 0, 1.4, dt);
    pos.x += (Math.sin(t * 0.37) * 0.012 + Math.sin(t * 0.91) * 0.004) * hand + this.pointerS.x * 0.12 * hand;
    pos.y += (Math.sin(t * 0.53 + 1) * 0.01) * hand - this.pointerS.y * 0.05 * hand;
    pos.z += this.breath * 0.35 * Math.sin(Math.PI * (1 - this.breath)) * (p > 0.8 ? 1 : 0);
    look.x += this.pointerS.x * 0.35 * hand; look.y -= this.pointerS.y * 0.18 * hand;
    this.camera.position.copy(pos); this.camera.lookAt(look);
    this.camera.rotation.z += Math.sin(t * 0.29) * 0.0018 * hand;

    // eye adaptation & light balance: outside dusk -> warm interior
    const inside = smooth(0.58, 0.82, p);
    if (this.sweep) { this.stepSweep(dt); this.applyLook(1 - Math.exp(-3.5 * dt)); } else this.applyLook(1 - Math.exp(-4 * dt));
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.0, this.look.exposure, inside);
    this.bloom.strength = THREE.MathUtils.lerp(0.4 + openAmt * 0.35, 0.3, inside);
    this.spill.intensity = 30 * (0.25 + 0.75 * openAmt);
    this.sun.intensity = THREE.MathUtils.lerp(1.7, 0.3, inside);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(0.22, 0.38, inside);
    this.moteMat.uniforms.t.value = t;
    this.moteMat.uniforms.glow.value = this.reduced ? 0 : 0.25 + openAmt * 0.55;

    this.composer.render();
    for (const fn of this.listeners) fn(p);
  }

  start() {
    if (this.running) return; this.running = true; this.clock.getDelta();
    const loop = () => { if (!this.running) return; if (this.visible) this.tick(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // project hotspot anchors to screen pixels (null if behind camera)
  project() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return this.hotAnchors.map((a) => { const v = a.clone().project(this.camera); return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h }; });
  }

  // render a still of a style from the final interior viewpoint (for thumbnails)
  snapshot(i, width = 480) {
    const saved = { p: this.smoothP, idx: this.styleIndex, look: this.look };
    this.applyStyleInstant(i);
    if (!this.posCurve) this.buildPath();
    const K = Stage.KEYS[Stage.KEYS.length - 1];
    this.camera.position.copy(K[1]); this.camera.lookAt(K[2]);
    for (const L of this.leaves) L.pivot.rotation.y = L.side < 0 ? 1.53 : -1.53;
    this.renderer.toneMappingExposure = this.look.exposure; this.bloom.strength = 0.38; this.sun.intensity = 0.4; this.scene.environmentIntensity = 0.38; this.moteMat.uniforms.glow.value = 0;
    const aspect = this.camera.aspect, fov = this.camera.fov;
    this.camera.aspect = 4 / 3; this.camera.fov = 2 * Math.atan(Math.tan(31 * Math.PI / 180) / (4 / 3)) * 180 / Math.PI; this.camera.updateProjectionMatrix();
    const W = this.canvas.width, H = this.canvas.height;
    this.composer.render();
    const out = document.createElement('canvas'); out.width = width; out.height = Math.round(width * 0.75);
    const sw = Math.min(W, H * 4 / 3), sh = sw * 0.75;
    out.getContext('2d').drawImage(this.canvas, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, out.width, out.height);
    this.camera.aspect = aspect; this.camera.fov = fov; this.camera.updateProjectionMatrix();
    this.applyStyleInstant(saved.idx);
    return out.toDataURL('image/jpeg', 0.86);
  }
}
