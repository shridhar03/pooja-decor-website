// Pooja Decor: the Home tour as one scroll-driven walkthrough.
// The home fills the screen from the first frame; the camera
// walks in through the door and on through the hall, dining room, kitchen and pooja room (real frames),
// turns into the bedroom, then pulls back to the whole home, still full screen.
import { Film, coverRect } from './film.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);

export function initWalk(api) {
  const { C, reduced, mobile } = api;
  const T = C.tour, W = T && T.walk, sec = $('#tour');
  if (!sec || !W) return null;
  sec.hidden = false; sec.classList.add('walk');
  const S = T.stops, n = S.length;
  const view = $('#tView'), card = $('#tCard'), rail = $('#tStops'), bar = $('#tBar');
  $('#tPlay')?.remove(); $('#tImg')?.remove();

  // stage: the film canvas plus two stills (bedroom, whole home), all inside one frame that can shrink
  const F = (mobile && W.mobile) || W.desktop;
  const frame = document.createElement('div'); frame.className = 'wFrame';
  frame.innerHTML = `<canvas class="wFilm" aria-hidden="true"></canvas><img class="wStill wA" alt="" decoding="async"><img class="wStill wB" alt="" decoding="async">`;
  view.insertBefore(frame, view.firstChild);
  const cvs = $('.wFilm', frame), A = $('.wA', frame), B = $('.wB', frame);
  const still = (o) => (mobile && o.imgMobile) || o.img;
  A.dataset.src = still(W.bedroom); B.dataset.src = still(W.whole);
  A.alt = W.bedroom.alt || ''; B.alt = W.whole.alt || '';
  // ceiling looks: stills that tilt in over the walk, then hand back
  const CL = (W.ceilings || []).map((c) => {
    const im = document.createElement('img'); im.className = 'wStill wC'; im.alt = c.alt || ''; im.decoding = 'async';
    im.dataset.src = still(c); frame.appendChild(im); return { c, im };
  });

  const film = new Film(cvs, { path: F.path, count: F.count, ext: 'webp' });
  film.resize = function () { // size by layout, not by the shrink transform
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round((this.canvas.clientWidth || innerWidth) * dpr);
    this.canvas.height = Math.round((this.canvas.clientHeight || innerHeight) * dpr);
  };
  film.resize();
  let started = false;
  const start = () => {
    if (started) return; started = true;
    film.load(0).then(() => film.draw(true));
    film.preload(1);
    [A, B, ...CL.map((x) => x.im)].forEach((im) => { im.src = im.dataset.src; });
  };
  // begin streaming frames a screen before the tour arrives
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { start(); io.disconnect(); } }, { rootMargin: '150% 0px' }).observe(sec);

  // where each chapter begins on the scroll (0..1); filmed rooms map onto frames
  const P = W.phases; // { grow, filmEnd, bedIn, bedOut, wholeIn, shrink }
  const fp = (f) => P.grow + (P.filmEnd - P.grow) * (f / (F.count - 1));
  const at = S.map((s, k) => (s.frame != null ? (k === 0 ? 0 : fp(s.frame)) : s.at));

  rail.innerHTML = S.map((s, k) => `<button type="button" class="tStop" data-k="${k}" aria-current="${k === 0}" aria-label="Go to ${esc(s.title)}"><i></i><span>${esc(s.short || s.title)}</span></button>`).join('');
  let shownK = -1;
  const fill = (k) => {
    const s = S[k];
    card.innerHTML = `<p class="eyebrow">${pad(k + 1)} / ${pad(n)}${s.eyebrow ? ' · ' + esc(s.eyebrow) : ''}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.panels ? `<p class="tPanels"><b>On the walls</b>${esc(s.panels)}</p>` : ''}`;
    $$('.tStop', rail).forEach((b, j) => { b.setAttribute('aria-current', j === k); b.classList.toggle('past', j < k); });
    const cur = $(`.tStop[data-k="${k}"]`, rail); if (cur && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: cur.offsetLeft - rail.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
  };
  const showCard = (k) => {
    if (k === shownK) return; shownK = k;
    if (reduced) { fill(k); return; }
    gsap.killTweensOf(card);
    gsap.timeline().to(card, { opacity: 0, y: -10, duration: 0.2, ease: 'power2.in' }).add(() => fill(k)).fromTo(card, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' });
  };

  // one function paints the whole state for a scroll position
  const paint = (p) => {
    // size: half at the very start and the very end
    const grow = ease(seg(p, 0, P.grow)), shrink = ease(seg(p, P.shrink, 1));
    const sc = 1; // full size from the first frame to the last (owner's request)
    frame.style.setProperty('--s', sc.toFixed(4));
    frame.style.setProperty('--rad', '0px');
    // the walk-through film
    film.setProgress(seg(p, P.grow, P.filmEnd));
    // bedroom and whole home stills cross-fade in, each with a slow push
    const a = ease(seg(p, P.filmEnd, P.bedIn)) * (1 - ease(seg(p, P.bedOut, P.wholeIn)));
    const b = ease(seg(p, P.bedOut, P.wholeIn));
    A.style.opacity = a.toFixed(3); B.style.opacity = b.toFixed(3);
    A.style.transform = `scale(${(1.08 - 0.08 * seg(p, P.filmEnd, P.wholeIn)).toFixed(4)})`;
    B.style.transform = `scale(${(1.06 - 0.06 * seg(p, P.bedOut, P.shrink)).toFixed(4)})`;
    CL.forEach(({ c, im }) => {
      const up = ease(seg(p, c.in0, c.in1)), down = ease(seg(p, c.out0, c.out1)), o = up * (1 - down);
      im.style.opacity = o.toFixed(3);
      im.style.transform = `translate3d(0,${((1 - up) * -14 + down * -8).toFixed(2)}%,0) scale(${(1.12 - 0.1 * seg(p, c.in0, c.out1)).toFixed(4)})`;
    });
    // chapter
    let k = 0; for (let j = 0; j < n; j++) if (p >= at[j] - 0.004) k = j;
    showCard(k);
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
  };
  fill(0); shownK = 0; paint(0);

  gsap.ticker.add((t, dtMs) => { if (started) film.tick(Math.min(0.1, dtMs / 1000)); });
  const st = ScrollTrigger.create({
    trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * (matchMedia('(max-width: 768px)').matches ? 7 : (W.screens || 9))),
    pin: '#tPin', scrub: reduced ? true : 0.6, invalidateOnRefresh: true, anticipatePin: 1,
    onEnter: start, onUpdate: (self) => paint(self.progress),
  });
  addEventListener('resize', () => { film.resize(); film.draw(true); });

  // chapter buttons jump along the walk
  rail.addEventListener('click', (e) => {
    const b = e.target.closest('.tStop'); if (!b) return;
    const k = +b.dataset.k, y = st.start + (st.end - st.start) * Math.min(0.999, at[k] + 0.012);
    start(); api.track?.('tour_chapter', { k });
    if (api?.scrollTo) api.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: 'smooth' });
  });
  return { st, film };
}
