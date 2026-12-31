// Small canvas stamps, in whole pixels. No simulation state lives here.

export function stamp(w, h, paint) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d');
  c.imageSmoothingEnabled = false;
  paint(c);
  return el;
}
export function box(c, x, y, w, h, colour) {
  c.fillStyle = colour;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function oval(c, x, y, w, h, colour) {
  for (let j = -h; j <= h; j++) {
    const i = Math.round(w * Math.sqrt(1 - (j * j) / ((h + 0.15) ** 2)));
    box(c, x - i, y + j, 2 * i + 1, 1, colour);
  }
}
