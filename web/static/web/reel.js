// Worker: decodes the frames of a scroll film one by one and draws them, away from the page so scrolling stays smooth.
let j, data, g, dec, done = -1, next = 0;
const asked = new Set();                               // frames to draw; the others are only steps towards them
function step() {
  if (asked.size > 2 || next == done) return;
  let i = next;
  while (!j.frames[i][2]) i--;                         // back to the closest full picture...
  if (done >= i && done < next) i = done + 1;          // ...unless the decoder is already past it
  asked.add(next);
  for (; i <= next; i++) {
    const [pos, size, key] = j.frames[i];
    dec.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: i, data: new Uint8Array(data, pos, size) }));
  }
  done = next;
}
function open() {
  dec = new VideoDecoder({
    output: p => { const n = p.timestamp; if (asked.delete(n)) { g.drawImage(p, 0, 0, j.w, j.h); postMessage(n); } p.close(); step(); },
    error: () => { done = -1; asked.clear(); open(); } });
  dec.configure({ codec: j.codec, description: Uint8Array.from(atob(j.avcc), c => c.charCodeAt(0)), codedWidth: j.w, codedHeight: j.h, optimizeForLatency: true });
}
onmessage = ({ data: m }) => {
  if (m.canvas) { ({ j, data } = m); g = m.canvas.getContext('2d', { alpha: false }); open(); }
  else { next = m; step(); }
};
