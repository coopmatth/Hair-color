// Color math: sRGB <-> Lab, white balance, and reading hair level + tone from a color.

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const toLinear = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGamma = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

const WHITE = [0.95047, 1, 1.08883];
const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
const fInv = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;

export function linearToLab([r, g, b]) {
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / WHITE[0]);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / WHITE[2]);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const rgbToLab = rgb => linearToLab(rgb.map(toLinear));

export function labToRgb([L, a, b]) {
  const fy = (L + 16) / 116;
  const X = WHITE[0] * fInv(fy + a / 500), Y = fInv(fy), Z = WHITE[2] * fInv(fy - b / 200);
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z
  ].map(c => Math.round(clamp(toGamma(clamp(c, 0, 1)), 0, 255)));
}
export const labToHex = lab => '#' + labToRgb(lab).map(v => v.toString(16).padStart(2, '0')).join('');

// Neutral hair at levels 1 to 10, as Lab. These are working averages for matte hair
// in even light, not a published standard. Adjust here if your swatch book disagrees.
export const NEUTRAL = [
  null,
  [11, 1, 1], [15, 2.5, 3], [19, 4, 5], [24, 6, 8], [30, 7.5, 11],
  [38, 8.5, 15], [47, 8.5, 19], [57, 7.5, 22], [67, 5.5, 22], [77, 3, 19]
];
export function neutralAt(level) {
  const l = clamp(level, 1, 10), i = Math.min(9, Math.floor(l)), t = l - i;
  return NEUTRAL[i].map((v, k) => v + (NEUTRAL[i + 1][k] - v) * t);
}
export function levelFromL(L) {
  if (L <= NEUTRAL[1][0]) return 1;
  for (let i = 1; i < 10; i++) {
    const a = NEUTRAL[i][0], b = NEUTRAL[i + 1][0];
    if (L <= b) return i + (L - a) / (b - a);
  }
  return 10;
}

// White balance from a spot the person says is white. Scales it to a neutral
// 85% reflector, which is about what plain paper or a white towel is.
export function whiteGains(rgb) {
  const lin = rgb.map(toLinear);
  const clipped = rgb.filter(v => v >= 252).length >= 2;
  const dark = Math.max(...lin) < 0.12;
  const gains = lin.map(v => clamp(0.85 / Math.max(v, 0.02), 0.4, 5));
  return { gains, clipped, dark };
}

// Read one color from many pixels. Shine and deep shadow are dropped so a glossy
// strand doesn't read lighter than it is.
export function readPixels(pixels, gains = [1, 1, 1]) {
  const labs = pixels.map(p => linearToLab(p.map((v, i) => Math.min(1, toLinear(v) * gains[i]))));
  labs.sort((p, q) => p[0] - q[0]);
  const kept = labs.slice(Math.floor(labs.length * 0.2), Math.max(1, Math.ceil(labs.length * 0.75)));
  const med = k => { const s = kept.map(p => p[k]).sort((x, y) => x - y); return s[s.length >> 1]; };
  return [med(0), med(1), med(2)];
}
export function medianRgb(pixels) {
  return [0, 1, 2].map(k => { const s = pixels.map(p => p[k]).sort((x, y) => x - y); return s[s.length >> 1]; });
}

export const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
