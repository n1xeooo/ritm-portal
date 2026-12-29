// Джерела даних і розбір відповідей — ті самі правила, що в застосунку «Ритм».
import { API_BASE } from './config.js';

export const SLOTS = 48;
export const QUEUES = [1, 2, 3, 4, 5, 6].flatMap(q => [`${q}.1`, `${q}.2`]);

/* ───────── Час: завжди київський, де б не був відвідувач ───────── */
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});
export function kyiv(ms = Date.now()) {
  const p = Object.fromEntries(fmt.formatToParts(ms).map(x => [x.type, x.value]));
  const h = +p.hour, m = +p.minute, s = +p.second;
  return { iso: `${p.year}-${p.month}-${p.day}`, h, m, s, sec: h * 3600 + m * 60 + s, slot: h * 2 + (m >= 30 ? 1 : 0), hhmm: `${p.hour}:${p.minute}` };
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dm = iso => `${iso.slice(8)}.${iso.slice(5, 7)}`;
export const slotTime = s => `${String(s >> 1).padStart(2, '0')}:${s % 2 ? '30' : '00'}`;

/* ───────── Мережа ───────── */
async function get(url, opts = {}, timeout = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { cache: 'no-store', ...opts, signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}
const json = text => JSON.parse(text.replace(/^\uFEFF+/, ''));
const api = (path, timeout) => get(`${API_BASE}/api/${path}`, {}, timeout);
const doc = html => new DOMParser().parseFromString(html, 'text/html');
const form = (key, value) => ({ method: 'POST', body: new URLSearchParams({ [key]: JSON.stringify(value) }) });
/** Лише http(s): чужий HTML не повинен підсунути javascript: у посилання. */
const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);

/* ───────── Графік: Полтаваобленерго ───────── */
const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const STATED = new RegExp(`(\\d{1,2})\\s+(${MONTHS.join('|')})\\s+(\\d{4})`);

/** { "4.2": "0011…" } — 48 півгодин, 1 = світла немає; null — графіка на цю дату немає. */
export function parseSchedule(html, iso) {
  // Якщо сайт віддав таблицю за іншу дату — це не наш графік.
  const d = html.match(STATED);
  if (d && `${d[3]}-${String(MONTHS.indexOf(d[2]) + 1).padStart(2, '0')}-${d[1].padStart(2, '0')}` !== iso) return null;
  const rows = {};
  for (const m of html.matchAll(/title="(\d\.\d): (\d{2}):(\d{2})–\d{2}:\d{2} — ([^"]+)"/g)) {
    const slot = (+m[2] * 60 + +m[3]) / 30;
    if (slot >= SLOTS || !Number.isInteger(slot)) continue;
    const row = rows[m[1]] ||= Array(SLOTS).fill(null);
    row[slot] ??= m[4].includes('Вимкнено') ? '1' : '0';
  }
  const out = {};
  for (const [q, row] of Object.entries(rows)) if (row.every(x => x !== null)) out[q] = row.join('');
  return Object.keys(out).length ? out : calmDay(html, iso);
}
/** Замість таблиці обленерго пише «застосування графіка … не прогнозується»: світло весь день. Якщо так вирішили вже протягом дня,
    відключення до того були справжні: since — з якої половини години діє скасування, а минулий день тоді невідомий (null). */
function calmDay(html, iso) {
  const text = html.replace(/<[^>]+>/g, ' ');
  if (!STATED.test(text) || !/застосування графіка[^.]*не прогнозується/i.test(text)) return null;
  const u = text.match(new RegExp(`Оновлено:\\s*${STATED.source}\\s+(\\d{1,2}):(\\d{2})`)), day = u && `${u[3]}-${String(MONTHS.indexOf(u[2]) + 1).padStart(2, '0')}-${u[1].padStart(2, '0')}`;
  if (iso < kyiv().iso && !(day < iso && day)) return null;
  const out = Object.fromEntries(QUEUES.map(q => [q, '0'.repeat(SLOTS)]));
  return Object.defineProperty(out, 'since', { value: day === iso ? +u[4] * 2 + (+u[5] >= 30 ? 1 : 0) : 0 });
}
/** Графік скасували серед дня: те, що вже минуло, лишаємо з попереднього варіанта. */
export const keepPast = (row, old, since) => (since && old ? old.slice(0, since) + row.slice(since) : row);
/** Кидає помилку, якщо сайт не відповів; null — сайт відповів, але графіка немає. */
export async function loadSchedule(iso) {
  const [y, m, d] = iso.split('-');
  return parseSchedule(await get('https://www.poe.pl.ua/customs/newgpv-info.php', form('seldate', { date_in: `${d}-${m}-${y}` })), iso);
}

const HALVES = { on: '00', off: '11', 'first-half-off': '10', 'second-half-off': '01' };
/** Відповідь «Лапки Світла» → { iso, days: [сьогодні, завтра] }, кожен день — як у parseSchedule. */
export function parseLapka(text) {
  const o = json(text), rows = o.operators.find(x => x.code === 'oblenergo').queues;
  const day = key => {
    const out = {};
    // Невідоме значення — не «світло є»: таку чергу пропускаємо.
    for (const q of rows) { const l = (q[key] || []).map(x => HALVES[x]); if (l.length === 24 && l.every(Boolean)) out[q.id] = l.join(''); }
    return Object.keys(out).length ? out : null;
  };
  return { iso: o.todayDateIso, days: [day('todaySlots'), day('tomorrowSlots')] };
}
/** Графік на сьогодні й завтра. Перше джерело обирає власник: «Лапка Світла» (ключ знає лише сервер) або обленерго (тоді /api/light каже off). Друге — запасне. */
export async function loadLight() {
  const iso = kyiv().iso;
  let off = false;
  const lapka = async path => {
    const text = await api(path, 10000); if (json(text).off) { off = true; return null; }
    const r = parseLapka(text); return r.iso === iso && r.days[0] ? { source: 'lapka', iso, days: r.days } : null;
  };
  const first = await lapka('light').catch(() => null); if (first) return first;
  const [a, b] = await Promise.allSettled([loadSchedule(iso), loadSchedule(addDays(iso, 1))]);
  if (off && !a.value) { const r = await lapka('light?backup=1').catch(() => null); if (r) return r; }
  if (a.status === 'rejected') throw a.reason;
  return { source: 'poe', iso, days: [a.value, b.value || null], since: a.value?.since || 0 };
}

/* ───────── Черга за адресою ───────── */

const POE = 'https://www.poe.pl.ua/customs/';
export const POE_ACCOUNT = 'https://www.poe.pl.ua/disconnection/poshuk-vidkliuchennia-za-osobovym-rakhunkom/';
const CITY = '11389', FILIAL = '123';
/** Пошук без різниці між українським і російським написанням. */
export const normalize = s => s.toLowerCase().trim().replace(/[іїы]/g, 'и').replace(/[єэё]/g, 'е').replace(/ґ/g, 'г').replace(/[’ʼ'`ъ]/g, '');
export const streetKey = name => normalize(name.trim().toLowerCase()
  .replace(/^(вулиця|вул|проспект|просп|провулок|пров|площа|пл|бульвар|бульв|бул|тупик|туп|проїзд|узвіз|майдан|шосе|м-н|мікрорайон)\.?\s+/, ''));
const items = text => json(text).filter(o => o.instance_id && o.instance_name && o.instance_name !== '_')
  .map(o => ({ id: String(o.instance_id), name: o.instance_name.trim() }));
const search = (type, street) => get(POE + 'search-disconnection-cabinet.php',
  form('disconn', { operation_type: type, filial_id: FILIAL, city_id: CITY, street_id: street }));
let streetsCache;
export async function streets() {
  return streetsCache ||= items(await search('street', '')).sort((a, b) => streetKey(a.name).localeCompare(streetKey(b.name), 'uk'));
}
export async function houses(street) {
  return items(await search('building', street)).sort((a, b) => (parseInt(a.name) || 1e9) - (parseInt(b.name) || 1e9) || a.name.localeCompare(b.name, 'uk'));
}
export async function lookup(street, house) {
  // streerid — саме так, з помилкою, поле називається на сайті обленерго.
  const o = json(await get(POE + 'disconnectinforesult-cabinet.php', form('disconn', { cityid: CITY, streerid: street, house })))[0] || {};
  const clean = v => (v == null || v === 'null' ? '' : String(v).trim());
  const queue = `${clean(o.gp_qnum_1)}.${clean(o.gp_qnum_2)}`, message = clean(o.fn_accident_message);
  if (QUEUES.includes(queue)) return { kind: 'queue', queue, message };
  if (/декілька підключень/i.test(message)) return { kind: 'several' };
  return { kind: 'none', message: clean(o.gav_message) };
}

/* ───────── Повітряні тривоги: «Повітряна тривога» (ukrainealarm.com), запасне джерело — alerts.in.ua ───────── */
const KINDS = [
  ['air raid', 'Повітряна тривога'], ['artillery', 'Загроза артобстрілу'], ['urban', 'Загроза вуличних боїв'],
  ['chemical', 'Хімічна небезпека'], ['radiation', 'Радіаційна небезпека'], ['nuclear', 'Ядерна небезпека']
];
/** Чим саме загрожують: розділ «THREAT ACTIVITY» звіту. Порядок — від найнебезпечнішого. */
const THREATS = [
  [/ballistic/, 'Балістика'], [/hypersonic|kinzhal/, 'Гіперзвукові ракети'], [/mig-?31/, 'Зліт МіГ-31К'], [/missile/, 'Ракети'], [/bomb/, 'Керовані бомби'],
  [/recon/, 'Розвідувальні дрони'], [/drone|uav/, 'Ударні дрони'], [/artillery/, 'Артилерія'], [/aviation|aircraft/, 'Авіація']
];
function threatsOver(body) {
  const section = body.match(/\n## \d+\. THREAT ACTIVITY([\s\S]*?)(?=\n## |$)/)?.[1] || '';
  const types = [...section.matchAll(/^- \*\*\d{1,2}:\d{2}\s*[—–-]\s*([^*\n]+)\*\* over [^(\n]*\(([^()\n]+)\)/gm)].filter(m => isPoltava(m[2].trim())).map(m => m[1].toLowerCase());
  return THREATS.filter(([re], i) => types.some(t => THREATS.findIndex(x => x[0].test(t)) === i)).map(x => x[1]);
}
const isPoltava = n => n.startsWith('Полтавськ') || n.includes('м. Полтава') || n === 'Полтава';
const rank = n => (/громада|Полтава|^Полтавська$/.test(n) ? 0 : n.includes('район') || n === 'Полтавський' ? 1 : 2);
const levelOf = t => (t.match(/(?:\[\s*|Alert level:\s*)(red|yellow)\b/i)?.[1] || 'red').toLowerCase();

/** null — відповідь не схожа на звіт. Тривога лише в іншому районі області — не в Полтаві. */
export function parseAlerts(body) {
  const start = body.indexOf('CURRENT WARNING STATUS');
  if (start < 0) return null;
  const rest = body.slice(body.indexOf('\n', start));
  const stop = rest.search(/\n\s*(?:#{1,6}\s|\d+\.\s+[A-Z])/);
  const section = stop < 0 ? rest : rest.slice(0, stop);
  const labels = [...section.matchAll(/\*\*([^*\n]+?)\s*\(([^()*\n]+)\)\*\*/g)];
  const hits = [];
  labels.forEach((l, i) => {
    const entry = section.slice(l.index, labels[i + 1]?.index);
    const after = entry.slice(l[0].length);
    const affected = after.match(/\b\d+\s+areas?\s+affected:?/i);
    if (!affected) {
      if (isPoltava(l[2].trim())) hits.push({ place: l[2].trim(), entry, level: levelOf(entry) });
      return;
    }
    const list = after.slice(affected.index + affected[0].length).split('The most recent')[0];
    const whole = list.match(/\[\s*(red|yellow)/i);
    for (const m of list.matchAll(/\(([^()]*[А-ЯҐЄІЇа-яґєії][^()]*)\)/g)) {
      if (!isPoltava(m[1].trim())) continue;
      // «red (…): A, B; yellow (…): C» — рівень найближчої групи перед назвою.
      const group = [...list.slice(0, m.index).matchAll(/\b(red|yellow)\s*\(/gi)].pop();
      hits.push({ place: m[1].trim(), entry, level: (whole?.[1] || group?.[1] || 'red').toLowerCase() });
    }
  });
  if (!hits.length) return { active: false };
  const h = hits.sort((a, b) => rank(a.place) - rank(b.place))[0];
  const low = h.entry.toLowerCase(), kind = (KINDS.find(k => low.includes(k[0])) || KINDS[0])[1];
  // Конкретних цілей у звіті може не бути — тоді кажемо, що означає сам рівень; без рівня нічого не вигадуємо.
  const seen = threatsOver(body), byLevel = h.level === 'yellow' ? 'Загроза дронів' : /\bred\b/.test(low) ? 'Ракети або масована атака' : '';
  return {
    threat: kind === KINDS[0][1] ? seen.slice(0, 2).join(', ') || byLevel : '',
    active: true, level: h.level,
    place: h.place === 'Полтавський' ? 'Полтавський район' : h.place === 'Полтавська' ? 'Полтавська громада' : h.place,
    since: h.entry.match(/since\s+(?:[A-Za-z]{3}\s+\d{1,2},\s*)?(\d{1,2}:\d{2})/)?.[1] || null,
    kind
  };
}
const TYPES = { AIR: 0, ARTILLERY: 1, URBAN_FIGHTS: 2, CHEMICAL: 3, NUCLEAR: 5 };
/** Номери області, району й громади в ukrainealarm.com. Тривога району лежить і всередині записів його громад, тож дивимося на номер самої тривоги. */
const ALARM_PLACES = { 19: 'Полтавська область', 109: 'Полтавський район', 1060: 'м. Полтава та Полтавська територіальна громада' };
/** Відповідь ukrainealarm.com у тому самому вигляді, що й parseAlerts; null — відповідь не схожа на звіт. */
export function parseAlarm(text) {
  const o = json(text), list = Array.isArray(o) ? o : o?.list, total = Array.isArray(o) ? o.length : o?.total;
  // Десь у країні тривога є завжди. Порожній звіт — радше збій, і «тривоги немає» з нього не випливає.
  if (!Array.isArray(list) || !(total > 0)) return null;
  const placeOf = (r, a) => ALARM_PLACES[a.regionId] || ((!a.regionId || a.regionId === r.regionId) && isPoltava(r.regionName || '') ? r.regionName.trim() : '');
  const hits = list.flatMap(r => (r.activeAlerts || []).filter(a => a.type !== 'INFO').map(a => ({ place: placeOf(r, a), a }))).filter(h => h.place);
  if (!hits.length) return { active: false };
  const near = Math.min(...hits.map(h => rank(h.place))), all = hits.filter(h => rank(h.place) === near);
  const { place, a } = all.sort((x, y) => (TYPES[x.a.type] ?? 9) - (TYPES[y.a.type] ?? 9))[0];
  const levels = a.activeAlertLevels || [], red = !levels.length || levels.some(l => l.alertLevel !== 'Yellow');
  const reason = (levels.find(l => (l.alertLevel !== 'Yellow') === red && l.reason)?.reason || '').replace(/\s+/g, ' ').trim(), at = Date.parse(a.lastUpdate);
  const known = THREATS.find(([re]) => re.test(reason.toLowerCase()))?.[1], own = /[а-яґєії]/i.test(reason) && reason.length <= 80 ? reason : '';
  return {
    threat: a.type === 'AIR' ? known || own || (!levels.length ? '' : red ? 'Ракети або масована атака' : 'Загроза дронів') : '',
    active: true, level: red ? 'red' : 'yellow', place, since: at ? kyiv(at).hhmm : null, kind: KINDS[TYPES[a.type]]?.[1] || 'Тривога'
  };
}
export async function loadAlerts() {
  try { const a = parseAlarm(await api('alarm', 8000)); if (a) return a; } catch { /* запасне джерело нижче */ }
  const a = parseAlerts(await api('alerts', 12000));
  if (!a) throw new Error('Невідомий формат звіту');
  return a;
}

/* ───────── Укренерго ───────── */
const REGIONS = ['вінниц', 'волин', 'дніпропетров', 'дніпрі', 'донец', 'донеччин', 'житомир', 'закарпат', 'запоріз', 'франків', 'київ', 'києв',
  'кіровоград', 'кропивниц', 'луган', 'львів', 'миколаїв', 'одес', 'рівненськ', 'рівному', 'сумськ', 'сумщин', 'суми', 'тернопіл', 'харків', 'херсон',
  'хмельниц', 'черкас', 'чернівец', 'чернігів', 'крим', 'кременчу', 'на півдні', 'півдня україни', 'на сході', 'сходу україни', 'на півночі', 'на заході', 'прифронтов'];
const NATION = ['більшості областей', 'більшості регіонів', 'всіх областях', 'усіх областях', 'всій україні', 'усій україні',
  'всіх регіонах', 'усіх регіонах', 'всій країні', 'усій країні', 'по всій території'];
const has = (t, list) => list.some(x => t.includes(x));
const HOUR = 3600e3;
const poltava = t => t.includes('полтав');
/** В одному дописі буває «у більшості регіонів — графіки» й «у Києві — аварійні», тож дивимось, про кого саме та фраза, де названо аварійні. Те саме правило в застосунку: GridStatus.levelOf. */
export function gridLevel(text) {
  const t = text.toLowerCase(); if (!t.includes('аварійн')) return calmLevel(t);
  const all = t.split(/[.!?\n]+/).filter(s => s.trim()), rest = all.filter(s => !s.includes('аварійн')).join('. ');
  // Фраза без назв місць — про те саме, що й увесь допис.
  const ours = all.filter(s => s.includes('аварійн') && (poltava(s) || has(s, NATION) || (!has(s, REGIONS) && (poltava(t) || (has(t, NATION) && !has(t, REGIONS))))));
  if (ours.some(s => has(s, ['скасов', 'припин', 'завершен', 'не застосов']))) return 'ok';
  if (ours.length) return 'emergency';
  // Аварійні в інших: про Полтаву судимо лише з решти тексту.
  const l = poltava(rest) || has(rest, NATION) || !has(rest, REGIONS) ? calmLevel(rest) : 'unknown';
  return l === 'schedules' || l === 'ok' ? l : 'unknown';
}
function calmLevel(t) {
  if ((t.includes('графік') && has(t, ['погодинн', 'відключен'])) || t.includes('обмеження споживання')) return 'schedules';
  if (has(t, ['атак', 'обстріл'])) return 'attack';
  if (has(t, ['не прогнозується', 'не застосов', 'без відключень', 'стабільн'])) return 'ok';
  return 'unknown';
}
export function parseGrid(html, now = Date.now()) {
  return [...doc(html).querySelectorAll('div.tgme_widget_message_wrap')].map(w => {
    const el = w.querySelector('div.tgme_widget_message_text');
    if (!el) return null;
    el.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    const text = el.textContent.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return text && {
      text, at: Date.parse(w.querySelector('time[datetime]')?.getAttribute('datetime')) || 0,
      url: safeUrl(w.querySelector('a.tgme_widget_message_date')?.getAttribute('href')) || 'https://t.me/Ukrenergo'
    };
  }).filter(p => p && p.at && now - p.at < 32 * HOUR)
    .filter(p => { const t = p.text.toLowerCase(); return t.includes('полтав') || has(t, NATION) || !has(t, REGIONS); })
    .sort((a, b) => b.at - a.at).slice(0, 10);
}
export async function loadGrid() {
  const html = await api('grid');
  if (!html.includes('tgme_widget_message')) throw new Error('Невідомий формат сторінки');
  return parseGrid(html);
}
const ORDER = ['unknown', 'ok', 'schedules', 'attack', 'emergency'];
/** Найтривожніше за 32 години; аварійні — лише доки діють, як і плашка на головній. */
export const gridSummary = (posts, now = Date.now()) => emergencyNow(posts, now) ? 'emergency' : posts.filter(p => now - p.at < 32 * HOUR).map(p => gridLevel(p.text))
  .filter(l => l !== 'emergency').reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), 'unknown');
/** Аварійні діють, доки Укренерго не написало про інше, і не довше 12 годин. */
export const emergencyNow = (posts, now = Date.now()) => posts.filter(p => now - p.at < 12 * HOUR).sort((a, b) => b.at - a.at)
  .map(p => gridLevel(p.text)).find(l => l !== 'unknown') === 'emergency';

/* ───────── Місто ───────── */
const LAT = 49.5883, LON = 34.5514;
const WMO = [[[0], 'Ясно'], [[1], 'Малохмарно'], [[2], 'Мінлива хмарність'], [[3], 'Хмарно'], [[45, 48], 'Туман'], [[51, 53, 55, 56, 57], 'Мряка'],
  [[61, 63, 65, 66, 67], 'Дощ'], [[71, 73, 75, 77], 'Сніг'], [[80, 81, 82], 'Злива'], [[85, 86], 'Снігопад'], [[95, 96, 99], 'Гроза']];
const AQI = [[20, 'Відмінне', 'ok'], [40, 'Добре', 'ok'], [60, 'Помірне', 'warn'], [80, 'Погане', 'danger'], [100, 'Дуже погане', 'danger'], [Infinity, 'Небезпечне', 'danger']];
export async function loadWeather() {
  const q = `latitude=${LAT}&longitude=${LON}&timezone=Europe%2FKyiv&current=`;
  const hourly = 'temperature_2m,weather_code,precipitation_probability,is_day', daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset';
  const [w, a] = await Promise.allSettled([
    get(`https://api.open-meteo.com/v1/forecast?${q}temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,surface_pressure,is_day&hourly=${hourly}&daily=${daily}&forecast_days=8&wind_speed_unit=ms`),
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}european_aqi`)
  ]);
  if (w.status !== 'fulfilled') throw w.reason;
  const { current: c, hourly: h, daily: d } = json(w.value), aqi = a.status === 'fulfilled' ? json(a.value).current?.european_aqi : null;
  const air = aqi == null ? null : AQI.find(x => aqi <= x[0]);
  // «|| 0» прибирає мінус у −0.
  const round = n => Math.round(n) || 0, sky = code => WMO.find(x => x[0].includes(code))?.[1] || '';
  return {
    temp: round(c.temperature_2m), feels: round(c.apparent_temperature), text: sky(c.weather_code), night: !c.is_day,
    wind: round(c.wind_speed_10m), windFrom: c.wind_direction_10m, gusts: round(c.wind_gusts_10m), humidity: round(c.relative_humidity_2m), pressure: round(c.surface_pressure * .750062),
    hours: h.time.map((x, i) => ({ iso: x.slice(0, 10), time: x.slice(11), temp: round(h.temperature_2m[i]), text: sky(h.weather_code[i]), rain: round(h.precipitation_probability[i]), night: !h.is_day[i] })),
    days: d.time.map((iso, i) => ({ iso, text: sky(d.weather_code[i]), max: round(d.temperature_2m_max[i]), min: round(d.temperature_2m_min[i]), rain: round(d.precipitation_probability_max[i]), water: d.precipitation_sum[i], wind: round(d.wind_speed_10m_max[i]), sunrise: d.sunrise[i].slice(11), sunset: d.sunset[i].slice(11) })),
    aqi
: aqi == null ? null : Math.round(aqi), air: air?.[1], airTone: air?.[2]
  };
}
export async function loadCurrency() {
  const one = async c => json(await get(`https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=${c}&json`))[0];
  const [usd, eur] = await Promise.all([one('USD'), one('EUR')]);
  return { usd: usd.rate, eur: eur.rate, date: usd.exchangedate };
}
export function parseNews(html) {
  const seen = new Set();
  return [...doc(html).querySelectorAll('article.c-article-card')].map(a => {
    const link = a.querySelector('a.c-article-card__headline');
    return {
      url: safeUrl(link?.getAttribute('href')), title: link?.querySelector('.c-article-card__headline-inner')?.textContent.trim(),
      at: Date.parse(a.querySelector('time[datetime]')?.getAttribute('datetime')), image: safeUrl(a.querySelector('img')?.getAttribute('src'))
    };
  }).filter(n => n.url?.startsWith('https://suspilne.media/poltava/') && n.title && n.at && Date.now() - n.at < 72 * HOUR && !seen.has(n.url) && seen.add(n.url))
    .sort((a, b) => b.at - a.at).slice(0, 20);
}
/** Рубрики за категорією видання та словами в заголовку; перша, що підійшла. */
export const TOPICS = [
  ['Світло', /світл|відключен|вимкнен|енерг|блекаут|електро/i], ['Спорт', /спорт|футбол|чемпіон|турнір|матч|ворскл/i],
  ['Події', /кримінал|ситуац|поліці|дтп|аварі|пожеж|обстріл|атак|дрон|суд[іуо]?\b|затрим/i], ['Гроші', /бізнес|економік|гаман|тариф|цін[иа]|бюджет|пенсі/i],
  ['Культура', /культур|афіш|театр|концерт|музе|фестивал|виставк|історі/i], ['Здоров\'я', /здоров|лікар|медиц|вакцин/i]
];
const topicOf = (title, cats) => (TOPICS.find(t => t[1].test(cats)) || TOPICS.find(t => t[1].test(title)))?.[0] || 'Суспільство';
const plain = s => doc(s || '').body.textContent.trim();
export function parseRss(text, source) {
  const xml = new DOMParser().parseFromString(text.trim(), 'text/xml');
  return [...xml.getElementsByTagName('item')].map(i => {
    const tag = n => i.getElementsByTagName(n)[0], cats = [...i.getElementsByTagName('category')].map(c => c.textContent.trim());
    let date = tag('pubDate')?.textContent || '';
    // «Коло» цілий рік пише літній пояс, хоча час у стрічці київський.
    if (source === 'Коло') date = date.replace(/\+0300$/, /Nov|Dec|Jan|Feb/.test(date) ? '+0200' : '+0300');
    const title = plain(tag('title')?.textContent), url = safeUrl(tag('link')?.textContent.trim());
    return { url, title, source, at: Date.parse(date), image: safeUrl((tag('media:content') || tag('enclosure'))?.getAttribute('url')), topic: topicOf(title, cats.join(' ')), ad: cats.includes('Реклама') };
  }).filter(n => n.url && !n.url.endsWith('/404/') && n.title && /[а-яіїєґ]/i.test(n.title) && n.at && n.at < Date.now() + HOUR && Date.now() - n.at < 7 * 24 * HOUR && !n.ad);
}
/** Головні фото: посилання на статтю → фото. */
const parsePhotos = text => Object.fromEntries([...new DOMParser().parseFromString(text.trim(), 'text/xml').getElementsByTagName('item')]
  .map(i => [i.getElementsByTagName('link')[0]?.textContent.trim(), safeUrl(i.getElementsByTagName('media:content')[0]?.getAttribute('url'))]));
/** Чекає всіх, але
 показує те, що вже прийшло: повільне джерело не затримує решту. */
async function gather(jobs, combine, onPart) {
  const got = [];
  const all = await Promise.allSettled(jobs.map(j => j.then(l => { got.push(l); onPart?.(combine(got.flat())); })));
  if (all.every(r => r.status === 'rejected')) throw all[0].reason;
  return combine(got.flat());
}
function mergeNews(list) {
  const seen = new Set();
  return list.sort((a, b) => b.at - a.at).filter(n => { const k = normalize(n.title); return !seen.has(k) && seen.add(k); }).slice(0, 200);
}
export function loadNews(onPart) {
  const rss = (name, source) => api('news/' + name, 15000).then(t => parseRss(t, source));
  return gather([
    get('https://suspilne.media/poltava/').then(t => parseNews(t).map(n => ({ ...n, source: 'Суспільне', topic: topicOf(n.title, '') }))),
    rss('kolo', 'Коло'), Promise.all([rss('hvylia', 'Полтавська хвиля'), api('news/hvylia-foto', 8000).then(parsePhotos, () => ({}))]).then(([l, photos]) => l.map(n => ({ ...n, image: photos[n.url] || n.image }))), rss('0532', '0532.ua')
  ], mergeNews, onPart);
}

/* ───────── Афіша: розмітка schema.org на сайтах квитків ───────── */
const EVENT_TYPES = { MusicEvent: 'Концерти', TheaterEvent: 'Театр', ComedyEvent: 'Гумор', ChildrensEvent: 'Дітям', ScreeningEvent: 'Покази', Festival: 'Фестивалі' };
export function parseEvents(html, name) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let data; try { data = JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; }
    for (const e of [].concat(data['@graph'] || data)) {
      const at = Date.parse(e?.startDate), url = safeUrl(e?.url), title = plain(e?.name);
      if (!at || !url || !title || /Cancelled|Postponed/.test(e.eventStatus || '')) continue;
      const image = [].concat(e.image)[0], offer = [].concat(e.offers)[0], price = Math.round(+(offer?.lowPrice || offer?.price)) || 0;
      out.push({ at, title, type: EVENT_TYPES[[].concat(e['@type'])[0]] || 'Інше', venue: plain(e.location?.name), image: safeUrl((image?.url || image || '').replace?.(/^(https:\/\/storage\.concert\.ua\/.*\.(?:jpe?g|png|webp)):.*$/i, '$1')), price, links: [{ name, url }] });
    }
  }
  return out;
}
const words = s => new Set(normalize(s).match(/[\p{L}\d]{3,}/gu) || []);
/** Та сама подія на кількох сайтах — одна картка з кількома посиланнями. */
export function mergeEvents(list) {
  const out = [];
  for (const src of list.sort((a, b) => a.at - b.at)) {
    const e = { ...src, links: [...src.links] };
    const w = words(e.title), same = out.find(o => { if (Math.abs(o.at - e.at) > HOUR) return false; const v = words(o.title), hit = [...w].filter(x => v.has(x)).length; return hit && hit >= Math.min(w.size, v.size) * 0.6; });
    if (!same) { out.push(e); continue; }
    if (!same.links.some(l => l.name === e.links[0].name)) same.links.push(e.links[0]);
    same.image ||= e.image; if (e.price) same.price = same.price ? Math.min(same.price, e.price) : e.price; if (same.type === 'Інше') same.type = e.type;
  }
  return out;
}
export const loadEvents = onPart => gather([['ibilet', 'Internet-bilet'], ['karabas', 'Karabas'], ['concert', 'Concert.ua']].map(async ([k, n]) => parseEvents(await api('events/' + k, 25000), n)), mergeEvents, onPart);
export const loadVenues = async () => json(await get('data/venues.json', { cache: 'default' }));
export const loadPlaces = async () => json(await get('data/places.json', { cache: 'default' }));
/** Тег v1.3.4.3 → «1.3.4c», як у застосунку. */
const version = tag => { const p = tag.replace(/^v/, '').split('.'); return p.slice(0, 3).join('.') + (p.length > 3 && +p[3] > 0 ? String.fromCharCode(96 + +p[3]) : ''); };
export async function loadReleases() {
  return json(await get('https://api.github.com/repos/n1xeooo/ritm/releases?per_page=8')).filter(r => !r.draft && !r.prerelease).map(r => {
    const apk = r.assets.find(a => a.name.endsWith('.apk'));
    return { version: version(r.tag_name), at: Date.parse(r.published_at), apk: safeUrl(apk?.browser_download_url), size: apk?.size, notes: (r.body || '').split('\n').map(l => ({ title: /^\s*#/.test(l), text: l.trim().replace(/^(#+|[-*])\s+/, '') })).filter(n => n.text && !/^-{3,}$/.test(n.text)) };
  });
}


export const CINEMA_URL = 'https://multiplex.ua/cinema/poltava/ekvator';
/** { "2026-12-23": { "Назва": [{ time, url, format }] } } */
export function parseCinema(html) {
  const days = {};
  for (const a of doc(html).querySelectorAll('a[data-session-id]')) {
    const d = a.dataset.anchor || '', url = safeUrl(a.getAttribute('href')), time = a.textContent.match(/\b\d{1,2}:\d{2}\b/)?.[0];
    if (!/^\d{8}$/.test(d) || !url || !time) continue;
    const day = days[`${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`] ||= {};
    const list = day[a.dataset.name?.trim() || 'Фільм'] ||= [];
    if (!list.some(s => s.url === url)) list.push({ time: time.padStart(5, '0'), url, format: a.querySelector('p.tag')?.textContent.trim() || '' });
  }
  for (const day of Object.values(days)) for (const l of Object.values(day)) l.sort((a, b) => a.time.localeCompare(b.time));
  return Object.keys(days).length ? days : null;
}
export async function loadCinema() {
  const d = parseCinema(await api('cinema'));
  if (!d) throw new Error('Розклад не розпізнано');
  return d;
}

/* ───────── Укриття: «Полтава Цифрова» (реєстр ДСНС) ───────── */
/** Дані лежать у сторінці порталу як JSON усередині потоку Next.js. */
export function parseShelters(html) {
  let text = '';
  const mark = 'self.__next_f.push([1,';
  for (let at = html.indexOf(mark); at >= 0; at = html.indexOf(mark, at + 1)) {
    const open = at + mark.length;
    let i = open + 1;
    while (i < html.length && html[i] !== '"') i += html[i] === '\\' ? 2 : 1;
    try { text += JSON.parse(html.slice(open, i + 1)); } catch { /* пошкоджений шматок пропускаємо */ }
  }
  const arr = key => {
    const at = text.indexOf(`"${key}":[`);
    if (at < 0) return [];
    const open = at + key.length + 3;
    let depth = 0, str = false;
    for (let i = open; i < text.length; i++) {
      const c = text[i];
      if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '[' || c === '{') depth++;
      else if ((c === ']' || c === '}') && --depth === 0) return JSON.parse(text.slice(open, i + 1));
    }
    return [];
  };
  const s = v => (v == null ? '' : String(v).trim());
  const ok = o => Number.isFinite(o?.lat) && Number.isFinite(o?.lng);
  const list = arr('shelters').filter(ok).map(o => {
    const bad = ['Не готова', 'Не рекомендоване до укриття'].includes(s(o.readiness)), town = s(o.settlement);
    return {
      la: o.lat, lo: o.lng, p: 0, t: s(o.institution), a: !town || town === 'Полтава' ? s(o.addr) : `с. ${town}, ${s(o.addr)}`,
      c: +o.capacity || 0, k: s(o.kind), ac: s(o.access), r: s(o.readiness), m: o.lowMobility ? 1 : 0,
      s: bad ? 2 : s(o.access) === 'Постійно відчинене для населення' ? 0 : 1
    };
  });
  const points = arr('invincibility').filter(ok).map(o => ({
    la: o.lat, lo: o.lng, p: 1, t: s(o.name), a: s(o.address).replace(/^місто\s+Полтава\s*,\s*/, ''), c: +o.capacity || 0,
    k: '', ac: s(o.hours), r: '', m: /пандус/i.test(s(o.amenities)) ? 1 : 0, am: s(o.amenities), s: 0
  }));
  return list.length ? [...list, ...points] : null;
}
/** Копія реєстру, що лежить поруч із сайтом. */
export const savedShelters = async () => json(await get("data/shelters.json", { cache: "default" }));
/** Свіжий реєстр через проксі, інакше — збережена копія. */
export async function loadShelters() {
  try {
    const list = parseShelters(await api("shelters", 35000));
    if (list) return { list, at: Date.now() };
  } catch { /* нижче — збережена копія */ }
  return savedShelters();
}

/* ───────── Транспорт: gps.poltava.ua ───────── */
export const ROUTES = [
  ['trol', '2', 'Південний вокзал — с. Розсошенці'], ['trol', '3', 'Завод ГРЛ — Склозавод'], ['trol', '4', 'Завод ГРЛ — Південний вокзал'],
  ['trol', '5', 'Кільцевий: Половки, Браїлки'], ['trol', '6', 'Завод ГРЛ — Південний вокзал'], ['trol', '7', "Інститут зв'язку — с. Розсошенці"],
  ['trol', '12', "Інститут зв'язку — м-н Левада"], ['trol', '15', 'Кільцевий: Алмазний, Половки'], ['trol', '16', 'Київський вокзал — вул. Героїв України'],
  ['bus', '21', 'Кільцевий: Половки, Браїлки'], ['bus', '22', 'Кільцевий: Алмазний, Половки'], ['bus', '31', 'с. Івонченці — Критий ринок'],
  ['bus', '32', 'с. Вакуленці — Центр'], ['bus', '33', 'вул. Патріарха Мстислава — Обласна дослідна станція'], ['bus', '35', 'Критий ринок — МБЗ'],
  ['bus', '36', 'Критий ринок — с. Лісок'], ['bus', '38', 'Критий ринок — с. Червоний Шлях'], ['bus', '39', 'Ринок — вул. Ромашкова'],
  ['bus', '40', 'Критий ринок — с. Рибці'], ['bus', '42', 'Політехніка — вул. Семена Антонця'], ['bus', '45', 'Критий ринок — с. Дальні Яківці — с. Червоний Шлях'],
  ['bus', '55', 'Критий ринок — с. Яківці'], ['bus', '56', 'Огнівка — Юрівка'], ['bus', '57', 'Огнівка — Юрівка'], ['bus', '58', 'Критий ринок — вул. Лугова'],
  ['bus', '65', 'Критий ринок — с. Дублянщина']
].map(([type, num, name]) => ({ id: `pt_${type}${num}`, type, num, name, kind: type === 'trol' ? 'Тролейбус' : 'Автобус' }));
/** Скільки машин на лінії: { pt_trol5: 3, … }. */
export async function loadTransport() {
  const on = Object.fromEntries(json(await api('gps/online', 12000)).filter(Boolean).map(r => [`pt_${r.type}${r.route}`, r.online | 0]));
  return Object.fromEntries(ROUTES.map(r => [r.id, on[r.id] || 0]));
}
/** X — широта, Y — довгота; 10000 — немає сигналу GPS. */
export const loadCars = async id => (json(await api('gps/route?id=' + id, 12000)).rows || []).filter(r =>
  +r.X > 49.3 && +r.X < 49.8 && +r.Y > 34.3 && +r.Y < 34.8 && (!r.Timestamp || Date.now() / 1000 - r.Timestamp < 900));
export const loadPath = async id => json(await api('gps/path?id=' + id));
export const loadStops = async id => json(await api('gps/stops?id=' + id));
