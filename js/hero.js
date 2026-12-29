// Верх головної: вітання, фото Полтави за порою року, швидкі картки й опади на тлі сторінки.
import { kyiv } from './data.js';
import { skyIcon } from './weather.js';

/** Фото з Вікісховища; автора й ліцензію треба показувати поруч. */
const SEASONS = [
  ['winter', 'Зима', 'Дерева в інеї в центрі Полтави', 'Alina Kvasha', '4.0', 92618134],
  ['spring', 'Весна', 'Фонтан у Петровському парку', 'Batsv', '3.0', 25913701],
  ['summer', 'Літо', 'Хрестовоздвиженський монастир над Подолом', 'Alexostrov', '3.0', 21355599],
  ['autumn', 'Осінь', 'Осінь у Полтавському дендропарку', 'Lahgo', '4.0', 59454882]
];
/** Пора року за київською датою: 0 — зима. */
const now = () => (+kyiv().iso.slice(5, 7) % 12) / 3 | 0;
/** Знак «Ритму» з малюнком пори року. До запуску скрипта його ставить рядок у <head> сторінки. */
export const logo = () => `img/season-${SEASONS[now()][0]}.svg`;
/** Те саме для сторінки: колір малюнка — під тему сайту. Без #light чи #dark файл дивиться на тему браузера, так працює значок вкладки. */
export const mark = () => `${logo()}#${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}`;
export function createHero({ S, D, ic, esc, card, go, analyze, qName, alertTile, online, paint }) {
  let picked = null;
  const quick = (to, icon, title, text, tone = '') => go(to, `<i>${ic(icon)}</i><span><b>${title}</b><small class="${tone}">${text}</small></span>${ic('right')}`, 'quick');
  function view() {
    const w = D.weather.data, h = kyiv().h, tr = D.transport, a = S.onboarded ? analyze(S.queue) : null, [av, as, ac] = alertTile();
    const hello = h < 5 ? 'Доброї ночі' : h < 11 ? 'Доброго ранку' : h < 18 ? 'Добрий день' : 'Добрий вечір';
    const date = new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' });
    const [id, , alt, author, cc, page] = SEASONS[picked ?? now()];
    return card(`<div class="welcome"><div><p class="muted">${date}</p><h2 class="hello">${hello},<br><em>Полтаво!</em></h2><p class="lead">Світло, ціни, транспорт, афіша й новини міста на одній сторінці.</p>
        <div class="row"><a class="btn" href="#/svitlo">Коли буде світло</a><a class="btn ghost" href="#/afisha/zaklady">Куди піти</a></div>
        <div class="row seasons" role="group" aria-label="Фото міста">${SEASONS.map(([, n], i) => `<button class="chip" data-act="season" data-v="${i}" aria-pressed="${i === (picked ?? now())}">${n}</button>`).join('')}</div></div>
      <figure><img src="img/city/${id}.jpg" alt="${alt}" width="1200" height="900">
        <a class="wnow" href="#/pohoda">${ic(w ? skyIcon(w.text, w.night) : 'cloud')}<b>${w ? `${w.temp}°` : '—'}</b><span>${w ? `${w.text}<small>Повітря: ${(w.air || 'немає даних').toLowerCase()}</small>` : D.weather.error ? 'Немає даних' : 'Завантажую…'}</span>${ic('right')}</a>
        <figcaption><a href="https://commons.wikimedia.org/?curid=${page}" target="_blank" rel="noopener">Фото: ${author}</a>, <a href="https://creativecommons.org/licenses/by-sa/${cc}/deed.uk" target="_blank" rel="noopener">CC BY-SA ${cc}</a></figcaption></figure></div>
      <div class="quicks">${quick('svitlo', 'bulb', a ? (a.off ? 'Світла немає' : 'Світло є') : 'Графік світла', S.onboarded ? esc(qName(S.queue)) : 'Оберіть свою чергу', a ? (a.off ? 't-danger' : 't-ok') : '')}
        ${quick('ukryttia', 'warn', 'Тривога', `${av}${ac === 't-ok' ? ' · укриття на мапі' : ` · ${esc(as)}`}`, ac)}
        ${quick('transport', 'bus', 'Транспорт', tr.data ? `На лінії: ${online()}` : tr.error ? 'Немає зв\'язку' : 'Завантажую…')}
        ${quick('tsiny', 'cart', 'Ціни', 'Де дешевше продукти')}</div>`, 'plain');
  }
  return { view, season(v) { picked = +v; paint(); } };
}

/** Дощ або сніг на тлі, коли він справді йде. Малюємо 30 кадрів за секунду й лише у видимій вкладці. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let kind = '', canvas = null, frame = 0;
export function fall(next) {
  if (calm.matches) next = '';
  if (next === kind) return;
  kind = next; cancelAnimationFrame(frame); canvas?.remove(); canvas = null;
  if (!kind) return;
  canvas = document.createElement('canvas'); canvas.id = 'fall'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  const own = canvas, c = own.getContext('2d'), snow = kind === 'snow', R = Math.random;
  const drops = Array.from({ length: Math.min(90, innerWidth / 14 | 0) }, () => ({ x: R(), y: R(), z: .4 + R() * .6, s: R() * 6.28 }));
  let last = 0;
  const draw = t => {
    if (own !== canvas) return;
    frame = requestAnimationFrame(draw);
    if (document.hidden || t - last < 33) return;
    const dt = Math.min(.1, (t - last) / 1000), W = own.width = innerWidth, H = own.height = innerHeight; last = t;
    c.strokeStyle = c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--fall');
    for (const d of drops) {
      d.y += dt * d.z * (snow ? .07 : .75); if (d.y > 1.05) { d.y = -.05; d.x = R(); }
      const x = d.x * W + (snow ? Math.sin(t / 1400 + d.s) * 18 : -d.y * 40), y = d.y * H;
      c.globalAlpha = d.z * (snow ? .55 : .4); c.beginPath();
      if (snow) { c.arc(x, y, d.z * 2.6, 0, 6.28); c.fill(); } else { c.lineWidth = d.z * 1.4; c.moveTo(x, y); c.lineTo(x - 3, y + 16 * d.z); c.stroke(); }
    }
  };
  frame = requestAnimationFrame(draw);
}
