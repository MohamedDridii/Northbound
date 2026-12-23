// The home page city: films of the 3D model, played by the tour and driven by the scroll.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, FPS = 30;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const hero = $('.hero'), stage = $('.stage'), tabs = $$('.rail button'), says = $$('.say'), beats = $$('.beat');
const play = $('.play'), clock = $('.clock'), tour = $('.tour'), dstage = $('.dstage'), arts = $$('.tour article');
const dir = innerWidth < innerHeight ? 'tall' : 'wide', url = f => new URL(`film/${dir}/${f}`, import.meta.url);

// A film is downloaded whole before it plays, so that scrolling can jump to any frame at once.
const films = {}, ready = {};
function film(name, box) {
  return films[name] ??= (async () => {
    const [blob, labels] = await Promise.all([
      fetch(url(name + '.mp4')).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }),
      fetch(url(name + '.json')).then(r => r.json())]);
    const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: URL.createObjectURL(blob) });
    v.setAttribute('aria-hidden', 'true');
    box.prepend(v);
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    return ready[name] = { v, labels };
  })();
}
const seek = (v, frame) => { const t = Math.min((Math.round(frame) + .5) / FPS, v.duration - .01); if (!v.seeking && Math.abs(v.currentTime - t) > .5 / FPS) v.currentTime = t; };

// Scroll films: a worker decodes them frame by frame onto a canvas, which is far quicker than seeking a video.
async function reel(name, box) {
  if (!window.VideoDecoder || !HTMLCanvasElement.prototype.transferControlToOffscreen) { const f = await film(name, box); return { ...f, goto: n => seek(f.v, n) }; }
  const [data, j] = await Promise.all([
    fetch(url(name + '.mp4')).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }), fetch(url(name + '.json')).then(r => r.json())]);
  const v = Object.assign(document.createElement('canvas'), { width: j.w, height: j.h }), w = new Worker(new URL('reel.js', import.meta.url));
  v.setAttribute('aria-hidden', 'true');
  box.prepend(v);
  const canvas = v.transferControlToOffscreen(), f = { v, labels: j.labels, at: 0, count: 0 };
  let asked = -1;
  w.onmessage = e => { f.at = e.data; f.count++; };
  w.postMessage({ canvas, j, data }, [canvas, data]);
  f.goto = n => { n = cl(Math.round(n), 0, j.frames.length - 1); if (n != asked) w.postMessage(asked = n); };
  return f;
}
const show = (box, on) => $$('video,canvas', box).forEach(v => v.classList.toggle('on', v == on));

// Labels pinned to places in the picture.
const label = (box, big, html) => { const e = document.createElement('div'); e.className = 'lb' + (big ? ' big' : ''); e.innerHTML = html; $('.labels', box).append(e); return e; };
const T = (...a) => label(stage, ...a), D = (...a) => label(dstage, ...a);
const LB = {
  tour2: [T(1, 'About 1 ride in 5<small>ends with a tip</small>')],
  tour3: [T(0, 'Times Square'), T(1, 'About $17<small>to East Chelsea</small>')],
  tour4: [T(0, 'First rider'), T(0, 'Second rider'), T(1, 'Shared from here')],
  tour5: [T(1, 'Rider waiting'), T(0, 'Driver on the way')],
  dash: [D(1, 'Congestion zone<small>below 60th Street</small>'), D(1, '75¢<small>to the driver</small>'), D(1, '25¢<small>everything else</small>'), D(1, '9 accessible rides')]
};
function pin(name, on) {
  const f = ready[name];
  if (!f || !LB[name]) return;
  const v = f.v, vw = v.videoWidth || v.width, vh = v.videoHeight || v.height, box = v.parentNode, W = box.clientWidth, H = box.clientHeight, small = W < 760, up = box == stage;
  const k = Math.max(W / vw, H / vh), w = vw * k, h = vh * k;
  const row = f.labels[Math.min(f.labels.length - 1, f.at ?? Math.floor(v.currentTime * FPS))], left = small || up ? 0 : W * .4;
  LB[name].forEach((e, i) => {
    const [x, y, a] = row[i], X = x * w + (W - w) / 2, Y = y * h + (H - h) / 2, half = e.offsetWidth / 2 + 10;
    e.style.opacity = Y > (small ? 120 : 165) && Y < H * (small ? .46 : 1) - (small ? 0 : up ? 125 : 30) ? a * on : 0;
    e.style.transform = `translate(${cl(X, left + half, W - half)}px,${Y}px) translate(-50%,-100%)`;
  });
}

// The tour of the six objectives.
let cur = 0, auto = !still, flying = false;
function sync() { play.setAttribute('aria-pressed', auto); $('span', play).textContent = auto ? 'Pause tour' : 'Play tour'; stage.classList.toggle('auto', auto); }
async function go(i, user) {
  if (user) { auto = false; sync(); }
  cur = i;
  tabs.forEach((b, k) => b.setAttribute('aria-selected', k + 1 == i));
  says.forEach((s, k) => { s.classList.toggle('on', k == i); s.inert = k != i; });
  if (i && innerWidth < 760) { const b = tabs[i - 1]; b.parentNode.scrollTo({ left: b.offsetLeft - 20, behavior: 'smooth' }); }
  const f = await film('tour' + i, stage).catch(() => 0);
  if (!f || cur != i) return;
  f.v.currentTime = still ? f.v.duration - .05 : 0;
  if (!flying) show(stage, f.v);
  film('tour' + (i + 1) % 6, stage).catch(() => 0);
}
tabs.forEach((b, k) => {
  b.onclick = () => { go(k + 1, true); if (scrollY > 10) scrollTo({ top: 0, behavior: 'smooth' }); };
  b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(k + d + 6) % 6]; n.focus(); n.click(); } };
});
play.onclick = () => { auto = !auto; sync(); };
sync();

let last = 0, u = 0, x = -.5;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ts - last) / 1000) || .016;
  last = ts;
  if (document.hidden) return;
  const follow = (a, b) => still || Math.abs(b - a) < .0005 ? b : lerp(a, b, 1 - Math.exp(-dt * 9));
  if (hero.getBoundingClientRect().bottom > 0) {
    // Scrolling leaves the tour and flies over the city.
    u = follow(u, 3.35 * cl(scrollY / Math.max(1, hero.offsetHeight - innerHeight)));
    const c = ready['tour' + cur]?.v, fly = ready.fly, f = u > .004 && !!fly;
    if (fly) { const i = Math.min(2, Math.floor(u)), pos = Math.min(3, i + cl((u - i) * 1.25)); fly.goto((still ? Math.round(pos) : pos) * 100); }
    if (f != flying) { flying = f; show(stage, f ? fly.v : c); }
    if (c && !still) {
      if (flying) c.pause();
      else if (!c.ended) { if (c.paused) c.play().catch(() => 0); }
      else if (auto) go((cur + 1) % 6);
    }
    tabs.forEach((b, k) => b.style.setProperty('--p', k + 1 != cur ? 0 : auto && c ? c.currentTime / c.duration : 1));
    const on = cl(1 - u * 2.4);
    for (const n in LB) if (n != 'dash') { if (n == 'tour' + cur && !flying) pin(n, on); else LB[n].forEach(e => e.style.opacity = 0); }
    clock.style.opacity = cur == 1 && c ? on : 0;
    if (cur == 1 && c) { const h = Math.floor(Math.min(24, 5 + Math.max(0, c.currentTime - .6) * 1.45)); clock.firstChild.textContent = (h % 12 || 12) + (h % 24 < 12 ? ' am' : ' pm'); }
    stage.style.setProperty('--ui', cl(1 - u * 3));
    stage.classList.toggle('away', u > .33);
    beats.forEach((e, i) => {
      const a = cl((u - i - .72) * 5) * (i < 2 ? cl((i + 1.42 - u) * 5) : 1);
      e.style.opacity = a;
      e.style.transform = `translateY(${(1 - a) * (u < i + 1 ? 40 : -40)}px)`;
      e.style.visibility = a > .01 ? 'visible' : 'hidden';
    });
  }
  // Dashboards: the same city further down the page, one story each.
  const b = tour.getBoundingClientRect(), d = ready.dash;
  if (d && b.top < innerHeight && b.bottom > 0) {
    const to = cl(-b.top / arts[0].offsetHeight, -.5, 2);
    x = Math.abs(to - x) > 1.2 ? to : follow(x, to);
    d.goto(((still ? Math.max(0, Math.round(x)) : x) + .5) * 120);
    pin('dash', 1);
  }
}
requestAnimationFrame(frame);
await go(0);
reel('fly', stage).then(f => { ready.fly = f; f.goto(0); }).catch(() => 0);
reel('dash', dstage).then(f => { ready.dash = f; show(dstage, f.v); tour.classList.add('live'); }).catch(() => 0);
window.ready = 1;
window.films = ready;
