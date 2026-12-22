// Pooja Decor v3: the build-the-hall hero. One fixed camera; scroll turns a vacant hall into a finished one.
// Frames of three short films (bare -> panels -> ceiling -> lit, furnished hall) are scrubbed on a canvas,
// the lamps then flare on one by one, the brass logo sign lights up, and a Morning / Evening / Night switch appears.
import { Film, coverRect } from './film.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function initBuild(api) {
  const { C, mobile, reduced } = api;
  const B = C.build; if (!B) return null;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sec = $('#build'); if (!sec) return null;
  const pin = $('.bPin', sec), canvas = $('#bFilm'), glowsEl = $('#bGlows'), sign = $('#bSign');
  const ceil = $('#bCeil');
  const kick = $('#bKick'), head = $('#bHead'), sub = $('#bSub'), steps = $('#bSteps'), modesEl = $('#bModes'), cue = $('.bCue', sec);
  const FR = (mobile && B.frames.mobile) || B.frames.desktop;
  const crop = FR.crop || { x0: 0, x1: 1 }; // mobile frames are a centred vertical crop of the wide frame
  const mapX = (x) => (x - crop.x0) / (crop.x1 - crop.x0);

  /* ---------- film ---------- */
  const film = new Film(canvas, { path: FR.path, count: FR.count, ext: FR.ext || 'webp', digits: 4, prefix: 'f', focus: { x: FR.focusX ?? 0.5, y: 0.5 } });
  film.visible = true;
  const segs = B.segments; // [[pStart, pEnd, fStart, fEnd], ...] f in 0..1 of the whole film
  const frameAt = (p) => {
    let f = 0;
    for (const [a, b, f0, f1] of segs) { if (p >= a) f = p >= b ? f1 : lerp(f0, f1, smooth(a, b, p) * 0.15 + ((p - a) / (b - a)) * 0.85); }
    return f;
  };

  /* ---------- stage copy and step rail ---------- */
  const ST = B.stages;
  steps.innerHTML = ST.map((s, i) => `<li data-i="${i}"><button type="button" aria-label="${s.step}"><i></i><span>${s.step}</span></button></li>`).join('');
  let shownStage = -1, textTl = null;
  const showStage = (i, instant) => {
    if (i === shownStage) return; shownStage = i;
    $$('li', steps).forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
    // always write the stage that is current when the swap happens (fast scrolling skips stages)
    const fill = () => { const j = shownStage, s = ST[j]; kick.textContent = `${String(j + 1).padStart(2, '0')} · ${s.kicker}`; head.innerHTML = s.head; sub.textContent = s.sub || ''; };
    if (instant || reduced) { fill(); return; }
    if (textTl) textTl.kill();
    gsap.killTweensOf([kick, head, sub]);
    textTl = gsap.timeline()
      .to([kick, head, sub], { opacity: 0, y: -14, duration: 0.28, ease: 'power2.in', stagger: 0.03 })
      .add(fill)
      .fromTo([kick, head, sub], { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
  };
  $$('button', steps).forEach((b, k) => b.addEventListener('click', () => {
    const p = ST[k].at, y = sec.offsetTop + p * (sec.offsetHeight - innerHeight) + 2;
    api.scrollTo(y, { duration: 1.4 });
  }));

  /* ---------- lamps, sign, lighting modes ---------- */
  const lamps = B.lamps.filter((l) => { const x = mapX(l.x); return x > 0.02 && x < 0.98; });
  glowsEl.innerHTML = lamps.map((l) => `<i class="glow ${l.kind}" style="--s:${l.size || 1}"></i>`).join('');
  const glows = $$('.glow', glowsEl);
  const imgs = {};
  $$('.bMode', pin).forEach((im) => { const md = B.modes?.[im.dataset.mode]; if (md) im.dataset.src = (mobile && md.imgMobile) || md.img; imgs[im.dataset.mode] = im; });
  const DEF = B.defaultMode || 'night'; let mode = DEF, modeOn = false, lampT = 0;
  const setMode = (m, user) => {
    mode = m;
    $$('button', modesEl).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
    Object.entries(imgs).forEach(([k, im]) => { if (k === '_loaded') return;
      gsap.to(im, { opacity: k === m ? 1 : 0, duration: reduced ? 0 : 0.9, ease: 'power2.inOut' });
    });
    pin.dataset.mode = m;
    if (user) api.track?.('lighting_' + m);
  };
  $$('button', modesEl).forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode, true)));

  const place = () => { // keep lamps and sign glued to the photo as the window resizes
    const box = pin.getBoundingClientRect(), iw = FR.w || 16, ih = FR.h || 9;
    const r = coverRect(iw, ih, box.width, box.height, FR.focusX ?? 0.5, 0.5);
    lamps.forEach((l, k) => { glows[k].style.transform = `translate3d(${(r.x + mapX(l.x) * r.w).toFixed(1)}px,${(r.y + l.y * r.h).toFixed(1)}px,0) translate(-50%,-50%)`; glows[k].style.width = glows[k].style.height = `${(r.w * 0.07 * (l.size || 1)).toFixed(1)}px`; });
    const g = B.sign; const w = g.w * r.w / (crop.x1 - crop.x0);
    Object.assign(sign.style, { left: `${(r.x + mapX(g.x) * r.w).toFixed(1)}px`, top: `${(r.y + g.y * r.h).toFixed(1)}px`, width: `${w.toFixed(1)}px` });
  };
  addEventListener('resize', place);

  /* ---------- scroll ---------- */
  let P = 0;
  const update = (p) => {
    P = p;
    if (p > 0.55 && !imgs._loaded) { imgs._loaded = 1; Object.values(imgs).forEach((im) => { if (im.dataset && im.dataset.src && !im.getAttribute('src')) im.src = im.dataset.src; }); }
    film.setProgress(frameAt(p));
    let si = 0; ST.forEach((s, k) => { if (p >= s.from) si = k; }); showStage(si);
    cue.style.opacity = 1 - smooth(0.005, 0.04, p);
    // lamps flare on one by one, then settle to a steady glow
    const L0 = B.lampsFrom, L1 = B.lampsTo;
    glows.forEach((g, k) => {
      const t0 = L0 + (k / Math.max(1, glows.length)) * (L1 - L0) * 0.85;
      const on = smooth(t0, t0 + 0.012, p), settle = smooth(t0 + 0.012, t0 + 0.05, p);
      g.style.setProperty('--on', on.toFixed(3)); g.style.setProperty('--flare', (on * (1 - settle * 0.6)).toFixed(3));
    });
    const s = smooth(B.signFrom, B.signFrom + 0.04, p);
    sign.style.setProperty('--sign', s.toFixed(3));
    sign.classList.toggle('lit', p > B.signFrom + 0.01);
    const m = p > B.modesFrom; if (m !== modeOn) { modeOn = m; modesEl.classList.toggle('on', m); pin.classList.toggle('modes', m); if (!m && mode !== DEF) setMode(DEF); }
    pin.style.setProperty('--shade', (0.55 - smooth(0.0, 0.12, p) * 0.2).toFixed(3));
    // look up: the camera tilts to the finished ceiling, holds, then comes back down to the room
    if (ceil && B.ceiling) {
      const C = B.ceiling;
      if (p > C.load && !ceil.getAttribute('src')) ceil.src = (mobile && C.imgMobile) || C.img;
      const up = smooth(C.in0, C.in1, p), down = smooth(C.out0, C.out1, p), o = up * (1 - down);
      ceil.style.opacity = o.toFixed(3);
      ceil.style.visibility = o > 0.001 ? 'visible' : 'hidden';
      ceil.style.transform = `translate3d(0,${((1 - up) * -14 + down * -10).toFixed(2)}%,0) scale(${(1.12 - 0.12 * up + 0.04 * down).toFixed(4)})`;
    }
  };
  ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: (st) => update(st.progress),
    onToggle: (st) => { film.visible = st.isActive; } });
  ScrollTrigger.create({ trigger: sec, start: 'bottom 80px', onEnter: () => $('#nav').classList.add('solid'), onLeaveBack: () => $('#nav').classList.remove('solid') });

  // a gentle parallax: the room leans a few pixels toward the pointer (feels 3D, costs nothing)
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const layers = $('.bLayers', pin);
    const qx = gsap.quickTo(layers, 'x', { duration: 1.4, ease: 'power3' }), qy = gsap.quickTo(layers, 'y', { duration: 1.4, ease: 'power3' });
    const rx = gsap.quickTo(layers, 'rotationY', { duration: 1.6, ease: 'power3' }), ry = gsap.quickTo(layers, 'rotationX', { duration: 1.6, ease: 'power3' });
    pin.addEventListener('pointermove', (e) => { const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5; qx(-nx * 18); qy(-ny * 12); rx(nx * 1.6); ry(-ny * 1.2); });
    pin.addEventListener('pointerleave', () => { qx(0); qy(0); rx(0); ry(0); });
  }

  gsap.ticker.add((t, dtMs) => { if (film.visible) film.tick(Math.min(0.1, dtMs / 1000)); });

  return {
    film,
    async ready(onProgress) {
      await film.load(0); film.draw(true); place();
      showStage(0, true); update(0); setMode(DEF);
      onProgress?.(1);
    },
    intro() {
      film.preload(1); // the rest of the film streams in only after the page is open
      if (reduced) return;
      gsap.from([kick, head, sub], { opacity: 0, y: 30, duration: 1.6, stagger: 0.1, delay: 0.2, ease: 'expo.out' });
      gsap.from('#bSteps li', { opacity: 0, x: 20, duration: 1.2, stagger: 0.06, delay: 0.5, ease: 'expo.out' });
      gsap.fromTo('.bLayers', { scale: 1.12 }, { scale: 1, duration: 2.4, ease: 'expo.out' });
    },
    place,
  };
}
