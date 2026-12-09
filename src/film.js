// Pooja Decor: photoreal pieces. Scroll-scrubbed frame film, louver transition, cover-fit maths.

export const coverRect = (iw, ih, cw, ch, fx = 0.5, fy = 0.5) => {
  const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s;
  return { x: Math.min(0, Math.max(cw - w, cw / 2 - fx * w)), y: Math.min(0, Math.max(ch - h, ch / 2 - fy * h)), w, h, s };
};

/* ---------- a frame sequence drawn to a canvas, scrubbed by scroll ---------- */
export class Film {
  constructor(canvas, { path, count, ext = 'jpg', digits = 4, prefix = 'f', focus = { x: 0.5, y: 0.5 }, onProgress = () => {} }) {
    Object.assign(this, { canvas, path, count, ext, digits, prefix, focus, onProgress });
    this.ctx = canvas.getContext('2d', { alpha: false }); this.ctx.imageSmoothingEnabled = true; this.ctx.imageSmoothingQuality = 'high';
    this.frames = new Array(count); this.loaded = 0; this.p = 0; this.shown = -1; this.sp = 0; this.running = false;
    this.resize(); addEventListener('resize', () => { this.resize(); this.shown = -1; });
  }
  url(i) { return `${this.path}${this.prefix}${String(i + 1).padStart(this.digits, '0')}.${this.ext}`; }
  load(i) {
    if (this.frames[i]) return this.frames[i].ready;
    const im = new Image(); im.decoding = 'async';
    const rec = { im, ok: false };
    rec.ready = new Promise((r) => { im.onload = () => { rec.ok = true; this.loaded++; r(); }; im.onerror = () => { this.loaded++; r(); }; });
    im.src = this.url(i); this.frames[i] = rec; return rec.ready;
  }
  // coarse pass first (every 8th frame) so scrubbing works early, then fill in
  async preload(firstGoal = 1) {
    const order = [];
    for (const step of [8, 4, 2, 1]) for (let i = 0; i < this.count; i += step) if (!order.includes(i)) order.push(i);
    const coarse = order.slice(0, Math.ceil(this.count / 8));
    for (let k = 0; k < coarse.length; k += 8) await Promise.all(coarse.slice(k, k + 8).map((i) => this.load(i)));
    (async () => { const rest = order.slice(coarse.length); for (let k = 0; k < rest.length; k += 6) await Promise.all(rest.slice(k, k + 6).map((i) => this.load(i))); })();
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2), r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round((r.width || innerWidth) * dpr); this.canvas.height = Math.round((r.height || innerHeight) * dpr);
  }
  nearest(i) { // closest frame that has loaded
    for (let d = 0; d < this.count; d++) { for (const j of [i - d, i + d]) { const f = this.frames[j]; if (f && f.ok) return j; } }
    return -1;
  }
  setProgress(p) { this.p = Math.min(1, Math.max(0, p)); }
  draw(force = false) {
    const want = Math.round(this.sp * (this.count - 1)), j = this.nearest(want);
    if (j < 0 || (j === this.shown && !force)) return;
    const im = this.frames[j].im, c = this.canvas, r = coverRect(im.naturalWidth, im.naturalHeight, c.width, c.height, this.focus.x, this.focus.y);
    this.ctx.drawImage(im, r.x, r.y, r.w, r.h); this.shown = j;
  }
  tick(dt) { // the camera has a little mass: ease towards the scroll position
    const k = 1 - Math.exp(-dt * 9); this.sp += (this.p - this.sp) * k;
    if (Math.abs(this.p - this.sp) < 0.0004) this.sp = this.p;
    this.draw();
  }
}

/* ---------- louver transition: vertical fluted slats turn to reveal the next picture ---------- */
export function louver(host, fromSrc, toSrc, { slats, duration = 1.1, reduced = false, focus = { x: 0.5, y: 0.5 }, swap = () => {} } = {}) {
  return new Promise((done) => {
    const W = host.clientWidth, H = host.clientHeight;
    if (reduced || !fromSrc || !W) { swap(); done(); return; }
    const n = slats || Math.max(8, Math.min(18, Math.round(W / 110)));
    const wrap = document.createElement('div'); wrap.className = 'louver';
    const bg = (src) => `url('${src}')`;
    const finish = () => { wrap.remove(); done(); };
    const im = new Image(); im.src = toSrc;
    const go = () => {
      const iw = im.naturalWidth || 16, ih = im.naturalHeight || 9, r = coverRect(iw, ih, W, H, focus.x, focus.y);
      const sw = W / n; let html = '';
      for (let i = 0; i < n; i++) {
        const pos = `${(r.x - i * sw).toFixed(1)}px ${r.y.toFixed(1)}px`, size = `${r.w.toFixed(1)}px ${r.h.toFixed(1)}px`;
        html += `<div class="sl" style="left:${(i * sw).toFixed(2)}px;width:${(sw + 0.6).toFixed(2)}px"><div class="in"><i class="a" style="background-image:${bg(fromSrc)};background-size:${size};background-position:${pos}"></i><i class="b" style="background-image:${bg(toSrc)};background-size:${size};background-position:${pos}"></i></div><i class="sh"></i></div>`;
      }
      wrap.innerHTML = html; host.appendChild(wrap); swap();
      const ins = [...wrap.querySelectorAll('.in')], shs = [...wrap.querySelectorAll('.sh')];
      const tl = gsap.timeline({ onComplete: finish });
      tl.to(ins, { rotateY: 180, duration, ease: 'power3.inOut', stagger: { each: 0.045, from: 'start' } }, 0)
        .to(shs, { keyframes: [{ opacity: 0.55, duration: duration / 2, ease: 'sine.in' }, { opacity: 0, duration: duration / 2, ease: 'sine.out' }], stagger: { each: 0.045, from: 'start' } }, 0);
    };
    if (im.complete && im.naturalWidth) go(); else { im.onload = go; im.onerror = () => { swap(); finish(); }; }
  });
}
