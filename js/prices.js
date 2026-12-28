// Ціни на продукти: «Сільпо», АТБ і METRO поруч — за кілограм, літр або десяток.
import { API_BASE } from './config.js';
import { normalize } from './data.js';
import { complete } from './words.js';
import { createBasket } from './basket.js';
import { createHistory } from './history.js';
import { stems, rank, atbSections, brandOf, isBrand } from './search.js';

export const SHOPS = [['silpo', 'Сільпо', 'https://silpo.ua'], ['atb', 'АТБ', 'https://www.atbmarket.com'], ['metro', 'METRO', 'https://metro.zakaz.ua']];
const shopName = Object.fromEntries(SHOPS.map(s => [s[0], s[1]]));
const HOUR = 3600e3;
/** unit — у чому порівнюємо; yes/no — які товари з розділу магазину беремо; max — найбільша фасовка для «найдешевше». */
export const CATS = {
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
export const KINDS = Object.fromEntries(Object.entries({
  kurka: [['Філе', /филе(?! стег)/], ['Стегно', /стегн/], ['Гомілка', /гомилк/], ['Крило', /крил/], ['Тушка', /тушка/]],
  ovochi: [['Картопля', /картопл/], ['Морква', /морк/], ['Цибуля', /цибуля(?! (зелен|порей))/], ['Капуста', /капуста( молода)?( билокач|$| \d)/], ['Буряк', /буряк/], ['Огірки', /огир/], ['Помідори', /томат|помидор/]],
  frukty: [['Яблука', /яблук/], ['Банани', /банан/], ['Апельсини', /апельсин/], ['Мандарини', /мандарин/], ['Лимони', /лимон/], ['Груші', /груш/]]
}).map(([cat, l]) => [cat, l.map(([name, only]) => ({ cat, name, n: 1, text: '1 кг', only }))]));
const DONE = /асорти|набир|маринад|маринов|копчен|солон|квашен|варен|фарш|сушен/;
/** Набір покупок: розділ, скільки базових одиниць, уточнення. */
export const BASKET = [
  ['moloko', 'Молоко', 1, '1 л'], ['yaitsia', 'Яйця', 1, '10 шт'], ['khlib', 'Хліб', .5, '500 г'], ['maslo', 'Масло', .2, '200 г'], ['smetana', 'Сметана', .3, '300 г'], ['krupy', 'Гречка', 1, '1 кг'], ['rys', 'Рис', 1, '1 кг'],
  ['makarony', 'Макарони', .5, '500 г'], ['oliia', 'Олія', 1, '1 л'], ['tsukor', 'Цукор', 1, '1 кг'], ['boroshno', 'Борошно', 1, '1 кг'], ['kurka', 'Філе куряче', 1, '1 кг', /филе/], ['ovochi', 'Картопля', 1, '1 кг', /картопл/], ['ovochi', 'Морква', 1, '1 кг', /морк/], ['ovochi', 'Цибуля', 1, '1 кг', /цибул/], ['syr', 'Твердий сир', .2, '200 г']
].map(([cat, name, n, text, only]) => ({ id: name, cat, name, n, text, only }));
export const BASKET_DEFAULT = ['Молоко', 'Яйця', 'Хліб', 'Масло', 'Гречка', 'Олія', 'Цукор', 'Картопля'];

const LATIN = 'aceiopxyABCEHIKMOPTXkmt', CYRILLIC = 'асеіорхуАВСЕНІКМОРТХкмт';
/** Магазини пишуть «Кaвa» і «Хлiб» упереміш із латиницею: на вигляд те саме, а пошук такого слова не бачить. */
export const cyrillicOnly = s => (s || '').replace(/\p{L}+/gu, w => (/[\u0400-\u04FF]/.test(w) ? w.replace(/[a-z]/gi, c => CYRILLIC[LATIN.indexOf(c)] || c) : w));
const text = async path => {
  const r = await fetch(`${API_BASE}/api/${path}`, { signal: AbortSignal.timeout(28000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
};
const unesc = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent;
const READ = {
  silpo: t => JSON.parse(t).items.filter(p => p.price > 0).map(p => ({ title: cyrillicOnly(p.title), size: p.displayRatio, price: p.price, old: p.oldPrice, kilo: p.ratio === 'кг', gone: !(p.stock > 0), brand: cyrillicOnly(p.brandTitle), url: `https://silpo.ua/product/${p.slug}`, img: p.icon && `https://images.silpo.ua/products/300x300/webp/${p.icon}` })),
  atb: t => t.split('\n').map(l => l.split('\t')).filter(l => +l[2]).map(([url, title, price, old, unit, brand, img, gone]) => ({ title: cyrillicOnly(unesc(title)), price: +price, old: +old || null, kilo: unit === '/кг', gone: gone === '1', brand: cyrillicOnly(unesc(brand)), url: 'https://www.atbmarket.com' + url, img: img?.startsWith('https') ? img : '' })),
  metro: t => JSON.parse(t).results.filter(p => p.price > 0).map(p => ({ title: cyrillicOnly(p.title), price: p.price / 100, old: p.discount?.status ? p.discount.old_price / 100 : null, kilo: p.unit === 'kg', gone: !p.in_stock, brand: cyrillicOnly(p.producer?.trademark), bundle: p.bundle, url: p.web_url, img: p.img?.s200x200 }))
};
/** Скільки сторінок у розділі чи пошуку; для АТБ це число сервер пише першим рядком. */
const PAGES = { silpo: t => Math.ceil(JSON.parse(t).total / 100), metro: t => Math.ceil(JSON.parse(t).count / 100), atb: t => +t.match(/^#pages\t(\d+)/)?.[1] };
const MAX_PAGES = 12;
/** «Сільпо» й АТБ віддають каталог лише окремого магазину, тож питаємо по чотири полтавські (адреси — у worker.js). */
const BRANCHES = { silpo: [0, 1, 2, 3], atb: [0, 1, 2, 3] };
/** Той самий товар із кількох магазинів мережі: беремо той, що в наявності, а з них — дешевший. */
function merge(lists) {
  const by = new Map();
  for (const p of lists.flat()) { const o = by.get(p.url); if (!o || (p.gone === o.gone ? p.price < o.price : o.gone)) by.set(p.url, p); }
  return [...by.values()];
}
/** Усі сторінки: перша каже, скільки їх, решту беремо по три одночасно. first — показати початок, gap — якоїсь сторінки так і не дочекалися. */
export async function loadPages(name, path, first, gap) {
  const page = async (b, n) => { const t = await text(`${path}&branch=${b}&page=${n}&v=3`); return [READ[name](t), PAGES[name](t) || 1]; };
  const twice = (b, n) => page(b, n).catch(() => page(b, n));
  const branches = BRANCHES[name] || [0], starts = await Promise.allSettled(branches.map(b => twice(b, 1)));
  if (starts.every(r => r.reason)) throw starts[0].reason;
  const all = [], rest = [];
  starts.forEach((r, i) => {
    if (r.reason) return gap();
    all.push(r.value[0]);
    for (let n = 2; n <= Math.min(r.value[1], MAX_PAGES); n++) rest.push([branches[i], n]);
  });
  if (rest.length) first?.(merge(all));
  await Promise.all([1, 2, 3].map(async () => { while (rest.length) try { all.push((await twice(...rest.shift()))[0]); } catch { gap(); } }));
  return merge(all);
}

const number = s => +s.replace(',', '.');
/** Кількість у кг, літрах або десятках; null — якщо магазин її не вказав. */
export function amountOf(text, unit, dense = 1) {
  const t = text.toLowerCase().replace(/\s+/g, ' ');
  if (unit === '10 шт') { const m = [...t.matchAll(/(\d+)\s*шт/g)].at(-1); return m ? m[1] / 10 : null; }
  // Множник буває з обох боків: «30 ф/п x 2 г», «2г*25шт».
  const m = t.match(/(?:(\d+)\s*(?:ф\/п|шт\.?|пак[а-я]*\.?)?\s*[xх×*]\s*)?(\d+(?:[.,]\d+)?)\s*(кг|гр|г|мл|л)(?![а-яіїєґ])(?:\s*[xх×*]\s*(\d+))?/);
  if (!m) return null;
  const small = m[3] === 'г' || m[3] === 'гр' || m[3] === 'мл', mass = m[3] !== 'мл' && m[3] !== 'л';
  return (+m[1] || +m[4] || 1) * number(m[2]) / (small ? 1000 : 1) / (unit === 'л' && mass ? dense : 1) || null;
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
/** Для довільного товару одиницю беремо з фасовки: літри, кілограми або штуки. */
export function unitOf(p) {
  if (p.kilo) return 'кг';
  // «2-5кг» на підгузках — вага дитини, а не товару.
  if (/\d\s*[-–]\s*\d+\s*кг|\d\+?\s*кг\s*\d+\s*шт/i.test(p.title)) return 'шт';
  const m = `${p.size || ''} ${p.title}`.toLowerCase().match(/\d\s*(мл|л|кг|гр|г)(?![а-яіїєґ])/);
  return m ? (m[1] === 'мл' || m[1] === 'л' ? 'л' : 'кг') : 'шт';
}
/** Розділ показуємо цілком, а other — товар іншого виду (згущене серед молока): у порівняння не йде. В АТБ розділи спільні, тож чуже відкидаємо. */
export function refine(c, name, out) {
  const def = CATS[c];
  return out.flatMap(p => { const t = normalize(p.title), named = !def.yes || def.yes.test(t); return named || name !== 'atb' ? { ...priced(p, name, def), other: !named || !!def.no?.test(t) } : []; });
}
export function priced(p, name, def) {
    const one = p.kilo ? 1 : def.unit === 'шт' ? 1 : (p.size && amountOf(p.size, def.unit, def.dense)) || amountOf(p.title, def.unit, def.dense);
    // METRO продає й упаковками: «0,75л 6шт» — ціна за всі шість; якщо «6х0,75л», множник уже врахований.
    const packed = p.bundle > 1 && !p.kilo && def.unit !== '10 шт' && !/\d\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*(?:кг|г|мл|л)|\d\s*(?:кг|г|мл|л)\s*[xх×*]\s*\d/i.test(p.title);
    const amount = one && packed ? one * p.bundle : one, x = { ...p, shop: name, unit: def.unit, amount, per: amount ? p.price / amount : null };
    return { ...x, key: keyOf(x) };
}
/** Товар для порівняння: в наявності, звичайної фасовки, саме того виду. */
export const usable = (p, max = 5) => p.per && !p.gone && !p.other && p.amount <= max;
export const ofKind = (p, only, raw) => { const t = normalize(p.title); return only.test(t) && !(raw && DONE.test(t)); };
export const CAT_IDS = Object.keys(CATS);
/** Для історії цін (збирає сервер): найнижча ціна за одиницю в мережі; розділи з видами — окремо за кожним видом. */
export async function cheapest(c, name) {
  let partial = false;
  const l = refine(c, name, await loadPages(name, `goods/${name}?id=${CATS[c][name]}`, null, () => { partial = true; }));
  if (partial || !l.length) throw new Error(partial ? 'not all pages answered' : 'empty section');
  const low = only => { const v = l.filter(p => usable(p, CATS[c].max) && (!only || ofKind(p, only, true))).map(p => p.per); return v.length ? Math.round(Math.min(...v) * 100) / 100 : null; };
  return Object.fromEntries(KINDS[c] ? KINDS[c].map(k => [`${c}/${k.name}`, low(k.only)]) : [[c, low()]]);
}
const money = n => n.toFixed(2).replace('.', ',');

export function createPrices({ S, esc, ic, card, head, more, rates, paint, save }) {
  const G = {}, H = createHistory({ SHOPS, card, head, money, paint });
  const wait = [];
  let cat = 'moloko', shop = '', q = '', shown = 24, mode = 'cat', active = 0, timer = 0;
  /** Набране доповнюємо до назви товару: «й» — це вже «Йогурт». Невідоме слово шукаємо як є, з трьох літер. */
  const keyFor = text => { const { word, guess } = complete(text || ''); return guess || word.length > 2 ? '?' + normalize(word).replace(/\s+/g, ' ') : ''; };
  const query = () => keyFor(q);
  /** Що зараз на екрані: пошук або розділ. */
  const cur = () => query() || cat;
  const defOf = c => (c[0] === '?' ? G[c].def : CATS[c]);
  const typing = () => document.activeElement?.dataset?.live === 'price';
  /** Поки людина друкує, поле не чіпаємо — міняється лише видача під ним. */
  function redraw() { const el = document.querySelector('#found'); if (!el || !typing()) return paint(); el.innerHTML = found(); document.querySelectorAll('[data-act=priceCat]').forEach(b => b.setAttribute('aria-pressed', !query() && b.dataset.v === cat)); }

  /** Година, а якщо магазин чи сторінка не відповіли — хвилина. */
  const fresh = g => g.at && Date.now() - g.at < (g.gap || Object.values(g.shops).includes(null) ? 60e3 : HOUR);

  function runSearch(c, phrase, queue) {
    const g = G[c] ||= { shops: {}, def: { name: c.slice(1), unit: 'кг' } };
    if (g.busy || fresh(g) || (queue && Object.entries(G).filter(([k, x]) => k[0] === '?' && x.busy).length > 1)) return;
    g.busy = true; g.gap = false;
    // Магазинам — слова, як їх написано; спрощені літери потрібні лише нам для порівняння.
    const { word, guess } = complete(phrase);
    const words = word.replace(/['`ʼ’]/g, '’').replace(/[^\p{L}\p{N} .,%&+’-]/gu, ' ').replace(/\s+/g, ' ').trim(), st = stems(words, !guess), raw = {}, show = () => { if (mode === 'basket') B.refresh(); else if (c === query()) redraw(); };
    const settle = () => {
      const brand = !guess && (raw.silpo || []).filter(p => rank(p, st)).length < 3 ? brandOf(raw.silpo || []) : '';
      for (const [name] of SHOPS) if (raw[name]) {
        g.shops[name] = raw[name].map(p => ({ ...p, lead: rank(p, st) || (isBrand(p, brand) ? 2 : 0) })).filter(p => p.lead).map(p => priced(p, name, { unit: unitOf(p) }));
      }
      // Порівнюємо в одиниці, яку має більшість знайдених товарів.
      const n = {}, all = SHOPS.flatMap(([s]) => g.shops[s] || []), lead = all.filter(p => p.lead > 1 && !p.gone);
      g.lead = lead.length > 0;
      for (const p of lead.length ? lead : all) n[p.unit] = (n[p.unit] || 0) + 1;
      g.def.unit = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'кг';
      show();
    };
    const gap = () => { g.gap = true; };
    // Першу сторінку показуємо одразу, решта доповнює список.
    const ask = async name => { try { raw[name] = await loadPages(name, `search/${name}?q=${encodeURIComponent(words)}`, l => { raw[name] = l; settle(); }, gap); } catch { g.shops[name] = null; } settle(); };
    const others = Promise.all([ask('silpo'), ask('metro')]);
    const atb = async () => {
      let ids = atbSections(words);
      if (!ids.length) { await others; ids = atbSections(words, [...(g.shops.silpo || []), ...(g.shops.metro || [])]); }
      const seen = new Map();
      let ok = !ids.length;
      // Якщо один розділ не відповів, інші все одно показуємо.
      await Promise.all(ids.map(id => loadPages('atb', `goods/atb?id=${id}`, null, gap).then(l => { ok = true; l.forEach(p => seen.set(p.url, p)); }, gap)));
      if (ok) raw.atb = [...seen.values()]; else g.shops.atb = null;
      settle();
    };
    Promise.all([others, atb()]).then(() => { g.at = Date.now(); g.busy = false; show(); });
  }

  const loadShop = async (c, name, part) => refine(c, name, await loadPages(name, `goods/${name}?id=${CATS[c][name]}`, l => part(refine(c, name, l)), () => { G[c].gap = true; }));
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
  function need(c, phrase = q, queue = false) {
    if (c[0] === '?') return runSearch(c, phrase, queue);
    const g = G[c] ||= { shops: {} };
    if (g.busy || fresh(g)) return;
    g.busy = true; g.gap = false;
    wait.push(c); pump();
  }
  const list = (c, name) => G[c]?.shops[name];
  /** Товари, які можна порівнювати. */
  const fit = (c, name, only) => list(c, name)?.filter(p => usable(p, defOf(c).max) && (c[0] !== '?' || (p.unit === defOf(c).unit && (!G[c].lead || p.lead > 1))) && (!only || ofKind(p, only, KINDS[c])));
  /** Найдешевше за одиницю серед звичайних фасовок. */
  function best(c, name, only) {
    const l = fit(c, name, only);
    // У пошуку «шоколад» — спершу те, що так і зветься, а не бісквіт «Шоколад».
    return l?.length ? l.reduce((a, b) => ((b.lead || 0) - (a.lead || 0) || a.per - b.per) > 0 ? b : a) : null;
  }
  const waiting = (c, name) => list(c, name) === undefined;
  const cell = (c, name, only, n = 1) => { const p = best(c, name, only); return p ? p.per * n : null; };
  const mins = vals => Math.min(...vals.filter(v => v != null));
  const shownPrice = v => money(v);

  /** Рядки «товар × магазин»; найнижча ціна позначена і кольором, і галочкою. */
  function table(rows) {
    return `<table class="cmp"><thead><tr><th scope="col"><span class="vh">Товар</span></th>${SHOPS.map(s => `<th scope="col">${s[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => {
      const vals = SHOPS.map(([s]) => cell(r.cat, s, r.only, r.n)), min = !G[r.cat] || G[r.cat].busy || vals.filter(v => v != null).length < 2 ? null : mins(vals);
      return `<tr><th scope="row">${r.name}<small>${r.text}</small></th>${vals.map((v, i) => (v == null ? `<td>${waiting(r.cat, SHOPS[i][0]) ? '<i class="dots">…</i>' : '—'}</td>` : `<td class="${v === min ? 'low' : ''}">${v === min ? '<span class="vh">Найдешевше: </span>' : ''}${shownPrice(v)}</td>`)).join('')}</tr>`;
    }).join('')}</tbody></table>`;
  }
  const HOME = ['Молоко', 'Яйця', 'Хліб', 'Олія', 'Цукор'].map(n => BASKET.find(b => b.id === n));
  const pricesCard = () => card(`${head('cart', 'Де дешевше', more('tsiny', 'Усі ціни'))}${table(HOME)}<p class="muted small">Найнижча ціна в гривнях за вказану кількість.</p>${rates()}`
);


  const photo = p => `<span class="ph">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
  const link = (p, html, cls) => `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener">${html}</a>`;
  /** «Сільпо» пише фасовку окремо від назви: «Молоко «Ферма» 2,5%, 900г». */
  const fullTitle = p => (p.size && !p.kilo ? `${p.title}, ${p.size}` : p.title);
  /** Дрібний підпис «46,66 грн за л»: за ним порівнюємо різні упаковки. Ваговому й штучному не потрібен. */
  const perUnit = p => (p.per && !p.kilo && p.unit !== 'шт' ? `${money(p.per)} грн за ${p.unit}` : '');
  const offer = p => link(p, `${photo(p)}<span><b>${esc(fullTitle(p))}</b><small>${[shopName[p.shop], p.gone && 'немає в наявності', perUnit(p)].filter(Boolean).join(' · ')}</small></span><strong${p.gone ? ' class="muted"' : ''}>${money(p.price)} грн${p.kilo ? '<small>за кг</small>' : ''}${p.old > p.price ? `<s>${money(p.old)}</s>` : ''}</strong>`, 'offer');
  function same() {
    const by = {};
    for (const [s] of SHOPS) for (const p of list(cur(), s) || []) if (p.key && !p.gone) ((by[p.key] ||= {})[s] ||= p);
    return Object.values(by).map(g => Object.values(g).sort((a, b) => a.price - b.price)).filter(g => g.length > 1).sort((a, b) => (b.at(-1).price - b[0].price) - (a.at(-1).price - a[0].price));
  }
  function sorted(c) {
    const unit = defOf(c).unit, order = p => (p.gone ? 8 : 0) + (p.lead === 1 || p.other ? 4 : 0) + (p.unit === unit ? 0 : 2) + (p.per ? 0 : 1);
    return SHOPS.flatMap(([s]) => list(c, s) || []).sort((a, b) => order(a) - order(b) || (a.per ?? a.price) - (b.per ?? b.price));
  }
  function results() {
    const c = cur(), all = sorted(c).filter(p => !shop || p.shop === shop);
    if (!all.length) return !G[c].busy ? card('<p class="muted">Нічого не знайдено. Спробуйте коротшу назву або інший магазин.</p>') : card('<div class="skel"></div><div class="skel"></div>');
    return card(`<div class="offers">${all.slice(0, shown).map(offer).join('')}</div>${all.length > shown ? `<button class="btn soft" data-act="priceMore">Показати ще (${all.length - shown})</button>` : ''}`);
  }
  const viewCat = () => `<label class="field find">Пошук серед усіх товарів<input type="search" data-live="price" value="${esc(q)}" placeholder="Шоколад, шампунь, Jacobs" maxlength="60" autocomplete="off" enterkeyhint="search"></label>
      <div class="scroll cats">${Object.entries(CATS).map(([k, c]) => `<button class="chip" data-act="priceCat" data-v="${k}" aria-pressed="${!query() && k === cat}">${c.name}</button>`).join('')}</div>
      <div id="found">${found()}</div>`;
  function found() {
    const cat = cur();
    need(cat);
    const hint = q.trim() && complete(q), chips = hint?.guess ? `<div class="scroll" role="group" aria-label="Підказки">${[hint.word, ...hint.more].map((w, i) => `<button class="chip" data-act="priceWord" data-v="${esc(w)}" aria-pressed="${!i}">${esc(w)}</button>`).join('')}</div>` : '';
    const tops = SHOPS.map(([s]) => best(cat, s)), ready = !G[cat].busy && tops.filter(Boolean).length > 1, min = mins(tops.map(p => p?.per)), twins = same();
    const failed = SHOPS.filter(([s]) => list(cat, s) === null).map(s => s[1]);
    return `${chips}${KINDS[cat] ? card(table(KINDS[cat])) : `<div class="three tops">${SHOPS.map(([s, name], i) => { const p = tops[i]; return p ? link(p, `<div class="line"><span>${name}</span>${ready && p.per === min ? '<em>Найвигідніше</em>' : ''}</div><p class="sum">${money(p.price)} грн<small>${p.kilo ? 'за кг' : perUnit(p)}</small></p><div class="pick">${photo(p)}<span>${esc(fullTitle(p))}</span></div>`, `card${ready && p.per === min ? ' win' : ''}`) : card(`<div class="line"><span>${name}</span></div>${waiting(cat, s) ? '<div class="skel"></div>' : `<p class="muted">${list(cat, s) === null ? 'Магазин зараз не відповідає.' : list(cat, s).some(p => !p.gone) ? 'Схожі товари є у списку нижче.' : list(cat, s).length ? 'Зараз немає в наявності.' : 'В онлайн-каталозі такого немає.'}</p>`}`); }).join('')}</div>`}
      ${failed.length && !G[cat].busy ? `<p class="row"><button class="btn soft" data-act="priceRetry">Спробувати ще раз: ${failed.join(', ')}</button></p>` : ''}
      ${cat[0] === '?' ? '' : H.view(cat, KINDS[cat], CATS[cat].unit)}
      ${twins.length ? card(`${head('swap', 'Однаковий товар у різних магазинах')}<div class="twins">${twins.slice(0, 12).map(g => `<div class="twin">${photo(g.find(p => p.img) || g[0])}<div><b>${esc(fullTitle(g[0]))}</b><p>
${g.map((p, i) => link(p, `${shopName[p.shop]} <b>${money(p.price)}</b>`, i || g[0].price === g[1].price ? '' : 'low')).join('')}</p></div></div>`).join('')}</div>`) : ''}
      <h2 class="section">Усі пропозиції</h2><div class="tools"><label class="select">Магазин<select data-act="priceShop"><option value="">Усі магазини</option>${SHOPS.map(([s, n]) => `<option value="${s}" ${s === shop ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div id="results">${results()}</div>`;
  }
  const B = createBasket({ S, SHOPS, BASKET, esc, ic, card, head, money, paint, save, G, need, list, fit, keyFor, sorted, photo, link, fullTitle, perUnit });
  const view = () => `${rates()}<div class="seg" role="group" aria-label="Вигляд">${[['cat', 'За товаром'], ['basket', 'Мій набір']].map(([k, n]) => `<button data-act="priceMode" data-v="${k}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div>${mode === 'cat' ? viewCat() : B.view()}
    <p class="foot">Ціни з онлайн-каталогів, оновлюються раз на годину: Сільпо — найнижча ціна серед магазинів Полтави, METRO — Полтава,
 АТБ — магазини Полтави; під час пошуку в АТБ переглядаємо лише відповідні розділи. На полиці ціна може відрізнятися. Порівнюємо найдешевший товар кожного виду, а не однакову якість.</p>`;

  return {
    card: pricesCard, view, wantHome: () => new Set(HOME.map(b => b.cat)).forEach(need),
    bag: v => B.live(v),
    shop(v) { shop = v; shown = 24; },
    live(v) { q = v; shown = 24; clearTimeout(timer); timer = setTimeout(redraw, 300); },
    act: {
      priceWord(v) { q = v; shown = 24; paint(); }, priceHist: v => H.pick(v), priceCat(v) { cat = v; q = ''; shown = 24; paint(); }, priceMode(v) { mode = v; paint(); }, priceMore() { shown += 24; paint(); }, priceRetry() { G[cur()].at = 0; paint(); },
      ...B.act
    }
  };
}
