// Куди піти: кав'ярні, ресторани, розваги й парки з OpenStreetMap.
import { kyiv, normalize } from './data.js';

export const GROUPS = [
  ['cafe', 'Кафе й кав\'ярні'], ['restaurant', 'Ресторани'], ['fast_food', 'Швидка їжа'], ['bar', 'Бари й паби'], ['sweet', 'Пекарні й солодке'],
  ['fun', 'Розваги'], ['museum', 'Музеї, театри, пам\'ятки'], ['park', 'Парки']
];
export const NAMES = Object.fromEntries(GROUPS), ONE = { cafe: 'Кафе', restaurant: 'Ресторан', fast_food: 'Швидка їжа', bar: 'Бар', sweet: 'Пекарня, солодке', fun: 'Розваги', museum: 'Культура', park: 'Парк' };
export const CUISINE = { pizza: 'піца', coffee_shop: 'кава', coffee: 'кава', sushi: 'суші', japanese: 'японська', ukrainian: 'українська', burger: 'бургери', italian: 'італійська', georgian: 'грузинська', kebab: 'кебаб', shawarma: 'шаурма', chicken: 'курка', asian: 'азійська', chinese: 'китайська', regional: 'місцева кухня', international: 'різні кухні', european: 'європейська', ice_cream: 'морозиво', cake: 'торти', dessert: 'десерти', pastry: 'випічка', bakery: 'випічка', steak_house: 'стейки', barbecue: 'гриль', bbq: 'гриль', grill: 'гриль', seafood: 'риба й морепродукти', fish: 'риба', tea: 'чай', sandwich: 'сендвічі', american: 'американська', turkish: 'турецька', breakfast: 'сніданки', noodle: 'локшина', hot_dog: 'хот-доги', beer: 'пиво', wine: 'вино', donut: 'пончики', crepe: 'млинці', pancake: 'млинці', vegetarian: 'вегетаріанська', mexican: 'мексиканська', french: 'французька', czech: 'чеська', german: 'німецька', korean: 'корейська', caucasian: 'кавказька', local: 'місцева кухня', friture: 'смажене', pasta: 'паста', salad: 'салати', soup: 'супи' };
const DAY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
/** true / false — відчинено чи ні; null — годин немає або їх не вдалося розібрати. */
export function isOpen(text, t = kyiv()) {
  if (!text) return null;
  if (/^24\/7$/.test(text.trim())) return true;
  const today = new Date(t.iso + 'T12:00Z').getUTCDay(), now = t.h * 60 + t.m, week = Array(7).fill(null);
  for (const rule of text.split(/;|,(?=\s*(?:Mo|Tu|We|Th|Fr|Sa|Su)\b[^;]*\d:)/)) {
    const m = rule.trim().match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)*)(.*)$/), hours = m[2].trim();
    const days = [...m[1].matchAll(/(Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su))?/g)];
    if (!hours || (!days.length && /PH/.test(m[1]))) continue;
    const spans = /^(off|closed)$/i.test(hours) ? [] : hours.split(',').map(x => x.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/));
    if (spans.some(x => !x)) return null;
    const set = days.length ? new Set(days.flatMap(([, a, b]) => { const out = []; let i = DAY.indexOf(a); const end = DAY.indexOf(b || a); for (;;) { out.push(i); if (i === end) return out; i = (i + 1) % 7; } })) : new Set([0, 1, 2, 3, 4, 5, 6]);
    for (const d of set) week[d] = spans.map(x => { const from = x[1] * 60 + +x[2]; let to = x[3] * 60 + +x[4]; if (to <= from) to += 1440; return [from, to]; });
  }
  if (week.every(x => !x)) return null;
  const y = (today + 6) % 7;
  return (week[today] || []).some(([a, b]) => now >= a && now < b) || (week[y] || []).some(([a, b]) => now + 1440 < b && now + 1440 >= a);
}
/** Шукаємо назву саме біля цієї точки: відкриється картка закладу з фото й відгуками, а не просто координати. */
export const gmaps = p => `https://www.google.com/maps/search/${encodeURIComponent(p.n.replace(/["«»/]/g, ' ').replace(/\s+/g, ' ').trim())}/@${p.la},${p.lo},18z?hl=uk`;
export const km = (a, b) => { const r = Math.PI / 180, x = (b.lo - a.lo) * r * Math.cos((a.la + b.la) / 2 * r), y = (b.la - a.la) * r; return Math.hypot(x, y) * 6371; };

export function createVenues({ D, esc, ic, card, openText, paint, toast }) {
  let group = 'cafe', q = '', open = false, me = null, busy = false, shown = 24;
  const ext = (url, html, cls = '') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${html}</a>`;
  function row(p, all) {
    const now = p.x ? null : isOpen(p.h), what = [all ? ONE[p.k] : '', ...(p.c || []).map(c => CUISINE[c]).filter(Boolean)].filter(Boolean), dist = me ? km(me, p) : 0;
    // x — на Google Картах заклад позначено як тимчасово закритий.
    const state = p.x ? '<span class="t-warn">Тимчасово зачинено</span>' : now === true ? '<span class="t-ok">Відчинено</span>' : now === false ? '<span class="t-danger">Зачинено</span>' : '';
    const tel = p.p && p.p.split(/[;,]/)[0].trim();
    return `<article class="venue"><h3>${esc(p.n)}</h3><p class="muted">${[...new Set(what)].map((w, i) => (i ? w : w[0].toUpperCase() + w.slice(1))).join(', ') || ONE[p.k]}${me ? ` · ${dist < 1 ? `${Math.round(dist * 100) * 10} м` : `${dist.toFixed(1).replace('.', ',')} км`}` : ''}</p>
      <p>${esc(p.a) || 'Адреса — на Google Картах'}</p>${p.h || p.x ? `<p class="small">${[state, !p.x && esc(openText(p.h))].filter(Boolean).join(' · ')}</p>` : ''}
      <div class="row">${ext(gmaps(p), `${ic('pin')}Google Карти`, 'chip')}${tel ? `<a class="chip" href="tel:${esc(tel.replace(/[^\d+]/g, ''))}">${ic('phone')}Телефон</a>` : ''}${p.w ? ext(p.w, /instagram/.test(p.w) ? 'Instagram' : /facebook/.test(p.w) ? 'Facebook' : 'Сайт', 'chip') : ''}</div></article>`;
  }
  function list() {
    const d = D.venues.data;
    if (!d) return card(D.venues.error ? '<p class="muted">Список закладів не завантажився. Оновіть сторінку.</p>' : '<div class="skel"></div>');
    const need = normalize(q);
    const found = d.list.filter(p => (need ? normalize([p.n, p.a, ONE[p.k], NAMES[p.k], ...(p.c || []).map(c => CUISINE[c] || '')].join(' ')).includes(need) : p.k === group) && (!open || (!p.x && isOpen(p.h) === true)));
    if (me) found.sort((a, b) => km(me, a) - km(me, b));
    // Без відстані спершу ті, про кого більше відомо: адреса, години, телефон.
    else found.sort((a, b) => (!!b.h + !!b.a + !!b.p + !!b.w) - (!!a.h + !!a.a + !!a.p + !!a.w) || a.n.localeCompare(b.n, 'uk'));
    if (!found.length) return card(`<p class="muted">Нічого не знайдено.${open ? ' Не в усіх закладів указано години, спробуйте вимкнути «Відчинено зараз».' : ' Спробуйте іншу назву, вулицю чи кухню.'}</p>`);
    return `<div class="venues">${found.slice(0, shown).map(p => row(p, !!need)).join('')}</div>${found.length > shown ? `<p class="row more-row"><button class="btn soft" data-act="venueMore">Показати ще (${found.length - shown})</button></p>` : ''}`;
  }
  const view = () => `<label class="field find">Назва, вулиця або кухня<input type="search" data-live="venue" value="${esc(q)}" placeholder="Піца, Соборності, кава" autocomplete="off"></label>
    <div class="scroll">${GROUPS.map(([k, n]) => `<button class="chip" data-act="venueKind" data-v="${k}" aria-pressed="${!q && k === group}">${n}</button>`).join('')}</div>
    <div class="row"><button class="chip" data-act="venueOpen" aria-pressed="${open}">Відчинено зараз</button><button class="chip" data-act="venueNear" aria-pressed="${!!me}">${ic('pin')}${busy ? 'Визначаю…' : 'Найближчі до мене'}</button></div>
    <div id="results">${list()}</div><p class="foot">Заклади: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">учасники OpenStreetMap</a>${D.venues.data ? `, ${D.venues.data.date.split('-').reverse().join('.')}` : ''}. Години можуть бути неактуальні, особливо у свята й під час відключень. Тимчасово зачинені позначено за Google Картами${D.venues.data ? ` станом на ${D.venues.data.date.split('-').reverse().join('.')}` : ''}. Ваше місце нікуди не надсилається.</p>`;
  return {
    view,
    live(v) { q = v; shown = 24; const el = document.querySelector('#results'); if (el) el.innerHTML = list(); },
    act: {
      venueKind(v) { group = v; q = ''; shown = 24; paint(); }, venueOpen() { open = !open; shown = 24; paint(); }, venueMore() { shown += 24; paint(); },
      venueNear() {
        if (me || busy) { me = null; return paint(); }
        if (!navigator.geolocation) return toast('Браузер не вміє визначати місце.');
        busy = true; paint();
        navigator.geolocation.getCurrentPosition(p => { me = { la: p.coords.latitude, lo: p.coords.longitude }; busy = false; shown = 24; paint(); },
          () => { busy = false; paint(); toast('Не вдалося визначити місце. Дозвольте доступ до геолокації.'); }, { timeout: 12000, maximumAge: 300e3 });
      }
    }
  };
}
