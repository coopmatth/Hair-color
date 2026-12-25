// The formula engine. Given the hair now, the color wanted and a set of shades,
// it predicts what each possible blend would give and returns the closest one.
import { clamp, neutralAt } from './color.js';
import { shadeLab, tonePush, visibleTone, CHART_TONES } from './shades.js';

// Warmth uncovered when hair is lightened to each level, as Lab a/b:
// red at 3, orange at 5, yellow-orange at 7, yellow at 8, pale yellow at 10.
const UNDER = [null, [6, 2], [8, 3], [11, 6], [14, 10], [15, 16], [12, 21], [6, 23], [2, 18], [0, 13], [-1, 9]];
export const UNDER_NAMES = [null, 'dark red', 'dark red', 'red', 'red-orange', 'orange', 'orange-gold', 'yellow-orange', 'yellow', 'light yellow', 'pale yellow'];
export const CANCEL_NAMES = [null, 'green', 'green', 'green', 'blue-green', 'blue', 'blue-violet', 'blue-violet', 'violet', 'violet', 'pale violet'];
function underAt(level) {
  const l = clamp(level, 1, 10), i = Math.min(9, Math.floor(l)), t = l - i;
  return UNDER[i].map((v, k) => v + (UNDER[i + 1][k] - v) * t);
}
const exposure = lift => lift <= 0 ? 0 : clamp(0.26 + 0.15 * (lift - 1), 0.1, 0.75);

// Grams of color cream (before developer) by length, for medium thickness.
export const LENGTHS = { roots: ['Roots only', 30], short: ['Short', 40], chin: ['Chin', 60], shoulder: ['Shoulder', 90], long: ['Long', 120], extra: ['Very long', 180] };
export const THICK = { thin: ['Thin', 0.75], medium: ['Medium', 1], thick: ['Thick', 1.35] };
export const GREYS = { none: ['Under 30%', 0.1], some: ['30 to 50%', 0.4], most: ['Over 50%', 0.75] };
const NATURAL_SHARE = { none: 0, some: 1 / 3, most: 1 / 2 };

export const TYPES = {
  perm: { name: 'Permanent', ratio: 1 },
  demi: { name: 'Demi or toner', ratio: 2 },
  high: { name: 'High-lift', ratio: 2 },
  box: { name: 'Boxed kit', ratio: 1 }
};

// Boosters (codes starting 0) are concentrated. Cap follows Schwarzkopf's Igora Royal manual.
const boosterCap = level => level >= 7.75 ? 0.05 : level >= 5.75 ? 0.15 : 0.25;

export function chooseDeveloper({ lift, grey, texture, type }) {
  if (type === 'box') return { vol: null, reach: 1.5 };
  const fine = texture === 'fine';
  if (type === 'demi') return { vol: 10, reach: 0.25 };
  if (type === 'high') return { vol: 40, reach: 4 };
  if (lift <= 0.25) return grey === 'none' ? { vol: 10, reach: 0.5 } : { vol: 20, reach: 1 };
  if (lift <= 1.25 || (fine && lift <= 2.25)) return { vol: 20, reach: fine ? 2.25 : 1.25 };
  if (lift <= 2.25 || (fine && lift <= 3.25)) return { vol: 30, reach: fine ? 3.25 : 2.25 };
  return { vol: 40, reach: 3.25 };
}

// hair: { level, dev:[a,b] offset from neutral, colored:boolean, grey }
export function predict(hair, parts, developer) {
  let wl = 0, lv = 0, push = [0, 0];
  for (const { shade, w } of parts) {
    const p = tonePush(shade.tones, shade.strength);
    const k = shade.booster ? 3 : 1;
    push[0] += p[0] * w * k; push[1] += p[1] * w * k;
    if (!shade.booster) { wl += w; lv += w * shade.level; }
  }
  const dye = lv / wl;
  const reach = hair.colored ? 0 : developer.reach;
  const level = dye > hair.level ? Math.min(dye, hair.level + reach) : dye;
  const lift = level - hair.level;
  const g = { none: 0.05, some: 0.35, most: 0.7 }[hair.grey] ?? 0;
  const keep = lift >= 0 ? 0.5 : clamp(0.5 - 0.14 * -lift, 0.08, 0.5);
  const ex = exposure(lift) * (1 - g * 0.7), up = underAt(level), s = visibleTone(level);
  const n = neutralAt(level);
  return {
    level, dye, lift,
    lab: [n[0], n[1] + push[0] * s + hair.dev[0] * keep + up[0] * ex, n[2] + push[1] * s + hair.dev[1] * keep + up[1] * ex]
  };
}

export function miss(targetLevel, targetLab, result) {
  const dl = (result.level - targetLevel) * 9;
  return Math.hypot(dl, result.lab[1] - targetLab[1], result.lab[2] - targetLab[2]);
}
export const rating = d => d < 6 ? 'close' : d < 12 ? 'near' : d < 20 ? 'off' : 'far';

const isNatural = s => !s.booster && s.tones[0] === 'N';

// Opposite tones (ash with copper, violet with gold) cancel to mud, so they never share a bowl.
function clash(s, t) {
  const p = tonePush(s.tones, s.strength), q = tonePush(t.tones, t.strength), a = Math.hypot(...p), b = Math.hypot(...q);
  return a > 6 && b > 6 && (p[0] * q[0] + p[1] * q[1]) / (a * b) < -0.5;
}

// Search every blend of up to three shades in 5% steps (10% for three-way blends of a big shelf).
export function solve({ hair, target, shades, developer, maxParts = 3, naturalShare = NATURAL_SHARE[hair.grey] || 0 }) {
  const goal = shadeLab(target.level, target.tones || [target.tone]);
  const usable = shades.filter(s => s.booster || Math.abs(s.level - target.level) <= 2.01);
  const wanted = (target.tones || [target.tone])[0], carries = s => !s.booster && s.tones[0] === wanted;
  const haveWanted = usable.some(carries);
  const needNatural = naturalShare > 0 && usable.some(isNatural);
  let best = null;
  const consider = parts => {
    let nat = 0, boost = 0, lo = 99, hi = -99;
    for (const { shade, w } of parts) {
      if (isNatural(shade)) nat += w;
      if (shade.booster) boost += w; else { lo = Math.min(lo, shade.level); hi = Math.max(hi, shade.level); }
    }
    if (hi < 0 || hi - lo > 2.01 || boost > boosterCap(target.level) + 1e-9) return;
    if (needNatural && nat < naturalShare - 0.02) return;
    const r = predict(hair, parts, developer), d = miss(target.level, goal, r);
    const score = d + (parts.length - 1) * 1.8
      + (haveWanted && !parts.some(p => carries(p.shade)) ? 2.5 : 0); // use the shade that is already the wanted tone
    if (!best || score < best.score - 1e-9) best = { score, miss: d, parts, result: r };
  };
  const n = usable.length, step = n > 12 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    consider([{ shade: usable[i], w: 1 }]);
    if (maxParts < 2) continue;
    for (let j = i + 1; j < n; j++) {
      if (clash(usable[i], usable[j])) continue;
      for (let a = 1; a < 20; a++) consider([{ shade: usable[i], w: a / 20 }, { shade: usable[j], w: 1 - a / 20 }]);
      if (maxParts < 3) continue;
      for (let k = j + 1; k < n; k++) {
        if (clash(usable[i], usable[k]) || clash(usable[j], usable[k])) continue;
        for (let a = step; a < 20; a += step) for (let b = step; a + b < 20; b += step)
          consider([{ shade: usable[i], w: a / 20 }, { shade: usable[j], w: b / 20 }, { shade: usable[k], w: (20 - a - b) / 20 }]);
      }
    }
  }
  if (best) {
    best.parts = best.parts.slice().sort((p, q) => q.w - p.w);
    best.goal = goal;
    best.rating = rating(best.miss);
    best.missingNatural = naturalShare > 0 && !needNatural;
  }
  return best;
}

// Whole grams that still add up to the total.
export function toGrams(parts, total) {
  const raw = parts.map(p => p.w * total), out = raw.map(Math.floor);
  let left = Math.round(total) - out.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => out[i]++);
  return out;
}

// Decide the route first (deposit, lift with color, or lighten before color).
export function route({ hair, target, history, zone, texture }) {
  const lift = target.level - hair.level;
  if (history === 'henna') return { kind: 'stop' };
  const treated = history === 'colored' || history === 'lightened' || (history === 'roots' && zone !== 'roots');
  if (lift > 0.5 && treated) return { kind: 'lighten', why: 'treated', lift, treated };
  if (lift > 3.25) return { kind: 'lighten', why: 'far', lift, treated };
  const fill = treated && hair.level >= 7 && lift <= -3;
  return { kind: 'color', lift, treated, fill };
}

export function plan({ now, target, history = 'natural', zone = 'roots', grey = 'none', texture = 'medium', length = 'shoulder', thick = 'medium', bottles = [] }) {
  const n = neutralAt(now.level);
  let hair = { level: now.level, dev: [now.lab[1] - n[1], now.lab[2] - n[2]], grey };
  const path = route({ hair, target, history, zone, texture });
  if (path.kind === 'stop') return { path };
  hair.colored = path.treated;
  let lift = path.lift;
  if (path.kind === 'lighten') {
    const up = underAt(target.level);
    hair = { level: target.level, dev: up.map(v => v * 0.9), grey, colored: true };
    lift = 0;
  }
  const colorGrams = LENGTHS[length][1] * THICK[thick][1];
  const build = (shades, type, ratio, opts = {}) => {
    const dev = chooseDeveloper({ lift, grey, texture, type });
    if (path.kind === 'lighten' && type === 'perm') { dev.vol = 10; dev.reach = 0; }
    const s = solve({ hair, target, shades, developer: dev, maxParts: type === 'box' ? 1 : opts.maxParts || 3, naturalShare: type === 'box' ? 0 : undefined });
    if (!s) return null;
    const total = Math.round(colorGrams), grams = toGrams(s.parts, total);
    let sum = 0;
    const steps = s.parts.map((p, i) => ({ shade: p.shade, grams: grams[i], share: p.w, scale: (sum += grams[i]) })).filter(x => x.grams > 0);
    const devGrams = Math.round(total * ratio);
    return { ...s, type, ratio, developer: dev.vol, steps, colorGrams: total, devGrams, totalGrams: total + devGrams };
  };

  // FDA: never mix different hair dye products. So bottles only blend inside one line.
  const groups = new Map();
  for (const b of bottles) {
    const key = [(b.brand || '').trim().toLowerCase(), b.type, b.ratio].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }
  const mine = [...groups.values()].map(g => {
    const m = build(g, g[0].type, g[0].ratio);
    return m && { ...m, brand: g[0].brand || 'Unnamed brand' };
  }).filter(Boolean).sort((a, b) => a.score - b.score);

  const lv = clamp(Math.round(target.level), 1, 10);
  const generic = CHART_TONES.map(t => ({ level: lv, tones: [t], strength: 1, generic: true }));
  const ideal = build(generic, 'perm', 1);
  return { path, mine, ideal, underName: UNDER_NAMES[lv], cancelName: CANCEL_NAMES[lv], lift };
}
