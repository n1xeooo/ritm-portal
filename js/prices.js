// Ціни на продукти: «Сільпо», АТБ і METRO поруч — за кілограм, літр або десяток.
import { API_BASE } from './config.js';
import { normalize } from './data.js';

export const SHOPS = [['silpo', 'Сільпо', 'https://silpo.ua'], ['atb', 'АТБ', 'https://www.atbmarket.com'], ['metro', 'METRO', 'https://metro.zakaz.ua']];
const shopName = Object.fromEntries(SHOPS.map(s => [s[0], s[1]]));
const HOUR = 3600e3;
/** unit — у чому порівнюємо; yes/no — які товари з розділу магазину беремо; max — найбільша фасовка для «найдешевше». */
const CATS = {
  moloko: { name: 'Молоко', unit: 'л', silpo: 'moloko-253', atb: '398-moloko', metro: 'milk-metro', yes: /молоко/, no: /продукт|молоковмисн|згущ|сух|напи|какао|кокос|мигдал|вивс|рослин|соев|коктейл|сир|рисов|смак|полуниц|банан|шокол/ },
  yaitsia: { name: 'Яйця', unit: '10 шт', silpo: 'kuriachi-iaitsia-4977', atb: '381-yaytsya-kuryachi-perepelini', metro: 'chicken-eggs-metro', yes: /яйц/, no: /перепел|варен|очищ|чищен/, max: 3 },
  khlib: { name: 'Хліб', unit: 'кг', silpo: 'khlib-5139', atb: '331-khlib', metro: 'bakery-products-metro', yes: /хлиб|батон/, no: /хлибц|крихт|квас/ },
  krupy: { name: 'Гречка', unit: 'кг', silpo: 'grechka-4872', atb: '395-krupi', metro: 'buckwheat-metro', yes: /греч/, no: /пластивц|хлибц/ },
  rys: { name: 'Рис', unit: 'кг', silpo: 'rys-4873', atb: '395-krupi', metro: 'rice-metro', yes: /рис(?![а-я])/, no: /борошн/ },
  makarony: { name: 'Макарони', unit: 'кг', silpo: 'makarony-4884', atb: '348-makaronni-virobi', metro: 'pasta-metro', no: /лазан|швидк|соус/ },
  oliia: { name: 'Олія', unit: 'л', dense: .92, silpo: 'soniashnykova-oliia-4905', atb: 'olia-ta-ocet', metro: 'sunflower-oil-metro', yes: /соняш|соняч/, no: /спрей/, max: 5 },
  tsukor: { name: 'Цукор', unit: 'кг', silpo: 'tsukor-4902', atb: '312-tsukor', metro: 'sugar-1-metro', yes: /цукор/, no: /пудр|ванил|замин|тростин|пресован|рафинад/, max: 5 },
  boroshno: { name: 'Борошно', unit: 'кг', silpo: 'pshenychne-boroshno-4889', atb: '341-boroshno', metro: 'flour-metro', yes: /борошн/, no: /рисов|вивс|кукур|греч|мигдал|житн|сумиш/, max: 5 },
  smetana: { name: 'Сметана', unit: 'кг', silpo: 'smetana-4376', atb: '329-smetana', metro: 'sour-cream-metro', yes: /сметан/, no: /продукт|молоковмисн/ },
  kefir: { name: 'Кефір', unit: 'л', silpo: 'kefir-riazhanka-airan-4984', atb: '316-kislomolochni-napoi', metro: 'kefir-metro', yes: /кефир/ },
  maslo: { name: 'Масло', unit: 'кг', silpo: 'maslo-4980', atb: '414-maslo-i-margarin', metro: 'sweet-butter-metro', yes: /масло/, no: /продукт|маргарин|спред|арахис|шокол|ги(?![а-я])|топлен/ },
  syr: { name: 'Твердий сир', unit: 'кг', silpo: 'tverdi-i-napivtverdi-syry-5008', atb: '433-siri-tverdi', metro: 'hard-cheese-metro', yes: /сир/, no: /соус|снек|продукт|моц+арел|бринз|фета|плавлен|камамбер|вершков|кисломол/ },
  kurka: { name: 'Курятина', unit: 'кг', silpo: 'kuriatyna-4426', atb: '344-m-yaso-okholodzhene', metro: 'chicken-metro', yes: /кур/, no: /свин|ялович/ },
  ovochi: { name: 'Овочі', unit: 'кг', silpo: 'ovochi-4808', atb: '289-ovochi', metro: 'vegetables-metro', no: /микс|салат|сумиш/ },
  frukty: { name: 'Фрукти', unit: 'кг', silpo: 'frukty-4791', atb: '288-frukti-yagodi', metro: 'fruits-metro' },
  kava: { name: 'Кава', unit: 'кг', silpo: 'kava-5110', atb: '286-kava-kakao', metro: 'coffee-metro', yes: /кава|кави/, no: /какао|напи|вершк|3\s*в\s*1|капсул|стик|цикор/ },
  voda: { name: 'Вода', unit: 'л', silpo: 'voda-5087', atb: '367-voda', metro: 'mineral-water-metro', yes: /вода/, no: /сик|смак|солодк|лимон/, max: 10 }
};
/** Розділи, де «найдешевше» має сенс лише в межах виду: філе з філе, картопля з картоплею. */
const KINDS = Object.fromEntries(Object.entries({
  kurka: [['Філе', /филе(?! стег)/], ['Стегно', /стегн/], ['Гомілка', /гомилк/], ['Крило', /крил/], ['Тушка', /тушка/]],
  ovochi: [['Картопля', /картопл/], ['Морква', /морк/], ['Цибуля', /цибуля(?! (зелен|порей))/], ['Капуста', /капуста( молода)?( билокач|$| \d)/], ['Буряк', /буряк/], ['Огірки', /огир/], ['Помідори', /томат|помидор/]],
  frukty: [['Яблука', /яблук/], ['Банани', /банан/], ['Апельсини', /апельсин/], ['Мандарини', /мандарин/], ['Лимони', /лимон/], ['Груші', /груш/]]
}).map(([cat, l]) => [cat, l.map(([name, only]) => ({ cat, name, n: 1, text: '1 кг', only }))]));
const DONE = /асорти|набир|маринад|маринов|копчен|солон|квашен|варен|фарш|сушен/;
/** Набір покупок: розділ, скільки базових одиниць, уточнення. */
const BASKET = [
  ['moloko', 'Молоко', 1, '1 л'], ['yaitsia', 'Яйця', 1, '10 шт'], ['khlib', 'Хліб', .5, '500 г'], ['maslo', 'Масло', .2, '200 г'], ['smetana', 'Сметана', .3, '300 г'], ['krupy', 'Гречка', 1, '1 кг'], ['rys', 'Рис', 1, '1 кг'],
  ['makarony', 'Макарони', .5, '500 г'], ['oliia', 'Олія', 1, '1 л'], ['tsukor', 'Цукор', 1, '1 кг'], ['boroshno', 'Борошно', 1, '1 кг'], ['kurka', 'Філе куряче', 1, '1 кг', /филе/], ['ovochi', 'Картопля', 1, '1 кг', /картопл/], ['ovochi', 'Морква', 1, '1 кг', /морк/], ['ovochi', 'Цибуля', 1, '1 кг', /цибул/], ['syr', 'Твердий сир', .2, '200 г']
].map(([cat, name, n, text, only]) => ({ id: name, cat, name, n, text, only }));
export const BASKET_DEFAULT = ['Молоко', 'Яйця', 'Хліб', 'Масло', 'Гречка', 'Олія', 'Цукор', 'Картопля'];

const load = async (shop, id, page) => {
  const r = await fetch(`${API_BASE}/api/goods/${shop}?id=${id}&page=${page}`, { signal: AbortSignal.timeout(28000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
};
const unesc = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent;
const READ = {
  silpo: t => JSON.parse(t).items.filter(p => p.stock > 0).map(p => ({ title: p.title, size: p.displayRatio, price: p.price, old: p.oldPrice, kilo: p.ratio === 'кг', brand: p.brandTitle, url: `https://silpo.ua/product/${p.slug}`, img: p.icon && `https://images.silpo.ua/products/300x300/webp/${p.icon}` })),
  atb: t => t.split('\n').map(l => l.split('\t')).filter(l => +l[2]).map(([url, title, price, old, unit, brand, img]) => ({ title: unesc(title), price: +price, old: +old || null, kilo: unit === '/кг', brand: unesc(brand), url: 'https://www.atbmarket.com' + url, img })),
  metro: t => JSON.parse(t).results.filter(p => p.in_stock).map(p => ({ title: p.title, price: p.price / 100, old: p.discount?.status ? p.discount.old_price / 100 : null, kilo: p.unit === 'kg', brand: p.producer?.trademark, bundle: p.bundle, url: p.web_url, img: p.img?.s200x200 }))
};
const FULL = { silpo: t => JSON.parse(t).items.length === 100, metro: t => JSON.parse(t).results.length === 100, atb: t => t.split('\n').length > 25 };

const number = s => +s.replace(',', '.');
/** Кількість у кг, літрах або десятках; null — якщо магазин її не вказав. */
export function amountOf(text, unit, dense = 1) {
  const t = text.toLowerCase().replace(/\s+/g, ' ');
  if (unit === '10 шт') { const m = [...t.matchAll(/(\d+)\s*шт/g)].at(-1); return m ? m[1] / 10 : null; }
  const m = t.match(/(?:(\d+)\s*[xх×*]\s*)?(\d+(?:[.,]\d+)?)\s*(кг|гр|г|мл|л)(?![а-яіїєґ])/);
  if (!m) return null;
  const small = m[3] === 'г' || m[3] === 'гр' || m[3] === 'мл', mass = m[3] !== 'мл' && m[3] !== 'л';
  return (+m[1] || 1) * number(m[2]) / (small ? 1000 : 1) / (unit === 'л' && mass ? dense : 1) || null;
}
const FILLER = /^(молоко|питне|яйц[еяь]|курячи|куряче|харчови|столови|фас|фасован[аеи]|карт|лоток|пл|пет|тетра|пак|упаковка|уп|охолоджен[аеи]|крупа|цукор|сметана|кефир|масло|вершкове|солодковершкове|сир|хлиб|олия|соняшникова|вода|минеральна|борошно|пшеничне|макарони|вироби|макаронни|кава|рис|гречана|гречка|ультрапастеризоване|пастеризоване|коровяче|в|з|та|и|у|а|п|е|т|тм|гатунок|гат|вищий|ассортименти|асортименти)$/;
/** Ключ «той самий товар»: бренд, фасовка, жирність і решта слів назви мають збігтися повністю. */
function keyOf(p) {
  if (!p.brand || !p.amount || p.kilo) return null;
  const brand = normalize(p.brand).replace(/[«»"®.\-&]/g, ' ').split(/\s+/).filter(Boolean);
  const t = normalize(p.title).replace(/вищ[ао]\w* категори[ия]|с[вo]?0|c0/g, ' к0 ').replace(/(?:^|\s)(?:[сc]1|1\s*кат\S*(?:\s*категори\S*)?)/g, ' к1 ');
  const fat = t.match(/(\d+(?:[.,]\d+)?)\s*%/)?.[1].replace(',', '.') || '';
  const words = t.replace(/\d+(?:[.,]\d+)?\s*(%|кг|гр|г|мл|л|шт)(?![а-я])/g, ' ').replace(/[^а-яa-z0-9]+/g, ' ').split(' ').filter(w => w && !FILLER.test(w) && !brand.includes(w));
  return [brand.join(' '), p.amount.toFixed(2), fat, [...new Set(words)].sort().join(' ')].join('|');
}
const money = n => n.toFixed(2).replace('.', ',');

export function createPrices({ S, esc, ic, card, head, go, paint, save }) {
  const G = {};
  const wait = [];
  let cat = 'moloko', shop = '', q = '', shown = 24, mode = 'cat', active = 0;

  async function loadShop(c, name, part) {
    const def = CATS[c], out = [], seen = new Set();
    for (let page = 1; page <= 3; page++) {
      const text = await load(name, def[name], page), list = READ[name](text), fresh = list.filter(p => !seen.has(p.url));
      fresh.forEach(p => seen.add(p.url)); out.push(...fresh);
      if (!fresh.length || !FULL[name](text)) break;
      part(refine(c, name, out));
    }
    return refine(c, name, out);
  }
  function refine(c, name, out) {
    const def = CATS[c];
    return out.filter(p => { const t = normalize(p.title); return (!def.yes || def.yes.test(t)) && !def.no?.test(t); }).map(p => {
      const one = p.kilo ? 1 : (p.size && amountOf(p.size, def.unit, def.dense)) || amountOf(p.title, def.unit, def.dense);
      // METRO продає й упаковками: «0,75л 6шт» — ціна за всі шість; якщо «6х0,75л», множник уже врахований.
      const packed = p.bundle > 1 && !p.kilo && def.unit !== '10 шт' && !/\d\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*(?:кг|г|мл|л)/i.test(p.title);
      const amount = one && packed ? one * p.bundle : one, x = { ...p, shop: name, amount, per: amount ? p.price / amount : null };
      return { ...x, key: keyOf(x) };
    });
  }
  /** Щонайбільше два розділи одночасно; той, що на екрані, — без черги. */
  function pump() {
    while (wait.length && (active < 2 || wait.includes(cat))) {
      const i = Math.max(0, wait.indexOf(cat)), c = wait.splice(i, 1)[0], g = G[c];
      active++;
      Promise.all(SHOPS.map(async ([name]) => {
        const put = l => { if (!g.at) { g.shops[name] = l; paint(); } };
        try { g.shops[name] = await loadShop(c, name, put); } catch { g.shops[name] ??= null; }
        paint();
      })).then(() => { g.at = Date.now(); g.busy = false; active--; pump(); paint(); });
    }
  }
  function need(c) {
    const g = G[c] ||= { shops: {} };
    if (g.busy || (g.at && Date.now() - g.at < (Object.values(g.shops).includes(null) ? 60e3 : HOUR))) return;
    g.busy = true;
    wait.push(c); pump();
  }
  const list = (c, name) => G[c]?.shops[name];
  /** Найдешевше за одиницю серед звичайних фасовок. */
  function best(c, name, only) {
    const l = list(c, name)?.filter(p => p.per && p.amount <= (CATS[c].max || 3) && (!only || (t => only.test(t) && !(KINDS[c] && DONE.test(t)))(normalize(p.title))));
    return l?.length ? l.reduce((a, b) => (b.per < a.per ? b : a)) : null;
  }
  const waiting = (c, name) => list(c, name) === undefined;
  const cell = (c, name, only, n = 1) => { const p = best(c, name, only); return p ? p.per * n : null; };
  const mins = vals => Math.min(...vals.filter(v => v != null));
  const shownPrice = v => money(v);

  /** Рядки «товар × магазин»; найнижча ціна позначена і кольором, і галочкою. */
  function table(rows, foot = '') {
    return `<table class="cmp"><thead><tr><th scope="col"><span class="vh">Товар</span></th>${SHOPS.map(s => `<th scope="col">${s[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => {
      const vals = SHOPS.map(([s]) => cell(r.cat, s, r.only, r.n)), min = !G[r.cat] || G[r.cat].busy || vals.filter(v => v != null).length < 2 ? null : mins(vals);
      return `<tr><th scope="row">${r.name}<small>${r.text}</small></th>${vals.map((v, i) => (v == null ? `<td>${waiting(r.cat, SHOPS[i][0]) ? '<i class="dots">…</i>' : '—'}</td>` : `<td class="${v === min ? 'low' : ''}">${v === min ? '<span class="vh">Найдешевше: </span>' : ''}${shownPrice(v)}</td>`)).join('')}</tr>`;
    }).join('')}</tbody>${foot}</table>`;
  }
  const HOME = ['Молоко', 'Яйця', 'Хліб', 'Олія', 'Цукор'].map(n => BASKET.find(b => b.id === n));
  const pricesCard = () => card(`${head('cart', 'Де дешевше', go('tsiny', `Усі ціни${ic('right')}`, 'morelink'))}${table(HOME)}<p class="muted small">Найнижча ціна в гривнях за вказану кількість.</p>`);

  const photo = p => `<span class="ph">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
  const link = (p, html, cls) => `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener">${html}</a>`;
  const per = p => (p.per ? `${money(p.per)} за ${CATS[cat].unit}` : 'кількість не вказано');
  const offer = p => link(p, `${photo(p)}<span><b>${esc(p.title)}</b><small>${shopName[p.shop]} · ${per(p)}</small></span><strong>${money(p.price)}${p.old > p.price ? `<s>${money(p.old)}</s>` : ''}</strong>`, 'offer');
  function same() {
    const by = {};
    for (const [s] of SHOPS) for (const p of list(cat, s) || []) if (p.key) ((by[p.key] ||= {})[s] ||= p);
    return Object.values(by).map(g => Object.values(g).sort((a, b) => a.price - b.price)).filter(g => g.length > 1).sort((a, b) => (b.at(-1).price - b[0].price) - (a.at(-1).price - a[0].price));
  }
  function results() {
    const need = normalize(q), all = SHOPS.flatMap(([s]) => list(cat, s) || []).filter(p => (!shop || p.shop === shop) && (!need || normalize(p.title).includes(need))).sort((a, b) => (a.per ?? 1e9) - (b.per ?? 1e9));
    if (!all.length) return G[cat]?.at ? card('<p class="muted">Нічого не знайдено. Змініть назву або магазин.</p>') : card('<div class="skel"></div><div class="skel"></div>');
    return card(`<div class="offers">${all.slice(0, shown).map(offer).join('')}</div>${all.length > shown ? `<button class="btn soft" data-act="priceMore">Показати ще (${all.length - shown})</button>` : ''}`);
  }
  function viewCat() {
    need(cat);
    const def = CATS[cat], tops = SHOPS.map(([s]) => best(cat, s)), ready = !G[cat].busy && tops.filter(Boolean).length > 1, min = mins(tops.map(p => p?.per)), twins = same();
    const failed = SHOPS.filter(([s]) => list(cat, s) === null).map(s => s[1]);
    return `<div class="scroll">${Object.entries(CATS).map(([k, c]) => `<button class="chip" data-act="priceCat" data-v="${k}" aria-pressed="${k === cat}">${c.name}</button>`).join('')}</div>
      ${KINDS[cat] ? card(table(KINDS[cat])) : `<div class="three tops">${SHOPS.map(([s, name], i) => { const p = tops[i]; return p ? link(p, `<div class="line"><span>${name}</span>${!ready ? '' : p.per === min ? '<em>Найдешевше</em>' : `<small>дорожче на ${money(p.per - min)}</small>`}</div><p class="sum">${money(p.per)} <small>грн за ${def.unit}</small></p><div class="pick">${photo(p)}<span>${esc(p.title)}<small>${money(p.price)} грн</small></span></div>`, `card${ready && p.per === min ? ' win' : ''}`) : card(`<div class="line"><span>${name}</span></div>${waiting(cat, s) ? '<div class="skel"></div>' : `<p class="muted">${list(cat, s) === null ? 'Магазин зараз не відповідає.' : 'Такого товару немає.'}</p>`}`); }).join('')}</div>`}
      ${failed.length && !G[cat].busy ? `<p class="row"><button class="btn soft" data-act="priceRetry">Спробувати ще раз: ${failed.join(', ')}</button></p>` : ''}
      ${twins.length ? card(`${head('swap', 'Однаковий товар у різних магазинах')}<div class="twins">${twins.slice(0, 12).map(g => `<div class="twin">${photo(g.find(p => p.img) || g[0])}<div><b>${esc(g[0].title)}</b><p>${g.map((p, i) => link(p, `${shopName[p.shop]} <b>${money(p.price)}</b>`, i || g[0].price === g[1].price ? '' : 'low')).join('')}</p></div></div>`).join('')}</div>`) : ''}
      <h2 class="section">Усі пропозиції</h2><div class="tools"><label class="field">Назва товару<input type="search" data-live="price" value="${esc(q)}" placeholder="Яготинське"></label><label class="select">Магазин<select data-act="priceShop"><option value="">Усі магазини</option>${SHOPS.map(([s, n]) => `<option value="${s}" ${s === shop ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div id="results">${results()}</div>`;
  }
  function viewBasket() {
    const rows = BASKET.filter(b => S.basket.includes(b.id));
    new Set(rows.map(r => r.cat)).forEach(need);
    const full = rows.filter(r => SHOPS.every(([s]) => cell(r.cat, s, r.only) != null)), sums = SHOPS.map(([s]) => full.reduce((a, r) => a + cell(r.cat, s, r.only, r.n), 0)), min = mins(sums), left = rows.filter(r => G[r.cat].busy).length;
    const foot = full.length ? `<tfoot><tr><th scope="row">Разом<small>товарів: ${full.length}</small></th>${sums.map(v => `<td class="${!left && v === min ? 'low' : ''}">${shownPrice(v)}</td>`).join('')}</tr></tfoot>` : '';
    const who = SHOPS[sums.indexOf(min)]?.[1], max = Math.max(...sums);
    return `<div class="cols2"><div class="col">${card(`${head('cart', 'Що купуємо')}<div class="row">${BASKET.map(b => `<button class="chip" data-act="basket" data-v="${b.id}" aria-pressed="${S.basket.includes(b.id)}">${b.name}</button>`).join('')}</div>`)}</div>
      ${card(rows.length ? `${full.length ? `<div role="status"><p class="title">${left ? 'Збираю ціни…' : `Найдешевше: ${who}`}</p><p class="muted">${left ? `Залишилося товарів: ${left}` : `Різниця з найдорожчим — ${money(max - min)} грн`}</p></div>` : '<p class="muted" role="status">Збираю ціни в магазинах…</p>'}${table(rows, foot)}${full.length < rows.length && !left ? '<p class="muted small">У суму входять лише товари, які є в усіх трьох магазинах.</p>' : ''}` : '<p class="muted">Оберіть хоча б один товар.</p>')}</div>`;
  }
  const view = () => `<div class="seg" role="group" aria-label="Вигляд">${[['cat', 'За товаром'], ['basket', 'Мій набір']].map(([k, n]) => `<button data-act="priceMode" data-v="${k}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div>${mode === 'cat' ? viewCat() : viewBasket()}
    <p class="foot">Ціни з онлайн-каталогів, оновлюються раз на годину: Сільпо — вул. Європейська, 60А, METRO — Полтава, АТБ — загальний каталог без вибору міста. На полиці ціна може відрізнятися. Порівнюємо найдешевший товар кожного виду, а не однакову якість.</p>`;

  return {
    card: pricesCard, view, wantHome: () => new Set(HOME.map(b => b.cat)).forEach(need),
    shop(v) { shop = v; shown = 24; },
    live(v) { q = v; shown = 24; const el = document.querySelector('#results'); if (el) el.innerHTML = results(); },
    act: {
      priceCat(v) { cat = v; q = ''; shown = 24; paint(); }, priceMode(v) { mode = v; paint(); }, priceMore() { shown += 24; paint(); }, priceRetry() { G[cat].at = 0; paint(); },
      basket(v) { S.basket = S.basket.includes(v) ? S.basket.filter(x => x !== v) : [...S.basket, v]; save(); paint(); }
    }
  };
}
