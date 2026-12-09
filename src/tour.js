// Pooja Decor: the full-house tour, played like one film.
// Each stop holds on its photograph (with a slow push-in), then the real walk-through clips
// carry the camera to the next room. Steps with no clip turn over with the louver.
// It plays by itself while on screen, pauses when you scroll away, and the chapter rail jumps.
import { louver } from './film.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function initTour(api) {
  const { C, reduced, mobile } = api;
  const T = C.tour; const sec = $('#tour');
  if (!sec || !T || !T.stops || !T.stops.length) return null;
  const S = T.stops, n = S.length, HOLD = (T.hold || 3.4) * 1000, RATE = T.playbackRate || 1;
  const src = (k) => (mobile && S[k].imgMobile) || S[k].img;
  sec.hidden = false;

  const view = $('#tView'), img = $('#tImg'), card = $('#tCard'), rail = $('#tStops'), bar = $('#tBar'), playBtn = $('#tPlay');
  img.src = src(0); img.alt = S[0].alt || S[0].title;
  img.addEventListener('error', () => { if (!img.naturalWidth && img.src.endsWith(src(0))) { sec.hidden = true; ScrollTrigger.refresh(); } }, { once: true });
  rail.innerHTML = S.map((s, k) => `<button type="button" class="tStop" data-k="${k}" aria-current="${k === 0}" aria-label="Go to ${esc(s.title)}"><i></i><span>${esc(s.short || s.title)}</span></button>`).join('');

  // the clips that carry the camera INTO stop k (one video element each)
  const clips = S.map((s) => (reduced ? [] : (s.videos || (s.video ? [s.video] : [])).map((u) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'none'; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.className = 'tVid'; v.src = u; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    view.insertBefore(v, $('.tShade', view)); return v;
  })));

  // rough running time per stop, for the progress bar
  const segLen = S.map((s, k) => HOLD + (clips[k].length ? clips[k].length * 5000 / RATE : 1100));
  const total = segLen.reduce((a, b) => a + b, 0);
  const startOf = (k) => segLen.slice(0, k).reduce((a, b) => a + b, 0);

  const fill = (k) => {
    const s = S[k];
    card.innerHTML = `<p class="eyebrow">${pad(k + 1)} / ${pad(n)}${s.eyebrow ? ' · ' + esc(s.eyebrow) : ''}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.panels ? `<p class="tPanels"><b>On the walls</b> ${esc(s.panels)}</p>` : ''}`;
    $$('.tStop', rail).forEach((b, j) => { b.setAttribute('aria-current', j === k); b.classList.toggle('past', j < k); });
    img.alt = s.alt || s.title;
    const cur = $(`.tStop[data-k="${k}"]`, rail); if (cur && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: cur.offsetLeft - rail.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
  };
  const cardIn = (k) => {
    if (reduced) { fill(k); return; }
    gsap.timeline().to(card, { opacity: 0, y: -12, duration: 0.3, ease: 'power2.in' }).add(() => fill(k)).fromTo(card, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' });
  };
  const kb = () => { img.classList.remove('kb'); void img.offsetWidth; img.classList.add('kb'); };

  let shown = 0, playing = false, inView = false, run = 0, t0 = 0, base = 0;
  fill(0); kb();

  // the progress bar follows the film clock
  gsap.ticker.add(() => { if (!playing) return; const t = Math.min(total, base + (performance.now() - t0)); bar.style.transform = `scaleX(${(t / total).toFixed(4)})`; });
  const setClock = (ms) => { base = ms; t0 = performance.now(); bar.style.transform = `scaleX(${(ms / total).toFixed(4)})`; };

  const hideClips = () => clips.flat().forEach((v) => { if (!v.paused) v.pause(); v.style.opacity = 0; });
  function turnTo(k) { const from = shown; shown = k; return louver(view, src(from), src(k), { reduced, duration: 1.0, swap: () => { img.src = src(k); kb(); } }); }

  // play the clips that arrive at stop k; resolves false if anything fails (then we louver instead)
  async function playClips(k, id) {
    const list = clips[k];
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      const ok = await new Promise((res) => {
        let started = false;
        const clean = () => { v.onplaying = v.onended = v.onerror = null; clearTimeout(g); };
        const g = setTimeout(() => { if (!started) { clean(); res(false); } }, 4000);
        v.onplaying = () => { started = true; v.style.opacity = 1; list.forEach((o) => { if (o !== v) o.style.opacity = 0; }); };
        v.onended = () => { clean(); res(true); };
        v.onerror = () => { clean(); res(false); };
        v.playbackRate = RATE; try { v.currentTime = 0; } catch (_) {}
        const p = v.play(); if (p && p.catch) p.catch(() => { clean(); res(false); });
        if (i + 1 < list.length) list[i + 1].preload = 'auto';
      });
      if (id !== run) return false;
      if (!ok) { list.forEach((o) => { o.pause(); o.style.opacity = 0; }); return false; }
    }
    shown = k; img.src = src(k); kb();
    gsap.to(list[list.length - 1], { opacity: 0, duration: 0.4, delay: 0.05 });
    const nxt = clips[(k + 1) % n][0]; if (nxt) nxt.preload = 'auto';
    return true;
  }

  async function loop(from) {
    const id = ++run; playing = true; playBtn.setAttribute('aria-pressed', 'true'); playBtn.setAttribute('aria-label', 'Pause the tour'); sec.classList.add('playing');
    let k = from;
    setClock(startOf(k));
    while (id === run) {
      await sleep(HOLD); if (id !== run) return;
      const next = (k + 1) % n;
      cardIn(next);
      if (next !== 0 && clips[next].length) { if (!(await playClips(next, id))) { if (id !== run) return; await turnTo(next); } }
      else await turnTo(next);
      if (id !== run) return;
      k = next; setClock(startOf(k));
    }
  }
  function pause() {
    run++; playing = false; hideClips(); img.src = src(shown);
    playBtn.setAttribute('aria-pressed', 'false'); playBtn.setAttribute('aria-label', 'Play the tour'); sec.classList.remove('playing');
  }
  async function jump(k) {
    const resume = playing; pause();
    if (k !== shown) { cardIn(k); await turnTo(k); }
    setClock(startOf(k));
    if (resume && inView) loop(k);
  }

  playBtn.addEventListener('click', () => { if (playing) { pause(); sec.dataset.userPaused = '1'; } else { delete sec.dataset.userPaused; loop(shown); } });
  rail.addEventListener('click', (e) => { const b = e.target.closest('.tStop'); if (b) jump(+b.dataset.k); });
  sec.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); jump(Math.min(n - 1, shown + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); jump(Math.max(0, shown - 1)); }
  });

  // fetch the first clips as the tour comes close; play while it fills most of the screen
  ScrollTrigger.create({ trigger: sec, start: 'top 160%', once: true, onEnter: () => { const f = clips.find((l) => l.length); if (f) f[0].preload = 'auto'; } });
  ScrollTrigger.create({
    trigger: sec, start: 'top 45%', end: 'bottom 55%',
    onToggle: (s) => { inView = s.isActive; if (reduced) return; if (inView && !playing && !sec.dataset.userPaused) loop(shown); if (!inView && playing) pause(); },
  });
  addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
  return { pause };
}
