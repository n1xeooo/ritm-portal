// Cloudflare Worker: віддає сайт і маленький проксі для джерел без CORS.
// Проксі пускає лише до перелічених нижче адрес — довільні сайти через нього не відкрити.
const GPS = 'https://gps.poltava.ua/';
const GOODS = /^[a-z0-9-]{3,60}$/, TRACK = /^pt_(trol|bus)\d{1,3}$/, WORDS = /^[\p{L}\p{N} .,%&+’-]{2,60}$/u;
const ROUTES = {
  alerts: { url: () => 'https://api.alerts.in.ua/v3/alerts/active.md', ttl: 15 },
  grid: { url: () => 'https://t.me/s/Ukrenergo', ttl: 60 },
  cinema: { url: () => 'https://multiplex.ua/cinema/poltava/ekvator', ttl: 1800 },
  shelters: { url: () => 'https://online.poltava.ua/map/near', ttl: 86400 },
  'news/kolo': { url: () => 'https://kolo.news/rss', ttl: 300, trim: 'rss' },
  'news/hvylia': { url: () => 'https://poltavawave.com.ua/rss/', ttl: 300, trim: 'rss' },
  'news/0532': { url: () => 'https://www.0532.ua/rss', ttl: 300, trim: 'rss' },
  'events/ibilet': { url: () => 'https://poltava.internet-bilet.ua/', ttl: 3600, trim: 'ld' },
  'events/karabas': { url: () => 'https://poltava.karabas.com/', ttl: 3600, trim: 'ld' },
  'events/concert': { url: () => 'https://concert.ua/uk/catalog/poltava/all-categories', ttl: 3600, trim: 'ld' },
  // Ціни: сторінка каталогу (id) однієї з трьох мереж. Сільпо — вул. Європейська, 60А; METRO — Полтава.
  'goods/atb': { url: (id, p) => `https://www.atbmarket.com/catalog/${id}${p > 1 ? '?page=' + p : ''}`, ttl: 3600, trim: 'atb', id: GOODS },
  'goods/silpo': { url: (id, p) => `https://sf-ecom-api.silpo.ua/v1/uk/branches/1edb7330-4b55-6878-a70f-73524574f50b/products?limit=100&offset=${(p - 1) * 100}&deliveryType=SelfPickup&includeChildCategories=true&category=${id}`, ttl: 3600, id: GOODS },
  'goods/metro': { url: (id, p) => `https://stores-api.zakaz.ua/stores/48215625/categories/${id}/products/?per_page=100&page=${p}`, ttl: 3600, id: GOODS },
  // Пошук за назвою; АТБ свій пошук роботам не дозволяє, тому його тут немає.
  'search/silpo': { url: q => `https://sf-ecom-api.silpo.ua/v1/uk/branches/1edb7330-4b55-6878-a70f-73524574f50b/products?limit=100&offset=0&deliveryType=SelfPickup&search=${encodeURIComponent(q)}`, ttl: 3600, q: true },
  'search/metro': { url: q => `https://stores-api.zakaz.ua/stores/48215625/products/search/?q=${encodeURIComponent(q)}&per_page=100`, ttl: 3600, q: true },
  'gps/online': { url: () => GPS + 'online.json', ttl: 10 },
  'gps/route': { url: id => `${GPS}routes/${id}.json`, ttl: 4, id: TRACK },
  'gps/path': { url: id => `${GPS}path.php?act=path&id=${id}`, ttl: 86400, id: TRACK },
  'gps/stops': { url: id => `${GPS}stops.php?act=stops&id=${id}`, ttl: 86400, id: TRACK }
};
/** Сторінки важать до мегабайта, а сайту потрібні лише заголовки новин або розмітка подій. */
const pick = (t, re) => (t.match(re)?.[1] || '').replace(/\s+/g, ' ').trim();
const TRIM = {
  // Рядок на товар: посилання, назва, ціна, стара ціна, одиниця, бренд, фото.
  atb: t => t.split('<article').slice(1).filter(a => !a.includes('catalog-item--not-available')).map(a => [pick(a, /catalog-item__title[\s\S]*?href="([^"]+)"/), pick(a, /catalog-item__title[\s\S]*?<a[^>]*>([^<]*)/), pick(a, /value="([\d.]+)" class="product-price__top/),
    pick(a, /value="([\d.]+)" class="product-price__bottom/), pick(a, /product-price__unit">([^<]*)/), pick(a, /data-brand="([^"]*)/), pick(a, /<img src="([^"]+)" class="catalog-item__img/)].join('\t')).join('\n'),
  rss: t => t.replace(/<(content:encoded|yandex:full-text)>[\s\S]*?<\/\1>/g, ''),
  ld: t => (t.match(/<script[^>]*ld\+json[^>]*>[\s\S]*?<\/script>/g) || []).join('\n')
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
    const page = Math.min(5, Math.max(1, url.searchParams.get('page') | 0));

    // Спільний кеш: скільки б людей не відкрило сайт, джерело отримує приблизно один запит за ttl секунд.
    const cache = caches.default;
    const key = new Request(`${url.origin}/api/${name}?id=${encodeURIComponent(id)}&page=${page}`);
    const hit = await cache.match(key);
    if (hit) return hit;
    try {
      const r = await fetch(route.url(id, page), {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RitmWeb/1.0)', Accept: '*/*', 'Accept-Language': 'uk' }, signal: AbortSignal.timeout(25000)
      });
      if (!r.ok) return fail(502, 'Джерело відповіло ' + r.status);
      // Завжди text/plain: чужий HTML не повинен виконатися на нашому домені.
      const out = new Response((TRIM[route.trim] || (t => t))(await r.text()), { headers: { ...BASE, 'Cache-Control': `public, max-age=${route.ttl}` } });
      ctx.waitUntil(cache.put(key, out.clone()));
      return out;
    } catch {
      return fail(502, 'Джерело не відповідає');
    }
  }
};
