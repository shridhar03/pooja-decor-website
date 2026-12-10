// Pooja Decor — page choreography: preloader, smooth scroll, the stage, rails, sections, enquiry.
import { louver, coverRect } from './film.js';
import { initBuild } from './build.js';
import { initRich } from './rich.js';
import { initTour } from './tour.js';
import { initWalk } from './walk.js';
import { initExtras, track as trackEvent } from './extras.js';
import { lazyImgs } from './lazy.js';
import { initMotion } from './motion.js';

{
const C = window.POOJA_CONTENT;
const S = C.styles;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 768px)').matches || matchMedia('(pointer: coarse)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const B = C.business;
const H = C.hero || {};
let filmMode = true; // photoreal: the style studio shows real photographs; the 3D room loads only on request
const still = (s) => (mobile && s.media?.stillMobile) || s.media?.still || '';
const price = (s) => (s.priceFrom ? `From ₹ ${esc(s.priceFrom)} / sq ft` : 'Rate shared after a free site visit');

gsap.registerPlugin(ScrollTrigger);
gsap.defaults({ ease: 'expo.out', duration: 1.2 });

/* ---------------- the 3D engine loads only when needed (it is the heaviest file) ---------------- */
let stagePromise = null;
const loadStage = () => stagePromise || (stagePromise = new Promise((res, rej) => {
  if (window.PDStage) { res(window.PDStage); return; }
  const sc = document.createElement('script'); sc.src = 'app-3d.js'; sc.async = true;
  sc.onload = () => (window.PDStage ? res(window.PDStage) : rej(new Error('3D engine missing')));
  sc.onerror = () => { stagePromise = null; rej(new Error('3D engine failed to load')); };
  document.head.appendChild(sc);
}));

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const scrollTo = (target, opts = {}) => {
  if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4), ...opts });
  else { const y = typeof target === 'number' ? target : $(target).getBoundingClientRect().top + scrollY; scrollTo_(y); }
};
const scrollTo_ = (y) => window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); if (id.length < 2) { e.preventDefault(); return; }
  const el = $(id); if (!el) return; e.preventDefault();
  scrollTo(id === '#top' ? 0 : el, { offset: id === '#enquire' || id === '#materials' ? -40 : 0 });
});

/* ---------------- static content ---------------- */
$('#yr').textContent = new Date().getFullYear();
const ig = `https://www.instagram.com/${B.instagram}/`;
$('#igBtn').href = ig; $('#fIg').href = ig;
$('#mapBtn').href = B.mapsUrl;
$('#addr').textContent = B.address; $('#hours').textContent = B.hours;
$('#fAd').textContent = B.address; $('#fHours').textContent = B.hours;
$('#fMap').href = B.mapsUrl; $('#fMapIc').href = B.mapsUrl; $('#fIgTxt').href = ig;
$('#fBox').addEventListener('click', () => $('#boxBtn').click());
if (B.phone) $('#fPh').innerHTML = `<a href="tel:+91${esc(B.phone)}">Phone +91 ${esc(B.phone)}</a>`;
if (B.whatsapp) $('#fWa').innerHTML = `<a href="https://wa.me/91${esc(B.whatsapp)}" target="_blank" rel="noopener">WhatsApp +91 ${esc(B.whatsapp)}</a>`;
const waLink = (text) => `https://wa.me/${B.whatsapp ? '91' + B.whatsapp : ''}?text=${encodeURIComponent(text)}`;
{ const w = waLink("Hello Pooja Decor, I'd like to know more about your wall panels."); $('#fWaBtn').href = w; $('#fWaIc').href = w; }
if (!B.phone && !B.whatsapp) $('#fWa').innerHTML = `<a href="#enquire">Send us an enquiry</a>`;

/* ---------------- state ---------------- */
let cur = 0;
const rooms = new Set(['Living']);
let snaps = S.map((s) => s.swatch);
let stage = null, film = null, free3d = false;
const styleFns = [], stageFns = [];
let extras = null;

/* ---------------- hanging-panel pendulums (physical, lightly damped) ---------------- */
class Pendulums {
  constructor(els, { length = 1.2, wind = 1 } = {}) {
    this.items = els.map((el, i) => ({ el, th: (i % 2 ? 1 : -1) * 0.02, om: 0, lift: 0, liftV: 0, hover: false, phase: i * 1.7, lastX: null }));
    this.w0 = Math.sqrt((3 * 9.81) / (2 * length)); // physical pendulum, pivot at the top edge
    this.wind = wind; this.rodA = 0; this.t = 0; this.off = false;
    els.forEach((el, i) => {
      const it = this.items[i];
      el.addEventListener('pointerenter', () => { it.hover = true; });
      el.addEventListener('pointerleave', () => { it.hover = false; it.lastX = null; });
      el.addEventListener('pointermove', (e) => { // brushing past a panel nudges it
        if (it.lastX != null && !it.hover) it.om += (e.clientX - it.lastX) * 0.004;
        it.lastX = e.clientX;
      });
    });
  }
  push(i, v) { this.items[i].om += v; }
  step(dt) {
    if (reduced || this.off) return;
    this.t += dt;
    for (const it of this.items) {
      const damping = it.hover ? 5.5 : 0.55;
      const gust = this.wind * (Math.sin(this.t * 0.7 + it.phase) * 0.5 + Math.sin(this.t * 1.31 + it.phase * 2.3) * 0.3) * 0.045;
      const acc = -this.w0 * this.w0 * Math.sin(it.th) - damping * it.om + gust - this.rodA * Math.cos(it.th) / 1.2;
      it.om += acc * dt; it.th += it.om * dt;
      const goal = it.hover ? -12 : 0, k = 90, c = 19; // critically damped lift
      it.liftV += (k * (goal - it.lift) - c * it.liftV) * dt; it.lift += it.liftV * dt;
      it.el.style.transform = `translate3d(0,${it.lift.toFixed(2)}px,0) rotate(${it.th.toFixed(4)}rad)`;
    }
    this.rodA *= Math.exp(-dt * 10);
  }
}
const pendulums = [];
gsap.ticker.add((t, dtMs) => { const dt = Math.min(0.05, dtMs / 1000); pendulums.forEach((p) => p.step(dt)); });

/* ---------------- hero rail (the chooser inside the hero) ---------------- */
const heroRail = $('#heroRail');
heroRail.insertAdjacentHTML('beforeend', S.map((s, i) => `
  <button class="hang" role="tab" aria-selected="${i === 0}" data-i="${i}" data-cursor="Choose">
    <span class="hook"></span><span class="plate" style="background-image:url('${esc(s.panel)}')"></span>
    <span class="name">${esc(s.id[0].toUpperCase() + s.id.slice(1))}</span>
  </button>`).join(''));
const heroP = new Pendulums($$('.hang', heroRail), { length: 0.6, wind: 0.7 });
pendulums.push(heroP);
$$('.hang', heroRail).forEach((b) => b.addEventListener('click', () => {
  const i = +b.dataset.i; heroP.push(i, 1.4 * (i >= cur ? 1 : -1)); setStyle(i);
}));

/* ---------------- section rail ---------------- */
const track = $('#railTrack');
track.innerHTML = S.map((s, i) => `
  <button class="hang" data-i="${i}" data-cursor="Open" aria-label="Open ${esc(s.name)}">
    <span class="spot"></span><span class="hook"></span>
    <span class="plate"><span class="no">Style ${pad(i + 1)}</span><span class="name">${esc(s.name)}</span></span>
  </button>`).join('');
const railP = new Pendulums($$('.hang', track), { length: 1.6, wind: 1 });
pendulums.push(railP);
$$('.hang', track).forEach((h) => {
  h.addEventListener('pointerenter', () => { track.classList.add('hovering'); h.classList.add('lift'); });
  h.addEventListener('pointerleave', () => { track.classList.remove('hovering'); h.classList.remove('lift'); });
});
// drag to scroll; the rod's acceleration swings the panels (inertia)
{
  let down = false, sx = 0, sl = 0, moved = 0, lastV = 0, lastX = 0, lastT = 0, prevL = track.scrollLeft, prevV = 0;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = track.scrollLeft; lastX = e.clientX; lastT = performance.now(); track.classList.add('drag'); });
  addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); track.scrollLeft = sl - dx; const now = performance.now(); lastV = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now; });
  addEventListener('pointerup', () => { if (!down) return; down = false; track.classList.remove('drag'); const v = -lastV * 16; gsap.to(track, { scrollLeft: track.scrollLeft + v * 18, duration: 1.1, ease: 'power3.out' }); });
  track.addEventListener('click', (e) => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  gsap.ticker.add((t, dtMs) => { const dt = Math.max(0.008, dtMs / 1000); const v = (track.scrollLeft - prevL) / dt; railP.rodA = THREE_clamp((v - prevV) / dt / 2500, -6, 6) * 0.5 + railP.rodA * 0.5; prevV = v; prevL = track.scrollLeft; });
  $('#rPrev').addEventListener('click', () => track.scrollBy({ left: -260, behavior: 'smooth' }));
  $('#rNext').addEventListener('click', () => track.scrollBy({ left: 260, behavior: 'smooth' }));
}
function THREE_clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }

// "pull it off the rail": the panel unhooks, lifts, and opens out into the room (FLIP)
let flipping = false;
$$('.hang', track).forEach((h) => h.addEventListener('click', () => pullOff(h, +h.dataset.i)));
function pullOff(h, i) {
  if (flipping) return; flipping = true;
  const plate = $('.plate', h), r = plate.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'flip';
  f.style.backgroundImage = plate.style.backgroundImage;
  Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '4px', transformOrigin: '50% 0' });
  f.style.transform = getComputedStyle(h).transform === 'none' ? '' : getComputedStyle(h).transform;
  document.body.appendChild(f); plate.style.visibility = 'hidden';
  const tl = gsap.timeline({ defaults: { ease: 'power3.inOut' } });
  if (reduced) {
    gsap.set(f, { left: 0, top: 0, width: innerWidth, height: innerHeight, borderRadius: 0, opacity: 0 });
    tl.to(f, { opacity: 1, duration: 0.4 });
  } else {
    tl.to(f, { y: -46, rotate: 0, duration: 0.55, ease: 'power2.out' })
      .to(f, { left: 0, top: 0, width: innerWidth, height: innerHeight, y: 0, borderRadius: 0, duration: 1.05, ease: 'expo.inOut' });
  }
  tl.add(() => {
    setStyle(i, { instant: true });
    jumpInside();
    plate.style.visibility = '';
  }).to(f, { opacity: 0, duration: 0.9, ease: 'power2.out', delay: 0.15, onComplete: () => { f.remove(); flipping = false; $('#backRail').classList.add('on'); } });
}
function jumpInside() {
  const st = $('#stage'); const y = st.offsetTop;
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
  if (stage && free3d) stage.jumpTo(1);
  ScrollTrigger.update();
}
$('#backRail').addEventListener('click', () => { $('#backRail').classList.remove('on'); scrollTo('#rail'); });

/* ---------------- interior UI ---------------- */
const inUI = $('#inUI');
$('#roomChips').innerHTML = C.rooms.map((r) => `<button class="chip" type="button" aria-pressed="${rooms.has(r)}" data-room="${esc(r)}">${esc(r)}</button>`).join('');
$('#fRooms').innerHTML = C.rooms.map((r) => `<button class="chip" type="button" aria-pressed="${rooms.has(r)}" data-room="${esc(r)}">${esc(r)}</button>`).join('');
document.addEventListener('click', (e) => {
  const c = e.target.closest('.chip[data-room]'); if (!c) return;
  const r = c.dataset.room; rooms.has(r) ? rooms.delete(r) : rooms.add(r);
  $$(`.chip[data-room="${CSS.escape(r)}"]`).forEach((x) => x.setAttribute('aria-pressed', rooms.has(r)));
  const hots = $$('.hot'); const k = { Living: 0, Bedroom: 0, Dining: 1, 'Pooja room': 3 }[r] ?? 0;
  if (hots[k]) { hots[k].classList.add('hl', 'on'); setTimeout(() => hots[k].classList.remove('hl', 'on'), 1800); }
  syncSummary();
});
$('#sheetHandle').addEventListener('click', () => { const d = $('#details'); const o = d.classList.toggle('open'); $('#sheetHandle').setAttribute('aria-expanded', o); });
{ // swipe the sheet
  let y0 = null; const d = $('#details');
  d.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  d.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; if (dy < -40) d.classList.add('open'); if (dy > 60 && d.scrollTop <= 0) d.classList.remove('open'); $('#sheetHandle').setAttribute('aria-expanded', d.classList.contains('open')); y0 = null; }, { passive: true });
}

const hotsEl = $('#hots');
hotsEl.innerHTML = S[0].hotspots.map((h, k) => `<button class="hot" type="button" data-k="${k}" aria-label="${esc(h.label)}"><span class="tip"><i></i><span><small></small><b></b><br><u>View in Materials</u></span></span></button>`).join('');
$$('.hot').forEach((h) => h.addEventListener('click', () => {
  if (!fine && !h.classList.contains('on')) { $$('.hot').forEach((x) => x.classList.remove('on')); h.classList.add('on'); return; }
  scrollTo('#materials', { offset: -40 });
}));

function fillStyle(i) {
  const s = S[i];
  $('#sEyebrow').textContent = `Style ${pad(i + 1)} — ${s.name}`;
  $('#sHead').innerHTML = `<span class="ln"><span>${esc(s.headline)}</span></span> <span class="ln"><span><em>${esc(s.accentWord)}</em></span></span>`;
  $('#sDesc').textContent = s.description;
  $('#sCount').textContent = `${pad(i + 1)} / ${pad(S.length)}`;
  $('#dName').textContent = s.name;
  $('#dMats').innerHTML = s.materials.map((m) => `<li><i style="background-image:url('${esc(m.img)}')"></i>${esc(m.name)}</li>`).join('');
  $('#dFinish').textContent = s.finish;
  $('#dBest').textContent = s.bestFor.join(' · ');
  $('#dProps').textContent = C.properties.join(' · ');
  $('#dPrice').textContent = price(s);
  $('#waLook').href = waLink(`Hello Pooja Decor, I'd love the ${s.name} look for my home. Can we book a free site visit?`);
  $$('.hot').forEach((h, k) => { const d = s.hotspots[k]; if (!d) return; $('i', h).style.backgroundImage = `url('${d.img}')`; $('small', h).textContent = d.label; $('b', h).textContent = d.material; h.setAttribute('aria-label', `${d.label}: ${d.material}`); });
  $$('.hang', heroRail).forEach((b, k) => b.setAttribute('aria-selected', k === i));
}

function setStyle(i, { instant = false } = {}) {
  i = (i + S.length) % S.length;
  const same = i === cur; cur = i;
  const s = S[i], root = document.documentElement;
  const pal = { '--bg': s.palette.bg, '--ink': s.palette.ink, '--acc': s.palette.accent, '--soft': s.palette.soft };
  if (instant || reduced) gsap.set(root, pal); else gsap.to(root, { ...pal, duration: 0.9, ease: 'power2.inOut' });
  $('meta[name=theme-color]').setAttribute('content', s.palette.bg);
  root.style.colorScheme = isLight(s.palette.bg) ? 'light' : 'dark';
  if (stage) stage.setStyle(i, { instant });
  if (filmMode && !same) swapPhoto(i, instant);
  styleFns.forEach((fn) => fn(i));
  if (!same || instant) {
    const lines = $$('#sHead .ln>span, #sEyebrow, #sDesc, #details .dIn');
    if (instant || reduced) fillStyle(i);
    else gsap.timeline()
      .to(lines, { yPercent: 0, y: -18, opacity: 0, duration: 0.45, ease: 'power2.in', stagger: 0.03 })
      .add(() => fillStyle(i))
      .fromTo(() => $$('#sHead .ln>span'), { yPercent: 110, y: 0, opacity: 1 }, { yPercent: 0, duration: 1.2, stagger: 0.09 })
      .fromTo(['#sEyebrow', '#sDesc', '#details .dIn'], { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.1 }, '<0.1');
  }
  $('#fStyle').value = s.id; syncSummary();
}
const photo = $('#photo'), pImg = $('#pImg');
let photoSrc = '';
function swapPhoto(i, instant) {
  const to = still(S[i]); if (!to || to === photoSrc) return;
  const from = photoSrc; photoSrc = to;
  if (instant || reduced || !photo.classList.contains('on')) { pImg.src = to; return; }
  louver(photo, from, to, { reduced, duration: 1.05, swap: () => { pImg.src = to; } });
}
function isLight(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 150; }
$('#prev').addEventListener('click', () => setStyle(cur - 1));
$('#next').addEventListener('click', () => setStyle(cur + 1));
addEventListener('keydown', (e) => {
  if (!inUI.classList.contains('on') || /input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
  if (e.key === 'ArrowRight') setStyle(cur + 1); if (e.key === 'ArrowLeft') setStyle(cur - 1);
});

/* ---------------- materials ---------------- */
const cats = ['All', ...new Set(C.materials.map((m) => m.cat))];
$('#filters').innerHTML = cats.map((c, k) => `<button class="chip" type="button" aria-pressed="${k === 0}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
$('#matGrid').innerHTML = C.materials.map((m) => `
  <figure class="tile${m.tall ? ' tall' : ''}" data-cat="${esc(m.cat)}">
    <div class="ph"><img decoding="async" data-src="${esc(m.img)}" alt="${esc(m.name)} sample at the Pooja Decor showroom"></div>
    <figcaption class="cap"><h3>${esc(m.name)}</h3><p>${esc(m.finish)} · ${esc(m.use)}</p><a href="${esc(waLink(`Hello Pooja Decor, can I get a sample of ${m.name}?`))}" target="_blank" rel="noopener">Ask for a sample</a></figcaption>
  </figure>`).join('');
lazyImgs($('#matGrid'));
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  $$('#filters .chip').forEach((x) => x.setAttribute('aria-pressed', x === b));
  const c = b.dataset.cat, tiles = $$('.tile');
  gsap.to(tiles, { opacity: 0, y: 14, duration: 0.35, ease: 'power2.in', onComplete: () => {
    tiles.forEach((t) => { t.style.display = c === 'All' || t.dataset.cat === c ? '' : 'none'; });
    gsap.fromTo(tiles.filter((t) => t.style.display !== 'none'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, stagger: 0.06 });
    ScrollTrigger.refresh();
  } });
});
const icons = {
  'Moisture-resistant': '<path d="M17 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z"/><path d="M13 20a4 4 0 0 0 4 4"/>',
  'Termite-proof': '<path d="M17 3l11 4v8c0 7-5 12-11 14C11 27 6 22 6 15V7z"/><path d="M12 16l4 4 7-8"/>',
  'Easy to maintain': '<path d="M6 26l12-12"/><path d="M18 14l6-6 3 3-6 6z"/><path d="M8 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  'Quick install, no wet work': '<circle cx="17" cy="17" r="12"/><path d="M17 10v8l5 3"/>',
};
$('#usp').innerHTML = C.properties.map((p) => `<li><svg viewBox="0 0 34 34" aria-hidden="true">${icons[p] || icons['Quick install, no wet work']}</svg>${esc(p === 'Quick install, no wet work' ? 'Installed in days, not weeks' : p)}</li>`).join('');

/* ---------------- enquiry ---------------- */
$('#fStyle').innerHTML = S.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
$('#fStyle').addEventListener('change', (e) => setStyle(S.findIndex((s) => s.id === e.target.value)));
const form = $('#form');
function selectionText() {
  const d = new FormData(form), s = S[cur];
  return [`Hello Pooja Decor, I'd like a free site visit.`, `Style: ${s.name}`, `Rooms: ${[...rooms].join(', ') || 'Not sure yet'}`,
    d.get('name') && `Name: ${d.get('name')}`, d.get('phone') && `Phone: +91 ${d.get('phone')}`, d.get('area') && `Area: ${d.get('area')}`,
    `Property: ${d.get('ptype')}`, d.get('sqft') && `Wall area: ${d.get('sqft')} sq ft`, d.get('msg') && `Note: ${d.get('msg')}`, ...(extras ? extras.extraLines() : [])].filter(Boolean).join('\n');
}
function syncSummary() {
  const s = S[cur];
  $('#sumImg').src = snaps[cur]; $('#sumImg').alt = `${s.name} interior`;
  $('#sumName').textContent = s.name;
  $('#sumMats').innerHTML = s.materials.map((m) => `<li>${esc(m.name)}</li>`).join('');
  $('#sumRooms').innerHTML = [...rooms].map((r) => `<span>${esc(r)}</span>`).join('');
  $('#sumEst').textContent = s.priceFrom ? `Estimated from ₹ ${s.priceFrom} / sq ft` : 'Your estimate is shared after the free site visit.';
  $('#waSend').href = waLink(selectionText());
}
form.addEventListener('input', syncSummary);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form), phone = String(d.get('phone') || '').replace(/\D/g, '');
  if (!String(d.get('name') || '').trim()) { $('#err').textContent = 'Please add your name.'; form.name.focus(); return; }
  if (phone.length !== 10) { $('#err').textContent = 'Please enter a 10-digit mobile number.'; form.phone.focus(); return; }
  $('#err').textContent = '';
  try { localStorage.setItem('pd-enquiry', JSON.stringify({ ...Object.fromEntries(d), rooms: [...rooms], style: S[cur].id, savedAt: new Date().toString() })); } catch (_) {}
  const th = $('#thanks'), door = $('.miniDoor', th);
  gsap.to([form, '.summary'], { opacity: 0, y: -20, duration: 0.5, ease: 'power2.in', onComplete: () => {
    form.hidden = true; $('.summary').hidden = true; th.hidden = false; door.classList.remove('shut');
    gsap.fromTo(th, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1 });
    requestAnimationFrame(() => requestAnimationFrame(() => door.classList.add('shut')));
  } });
});
$('#again').addEventListener('click', () => { $('#thanks').hidden = true; form.hidden = false; $('.summary').hidden = false; form.reset(); gsap.to([form, '.summary'], { opacity: 1, y: 0, duration: 0.8 }); syncSummary(); });

/* ---------------- cursor + magnetic buttons ---------------- */
if (fine && !reduced) {
  const cur$ = $('#cursor'), lab = $('span', cur$);
  const qx = gsap.quickTo(cur$, 'x', { duration: 0.45, ease: 'power3' }), qy = gsap.quickTo(cur$, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => { qx(e.clientX); qy(e.clientY); const t = e.target.closest?.('[data-cursor]') || (e.target.closest?.('#railTrack') ? { dataset: { cursor: 'Drag' } } : null); cur$.classList.toggle('big', !!t); if (t) lab.textContent = t.dataset.cursor; }, { passive: true });
  $$('.mag').forEach((b) => {
    const mx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3' }), my = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); mx(((e.clientX - r.left) / r.width - 0.5) * 12); my(((e.clientY - r.top) / r.height - 0.5) * 12); });
    b.addEventListener('pointerleave', () => { mx(0); my(0); });
  });
} else $('#cursor').remove();

/* ---------------- section reveals + process pin ---------------- */
function reveals() {
  if (reduced) return;
  $$('main section:not(#stage):not(#build):not(#marble) h2').forEach((h) => gsap.from(h, { y: 60, opacity: 0, duration: 1.4, scrollTrigger: { trigger: h, start: 'top 88%' } }));
  $$('main section:not(#stage):not(#build):not(#tour):not(#marble) .eyebrow').forEach((h) => gsap.from(h, { y: 16, opacity: 0, duration: 1, scrollTrigger: { trigger: h, start: 'top 90%' } }));
  gsap.from('#railTrack .hang', { y: -80, opacity: 0, duration: 1.6, stagger: 0.12, scrollTrigger: { trigger: '#railWrap', start: 'top 80%' },
    onComplete: () => $$('#railTrack .hang').forEach((h, k) => railP.push(k, (k % 2 ? 1 : -1) * 0.15)) });
  gsap.fromTo('.vid video', { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#showroom', start: 'top bottom', end: 'bottom top', scrub: true } });
  // every content section slides its cards in sideways with the scroll, like How it works
  [['.usp li', '#usp'], ['#estimate .estIn > *', '#estimate'], ['#estimate .estOut', '#estimate'],
   ['#visualise .vis > *', '#visualise'], ['#showroom .split > *', '#showroom'], ['#faqs > *', '#faq'], ['#enquire form > *', '#enquire']].forEach(([sel, trig], n) => {
    const els = $$(sel); if (!els.length || !$(trig)) return;
    gsap.fromTo(els, { x: n % 2 ? -90 : 90, opacity: 0 }, { x: 0, opacity: 1, ease: 'none', stagger: 0.08,
      scrollTrigger: { trigger: trig, start: 'top bottom', end: 'top 50%', scrub: 0.6 } });
  });
  const mm = gsap.matchMedia();
  mm.add('(min-width: 769px) and (min-aspect-ratio: 1/1)', () => {
    const steps = $('#steps');
    gsap.to(steps, { x: () => -(steps.scrollWidth - innerWidth), ease: 'none',
      scrollTrigger: { trigger: '#process', start: 'top top', end: () => '+=' + (steps.scrollWidth - innerWidth + innerHeight * 0.3), pin: '.pin', scrub: 1, invalidateOnRefresh: true } });
  });
}

/* ---------------- the stage ---------------- */
const nav = $('#nav'), sticky = $('#stage .sticky');
function stageUI(p) {
  sticky.style.setProperty('--vig', (1 - smooth(0.55, 0.85, p)).toFixed(3));
  const inside = p > 0.84;
  if (inside !== inUI.classList.contains('on')) inUI.classList.toggle('on', inside);
  if (filmMode) photo.classList.toggle('on', p > 0.8 || free3d);
  stageFns.forEach((fn) => fn(p));
  if (inside && (filmMode && !free3d)) placePhotoHots();
  else if (inside && stage) {
    const pts = stage.project();
    $$('.hot').forEach((h, k) => { const q = pts[k]; if (!q) { h.style.opacity = 0; return; } h.style.opacity = 1; h.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; });
  }
}
function placePhotoHots() {
  const pos = S[cur].hotspotPos || [], box = photo.getBoundingClientRect();
  const im = pImg.naturalWidth ? pImg : { naturalWidth: 16, naturalHeight: 9 };
  const r = coverRect(im.naturalWidth, im.naturalHeight, box.width, box.height);
  const W = box.width, H = box.height;
  $$('.hot').forEach((h, k) => { const q = pos[k]; if (!q) { h.style.opacity = 0; return; }
    const x = Math.min(W - 28, Math.max(28, r.x + q[0] * r.w)), y = Math.min(H - 28, Math.max(28, r.y + q[1] * r.h));
    h.classList.toggle('edgeR', x > W - 130); h.classList.toggle('edgeL', x < 130);
    h.style.opacity = 1; h.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; });
}
if (filmMode) { pImg.addEventListener('load', () => placePhotoHots()); addEventListener('resize', () => placePhotoHots()); }
let stageP = 0;
stageP = 1;
ScrollTrigger.create({ trigger: '#stage', start: 'top bottom', end: 'bottom top',
  onToggle: (s) => { if (stage) stage.visible = s.isActive && free3d; } });
ScrollTrigger.create({ trigger: '#rail', start: 'top center', onEnter: () => $('#backRail').classList.remove('on') });
const vid = $('.vid video'); if (reduced) { vid.removeAttribute('autoplay'); vid.pause(); }

/* ---------------- free look in 3D (photo mode): the real-time room, on request ---------------- */
const freeBtn = $('#freeBtn');
if (filmMode) {
  freeBtn.hidden = false;
  freeBtn.addEventListener('click', async () => {
    if (!free3d) {
      if (!stage) {
        freeBtn.textContent = 'Loading the 3D room…';
        await new Promise((r) => requestAnimationFrame(r));
        try { const Stage = await loadStage(); stage = new Stage($('#gl'), C, { mobile, reduced }); stage.listeners.push((p) => { if (free3d) stageUI(p); }); }
        catch (err) { console.warn('WebGL unavailable', err); freeBtn.textContent = '3D is not available on this device'; freeBtn.disabled = true; return; }
      }
      free3d = true; stage.setStyle(cur, { instant: true }); stage.jumpTo(1); stage.visible = true; stage.start();
      sticky.classList.add('free'); freeBtn.textContent = 'Back to the photo'; freeBtn.setAttribute('aria-pressed', 'true'); trackEvent('free_look_3d');
    } else {
      free3d = false; stage.visible = false; sticky.classList.remove('free');
      freeBtn.textContent = 'Free look in 3D'; freeBtn.setAttribute('aria-pressed', 'false'); stageUI(stageP);
    }
  });
}


/* ---------------- section textures load only when near the screen ---------------- */
(() => {
  const secs = document.querySelectorAll('main > section, #process, footer');
  if (!('IntersectionObserver' in window)) { secs.forEach((s) => s.classList.add('near')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('near'); io.unobserve(e.target); } }), { rootMargin: '900px 0px' });
  secs.forEach((s) => io.observe(s));
})();
/* ---------------- offline cache: repeat visits open instantly and always get the newest version ---------------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 1500);

/* ---------------- boot: preloader ---------------- */
const preN = $('#preN'), ring = $('#pre circle');
let shown = 0, goal = 0;
const counter = gsap.ticker.add(() => { shown += (goal - shown) * 0.08; preN.textContent = String(Math.round(shown)).padStart(3, '0'); ring.style.strokeDashoffset = 352 * (1 - shown / 100); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const imgs = [...new Set([...S.map((s) => s.swatch), ...S.map((s) => s.panel)])];
(async function boot() {
  const firstVisit = !document.documentElement.classList.contains('seen');
  try { localStorage.setItem('pd-seen', '1'); } catch (_) {}
  if (!firstVisit) document.documentElement.classList.add('quickIntro');
  goal = 12;
  await Promise.race([document.fonts?.ready, wait(firstVisit ? 200 : 0)]);
  document.documentElement.classList.add('filmMode');
  photoSrc = still(S[0]); pImg.loading = 'lazy'; pImg.src = photoSrc; photo.classList.add('on');
  const api = {
    C, S, mobile, reduced, waLink, scrollTo, jumpInside, setStyle, getCur: () => cur, track: trackEvent,
    onStyle: (fn) => styleFns.push(fn), onStage: (fn) => stageFns.push(fn),
    refresh: () => syncSummary(), setLighting: () => {},
  };
  let build = null;
  try { build = initBuild(api); } catch (err) { console.warn('build', err); }
  if (build) await Promise.race([build.ready((x) => { goal = 30 + x * 60; }), wait(firstVisit ? 250 : 0)]);
  goal = 90;
  snaps = S.map((s) => (s.media?.stillMobile || s.media?.still || s.swatch));
  $('#miniStyles').innerHTML = snaps.map((u, i) => `<img loading="lazy" src="${u}" alt="${esc(S[i].name)}">`).join('');
  fillStyle(0); setStyle(0, { instant: true }); syncSummary();
  stageUI(1);
  try { extras = initExtras(api); } catch (err) { console.warn('extras', err); }
  try { if (!(C.tour?.walk && initWalk(api))) initTour(api); } catch (err) { console.warn('tour', err); }
  try { initRich(api); } catch (err) { console.warn('rich', err); }
  try { initMotion(); } catch (err) { console.warn('motion', err); }
  syncSummary();
  reveals();
  goal = 100; if (firstVisit) await wait(reduced ? 40 : 80);
  gsap.ticker.remove(counter);
  if (lenis) lenis.start();
  if (firstVisit) await logoMorph(true); else { $('#pre').style.display = 'none'; document.documentElement.classList.add('ready'); }
  build?.intro();
  if (!reduced) gsap.from('#nav .links, #nav .tools', { opacity: 0, y: -16, duration: 1.2, delay: 0.1, stagger: 0.08 });
  ScrollTrigger.refresh();
})();

/* ---------------- the logo loads, scales and morphs into the page ---------------- */
function logoMorph(first) {
  const pre = $('#pre'), mk = $('.mk', pre), badge = $('#nav .badge');
  const finish = () => { pre.style.display = 'none'; document.documentElement.classList.add('ready'); };
  if (reduced || !badge) { pre.classList.add('out'); return wait(500).then(finish); }
  const a = mk.getBoundingClientRect(), b = badge.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), sc = b.width / a.width;
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  badge.style.opacity = 0;
  return new Promise((res) => {
    gsap.timeline({ onComplete: () => { badge.style.opacity = ''; finish(); res(); } })
      .to('#pre .word span', { yPercent: -110, opacity: 0, duration: first ? 0.35 : 0.25, stagger: 0.015, ease: 'power3.in' }, 0)
      .to('#pre .n, #pre svg', { opacity: 0, duration: 0.4 }, 0)
      .to(mk, { scale: 1.12, duration: first ? 0.3 : 0.2, ease: 'power2.out' }, 0)
      .to(mk, { x: dx, y: dy, scale: sc, duration: first ? 0.75 : 0.55, ease: 'expo.inOut' }, first ? 0.25 : 0.15)
      .fromTo(pre, { '--r': '150%', '--cx': '50%', '--cy': '50%' }, { '--r': '0%', '--cx': cx + 'px', '--cy': cy + 'px', duration: first ? 0.85 : 0.6, ease: 'expo.inOut' }, first ? 0.3 : 0.18)
      .add(() => gsap.fromTo('#build .bLayers', { scale: 1.12, filter: 'brightness(.7)' }, { scale: 1, filter: 'brightness(1)', duration: 1.6, ease: 'expo.out', clearProps: 'filter' }), first ? 0.3 : 0.18);
  });
}

}

/* ---------- phone/tablet menu ---------- */
{
  const btn = document.getElementById('menuBtn'), m = document.getElementById('mnav');
  if (btn && m) {
    const set = (open) => {
      btn.setAttribute('aria-expanded', open); btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('menuOpen', open);
      if (open) { m.hidden = false; requestAnimationFrame(() => m.classList.add('on')); if (typeof lenis?.stop === 'function') lenis.stop(); m.querySelector('a')?.focus(); }
      else { m.classList.remove('on'); if (typeof lenis?.start === 'function') lenis.start(); setTimeout(() => { if (!m.classList.contains('on')) m.hidden = true; }, 350); }
    };
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    m.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); } });
  }
}
