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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return fail(405, 'Лише GET');
    const name = url.pathname.slice(5);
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
