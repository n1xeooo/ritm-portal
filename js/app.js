// «Ритм» у браузері: екрани, стан, сповіщення.
import * as X from './data.js';
import { createWeather, skyIcon } from './weather.js';
import { createVenues } from './venues.js';
import { createCity } from './city.js';
import { createBoard } from './board.js';
import { createHero, fall, logo, mark } from './hero.js';
import { TIPS } from './tips.js';
import { GAMES, record, startGame } from './games.js';
import { transportMap, shelterMap } from './map.js';
import { RELEASES, REPO, BOT } from './config.js';
import { createPortal } from './portal.js';
import { createPrices, BASKET_DEFAULT } from './prices.js';

const { QUEUES, SLOTS, kyiv, addDays, dm, slotTime } = X;
/** Англійською сторінку перекладає js/en.js, коли обрано цю мову. tr — для тексту поза сторінкою. */
const EN = document.documentElement.lang === 'en', tr = s => globalThis.ritmT?.(s) ?? s;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIN = 60e3, HOUR = 3600e3, DAY = 24 * HOUR;

/* ───────── Стан: налаштування й графіки зберігаються лише в цьому браузері ───────── */
const DEFAULTS = {
  queue: '1.1', places: [], versions: {}, fetchedAt: 0, noToday: false, grid: [], onboarded: false,
  theme: 'dark', sky: 'auto', accent: 0, amoled: true, glass: true, reportsOn: false, reports: [],
  order: { home: ['now', 'hero', 'news', 'prices', 'phones', 'events', 'cinema', 'version'] },
  notify: false, nLight: true, lead: 15, nChanges: true, nEmergency: true, nAlerts: true, nMorning: false, nTomorrow: true, nNews: false,
  quiet: false, quietFrom: 23, quietTo: 7, pending: [], sent: {}, lastAlert: null, lastNews: 0,
  compare: '', promoHiddenAt: 0, hidden: [], basket: BASKET_DEFAULT
};
let S = { ...DEFAULTS };
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('ritm') || '{}') }; } catch { /* пошкоджені дані — починаємо спочатку */ }
// Стандартний порядок до появи цін: світло більше не стоїть першим. Власний порядок не чіпаємо.
if (S.order?.home?.join() === 'hero,now,news,events,phones,cinema,version,currency') S.order = { ...S.order, home: DEFAULTS.order.home };
let wiped = false;
const save = () => { if (!wiped) try { localStorage.setItem('ritm', JSON.stringify(S)); } catch { /* сховище вимкнено або повне */ } };
// Датчика світла на сайті більше немає — прибираємо його збережений код.
if ('watch' in S || 'sensorTopic' in S) { for (const k of ['watch', 'watchLast', 'sensorOn', 'sensorTopic']) delete S[k]; save(); }

/** Дані з мережі: { data, at, error, busy }. */
const D = Object.fromEntries(['alerts', 'grid', 'weather', 'currency', 'news', 'transport', 'cinema', 'shelters', 'schedule', 'events', 'releases', 'places', 'venues'].map(k => [k, {}]));
let route = '', day = 'today', cinemaDay = null, cinemaAll = false, editing = false, drag = null, undo = null,

 gridOpen = false, pastOpen = false, stopView = null, last = '', tipSeed = Math.random() * 1000 | 0;

/* ───────── Іконки ───────── */
const I = { globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3.500 3 3.500 15 0 18M12 3c-3.500 3-3.500 15 0 18',
  home: 'M4 11 12 4l8 7v9h-5v-5H9v5H4z', pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  sliders: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3M15 5v4M9 10v4M15 15v4', edit: 'm4 20 1-4L16 5l3 3L8 19zM14 7l3 3', down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6', up: 'm6 15 6-6 6 6', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2', bulb: 'M9 17h6M10 20h4M8.5 14a6 6 0 1 1 7 0c-.6.5-.9 1.200-1 3h-5c-.1-1.800-.4-2.500-1-3z',
  warn: 'M12 4 2.500 20h19zM12 10v4M12 17v.01', bus: 'M6 4h12v13H6zM6 11h12M8 20v-3M16 20v-3M9 14v.01M15 14v.01', film: 'M4 10h16v10H4zM4 10l15-5M8 9l3-3M13 7.500l3-3', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.600 10.500l6.800-4M8.600 13.500l6.800 4', chart: 'M5 20v-6M10 20V9M15 20v-9M20 20V5',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', refresh: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5',
  play: 'M7 8h10a5 5 0 0 1 0 10c-2 0-2.500-2-5-2s-3 2-5 2A5 5 0 0 1 7 8zM8 11v4M6 13h4M16 13v.01', plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4', phone: 'M7 3h10v18H7zM11 18h2', palette: 'M12 3a9 9 0 1 0 0 18c2 0 1.500-2 1-3s0-2 2-2h3c2 0 3-2 3-4 0-5-4-9-9-9zM8 11v.01M12 8v.01M16 10v.01', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01',
  cart: 'M3 4h2.500l2.200 11h10l2.300-8H6.500M9 20v.01M17 20v.01', swap: 'M4 8h15l-3-3M20 16H5l3 3', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  ticket: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v12',
  sun: 'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z', cloud: 'M7 18.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 18.500z',
  rain: 'M7 15a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 15M8.500 18l-1 2.500M12.500 18l-1 2.500M16.500 18l-1 2.500', snow: 'M7 15a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 15M8 19v.01M12 18v.01M16 19v.01M10 21.500v.01M14 21.500v.01', fog: 'M7 14a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 14zM5 17.500h14M8 20.500h8', storm: 'M7 15a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 15M13 12l-3 4.500h4L11.500 21', wind: 'M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h7',
  check: 'm5 12.500 4.500 4.500L19 7.500', move: 'M12 3v18M3 12h18M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500M5.500 9.500 3 12l2.500 2.500M18.500 9.500 21 12l-2.500 2.500',
  cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3',
  screen: 'M3 5h18v11H3zM9 20h6M12 16v4',
  nosky: 'M7 18.500a4 4 0 0 1-.500-8 5.500 5.500 0 0 1 10.700 1.200A3.500 3.500 0 0 1 17 18.500zM4 4l16 17',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;

/* ───────── Графік ───────── */
const latest = iso => S.versions[iso]?.at(-1);
const slotsOf = (iso, q) => latest(iso)?.q[q] || null;
const place = q => S.places.find(p => p.queue === q)?.label || '';
const qName = q => (place(q) ? `${place(q)} · ${q}` : `Черга ${q}`);
const dur = m => { const h = m / 60 | 0, r = Math.round(m % 60); return [h ? h + ' год' : '', r || !h ? r + ' хв' : ''].filter(Boolean).join(' '); };
const hours = n => String(n / 2).replace('.', ',') + ' год';
const count = (s, c) => [...s].filter(x => x === c).length;
function runs(s) {
  const out = [];
  for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j] === s[i]) j++; out.push({ from: i, to: j, off: s[i] === '1' }); i = j; }
  return out;
}
/** Що зараз, коли зміниться і що після — наскрізь через північ, якщо є графік на завтра. */
function analyze(q, t = kyiv()) {
  const today = slotsOf(t.iso, q);
  if (!today) return null;
  const tomorrow = slotsOf(addDays(t.iso, 1), q), all = today + (tomorrow || ''), prev = slotsOf(addDays(t.iso, -1), q) || '';
  const off = all[t.slot] === '1';
  let end = t.slot; while (end < all.length && all[end] === all[t.slot]) end++;
  let begin = t.slot; while (begin > 0 && all[begin - 1] === all[t.slot]) begin--;
  let before = 0; if (begin === 0) while (before < prev.length && prev[SLOTS - 1 - before] === all[t.slot]) before++;
  const change = end < all.length;
  let nextEnd = end; while (change && nextEnd < all.length && all[nextEnd] === all[end]) nextEnd++;
  return {
    today, off, change, end, secs: end * 1800 - t.sec, at: slotTime(end % SLOTS || (change ? 0 : SLOTS)), tomorrow: change && end >= SLOTS,
    length: (end - begin + before) * 30, since: t.sec / 60 - begin * 30 + before * 30, nextLen: change ? (nextEnd - end) * 30 : 0, nextOpen: nextEnd >= all.length
  };
}
const clock = s => { s = Math.max(0, Math.floor(s)); return `${s / 3600 | 0}:${String((s / 60 | 0) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function changeText(a) {
  if (!a.change) return 'Без змін до кінця відомого графіка';
  return `${a.off ? 'Увімкнення' : 'Вимкнення'} о ${a.at}${a.tomorrow ? ' (завтра)' : ''}`;
}
function tip(a) {
  const min = a.secs / 60, known = a.change && !a.nextOpen ? a.nextLen : null;
  const topic = !a.off ? (a.change && min <= 60 ? 'CHARGE_NOW' : a.change && min <= 180 ? 'BEFORE_OUTAGE' : 'LONG_LIGHT')
    : known && known <= 120 ? 'SHORT_WINDOW' : a.length >= 240 ? 'LONG_OUTAGE' : 'SHORT_OUTAGE';
  const h = kyiv().h, part = h >= 6 && h <= 10 ? 'MORNING' : h >= 11 && h <= 21 ? 'DAY' : 'NIGHT';
  const list = TIPS[topic][part] || TIPS[topic].ALL, fill = s => s.replaceAll('$t', a.at).replaceAll('$window', dur(a.nextLen));
  return list[tipSeed % list.length].map(fill);
}
const ago = ms => { const m = (Date.now() - ms) / MIN | 0; return m < 1 ? 'щойно' : m < 60 ? `${m} хв тому` : m < 1440 ? `${m / 60 | 0} год тому` : `${m / 1440 | 0} дн тому`; };

function bar(s, now) {
  return `<div class="bar" role="img" aria-label="Вимкнення: ${esc(outText(s))}">${runs(s).map(r => {
    const cls = r.off ? 'off' : 'on', w = r.to - r.from;
    const past = now == null ? 0 : Math.min(1, Math.max(0, (now / 1800 - r.from) / w)) * 100;
    return `<i class="${cls}" style="flex:${w} 0 0;--past:${past}%"></i>`;
  }).join('')}${now == null ? '' : `<b style="left:${now / 864}%"></b>`}</div><div class="scale" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`;
}
/** Доба як циферблат: північ угорі, минуле бліде, жовта точка — зараз. */
function dial(s, now) {
  const R = 100, arc = (a, b, c) => (b - a < 1 ? '' : `<circle class="arc ${c}" r="${R}" pathLength="1440" stroke-dasharray="${b - a} ${1440 - b + a}" stroke-dashoffset="${-a}"/>`);
  const at = (m, r) => { const x = m / 1440 * 2 * Math.PI; return [Math.sin(x) * r, -Math.cos(x) * r].map(n => n.toFixed(1)); };
  const arcs = runs(s).map(r => { const a = r.from * 30 + 3, b = r.to * 30 - 3, c = r.off ? 'off' : 'on', m = Math.min(b, Math.max(a, now)); return arc(a, m, c + ' past') + arc(m, b, c); }).join('');
  const ticks = Array.from({ length: 24 }, (_, h) => { const [x, y] = at(h * 60, 84), [u, v] = at(h * 60, h % 6 ? 81 : 78); return `<line class="tick${h % 6 ? '' : ' h6'}" x1="${x}" y1="${y}" x2="${u}" y2="${v}"/>`; }).join('');
  const [nx, ny] = at(now, R);
  return `<svg viewBox="-128 -128 256 256" role="img" aria-label="Вимкнення сьогодні: ${esc(outText(s))}"><mask id="sweep" maskUnits="userSpaceOnUse" x="-128" y="-128" width="256" height="256"><circle class="sweep" r="${R}" pathLength="1440" transform="rotate(-90)"/></mask><circle class="track" r="${R}"/><g mask="url(#sweep)"><g transform="rotate(-90)">${arcs}</g></g>${ticks}${[0, 6, 12, 18].map(h => { const [x, y] = at(h * 60, 119); return `<text x="${x}" y="${y}">${h}</text>`; }).join('')}<circle class="halo" cx="${nx}" cy="${ny}" r="10"/><circle class="now" cx="${nx}" cy="${ny}" r="10"/></svg>`;
}
const outText = (s, from = 0) => runs(s).filter(r => r.off && r.to > from).map(r => `${slotTime(r.from)}–${slotTime(r.to)}`).join(', ') || 'немає';

/* ───────── Завантаження ───────── */
async function refreshSchedule() {
  const { iso, source, days, since } = await X.loadLight(), next = addDays(iso, 1);
  if (since) for (const q in days[0]) days[0][q] = X.keepPast(days[0][q], slotsOf(iso, q), since);
  const before = JSON.parse(JSON.stringify({ [iso]: latest(iso)?.q || null, [next]: latest(next)?.q || null }));
  for (const [date, q] of [[iso, days[0]], [next, days[1]]]) {
    if (!q) continue;
    const list = S.versions[date] ||= [], last = list.at(-1)?.q;
    // Порядок черг у джерел може відрізнятися, тож порівнюємо самі черги.
    if (!last || X.QUEUES.some(k => last[k] !== q[k])) list.push({ at: Date.now(), q });
    if (list.length > 20) list.splice(0, list.length - 20);
  }
  S.noToday = !days[0]; S.source = source;
  S.fetchedAt = Date.now();
  const cut = addDays(iso, -14);
  for (const k of Object.keys(S.versions)) if (k < cut) delete S.versions[k];
  save();
  for (const q of notifyQueues()) for (const date of [iso, next]) changeNotice(q, date, before[date]?.[q], slotsOf(date, q), date === next, !!before[iso]?.[q]);
}
function changeNotice(q, date, was, now, isNext, tracking) {
  if (!S.nChanges || !now || was === now) return;
  if (!was) { if (isNext && tracking) queueNotice(`${qName(q)}: графік на завтра`, `Вимкнення: ${outText(now)}`, `chg${date}${q}`); return; }
  const parts = [], from = isNext ? 0 : kyiv().slot;
  for (let i = from; i < SLOTS;) {
    if (was[i] === now[i]) { i++; continue; }
    const s = i, off = now[i] === '1';
    while (i < SLOTS && was[i] !== now[i] && (now[i] === '1') === off) i++;
    const range = `${slotTime(s)}–${slotTime(i)}`;
    parts.push(off ? `Нове вимкнення ${range}` : `Вимкнення ${range} скасовано`);
  }
  if (parts.length) queueNotice(`${qName(q)}: графік на ${isNext ? 'завтра' : 'сьогодні'} змінено`, `${parts.slice(0, 3).join('. ')}\nВимкнення: ${outText(now, from)}`, `chg${date}${q}`);
}
const JOBS = {
  schedule: { every: MIN, hidden: 3 * MIN, run: refreshSchedule, when: () => S.onboarded || /^(svitlo|nal|tablo)/.test(route) },
  alerts: { every: 20e3, hidden: MIN, run: X.loadAlerts, done: onAlerts },
  grid: { every: 10 * MIN, hidden: 10 * MIN, run: X.loadGrid, done: onGrid },
  weather: { every: 15 * MIN, run: X.loadWeather },
  currency: { every: HOUR, run: X.loadCurrency },
  news: { every: 10 * MIN, hidden: 30 * MIN, run: X.loadNews, done: onNews },
  transport: { every: MIN, run: X.loadTransport },
  cinema: { every: HOUR, run: X.loadCinema, when: () => /^($|afisha)/.test(route) },
  events: { every: HOUR, run: X.loadEvents, when: () => /^($|afisha)/.test(route) },
  releases: { every: 6 * HOUR, run: X.loadReleases, when: () => /^($|zastosunok)/.test(route) },
  places: { every: DAY, run: X.loadPlaces, when: () => route === 'dovidnyk' },
  venues: { every: DAY, run: X.loadVenues, when: () => route === 'afisha/zaklady' },
  shelters: { every: DAY, run: freshShelters, when: () => /^(dovidnyk|ukryttia)/.test(route) }
};
/** Збережена копія показується одразу, свіжий реєстр підвантажується слідом. */
async function freshShelters() {
  if (!D.shelters.data) { try { D.shelters.data = await X.savedShelters(); paint(); } catch { /* копії немає — чекаємо на мережу */ } }
  return X.loadShelters();
}
async function run(key) {
  const d = D[key], j = JOBS[key];
  if (d.busy) return;
  d.busy = true;
  try { d.data = await j.run(part => { if (!d.at) { d.data = part; paint(); } }); d.at = Date.now(); d.error = null; j.done?.(d.data); }
  catch (e) { d.error = e.message || 'помилка'; }
  d.tried = Date.now(); d.busy = false;
  paint();
}
function schedule() {
  for (const [key, j] of Object.entries(JOBS)) {
    const every = document.hidden ? j.hidden : j.every;
    if (!every || (j.when && !j.when())) continue;
    const wait = D[key].error ? Math.min(every, 30e3) : every;
    if (Date.now() - (D[key].tried || 0) >= wait) run(key);
  }
}
/** Стан тривоги старший за 3 хвилини не показуємо як чинний: краще чесне «невідомо», ніж хибне «немає». */
const alertNow = () => (D.alerts.at && Date.now() - D.alerts.at < 3 * MIN ? D.alerts.data : null);
const emergency = () => X.emergencyNow(S.grid);

/* ───────── Сповіщення (поки сайт відкрито, хоч і у фоновій вкладці) ───────── */
const notifyQueues = () => (!S.onboarded ? [] : [...new Set([S.queue, ...S.places.filter(p => p.notify).map(p => p.queue)])]);
const canNotify = () => 'Notification' in window && Notification.permission === 'granted';
function isQuiet(h = kyiv().h) {
  if (!S.quiet || S.quietFrom === S.quietTo) return false;
  return S.quietFrom < S.quietTo ? h >= S.quietFrom && h < S.quietTo : h >= S.quietFrom || h < S.quietTo;
}
async function notify(title, body, tag, loud = false) {
  title = tr(title); body = tr(body);
  if (tag !== 'alert' || !alertNow()?.active) toast(`${title}${/[!?.]$/.test(title) ? "" : "."} ${body.split('\n')[0]}`);
  if (!S.notify || !canNotify()) return;
  const opts = { body, tag, icon: logo(), lang: EN ? 'en' : 'uk', renotify: true, requireInteraction: loud };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch { /* браузер не дав показати — лишається повідомлення на сторінці */ }
}
/** Зміни графіка в тихі години не губляться, а чекають ранку. */
function queueNotice(title, body, tag) {
  if (!isQuiet()) return notify(title, body, tag);
  S.pending = [...S.pending.filter(p => p.tag !== tag), { title, body, tag, at: Date.now() }];
  save();
}
function once(key) {
  if (S.sent[key]) return false;
  S.sent[key] = Date.now();
  for (const k in S.sent) if (Date.now() - S.sent[k] > 3 * DAY) delete S.sent[k];
  save();
  return true;
}
function checkReminders(t) {
  if (!S.onboarded) return;
  const quiet = isQuiet(t.h);
  if (!quiet && S.pending.length) {
    for (const p of S.pending) if (Date.now() - p.at < DAY) notify(p.title, p.body, p.tag);
    S.pending = []; save();
  }
  if (!S.notify || quiet) return;
  if (S.nLight) for (const q of notifyQueues()) {
    const a = analyze(q, t);
    if (!a?.change || a.secs <= 0 || a.secs > S.lead * 60) continue;
    if (once(`r${t.iso}${q}${a.end}`)) notify(qName(q), a.off ? `Через ${Math.ceil(a.secs / 60)} хв світло увімкнуть (о ${a.at})` : `Через ${Math.ceil(a.secs / 60)} хв вимкнення світла (о ${a.at})`, 'rem' + q);
  }
  const sum = (iso, word) => { const s = slotsOf(iso, S.queue); return s && [`${word}: без світла ${hours(count(s, '1'))}`, `Вимкнення: ${outText(s)}`]; };
  if (S.nMorning && t.h >= 7 && t.h < 11) { const x = sum(t.iso, 'Сьогодні'); if (x && once('m' + t.iso)) notify(...x, 'sum'); }
  if (S.nTomorrow && t.h >= 20) { const x = sum(addDays(t.iso, 1), 'Завтра'); if (x && once('t' + t.iso)) notify(...x, 'sum'); }
}
function onAlerts(a) {
  const was = S.lastAlert, dot = a.level === 'yellow' ? '🟡' : '🔴';
  if (S.nAlerts) {
    if (a.active && !was?.active) notify(`${dot} ${a.kind}!`, `${a.threat ? a.threat + ' · ' : ''}${a.place}. Негайно прямуйте до найближчого укриття!`, 'alert', true);
    else if (a.active && was.level !== a.level) notify(`${dot} Рівень небезпеки ${a.level === 'red' ? 'підвищено до червоного' : 'знижено до жовтого'}`, `${a.place}. ${a.kind} триває.`, 'alert', true);
    else if (!a.active && was?.active) notify('🟢 Відбій тривоги', `${was.place}. Будьте обережні!`, 'alert');
  }
  S.lastAlert = a; save();
}
function onGrid(posts) {
  const was = emergency();
  S.grid = posts; save();
  if (S.nEmergency && emergency() && !was) notify('⚠️ Аварійні вимкнення', 'За повідомленням Укренерго графіки можуть не діяти. Зарядіть пристрої, поки є світло.', 'em', true);
}
function onNews(list) {
  const top = list[0];
  if (!top) return;
  if (S.nNews && S.lastNews && top.at > S.lastNews && !isQuiet()) notify('Новини Полтави', top.title, 'news');
  S.lastNews = Math.max(S.lastNews, top.at); save();
}

/* ───────── Картки ───────── */
const card = (html, cls = '') => `<section class="card ${cls}">${html}</section>`;
const head = (icon, text, extra = '') => `<div class="head">${ic(icon)}<h2>${text}</h2>${extra}</div>`;
const go = (to, html, cls = '') => `<a class="${cls}" href="#/${to}">${html}</a>`;
/** Кнопка в заголовку картки, що веде до цілого розділу; вигляд — як у застосунку. */
const more = (to, text) => go(to, `${text}${ic('right')}`, 'morelink');
const fail = (key, text, url) => (D[key].error ? `<p class="muted">${text} <a href="${url}" target="_blank" rel="noopener">Відкрити джерело</a></p>` : '<div class="skel"></div>');

/** Перший візит: чергу обирають просто на сторінці, решта порталу доступна одразу. */
const pickCard = () => card(`${head('bulb', 'Коли у вас буде світло?')}<p class="big">Оберіть свою чергу</p>${queueGrid(null)}<button class="btn soft" data-act="address">${ic('search')}Не знаю чергу — знайти за адресою</button>`, 'hero raised');
/** На головній світло — один із блоків: коротко й без вимоги обирати чергу. */
function lightCard() {
  const a = S.onboarded ? analyze(S.queue) : null, t = kyiv();
  if (!S.onboarded) return card(`${head('bulb', 'Графік світла', `<button class="icon" data-act="hide" data-v="home:hero" aria-label="Сховати блок «Світло»">${ic('x')}</button>`)}<p class="muted">Якщо потрібно, оберіть свою чергу — тут з'явиться відлік до вимкнення.</p><a class="btn soft" href="#/svitlo">Обрати чергу</a>`, 'light');
  if (!a) return card(`${head('bulb', esc(qName(S.queue)))}${D.schedule.error || S.fetchedAt ? `<p class="muted">${D.schedule.error ? 'Джерела графіка не відповідають.' : 'Графіка на сьогодні немає.'}</p>` : '<div class="skel"></div>'}<a class="btn soft" href="#/svitlo">Відкрити графік</a>`);
  return card(`${head('bulb', esc(qName(S.queue)), more('svitlo', 'Графік'))}<div><p class="state ${a.off ? 't-danger' : 't-ok'}">${a.off ? 'Світла немає' : 'Світло є'}</p><p>${changeText(a)}</p></div>${a.change ? `<p class="left">${a.off ? 'До увімкнення' : 'До вимкнення'} <strong id="count" role="timer"></strong></p>` : ''}${bar(a.today, t.sec - t.s)}`, 'light');
}
function hero() {
  if (!S.onboarded) return pickCard();
  const a = analyze(S.queue), t = kyiv();
  if (!a && !D.schedule.error && !S.fetchedAt) return card(`<div class="dial"><svg viewBox="-128 -128 256 256" aria-hidden="true"><circle class="track wait" r="100"/></svg></div><div class="info"><div><p class="state">${esc(qName(S.queue))}</p><p class="muted" role="status">Завантажую графік…</p></div><div class="skel"></div></div>`, 'hero raised power');
  if (!a) {
    const msg = D.schedule.error ? 'Джерела графіка не відповідають. Перевірте інтернет — спробуємо ще раз за пів хвилини.'
      : S.fetchedAt && S.noToday ? 'Обленерго не опублікувало графік на сьогодні. Можливо, відключень за графіком немає — звіряйтеся з офіційними повідомленнями.' : 'Завантажую графік…';
    return card(`<div class="empty">${ic('bulb', 'big')}<div><b>${esc(qName(S.queue))}</b><p>${msg}</p></div></div>
      <div class="row"><button class="btn soft" data-act="refresh">Оновити</button><button class="btn ghost" data-act="queues">Змінити чергу</button></div>`, 'raised');
  }
  const [tt, tx] = tip(a), stale = Date.now() - S.fetchedAt > 30 * MIN;
  const warn = S.noToday ? 'Обленерго прибрало графік на сьогодні зі свого сайту — він може вже не діяти.' : stale ? `Дані від ${kyiv(S.fetchedAt).hhmm} — можуть бути неактуальні. Натисніть, щоб оновити.` : '';
  const tom = slotsOf(addDays(t.iso, 1), S.queue), outs = (s, now) => runs(s).filter(r => r.off).map(r => `<li class="${r.to <= now ? 'past' : r.from <= now ? 'cur' : ''}">${slotTime(r.from)}–${slotTime(r.to)}</li>`).join('') || '<li class="none">без вимкнень</li>';
  const offSum = s => (count(s, '1') ? `без світла ${hours(count(s, '1'))}` : 'світло весь день');
  return card(`<div class="dial">${dial(a.today, t.sec / 60 | 0)}<div><strong id="count" role="timer"></strong><span>${a.change ? (a.off ? 'до увімкнення' : 'до вимкнення') : 'до кінця графіка'}</span></div></div><div class="info">
    <div><p class="state ${a.off ? 't-danger' : 't-ok'}">${a.off ? 'Світла немає' : 'Світло є'}</p><p>${changeText(a)}${a.change && !a.nextOpen ? ` на ${dur(a.nextLen)}` : ''}</p></div>
    ${warn ? `<button class="note warn" data-act="refresh">${ic('warn')}<span>${warn}</span></button>` : ''}
    <div class="outs"><h3>Сьогодні ${offSum(a.today)}</h3><ul>${outs(a.today, t.slot)}</ul></div>${tom ? `<div class="outs"><h3>Завтра ${offSum(tom)}</h3><ul>${outs(tom, -1)}</ul></div>` : ''}
    <p class="tip">${ic('bulb')}<span><b>${esc(tt)}.</b> ${esc(tx)}</span></p>
    ${reportRow(a)}<div class="line"><button class="btn soft" data-act="queues">Змінити чергу</button><small>${D.schedule.busy ? 'Оновлюю…' : `Оновлено ${ago(S.fetchedAt)}`}</small></div></div>`, 'hero raised power');
}
function reportText(r) {
  const d = dur(r.min);
  return { match: 'Збігається з графіком — дякуємо!', early: r.off ? `Світло вимкнули на ${d} раніше за графіком` : `Світло дали на ${d} раніше за графіком`,
    late: r.off ? `Світло ще не дали — запізнення ${d}` : `Світло ще не вимкнули — запізнення ${d}`, unplanned: r.off ? 'Вимкнення поза графіком' : 'Світло є поза графіком' }[r.kind];
}
function reportRow() {
  if (!S.reportsOn) return '';
  const r = S.reports.findLast(x => x.queue === S.queue && Date.now() - x.at < 2 * HOUR);
  return `<div class="report"><span>${r ? esc(reportText(r)) : 'Як у вас зараз?'}</span><button class="chip" data-act="report" data-v="0">Світло є</button><button class="chip" data-act="report" data-v="1">Немає</button></div>`;
}
function alertTile() {
  const a = alertNow();
  if (!a) return ['—', D.alerts.error ? 'не вдалося перевірити' : 'перевіряю…', 't-warn'];
  return a.active ? [esc(a.threat || a.kind), `${a.place}${a.since ? ' · з ' + a.since : ''}`, a.level === 'yellow' ? 't-warn' : 't-danger'] : ['Немає', 'У Полтаві спокійно', 't-ok'];
}
const online = () => Object.values(D.transport.data || {}).reduce((a, b) => a + b, 0);
const num = n => n.toFixed(2).replace('.', ',');
/** Курс НБУ — тонкий рядок біля цін; поки даних немає, місця не займає. */
const rates = () => { const c = D.currency.data; return c ? `<p class="rates"><span>Курс НБУ<span class="vh"> на ${esc(c.date)}</span></span><b><i aria-hidden="true">$</i><span class="vh">Долар </span>${num(c.usd)}</b><b><i aria-hidden="true">€</i><span class="vh">Євро </span>${num(c.eur)}</b></p>` : ''; };
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Ненав'язливо: одна картка внизу головної; закрили — не показуємо 60 днів. На iPhone застосунку немає. */
const promo = () => (ios || Date.now() - S.promoHiddenAt < 60 * DAY ? '' : card(`<img src="${mark()}" alt="" width="44" height="44"><div><b>«Ритм» для Android</b><p>Нагадає про світло й тривогу, навіть коли браузер закрито. Віджети, без реклами, безкоштовно.</p>
  <a href="#/zastosunok">Завантажити й дізнатися більше</a></div><button class="icon" data-act="hidePromo" aria-label="Сховати">${ic('x')}</button>`, 'promo'));

/** Телеграм-бот: сповіщення працюють і тоді, коли сайт закрито, зокрема на iPhone. */
const botLink = (cls = '') => `<a class="wide ${cls}" href="${BOT}" target="_blank" rel="noopener">${ic('bell')}<span>Бот у Telegram: тривоги, зміни графіка й нагадування перед вимкненням</span>${ic('right')}</a>`;
function alertCard() {
  const a = alertNow(), list = D.shelters.data?.list || [];
  const n = list.filter(s => !s.p).length;
  return card(head('warn', 'Тривога й укриття') + (a ? a.active ? `<p class="big ${a.level === 'yellow' ? 't-warn' : 't-danger'}">${esc(a.threat || a.kind)}</p><p>${a.threat ? `${esc(a.kind)} · ` : ''}${esc(a.place)}${a.since ? ` · з ${a.since}` : ''} · ${a.level === 'yellow' ? 'жовтий' : 'червоний'} рівень. Пройдіть у найближче укриття.</p>`
    : '<p class="big t-ok">Тривог зараз немає</p>' : `<p class="big t-warn">${D.alerts.error ? 'Не вдалося перевірити' : 'Перевіряю…'}</p>${D.alerts.error ? '<p class="muted">Стежте за сиренами та застосунком <a href="https://map.ukrainealarm.com" target="_blank" rel="noopener">«Повітряна тривога»</a>.</p>' : ''}`)
    + `<hr><p class="sub">${ic('home')} ${n ? `Укриттів: ${n} · пунктів незламності: ${list.length - n}` : 'Реєстр укриттів ДСНС'}</p>${go('ukryttia', 'Укриття на мапі', 'btn soft')}`);
}
const LEVELS = { unknown: ['Нових повідомлень немає', ''], ok: ['Без обмежень', 't-ok'], schedules: ['Діють графіки відключень', 't-warn'], attack: ['Атака на енергосистему', 't-warn'], emergency: ['Аварійні відключення', 't-danger'] };
function gridCard() {
  const posts = S.grid.filter(p => Date.now() - p.at < 32 * HOUR), known = D.grid.at || posts.length;
  if (!known) return card(head('bulb', 'Укренерго · Полтавщина') + fail('grid', 'Повідомлення не завантажилися.', 'https://t.me/s/Ukrenergo'));
  const [text, tone] = LEVELS[X.gridSummary(posts)];
  return card(head('bulb', 'Укренерго · Полтавщина', posts.length > 1 ? `<button class="chip acc" data-act="grid" aria-expanded="${gridOpen}">${gridOpen ? 'Згорнути' : `Усі (${posts.length})`}${ic(gridOpen ? 'up' : 'down')}</button>` : '')
    + `<p class="big dot ${tone}">${text}</p>${posts[0]?.text.toLowerCase().includes('полтав') ? '<p class="t-warn small">Полтавщину згадано прямо</p>' : ''}`
    + posts.slice(0, gridOpen ? 10 : 1).map(p => `<a class="post" href="${esc(p.url)}" target="_blank" rel="noopener"><small>${ago(p.at)}</small><span class="${gridOpen ? '' : 'clamp'}">${esc(p.text)}</span></a>`).join('')
    + '<p class="end"><a href="https://t.me/Ukrenergo" target="_blank" rel="noopener">Канал Укренерго</a></p>');
}
const link = (to, icon, title, big, small) => go(to, `${head(icon, title)}<div class="line"><div><p class="big">${big}</p><p class="muted">${small}</p></div>${ic('right', 'acc')}</div>`, 'card');
function cinemaCard() {
  const films = D.cinema.data?.[kyiv().iso], next = films && Object.entries(films).flatMap(([t, s]) => s.map(x => [x.time, t])).filter(x => x[0] >= kyiv().hhmm).sort()[0];
  if (films && next) {
    const now = kyiv().hhmm, soon = Object.entries(films).map(([t, s]) => [t, s.filter(x => x.time >= now).map(x => x.time).sort()]).filter(x => x[1].length).sort((a, b) => (a[1][0] < b[1][0] ? -1 : 1));
    return card(`${head('film', 'Кіно сьогодні', more('afisha', 'Усі сеанси'))}<div>${soon.slice(0, 3).map(([t, s]) => `<div class="item"><span>${esc(t)}</span><strong>${s.slice(0, 2).join(', ')}</strong></div>`).join('')}</div><small>Multiplex, ТРЦ «Екватор»</small>`);
  }
  return link('afisha', 'film', 'Кіно · Multiplex Екватор', films ? `Сьогодні фільмів: ${Object.keys(films).length}` : D.cinema.error ? 'Розклад не завантажився' : D.cinema.data ? 'Сьогодні сеансів немає' : 'Завантажую…', next ? `Найближчий: ${next[0]} · ${esc(next[1])}` : 'Розклад сеансів');
}
const gamesCard = () => link('ihry', 'play', 'Ігри', 'Скоротати час без світла', 'Працюють без інтернету');
const P = createPortal({ S, D, esc, ic, card, head, go, more, fail, ago, hours, count, qName, ios, paint: () => paint() });
const C = createPrices({ S, esc, ic, card, head, more, rates,
 paint: () => paint(), save });
const W = createWeather({ D, ic, card, head, fail });
const V = createVenues({ D, esc, ic, card, openText: P.openText, paint: () => paint(), toast: t => toast(t) });
const H = createHero({ S, D, ic, esc, card, go, analyze, qName, alertTile, online, paint: () => paint() });
const M = createCity({ esc, ic, card, head, go });
const T = createBoard({ S, D, QUEUES, esc, ic, analyze, qName, changeText, bar, alertTile, emergency, paint: () => paint() });
const CARDS = { ...P.cards, hero: lightCard, prices: C.card, now: H.view, cinema: cinemaCard };
const NAMES = { hero: 'Світло', prices: 'Ціни на продукти', now: 'Вітання й фото міста', news: 'Новини', events: 'Афіша', phones: 'Телефони', version: 'Що нового в «Ритмі»', cinema: 'Кіно' };

/* ───────── Екрани ───────── */
const wide = matchMedia('(min-width: 900px)');
/** Дві колонки на широкому екрані; sides ('LRL…') каже, куди яку картку, без нього — по черзі. */
/** Другорядні переходи зі сторінки світла. На телефоні бот є рядком угорі, а табло не потрібне, тож замість картки — одна кнопка. */
const usefulCard = () => {
  const row = (icon, title, text) => `${ic(icon)}<span>${title}<small>${text}</small></span>${ic('right')}`;
  return card(`${head('bulb', 'Корисне')}<div><a class="item" href="${BOT}" target="_blank" rel="noopener">${row('bell', 'Бот у Telegram', 'Тривоги, зміни графіка й нагадування перед вимкненням')}</a>${go('svitlo/statystyka', row('chart', 'Статистика', 'Скільки годин без світла'), 'item')}${go('tablo', row('screen', 'Табло на весь екран', 'Для телевізора чи монітора'), 'item only-big')}</div>`, 'useful') + go('svitlo/statystyka', `${ic('chart')}<span>Статистика: скільки годин без світла</span>${ic('right')}`, 'wide useful-phone');
};
function columns(list, sides) {
  const cards = list.map((html, i) => ({ html, side: sides?.[i] })).filter(c => c.html);
  if (!wide.matches) return `<div class="col">${cards.map(c => c.html).join('')}</div>`;
  const col = side => `<div class="col">${cards.filter((c, i) => (c.side || 'LR'[i % 2]) === side).map(c => c.html).join('')}</div>`;
  return `<div class="cols">${col('L')}${col('R')}</div>`;
}
/**
 * Те саме, але картки самі розходяться так, щоб колонки були однакової висоти: міряємо їх у прихованому блоці.
 * Залишок у кілька пікселів добирає CSS (.cols.even). Перша картка завжди ліворуч, sides — бажані місця.
 * Без потреби картки не переставляємо: не тоді, коли щось розгорнуто, і не заради дрібниць.
 */
let placed = { key: '', sides: '' };
function evenColumns(list, sides) {
  const at = list.map((html, i) => i).filter(i => list[i]), cards = at.map(i => list[i]), want = at.map(i => sides[i]).join('');
  if (!wide.matches) return columns(cards);
  const view = $('#view'), key = `${route}|${day}|${at}`, same = placed.key === key;
  if (!(same && (gridOpen || pastOpen || $('details[open]', view)))) {
    const probe = document.createElement('div');
    probe.className = 'cols'; probe.style.cssText = 'height:0;overflow:hidden;visibility:hidden';
    probe.innerHTML = `<div>${cards.map(c => `<div>${c}</div>`).join('')}</div>`;
    view.append(probe);
    const tall = [...probe.firstChild.children].map(e => e.offsetHeight + 14);
    probe.remove();
    const gap = p => Math.abs(tall.reduce((a, h, i) => a + (p[i] === 'L' ? h : -h), 0));
    let best = '', cost = Infinity;
    for (let m = 0; m < 1 << (cards.length - 1); m++) {
      const p = cards.map((_, i) => (i && m >> (i - 1) & 1 ? 'R' : 'L')).join(''), c = gap(p) + 8 * [...p].filter((x, i) => x !== want[i]).length;
      if (c < cost) { cost = c; best = p; }
    }
    if (!same || gap(placed.sides) > gap(best) + 60) placed = { key, sides: best };
  }
  return columns(cards, placed.sides).replace('class="cols"', 'class="cols even"');
}
const orderOf = area => [...S.order[area].filter(k => DEFAULTS.order[area].includes(k)), ...DEFAULTS.order[area].filter(k => !S.order[area].includes(k))];
const visible = area => orderOf(area).filter(k => !S.hidden.includes(`${area}:${k}`));
function board(area, extra = []) {
  if (!editing) return `<div class="bento">${[...visible(area).map(k => [k, CARDS[k]()]), ['promo', extra.join('')]].filter(x => x[1]).map(([k, h]) => `<div class="b-${k}">${h}</div>`).join('')}</div>`;
  // Редагування: справжні плитки, але без натискань усередині — лише «сховати» й ручка для перетягування.
  const tile = k => { const v = `${area}:${k}`; return `<div class="tile-edit b-${k}${drag?.v === v ? ' slot' : ''}" data-tile="${v}"><div class="shake"><div class="hold" inert>${CARDS[k]()}</div>
    <button class="corner off" data-act="hide" data-v="${v}" aria-label="Сховати «${NAMES[k]}»">${ic('x')}</button><button class="corner grab" data-act="grab" data-v="${v}" aria-label="Перетягнути «${NAMES[k]}». Стрілки на клавіатурі теж рухають плитку">${ic('move')}</button></div></div>`; };
  const changed = orderOf(area).join() !== DEFAULTS.order[area].join() || orderOf(area).some(k => S.hidden.includes(`${area}:${k}`));
  const tiles = visible(area).map(tile), away = orderOf(area).filter(k => S.hidden.includes(`${area}:${k}`));
  return card(`<div class="line"><p>Тягніть плитку за кнопку в правому верхньому куті. Хрестик ховає плитку.</p><div class="row">${changed ? `<button class="btn ghost" data-act="resetTiles" data-v="${area}">Скинути</button>` : undo ? `<button class="btn ghost" data-act="undoTiles">Повернути як було</button>` : ''}<button class="btn" data-act="edit">Готово</button></div></div>${away.length ? `<div class="row"><small>Сховані:</small>${away.map(k => `<button class="chip" data-act="hide" data-v="${area}:${k}" aria-label="Повернути «${NAMES[k]}»">${ic('plus')}${NAMES[k]}</button>`).join('')}</div>` : ''}`, 'edit-note')
    + `<div class="bento">${tiles.join('')}</div>`;
}
const tilesNow = () => [...document.querySelectorAll('#view [data-tile]')];
/** Змінює розкладку, а плитки плавно роз'їжджаються на нові місця. */
function glide(change) {
  const was = new Map(tilesNow().map(e => [e.dataset.tile, e.getBoundingClientRect()]));
  change(); save(); paint();
  for (const e of tilesNow()) {
    e.getAnimations().forEach(a => a.cancel());
    const a = was.get(e.dataset.tile), b = e.getBoundingClientRect(), x = a ? a.left - b.left : 0, y = a ? a.top - b.top : 0;
    if ((x || y) && !calm.matches) e.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
}
/** Ставить плитку на місце іншої. */
function placeTile(v, over) {
  const [area, key] = v.split(':'), l = orderOf(area), to = l.indexOf(over.split(':')[1]), from = l.indexOf(key);
  if (to < 0 || to === from) return;
  l.splice(from, 1); l.splice(to, 0, key);
  undo = null;
  glide(() => {
    S.order = { ...S.order, [area]: l };
    // Спершу переносимо сам вузол, щоб картинки в плитках не перезавантажувалися.
    const el = tilesNow().find(e => e.dataset.tile === v), other = tilesNow().find(e => e.dataset.tile === over);
    if (el && other && el.parentNode === other.parentNode) other[to > from ? 'after' : 'before'](el);
  });
}
function dragStart(e, grab) {
  const el = grab.closest('[data-tile]'), r = el.getBoundingClientRect(), ghost = document.createElement('div');
  e.preventDefault();
  ghost.className = `flying ${el.dataset.tile.startsWith('home') ? 'bento' : ''}`;
  ghost.append(el.cloneNode(true));
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  document.body.append(ghost);
  drag = { v: el.dataset.tile, id: e.pointerId, ghost, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, last: null, swapped: 0 };
  try { document.documentElement.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ }
  paint();
  requestAnimationFrame(dragFrame);
}
function dragFrame() {
  if (!drag) return;
  const { x, y, x0, y0, ghost } = drag;
  ghost.style.translate = `${x - x0}px ${y - y0}px`;
  // Біля краю екрана сторінка сама прокручується.
  const top = 110, low = innerHeight - 120;
  if (y < top) scrollBy({ top: -Math.min(16, (top - y) / 5), behavior: 'instant' }); else if (y > low) scrollBy({ top: Math.min(16, (y - low) / 5), behavior: 'instant' });
  if (Date.now() - drag.swapped > 320) {
    const over = tilesNow().find(t => { const r = t.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.dataset.tile;
    // На одну плитку реагуємо раз, доки не зійдемо з неї, — інакше сусіди різного розміру мінялися б без кінця.
    if (!over || over === drag.v) drag.last = null;
    else if (over !== drag.last) { drag.last = over; drag.swapped = Date.now(); placeTile(drag.v, over); }
  }
  requestAnimationFrame(dragFrame);
}
function dragEnd() {
  if (!drag) return;
  const { ghost, v } = drag, el = tilesNow().find(t => t.dataset.tile === v);
  drag = null;
  const done = () => { ghost.remove(); paint(); };
  if (!el || calm.matches) return done();
  const a = ghost.getBoundingClientRect(), b = el.getBoundingClientRect(), [gx, gy] = (ghost.style.translate || '0px 0px').split(' ').map(parseFloat);
  ghost.animate([{ translate: ghost.style.translate }, { translate: `${gx + b.left - a.left}px ${(gy || 0) + b.top - a.top}px` }], { duration: 200, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' }).finished.then(done, done);
}
document.addEventListener('pointerdown', e => { const g = e.target.closest?.('[data-act=grab]'); if (g && !drag && !e.button) dragStart(e, g); });
document.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (drag?.id === e.pointerId) dragEnd(); });
document.addEventListener('keydown', e => {
  const g = editing && e.target.closest?.('[data-act=grab]'), step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  if (editing && e.key === 'Escape' && !drag) return ACT.edit();
  if (!g || !step) return;
  e.preventDefault();
  const [area, key] = g.dataset.v.split(':'), l = visible(area), over = l[l.indexOf(key) + step], v = g.dataset.v;
  if (over) { placeTile(v, `${area}:${over}`); $(`[data-act=grab][data-v="${v}"]`)?.focus(); }
});
const viewHome = () => (S.onboarded && emergency() ? `<div class="note danger">${ic('warn')}<span><b>Аварійні вимкнення</b>За повідомленням Укренерго графіки можуть не діяти.</span></div>` : '') + board('home', [promo()]) + botLink('botline');

function viewLight() {
  if (!S.onboarded) return `<div class="narrow col">${pickCard()}${botLink()}${gridCard()}${gamesCard()}</div>`;
  const t = kyiv(), next = addDays(t.iso, 1), iso = day === 'today' ? t.iso : next, isToday = iso === t.iso, s = slotsOf(iso, S.queue);
  const tabs = `<div class="seg" role="group" aria-label="День">${[['today', 'Сьогодні', t.iso], ['next', 'Завтра', next]].map(([k, n, d]) => `<button data-act="day" data-v="${k}" aria-pressed="${day === k}">${n} · ${dm(d)}</button>`).join('')}</div>`;
  if (!s) return hero() + tabs + card(`<div class="empty">${ic('cal', 'big')}<div><b>${isToday ? 'Графіка на сьогодні немає' : 'Графіка на завтра ще немає'}</b><p>${isToday ? 'Обленерго його не опублікувало.' : 'Обленерго зазвичай публікує його ввечері.'}</p></div></div><button class="btn soft" data-act="refresh">Оновити</button>`) + evenColumns([places(t), gridCard(), gamesCard()], 'LRL');
  const list = runs(s), on = count(s, '0'), longest = Math.max(0, ...list.filter(r => !r.off).map(r => r.to - r.from));
  const past = isToday ? list.filter(r => r.to <= t.slot) : [], rest = list.filter(r => !past.includes(r));
  const rowOf = (r, i) => { const cur = isToday && r.from <= t.slot && r.to > t.slot; return `<li class="${r.off ? 'off' : 'on'}${cur ? ' cur' : ''}"><i></i><div><b>${slotTime(r.from)}–${slotTime(r.to)}</b><span>${r.off ? 'Світла немає' : 'Світло є'}</span></div><div><small>${dur((r.to - r.from) * 30)}</small>${cur ? '<em>Зараз</em>' : isToday && i === 1 ? '<em class="next">Далі</em>' : ''}</div></li>`; };
  const summary = card(`<div class="line"><div><h2 class="title">${esc(qName(S.queue))}</h2><small>Оновлено ${kyiv(latest(iso).at).hhmm}</small></div><button class="icon box" data-act="share" data-v="${iso}" aria-label="Поділитися графіком">${ic('share')}</button></div>
    ${isToday ? `<p class="nowtag">Зараз ${t.hhmm}</p>` : ''}${bar(s, isToday ? t.sec - t.s : null)}
    <div class="legend"><span class="on">Світло є · ${hours(on)}</span><span class="off">Світла немає · ${hours(SLOTS - on)}</span></div>
    <div class="row chips"><span class="tagc on">${Math.round(on / SLOTS * 100)}% зі світлом</span><span class="tagc">Макс. вікно світла: ${dur(longest * 30)}</span></div>`);
  const ints = card(`${head('clock', 'Усі інтервали')}${past.length ? `<button class="more" data-act="past" aria-expanded="${pastOpen}">${pastOpen ? 'Сховати минулі' : `Ще минулих: ${past.length}`}${ic(pastOpen ? 'up' : 'down')}</button>` : ''}<ul class="ints">${pastOpen ? past.map(r => rowOf(r, -1)).join('') : ''}${rest.map(rowOf).join('')}</ul>`);
  return hero() + tabs + botLink('narrow botline') + evenColumns([summary, ints, places(t), compare(iso, s, isToday ? t.slot : 0), history(iso), accuracy(), gridCard(), gamesCard(), usefulCard()], 'LRLRLLLRR');
}
function places(t) {
  return card(head('pin', 'Світло в моїх місцях') + (S.places.length ? S.places.map(p => { const a = analyze(p.queue, t); return `<div class="item"><span><b>${esc(p.label)}</b> · ${p.queue}<small>${a ? changeText(a) : 'Графіка немає'}</small></span>${a ? `<span class="pill ${a.off ? 'off' : 'on'}"><i></i>${a.off ? 'Немає' : 'Є'}</span>` : ''}</div>`; }).join('')
    : '<p class="muted">Додайте місця — дім, роботу, батьків — і тут буде видно, де зараз є світло.</p>') + `<button class="btn soft" data-act="addPlace">${ic('plus')}Додати місце</button>`);
}
function compare(iso, s, from) {
  const other = QUEUES.includes(S.compare) && S.compare !== S.queue ? S.compare : QUEUES.find(q => q !== S.queue), o = slotsOf(iso, other);
  const both = o && [...s].map((c, i) => (c === '0' && o[i] === '0' ? '0' : '1')).join(''), wins = both ? runs(both).filter(r => !r.off) : [], next = wins.find(r => r.to > from);
  return card(`${head('bulb', 'Порівняти з іншим графіком')}<p class="muted">Спільні години зі світлом: зручно бути на зв'язку, попрацювати чи зайти в гості.</p>
    <label class="select">Порівняти з<select data-act="compare">${QUEUES.filter(q => q !== S.queue).map(q => `<option value="${q}" ${q === other ? 'selected' : ''}>${esc(qName(q))}</option>`).join('')}</select></label>
    ${both ? `<p class="muted">Світло в обох (${hours(count(both, '0'))}):</p><p class="wins">${wins.map(r => `${slotTime(r.from)}–${slotTime(r.to)}`).join(', ') || 'Спільних годин немає'}</p>${next ? `<p><b>Найближче спільне вікно: ${slotTime(next.from)}–${slotTime(next.to)}</b></p>` : ''}` : '<p class="muted">Графіка для порівняння немає.</p>'}`);
}
function history(iso) {
  const list = (S.versions[iso] || []).filter((v, i, a) => v.q[S.queue] && v.q[S.queue] !== a[i - 1]?.q[S.queue]);
  return card(`${head('refresh', 'Історія змін за день')}<p class="muted">${list.length > 1 ? `Змін, які помітив цей браузер: ${list.length - 1}` : 'Змін на цей день цей браузер не помітив.'}</p>${[...list].reverse().map(v => `<div class="item"><span class="dot"><b>${kyiv(v.at).hhmm}</b></span><small>Без світла ${hours(count(v.q[S.queue], '1'))}</small></div>`).join('')}`);
}
function accuracy() {
  const r = S.reports.filter(x => x.queue === S.queue);
  if (!S.reportsOn || !r.length) return '';
  const n = k => r.filter(x => x.kind === k).length;
  return card(`${head('chart', 'Звірка з реальністю')}<p class="big">${Math.round(n('match') / r.length * 100)}% збігів</p><p class="muted">Відміток: ${r.length} · раніше: ${n('early')} · пізніше: ${n('late')} · поза графіком: ${n('unplanned')}</p>`);
}
function viewTransport() {
  const d = D.transport.data;
  if (!d) return card(fail('transport', 'gps.poltava.ua не відповідає.', 'https://gps.poltava.ua/'));
  return `${go('transport/usi', `${ic('pin')}<span>Усі машини на мапі · ${online()}</span>${ic('right')}`, 'wide top')}` + columns([['trol', 'Тролейбуси'], ['bus', 'Автобуси']].map(([t, n]) => card(head('bus', n) + X.ROUTES.filter(r => r.type === t).sort((a, b) => (d[b.id] > 0) - (d[a.id] > 0)).map(r =>
    go(`transport/${r.id}`, `<b class="num ${t}">${r.num}</b><span>${esc(r.name)}<small>${d[r.id] ? `На лінії: ${d[r.id]}` : 'Зараз немає на лінії'}</small></span>${ic('right')}`, `item${d[r.id] ? '' : ' dim'}`)).join(''))));
}
const outTabs = on => `<nav class="seg" aria-label="Куди піти">${[['', 'Кіно й події'], ['zaklady', 'Заклади й дозвілля']].map(([k, n]) => `<a href="#/afisha${k && '/' + k}"${k === on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
/** Кіно — перший блок афіші: дні, фільми й сеанси; довгий список згорнуто. */
function cinemaBlock() {
  const d = D.cinema.data, title = head('film', 'Кіно · Multiplex Екватор');
  if (!d) return card(title + fail('cinema', 'Розклад не завантажився.', X.CINEMA_URL));
  const today = kyiv(), days = Object.keys(d).filter(k => k >= today.iso).sort(), cur = days.includes(cinemaDay) ? cinemaDay : days[0];
  if (!cur) return card(`${title}<p class="muted">Сеансів поки немає.</p>`);
  const label = k => (k === today.iso ? 'Сьогодні' : k === addDays(today.iso, 1) ? 'Завтра' : new Date(k + 'T12:00Z').toLocaleDateString('uk-UA', { weekday: 'short', timeZone: 'UTC' }));
  const films = Object.entries(d[cur]), few = 4;
  return card(`${title}<div class="scroll">${days.map(k => `<button class="chip" data-act="cinemaDay" data-v="${k}" aria-pressed="${k === cur}">${label(k)} · ${dm(k)}</button>`).join('')}</div>
    <div class="films">${(cinemaAll ? films : films.slice(0, few)).map(([name, list]) => `<div><h3>${esc(name)}</h3><div class="sessions">${list.map(s =>
    (cur === today.iso && s.time < today.hhmm ? `<span class="ses gone">${s.time}<small>${esc(s.format)}</small></span>` : `<a class="ses" href="${esc(s.url)}" target="_blank" rel="noopener">${s.time}<small>${esc(s.format)}</small></a>`)).join('')}</div></div>`).join('')}</div>
    ${films.length > few ? `<button class="btn soft" data-act="cinemaAll" aria-expanded="${cinemaAll}">${cinemaAll ? 'Згорнути' : `Показати всі фільми (${films.length})`}</button>` : ''}
    <p class="muted small">Натисніть на час, щоб купити квиток на сайті <a href="${X.CINEMA_URL}" target="_blank" rel="noopener">Multiplex</a>.</p>`);
}
const viewGames = () => `<p class="foot">Щоб скоротати час без світла. Працюють без інтернету.</p>` + Object.entries(GAMES).map(([k, g]) => go(`ihry/${k}`, `<i style="background:${g.tint}">${ic({ connect: 'plug', catch: 'bulb', reaction: 'clock' }[k])}</i><span><b>${g.title}</b><small>${g.text}</small><em style="color:${g.tint}">${record(k)}</em></span>${ic('right')}`, 'card game')).join('');

/* ───────── Налаштування ───────── */
const isOn = key => (key === 'notify' ? S.notify && canNotify() : !!S[key]);
const sw = (key, title, text = '', disabled = false) => `<button class="item sw" role="switch" aria-checked="${isOn(key)}" data-act="toggle" data-v="${key}" ${disabled ? 'disabled' : ''}><span>${title}${text ? `<small>${text}</small>` : ''}</span><i></i></button>`;
const chips = (key, list) => `<div class="row chips">${list.map(([v, n]) => `<button class="chip" data-act="set" data-k="${key}" data-v="${esc(v)}" aria-pressed="${String(S[key]) === String(v)}">${n}</button>`).join('')}</div>`;
const entry = (to, icon, title, text) => go(to, `${ic(icon, 'acc')}<span>${title}<small>${text}</small></span>${ic('right')}`, 'item');
const viewSettings = () => card(entry('nal/cherha', 'pin', 'Черга та місця', `${S.onboarded ? esc(qName(S.queue)) : 'Не обрано'} · місць: ${S.places.length}`) + entry('nal/spov', 'bell', 'Сповіщення', S.notify && canNotify() ? 'Увімкнено, поки сайт відкрито' : 'Вимкнено')
  + entry('nal/vyhliad', 'palette', 'Вигляд', 'Тема, колір, скло, мова')
  + entry('nal/dani', 'refresh', 'Оновлення та дані', S.fetchedAt ? `Оновлено ${ago(S.fetchedAt)}` : 'Ще не оновлювалося') + entry('nal/pro', 'info', 'Про «Ритм»', 'Джерела, приватність, застосунок для Android'), 'narrow');
const langCard = () => { let own = ''; try { own = localStorage.ritmLang || ''; } catch { /* вибору немає */ } return card(`${head('globe', 'Мова')}<div class="row chips">${[['', 'Мова пристрою'], ['uk', 'Українська'], ['en', 'English']].map(([v, n]) => `<button class="chip" data-act="lang" data-v="${v}" aria-pressed="${own === v}"${v ? ' translate="no"' : ''}>${n}</button>`).join('')}</div>${EN ? '<p class="muted small">Новини, вулиці й назви товарів показуємо мовою джерела.</p>' : ''}`); };
const hoursList = v => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === v ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
const SUB = {
  cherha: ['Черга та місця', () => (!S.onboarded ? pickCard() : card(`${head('bulb', 'Основна черга')}<p class="big">${esc(qName(S.queue))}</p><p class="muted">Її графік — у розділі «Світло», на головній та в нагадуваннях.</p><div class="row"><button class="btn soft" data-act="queues">Змінити</button><button class="btn ghost" data-act="address">Знайти за адресою</button><button class="btn ghost" data-act="forget">Не стежити за світлом</button></div>`))
    + card(`${head('pin', 'Мої місця')}${S.places.map((p, i) => `<div class="item"><span><b>${esc(p.label)}</b><small>Черга ${p.queue}</small></span><button class="icon ${p.notify ? 'acc' : ''}" data-act="placeBell" data-v="${i}" aria-pressed="${!!p.notify}" aria-label="Сповіщення для «${esc(p.label)}»">${ic('bell')}</button><button class="icon" data-act="placeDel" data-v="${i}" aria-label="Видалити «${esc(p.label)}»">${ic('trash')}</button></div>`).join('') || '<p class="muted">Місць поки немає.</p>'}
    <p class="muted small">Дзвіночок — сповіщення й для цього місця.</p><button class="btn soft" data-act="addPlace">${ic('plus')}Додати місце</button>`)],
  spov: ['Сповіщення', () => { const off = !S.notify || !canNotify(); return card(sw('notify', 'Сповіщення на цьому пристрої', !('Notification' in window) ? (ios ? 'На iPhone спершу додайте сайт на початковий екран' : 'Цей браузер їх не підтримує') : Notification.permission === 'denied' ? 'Заборонено в налаштуваннях браузера — дозвольте там' : 'Працюють, поки сайт відкрито, зокрема у фоновій вкладці')
    + (ios ? '' : `<p class="muted small">Щоб нагадування приходили й тоді, коли браузер закрито, є <a href="#/zastosunok">застосунок для Android</a>.</p>`))
    + card(`${head('bulb', 'Світло')}${sw('nLight', 'Нагадувати про перемикання', 'Перед вимкненням і увімкненням світла', off)}<p class="muted">За скільки хвилин</p>${chips('lead', [5, 10, 15, 30, 60].map(n => [n, n]))}${sw('nChanges', 'Зміни графіка', 'Коли графік змінюється або виходить на завтра', off)}${sw('nEmergency', 'Аварійні вимкнення', 'Навіть у тихі години', off)}${sw('nMorning', 'Зведення на сьогодні', 'Зранку: скільки вимкнень сьогодні', off)}${sw('nTomorrow', 'Зведення на завтра', 'Увечері: скільки вимкнень і коли', off)}`)
    + card(`${head('warn', 'Тривоги й новини')}${sw('nAlerts', 'Повітряні тривоги', 'Не єдине джерело: зважайте на сирени', off)}${sw('nNews', 'Новини Полтави', '', off)}`)
    + card(`${sw('quiet', 'Тихі години', 'Сповіщення про світло й новини не надходять, а зміни графіка чекають ранку')}${S.quiet ? `<div class="row"><label class="select">Тиша з<select data-act="num" data-k="quietFrom">${hoursList(S.quietFrom)}</select></label><label class="select">до<select data-act="num" data-k="quietTo">${hoursList(S.quietTo)}</select></label></div>${S.quietFrom === S.quietTo ? '<p class="t-warn small">Початок і кінець збігаються — тиша не діє.</p>' : ''}` : ''}<button class="btn ghost" data-act="testNotify" ${off ? 'disabled' : ''}>Надіслати тестове сповіщення</button>`); }],
  vyhliad: ['Вигляд', () => langCard() + card(`${head('palette', 'Тема')}<div class="themes">${[['light', 'Світла'], ['dark', 'Темна'], ['system', 'Як у системі']].map(([v, n]) => `<button data-act="set" data-k="theme" data-v="${v}" aria-pressed="${S.theme === v}">${themeArt(v)}<span>${n}</span></button>`).join('')}</div><p class="muted">Колір</p><div class="row swatches">${ACCENTS.map(([n, c], i) => `<button data-act="set" data-k="accent" data-v="${i}" aria-pressed="${S.accent === i}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join('')}</div>
    ${sw('amoled', 'Чорний фон у темній темі', 'Економить заряд на OLED-екранах')}${sw('glass', 'Ефект скла', 'Вимкніть на слабкому пристрої')}${sw('reportsOn', 'Звірка з реальністю', 'Відмітки «світло є / немає» на головній: наскільки точний графік')}`)],
  dani: ['Оновлення та дані', () => card(`${head('refresh', 'Графік')}<p class="muted">Основне джерело — сайт АТ «Полтаваобленерго». Якщо він не відповідає, графік дає «Лапка Світла».${S.fetchedAt && S.source ? ` Зараз показано графік ${S.source === 'lapka' ? 'з «Лапки Світла»' : 'із сайту обленерго'}.` : ''} Поки сторінка відкрита, графік перевіряється щохвилини, у фоновій вкладці — раз на 3 хвилини.</p><p>${S.fetchedAt ? `Оновлено ${ago(S.fetchedAt)}` : 'Ще не оновлювалося'}${D.schedule.error ? ' · <span class="t-warn">остання спроба невдала</span>' : ''}</p><button class="btn soft" data-act="refresh">Оновити зараз</button>`)
    + card(`${head('trash', 'Дані на пристрої')}<p class="muted">Черга, місця, налаштування й відмітки зберігаються лише в цьому браузері.</p><button class="btn ghost" data-act="reset">Стерти дані «Ритму»</button>`)],
  pro: ['Про «Ритм»', () => card(`<div class="about"><img src="${mark()}" alt="" width="56" height="56"><div><h2 class="title">Ритм</h2><p class="muted">Графіки відключень світла в Полтаві та все про місто</p></div></div><p class="muted">Неофіційний некомерційний проєкт, не пов'язаний із Полтаваобленерго, Укренерго чи органами влади. Дані можуть бути неточними або запізнюватися: для важливих рішень звіряйтеся з офіційними джерелами, а під час тривоги — з офіційними сигналами.</p>`)
    + (ios ? '' : card(`${head('phone', 'Застосунок для Android')}<p class="muted">Додатково: сповіщення при закритому застосунку, віджети, плитка у шторці, дублювання в Telegram.</p><div class="row"><a class="btn soft" href="${RELEASES}" target="_blank" rel="noopener">Завантажити</a><a class="btn ghost" href="#/zastosunok">Докладніше</a></div>`))
    + card(`${head('info', 'Джерела даних')}<ul class="src">${[['Графіки, черга за адресою', 'Полтаваобленерго',
 'https://www.poe.pl.ua/disconnection/power-outages/'], ['Запасні графіки', 'Лапка Світла', 'https://lapka.help'], ['Енергосистема', 'Укренерго', 'https://t.me/Ukrenergo'], ['Тривоги', 'Повітряна тривога', 'https://map.ukrainealarm.com'], ['Укриття', 'ДСНС, «Полтава Цифрова»', 'https://online.poltava.ua/map/near'], ['Транспорт', 'gps.poltava.ua', 'https://gps.poltava.ua'], ['Новини', 'Суспільне Полтава', 'https://suspilne.media/poltava/'], ['Новини', 'Коло', 'https://kolo.news'], ['Новини', 'Полтавська хвиля', 'https://poltavawave.com.ua'], ['Новини', '0532.ua', 'https://www.0532.ua'], ['Афіша', 'Internet-bilet', 'https://poltava.internet-bilet.ua'], ['Афіша', 'Karabas', 'https://poltava.karabas.com'], ['Афіша', 'Concert.ua', 'https://concert.ua'], ['Заклади міста', 'OpenStreetMap', 'https://www.openstreetmap.org/copyright'], ['Курси', 'НБУ', 'https://bank.gov.ua'], ['Погода й повітря', 'Open-Meteo (CC BY 4.0)', 'https://open-meteo.com'], ['Кіно', 'Multiplex', X.CINEMA_URL], ['Ціни', 'Сільпо', 'https://silpo.ua'], ['Ціни', 'АТБ', 'https://www.atbmarket.com'], ['Ціни', 'METRO, Zakaz.ua', 'https://metro.zakaz.ua'], ['Мапа', 'OpenStreetMap (ODbL)', 'https://www.openstreetmap.org/copyright']]
      .map(([a, b, u]) => `<li><span>${a}</span><a href="${u}" target="_blank" rel="noopener">${b}</a></li>`).join('')}</ul><p class="muted small">Без облікових записів і аналітики. <a href="${REPO}/issues/new/choose" target="_blank" rel="noopener">Повідомити про помилку</a> · <a href="${REPO}/blob/main/LICENSE" target="_blank" rel="noopener">Ліцензія</a></p>`)]
};

/* ───────── Маршрути й малювання ───────── */
/** Мініатюра теми: шапка, циферблат і рядки тексту. */
function themeArt(v) {
  const art = (bg, c, ink) => `<rect width="120" height="80" fill="${bg}"/><rect x="8" y="8" width="26" height="5" rx="2.500" fill="${ink}"/><rect x="8" y="20" width="104" height="52" rx="8" fill="${c}"/><circle cx="34" cy="46" r="15" fill="none" stroke="#22c55e" stroke-width="5"/><path d="M34 31a15 15 0 0 1 13 7.500" fill="none" stroke="#ff6b35" stroke-width="5"/><rect x="60" y="36" width="42" height="6" rx="3" fill="${ink}"/><rect x="60" y="48" width="30" height="5" rx="2.500" fill="${ink}" opacity=".4"/>`;
  const light = art('#e3ebf3', '#fff', '#0b1b2e'), dark = art(S.amoled ? '#000' : '#0a1322', S.amoled ? '#161c26' : '#1a2b46', '#f4f7fa');
  return `<svg viewBox="0 0 120 80" aria-hidden="true">${v === 'light' ? light : v === 'dark' ? dark : `${light}<g style="clip-path:polygon(100% 0, 100% 100%, 0 100%)">${dark}</g>`}</svg>`;
}
const ACCENTS = [['Неон', '#38bdf8'], ['Бурштин', '#f59e0b'], ['Смарагд', '#34d399'], ['Рожевий', '#f472b6'], ['Помаранчевий', '#fb923c']];
function screen() {
  const [a, b] = route.split('/'), v = P.views;
  const game = GAMES[b], r = X.ROUTES.find(x => x.id === b);
  if (a === 'nal' && SUB[b]) return { nav: 'nal', title: SUB[b][0], back: 'nal', html: () => `<div class="narrow col">${SUB[b][1]()}</div>` };
  if (a === 'transport' && b) return { nav: 'transport', title: r ? `${r.kind} ${r.num}` : 'Транспорт на мапі', back: 'transport', mount: el => mountTransport(el, r) };
  if (a === 'afisha' && b === 'zaklady') return { nav: 'afisha', title: 'Куди піти', html: () => outTabs(b) + V.view() };
  if (a === 'ihry' && game) return { nav: 'svitlo', title: game.title, back: 'ihry', mount: el => { el.innerHTML = '<div class="gameroot"></div>'; return startGame(b, el.firstElementChild); } };
  if (a === 'svitlo' && b === 'statystyka') return { nav: 'svitlo', title: 'Статистика світла', back: 'svitlo', html: S.onboarded ? v.statystyka : viewLight, enter: () => S.onboarded && P.loadHistory() };
  return {
    svitlo: { nav: 'svitlo', title: 'Світло', html: viewLight }, novyny: { nav: 'novyny', title: 'Новини Полтави', html: v.novyny },
    tsiny: { nav: 'tsiny', title: 'Ціни на продукти', html: C.view }, afisha: { nav: 'afisha', title: 'Афіша', html: () => outTabs('') + cinemaBlock() + v.afisha() },
    misto: { nav: 'misto', title: 'Про Полтаву', html: M.view },
    tablo: { nav: 'tablo', title: 'Табло', html: T.view, enter: () => { stopView = T.start(); } },
    pohoda: { nav: 'pohoda', title: 'Погода в Полтаві', back: '', html: W.view },
    transport: { nav: 'transport', title: 'Транспорт', html: viewTransport },
    ukryttia: { nav: 'dovidnyk', title: 'Укриття', back: 'dovidnyk', mount: mountShelters }, ihry: { nav: 'svitlo', title: 'Ігри', back: 'svitlo', html: () => `<div class="narrow col">${viewGames()}</div>` },
    dovidnyk: { nav: 'dovidnyk', title: 'Довідник', html: () => alertCard() + v.dovidnyk() }, zastosunok: { nav: 'zastosunok', title: 'Застосунок', html: v.zastosunok },
    dopomoha: { nav: 'dopomoha', title: 'Допомога', html: v.dopomoha }, menu: { nav: 'menu', title: 'Усі розділи', html: () => v.menu() + langCard() }, nal: { nav: 'nal', title: 'Налаштування', html: viewSettings }
  }[a] || { nav: '', html: viewHome };
}
const SKIES = [['auto', 'за погодою', 'cloud'], ['snow', 'сніг', 'snow'], ['rain', 'дощ', 'rain'], ['off', 'вимкнено', 'nosky']];
const IN_TABS = ['', 'novyny', 'tsiny', 'svitlo'];
function paint() {
  const sc = screen(), a = S.onboarded ? analyze(S.queue) : null, al = alertNow();
  if (a && sc.nav === 'svitlo') document.documentElement.dataset.power = a.off ? 'off' : 'on'; else delete document.documentElement.dataset.power;
  const home = !sc.title;
  $('#queue').hidden = !S.onboarded || home;
  $('#edit').hidden = !home; $('#edit').setAttribute('aria-pressed', editing);
  put($('#edit'), ic(editing ? 'check' : 'edit'));
  document.documentElement.toggleAttribute('data-editing', editing);
  const w = D.weather.data, dot = al ? (al.active ? 'off' : 'on') : '';
  $('#wx').hidden = !w;
  if (w) put($('#wx'), `${ic(skyIcon(w.text, w.night))}<b>${w.temp}°</b><i class="${dot}"></i><span class="vh">${w.text}. Тривога: ${al ? (al.active ? 'є' : 'немає') : 'невідомо'}. Прогноз погоди</span>`);
  const [, skyName, skyIc] = SKIES.find(x => x[0] === S.sky) || SKIES[0];
  $('#sky').hidden = !home; $('#sky').setAttribute('aria-label', `Опади на тлі: ${skyName}. Змінити`); $('#sky').title = `Опади на тлі: ${skyName}`;
  put($('#sky'), ic(skyIc));
  // «За погодою»: те, що йде надворі; коли сухо, взимку — сніг, в інші пори — нічого.
  const real = w && { rain: 'rain', storm: 'rain', snow: 'snow' }[skyIcon(w.text)], winter = [12, 1, 2].includes(+kyiv().iso.slice(5, 7));
  fall(S.sky === 'off' ? '' : S.sky === 'snow' || S.sky === 'rain' ? S.sky : real || (winter ? 'snow' : ''));
  put($('#queue'), `<i class="${a ? (a.off ? 'off' : 'on') : ''}"></i><span class="vh">${a ? (a.off ? 'Світла немає' : 'Світло є') : 'Світло'}: </span>${esc(qName(S.queue))}`);
  put($('#crumb'), sc.title ? `${sc.back != null ? `<a class="back" href="#/${sc.back}">${ic('left')}Назад</a>` : ''}<h1>${sc.title}</h1>` : '<h1 class="vh">Ритм — портал Полтави</h1>');
  put($('#alarm'), al?.active ? `<a class="alarm ${al.level}" href="#/ukryttia">${ic('warn')}<span><b>${esc(al.kind)}${al.threat ? `: ${esc(al.threat.toLowerCase().replace('міг-31к', 'МіГ-31К'))}` : ''}${al.since ? ` · з ${al.since}` : ''}</b>${esc(al.place)}. Пройдіть у найближче укриття.</span>${ic('right')}</a>` : '');
  for (const el of document.querySelectorAll('#menu a, #tabs a, #gear')) {
    const to = el.hash.slice(2), on = to === sc.nav || (to === 'menu' && !!el.closest('#tabs') && !IN_TABS.includes(sc.nav));
    if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  }
  const own = route === PAGE.route;
  if ($('#about')) $('#about').hidden = !own;
  document.title = own ? PAGE.title : sc.title ? `${sc.title} — Ритм` : 'Ритм — портал Полтави: новини, ціни, афіша, світло';
  if (sc.html) put($('#view'), sc.html());
  tick(false);
}
/** Окрема сторінка розділу (tsiny.html тощо, їх збирає pages.ps1): без # в адресі відкриває свій розділ. */
const PAGE = { route: document.documentElement.dataset.page || '', title: document.title };
/** Приводить наявні вузли до нового вигляду: плавні переходи, прокрутка й відкриті картинки не збиваються. */
function morph(a, b) {
  const need = b.childNodes.length;
  [...b.childNodes].forEach((y, i) => {
    const x = a.childNodes[i];
    if (!x) return a.append(y);
    if (x.nodeName !== y.nodeName || x.id !== y.id || (x.nodeName === 'IMG' && x.getAttribute('src') !== y.getAttribute('src'))) return x.replaceWith(y);
    if (x.nodeType !== 1) { if (x.data !== y.data) x.data = y.data; return; }
    for (const { name, value } of y.attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
    for (const { name } of [...x.attributes]) if (!y.hasAttribute(name) && name !== 'data-in' && name !== 'data-closing' && !(name === 'open' && x.nodeName === 'DETAILS')) x.removeAttribute(name);
    morph(x, y);
    if (x.nodeName === 'SELECT') x.selectedIndex = Math.max(0, [...x.options].findIndex(o => o.hasAttribute('selected')));
    if (x.dataset?.live) x.value = y.getAttribute('value') || '';
  });
  while (a.childNodes.length > need) a.lastChild.remove();
}
/** Перемальовує лише те, що змінилося, і повертає фокус клавіатури на місце. */
function put(el, html) {
  if (el.src === html) return;
  const f = el.contains(document.activeElement) ? document.activeElement : null;
  if (f?.matches('input, select')) { f.addEventListener('blur', () => setTimeout(paint, 300), { once: true }); return; }
  const key = f && (f.dataset.act ? `[data-act="${f.dataset.act}"]${f.dataset.k ? `[data-k="${f.dataset.k}"]` : ''}${f.dataset.v != null ? `[data-v="${CSS.escape(f.dataset.v)}"]` : ''}` : f.getAttribute('href') ? `[href="${CSS.escape(f.getAttribute('href'))}"]` : null);
  if (el.firstChild) { const t = document.createElement('template'); t.innerHTML = html; globalThis.ritmTranslate?.(t.content); morph(el, t.content); } else el.innerHTML = html;
  el.src = html;
  const again = key && $(key, el);
  if (again && again !== document.activeElement) again.focus({ preventScroll: true });
}
/** Зміна вигляду через View Transitions; без підтримки або з вимкненою анімацією — одразу. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let vt = null;
function transit(kind, change) {
  if (!document.startViewTransition || calm.matches || document.hidden) { change(); return null; }
  const r = document.documentElement, t = vt = document.startViewTransition(change);
  r.dataset.vt = kind;
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => { if (vt === t) delete r.dataset.vt; });
  return t;
}
/** Нова тема розходиться колом від натиснутої кнопки. */
function lookFrom(el) {
  const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  transit('theme', () => { look(); paint(); })?.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 450, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
}
let enterTimer;
function navigate() {
  route = decodeURIComponent((location.hash || `#/${PAGE.route}`).replace(/^#\/?/, ''));
  // Розділів «Кіно» й «Місто» вже немає; старі посилання ведуть туди, куди переїхав їхній вміст.
  const moved = { kino: 'afisha', poltava: 'misto' }[route];
  if (moved != null) return location.replace('#/' + moved);
  editing = false; undo = null; drag?.ghost.remove(); drag = null;
  stopView?.(); stopView = null;
  const view = $('#view'), sc = screen();
  view.src = null; view.innerHTML = '';
  view.className = sc.mount ? 'mounted' : 'enter';
  clearTimeout(enterTimer); enterTimer = setTimeout(() => view.classList.remove('enter'), 1000);
  scrollTo(0, 0);
  paint();
  if (sc.mount) stopView = sc.mount(view);
  sc.enter?.();
  if (!route && !S.hidden.includes("home:prices")) C.wantHome();
  schedule();
}
function mountTransport(el, r) {
  el.innerHTML = `<p class="foot">${r ? esc(r.name) : 'Усі маршрути, що зараз на лінії'}</p><div class="mapbox"><div class="map"></div><div class="keys"><span class="fwd">Прямий</span><span class="rev">Зворотний</span><span class="still">Стоїть</span></div><p class="live" role="status">Завантажую…</p></div>`;
  let dead = false, stop;
  const status = (t, ok) => { const s = $('.live', el); if (s) { s.textContent = t; s.classList.toggle('ok', ok); } };
  (async () => {
    try {
      const counts = r ? null : D.transport.data || await X.loadTransport();
      stop = await transportMap($('.map', el), { route: r, online: counts, onStatus: status });
      if (dead) stop();
    } catch { status("Немає зв'язку з gps.poltava.ua", false); }
  })();
  return () => { dead = true; stop?.(); };
}
function mountShelters(el) {
  el.innerHTML = `<button class="btn go">Де я? Найближчі укриття</button><div id="near" role="status"></div><div class="scroll"><button class="chip" data-f="all" aria-pressed="true">Усі укриття</button><button class="chip" data-f="open" aria-pressed="false">Відкриті постійно</button><button class="chip" data-f="points" aria-pressed="true">Пункти незламності</button></div>
    <div class="keys flat"><span style="--c:#16a34a">Відкрите</span><span style="--c:#f59e0b">Обмежено</span><span style="--c:#9ca3af">Не готове</span><span style="--c:#2563eb">Пункт</span></div>
    <div class="mapbox"><div class="map"></div></div><p class="foot" id="regdate"></p>`;
  let dead = false, m, open = false, points = true;
  const near = $('#near', el), btn = $('.go', el);
  el.onclick = async e => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f && m) {
      if (f === 'points') points = !points; else open = f === 'open';
      for (const b of el.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === 'points' ? points : (b.dataset.f === 'open') === open);
      m.filter(open, points);
    }
    if (!e.target.closest('.go') || !m) return;
    btn.disabled = true; btn.textContent = 'Визначаю, де ви…';
    try { await m.locate(); } catch (err) { near.innerHTML = `<p class="t-warn">${esc(err.message)}</p>`; }
    btn.disabled = false; btn.textContent = 'Де я? Найближчі укриття';
  };
  (async () => {
    try {
      const data = D.shelters.data || await X.savedShelters();
      if (dead) return;
      m = await shelterMap($('.map', el), data.list, list => {
        near.innerHTML = list.map(s => `<a class="item" href="${s.url}" target="_blank" rel="noopener"><span><b>${esc(s.t || 'Укриття')}</b><small>${esc(s.a)} · ${esc(s.ac)}</small></span><em>${s.d < 1000 ? Math.round(s.d / 10) * 10 + ' м' : (s.d / 1000).toFixed(1).replace('.', ',') + ' км'}</em></a>`).join('');
      });
      $('#regdate', el).textContent = `Реєстр ДСНС, «Полтава Цифрова» · дані від ${dm(kyiv(data.at).iso)}`;
      if (dead) m?.stop();
    } catch { if (!dead) near.innerHTML = '<p class="t-warn">Мапа укриттів не завантажилася. Спробуйте <a href="https://online.poltava.ua/map/near" target="_blank" rel="noopener">«Полтава Цифрова»</a>.</p>'; }
  })();
  return () => { dead = true; el.onclick = null; m?.stop(); };
}

/* ───────── Вікна ───────── */
const dlg = $('#dialog');
let dialog = null;
function openDialog(d) { dialog = d; d.draw(); if (!dlg.open) dlg.showModal(); }
const closeDialog = () => dlg.close();
dlg.addEventListener('close', () => { dialog = null; dlg.innerHTML = ''; paint(); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(); });
const dhead = (t, sub = '', close = true) => `<div class="dhead"><div><h2>${t}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${close ? `<button class="icon box" data-act="close" aria-label="Закрити">${ic('x')}</button>` : ''}</div>`;
const queueGrid = cur => `<div class="queues">${QUEUES.map(q => { const a = analyze(q); return `<button data-act="pick" data-v="${q}" aria-pressed="${q === cur}">${q}${a ? `<small class="${a.off ? 't-danger' : 't-ok'}">${a.off ? (EN ? 'power off' : 'немає') : 'є світло'}</small>` : ''}</button>`; }).join('')}</div>`;
const pickQueue = () => openDialog({
  draw() {
    dlg.innerHTML = dhead('Черга', 'Для якої черги показувати графік') + (S.places.length ? `<h3>Мої місця</h3>${S.places.map(p => `<button class="item" data-act="pick" data-v="${p.queue}"><span><b>${esc(p.label)}</b></span><em>${p.queue}</em></button>`).join('')}` : '') + `<h3>Усі черги</h3>${queueGrid(S.onboarded ? S.queue : null)}
      <div class="row"><button class="btn soft" data-act="address">${ic('search')}Знайти за адресою</button><button class="btn ghost" data-act="addPlace">${ic('plus')}Додати місце</button></div>`;
  },
  pick(q) { setQueue(q); closeDialog(); }
});
const addPlace = (queue = null, label = '') => openDialog({
  draw() {
    dlg.innerHTML = dhead('Нове місце', 'Основна черга не зміниться') + `<label class="field">Назва<input id="plabel" maxlength="24" value="${esc(label)}" placeholder="Робота"></label><h3>Черга</h3>${queueGrid(queue)}
      <div class="row"><button class="btn soft" data-act="address">${ic('search')}Знайти за адресою</button><button class="btn" data-act="savePlace">Зберегти місце</button></div><p class="t-danger" id="perr" role="alert"></p>`;
  },
  pick(q) { label = $('#plabel').value; queue = q; this.draw(); },
  save() {
    label = $('#plabel').value.trim();
    if (!label || !queue) { $('#perr').textContent = !label ? 'Впишіть назву місця.' : 'Оберіть чергу.'; return; }
    S.places = [...S.places.filter(p => p.label !== label), { label, queue, notify: false }]; save(); closeDialog();
  },
  found(q, addr) { addPlace(q, $('#plabel')?.value || addr); }, place: true
});
function address(done) {
  let step = 0, street, house, list = null, q = '', error = '', result = null;
  const load = async f => { error = ''; list = null; d.body(); try { list = await f(); } catch { error = 'Сайт обленерго не відповідає. Перевірте інтернет і спробуйте ще раз.'; } if (dialog === d) d.body(); };
  const start = () => { step = 0; q = ''; result = null; d.draw(); load(X.streets); };
  const pickStreet = s => { street = s; step = 1; q = ''; result = null; d.draw(); load(() => X.houses(s.id)); };
  const d = {
    draw() {
      dlg.innerHTML = dhead('Черга за адресою', 'Полтава · дані «Полтаваобленерго»', true) + (step ? `<button class="item" data-act="addr" data-v="s"><span><b>${esc(street.name)}</b></span><em>змінити</em></button>` : '') + (step === 2 ? `<button class="item" data-act="addr" data-v="h"><span><b>Будинок ${esc(house.name)}</b></span><em>змінити</em></button>` : `<label class="field">${step ? 'Номер будинку' : 'Вулиця'}<input id="addrq" autocomplete="off" placeholder="${step ? '12' : 'Соборності'}"></label>`) + '<div id="addrlist" aria-live="polite"></div>';
      const input = $('#addrq');
      if (input) { input.oninput = () => { q = input.value; d.body(); }; input.focus(); }
    },
    body() {
      const box = $('#addrlist'), p = t => `<p class="muted">${t}</p>`;
      if (!box) return;
      if (error) { box.innerHTML = `${p(error)}<button class="btn soft" data-act="addr" data-v="r">Повторити</button>`; return; }
      if (step === 2) {
        box.innerHTML = !result ? p('Дізнаюся чергу…') : result.kind === 'queue' ? `<p class="muted">Ваша черга</p><p class="huge">${result.queue}</p>${result.message ? p('Зараз за адресою: ' + esc(result.message)) : ''}<button class="btn" data-act="addr" data-v="ok">Обрати чергу ${result.queue}</button>`
          : result.kind === 'several' ? p("У цьому будинку кілька підключень — різні під'їзди чи квартири можуть бути в різних чергах. Точну чергу знайдіть за особовим рахунком.") + `<a class="btn soft" href="${X.POE_ACCOUNT}" target="_blank" rel="noopener">Відкрити пошук за особовим рахунком</a>` : p('Ця адреса не входить до графіків погодинних відключень. ' + esc(result.message));
        return;
      }
      if (!list) { box.innerHTML = p(step ? 'Завантажую будинки…' : 'Завантажую список вулиць…'); return; }
      const n = X.normalize(q);
      if (!step && !n) { box.innerHTML = p('Почніть вводити назву вулиці — без «вул.» і «просп.».'); return; }
      const hit = step ? list.filter(x => X.normalize(x.name).startsWith(n)) : [...list.filter(x => X.streetKey(x.name).startsWith(n)), ...list.filter(x => !X.streetKey(x.name).startsWith(n) && X.normalize(x.name).includes(n))];
      box.innerHTML = hit.slice(0, 60).map(x => `<button class="item" data-act="addr" data-v="i${list.indexOf(x)}"><span>${esc(x.name)}</span>${ic('right')}</button>`).join('') || p(step ? 'Такого будинку в списку немає.' : 'Такої вулиці не знайшлося. Перевірте написання.');
    },
    async addr(v) {
      if (v === 's') return start();
      if (v === 'h') return pickStreet(street);
      if (v === 'r') return step === 2 ? d.find() : step ? pickStreet(street) : start();
      if (v === 'ok') return done(result.queue, `${street.name.replace(/^\S+\.\s*/, '')}, ${house.name}`.slice(0, 24));
      const x = list[+v.slice(1)];
      if (!step) return pickStreet(x);
      house = x; d.find();
    },
    async find() {
      step = 2; result = null; error = ''; d.draw(); d.body();
      const h = house;
      try { const r = await X.lookup(street.id, h.name); if (h !== house) return; result = r; } catch { error = 'Сайт обленерго не відповідає. Перевірте інтернет і спробуйте ще раз.'; }
      if (dialog === d && step === 2) d.body();
    }
  };
  openDialog(d); load(X.streets);
}
function setQueue(q) { const first = !S.onboarded; S.queue = q; S.onboarded = true; if (first) toast(`Черга ${q}. Нагадування можна ввімкнути в налаштуваннях`); pastOpen = false; tipSeed++; save(); paint(); schedule(); if (first && route.endsWith('statystyka')) P.loadHistory(); }
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 5000); }
async function askNotify() {
  if (!('Notification' in window)) return false;
  return (Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission) === 'granted';
}
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('Не вдалося скопіювати'); } }

/* ───────── Дії ───────── */
const ACT = {
  ...P.act, ...C.act, ...V.act, ...T.act,
  hide(v) { undo = null; const off = S.hidden.includes(v); S.hidden = off ? S.hidden.filter(k => k !== v) : [...S.hidden, v]; save(); paint(); if (!off && !editing) toast(`Блок «${NAMES[v.split(":")[1]]}» сховано. Повернути можна кнопкою з олівцем угорі`); },
  forget() { S.onboarded = false; save(); paint(); toast('Графік світла більше не показуємо. Чергу можна обрати знову'); },
  async refresh() { tipSeed++; await run('schedule'); toast(D.schedule.error ? 'Джерела графіка не відповідають. Показую збережений графік.' : 'Графік оновлено'); },
  queues: pickQueue, close: closeDialog, addPlace: () => addPlace(), pick: v => (dialog ? dialog.pick(v) : setQueue(v)), addr: v => dialog?.addr(v), savePlace: () => dialog?.save(),
  address() { const from = dialog; const found = from?.found?.bind(from); address(found || ((q) => { setQueue(q); closeDialog(); toast(`Обрано чергу ${q}`); })); },
  sky() { const i = SKIES.findIndex(x => x[0] === S.sky), next = SKIES[(i + 1) % SKIES.length]; S.sky = next[0]; save(); paint(); toast(`Опади на тлі: ${next[1]}${calm.matches && next[0] !== 'off' ? '. Анімацію вимкнено в налаштуваннях пристрою' : ''}`); },
  season(v) { H.season(v); },
  edit() { editing
 = !editing; undo = null; if (editing) scrollTo(0, 0); paint(); }, grab() {},
  resetTiles(area) { undo = { order: S.order, hidden: S.hidden }; glide(() => { S.order = { ...S.order, [area]: DEFAULTS.order[area] }; S.hidden = S.hidden.filter(k => !k.startsWith(area + ':')); }); },
  undoTiles() { const u = undo; undo = null; if (u) glide(() => Object.assign(S, u)); },
  day(v) { day = v; paint(); }, past() { pastOpen = !pastOpen; paint(); }, grid() { gridOpen = !gridOpen; paint(); }, cinemaDay(v) { cinemaDay = v; paint(); }, cinemaAll() { cinemaAll = !cinemaAll; paint(); },
  hidePromo() { S.promoHiddenAt = Date.now(); save(); paint(); },
  report(v) {
    const a = analyze(S.queue), off = v === '1';
    if (!a) return;
    const [kind, min] = off === a.off ? ['match', 0] : a.change && a.secs / 60 <= 180 ? ['early', a.secs / 60] : a.since <= 180 ? ['late', a.since] : ['unplanned', 0];
    S.reports = [...S.reports.filter(r => Date.now() - r.at < 30 * DAY), { at: Date.now(), queue: S.queue, off, kind, min: Math.round(min) }]; save(); paint();
  },
  async share(iso) {
    const s = slotsOf(iso, S.queue), text = [`Черга ${S.queue} · ${dm(iso)}\nБез світла ${hours(count(s, '1'))}: ${outText(s)}`].map(x => x.split('\n').map(tr).join('\n')) + `\n${location.origin}${location.pathname}`;
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* скасували */ } } else copy(text, 'Графік скопійовано');
  },
  async toggle(k) {
    const next = !isOn(k);
    if (k === 'notify' && next && !(await askNotify())) { toast('Браузер не дозволив сповіщення'); paint(); return; }
    S[k] = next;
    save(); look(); paint();
  },
  set(v, el) { const k = el.dataset.k; S[k] = typeof DEFAULTS[k] === 'number' ? +v : v; save(); if (k === 'theme' || k === 'accent') lookFrom(el); else { look(); paint(); } },
  /** '' — мова пристрою; без значення — інша мова. */
  lang(v) { try { if (v === '') delete localStorage.ritmLang; else localStorage.ritmLang = v || (EN ? 'uk' : 'en'); } catch { /* без сховища вибір не запам'ятати */ } location.reload(); },
  mode(_, el) { S.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; save(); lookFrom(el); },
  placeBell(i) { S.places[i].notify = !S.places[i].notify; save(); paint(); },
  placeDel(i) { const [p] = S.places.splice(i, 1); save(); paint(); toast(`Місце «${p.label}» видалено`); },
  testNotify: () => notify('Ритм', 'Сповіщення працюють', 'test'),
  reset() { if (!confirm(tr('Стерти чергу, місця, налаштування й відмітки «Ритму» в цьому браузері?'))) return; wiped = true; Object.keys(localStorage).filter(k => k.startsWith('ritm')).forEach(k => localStorage.removeItem(k)); location.hash = ''; location.reload(); }
};
/** Списки <details> розкриваються й закриваються плавно; повторне натискання розвертає рух із того ж місця. */
const folding = new WeakMap();
document.addEventListener('click', e => {
  const s = e.target.closest('summary'), d = s?.parentElement;
  if (!d || e.target.closest('a') || calm.matches) return;
  e.preventDefault();
  const from = d.offsetHeight, opening = !d.open || d.hasAttribute('data-closing'), shut = () => { const c = getComputedStyle(d); return s.offsetHeight + parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom); };
  folding.get(d)?.cancel();
  d.open = true; d.toggleAttribute('data-closing', !opening);
  const move = d.animate({ height: [`${from}px`, `${opening ? d.offsetHeight : shut()}px`], overflow: ['hidden', 'hidden'] }, { duration: 300, easing: 'cubic-bezier(.22, .8, .3, 1)' });
  folding.set(d, move);
  move.onfinish = () => { if (!opening) d.open = false; d.removeAttribute('data-closing'); folding.delete(d); };
});
document.addEventListener('click', e => {
  const el = e.target.closest('button[data-act]');
  if (el && !el.disabled) ACT[el.dataset.act]?.(el.dataset.v, el);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset?.act === 'priceShop') { C.shop(el.value); el.blur(); paint(); return; }
  if (el.dataset?.act === 'newsSource') { P.source(el.value); el.blur(); paint(); return; }
  if (el.dataset?.act === 'compare') S.compare = el.value; else if (el.dataset?.act === 'num') S[el.dataset.k] = +el.value; else return;
  save(); el.blur(); paint();
});
document.addEventListener('input', e => { if (e.target.dataset?.live === 'price') C.live(e.target.value); else if (e.target.dataset?.live === 'bag') C.bag(e.target.value); else if (e.target.dataset?.live === 'venue') V.live(e.target.value); else if (e.target.dataset?.live) P.live(e.target.dataset.live, e.target.value); });

/* ───────── Вигляд і хід часу ───────── */
const darkSys = matchMedia('(prefers-color-scheme: dark)');
function look() {
  const light = S.theme === 'light' || (S.theme === 'system' && !darkSys.matches), r = document.documentElement;
  r.dataset.theme = light ? 'light' : S.amoled ? 'amoled' : 'dark';
  r.dataset.accent = S.accent;
  r.toggleAttribute('data-noglass', !S.glass);
  season();
  $('meta[name=theme-color]').content = light ? '#eef3f8' : S.amoled ? '#000000' : '#0a1322';
  $('#mode').setAttribute('aria-label', light ? 'Увімкнути темну тему' : 'Увімкнути світлу тему');
}
/** Знак залежить від пори року й теми: обидві можуть змінитися, поки вкладка відкрита. */
function season() {
  const tab = $('link[rel=icon]'); if (tab.getAttribute('href') !== logo()) tab.href = logo();
  for (const i of document.querySelectorAll('img[src^="img/season-"]')) if (i.getAttribute('src') !== mark()) i.src = mark();
}
let minute = '';
function tick(full = true) {
  const t = kyiv(), el = $('#count');
  if (el) { const a = analyze(S.queue, t); if (a) el.innerHTML = clock(a.secs).replace(/\d/g, '<i>$&</i>'); }
  if (!full) return;
  checkReminders(t);
  schedule();
  if (minute !== t.hhmm) { minute = t.hhmm; season(); paint(); }
}
darkSys.addEventListener('change', look);
wide.addEventListener('change', paint);
addEventListener('hashchange', () => transit('nav', navigate));
addEventListener('scroll', () => document.documentElement.toggleAttribute('data-scrolled', scrollY > 8), { passive: true });
for (const type of ['load', 'error']) document.addEventListener(type, e => { if (e.target.closest?.('.ph')) e.target.dataset.in = type === 'load' ? 'yes' : 'no'; }, true);
addEventListener('online', () => { for (const k in D) D[k].tried = 0; schedule(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); } });

look();
if (EN) for (const b of document.querySelectorAll('#top .lang, .langfoot')) { const name = 'Українська'; b.textContent = b.classList.contains('lang') ? 'УК' : name; b.lang = 'uk'; b.title = name; b.setAttribute('aria-label', name); }
navigate();
setInterval(tick, 1000);
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
// Без цього слухача Safari на iPhone не показує стан натискання (:active).
addEventListener('touchstart', () => {}, { passive: true });
