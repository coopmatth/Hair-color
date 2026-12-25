// Reads label text on the phone itself. Nothing is uploaded.
let worker;
const base = new URL('../vendor/tesseract/', import.meta.url).href;

function getWorker() {
  worker ||= import(base + 'tesseract.esm.min.js').then(async m => {
    const T = m.default || m;
    return T.createWorker('eng', 1, {
      workerPath: base + 'worker.min.js', corePath: base + 'tesseract-core-simd-lstm.wasm.js',
      langPath: base, workerBlobURL: false, gzip: true
    });
  }).catch(e => { worker = null; throw e; });
  return worker;
}

// Grey the picture and shrink or enlarge it. level = true also evens out glare and
// shadow by comparing each pixel with its own neighborhood, which curved bottles need.
function prep(src, [x, y, w, h], width, level) {
  const c = document.createElement('canvas');
  c.width = Math.round(width); c.height = Math.round(h * width / w);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, n = d.length / 4, grey = new Float32Array(n);
  for (let i = 0; i < n; i++) grey[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  let out = grey;
  if (level) {
    const W = c.width, H = c.height, r = Math.round(W / 14), sum = new Float64Array((W + 1) * (H + 1));
    for (let j = 0; j < H; j++) for (let i = 0, row = 0; i < W; i++) { row += grey[j * W + i]; sum[(j + 1) * (W + 1) + i + 1] = sum[j * (W + 1) + i + 1] + row; }
    out = new Float32Array(n);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x0 = Math.max(0, i - r), x1 = Math.min(W, i + r), y0 = Math.max(0, j - r), y1 = Math.min(H, j + r);
      const mean = (sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      out[j * W + i] = 128 + (grey[j * W + i] - mean) / (mean + 25) * 160;
    }
  }
  const sorted = Float32Array.from(out).sort(), lo = sorted[Math.floor(n * 0.01)], hi = Math.max(lo + 1, sorted[Math.floor(n * 0.99)]);
  for (let i = 0; i < n; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.min(255, Math.max(0, (out[i] - lo) / (hi - lo) * 255));
  g.putImageData(im, 0, 0);
  return c;
}

async function read(canvas, psm) {
  const w = await getWorker();
  await w.setParameters({ tessedit_pageseg_mode: String(psm) });
  return (await w.recognize(canvas)).data.text;
}

// Two sizes, because the reader misses print that is very large or very small.
export async function readLabel(photo) {
  const all = [0, 0, photo.width, photo.height], out = [];
  for (const [w, even] of [[1300, false], [1300, true], [750, true]]) out.push(await read(prep(photo, all, w, even), 11));
  return out.join('\n');
}
export async function readAround(photo, [fx, fy]) {
  const out = [];
  for (const [fw, fh, width, even] of [[0.4, 0.13, 360, false], [0.6, 0.24, 520, false], [0.6, 0.24, 260, true]]) {
    const w = photo.width * fw, h = photo.height * fh;
    const x = Math.min(photo.width - w, Math.max(0, fx * photo.width - w / 2));
    const y = Math.min(photo.height - h, Math.max(0, fy * photo.height - h / 2));
    out.push(await read(prep(photo, [x, y, w, h], width, even), 6));
  }
  return out.join('\n');
}
