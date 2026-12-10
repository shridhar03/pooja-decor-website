// Pooja Decor: vertical-blind reveals for the material photos, and scroll motion for the other photos.
const SLATS = 8;
export function initMotion() {
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- vertical blinds on the Materials photos ---- */
  const blinds = (box) => {
    let b = box.querySelector('.blinds');
    if (!b) {
      b = document.createElement('span');
      b.className = 'blinds'; b.setAttribute('aria-hidden', 'true');
      b.innerHTML = '<i></i>'.repeat(SLATS);
      box.appendChild(b);
    }
    b.style.display = '';
    const slats = b.children, img = box.querySelector('img');
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } });
    tl.fromTo(slats, { rotationY: 0, scaleX: 1 }, { rotationY: -88, scaleX: 0.04, duration: 1.15, stagger: { each: 0.07, from: 'start' } }, 0);
    if (img) tl.fromTo(img, { scale: 1.22, filter: 'brightness(.55)' }, { scale: 1.04, filter: 'brightness(1)', duration: 1.6, ease: 'expo.out', clearProps: box.closest('.tile') ? 'filter,transform' : 'filter' }, 0.15);
    tl.add(() => { b.style.display = 'none'; });
    return tl;
  };
  if (!reduced) {
    $$('#texGrid .texIn, #matGrid .tile .ph').forEach((box) => {
      const tl = blinds(box);
      ST.create({ trigger: box, start: 'top 88%', once: true, onEnter: () => tl.play() });
    });
    // replay the blinds when a filter chip shows a new set of tiles
    document.getElementById('filters')?.addEventListener('click', (e) => {
      if (!e.target.closest('.chip')) return;
      setTimeout(() => $$('#matGrid .tile').filter((t) => t.style.display !== 'none').forEach((t, i) => {
        const tl = blinds(t.querySelector('.ph')); tl.delay(i * 0.06); tl.play(0);
      }), 380);
    });
    $$('#texGrid figcaption').forEach((c) => gsap.from(c, { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 0.5, scrollTrigger: { trigger: c.parentElement, start: 'top 88%', once: true } }));
  }

  if (reduced) return;

  /* ---- motion for the other photos ---- */
  // showroom photo: curtain-up reveal, then the panel drifts as you scroll
  const vid = document.querySelector('#showroom .vid');
  if (vid) {
    gsap.fromTo(vid, { clipPath: 'inset(100% 0% 0% 0% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: vid, start: 'top 85%', once: true } });
    gsap.fromTo(vid, { backgroundPosition: '50% 20%' }, { backgroundPosition: '50% 80%', ease: 'none', scrollTrigger: { trigger: vid, start: 'top bottom', end: 'bottom top', scrub: true } });
  }
  // project photos, estimate preview, before/after: soft zoom-out parallax
  $$('#homesTrack img, .sumImg img, #baStage').forEach((el) => {
    gsap.fromTo(el, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom 40%', scrub: 0.6 } });
  });
  // "How it works" cards: the photo behind each card slides slowly
  $$('#process .steps li').forEach((li) => {
    gsap.fromTo(li, { backgroundPosition: '50% 0%' }, { backgroundPosition: '50% 100%', ease: 'none', scrollTrigger: { trigger: '#process', start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // footer mark floats gently
  const fm = document.querySelector('.fMark');
  if (fm) gsap.to(fm, { y: -10, rotation: 2, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}
