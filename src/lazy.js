// Reliable lazy images: native loading="lazy" never fires for some 3D-transformed cards,
// so swap data-src -> src when the card gets near the viewport.
let io;
export function lazyImgs(root = document) {
  const imgs = root.querySelectorAll('img[data-src]');
  if (!('IntersectionObserver' in window)) { imgs.forEach(load); return; }
  io ||= new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }), { rootMargin: '1200px 0px' });
  imgs.forEach((im) => io.observe(im.closest('figure,.tile,article') || im));
}
function load(el) {
  const im = el.tagName === 'IMG' ? el : el.querySelector('img[data-src]');
  if (im && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute('data-src'); }
}
