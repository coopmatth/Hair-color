import { labToHex, readPixels, medianRgb, whiteGains, distance, clamp } from './color.js';
import { LEVEL_NAMES, TONES, CHART_TONES, SYSTEMS, shadeLab, describe, parseCode, findCodes, findBrand, toneName, codeFor } from './shades.js';
import { plan, LENGTHS, THICK, GREYS, TYPES } from './engine.js';
import { LINES, catalog, parseLine, findLine, findLineCodes } from './lines.js';
import { loadPhoto, PhotoPad } from './photo.js';
import { readLabel, readAround } from './ocr.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const screen = $('#screen'), sheet = $('#sheet');
const ZONES = { roots: 'Roots', lengths: 'Lengths', ends: 'Ends' };
const HISTORY = { natural: 'Never colored', roots: 'Roots grown out, rest colored', colored: 'Colored all over', lightened: 'Bleached', henna: 'Henna or metallic dye' };
const RATIOS = { 1: '1 : 1', 1.5: '1 : 1.5', 2: '1 : 2' };

// ---- Saved on this phone only. Photos are never saved or sent. ----
const KEY = 'hair-color-1';
const fresh = { tab: 'hair', zones: {}, zone: 'roots', target: null, history: 'natural', grey: 'none', texture: 'medium', length: 'shoulder', thick: 'medium', bottles: [], saved: [], units: 'g', system: 'letters', buy: 'pm-color', shelfLine: 'pm-color' };
let S = { ...fresh };
try { S = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

let hairPhoto = null, wantPhoto = null;   // { canvas, placed, active }
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---- Small builders ----
const lv = l => Number.isInteger(l) ? String(l) : l.toFixed(1);
const levelName = l => LEVEL_NAMES[clamp(Math.round(l), 1, 10)];
const tress = lab => `<canvas class="tress" data-c="${labToHex(lab)}" aria-hidden="true"></canvas>`;
const pick = (name, legend, options, value) => `<fieldset class="pick"><legend>${legend}</legend>${Object.entries(options).map(([k, v]) =>
  `<button type="button" data-do="set" data-name="${name}" data-value="${k}" aria-pressed="${String(value) === k}">${Array.isArray(v) ? v[0] : v}</button>`).join('')}</fieldset>`;
const options = (obj, value) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${String(value) === k ? 'selected' : ''}>${esc(v.name || v)}</option>`).join('');
const photoButtons = (id, again) => `<div class="row">
  <label class="btn main">Take photo<input type="file" accept="image/*" capture="environment" data-photo="${id}" aria-label="Take photo"></label>
  <label class="btn">${again ? 'Choose another' : 'Choose photo'}<input type="file" accept="image/*" data-photo="${id}" aria-label="Choose photo"></label></div>`;
const amount = g => S.units === 'g' ? `${g} g` : `${(g / 28.35).toFixed(2)} oz`;

// Draw a lock of hair in a color. Strands vary around it, so the average stays true.
function paintTresses(root) {
  for (const c of root.querySelectorAll('canvas.tress')) {
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) continue;
    const dpr = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d');
    c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr);
    g.fillStyle = c.dataset.c; g.fillRect(0, 0, w, h);
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0, n = Math.round(w * 0.9); i < n; i++) {
      const x = rnd() * (w + 20) - 10, sway = 5 + rnd() * 5, up = rnd() < 0.5;
      g.strokeStyle = up ? `rgba(255,255,255,${0.03 + rnd() * 0.1})` : `rgba(0,0,0,${0.05 + rnd() * 0.15})`;
      g.lineWidth = 0.6 + rnd() * 1.3;
      g.beginPath(); g.moveTo(x, -2); g.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x + rnd() * 4, h + 2); g.stroke();
    }
    const s = g.createLinearGradient(0, h * 0.12, 0, h * 0.5);
    s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,255,.12)'); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  }
}

// ---- Screens ----
const zoneLab = z => shadeLab(z.level, [z.tone]);
const zoneNow = z => ({ level: z.level, lab: z.edited ? zoneLab(z) : z.lab });
const activeZone = () => S.zones[S.zone] ? S.zone : Object.keys(ZONES).find(k => S.zones[k]);

function hairScreen() {
  const p = hairPhoto, any = activeZone();
  const spots = { white: 'White spot', ...ZONES };
  const tip = { white: 'Tap something white in the photo, like paper or a towel. This corrects for yellow or blue light.', roots: 'Tap the hair near the scalp.', lengths: 'Tap the middle of the hair.', ends: 'Tap near the tips.' };
  return `<h1>What color is the hair now?</h1>
  ${p ? '' : `<p>Stand by a window with no flash. Hold a sheet of white paper next to dry hair so the app can correct for the light.</p>`}
  ${p ? `<p id="tip">${tip[p.active]}</p><div class="pick" role="group" aria-label="What to tap">${Object.entries(spots).map(([k, v]) =>
      `<button type="button" data-do="spot" data-key="${k}" class="${p.placed[k] ? 'done' : ''}" aria-pressed="${p.active === k}">${v}</button>`).join('')}</div><div id="hairpad"></div>` : ''}
  ${photoButtons('hair', p)}
  ${p?.warn ? `<div class="note"><p>${p.warn}</p></div>` : ''}
  <div id="readings">${readings()}</div>
  ${any ? '' : `<button class="link" data-do="byeye">Set it by eye instead</button>`}
  <h2>About this hair</h2>
  ${pick('history', 'Has it been colored?', HISTORY, S.history)}
  ${pick('grey', 'How much grey?', GREYS, S.grey)}
  ${pick('texture', 'Strand thickness', { fine: 'Fine', medium: 'Medium', coarse: 'Coarse' }, S.texture)}
  ${pick('length', 'How much to cover?', LENGTHS, S.length)}
  ${pick('thick', 'How full is it?', THICK, S.thick)}
  ${any ? `<button class="btn main" data-do="tab" data-tab="color">Pick the color you want</button>` : ''}`;
}
function readings() {
  return Object.entries(ZONES).filter(([k]) => S.zones[k]).map(([k, name]) => {
    const z = S.zones[k];
    return `<div class="reading">${tress(zoneNow(z).lab)}<div><span class="soft">${name}</span><b>Level ${lv(z.level)}</b>${levelName(z.level)}<br>
      <select data-tone="${k}" aria-label="${name} tone">${options(TONES, z.tone)}</select></div>
      <div class="step"><button data-do="level" data-zone="${k}" data-by="0.5" aria-label="${name} lighter">+</button><button data-do="level" data-zone="${k}" data-by="-0.5" aria-label="${name} darker">&minus;</button></div></div>`;
  }).join('') + (activeZone() ? `<p class="soft small">Compare with a level chart in the same light. If it looks off, change it here. The mix follows what you set.</p>` : '');
}

function chart() {
  const own = new Set(S.bottles.map(b => b.level + b.tones[0]));
  const z = S.zones[activeZone()], now = z ? clamp(Math.round(z.level), 1, 10) + z.tone : '';
  const t = S.target;
  return `<table class="chart"><thead><tr><th><span class="vh"></span></th>${CHART_TONES.map(k => `<th scope="col"><span>${TONES[k].name}</span></th>`).join('')}</tr></thead><tbody>
  ${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(l => `<tr><th scope="row">${l}</th>${CHART_TONES.map(k => {
    const id = l + k, name = `Level ${l} ${TONES[k].name}`;
    return `<td><button class="cell ${own.has(id) ? 'own' : ''} ${now === id ? 'now' : ''}" style="background-color:${labToHex(shadeLab(l, [k]))}" data-do="want" data-level="${l}" data-tone="${k}" aria-label="${name}${own.has(id) ? ', you own this' : ''}${now === id ? ', hair now' : ''}" aria-pressed="${t?.level === l && t?.tone === k}"></button></td>`;
  }).join('')}</tr>`).join('')}</tbody></table>
  <div class="key"><span>Hair now</span><span>Bottles you have</span></div>`;
}
function colorScreen() {
  const t = S.target, p = wantPhoto;
  return `<h1>What color do you want?</h1>
  ${t ? `<div class="hero">${tress(shadeLab(t.level, [t.tone]))}</div><div class="pickname"><b>Level ${t.level} ${TONES[t.tone].name.toLowerCase()}</b>${levelName(t.level)}</div>` : '<p>Tap a color on the chart, or match one from a photo.</p>'}
  ${chart()}
  ${t ? `<div class="row"><button class="btn main" data-do="tab" data-tab="${S.bottles.length ? 'mix' : 'bottles'}">${S.bottles.length ? 'See the mix' : 'Add your bottles'}</button></div>` : ''}
  <h2>Match a photo</h2>
  ${p ? `<div class="pick" role="group" aria-label="What to tap">${[['white', 'White spot'], ['want', 'Color to match']].map(([k, v]) => `<button type="button" data-do="wspot" data-key="${k}" class="${p.placed[k] ? 'done' : ''}" aria-pressed="${p.active === k}">${v}</button>`).join('')}</div><div id="wantpad"></div>` : '<p>Use a picture of the hair color you like. Tap the color and the chart jumps to the closest match.</p>'}
  ${photoButtons('want', p)}`;
}

function bottlesScreen() {
  return `<h1>Which colors do you have?</h1>
  <p>${S.bottles.length ? 'Tap a bottle to fix or remove it.' : 'Tick the Paul Mitchell shades on your shelf, or photograph a bottle and the app reads the shade number.'}</p>
  <button class="btn main wide" data-do="openchart">Pick from the Paul Mitchell chart</button>
  <div class="row"><label class="btn">Scan a bottle<input type="file" accept="image/*" capture="environment" data-photo="bottle" aria-label="Scan a bottle"></label>
  <button class="btn" data-do="addbottle">Type it in</button></div>
  <ul class="shelf">${S.bottles.map((b, i) => `<li><button class="tube" data-do="editbottle" data-i="${i}">${tress(bottleLab(b))}<span><b>${esc(b.code)}</b>${b.name ? esc(b.name) : `${b.booster ? 'Booster' : `Level ${b.level}`} ${toneName(b.tones).toLowerCase()}`}</span><span class="soft small">${esc(LINES[b.line]?.name || b.brand)}</span></button></li>`).join('')}</ul>
  ${S.bottles.length && S.target && activeZone() ? `<button class="btn main" data-do="tab" data-tab="mix">See the mix</button>` : ''}`;
}
const bottleLab = b => shadeLab(b.booster ? 6 : b.level, b.tones, b.strength);

function mixCard(m) {
  const vol = devText(m, true);
  return `<div class="bowl">${m.steps.map(s => `<div class="pour" style="min-height:${68 + Math.round(s.share * 60)}px">${tress(s.shade.generic ? shadeLab(s.shade.level, s.shade.tones) : bottleLab(s.shade))}
    <div><b>${esc(shadeLabel(s.shade))}</b>${s.shade.name ? esc(shadeWords(s.shade.name)) : toneName(s.shade.tones)}<br><small>${Math.round(s.share * 100)}% of the color</small></div>
    <div class="amt"><b>${amount(s.grams)}</b><small>scale reads ${amount(s.scale)}</small></div></div>`).join('')}
    <div class="pour" style="min-height:${68 + Math.round(m.ratio * 40)}px"><div class="dev"></div><div><b>${vol}</b>${m.type === 'box' ? 'Use the kit as packed' : m.line ? `${m.type === 'demi' ? `${m.developer} volume` : m.devName}<br><small>${RATIOS[m.ratio]} with the color</small>` : `${RATIOS[m.ratio]} with the color`}</div>
    <div class="amt"><b>${amount(m.devGrams)}</b><small>scale reads ${amount(m.totalGrams)}</small></div></div></div>`;
}
const shadeWords = n => { const w = n.split(', ').slice(1).join(', ') || n; return w[0].toUpperCase() + w.slice(1); };
const devText = (m, short) => m.type === 'box' ? 'Developer from the box' : m.devName === 'Processing Liquid' ? 'Processing Liquid' : `${m.developer} ${short ? 'vol' : 'volume'} developer`;
const shadeLabel = s => s.generic ? (codeFor(SYSTEMS[S.buy] ? S.buy : 'letters', s.level, s.tones[0]) || `Level ${s.level}`) : s.code;
const RATE = { close: 'This should land close to the color you picked.', near: 'This gets near the color, with a visible difference.', off: 'These shades can\'t get all the way there. Expect a clearly different color.', far: 'These shades won\'t make this color.' };

function mixScreen() {
  const zk = activeZone(), z = S.zones[zk], t = S.target;
  if (!z || !t) return `<h1>Your mix</h1><p>${!z ? 'Read the hair color first.' : 'Pick the color you want first.'}</p>
    <button class="btn main" data-do="tab" data-tab="${!z ? 'hair' : 'color'}">${!z ? 'Read the hair' : 'Pick a color'}</button>${savedList()}`;
  const now = zoneNow(z);
  const p = plan({ now, target: t, history: S.history, zone: zk, grey: S.grey, texture: S.texture, length: S.length, thick: S.thick, bottles: S.bottles, buy: S.buy });
  const zones = Object.fromEntries(Object.entries(ZONES).filter(([k]) => S.zones[k]));
  const zonePick = Object.keys(zones).length > 1 ? pick('zone', 'Mix for', zones, zk) : '';
  if (p.path.kind === 'stop') return `<h1>Stop before you mix</h1>${zonePick}<div class="note stop"><b>Henna and metallic dyes can react badly with developer.</b><p>The hair can heat up, break or change color without warning. Have a salon test a strand first. This app won't give a mix for it.</p></div>${savedList()}`;
  const best = p.mine[0], show = best || p.ideal, usingOwn = !!best, r = show.result;
  const lighten = p.path.kind === 'lighten';
  const unread = z.vivid && !z.edited;
  return `<h1>Your mix</h1>${zonePick}
  <div class="trio"><figure>${tress(now.lab)}<figcaption>Now<b>${lv(z.level)} ${TONES[z.tone].name}</b></figcaption></figure>
    <figure>${tress(show.goal)}<figcaption>Wanted<b>${t.level} ${TONES[t.tone].name}</b></figcaption></figure>
    <figure>${tress(r.lab)}<figcaption>Expected<b>${lv(Math.round(r.level * 2) / 2)} ${TONES[describe(r.lab).tone].name}</b></figcaption></figure></div>
  ${unread ? `<div class="note"><b>This hair reads as a bright fashion color.</b><p>The mix is much less certain. Test a strand.</p></div>` : ''}
  ${lighten ? `<div class="note stop"><b>Lighten first. Color alone can't do this.</b><p>${p.path.why === 'treated' ? 'Hair color doesn\'t reliably lift out old hair color.' : `Going up ${lv(p.path.lift)} levels is more than color can lift.`} The hair has to be lightened to level ${t.level}, where it will look ${p.underName}. The mix below is for after that. Bleaching can break hair or burn skin, so this step is best done by a salon. The FDA says to wait 14 days after bleaching before using dye.</p></div>` : ''}
  ${p.path.fill ? `<div class="note"><b>Fill the hair first.</b><p>Light, treated hair taken this much darker can turn muddy or green. A warm gold-copper shade between the two levels goes on first.</p></div>` : ''}
  <div class="head"><h2>${usingOwn ? 'With your bottles' : 'Colors to buy'}</h2><fieldset class="pick units" aria-label="Units">${['g', 'oz'].map(u => `<button type="button" data-do="set" data-name="units" data-value="${u}" aria-pressed="${S.units === u}">${u}</button>`).join('')}</fieldset></div>
  <p>${RATE[show.rating]}${show.missingNatural ? ' <b>You need a natural shade for this much grey</b>, and none of these bottles is one.' : ''}</p>
  <p class="made"><b>${esc(show.brand || 'Permanent color')}</b>${show.kind === 'high' ? ', Highlift' : ''}</p>
  ${mixCard(show)}
  ${show.weakGrey ? `<div class="note"><b>This line won't cover grey.</b><p>${show.weakGrey}</p></div>` : ''}
  ${show.strongCover ? `<div class="note"><b>CoverSmart is made for 20 volume or less.</b><p>Paul Mitchell says stronger developer can keep it from covering stubborn grey. Pick a color no more than two levels lighter.</p></div>` : ''}
  ${show.type === 'box' ? `<p>Boxed kits are measured to work as packed. Use the whole kit instead of these weights, and buy a second one for long or thick hair.</p>` : ''}
  <ol class="steps"><li>Put the bowl on a kitchen or color scale and zero it.</li><li>Squeeze in each color until the scale shows the "scale reads" number.</li><li>Add the developer and stir until it is one even color.</li><li>Test one hidden strand. ${show.minutes ? `Paul Mitchell's time for this mix is <b>${show.minutes} minutes</b>.` : `Time it by the bottle's own directions.`} Check it dry before doing the whole head.</li></ol>
  ${show.developer === 40 ? `<div class="note stop"><b>40 volume is salon strength.</b><p>It can burn skin. Keep it off the scalp, or choose a color one level darker so 30 volume is enough.</p></div>` : ''}
  <div class="row"><button class="btn main" data-do="savemix">Save this mix</button><button class="btn" data-do="share">Share</button></div>
  <h2>More about this mix</h2>
  <details><summary>Why these colors</summary><div>${why(p, show, t)}</div></details>
  ${p.mine.length > 1 ? `<details><summary>Other lines on your shelf</summary><div>${p.mine.slice(1, 4).map(m => `<p><b>${esc(m.brand)}</b><br>${RATE[m.rating]}</p>${mixCard(m)}`).join('')}</div></details>` : ''}
  ${usingOwn ? `<details ${show.miss > 11 ? 'open' : ''}><summary>Best colors to buy for this</summary><div>${buyPick()}<p>${p.ideal.type === 'demi' && p.path.kind === 'color' && p.lift > 0.25 ? 'The Demi only deposits color, so it can\'t take this hair lighter. Use The Color or Color XG.' : RATE[p.ideal.rating]}</p>${mixCard(p.ideal)}</div></details>`
    : `<details><summary>Change the brand</summary><div>${buyPick()}</div></details>`}
  <details open><summary>Before it touches hair</summary><div><ul class="steps"><li>Patch test every time: a dab inside the elbow, left for 48 hours. If you get a rash, don't use it.</li><li>Never use it on eyebrows or eyelashes. It can cause blindness.</li><li>If the bottle's ratio or developer differs from this screen, follow the bottle.</li><li>Don't mix different brands or product lines together.</li></ul></div></details>
  ${savedList()}`;
}
// Follow the permanent line they own. Demi lines can't lighten, so they aren't the default.
const setBuy = line => { if (['pm-color', 'pm-xg'].includes(line)) S.buy = line; };
// Buy from a Paul Mitchell line, or show plain shade numbers for another brand.
const buyPick = () => pick('buy', 'Paul Mitchell line or other brand', { 'pm-color': 'The Color', 'pm-xg': 'Color XG', 'pm-demi': 'The Demi', ...Object.fromEntries(Object.entries(SYSTEMS).map(([k, v]) => [k, k === 'letters' ? 'Other, letters' : v.name])) }, S.buy);
function why(p, m, t) {
  const out = [];
  const tones = m.steps.map(s => s.shade.tones[0]);
  if (p.path.kind === 'lighten' || p.lift > 0.25) out.push(`Hair shows ${p.underName} when it is lightened to level ${t.level}. On the color wheel, ${p.cancelName} cancels that.`);
  if (tones.some(x => ['A', 'P', 'V', 'BL', 'M'].includes(x))) out.push('The cool shade in this mix is there to hold back warmth.');
  if (S.grey !== 'none' && tones.includes('N')) out.push('Grey hair has no pigment of its own, so part of this mix is natural shade to give the color something to hold on to.');
  if (m.steps.some(s => s.shade.cover)) out.push('It uses a grey-coverage shade, which Paul Mitchell makes for hair that is at least half grey.');
  const l = p.path.kind === 'lighten' ? 0 : p.lift;
  if (m.type === 'demi') out.push('This line only deposits color. It won\'t make hair lighter.');
  else if (m.type !== 'box') out.push(l > 0.25 ? `${m.developer} volume is the mildest developer that should lift ${lv(Math.round(l * 2) / 2)} level${l > 1 ? 's' : ''} on ${S.texture} hair.` : `The hair isn't getting lighter, so ${m.developer} volume is enough.`);
  return out.map(x => `<p>${x}</p>`).join('');
}
function savedList() {
  if (!S.saved.length) return '';
  return `<h2>Saved mixes</h2>${S.saved.map((s, i) => `<details><summary>${esc(s.name)}</summary><div><p style="white-space:pre-line">${esc(s.text)}</p><button class="link" data-do="delmix" data-i="${i}">Delete</button></div></details>`).join('')}`;
}
function mixText() {
  const zk = activeZone(), z = S.zones[zk], t = S.target;
  const p = plan({ now: zoneNow(z), target: t, history: S.history, zone: zk, grey: S.grey, texture: S.texture, length: S.length, thick: S.thick, bottles: S.bottles, buy: S.buy });
  const m = p.mine[0] || p.ideal;
  return [`${ZONES[zk]}: level ${lv(z.level)} ${TONES[z.tone].name.toLowerCase()} to level ${t.level} ${TONES[t.tone].name.toLowerCase()}`,
    p.path.kind === 'lighten' ? `Lighten to level ${t.level} first` : '',
    ...m.steps.map(s => `${m.brand ? m.brand + ' ' : ''}${shadeLabel(s.shade)}: ${amount(s.grams)}`),
    `${devText(m)}: ${amount(m.devGrams)}`, m.minutes ? `${m.minutes} minutes` : '', 'Patch test and strand test first.'].filter(Boolean).join('\n');
}

const SCREENS = { hair: hairScreen, color: colorScreen, bottles: bottlesScreen, mix: mixScreen };
function render(top) {
  save();
  const y = scrollY, open = [...screen.querySelectorAll('details')].map(d => [d.querySelector('summary').textContent, d.open]);
  screen.innerHTML = SCREENS[S.tab]();
  if (!top) for (const d of screen.querySelectorAll('details')) { const o = open.find(x => x[0] === d.querySelector('summary').textContent); if (o) d.open = o[1]; }
  if (S.tab === 'hair' && hairPhoto) mountHair();
  if (S.tab === 'color' && wantPhoto) mountWant();
  paintTresses(screen);
  tabs();
  scrollTo(0, top ? 0 : y);
}
function tabs() {
  const z = S.zones[activeZone()], t = S.target;
  const bar = { hair: z ? [zoneNow(z).lab] : [], color: t ? [shadeLab(t.level, [t.tone])] : [], bottles: S.bottles.slice(0, 5).map(bottleLab), mix: [] };
  $('#tabs').innerHTML = [['hair', 'Hair now'], ['color', 'Wanted'], ['bottles', 'Bottles'], ['mix', 'Mix']].map(([k, v]) =>
    `<button data-do="tab" data-tab="${k}" ${S.tab === k ? 'aria-current="step"' : ''}><i>${(k === 'mix' && z && t ? [...bar.hair, ...bar.color] : bar[k]).map(l => `<em style="background:${labToHex(l)}"></em>`).join('')}</i>${v}</button>`).join('');
}

// ---- Photo reading ----
function gainsFor(pad) {
  const px = pad.pixels('white');
  if (!px) return { gains: undefined };
  return whiteGains(medianRgb(px));
}
function lightNote(w, placed) {
  if (!placed.white) return 'No white spot yet. Without one, warm or dim light will throw the reading off.';
  if (w.clipped) return 'The white spot is blown out, so the light can\'t be measured well. Use a slightly darker white area, or retake it with less light.';
  if (w.dark) return 'The photo is dark. Retake it near a window for a better reading.';
  return '';
}
function mountHair() {
  const p = hairPhoto;
  p.pad = new PhotoPad($('#hairpad'), p.canvas, {
    spots: [{ key: 'white', label: 'White' }, ...Object.entries(ZONES).map(([key, label]) => ({ key, label }))], placed: p.placed, active: p.active,
    onActive: k => { p.active = k; screen.querySelectorAll('[data-do=spot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === k)); },
    onPlace: (key, dragged) => {
      const w = gainsFor(p.pad);
      for (const k of Object.keys(ZONES)) {
        if (!p.placed[k] || (key !== 'white' && key !== k)) continue;
        const d = describe(readPixels(p.pad.pixels(k), w.gains));
        S.zones[k] = { level: d.level, tone: d.tone, lab: d.lab, vivid: d.vivid };
      }
      p.warn = Object.keys(S.zones).length ? lightNote(w, p.placed) : '';
      if (!dragged) { const order = ['white', 'roots', 'lengths', 'ends'], next = order.slice(order.indexOf(key) + 1).find(k => !p.placed[k]); if (next) p.active = next; }
      render();
    }
  });
}
function mountWant() {
  const p = wantPhoto;
  p.pad = new PhotoPad($('#wantpad'), p.canvas, {
    spots: [{ key: 'white', label: 'White' }, { key: 'want', label: 'Match' }], placed: p.placed, active: p.active,
    onActive: k => { p.active = k; screen.querySelectorAll('[data-do=wspot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === k)); },
    onPlace: key => {
      if (key === 'white') p.active = 'want';
      if (p.placed.want) { S.target = nearest(readPixels(p.pad.pixels('want'), gainsFor(p.pad).gains)); toast(`Matched level ${S.target.level} ${TONES[S.target.tone].name.toLowerCase()}`); }
      render();
    }
  });
}
function nearest(lab) {
  let best = null;
  for (let l = 1; l <= 10; l++) for (const t of CHART_TONES) { const d = distance(lab, shadeLab(l, [t])); if (!best || d < best.d) best = { d, level: l, tone: t }; }
  return { level: best.level, tone: best.tone };
}

// ---- Bottle editor ----
let E = null;   // { i, b, photo, placed, active, codes, status, swatch }
function openBottle(i = -1, photo = null) {
  const last = S.bottles.at(-1);
  E = { i, photo, placed: {}, active: 'code', codes: [], status: '', b: i >= 0 ? { ...S.bottles[i] } : { code: '', line: last ? last.line || '' : S.shelfLine, brand: '', system: last?.system || S.system, type: last?.type || 'perm', ratio: last?.ratio || 1, level: 5, tones: ['N'], strength: 1 } };
  drawSheet(); sheet.showModal(); paintTresses(sheet);
  if (photo) scan();
}
function drawSheet() {
  const b = E.b, y = sheet.scrollTop;
  sheet.innerHTML = `<div class="sheet"><header><h1>${E.i >= 0 ? 'Edit bottle' : 'Add a bottle'}</h1><button class="btn" data-do="closesheet">Cancel</button></header>
  ${E.photo ? `<p id="scanmsg" role="status">${E.status}</p><div class="pick" role="group" aria-label="What to tap">${[['code', 'Shade number'], ['swatch', 'Color swatch'], ['white', 'White spot']].map(([k, v]) => `<button type="button" data-do="bspot" data-key="${k}" class="${E.placed[k] ? 'done' : ''}" aria-pressed="${E.active === k}">${v}</button>`).join('')}</div><div id="bottlepad"></div>` : ''}
  ${E.codes.length ? `<div class="pick" role="group" aria-label="Numbers found"><span style="width:100%"><b>Numbers found.</b> Tap the right one.</span>${E.codes.map(c => `<button type="button" data-do="usecode" data-code="${esc(c)}" aria-pressed="${b.code === c}">${esc(c)}</button>`).join('')}</div>` : ''}
  ${E.swatch ? `<div class="reading">${tress(E.swatch.lab)}<div><span class="soft">Swatch on the label</span><b>Level ${lv(E.swatch.level)}</b>${TONES[E.swatch.tone].name}</div><button class="link" data-do="useswatch" style="padding-right:14px">Use this</button></div>` : ''}
  <form id="bform"><label class="field code"><span>Shade number</span><input name="code" value="${esc(b.code)}" placeholder="${b.line ? '6N' : SYSTEMS[b.system].sample}" autocomplete="off" autocapitalize="characters"></label>
  <label class="field"><span>Product line</span><select name="line">${options({ ...Object.fromEntries(Object.entries(LINES).map(([k, L]) => [k, L.full])), '': 'Another brand' }, b.line || '')}</select></label>
  <div data-other ${b.line ? 'hidden' : ''}><label class="field"><span>Brand</span><input name="brand" value="${esc(b.brand)}" placeholder="Wella Koleston" autocomplete="off"></label>
  <label class="field"><span>How this brand numbers shades</span><select name="system">${options(SYSTEMS, b.system)}</select></label></div>
  <div id="meaning">${meaning()}</div>
  <div class="two"><label class="field"><span>Level</span><select name="level">${options({ ...(b.booster ? { 0: 'Booster' } : {}), ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(l => [l, l])) }, b.booster ? 0 : b.level)}</select></label>
  <label class="field"><span>Main tone</span><select name="tone">${options(TONES, b.tones[0])}</select></label>
  <label class="field" data-other ${b.line ? 'hidden' : ''}><span>Type</span><select name="type">${options(TYPES, b.type)}</select></label>
  <label class="field" data-other ${b.line ? 'hidden' : ''}><span>Color : developer</span><select name="ratio">${options(RATIOS, b.ratio)}</select></label></div>
  <p class="soft small" id="ratiohint">${ratioHint()}</p>
  <button class="btn main" style="width:100%">Save bottle</button></form>
  ${E.i >= 0 ? `<button class="link" data-do="delbottle">Remove this bottle</button>` : ''}</div>`;
  if (E.photo) {
    E.pad = new PhotoPad($('#bottlepad'), E.photo, {
      spots: [{ key: 'code', label: 'Number' }, { key: 'swatch', label: 'Swatch' }, { key: 'white', label: 'White' }], placed: E.placed, active: E.active,
      onActive: k => { E.active = k; sheet.querySelectorAll('[data-do=bspot]').forEach(x => x.setAttribute('aria-pressed', x.dataset.key === k)); },
      onPlace: key => {
        if (key === 'code') return scanSpot();
        if (E.placed.swatch) E.swatch = describe(readPixels(E.pad.pixels('swatch'), gainsFor(E.pad).gains));
        redrawSheet();
      }
    });
  }
  sheet.scrollTop = y;
}
const ratioHint = () => { const L = LINES[E.b.line]; return L ? `${L.kind}. Mixes ${RATIOS[L.ratio]} with Paul Mitchell ${L.dev}.` : 'The ratio is printed on the tube or box. Match it here.'; };
const redrawSheet = () => { drawSheet(); paintTresses(sheet); };
function meaning() {
  const b = E.b;
  if (!b.code && !b.byHand) return '';
  if (b.unread) return `<div class="note"><p>The app doesn't know the code "${esc(b.code)}". Set the level and tone from the name on the label.</p></div>`;
  return `<div class="reading">${tress(bottleLab(b))}<div><b>${b.booster ? 'Booster' : `Level ${b.level}`}</b>${b.name ? esc(b.name) : toneName(b.tones) + (b.booster ? '' : `, ${levelName(b.level).toLowerCase()}`)}${b.line && !b.known && !b.byHand ? '<br><small>This shade isn\'t on the chart the app has. Check the level and tone below.</small>' : ''}${b.unsure ? '<br><small>This letter differs by brand. Check it against the name on the label.</small>' : ''}</div></div>`;
}
function applyCode(code) {
  const b = E.b, p = b.line ? parseLine(code, b.line) : parseCode(code, b.system);
  for (const k of ['name', 'known', 'cover', 'kind']) b[k] = p?.[k];
  if (b.line) { const L = LINES[b.line]; b.type = L.type; b.ratio = L.ratio; b.brand = L.full; }
  b.code = b.line && p ? p.code : code.trim().toUpperCase(); b.byHand = false; b.unread = !!b.code && !p;
  if (p) { Object.assign(b, { level: p.level, tones: p.tones, strength: p.strength, booster: p.booster, unsure: p.unsure }); if (p.highLift) { b.type = 'high'; b.ratio = 2; } }
}
async function scan() {
  const mine = E;
  E.status = 'Reading the label. The first scan takes a few seconds longer.'; redrawSheet();
  try {
    const text = await readLabel(E.photo);
    if (E !== mine) return;
    const line = findLine(text), brand = line ? null : findBrand(text);
    if (line) E.b.line = line;
    if (brand) { E.b.line = ''; E.b.brand = brand.brand; E.b.system = brand.system; }
    E.text = text;
    foundCodes(E.b.line ? findLineCodes(text, E.b.line) : findCodes(text));
  } catch { if (E === mine) E.status = 'The label couldn\'t be read. Type the shade number below.'; }
  if (E === mine) redrawSheet();
}
async function scanSpot() {
  const mine = E;
  E.status = 'Reading that number.'; $('#scanmsg').textContent = E.status;
  try {
    const text = await readAround(E.photo, E.placed.code);
    if (E !== mine) return;
    const c = E.b.line ? findLineCodes(text, E.b.line) : findCodes(text);
    if (c.length) foundCodes([...new Set([...c, ...E.codes])], true); else E.status = 'No shade number there. Tap right on the number, or type it below.';
  } catch { if (E === mine) E.status = 'The label couldn\'t be read. Type the shade number below.'; }
  if (E === mine) redrawSheet();
}
function foundCodes(codes, force) {
  E.codes = codes.slice(0, 5);
  if (!codes.length) { E.status = 'No shade number found yet. Tap right on it in the photo, or type it below.'; return; }
  if (!E.b.line && /\//.test(codes[0]) && !E.b.brand) E.b.system = 'wella';
  if (!E.b.code || force) applyCode(codes[0]);
  E.status = `Read ${codes[0]}. Check it against the label.`;
}
// Update the form in place. Rebuilding it here would steal focus from the next field.
function syncForm() {
  const f = $('#bform'), b = E.b;
  for (const [name, v] of Object.entries({ code: b.code, system: b.system, tone: b.tones[0], type: b.type, ratio: b.ratio })) if (f[name] !== document.activeElement) f[name].value = v;
  if (b.booster && !f.level.querySelector('[value="0"]')) f.level.prepend(new Option('Booster', 0));
  f.level.value = b.booster ? 0 : b.level;
  sheet.querySelectorAll('[data-other]').forEach(n => { n.hidden = !!b.line; });
  $('#ratiohint').textContent = ratioHint();
  $('#meaning').innerHTML = meaning(); paintTresses($('#meaning'));
}
function readForm() {
  const f = new FormData($('#bform')), b = E.b;
  b.line = f.get('line');
  if (!b.line) { b.brand = f.get('brand').trim(); b.type = f.get('type'); b.ratio = +f.get('ratio'); }
}

// ---- Paul Mitchell shade chart ----
function drawChart() {
  const y = sheet.scrollTop, line = S.shelfLine, all = catalog(line), L = LINES[line];
  const own = new Set(S.bottles.filter(b => b.line === line).map(b => b.code));
  const group = s => s.booster ? 'Intensifiers' : s.kind === 'high' ? 'Highlift' : s.kind === 'toner' ? 'Ultra Toners' : s.level;
  const groups = new Map(); for (const s of all) { const g = group(s); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(s); }
  sheet.innerHTML = `<div class="sheet"><header><h1>Tick what you have</h1><button class="btn main" data-do="donechart">Done</button></header>
  <div class="pick" role="group" aria-label="Paul Mitchell line">${Object.entries(LINES).map(([k, v]) => `<button data-do="chartline" data-line="${k}" aria-pressed="${k === line}">${v.name}</button>`).join('')}</div>
  <p class="soft">${L.kind}. Mixes ${RATIOS[L.ratio]} with ${L.dev}.${line === 'pm-crema' ? ' Shade-matched to Color XG, so tick the same codes.' : ''}</p>
  ${[...groups].map(([g, list]) => `<h2>${typeof g === 'number' ? `Level ${g} <span class="soft">${LEVEL_NAMES[g].toLowerCase()}</span>` : g}</h2><div class="codes">${list.map(s => {
    const lab = bottleLab(s), light = lab[0] > 52;
    return `<button data-do="own" data-code="${s.code}" aria-pressed="${own.has(s.code)}" aria-label="${s.code}, ${esc(s.name)}" style="background-color:${labToHex(lab)};color:${light ? '#000' : '#fff'}">${s.code}</button>`;
  }).join('')}</div>`).join('')}</div>`;
  sheet.scrollTop = y;
}

// ---- Events ----
const ACT = {
  tab: d => { S.tab = d.tab; render(true); screen.focus({ preventScroll: true }); },
  set: d => { S[d.name] = d.value; if (d.name === 'units' && S.tab !== 'mix') return; render(); },
  spot: d => { hairPhoto.active = d.key; render(); },
  wspot: d => { wantPhoto.active = d.key; render(); },
  bspot: d => { E.pad.setActive(d.key); },
  level: d => { const z = S.zones[d.zone]; z.level = clamp(z.level + +d.by, 1, 10); z.edited = true; render(); },
  byeye: () => { S.zones.roots = { level: 5, tone: 'N', lab: shadeLab(5), edited: true }; render(); },
  want: d => { S.target = { level: +d.level, tone: d.tone }; render(); },
  addbottle: () => openBottle(),
  editbottle: d => openBottle(+d.i),
  closesheet: () => sheet.close(),
  usecode: d => { readForm(); applyCode(d.code); redrawSheet(); },
  useswatch: () => { readForm(); const s = E.swatch; Object.assign(E.b, { level: clamp(Math.round(s.level), 1, 10), tones: [s.tone], strength: 1, booster: false, name: undefined, unread: false, unsure: false, byHand: true }); redrawSheet(); },
  openchart: () => { drawChart(); sheet.showModal(); paintTresses(sheet); },
  chartline: d => { S.shelfLine = d.line; drawChart(); sheet.scrollTop = 0; },
  own: d => {
    const at = S.bottles.findIndex(b => b.line === S.shelfLine && b.code === d.code);
    if (at >= 0) S.bottles.splice(at, 1); else S.bottles.push({ ...catalog(S.shelfLine).find(s => s.code === d.code), line: S.shelfLine });
    setBuy(S.shelfLine);
    save(); drawChart();
  },
  donechart: () => { sheet.close(); render(); },
  delbottle: () => { S.bottles.splice(E.i, 1); sheet.close(); render(); toast('Bottle removed'); },
  savemix: () => { const t = S.target; const name = prompt('Name this mix', `Level ${t.level} ${TONES[t.tone].name.toLowerCase()}, ${new Date().toLocaleDateString()}`); if (!name) return; S.saved.unshift({ name, text: mixText() }); render(); toast('Mix saved'); },
  delmix: d => { S.saved.splice(+d.i, 1); render(); toast('Mix deleted'); },
  share: async () => {
    const text = mixText();
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Mix copied'); } }
    catch (e) { if (e.name !== 'AbortError') toast('Sharing didn\'t work on this browser'); }
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) ACT[b.dataset.do]?.(b.dataset); });
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.photo && el.files[0]) {
    const which = el.dataset.photo, file = el.files[0];
    el.value = '';
    let canvas;
    try { canvas = await loadPhoto(file); } catch { return toast('That photo couldn\'t be opened. Try a JPG or PNG.'); }
    if (which === 'hair') { hairPhoto = { canvas, placed: {}, active: 'white', warn: '' }; S.zones = {}; render(); $('#tip').scrollIntoView({ block: 'start' }); }
    if (which === 'want') { wantPhoto = { canvas, placed: {}, active: 'white' }; render(); }
    if (which === 'bottle') openBottle(-1, canvas);
  } else if (el.dataset.tone) { const z = S.zones[el.dataset.tone]; z.tone = el.value; z.edited = true; render(); }
  else if (el.form?.id === 'bform') {
    readForm();
    if (el.name === 'line') {
      if (E.b.line) { const L = LINES[E.b.line]; E.b.type = L.type; E.b.ratio = L.ratio; E.b.brand = L.full; } else { E.b.brand = ''; $('#bform').brand.value = ''; }
      if (E.b.code) applyCode(E.b.code);
    }
    if (el.name === 'system') { E.b.system = el.value; if (E.b.code) applyCode(E.b.code); }
    if (el.name === 'code') applyCode(el.value);
    if (el.name === 'type') E.b.ratio = TYPES[el.value].ratio;
    if (el.name === 'level') { E.b.booster = +el.value === 0; if (+el.value) E.b.level = +el.value; E.b.name = undefined; E.b.unread = false; E.b.byHand = true; }
    if (el.name === 'tone') { E.b.tones = [el.value]; E.b.name = undefined; E.b.strength = 1; E.b.unread = false; E.b.byHand = true; E.b.unsure = false; }
    if (el.name !== 'brand') syncForm();
  }
});
document.addEventListener('input', e => { if (e.target.name === 'code' && e.target.form?.id === 'bform') { readForm(); applyCode(e.target.value); syncForm(); } });
document.addEventListener('submit', e => {
  e.preventDefault();
  readForm();
  const typed = $('#bform').code.value.trim().toUpperCase();
  if (typed !== E.b.code) applyCode(typed);
  const b = E.b;
  if (b.unread) { redrawSheet(); return toast('Set the level and tone first'); }
  if (!b.code) { if (!b.byHand) return toast('Add the shade number first'); b.code = `${b.level} ${TONES[b.tones[0]].name}`; }
  if (E.i >= 0) S.bottles[E.i] = b; else S.bottles.push(b);
  if (b.line) setBuy(b.line); else S.buy = S.system = b.system;
  sheet.close(); render(); toast('Bottle saved');
});
sheet.addEventListener('close', () => { const chart = !E; E = null; sheet.innerHTML = ''; if (chart) render(); });
let resizeTimer; addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => paintTresses(document), 150); });

render(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
