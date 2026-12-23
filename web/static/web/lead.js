// Object poses follow scroll and pointer input independently of the route light.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hover = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));

function artwork(element) {
  const title = element.querySelector('strong');
  if (title) {
    return (box, x, y) => {
      const remaining = clamp(box.top / innerHeight);
      const rise = remaining * remaining * 42 + y * 1.6;
      title.style.transform = `translate3d(${x * 1.2}%, ${rise}cqh, 0)`;
    };
  }

  const parts = {};
  for (const part of element.querySelectorAll('[data-part]')) {
    parts[part.dataset.part] = part;
  }
  const move = (part, x, y, angle = 0, cx = 230, cy = 100) => {
    part.setAttribute('transform', `translate(${x} ${y}) rotate(${angle} ${cx} ${cy})`);
  };

  return (box, x, y, active) => {
    // From entering at the bottom (-1) to leaving at the top (+1).
    const travel = clamp(1 - (2 * box.top + box.height) / innerHeight, -1, 1);
    const sweep = travel + x * .55;
    const lift = active - y * .35;
    if (parts.map) {
      move(parts.map, x * 5, travel * 4, sweep * 3);
      move(parts.districts, x * 10, -5 * sweep - 4 * lift, sweep * 2);
      move(parts.pickup, x * 17, -6 * sweep - 9 * lift, sweep * 6, 234, 136);
    } else if (parts.tip) {
      const spread = travel * 11 + lift * 11;
      move(parts.left, -spread, y * 6, -sweep * 3, 156, 158);
      move(parts.right, spread, y * 6, sweep * 3, 304, 158);
      move(parts.tip, x * 10, -5 * travel - lift * 9, sweep * 14);
    } else if (parts.fare) {
      // Pivot near the eyelet, keeping the lower corner clear of the title.
      const angle = clamp(3 - 13 * sweep + 4 * lift, -5, 23);
      move(parts.fare, x * 9, -lift * 11, angle, 277, 72);
    } else if (parts.taxi) {
      move(parts.taxi, 34 * travel + 17 * x, -lift * 3, -lift * 1.4);
      const joining = clamp(2.4 * (travel + .65) + active);
      parts.rider.style.opacity = joining;
      move(parts.rider, -9 * (1 - joining), 0);
    } else if (parts.watch) {
      move(parts.watch, x * 8, -lift * 6, -sweep * 6);
      move(parts.hand, 0, 0, 68 * sweep + 16 * lift, 0, 0);
    }
  };
}

function start() {
  const visible = new Set();
  const scenes = new Map();
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  let frame = 0;

  function request() {
    if (!frame && visible.size && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function draw(time) {
    frame = 0;
    // Read layout once before writing any of the SVG transforms.
    for (const scene of visible) scene.box = scene.element.getBoundingClientRect();
    for (const scene of visible) {
      const { box, input, state, velocity } = scene;
      if (box.bottom <= 0 || box.top >= innerHeight) continue;

      // Damped spring for pointer input. Scroll stays directly under user control.
      let changed = scene.top !== box.top || scene.width !== box.width || scene.height !== innerHeight;
      const dt = Math.min((time - scene.time) / 1000, 1 / 30);
      scene.time = time;
      for (let i = 0; i < state.length; i++) {
        const distance = input[i] - state[i];
        if (!distance && !velocity[i]) continue;
        changed = true;
        if (Math.abs(distance) + Math.abs(velocity[i]) < .002) {
          velocity[i] = 0;
          state[i] = input[i];
        } else {
          velocity[i] += (100 * distance - 10 * velocity[i]) * dt;
          state[i] += velocity[i] * dt;
          request();
        }
      }
      if (!changed) continue;
      scene.top = box.top;
      scene.width = box.width;
      scene.height = innerHeight;
      scene.render(box, ...state);
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const scene = scenes.get(target);
      if (isIntersecting) {
        scene.top = null;
        visible.add(scene);
      } else {
        visible.delete(scene);
        scene.input.fill(0);
        scene.velocity.fill(0);
        scene.state.fill(0);
      }
    }
    request();
  });

  for (const element of document.querySelectorAll('.obj2 a .scene, .end2')) {
    const area = element.closest('.journey > *') || element;
    const scene = {
      element, render: artwork(element), input: [0, 0, 0], state: [0, 0, 0],
      velocity: [0, 0, 0], time: 0
    };
    scenes.set(element, scene);
    observer.observe(element);
    area.addEventListener('pointermove', event => {
      if (!hover.matches || event.pointerType === 'touch' || !scene.box || !visible.has(scene)) return;
      const { left, top, width, height } = scene.box;
      scene.input[0] = clamp(2 * (event.clientX - left) / width - 1, -1, 1);
      scene.input[1] = clamp(2 * (event.clientY - top) / height - 1, -1, 1);
      scene.input[2] = 1;
      request();
    }, options);
    const reset = () => {
      scene.input.fill(0);
      request();
    };
    area.addEventListener('pointerleave', reset, options);
    area.addEventListener('pointercancel', reset, options);
  }
  window.addEventListener('scroll', request, options);
  window.addEventListener('resize', request, options);
  document.addEventListener('visibilitychange', request, options);

  return () => {
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    for (const element of scenes.keys()) {
      for (const part of element.querySelectorAll('[data-part]')) {
        part.removeAttribute('transform');
        part.style.removeProperty('opacity');
      }
      element.querySelector('strong')?.style.removeProperty('transform');
    }
  };
}

if ('IntersectionObserver' in window) {
  let stop;
  function sync() {
    stop?.();
    stop = reduced.matches ? null : start();
  }
  reduced.addEventListener('change', sync);
  sync();
}
