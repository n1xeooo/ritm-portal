// Cloudflare Worker: віддає сайт і маленький проксі для джерел без CORS.
// Проксі пускає лише до перелічених нижче адрес — довільні сайти через нього не відкрити.
const GPS = 'https://gps.poltava.ua/';
const GOODS = /^[a-z0-9-]{3,60}$/, TRACK = /^pt_(trol|bus)\d{1,3}$/, WORDS = /^[\p{L}\p{N} .,%&+’-]{2,60}$/u;
// Сільпо, Полтава: вул. Європейська, 60А; вул. Мазепи, 45/4; просп. Миру, 30А; пл. Павленківська, 3. У решті полтавських магазинів онлайн-каталог майже порожній.
const SILPO = ['1edb7330-4b55-6878-a70f-73524574f50b', '1edb7351-8383-658a-a450-d5cf071d641d', '1edb736b-f3e3-68ec-9f84-73524574f50b', '1ef5671c-11ba-692a-b390-0d58805ea694'];
const silpo = (branch, page) => `https://sf-ecom-api.silpo.ua/v1/uk/branches/${SILPO[branch]}/products?limit=100&offset=${(page - 1) * 100}&deliveryType=SelfPickup`;
// АТБ, Полтава: вул. Європейська, 28а; вул. Чураївни, 2б; шосе Київське, 84Б; вул. Героїв ОУН, 2/1. Ціни в місті однакові, а набір товарів різний; ці чотири разом мають майже все.
const ATB = [442, 310, 960, 630];
/** Скільки секунд лишилося до півночі в Києві. */
const toMidnight = (now = new Date()) => { const [h, m, s] = now.toLocaleTimeString('en-GB', { timeZone: 'Europe/Kyiv' }).split(':').map(Number); return 86400 - h * 3600 - m * 60 - s; };
const PLACE = 'latitude=49.5883&longitude=34.5514&timezone=Europe%2FKyiv&current=', NBU = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json&valcode=';
const ROUTES = {
  // «Лапка» радить питати раз на 5 хвилин: сайт і бот читають спільну копію. Опівночі вона застаріває, бо в ній учорашня дата.
  // Графіки світла; ключ — у секреті LAPKA_API_KEY, до браузера він не потрапляє. Немає ключа — сайт бере графік обленерго.
  light: { url: () => 'https://api.lapka.help/v1/regions/poltava?operator=oblenergo', ttl: () => Math.min(300, toMidnight()), key: 'LAPKA_API_KEY' },
  // Тривоги: офіційний застосунок «Повітряна тривога»; ключ — у секреті UKRAINEALARM_KEY. Джерело дозволяє 1 запит на хвилину.
  alarm: { url: () => 'https://api.ukrainealarm.com/api/v3/alerts', ttl: 60, key: 'UKRAINEALARM_KEY', scheme: '', trim: 'alarm' },
  grid: { url: () => 'https://t.me/s/Ukrenergo', ttl: 60 },
  cinema: { url: () => 'https://multiplex.ua/cinema/poltava/ekvator', ttl: 1800 },
  shelters: { url: () => 'https://online.poltava.ua/map/near', ttl: 86400 },
  'news/kolo': { url: () => 'https://kolo.news/rss', ttl: 30, trim: 'rss' },
  'news/hvylia': { url: () => 'https://poltavawave.com.ua/feed/', ttl: 30, trim: 'feed' }, // у /rss/ заголовки англійською,
  'news/hvylia-foto': { url: () => 'https://poltavawave.com.ua/rss/', ttl: 30, trim: 'rss' }, // зате є головні фото

  'news/suspilne': { url: () => 'https://suspilne.media/poltava/', ttl: 60, trim: 'cards' },
  weather: { url: () => `https://api.open-meteo.com/v1/forecast?${PLACE}temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,surface_pressure,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset,uv_index_max,wind_gusts_10m_max&forecast_days=10&wind_speed_unit=ms`, ttl: 600 },
  air: { url: () => `https://air-quality-api.open-meteo.com/v1/air-quality?${PLACE}european_aqi`, ttl: 1800 },
  'rates/usd': { url: () => NBU + 'USD', ttl: 1800 },
  'rates/eur': { url: () => NBU + 'EUR', ttl: 1800 },
  releases: { url: () => 'https://api.github.com/repos/n1xeooo/ritm/releases?per_page=8', ttl: 1800 },
  'news/0532': { url: () => 'https://www.0532.ua/rss', ttl: 30, trim: 'rss' },
  'events/ibilet': { url: () => 'https://poltava.internet-bilet.ua/', ttl: 3600, trim: 'ld' },
  'events/karabas': { url: () => 'https://poltava.karabas.com/', ttl: 3600, trim: 'ld' },
  'events/concert': { url: () => 'https://concert.ua/uk/catalog/poltava/all-categories', ttl: 3600, trim: 'ld' },
  // Ціни: сторінка каталогу (id) однієї з трьох мереж. Сільпо — чотири магазини Полтави (branch), METRO — Полтава.
  'goods/atb': { url: (id, p) => `https://www.atbmarket.com/catalog/${id}${p > 1 ? '?page=' + p : ''}`, ttl: 3600, trim: 'atb', id: GOODS, cookie: b => `nstore_id=${ATB[b]}` },
  'goods/silpo': { url: (id, p, b) => `${silpo(b, p)}&includeChildCategories=true&category=${id}`, ttl: 3600, id: GOODS },
  'goods/metro': { url: (id, p) => `https://stores-api.zakaz.ua/stores/48215625/categories/${id}/products/?per_page=100&page=${p}`, ttl: 3600, id: GOODS },
  // Пошук за назвою; АТБ свій пошук роботам не дозволяє, тому його тут немає.
  'search/silpo': { url: (q, p, b) => `${silpo(b, p)}&search=${encodeURIComponent(q)}`, ttl: 3600, q: true },
  'search/metro': { url: (q, p) => `https://stores-api.zakaz.ua/stores/48215625/products/search/?q=${encodeURIComponent(q)}&per_page=100&page=${p}`, ttl: 3600, q: true },
  'gps/online': { url: () => GPS + 'online.json', ttl: 10 },
  'gps/route': { url: id => `${GPS}routes/${id}.json`, ttl: 4, id: TRACK },
  'gps/path': { url: id => `${GPS}path.php?act=path&id=${id}`, ttl: 86400, id: TRACK },
  'gps/stops': { url: id => `${GPS}stops.php?act=stops&id=${id}`, ttl: 86400, id: TRACK }
};
/** Сторінки важать до мегабайта, а сайту потрібні лише заголовки новин або розмітка подій. */
const pick = (t, re) => (t.match(re)?.[1] || '').replace(/\s+/g, ' ').trim();
const TRIM = {
  // З усієї країни лишаємо Полтаву; total показує, що звіт справжній: без жодної тривоги в країні він не буває.
  alarm: t => { const l = JSON.parse(t); return JSON.stringify({ total: l.length, list: l.filter(r => /Полтав/.test(r.regionName) || r.activeAlerts?.some(a => /^(19|109|1060)$/.test(a.regionId))) }); },
  // Перший рядок — скільки сторінок у розділі, далі рядок на товар: посилання, назва, ціна, стара ціна, одиниця, бренд, фото, 1 — немає в наявності.
  atb: t => [`#pages\t${Math.max(1, ...[...t.matchAll(/[?&;]page=(\d+)/g)].map(m => +m[1]))}`, ...t.split('<article').slice(1).map(a => [pick(a, /catalog-item__title[\s\S]*?href="([^"]+)"/), pick(a, /catalog-item__title[\s\S]*?<a[^>]*>([^<]*)/), pick(a, /value="([\d.]+)" class="product-price__top/),
    pick(a, /value="([\d.]+)" class="product-price__bottom/), pick(a, /product-price__unit">([^<]*)/), pick(a, /data-brand="([^"]*)/), pick(a, /<img src="([^"]+)" class="catalog-item__img/), a.includes('catalog-item--not-available') ? 1 : 0].join('\t'))].join('\n'),
  cards: t => (t.match(/<article[\s\S]*?<\/article>/g) || []).join('\n'),
  rss: t => t.replace(/<(content:encoded|yandex:full-text)>[\s\S]*?<\/\1>/g, ''),
  // Фото — лише всередині тексту статті: залишаємо посилання на перше, решту тексту відкидаємо.
  feed: t => t.replace(/<content:encoded>([\s\S]*?)<\/content:encoded>/g, (_, body) => { const src = body.match(/<img[^>]*?\ssrc="(https:[^"<>]+)"/)?.[1]; return src ? `<enclosure url="${src.replace(/&(?!amp;)/g, '&amp;')}"/>` : ''; }),
  ld: t =>
 (t.match(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/g) || []).join('\n')
};
const BASE = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'text/plain; charset=utf-8' };
const fail = (status, text) => new Response(text, { status, headers: { ...BASE, 'Cache-Control': 'no-store' } });

/* ── Відключення води, тепла й газу: /api/outages ──
   Три джерела зводяться в один список. Оголошення пишуть люди й щоразу інакше, тож розбираємо сам текст, а не розмітку сторінок.
   kind: water | hotwater | heat | gas. places порожній — усе місто; unparsed — адреси в тексті є, але розібрати їх не вдалося. */
const DAY = 864e5, MONTH = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const M = `(${MONTH.join('|')})`, L = "[\\p{L}’'ʼ`-]";
const OUTAGE_UA = 'RitmWeb/1.0 (+https://ritm-poltava.pages.dev)';
// Збираємо з частин: на домашньому сервері Node без повного набору мов, і готовий формат дати там інший.
const clock = (t = Date.now()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(t).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`; };
const kyiv = (t = Date.now()) => clock(t).slice(0, 10);
const shift = (iso, days) => new Date(Date.parse(iso + 'T00:00Z') + days * DAY).toISOString().slice(0, 10);
const ENTITY = { nbsp: ' ', amp: '&', quot: '"', apos: "'", laquo: '«', raquo: '»', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', lt: '<', gt: '>' };
const unescape = s => s.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi, (all, d, x, n) => (d || x ? String.fromCodePoint(Math.min(0x10ffff, d ? +d : parseInt(x, 16))) : ENTITY[n.toLowerCase()] ?? all));
/** HTML → рядки тексту. */
const lines = html => unescape(html.replace(/<(script|style|noscript|svg|nav|header|footer)\b[\s\S]*?<\/\1>/gi, '\n').replace(/<(br|\/?(p|div|li|ul|ol|h\d|tr|td|article|section|a|time))\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[\t\r\u00a0\u200b\ufeff ]+/g, ' ').split('\n').map(s => s.trim()).filter(Boolean);

const OFF = /припинен|припиня|призупин|відсутн|не буде (?:газу|води|тепла|опалення)|без (?:води|газу|тепла|опалення)|подач[аі] води[^.]{0,60}(?:відбуватиметься|здійснюватиметься|з \d)|обмежен[^.]{0,20} тиск/i;
const BACK = /відновлен[оа]|відновили|скасован/i;
const STREET = /(?<![\p{L}])(вулиц[яіюею]+|вул|провул(?:ок|ку|ком)|пров|проспект[уі]?|просп|бульвар[уі]?|бульв|бул|б-р|площ[аіу]|пл|узвіз|шосе|проїзд|туп(?:ик)?|набережна|майдан)(?:\.\s*|\s+)/giu;
const TYPE = [[/^вул/i, 'вул.'], [/^пров/i, 'пров.'], [/^просп/i, 'просп.'], [/^б(ул|-р)/i, 'бульв.'], [/^пл/i, 'площа'], [/^туп/i, 'тупик']];
const NAME = new RegExp(`^(?:\\d{1,4}(?:-?${L}{1,5})?\\s+)?(?:\\p{Lu}\\.\\s*){0,2}\\p{Lu}${L}*(?:\\s+(?:\\p{Lu}\\.\\s*)?\\p{Lu}${L}*){0,4}`, 'u');
const HOUSE = /^(?:№\s*|буд(?:инк\p{L}*|\.)?\s*)*(\d{1,3}(?:\s?-?\s?[А-ЯІЇЄA-Z](?![\p{L}])|[а-яіїєa-z](?![\p{L}]))?(?:[/-]\d{1,3}[А-ЯІЇЄа-яіїєA-Z]?(?![\p{L}]))?(?:\s?корп\.?\s?\d+)?)(?!\d|[.:]\d)/iu;

/** Вулиці й будинки з тексту. Будинки беремо лише ті, що йдуть одразу після назви. */
function outagePlaces(text) {
  const t = text.replace(/\([^)]*\)/g, ' '), starts = [...t.matchAll(STREET)], out = new Map();
  starts.forEach((m, i) => {
    let rest = t.slice(m.index + m[0].length, starts[i + 1]?.index ?? t.length).split(/[;\n▪•*]/)[0].replace(/^[«"“]/, '');
    const name = rest.match(NAME)?.[0]; if (!name) return;
    rest = rest.slice(name.length).replace(/^[»"”]/, '');
    const houses = [];
    for (;;) {
      rest = rest.replace(/^(?:\s*,\s*|\s+(?:та|і|й)\s+|\s+)+/u, '');
      const h = rest.match(HOUSE); if (!h || /^\s*(?:січ|лют|бер|кві|тра|чер|лип|сер|вер|жов|лис|гру|год)/i.test(rest.slice(h[0].length))) break;
      houses.push(h[1].replace(/\s+/g, '')); rest = rest.slice(h[0].length);
      if (/^\.\s/.test(rest)) break;
    }
    const type = TYPE.find(([re]) => re.test(m[1]))?.[1] || m[1].toLowerCase(), street = `${type} ${name.replace(/\s+/g, ' ').replace(/[-’'ʼ`]$/, '')}`;
    const had = out.get(street);
    if (!had) out.set(street, houses); else if (had.length && houses.length) out.set(street, [...new Set([...had, ...houses])]); else out.set(street, []);
  });
  return [...out].map(([street, houses]) => ({ street, houses: [...new Set(houses)] }));
}
/** Рік у тексті часто не пишуть: беремо найближчий до дати запису. */
function near(day, month, year, published) {
  const pad = n => String(n).padStart(2, '0'), make = y => `${y}-${pad(month)}-${pad(day)}`;
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  if (year) return make(+year);
  return [-1, 0, 1].map(d => make(+published.slice(0, 4) + d)).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(published)) - Math.abs(Date.parse(b) - Date.parse(published)))[0];
}
/** «вул. 23 Вересня» — не дата. */
const noStreets = t => t.replace(new RegExp(STREET.source + '\\d{1,2}(?=\\s)', 'giu'), ' ');
function outageDates(text, published) {
  text = noStreets(text);
  const mon = s => MONTH.indexOf(s.toLowerCase()) + 1, t = text.replace(/\s+/g, ' '); let m;
  if ((m = t.match(new RegExp(`(\\d{1,2})\\s*(?:-|–|—|по|до|та|і)\\s*(\\d{1,2})\\s+${M}(?:\\s+(20\\d\\d))?`, 'i')))) return { from: near(+m[1], mon(m[3]), m[4], published), to: near(+m[2], mon(m[3]), m[4], published) };
  const all = [...t.matchAll(new RegExp(`(?<![\\d.])(?:(до|по|-|–|—)\\s*)?(\\d{1,2})(?:\\s+${M}(?:\\s+(20\\d\\d))?|\\.(\\d\\d)\\.(20\\d\\d))`, 'gi'))].map(x => ({ end: !!x[1], iso: near(+x[2], x[3] ? mon(x[3]) : +x[5], x[4] || x[6], published) })).filter(x => x.iso);
  const first = all.find(x => !x.end), last = all.find(x => x.end && (!first || x.iso >= first.iso));
  const word = /(?<!\p{L})завтра(?!\p{L})/iu.test(t) ? shift(published, 1) : published;
  return { from: first?.iso || word, to: last?.iso || null };
}
function outageHours(text) {
  const c = '(\\d{1,2})(?:[:.](\\d\\d))?', t = text.replace(/\d{1,2}\.\d\d\.(20)?\d\d/g, ' '), two = (h, m) => `${+h}:${m || '00'}`, ok = (...h) => h.every(x => +x < 25);
  let m = t.match(new RegExp(`(?:з|із|від)\\s*${c}(?:\\s*год\\p{L}*\\.?)?\\s*(?:до|по|-|–|—)\\s*${c}(?!\\s*(?:\\d|${MONTH.join('|')}))`, 'iu')) || t.match(/(\d{1,2})[:.](\d\d)\s*(?:-|–|—)\s*(\d{1,2})[:.](\d\d)/);
  if (m && ok(m[1], m[3])) return `${two(m[1], m[2])}–${two(m[3], m[4])}`;
  m = t.match(/до\s*(\d{1,2})(?:[:.](\d\d)|\s*год)/i); if (m && ok(m[1])) return `до ${two(m[1], m[2])}`;
  m = t.match(/(?:з|із|від)\s*(\d{1,2})(?:[:.](\d\d)|\s*год)/i); return m && ok(m[1]) ? `з ${two(m[1], m[2])}` : null;
}
const short = (s, n = 600) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
/** Один запис → оголошення. «Також …» з іншими адресами й годинами стає окремим. */
function outagePost({ id, title, text, url, published }, kinds) {
  text = text.replace(/\s+/g, ' ').trim(); title = title.replace(/\s+/g, ' ').trim();
  if (BACK.test(title) && !/припин|відсутн/i.test(title)) return [];
  // Крапка закінчує речення, лише якщо це не скорочення («вул.», «М.») і далі слово з великої літери.
  const sentences = text.split(/(?<=[.!?…])(?<!(?:^|[^\p{L}])(?:\p{L}|вул|пров|просп|бульв|бул|пл|буд|корп|ім|год|грн|туп)\.)\s+(?=[«"]?\p{Lu}\p{Ll}|\p{Lu}\s)/u);
  const blocks = [];
  for (const s of sentences) {
    if (!/припинен|відсутн/i.test(s) && /зверта(?:й|т)|телефон|детальн[^.]{0,20} інформаці|диспетчер|довідк/i.test(s)) continue; // адреса самої служби — не відключення
    const last = blocks.at(-1), places = outagePlaces(s);
    if (OFF.test(s) && !(BACK.test(s) && !/буде відновлен|відновлено буде/i.test(s) && !/припинен|відсутн/i.test(s))) { if (last && !last.places.length && !last.wide && places.length) { last.text += ' ' + s; last.places = places; } else blocks.push({ text: s, places, wide: /(?:в|у|по|всьому) міст[іу]|вс[іе]х? (?:споживач|район)|по всьому/i.test(s) }); }
    else if (last && places.length) { last.text += ' ' + s; last.places.push(...places); } // адреси окремими реченнями
  }
  const many = blocks.filter(b => b.places.length).length > 1, whole = outageDates(text, published), out = [];
  blocks.filter(b => !many || b.places.length).forEach((b, i) => {
    const named = new RegExp(`\\d{1,2}\\s+${M}|\\d\\d\\.\\d\\d\\.20\\d\\d|завтра|сьогодні`, 'i').test(noStreets(b.text)), d = named ? outageDates(b.text, published) : whole, hours = outageHours(b.text) || (many ? null : outageHours(text));
    const address = b.places.length || /вулиц|вул\.|пров|просп|бульв|адрес|мікрорайон/i.test(b.text);
    for (const kind of kinds(b.text, title)) {
      if (!b.places.length && !address && !(kind === 'water' && b.wide)) continue; // загальні слова про «відсутність» — не оголошення
      const to = d.to || (/\d–/.test(hours || '') && named && !/(?<!\p{L})(?:з|із|від)\s+\d{1,2}(?:\s+\p{L}{4,}|\.\d\d\.)/iu.test(b.text) ? d.from : null);
      out.push({ id: `${kind}:${id}${i ? '-' + (i + 1) : ''}`, kind, title, text: short(b.text), url, published, from: d.from, to, hours, places: b.places, ...(!b.places.length && address && { unparsed: true }) });
    }
  });
  return out;
}
const heatKinds = (t, title) => { const s = OFF.test(t) ? t : title, hot = /гаряч/i.test(s), heat = /теплопостач|опален|тепла/i.test(s); return [...(heat ? ['heat'] : []), ...(hot ? ['hotwater'] : [])]; };

async function outageGet(url) {
  const r = await fetch(url, { headers: { 'User-Agent': OUTAGE_UA, Accept: '*/*', 'Accept-Language': 'uk' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Джерело відповіло ' + r.status);
  return r.text();
}
const DATED = new RegExp(`(\\d{1,2})(?:\\.(\\d\\d)\\.(20\\d\\d)|\\s+${M},?\\s+(20\\d\\d))`, 'i');
const dated = t => { const m = t.match(DATED); return m && near(+m[1], m[2] ? +m[2] : MONTH.indexOf(m[4].toLowerCase()) + 1, m[3] || m[5], '2026-01-01'); };
/** Записи зі сторінки новин: адреса, заголовок, дата, усе, що видно у списку. Опора — посилання на записи, бо класи на сайтах міняються. */
function outageList(html, base, link) {
  const found = new Map();
  for (const m of html.matchAll(/<a\b[^>]*?\shref="([^"#?]+)[^"]*"/gi)) {
    let u; try { u = new URL(unescape(m[1]), base); } catch { continue; }
    u.pathname = u.pathname.replace(/\/+$/, ''); // та сама адреса буває з «/» і без, з www і без
    if (u.host.replace(/^www\./, '') !== new URL(base).host || !link.test(u.pathname)) continue;
    if (!found.has(u.href)) found.set(u.href, m.index);
  }
  const at = [...found].sort((a, b) => a[1] - b[1]);
  return at.map(([url, i], n) => {
    const part = lines(html.slice(i, at[n + 1]?.[1] ?? i + 6000).replace(/^<a\b[^>]*>/, '')), label = part.find(s => /\p{L}{4}/u.test(s) && !/^(ремонти|новини|детальніше|читати)/i.test(s) && !/^\d{1,2}[ .]/.test(s)) || '';
    return { url, title: label, text: part.join('\n'), published: dated(part.find(s => s.length < 40 && DATED.test(s)) || '') };
  });
}
const STOP = /^(поділит|поширит|читайте|попередн|наступн|схожі|теги|контакт|останні новини|всі новини|інші новини|перепрошуємо|приносимо вибач|©|вгору|назад)/i;
/** Сторінка запису: від речення про відключення до кінця оголошення. */
function outageBody(html, title) {
  const all = lines(html), same = s => s.replace(/[\s.!]+/g, ' ').trim().toLowerCase() === title.replace(/[\s.!]+/g, ' ').trim().toLowerCase();
  const heading = all.findIndex(same); let from = all.findIndex((s, i) => i > heading && OFF.test(s) && !same(s) && s.length > 30);
  if (from < 0) return '';
  // «Увага! Тимчасове припинення…» окремим рядком — ще не саме оголошення.
  if (!/\d/.test(all[from])) { const next = all.slice(from + 1, from + 4).findIndex(s => OFF.test(s) && s.length > 30); if (next >= 0) from += next + 1; }
  const out = []; for (const s of all.slice(from, from + 60)) { if (STOP.test(s) || out.join(' ').length > 3000) break; out.push(s); }
  return out.map(s => (/[.;,:]$/.test(s) ? s : s + ';')).join(' ').replace(/;$/, '');
}
const OUTAGES = {
  water: { kinds: ['water'], async posts(known) {
    const base = 'https://vodokanal.poltava.ua/uk/novini/', list = outageList(await outageGet(base), base, /^\/uk\/novini\/(?!page|storinka|category)[^/]+/);
    if (!list.length) throw new Error('Не знайдено записів');
    return outageDetails(list, known); // у списку текст стоїть перед посиланням, тож про що запис — видно лише на його сторінці
  }, kind: () => ['water'] },
  te: { full: true, /* стрічка повна: зниклий свіжий запис видалено */ kinds: ['heat', 'hotwater'], async posts() {
    const l = JSON.parse(await outageGet('https://te.pl.ua/wp-json/wp/v2/posts?per_page=20&_fields=id,date,title,link,content'));
    return l.map(p => ({ id: String(p.id), title: lines(p.title.rendered).join(' '), text: lines(p.content.rendered).join(' '), url: p.link, published: p.date.slice(0, 10) }));
  }, kind: heatKinds },
  gas: { kinds: ['gas'], async posts(known) {
    const base = 'https://rada-poltava.gov.ua/ua/news', pages = await Promise.all([outageGet(base), outageGet(base + '?page=2')]);
    const list = pages.flatMap(h => outageList(h, base, /^\/ua\/news\/[^/]+$/)).filter((p, i, l) => l.findIndex(x => x.url === p.url) === i); if (!list.length) throw new Error('Не знайдено записів');
    return outageDetails(list.filter(p => /(?<!\p{L})газ(?:у|опостач)/iu.test(p.text) && OFF.test(p.text)), known);
  }, kind: () => ['gas'] }
};
/** Сталий короткий id: адреси записів водоканалу довгі й різняться лише хвостом. */
const outageId = slug => { let h = 0x811c9dc5; for (const c of slug) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return `${slug.slice(0, 40)}-${h.toString(36)}`; };
/** Заголовок, дату й текст беремо зі сторінки запису. Свіжі записи перечитуємо раз на годину, старші за три дні — ні. */
async function outageDetails(list, known) {
  return (await Promise.all(list.slice(0, 14).map(async p => {
    const old = known.find(k => k.url === p.url); if (old && (Date.now() - old.read < 36e5 || old.published < shift(kyiv(), -3))) return old;
    const html = await outageGet(p.url).catch(() => ''); if (!html) return old || null;
    const title = lines(html.match(/<title[^>]*>([^<]+)/i)?.[1] || '')[0]?.split(' | ')[0].trim() || p.title, body = outageBody(html, title);
    const published = dated(lines(html).find(s => s.length < 40 && /^\d{1,2}(\.\d\d\.20\d\d|\s\p{L}+,?\s20\d\d)/u.test(s)) || '') || p.published || dated(body);
    return published && { id: outageId(decodeURIComponent(new URL(p.url).pathname.split('/').filter(Boolean).at(-1))), title, text: body, url: p.url, published, read: Date.now() };
  }))).filter(Boolean);
}
const outageKey = (origin, name) => new Request(`${origin}/api/outages?store=${name}&v=2`);
/** Одне джерело: свіжі оголошення, а якщо воно мовчить — попередні (зберігаємо три доби). */
async function outageSource(name, origin, ctx) {
  const src = OUTAGES[name], key = outageKey(origin, name), cache = caches.default, old = await cache.match(key).then(r => r?.json()).catch(() => null);
  let posts = old?.posts || [], failed = false;
  try {
    const now = await src.posts(posts), limit = shift(kyiv(), -30), edge = src.full ? now.map(p => p.published).sort()[0] : '9';
    // Стрічка коротка: активне оголошення могло з неї вийти, тому пам'ятаємо записи тридцять днів.
    posts = [...now, ...posts.filter(p => !now.some(n => n.url === p.url) && p.published < edge)].filter(p => p.published >= limit);
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify({ posts }), { headers: { 'Cache-Control': 'public, max-age=259200' } })));
  } catch { failed = true; }
  const items = posts.flatMap(p => { try { return outagePost(p, src.kind); } catch { return []; } });
  // «Відновлено» з адресами прибирає раніші оголошення про ті самі вулиці.
  const back = posts.filter(p => BACK.test(p.title) && !/припин|відсутн/i.test(p.title)).map(p => ({ published: p.published, streets: outagePlaces(p.text).map(x => x.street) })).filter(b => b.streets.length);
  return { kinds: src.kinds, failed, items: items.filter(i => !back.some(b => b.published >= i.published && i.places.length && i.places.every(x => b.streets.includes(x.street)))) };
}
async function outages(url, ctx) {
  const cache = caches.default, key = outageKey(url.origin, 'answer'), hit = await cache.match(key); if (hit) return hit;
  const parts = await Promise.all(Object.keys(OUTAGES).map(n => outageSource(n, url.origin, ctx))), now = new Date(), since = shift(kyiv(), -1);
  const local = clock(+now), offset = Math.round((Date.parse(local + 'Z') - now) / 36e5), at = `${local}+${String(offset).padStart(2, '0')}:00`;
  const failed = parts.filter(p => p.failed).flatMap(p => p.kinds), items = parts.flatMap(p => p.items).filter(i => (i.to || i.from) >= since).sort((a, b) => (b.published + b.id > a.published + a.id ? 1 : -1));
  const out = new Response(JSON.stringify({ at, failed, items }), { headers: { ...BASE, 'Cache-Control': `public, max-age=${failed.length ? 120 : 600}` } });
  ctx.waitUntil(cache.put(key, out.clone()));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return fail(405, 'Лише GET');
    const name = url.pathname.slice(5);
    if (name === 'outages') return outages(url, ctx);
    const route = Object.hasOwn(ROUTES, name) ? ROUTES[name] : null;
    if (!route) return fail(404, 'Немає такого джерела');
    const rule = route.q ? WORDS : route.id, id = rule ? url.searchParams.get(route.q ? 'q' : 'id') || '' : '';
    if (rule && !rule.test(id)) return fail(400, 'Невідомий запит');
    const page = Math.min(12, Math.max(1, url.searchParams.get('page') | 0));
    const branch = /\/(silpo|atb)$/.test(name) ? Math.min(3, Math.max(0, url.searchParams.get('branch') | 0)) : 0;

    // Спільний кеш: скільки б людей не відкрило сайт, джерело отримує приблизно один запит за ttl секунд.
    const cache = caches.default;
    // v — версія формату відповіді: змінили формат — збільшіть і тут, і в js/prices.js, щоб не прийшли старі дані з кешу.
    const key = new Request(`${url.origin}/api/${name}?id=${encodeURIComponent(id)}&branch=${branch}&page=${page}&v=3`);

    const hit = await cache.match(key);
    if (hit) return hit;
    if (route.key && !env[route.key]) return fail(503, 'Ключ не налаштовано');
    try {
      const r = await fetch(route.url(id, page, branch)
, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RitmWeb/1.0)', Accept: '*/*', 'Accept-Language': 'uk', ...(route.cookie && { Cookie: route.cookie(branch) }), ...(route.key && { Authorization: `${route.scheme ?? 'Bearer '}${env[route.key].trim()}` }) }, signal
: AbortSignal.timeout(25000)
      });
      if (!r.ok) return fail(502, 'Джерело відповіло ' + r.status);
      // Завжди text/plain: чужий HTML не повинен виконатися на нашому домені.
      const out = new Response((TRIM[route.trim] || (t => t))(await r.text()), { headers: { ...BASE, 'Cache-Control': `public, max-age=${typeof route.ttl === 'function' ? route.ttl() : route.ttl}` } });
      ctx.waitUntil(cache.put(key, out.clone()));
      return out;
    } catch {
      return fail(502, 'Джерело не відповідає');
    }
  }
};
