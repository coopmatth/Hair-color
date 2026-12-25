// Tones, brand numbering systems, and reading a shade code such as 7/43, 6N or 8-1.
import { clamp, neutralAt, levelFromL } from './color.js';

export const LEVEL_NAMES = [null, 'Black', 'Very dark brown', 'Dark brown', 'Medium brown', 'Light brown',
  'Dark blonde', 'Medium blonde', 'Light blonde', 'Very light blonde', 'Lightest blonde'];

// push = how far a full-strength shade moves neutral hair on Lab's a (green to red)
// and b (blue to yellow) axes.
export const TONES = {
  N:  { name: 'Natural',   push: [0, 0] },
  A:  { name: 'Ash',       push: [-6, -12] },
  P:  { name: 'Pearl',     push: [2, -11] },
  V:  { name: 'Violet',    push: [9, -16] },
  M:  { name: 'Matte',     push: [-13, 2] },
  BL: { name: 'Blue',      push: [-2, -18] },
  BE: { name: 'Beige',     push: [2, 5] },
  G:  { name: 'Gold',      push: [1, 14] },
  C:  { name: 'Copper',    push: [13, 15] },
  R:  { name: 'Red',       push: [22, 6] },
  MA: { name: 'Mahogany',  push: [13, -3] },
  BR: { name: 'Chocolate', push: [5, 3] }
};
export const CHART_TONES = ['A', 'P', 'V', 'M', 'N', 'BE', 'G', 'BR', 'C', 'R', 'MA'];

// Dark hair shows less tone than mid-level hair, and pale hair holds a little less.
const VISIBLE = [null, 0.3, 0.38, 0.5, 0.65, 0.8, 1, 1, 1, 0.9, 0.75];
export function visibleTone(level) {
  const l = clamp(level, 1, 10), i = Math.min(9, Math.floor(l));
  return VISIBLE[i] + (VISIBLE[i + 1] - VISIBLE[i]) * (l - i);
}

export const SYSTEMS = {
  letters:     { name: 'Letters (6N, 7RC)', sample: '6N', sep: '' },
  wella:       { name: 'Wella', sample: '7/43', sep: '/', digits: { 1: 'A', 2: 'M', 3: 'G', 4: 'R', 5: 'MA', 6: 'V', 7: 'BR', 8: 'P', 9: 'P' } },
  schwarzkopf: { name: 'Schwarzkopf', sample: '7-77', sep: '-', digits: { 1: 'P', 2: 'A', 3: 'M', 4: 'BE', 5: 'G', 6: 'BR', 7: 'C', 8: 'R', 9: 'V' } },
  intl:        { name: "L'Oréal and most others", sample: '6.34', sep: '.', digits: { 1: 'A', 2: 'P', 3: 'G', 4: 'C', 5: 'MA', 6: 'R', 7: 'M', 8: 'P', 9: 'A' } },
  pravana:     { name: 'Pravana', sample: '7.4', sep: '.', digits: { 1: 'A', 2: 'P', 3: 'G', 4: 'C', 5: 'MA', 6: 'R', 7: 'V' } }
};

// Letter codes. Ones marked unsure mean different things in different brands.
const LETTERS = {
  N: ['N'], NN: ['N'], NA: ['N', 'A'], AN: ['A', 'N'], NB: ['N', 'BE'], NG: ['N', 'G'], GN: ['G', 'N'], NW: ['N', 'G'], WN: ['G', 'N'],
  A: ['A'], AA: ['A', 'A'], AB: ['A', 'BL'], AV: ['A', 'V'], VA: ['V', 'A'], CA: ['A'],
  P: ['P'], I: ['P'], T: ['P'], V: ['V'], VV: ['V', 'V'], VB: ['V', 'BL'], BV: ['BL', 'V'], VR: ['V', 'R'], RV: ['R', 'V'],
  G: ['G'], GG: ['G', 'G'], GB: ['G', 'BE'], BG: ['BE', 'G'], GC: ['G', 'C'], CG: ['C', 'G'], W: ['G'], WG: ['G', 'G'],
  C: ['C'], CC: ['C', 'C'], CR: ['C', 'R'], RC: ['R', 'C'], RO: ['R', 'C'], CB: ['C', 'BR'], BC: ['BR', 'C'],
  R: ['R'], RR: ['R', 'R'], RB: ['R', 'BR'], BR: ['BR', 'R'],
  B: ['BE'], BB: ['BE', 'BE'], MA: ['MA'], M: ['BR'], MM: ['BR', 'BR'], CH: ['BR'], GR: ['M'], NM: ['N', 'M']
};
const UNSURE = new Set(['B', 'BB', 'M', 'MM', 'T', 'BR', 'CA']);

const BRANDS = [
  [/koleston|illumina|color ?touch|wella|welloxon|colorcharm|color charm/i, 'wella', 'Wella'],
  [/igora|schwarz|vibrance/i, 'schwarzkopf', 'Schwarzkopf Igora'],
  [/majirel|inoa|dia ?light|dia ?richesse|l.?or[eé]al|excellence|preference/i, 'intl', "L'Oréal"],
  [/pravana|chromasilk/i, 'pravana', 'Pravana'],
  [/redken|shades ?eq|color ?gels|fusion/i, 'letters', 'Redken'],
  [/matrix|socolor/i, 'letters', 'Matrix'], [/joico|lumishine/i, 'letters', 'Joico'],
  [/goldwell|topchic|colorance/i, 'letters', 'Goldwell'], [/paul ?mitchell/i, 'letters', 'Paul Mitchell'],
  [/kenra/i, 'letters', 'Kenra'], [/\bion\b/i, 'letters', 'Ion'], [/clairol|nice.?n.?easy/i, 'letters', 'Clairol'],
  [/age ?beautiful/i, 'letters', 'AgeBeautiful'], [/garnier|nutrisse|olia/i, 'intl', 'Garnier'], [/revlon/i, 'intl', 'Revlon']
];
export function findBrand(text) {
  for (const [re, system, brand] of BRANDS) if (re.test(text)) return { system, brand };
  return null;
}

// Returns { level, tones, strength, booster, unsure, code } or null.
export function parseCode(raw, system = 'letters') {
  const text = String(raw || '').trim().toUpperCase().replace(/\s+/g, '').replace(',', '.');
  let m = text.match(/^(\d{1,2})(?:[.]5)?([A-Z]{1,2})\d?$/);
  if (m) {
    const level = +m[1], tones = LETTERS[m[2]];
    if (!tones || level > 12) return null;
    return finish(level, tones, tones.length > 1 && tones[0] === tones[1] ? 1.35 : 1, UNSURE.has(m[2]), raw);
  }
  m = text.match(/^(\d{1,2})[\/.\-](\d{1,3})$/);
  if (m) {
    const sys = SYSTEMS[system]?.digits ? SYSTEMS[system] : SYSTEMS.intl;
    let head = m[1], strength = 1;
    if (head.length === 2 && head[0] === head[1] && head !== '11') { head = head[0]; strength = 1.35; } // 77/44 = intense
    const level = +head;
    if (level > 12) return null;
    let d = m[2];
    if (/^0+$/.test(d)) return finish(level, ['N'], 1, false, raw);
    if (d[0] === '0') { strength *= 0.4; d = d.slice(1); }       // 9/03 = natural with a little gold
    d = d.replace(/0/g, '');
    const tones = [...d].slice(0, 2).map(c => sys.digits[c]);
    if (!tones.length || tones.some(t => !t)) return null;
    if (tones.length > 1 && tones[0] === tones[1]) strength *= 1.35;
    return finish(level, tones, strength, false, raw);
  }
  m = text.match(/^(\d{1,2})$/);
  if (m && +m[1] >= 1 && +m[1] <= 10) return finish(+m[1], ['N'], 1, true, raw);
  return null;
}
function finish(level, tones, strength, unsure, raw) {
  return { level: Math.min(level, 10), highLift: level > 10, booster: level === 0, tones, strength, unsure, code: String(raw).trim().toUpperCase() };
}

// Pull likely shade codes out of label text, best guesses first. A code read more than
// once ranks higher. Common misreads (a slash as 1, a stray I, 10V as 10Vv) are repaired.
export function findCodes(text) {
  const found = new Map();
  const add = (c, w) => found.set(c, (found.get(c) || 0) + w);
  const t = '  ' + text.replace(/([A-Z])([a-z])(?![a-z])/g, (m, a, b) => a === b.toUpperCase() ? a : m)
    .toUpperCase().replace(/\|/g, '/').replace(/\n/g, '   ') + '  ';
  const size = (i, len) => /\bM[L1I]\W*$|\d\s*ML?\W*$/.test(t.slice(Math.max(0, i - 6), i)) ||
    /^[\s.,]{0,3}(ML|FL|F1|OZ|0Z|OY|GR?\b|%|VOL|MIN|US\b)/.test(t.slice(i + len));
  for (const m of t.matchAll(/(?<![\d.,\/-])(\d{1,2}) ?([\/.,-]) ?(\d{1,3})(?![\d\/-])/g)) {
    if (size(m.index, m[0].length)) continue;
    const code = m[1] + (m[2] === ',' ? '.' : m[2]) + m[3];
    if (parseCode(code, 'intl') || parseCode(code, 'wella')) add(code, m[2] === '/' ? 3 : 2.5);
  }
  for (const m of t.matchAll(/(?<![\w.,\/-])([1-9]|10)[1I](\d{1,2})(?![\w.,\/-])/g))
    if (!size(m.index, m[0].length) && parseCode(`${m[1]}/${m[2]}`, 'wella')) add(`${m[1]}/${m[2]}`, 0.8);
  for (const m of t.matchAll(/(?<![A-Z\d.\/-])([1-9]|1[0O]|[IL]0|1[12]) ?I?([A-Z]{1,2})(?![A-Z])/g)) {
    if (size(m.index, m[0].length) || (m[2] === 'G' && m[0].includes(' ')) || ['ML', 'OZ', 'FL'].includes(m[2])) continue;
    const code = m[1].replace(/[IL]/, '1').replace('O', '0') + m[2];
    if (parseCode(code)) add(code, m[0].includes(' ') ? 1.2 : 2.8);
  }
  return [...found].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 5);
}

export function tonePush(tones, strength = 1) {
  if (tones.length === 1) return TONES[tones[0]].push.map(v => v * strength);
  const [p, q] = tones.map(t => TONES[t].push);
  return [0, 1].map(k => (p[k] * 0.67 + q[k] * 0.33) * strength);
}
export function shadeLab(level, tones = ['N'], strength = 1) {
  const n = neutralAt(level), p = tonePush(tones, strength), s = visibleTone(level);
  return [n[0], n[1] + p[0] * s, n[2] + p[1] * s];
}
export const toneName = tones => tones.length > 1 && tones[0] !== tones[1]
  ? `${TONES[tones[0]].name} ${TONES[tones[1]].name.toLowerCase()}` : TONES[tones[0]].name;

export function codeFor(system, level, tone) {
  const s = SYSTEMS[system];
  if (tone === 'N') return s.digits ? `${level}${s.sep}0` : `${level}N`;
  if (!s.digits) return level + ({ BE: 'B', BR: 'CH', BL: 'BV', M: 'GR', MA: 'RV' }[tone] || tone);
  if (system === 'wella' && tone === 'C') return `${level}/43`;
  const d = Object.entries(s.digits).find(([, t]) => t === tone);
  return d ? `${level}${s.sep}${d[0]}` : null;
}

// Name a measured hair color: level in half steps plus the closest tone.
export function describe(lab) {
  const exact = levelFromL(lab[0]);
  const level = Math.round(exact * 2) / 2;
  const n = neutralAt(exact), s = visibleTone(exact);
  const dev = [(lab[1] - n[1]) / s, (lab[2] - n[2]) / s], mag = Math.hypot(...dev);
  let tone = 'N';
  if (mag > 5) {
    let best = -Infinity;
    for (const [k, t] of Object.entries(TONES)) {
      const m = Math.hypot(...t.push);
      if (!m) continue;
      const cos = (dev[0] * t.push[0] + dev[1] * t.push[1]) / (mag * m);
      const score = cos - Math.abs(mag - m) / 80;
      if (score > best) { best = score; tone = k; }
    }
    if (mag < 0.55 * Math.hypot(...TONES[tone].push)) tone = 'N'; // only a hint of it
  }
  return { level, exact, tone, vivid: mag > 42, lab };
}
