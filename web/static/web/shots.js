// Positions and targets in metres, vertical FOV in degrees. Positive shift puts
// the vanishing point to the right: setViewOffset(w, h, -w * shift, 0, w, h).
export const SHOTS = [
  { p:[60,275,1950], t:[95,165,200], f:36, d:3, shift:.17, orbit:.05, o:null },
  { p:[1500,1750,4100], t:[-150,0,300], f:34, d:3, shift:.17, orbit:.11, o:'demand' },
  { p:[-1850,440,2050], t:[-60,120,60], f:34, d:1.7, shift:.15, orbit:.045, o:'tip' },
  { p:[420,1050,2750], t:[-900,0,700], f:38, d:2.75, shift:.14, orbit:0, o:'price' },
  { p:[3000,1800,4900], t:[0,0,1750], f:42, d:3.3, shift:.195, orbit:0, o:'share' },
  { p:[-900,1700,3000], t:[-60,0,-250], f:34, d:4.1, shift:.17, orbit:0, o:'wait' },
  { p:[1700,420,5200], t:[-250,200,6500], f:36, d:5, shift:.17, orbit:.07, o:null }
];

export const FLY = [
  { p:[-1900,480,-3300], t:[250,70,-1300], f:35, d:.9, shift:0, orbit:0, o:null },
  { p:[-60,400,8750], t:[60,170,5600], f:34, d:4.05, shift:.2, orbit:0, o:null },
  { p:[500,3300,4300], t:[0,0,200], f:36, d:4.6, shift:0, orbit:0, o:'zones' }
];

function ease(x) {
  x = Math.max(0, Math.min(1, x));
  return x*x*x*(x*(x*6-15)+10);
}

// Sample by absolute time so paused frames and the recording harness agree.
export function view(i, since = 0, aspect = 16/9) {
  const shot = SHOTS[i], p = shot.p.slice(), t = shot.t.slice();
  const s = Math.max(0, since);
  let { f, d, shift } = shot;
  const portrait = ease((1.15-aspect)/.35);

  if (i === 0) {
    // Glide in over the whole metropolis and settle on the Empire State Building.
    const k = 1-ease(s/7), a = .05*Math.sin(Math.max(0,s-7)*.07);
    p[0] += -520*k + 1750*Math.sin(a); p[1] += 560*k; p[2] += 2250*k;
    t[1] -= 60*k; t[2] -= 420*k; f += 4*k;
    shift *= 1-portrait; f *= 1+.5*portrait;
  } else {
    if (shot.orbit) {
      const a = shot.orbit*Math.sin(s*.075);
      const dx = p[0]-t[0], dz = p[2]-t[2];
      p[0] = t[0] + dx*Math.cos(a) - dz*Math.sin(a);
      p[2] = t[2] + dx*Math.sin(a) + dz*Math.cos(a);
    }
    // Leave space for the outermost route endpoint on narrower projectors.
    if (i >= 3 && i <= 5) {
      const width = Math.max(.45, aspect);
      const zoom = Math.min(2.35, Math.max(1, (16/9)/width));
      f = 360/Math.PI*Math.atan(Math.tan(f*Math.PI/360)*zoom);
      shift *= 1-portrait;
    } else {
      shift *= 1-portrait;
      f *= 1+.5*portrait;
    }
  }
  return { p, t, f, d, shift };
}

// The three dashboard scenes further down the page.
export const DASH = [
  { p:[-3300,3300,9300], t:[250,0,2600], f:38, d:4.3, shift:.19 },
  { p:[150,1150,2750], t:[-720,0,560], f:36, d:3.9, shift:.20 },
  { p:[900,3500,3900], t:[0,300,100], f:42, d:4.4, shift:.20 }
];
