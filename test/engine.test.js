import test from 'node:test';
import assert from 'node:assert/strict';
import { rgbToLab, labToRgb, labToHex, whiteGains, readPixels, neutralAt } from '../js/color.js';
import { parseCode, findCodes, findBrand, describe, shadeLab, SYSTEMS, codeFor } from '../js/shades.js';
import { plan, solve, toGrams, predict } from '../js/engine.js';

const hair = (level, tone = 'N') => ({ level, lab: shadeLab(level, [tone]) });
const bottle = (code, system = 'letters', extra = {}) => ({ ...parseCode(code, system), brand: 'Test', type: 'perm', ratio: 1, ...extra });
const share = (m, tone) => m.steps.filter(s => s.shade.tones[0] === tone).reduce((a, s) => a + s.share, 0);

test('Lab round trip', () => {
  for (const c of [[10, 10, 10], [120, 80, 50], [240, 220, 180]])
    labToRgb(rgbToLab(c)).forEach((v, i) => assert.ok(Math.abs(v - c[i]) <= 1));
});

test('every chart color reads back as its own level and tone family', () => {
  for (let l = 3; l <= 10; l++) for (const t of ['N', 'A', 'G', 'C', 'R', 'V']) {
    const d = describe(shadeLab(l, [t]));
    assert.equal(d.level, l, `level ${l}${t}`);
    if (l >= 5) assert.equal(d.tone, t, `tone ${l}${t} read as ${d.tone}`);
  }
});

test('white balance undoes a warm lamp', () => {
  const cast = [1, 0.8, 0.55], lin = v => ((v / 255 + 0.055) / 1.055) ** 2.4, gam = v => 255 * (1.055 * v ** (1 / 2.4) - 0.055);
  const light = c => c.map((v, i) => Math.round(gam(lin(v) * cast[i] * 0.8)));
  const real = labToRgb(shadeLab(7, ['A'])), white = [237, 237, 237];
  const { gains, clipped } = whiteGains(light(white));
  assert.equal(clipped, false);
  const fixed = describe(readPixels(Array(50).fill(light(real)), gains));
  assert.equal(fixed.level, 7);
  assert.equal(fixed.tone, 'A');
  assert.notEqual(describe(readPixels(Array(50).fill(light(real)))).tone, 'A');
});

test('the same digit means different tones by brand', () => {
  assert.deepEqual(parseCode('7-7', 'schwarzkopf').tones, ['C']);
  assert.deepEqual(parseCode('7/7', 'wella').tones, ['BR']);
  assert.deepEqual(parseCode('7.4', 'intl').tones, ['C']);
  assert.deepEqual(parseCode('7/4', 'wella').tones, ['R']);
  assert.deepEqual(parseCode('7.7', 'pravana').tones, ['V']);
});

test('code formats', () => {
  assert.equal(parseCode('77/44', 'wella').level, 7);
  assert.ok(parseCode('77/44', 'wella').strength > 1.3);
  assert.ok(parseCode('9/03', 'wella').strength < 0.5);
  assert.equal(parseCode('10N').level, 10);
  assert.equal(parseCode('0/11', 'wella').booster, true);
  assert.equal(parseCode('12/0', 'wella').highLift, true);
  assert.equal(parseCode('hello'), null);
  for (const s of Object.keys(SYSTEMS)) for (const t of ['N', 'A', 'G', 'R', 'V']) {
    const c = codeFor(s, 7, t);
    if (c) assert.equal(parseCode(c, s).tones[0], t, `${s} ${c}`);
  }
});

test('finds codes in label text and ignores sizes', () => {
  const t = 'WELLA KOLESTON PERFECT\n7/43 Medium Blonde Red Gold\n60 ml 2.0 fl. oz 6% 20 vol';
  assert.deepEqual(findCodes(t), ['7/43']);
  assert.equal(findBrand(t).system, 'wella');
  assert.ok(findCodes('ion Permanent 6N Dark Blonde 2.05 FL OZ').includes('6N'));
  assert.deepEqual(findCodes('NET 60 G 57 ML'), []);
});

test('textbook: level 5 to 8 neutral needs violet at level 8', () => {
  const p = plan({ now: hair(5), target: { level: 8, tone: 'N' }, bottles: [bottle('8N'), bottle('8V'), bottle('8G')] });
  const m = p.mine[0];
  assert.equal(m.developer, 40);
  assert.ok(share(m, 'V') >= 0.2, 'violet ' + share(m, 'V'));
  assert.equal(share(m, 'G'), 0);
});

test('textbook: fine hair uses a lower developer', () => {
  assert.equal(plan({ now: hair(5), target: { level: 8, tone: 'N' }, texture: 'fine', bottles: [bottle('8N')] }).mine[0].developer, 30);
  assert.equal(plan({ now: hair(5), target: { level: 7, tone: 'C' }, texture: 'fine', bottles: [bottle('7C')] }).mine[0].developer, 20);
});

test('textbook: level 5 to 7 copper mixes natural and copper', () => {
  const m = plan({ now: hair(5), target: { level: 7, tone: 'C' }, bottles: [bottle('7N'), bottle('7C'), bottle('7A')] }).mine[0];
  assert.ok(share(m, 'C') >= 0.5);
  assert.equal(share(m, 'A'), 0);
});

test('brassy hair gets ash, not gold', () => {
  const m = plan({ now: hair(7, 'C'), target: { level: 7, tone: 'N' }, history: 'colored', bottles: [bottle('7N'), bottle('7A'), bottle('7G')] }).mine[0];
  assert.ok(share(m, 'A') > 0.2);
  assert.equal(share(m, 'G'), 0);
  assert.equal(m.developer, 10);
});

test('grey rules: one third, then half natural, with 20 volume', () => {
  const b = [bottle('6N'), bottle('6R'), bottle('6C')];
  const some = plan({ now: hair(6), target: { level: 6, tone: 'R' }, grey: 'some', bottles: b }).mine[0];
  const most = plan({ now: hair(6), target: { level: 6, tone: 'R' }, grey: 'most', bottles: b }).mine[0];
  assert.ok(share(some, 'N') >= 0.33 - 0.03);
  assert.ok(share(most, 'N') >= 0.5);
  assert.equal(most.developer, 20);
});

test('color does not lift color, and big lifts need lightener', () => {
  assert.equal(plan({ now: hair(4), target: { level: 7, tone: 'N' }, history: 'colored' }).path.kind, 'lighten');
  assert.equal(plan({ now: hair(3), target: { level: 9, tone: 'P' } }).path.kind, 'lighten');
  assert.equal(plan({ now: hair(4), target: { level: 6, tone: 'N' }, history: 'roots', zone: 'roots' }).path.kind, 'color');
  assert.equal(plan({ now: hair(4), target: { level: 6, tone: 'N' }, history: 'roots', zone: 'lengths' }).path.kind, 'lighten');
  assert.equal(plan({ now: hair(4), target: { level: 4, tone: 'N' }, history: 'henna' }).path.kind, 'stop');
});

test('never blends across brands or types', () => {
  const p = plan({ now: hair(6), target: { level: 6, tone: 'N' }, bottles: [bottle('6A', 'letters', { brand: 'X' }), bottle('6G', 'letters', { brand: 'Y' }), bottle('6N', 'letters', { brand: 'X', type: 'demi', ratio: 2 })] });
  for (const m of p.mine) assert.equal(new Set(m.steps.map(s => s.shade.brand + s.shade.type)).size, 1);
});

test('boosters stay under the cap and never stand alone', () => {
  const p = plan({ now: hair(6, 'C'), target: { level: 6, tone: 'N' }, bottles: [bottle('6/0', 'wella'), bottle('0/11', 'wella')] });
  const b = p.mine[0].steps.filter(s => s.shade.booster).reduce((a, s) => a + s.share, 0);
  assert.ok(b > 0 && b <= 0.151);
  assert.equal(plan({ now: hair(6), target: { level: 6, tone: 'A' }, bottles: [bottle('0/11', 'wella')] }).mine.length, 0);
});

test('grams add up', () => {
  const m = plan({ now: hair(5), target: { level: 6, tone: 'BE' }, length: 'long', thick: 'thick', bottles: [bottle('6N'), bottle('6G'), bottle('6A')] }).mine[0];
  assert.equal(m.steps.reduce((a, s) => a + s.grams, 0), m.colorGrams);
  assert.equal(m.steps.at(-1).scale, m.colorGrams);
  assert.deepEqual(toGrams([{ w: 1 / 3 }, { w: 1 / 3 }, { w: 1 / 3 }], 40).reduce((a, b) => a + b), 40);
});

test('a full generic chart gets close to every reachable color', () => {
  let bad = [];
  for (let from = 4; from <= 9; from++) for (let to = 3; to <= 9; to++) for (const tone of ['N', 'A', 'G', 'C', 'R', 'BE']) {
    const p = plan({ now: hair(from), target: { level: to, tone } });
    if (p.path.kind === 'color' && p.ideal.miss > 9) bad.push(`${from}>${to}${tone} ${p.ideal.miss.toFixed(1)}`);
  }
  console.log('hard targets:', bad.join(', ') || 'none');
  assert.ok(bad.length < 12, bad.join(', '));
});

test('repairs common label misreads', () => {
  assert.deepEqual(findCodes('KOLESTON 7143'), ['7/43']);
  assert.deepEqual(findCodes('10Vv 60 ml 2.01. oz.'), ['10V']);
  assert.deepEqual(findCodes('ion Permanent Creme\n6IN\n60 ml 2.0 fl. oz.'), ['6N']);
});

import { LINES, catalog, parseLine, findLine, findLineCodes } from '../js/lines.js';
const pm = (line, ...codes) => codes.map(c => ({ ...catalog(line).find(s => s.code === c), line }));

test('Paul Mitchell: every shade on every chart is understood', () => {
  for (const [k, L] of Object.entries(LINES)) {
    for (const c of L.codes) { const p = parseLine(c, k); assert.ok(p && p.known, `${k} ${c}`); assert.equal(p.code, c); }
    assert.equal(new Set(L.codes).size, L.codes.length, k + ' has a duplicate');
  }
  assert.ok(catalog('pm-crema').length > 40);
});
test('Paul Mitchell: letters mean what each line says', () => {
  assert.deepEqual(parseLine('6NB', 'pm-color').tones, ['N', 'BE']);
  assert.deepEqual(parseLine('6NB', 'pm-xg').tones, ['N', 'BR']);
  assert.deepEqual(parseLine('6/34', 'pm-xg').tones, ['C']);
  assert.equal(parseLine('66NN', 'pm-xg').cover, true);
  assert.ok(!parseLine('66R', 'pm-xg').cover);
  assert.equal(parseLine('5N+', 'pm-color').cover, true);
  assert.equal(parseLine('60R', 'pm-demi').code, '6OR');
  assert.equal(parseLine('6AB', 'pm-color').code, '6Ab');
});
test('Paul Mitchell: labels', () => {
  assert.equal(findLine('PAUL MITCHELL the color XG permanent'), 'pm-xg');
  assert.equal(findLine('Paul Mitchell the demi'), 'pm-demi');
  assert.equal(findLine('PAUL MITCHELL the color'), 'pm-color');
  assert.equal(findLineCodes('PAUL MITCHELL\nthe color\n6WB\n3 fl. oz. 90 ml', 'pm-color')[0], '6WB');
  assert.deepEqual(findLineCodes('5N\n3 oz 90 ML', 'pm-color').slice(0, 2), ['5N', '5N+']);
});
test('Paul Mitchell: developer, ratio and time by line', () => {
  const go = (line, codes, from, to, tone, extra = {}) => plan({ now: hair(from), target: { level: to, tone }, bottles: pm(line, ...codes), ...extra }).mine[0];
  let m = go('pm-xg', ['6N', '6A'], 6, 6, 'N'); assert.deepEqual([m.developer, m.minutes, m.ratio], [10, '25', 1]);
  m = go('pm-xg', ['7N', '7A', '7NB'], 5, 7, 'N'); assert.deepEqual([m.developer, m.minutes], [20, '35']);
  m = go('pm-xg', ['8N', '8A'], 5, 8, 'N'); assert.deepEqual([m.developer, m.minutes], [30, '45']);
  m = go('pm-color', ['6N'], 6, 6, 'N'); assert.deepEqual([m.developer, m.minutes], [20, '35']);
  m = go('pm-demi', ['6N', '6A'], 6, 6, 'A'); assert.deepEqual([m.developer, m.devName, m.ratio], [7, 'Processing Liquid', 1]);
  m = go('pm-10', ['5N', '5NW'], 5, 5, 'N'); assert.deepEqual([m.ratio, m.minutes], [1.5, '10']);
});
test('Paul Mitchell XG grey table: half, three quarters, seven eighths natural', () => {
  for (const [grey, min] of [['some', 0.5], ['most', 0.75], ['full', 0.875]]) {
    const m = plan({ now: hair(6), target: { level: 6, tone: 'R' }, grey, bottles: pm('pm-xg', '6N', '6R', '6RO') }).mine[0];
    assert.ok(share(m, 'N') >= min - 0.03, grey + ' ' + share(m, 'N'));
    assert.equal(m.developer, 20);
  }
});
test('Paul Mitchell: heavy grey picks the plus series, and lines stay apart', () => {
  const p = plan({ now: hair(5), target: { level: 5, tone: 'N' }, grey: 'full', bottles: [...pm('pm-color', '5N', '5N+'), ...pm('pm-xg', '5NN')] });
  assert.ok(p.mine.find(m => m.line === 'pm-color').steps[0].shade.cover);
  for (const m of p.mine) assert.equal(new Set(m.steps.map(s => s.shade.line)).size, 1);
});
test('Paul Mitchell: buy list uses real shades', () => {
  for (const line of ['pm-color', 'pm-xg', 'pm-demi']) for (const [l, t] of [[6, 'N'], [7, 'BE'], [9, 'P'], [4, 'BR'], [6, 'R']]) {
    const p = plan({ now: hair(l), target: { level: l, tone: t }, buy: line });
    for (const s of p.ideal.steps) assert.ok(s.shade.known, line);
    console.log(line, l + t, p.ideal.steps.map(s => s.shade.code + ' ' + s.grams).join(' + '), p.ideal.rating);
  }
});
test('Paul Mitchell: a 7 read as a slash is repaired', () => assert.equal(findLineCodes('the color XG\n/RB\n90 ml', 'pm-xg')[0], '7RB'));
test('no token dabs of color', () => {
  for (const grey of ['none', 'some', 'most', 'full']) for (const tone of ['N', 'BE', 'R', 'A']) {
    const p = plan({ now: hair(5), target: { level: 7, tone }, grey, bottles: pm('pm-color', '6N', '6N+', '6A', '7N', '7NB', '7A', '7WB', '7RB') });
    for (const s of p.mine[0].steps) assert.ok(s.share >= 0.099);
  }
});
