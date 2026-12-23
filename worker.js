// Cloudflare Worker: віддає сайт і маленький проксі для джерел без CORS.
// Проксі пускає лише до перелічених нижче адрес — довільні сайти через нього не відкрити.
const GPS = 'https://gps.poltava.ua/';
const ROUTES = {
  alerts: { url: () => 'https://api.alerts.in.ua/v3/alerts/active.md', ttl: 15 },
  grid: { url: () => 'https://t.me/s/Ukrenergo', ttl: 60 },
  cinema: { url: () => 'https://multiplex.ua/cinema/poltava/ekvator', ttl: 1800 },
  shelters: { url: () => 'https://online.poltava.ua/map/near', ttl: 86400 },
  'gps/online': { url: () => GPS + 'online.json', ttl: 10 },
  'gps/route': { url: id => `${GPS}routes/${id}.json`, ttl: 4, id: true },
  'gps/path': { url: id => `${GPS}path.php?act=path&id=${id}`, ttl: 86400, id: true },
  'gps/stops': { url: id => `${GPS}stops.php?act=stops&id=${id}`, ttl: 86400, id: true }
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
    const id = route.id ? url.searchParams.get('id') || '' : '';
    if (route.id && !/^pt_(trol|bus)\d{1,3}$/.test(id)) return fail(400, 'Невідомий маршрут');

    // Спільний кеш: скільки б людей не відкрило сайт, джерело отримує приблизно один запит за ttl секунд.
    const cache = caches.default;
    const key = new Request(`${url.origin}/api/${name}?id=${id}`);
    const hit = await cache.match(key);
    if (hit) return hit;
    try {
      const r = await fetch(route.url(id), {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RitmWeb/1.0)', Accept: '*/*' }, signal: AbortSignal.timeout(25000)
      });
      if (!r.ok) return fail(502, 'Джерело відповіло ' + r.status);
      // Завжди text/plain: чужий HTML не повинен виконатися на нашому домені.
      const out = new Response(await r.text(), { headers: { ...BASE, 'Cache-Control': `public, max-age=${route.ttl}` } });
      ctx.waitUntil(cache.put(key, out.clone()));
      return out;
    } catch {
      return fail(502, 'Джерело не відповідає');
    }
  }
};
