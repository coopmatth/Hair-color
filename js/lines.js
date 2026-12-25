// Paul Mitchell lines: every shade, what its letters mean in that line, and the
// line's own mixing rules. Checked December 2026. Sources are in the README.
import { LEVEL_NAMES } from './shades.js';

// Letters shared by the lines. A line can override any of them.
const BASE = {
  N: ['Natural', ['N']], NN: ['Extra natural', ['N']], NA: ['Natural ash', ['N', 'A']], NG: ['Natural gold', ['N', 'G']],
  NW: ['Natural warm', ['N', 'G']], NC: ['Natural copper', ['N', 'C']], NR: ['Natural red', ['N', 'R']], NB: ['Neutral beige', ['N', 'BE']],
  A: ['Ash', ['A']], AA: ['Ash ash', ['A', 'A']], AB: ['Ash blue', ['A', 'BL']], P: ['Pearl', ['P']], PN: ['Pearl natural', ['P', 'N']], PA: ['Pearl ash', ['P', 'A']],
  G: ['Gold', ['G']], GB: ['Gold beige', ['G', 'BE']], GV: ['Gold violet', ['G', 'V']], C: ['Copper', ['C']], CH: ['Chocolate', ['BR']],
  R: ['Red', ['R']], RR: ['Red red', ['R', 'R']], RB: ['Red brown', ['R', 'BR']], RO: ['Red orange', ['R', 'C']], OR: ['Orange red', ['C', 'R']], RV: ['Red violet', ['R', 'V']],
  V: ['Violet', ['V']], VR: ['Violet red', ['V', 'R']], VG: ['Violet gold', ['V', 'G']], BV: ['Blue violet', ['BL', 'V']], SV: ['Silver violet', ['V', 'A']], MT: ['Matte', ['M']]
};
const list = s => s.trim().split(/\s+/);

export const LINES = {
  'pm-color': {
    name: 'The Color', full: 'Paul Mitchell The Color', kind: 'Permanent cream', type: 'perm', ratio: 1, dev: 'Cream or Clear Developer',
    letters: { NN: ['Neutral', ['N']], WB: ['Warm beige', ['BE', 'G']], CB: ['Cool beige', ['BE', 'P']], WC: ['Warm copper', ['C', 'G']], WM: ['Warm mahogany', ['MA', 'C']], CM: ['Cool mahogany', ['MA', 'V']],
      PN: ['Smoky natural', ['N', 'P']], P: ['Platinum', ['P']], RB: ['Red natural', ['R', 'N']], CNB: ['Cool natural blue', ['N', 'BL']] },
    codes: list(`10N 10NB 10WB 10A 10G 10CB 9N 9N+ 9NB 9A 9P 9CH+ 9CB 8N 8N+ 8NB 8WB 8A 8PN 8G 8WC 8CH+ 8CB 8R 8RO
      7N 7N+ 7NB 7NA 7WB 7A 7Ab 7P 7PN 7WC 7CH+ 7CB 7CNB+ 7OR 7RB 6N 6N+ 6NN 6NB 6WM 6WB 6A 6Ab 6PN 6G 6WC 6CH+ 6CM 6CB 6R 6RB 6RO 6RR 6RV 6CNB+
      5N 5N+ 5NN 5NB 5NA 5WM 5WB 5A 5Ab 5PN 5WC 5CH+ 5CM 5CB 5RB 5RO 5RR 5RV 5VR 5CNB+ 4N 4N+ 4NN 4WM 4A 4G 4CH+ 4CM 4R 4RB 4RV 4VR 4CNB+
      3N 3N+ 3NN 3NA 3A 3VR 3CNB+ 2N 2NN 1N 1A HLN HLA HLNB HLP HLG UTNB UTA UTN UTP UTS`),
    deposit: 20, time: (vol, kind) => kind === 'high' ? '45' : kind === 'toner' ? '10 to 20' : '35',
    grey: { none: 0, some: 1 / 3, most: 1 / 2, full: 1 / 2 }
  },
  'pm-xg': {
    name: 'Color XG', full: 'Paul Mitchell Color XG', kind: 'Permanent cream', type: 'perm', ratio: 1, dev: 'Cream Developer',
    letters: { NB: ['Natural brown', ['N', 'BR']], GB: ['Gold brown', ['G', 'BR']], BG: ['Brown gold', ['BR', 'G']], BA: ['Brown ash', ['BR', 'A']], CN: ['Cool natural', ['N', 'A']] },
    codes: list(`10N 10NB 10A 10AA 10P 10PN 10PA 10G 9N 9NN 9NB 9BG 9A 9P 9PN 9GB 9V 9VG 99NN 99NG 99CN 8N 8NN 8NB 8A 8AA 8PN 8PA 8G 8C 88NN 88BA 88CN
      7N 7NN 7NB 7MT 7BA 7BG 7A 7P 7PN 7G 7GB 7C 7R 7RB 7RO 7RV 7V 7VG 77NN 77NG 77C 77CN 6N 6NN 6NB 6MT 6BA 6BG 6A 6AA 6PN 6PA 6G 6GB 6C 6R 6RB 6RO 6RV 6V 66NN 66BA 66CN 66R
      5N 5NN 5NB 5BA 5A 5G 5R 5RB 5RO 5RV 5VG 5VR 55NN 55NG 55C 55CN 4N 4NN 4NB 4BA 4A 4AA 4PA 4G 4C 4RB 4RV 4V 44NN 44BA 44R 3N 3VR 33NN 2N 1N 1AA
      HLN HLA HLP HLPN HLPA UTN UTA UTP UTPN UTV 0/33 0/34 0/44 0/66 0/88`),
    deposit: 10, time: (vol, kind) => kind === 'toner' ? '5 to 15' : { 10: '25', 20: '35', 30: '45', 40: '45 to 55' }[vol],
    grey: { none: 0, some: 1 / 2, most: 3 / 4, full: 7 / 8 }, boosterCap: 1 / 9
  },
  'pm-demi': {
    name: 'The Demi', full: 'Paul Mitchell The Demi', kind: 'Demi-permanent liquid', type: 'demi', ratio: 1, dev: 'Processing Liquid', vol: 7,
    letters: { NB: ['Natural beige', ['N', 'BE']] },
    codes: list(`10NB 10N 10BV 10P 10PA 10AA 10A 10GV 10NC 10V 10SV 9NB 9N 9BV 9CH 9P 9PA 9A 9GB 9G 9OR 9R 9V 9MT 8NB 8N 8BV 8CH 8PA 8A 8GV 8V 8MT 8SV
      7NB 7N 7CH 7P 7PA 7GB 7NC 6NB 6N 6BV 6CH 6AA 6A 6GV 6G 6RB 6OR 6C 6R 6RR 6VR 6V 6MT 6SV 5NB 5N 5CH 4NB 4N 4CH 4RB 3N 3BV 3A 3G 3OR 3R 3VR 3V 1N 1AA`),
    time: () => '5 to 20', weakGrey: 'The Demi only blends a little grey. Paul Mitchell suggests level 6 or darker, mixed one level darker than you want.'
  },
  'pm-crema': {
    name: 'Crema XG', full: 'Paul Mitchell Crema XG', kind: 'Demi-permanent cream', type: 'demi', ratio: 1, dev: 'Cream Developer', vol: 10, like: 'pm-xg',
    codes: [], time: () => 'up to 20', weakGrey: 'Crema XG is made to blend up to 30% grey, not cover it.'
  },
  'pm-10': {
    name: 'The Color 10', full: 'Paul Mitchell The Color 10', kind: '10-minute permanent', type: 'perm', ratio: 1.5, dev: 'Cream Developer', deposit: 20, maxLift: 1.25,
    letters: {}, codes: list('10N 9N 9NW 9NA 8N 8NC 8NA 7N 7NW 7NA 7NG 6N 6NW 6NG 6NC 6NR 5N 5NW 5NA 5NG 4N 3N 3NA 1NA'),
    time: () => '10', grey: { none: 0, some: 0, most: 0, full: 0 }
  }
};
LINES['pm-crema'].letters = LINES['pm-xg'].letters;

const NUMBERS = { 0: 'N', 1: 'A', 2: 'M', 3: 'G', 4: 'R', 5: 'MA', 6: 'V', 7: 'BR', 8: 'P' };
const PURE = { '0/33': ['Gold intensifier', 'G'], '0/34': ['Orange intensifier', 'C'], '0/44': ['Red intensifier', 'R'], '0/66': ['Violet intensifier', 'V'], '0/88': ['Blue intensifier', 'BL'] };

// Read a code the way one Paul Mitchell line prints it.
export function parseLine(raw, line) {
  const L = LINES[line];
  let t = String(raw || '').toUpperCase().replace(/\s+/g, '');
  if (!L || !t) return null;
  if (/^\d0[RV]$/.test(t) && t !== '10V' && t !== '10R') t = t[0] + 'O' + t[2]; // 60R is 6OR misread
  const word = k => L.letters[k] || BASE[k];
  const done = (level, k, extra = {}) => {
    const w = word(k);
    if (!w) return null;
    const twice = w[1].length > 1 && w[1][0] === w[1][1];
    const code = t.replace(/^(\d+)AB$/, '$1Ab');
    return { line, code, level, tones: w[1], strength: twice ? 1.35 : 1, booster: false, unsure: false, name: `${LEVEL_NAMES[level]}, ${w[0].toLowerCase()}`, known: codes(line).has(code), ...extra };
  };
  if (PURE[t] || (line === 'pm-xg' && PURE['0/' + t])) {
    const code = PURE[t] ? t : '0/' + t, [name, tone] = PURE[code];
    return { line, code, level: 0, tones: [tone], strength: 1, booster: true, unsure: false, name, known: codes(line).has(code) };
  }
  let m = t.match(/^(HL|UT)([A-Z]{1,2})$/);
  if (m) {
    const kind = m[1] === 'HL' ? 'high' : 'toner', k = m[2] === 'S' ? 'SV' : m[2], w = word(k);
    return w && done(10, k, { kind, strength: 0.8, name: `${kind === 'high' ? 'Highlift' : 'Ultra toner'} ${w[0].toLowerCase()}` });
  }
  m = t.match(/^(\d{1,2})([A-Z]{1,3})(\+?)$/);
  if (m) {
    const twice = m[1].length === 2 && m[1][0] === m[1][1] && m[1] !== '11', level = twice ? +m[1][0] : +m[1];
    if (level < 1 || level > 10) return null;
    // CoverSmart shades double the level (66NN). Doubled reds and coppers are just more intense.
    const cover = !!m[3] || (twice && /^(NN|NG|CN|BA)$/.test(m[2]));
    const r = done(level, m[2], { cover });
    if (r && twice && !cover) r.strength *= 1.35;
    if (r && cover) r.name += ', grey coverage';
    return r;
  }
  m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (m && line !== 'pm-color') {
    const twice = m[1].length === 2 && m[1][0] === m[1][1] && m[1] !== '11', level = twice ? +m[1][0] : +m[1];
    if (level < 1 || level > 10) return null;
    const tones = m[2] === '34' ? ['C'] : [...new Set(m[2])].map(d => NUMBERS[d]);
    if (tones.some(x => !x)) return null;
    return { line, code: t, level, tones, strength: 1, booster: false, unsure: false, name: LEVEL_NAMES[level], known: false };
  }
  return null;
}

const cache = {};
const codes = line => cache[line + '#'] ||= new Set(LINES[LINES[line].like || line].codes.filter(c => !LINES[line].like || !/^(HL|UT|0\/)|^(\d)\2/.test(c)));
export function catalog(line) {
  return cache[line] ||= [...codes(line)].map(c => ({ ...parseLine(c, line), brand: LINES[line].full, type: LINES[line].type, ratio: LINES[line].ratio }));
}

export function findLine(text) {
  const t = text.replace(/\s+/g, ' ');
  if (/crema/i.test(t)) return 'pm-crema';
  if (/the ?demi\b|processing liquid/i.test(t)) return 'pm-demi';
  if (/color ?xg|cover ?smart|dye ?smart/i.test(t)) return 'pm-xg';
  if (/color ?10\b|(ten|10)[- ]minute/i.test(t)) return 'pm-10';
  if (/paul ?mitch|mitchell/i.test(t)) return 'pm-color';
  return null;
}
// Codes from label text, keeping only ones this line can print. Real chart shades come first.
export function findLineCodes(text, line) {
  const seen = new Map();
  const t = '  ' + text.replace(/([A-Z])([a-z])(?![a-z])/g, (m, a, b) => a === b.toUpperCase() ? a : m).toUpperCase().replace(/\n/g, '   ') + '  ';
  for (const m of t.matchAll(/(?<![A-Z\d.\/])((?:\d{1,2}|[IL]0|1O) ?[A-Z]{1,3} ?\+?|(?:HL|UT)[A-Z]{1,2}|\d{1,2}\/\d{1,2})(?![A-Z\d])/g)) {
    const c = m[1].replace(/ /g, '').replace(/^[IL]0|^1O/, '10');
    if (/^\d+(ML|OZ|FL|G|MIN|VOL|US)$/.test(c) && m[1].includes(' ')) continue;
    const p = parseLine(c, line) || parseLine(c.replace(/^(\d+)I/, '$1'), line);
    if (!p || (/^\d+(ML|OZ|FL)$/.test(c))) continue;
    seen.set(p.code, (seen.get(p.code) || 0) + (p.known ? 3 : 0.5) + (/^\d+G$/.test(c) && /ML|OZ/.test(t.slice(m.index - 8, m.index + 12)) ? -3 : 0));
    // The small plus is easy to miss, so offer it when that shade exists.
    if (codes(line).has(p.code + '+') && !seen.has(p.code + '+')) seen.set(p.code + '+', 0.1);
  }
  // A thin 7 often reads as a slash.
  for (const m of t.matchAll(/(?<![A-Z\d.\/])\/([A-Z]{1,3}\+?)(?![A-Z\d])/g)) {
    const p = parseLine('7' + m[1], line);
    if (p?.known) seen.set(p.code, (seen.get(p.code) || 0) + 1);
  }
  return [...seen].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 5);
}
