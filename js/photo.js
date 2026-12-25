// A photo you can drop spots on. Spots stay draggable so a finger can fine-tune them.
import { clamp } from './color.js';

export async function loadPhoto(file, max = 1600) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    src = await new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('unreadable')); };
      img.src = url;
    });
  }
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export class PhotoPad {
  // spots: [{ key, label }]   placed: { key: [x, y] } as fractions of the photo
  constructor(host, canvas, { spots, placed = {}, active, onPlace, onActive }) {
    Object.assign(this, { host, canvas, spots, placed, onPlace, onActive });
    this.active = active || spots[0].key;
    canvas.className = 'pad-photo';
    host.replaceChildren(canvas);
    host.classList.add('pad');
    canvas.onclick = e => { // assigned, not added: the same canvas is remounted on every render
      const r = canvas.getBoundingClientRect();
      this.place(this.active, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, true);
    };
    this.draw();
  }
  setActive(key) { this.active = key; this.draw(); this.onActive?.(key); }
  place(key, x, y, done) {
    this.placed[key] = [clamp(x, 0.01, 0.99), clamp(y, 0.01, 0.99)];
    this.draw();
    if (done) this.onPlace?.(key);
  }
  draw() {
    this.host.querySelectorAll('.spot').forEach(n => { if (!this.placed[n.dataset.key]) n.remove(); });
    for (const { key, label } of this.spots) {
      const p = this.placed[key];
      if (!p) continue;
      let n = this.host.querySelector(`.spot[data-key="${key}"]`);
      if (!n) {
        n = document.createElement('button');
        n.type = 'button'; n.className = 'spot'; n.dataset.key = key;
        n.innerHTML = `<i></i><span>${label}</span>`;
        n.setAttribute('aria-label', `${label} spot. Arrow keys move it.`);
        this.drag(n, key);
        this.host.append(n);
      }
      n.style.left = p[0] * 100 + '%'; n.style.top = p[1] * 100 + '%';
      n.classList.toggle('on', key === this.active);
      n.classList.toggle('flip', p[0] > 0.72);
    }
  }
  drag(n, key) {
    let moving = false;
    n.addEventListener('pointerdown', e => { moving = true; n.setPointerCapture(e.pointerId); this.setActive(key); e.preventDefault(); });
    n.addEventListener('pointermove', e => {
      if (!moving) return;
      const r = this.canvas.getBoundingClientRect();
      this.place(key, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    const end = () => { if (moving) { moving = false; this.onPlace?.(key, true); } };
    n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end);
    n.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const [x, y] = this.placed[key];
      this.place(key, x + d[0] * 0.01, y + d[1] * 0.01);
      this.onPlace?.(key, true);
    });
  }
  pixels(key) {
    const p = this.placed[key];
    if (!p) return null;
    const { width: w, height: h } = this.canvas, r = Math.max(6, Math.round(Math.min(w, h) * 0.022));
    const cx = Math.round(p[0] * w), cy = Math.round(p[1] * h);
    const x0 = clamp(cx - r, 0, w - 1), y0 = clamp(cy - r, 0, h - 1);
    const bw = Math.min(2 * r, w - x0), bh = Math.min(2 * r, h - y0);
    const d = this.canvas.getContext('2d').getImageData(x0, y0, bw, bh).data, out = [];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if ((x0 + x - cx) ** 2 + (y0 + y - cy) ** 2 > r * r) continue;
      const i = (y * bw + x) * 4;
      out.push([d[i], d[i + 1], d[i + 2]]);
    }
    return out;
  }
}
