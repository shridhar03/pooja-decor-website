// Pooja Decor v3: the marble showcase (scroll zoom from the whole wall into the veins)
// and the wall-texture cards (3D tilt with a moving sheen).
import { lazyImgs } from './lazy.js';
export function initRich(api) {
  const { C, mobile, reduced } = api;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- marble ---------- */
  const M = C.marble, ms = $('#marble');
  if (M && ms) {
    const wall = $('#mWall'), det = $('#mDetail');
    wall.src = (mobile && M.imgMobile) || M.img; det.src = M.detail;
    if (!reduced) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: ms, start: 'top top', end: 'bottom bottom', scrub: 1 } });
      tl.fromTo(wall, { scale: 1.06 }, { scale: 2.4, ease: 'power2.in', duration: 1 }, 0)
        .fromTo(det, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, ease: 'power1.out', duration: 0.35 }, 0.62)
        .fromTo('#marble .mA', { opacity: 1, y: 0 }, { opacity: 0, y: -40, duration: 0.14 }, 0.42)
        .fromTo('#marble .mB', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.16 }, 0.58);
    } else { det.style.opacity = 0; $('#marble .mB').style.opacity = 1; }
  }

  /* ---------- textures ---------- */
  const T = C.textures, tg = $('#texGrid');
  if (T && tg) {
    tg.innerHTML = T.map((t, i) => `<figure class="tex" data-cursor="Feel">
      <div class="texIn"><img decoding="async" data-src="${esc(t.img)}" alt="${esc(t.name)} wall texture, close up"><i class="sheen"></i></div>
      <figcaption><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(t.name)}</b><small>${esc(t.note)}</small></figcaption></figure>`).join('');
    lazyImgs(tg);
    if (!reduced) {
      gsap.from('.tex', { y: 70, opacity: 0, rotateX: 14, duration: 1.4, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: tg, start: 'top 85%' } });
      $$('.tex img').forEach((im) => gsap.fromTo(im, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: im.closest('.tex'), start: 'top bottom', end: 'bottom top', scrub: true } }));
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        $$('.tex').forEach((c) => {
          const inner = $('.texIn', c);
          const rx = gsap.quickTo(inner, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(inner, 'rotationY', { duration: 0.6, ease: 'power3' });
          c.addEventListener('pointermove', (e) => {
            const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
            ry((x - 0.5) * 16); rx((0.5 - y) * 12);
            inner.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); inner.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          });
          c.addEventListener('pointerleave', () => { rx(0); ry(0); });
        });
      }
    }
  }
}
