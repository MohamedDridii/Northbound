// Small GSAP touches. Nothing here runs for readers who ask for less motion, and the pages work without it.
gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  // Section titles rise into place, line by line, the first time they are reached.
  const rise = (title, trigger, start) => SplitText.create(title, {
    type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true,
    onSplit: self => gsap.from(self.lines, {
      yPercent: 115, duration: 1, ease: 'power3.out', stagger: .09,
      scrollTrigger: { trigger, start, once: true }, onComplete: () => self.revert()
    })
  });
  gsap.utils.toArray('.ab-steps h2, .ab-real h2, .dash h2.t, .sc h2, .note h2').forEach(t => rise(t, t, 'top 88%'));
  gsap.utils.toArray('.tour article').forEach(a => rise(a.querySelector('h3'), a, 'top 32%'));

  // Model pages: the first answer spreads over the map from the chosen zone, and its chart draws itself.
  const map = document.getElementById('map');
  if (map) new MutationObserver((_, watch) => {
    const zones = [...map.querySelectorAll('path')], from = map.querySelector('.from') || map.querySelector('.sel');
    if (!from || !zones.some(z => z.style.fill)) return;
    watch.disconnect();
    const centre = z => { const b = z.getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, [x, y] = centre(from);
    gsap.from(zones, { opacity: 0, duration: .55, ease: 'power1.out', delay: (i, z) => { const [a, b] = centre(z); return Math.hypot(a - x, b - y) / 620; }, clearProps: 'opacity' });
    gsap.fromTo('#day, #week', { clipPath: 'inset(-20% 100% -20% -2%)' }, { clipPath: 'inset(-20% -2% -20% -2%)', duration: 1.3, ease: 'power2.inOut', clearProps: 'clipPath' });
  }).observe(map, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });

  // About: one small nudge shows that the day and night picture can be dragged.
  const range = document.querySelector('.wipe input');
  if (range) {
    const at = { v: 50 }, move = () => { range.value = at.v; range.oninput(); };
    const nudge = gsap.timeline({ scrollTrigger: { trigger: '.wipe', start: 'top 45%', once: true }, onUpdate: move })
      .to(at, { v: 60, duration: .7, ease: 'power2.inOut' }).to(at, { v: 50, duration: .9, ease: 'power2.inOut' });
    range.step = 'any';
    ['pointerdown', 'keydown'].forEach(e => range.addEventListener(e, () => nudge.kill(), { once: true }));
  }
  // Some sections get their height after loading.
  let height = 0, wait;
  new ResizeObserver(() => { const h = document.body.scrollHeight; if (h != height) { height = h; clearTimeout(wait); wait = setTimeout(() => ScrollTrigger.refresh(), 150); } }).observe(document.body);
});
