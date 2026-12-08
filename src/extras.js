// Pooja Decor — upgrade features: estimator, sample box, real homes, reviews, FAQ, language, sound,
// floating WhatsApp, visualiser hand-off, before/after slider, day/evening switch, analytics events.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };
const inr = (n) => '₹ ' + Math.round(n).toLocaleString('en-IN');

export function track(name, detail = {}) { document.dispatchEvent(new CustomEvent('pd:analytics', { detail: { name, ...detail } })); }

let toastT = 0;
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3800); }

export function initExtras(api) {
  const { C, S } = api;
  const state = { estimate: null, samples: store.get('pd-samples', []).filter((n) => C.materials.some((m) => m.name === n)) };

  /* ---------- analytics: any WhatsApp click ---------- */
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href*="wa.me"]'); if (a) track('whatsapp_click', { from: a.id || a.closest('section')?.id || 'page' }); });

  /* ---------- floating WhatsApp ---------- */
  const wf = $('#waFloat');
  wf.href = api.waLink("Hello Pooja Decor, I'd like to know more about your wall panels.");
  ScrollTrigger.create({ trigger: '#stage', start: 'bottom 60%', onEnter: () => wf.classList.add('on'), onLeaveBack: () => wf.classList.remove('on') });
  ScrollTrigger.create({ trigger: '#enquire', start: 'top 70%', end: 'bottom 30%', onToggle: (s) => wf.classList.toggle('on', !s.isActive && scrollY > $('#stage').offsetHeight * 0.8) });

  /* ---------- skip intro ---------- */
  $('#skipIntro').addEventListener('click', () => { api.jumpInside(); $('#next').focus({ preventScroll: true }); });

  /* ---------- language ---------- */
  const langSel = $('#lang');
  langSel.innerHTML = Object.entries(C.i18n).map(([k, v]) => `<option value="${esc(k)}">${esc(v.label)}</option>`).join('');
  const applyLang = (k) => {
    const dict = C.i18n[k] || {}, en = C.i18n.en || {};
    $$('[data-i18n]').forEach((el) => { const key = el.dataset.i18n; if (!el.dataset.en) el.dataset.en = el.textContent; el.textContent = dict[key] || en[key] || el.dataset.en; });
    const translated = Object.keys(dict).some((x) => !['label', 'pending'].includes(x));
    document.documentElement.lang = translated ? k : 'en';
    if (dict.pending) toast(dict.pending);
  };
  langSel.value = store.get('pd-lang', 'en'); if (!C.i18n[langSel.value]) langSel.value = 'en';
  if (langSel.value !== 'en') applyLang(langSel.value);
  langSel.addEventListener('change', () => { store.set('pd-lang', langSel.value); applyLang(langSel.value); });

  /* ---------- sound (off by default, synthesised, no files) ---------- */
  const snd = { on: store.get('pd-sound', false), ctx: null, tone: null };
  const sb = $('#soundBtn');
  const ensureCtx = () => { if (!snd.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; snd.ctx = new A(); } return snd.ctx; };
  const noiseBuf = (ctx, secs) => { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate); const d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } return b; };
  const roomTone = (on) => {
    const ctx = snd.ctx; if (!ctx) return;
    if (on && !snd.tone) { const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx, 4); src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = ctx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ctx.destination); src.start(); g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2); snd.tone = { src, g }; }
    if (!on && snd.tone) { const { src, g } = snd.tone; g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6); setTimeout(() => src.stop(), 700); snd.tone = null; }
  };
  const setSound = (on) => { snd.on = on; store.set('pd-sound', on); sb.setAttribute('aria-pressed', on); sb.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); if (on) { ensureCtx()?.resume(); roomTone(true); } else roomTone(false); };
  sb.setAttribute('aria-pressed', 'false'); // never autoplay: needs a press in this visit
  sb.addEventListener('click', () => setSound(!snd.on));
  const play = (kind) => {
    if (!snd.on || !snd.ctx) return; const ctx = snd.ctx, t = ctx.currentTime;
    if (kind === 'click') { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(600, t + 0.05); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.1); }
    if (kind === 'door') { // a soft wooden swing: filtered noise swell + low body
      const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx, 2.4); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(140, t + 2.2); f.Q.value = 2.5; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.5); g.gain.linearRampToValueAtTime(0, t + 2.3); src.connect(f).connect(g).connect(ctx.destination); src.start(t);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = 62; og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.08, t + 0.08); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(og).connect(ctx.destination); o.start(t); o.stop(t + 0.8);
    }
  };
  let doorPlayed = false;
  api.onStage((p) => { if (p > 0.3 && !doorPlayed) { doorPlayed = true; play('door'); } if (p < 0.12) doorPlayed = false; });
  document.addEventListener('click', (e) => { if (e.target.closest('.hang, .chip')) play('click'); });
  addEventListener('visibilitychange', () => { if (!snd.ctx) return; document.hidden ? snd.ctx.suspend() : snd.on && snd.ctx.resume(); });

  /* ---------- sample box ---------- */
  const max = C.samples.max || 4;
  const box = $('#box'), boxBtn = $('#boxBtn'), boxN = $('#boxN');
  const matOf = (n) => C.materials.find((m) => m.name === n);
  const renderBox = () => {
    boxN.textContent = state.samples.length; boxN.classList.toggle('on', state.samples.length > 0);
    boxBtn.setAttribute('aria-label', `Sample box, ${state.samples.length} sample${state.samples.length === 1 ? '' : 's'}`);
    $('#boxList').innerHTML = state.samples.length
      ? state.samples.map((n) => `<li><i style="background-image:url('${esc(matOf(n)?.img)}')"></i><span>${esc(n)}</span><button type="button" data-rm="${esc(n)}">Remove</button></li>`).join('')
      : '<li class="boxEmpty">No samples yet. Tap “Add to sample box” on any material.</li>';
    $('#boxNote').textContent = `${C.samples.note} Up to ${max} samples.`;
    const text = `Hello Pooja Decor, I'd like these free samples:\n${state.samples.map((n) => '• ' + n).join('\n')}`;
    $('#boxWa').href = api.waLink(text); $('#boxWa').toggleAttribute('hidden', !state.samples.length); $('#boxEnq').toggleAttribute('hidden', !state.samples.length);
    $('#boxLine').hidden = !state.samples.length; $('#boxLine').textContent = state.samples.length ? `Samples requested: ${state.samples.join(', ')}` : '';
    $$('.tile [data-sample]').forEach((b) => { const has = state.samples.includes(b.dataset.sample); b.textContent = has ? 'In your sample box ✓' : 'Add to sample box'; b.setAttribute('aria-pressed', has); });
    store.set('pd-samples', state.samples); api.refresh();
  };
  // turn every tile's "Ask for a sample" into a box button
  $$('.tile').forEach((t) => {
    const name = $('h3', t).textContent, a = $('.cap a', t);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sampleBtn'; b.dataset.sample = name; b.setAttribute('aria-pressed', 'false'); a.replaceWith(b);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sample]');
    if (b) {
      const n = b.dataset.sample, i = state.samples.indexOf(n);
      if (i >= 0) { state.samples.splice(i, 1); renderBox(); return; }
      if (state.samples.length >= max) { toast(`Your sample box holds ${max}. Remove one to add another.`); return; }
      state.samples.push(n); track('sample_added', { material: n });
      // fly a swatch to the box
      const from = b.getBoundingClientRect(), to = boxBtn.getBoundingClientRect();
      const f = document.createElement('div'); f.className = 'fly'; f.style.backgroundImage = `url('${matOf(n)?.img}')`; f.style.left = from.left + 'px'; f.style.top = from.top - 50 + 'px'; document.body.appendChild(f);
      gsap.to(f, { left: to.left, top: to.top, scale: 0.4, duration: 0.9, ease: 'power3.inOut', onComplete: () => { f.remove(); boxBtn.classList.remove('bump'); void boxBtn.offsetWidth; boxBtn.classList.add('bump'); renderBox(); } });
      return;
    }
    const rm = e.target.closest('[data-rm]'); if (rm) { state.samples = state.samples.filter((x) => x !== rm.dataset.rm); renderBox(); }
    if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
  });
  boxBtn.addEventListener('click', () => box.showModal());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  $('#boxEnq').addEventListener('click', () => { box.close(); api.scrollTo('#enquire', { offset: -40 }); });
  renderBox();

  /* ---------- wall cost estimator ---------- */
  const E = C.estimator, F = $('#estForm');
  let unit = 'ft';
  $('#eStyle').innerHTML = S.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('#eAdd').innerHTML = E.addOns.map((a) => `<button type="button" class="chip" aria-pressed="false" data-add="${esc(a.id)}">${esc(a.label)}</button>`).join('');
  const num = (el) => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : 0; };
  const panelW = E.panelWidthIn / 12; // ft
  let lastStrips = 0, used = false;
  const calc = () => {
    const k = unit === 'm' ? 3.28084 : 1;
    const w = num($('#eW')) * k, h = num($('#eH')) * k, n = Math.max(1, Math.min(20, Math.round(num($('#eN')) || 1)));
    const s = S.find((x) => x.id === $('#eStyle').value) || S[0];
    const area = w * h * n;
    const panelArea = panelW * E.panelHeightFt;
    const rows = Math.max(1, Math.ceil(h / E.panelHeightFt));
    const panels = area ? Math.ceil((Math.ceil(w / panelW) * rows * n) * (1 + E.wastagePct / 100)) : 0;
    const adds = $$('#eAdd [aria-pressed=true]').map((b) => E.addOns.find((a) => a.id === b.dataset.add));
    $('#eArea').textContent = area ? `${Math.round(area).toLocaleString('en-IN')} sq ft` : '—';
    $('#ePanels').textContent = panels ? `${panels.toLocaleString('en-IN')}` : '—';
    let priceTxt = 'Exact rate after the free site visit';
    if (area && s.priceFrom && Number(s.priceFrom)) {
      let lo = area * Number(s.priceFrom);
      for (const a of adds) { if (!a.price) continue; lo += Number(a.price) * (a.unit === 'sq ft' ? area : w * n); }
      priceTxt = `${inr(lo)} – ${inr(lo * (1 + (E.rangeSpreadPct || 25) / 100))}`;
    }
    $('#ePrice').textContent = area ? priceTxt : '—';
    $('#eFine').textContent = `Panels are ${E.panelWidthIn} in wide and ${E.panelHeightFt} ft tall, with ${E.wastagePct}% extra for cuts${area ? ` (about ${Math.round(panelArea * 10) / 10} sq ft each)` : ''}.${adds.length ? ' Add-ons: ' + adds.map((a) => a.label).join(', ') + '.' : ''}`;
    state.estimate = area ? { area: Math.round(area), panels, style: s.name, adds: adds.map((a) => a.label), price: priceTxt, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10, n } : null;
    drawWall(w, h, s, adds.some((a) => a.id === 'cove'), adds.some((a) => a.id === 'brass'));
    const text = state.estimate ? `Hello Pooja Decor, my wall estimate:\nStyle: ${s.name}\n${n} wall(s), ${state.estimate.w} × ${state.estimate.h} ft\nArea: ${state.estimate.area} sq ft, about ${panels} panels\n${adds.length ? 'Add-ons: ' + state.estimate.adds.join(', ') + '\n' : ''}Can we book a free site visit?` : '';
    $('#eWa').href = api.waLink(text);
    api.refresh();
  };
  const drawWall = (w, h, s, cove, brass) => {
    const svg = $('#eSvg'), VW = 400, VH = 260;
    if (!w || !h) { svg.innerHTML = ''; return; }
    const sc = Math.min((VW - 40) / w, (VH - 40) / h), ww = w * sc, hh = h * sc, x0 = (VW - ww) / 2, y0 = VH - 14 - hh;
    const strips = Math.min(80, Math.ceil(w / panelW)), sw = ww / strips;
    const col = s.palette.accent, base = s.palette.soft;
    let g = `<rect x="${x0}" y="${y0}" width="${ww}" height="${hh}" fill="${base}" stroke="currentColor" stroke-opacity=".25"/>`;
    for (let i = 0; i < strips; i++) g += `<rect class="st" x="${(x0 + i * sw + 0.4).toFixed(2)}" y="${y0}" width="${Math.max(0.6, sw - 0.8).toFixed(2)}" height="${hh}" fill="${col}" fill-opacity="${0.55 + 0.35 * ((i % 2) ? 1 : 0.6)}" style="transform-origin:${(x0 + i * sw).toFixed(1)}px ${y0 + hh}px"/>`;
    if (brass) for (let i = 1; i < 4; i++) g += `<rect x="${x0 + (ww * i) / 4 - 1}" y="${y0}" width="2" height="${hh}" fill="#C9A063"/>`;
    if (cove) g += `<rect x="${x0}" y="${y0 - 6}" width="${ww}" height="4" fill="#FFD08A"/><rect x="${x0}" y="${y0 - 2}" width="${ww}" height="${Math.min(40, hh / 2)}" fill="url(#cg)"/>`;
    g += `<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD08A" stop-opacity=".45"/><stop offset="1" stop-color="#FFD08A" stop-opacity="0"/></linearGradient></defs>`;
    g += `<line x1="${x0}" y1="${VH - 4}" x2="${x0 + ww}" y2="${VH - 4}" stroke="currentColor" stroke-opacity=".4"/><text x="${VW / 2}" y="${VH - 6}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7" dy="-4">${Math.round(w * 10) / 10} ft</text>`;
    svg.innerHTML = g;
    if (strips !== lastStrips && !matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.from($$('.st', svg), { scaleY: 0, duration: 0.9, ease: 'expo.out', stagger: { each: 0.012, from: 'start' } });
    lastStrips = strips;
  };
  F.addEventListener('input', () => { calc(); if (!used) { used = true; track('estimator_used'); } });
  F.addEventListener('submit', (e) => e.preventDefault());
  $('#eStyle').addEventListener('change', () => { const i = S.findIndex((s) => s.id === $('#eStyle').value); if (i >= 0) api.setStyle(i); });
  $('#eAdd').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); calc(); });
  $('.unit').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b || b.dataset.u === unit) return;
    const k = b.dataset.u === 'm' ? 1 / 3.28084 : 3.28084;
    for (const id of ['#eW', '#eH']) { const v = num($(id)); if (v) $(id).value = Math.round(v * k * 100) / 100; }
    unit = b.dataset.u; $$('.unit .chip').forEach((x) => x.setAttribute('aria-pressed', x === b)); $$('#estimate .u').forEach((u) => (u.textContent = unit)); calc();
  });
  $('#eMinus').addEventListener('click', () => { $('#eN').value = Math.max(1, (parseInt($('#eN').value, 10) || 1) - 1); calc(); });
  $('#ePlus').addEventListener('click', () => { $('#eN').value = Math.min(20, (parseInt($('#eN').value, 10) || 1) + 1); calc(); });
  $('#eBook').addEventListener('click', () => { if (state.estimate) { const f = $('#form'); f.sqft.value = state.estimate.area; } api.refresh(); api.scrollTo('#enquire', { offset: -40 }); });
  api.onStyle((i) => { $('#eStyle').value = S[i].id; calc(); });

  /* ---------- real homes ---------- */
  const P = (C.projects || []).filter((p) => p && p.title);
  if (P.length) {
    $('#homes').hidden = false;
    $('#homesTrack').innerHTML = P.map((p) => `<article class="home">${p.after ? `<img loading="lazy" src="${esc(p.after)}" alt="${esc(p.title)}">` : ''}<div class="b"><h3>${esc(p.title)}</h3><dl>${p.area ? `<dt>Area</dt><dd>${esc(p.area)}</dd>` : ''}${p.type ? `<dt>Home</dt><dd>${esc(p.type)}</dd>` : ''}${p.sqft ? `<dt>Wall area</dt><dd>${esc(p.sqft)} sq ft</dd>` : ''}${p.days ? `<dt>Installed in</dt><dd>${esc(p.days)} days</dd>` : ''}${p.materials?.length ? `<dt>Materials</dt><dd>${esc(p.materials.join(', '))}</dd>` : ''}</dl>${p.quote ? `<q>${esc(p.quote)}</q>` : ''}</div></article>`).join('');
  }

  /* ---------- reviews ---------- */
  const R = (C.reviews || []).filter((r) => r && r.text);
  if (R.length) {
    $('#reviews').hidden = false;
    const avg = R.reduce((a, r) => a + (Number(r.stars) || 0), 0) / R.length;
    $('#revAvg').textContent = `${'★'.repeat(Math.round(avg))} ${avg.toFixed(1)} from ${R.length} Google review${R.length > 1 ? 's' : ''}`;
    $('#revs').innerHTML = R.map((r) => `<figure class="rev"><span class="stars" aria-label="${Number(r.stars) || 0} stars">${'★'.repeat(Number(r.stars) || 0)}</span><blockquote><p>${esc(r.text)}</p></blockquote><figcaption>${esc(r.name)}${r.date ? ' · ' + esc(r.date) : ''}</figcaption></figure>`).join('');
    if (C.reviewsUrl) { $('#revAll').hidden = false; $('#revAll').href = C.reviewsUrl; }
  }

  /* ---------- FAQ + schema ---------- */
  $('#faqs').innerHTML = C.faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const ld = document.createElement('script'); ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: C.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  document.head.appendChild(ld);

  /* ---------- visualiser hand-off (no uploads on this site) ---------- */
  $('#visBtn').href = api.waLink("Hello Pooja Decor, I'd like to see a style preview on my wall. I'll send a photo of the wall here.");

  /* ---------- before / after ---------- */
  const ba = $('#ba'), baStage = $('#baStage');
  const setBA = (pct) => { pct = Math.max(0, Math.min(100, pct)); $('#baBeforeWrap').style.clipPath = `inset(0 ${100 - pct}% 0 0)`; $('#baHandle').style.left = pct + '%'; $('#baHandle').setAttribute('aria-valuenow', Math.round(pct)); };
  $('#baBtn').addEventListener('click', () => {
    const s = S[api.getCur()], m = s.media || {};
    $('#baAfter').src = m.still || m.day; $('#baAfter').alt = `${s.name}: the finished wall`;
    $('#baBefore').src = m.before; $('#baBefore').alt = `${s.name}: the same wall before, plain painted plaster`;
    setBA(50); ba.showModal(); gsap.fromTo({ v: 15 }, { v: 15 }, { v: 50, duration: 1.4, ease: 'expo.out', onUpdate() { setBA(this.targets()[0].v); } });
  });
  let drag = false;
  const at = (e) => { const r = baStage.getBoundingClientRect(); setBA(((e.clientX - r.left) / r.width) * 100); };
  baStage.addEventListener('pointerdown', (e) => { drag = true; baStage.setPointerCapture(e.pointerId); at(e); });
  baStage.addEventListener('pointermove', (e) => drag && at(e));
  baStage.addEventListener('pointerup', () => { drag = false; });
  $('#baHandle').addEventListener('keydown', (e) => { const v = +$('#baHandle').getAttribute('aria-valuenow'); if (e.key === 'ArrowLeft') setBA(v - 5); if (e.key === 'ArrowRight') setBA(v + 5); });
  ba.addEventListener('click', (e) => { if (e.target === ba) ba.close(); });

  /* ---------- day / evening switch ---------- */
  $('#dayEve').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $$('#dayEve button').forEach((x) => x.setAttribute('aria-pressed', x === b)); api.setLighting(b.dataset.l); });
  const syncMediaTools = (i) => { const m = S[i].media || {}; $('#baBtn').hidden = !(m.before && (m.still || m.day)); $('#dayEve').hidden = !(m.day && m.evening); };
  api.onStyle(syncMediaTools); syncMediaTools(api.getCur());

  calc();
  return {
    extraLines() {
      const out = [];
      if (state.samples.length) out.push(`Samples: ${state.samples.join(', ')}`);
      if (state.estimate) out.push(`Estimate: ${state.estimate.area} sq ft, about ${state.estimate.panels} panels${state.estimate.adds.length ? ', with ' + state.estimate.adds.join(', ') : ''}`);
      return out;
    },
  };
}
