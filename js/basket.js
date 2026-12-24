// «Мій набір»: список покупок із конкретними товарами в кожному магазині, заміною, кількістю та сумою.
import { complete } from './words.js';

const NEAR = [.78, 1.28];
export function createBasket({ S, SHOPS, BASKET, esc, ic, card, head, money, paint, save, G, need, list, fit, keyFor, sorted, photo, link, fullTitle, perUnit }) {
  let q = '', open = null, shown = 8, more = 8, timer = 0;
  const items = () => S.list || S.basket.map(id => ({ id, k: 'p', qty: 1, pick: {} }));
  const set = l => { S.list = l; save(); };
  const change = (id, f) => set(items().map(r => (r.id === id ? f({ ...r, pick: { ...r.pick } }) : r)));
  const base = r => BASKET.find(b => b.id === r.id);
  const col = r => (r.k === 'p' ? base(r).cat : keyFor(r.q));
  const want = r => (r.k === 'p' ? base(r).n : r.n);
  const near = (r, p) => p.kilo || !want(r) || ((!r.unit || p.unit === r.unit) && p.amount >= want(r) * NEAR[0] && p.amount <= want(r) * NEAR[1]);
  const byWorth = (a, b) => (b.lead || 0) - (a.lead || 0) || a.per - b.per;
  /** Що беремо в магазині: вибране вручну, той самий товар або найвигідніший схожої фасовки. */
  function choose(r, s) {
    const all = list(col(r), s);
    if (all === undefined) return { state: 'wait' };
    if (all === null) return { state: 'fail' };
    const mine = r.pick[s] && all.find(p => p.url === r.pick[s]);
    if (mine) return { p: mine, off: !near(r, mine) };
    const twin = r.key && all.find(p => p.key === r.key && !p.gone);
    if (twin) return { p: twin };
    const c = fit(col(r), s, r.k === 'p' && base(r).only).sort(byWorth), p = c.find(x => near(r, x)) || c[0];
    return p ? { p, off: !near(r, p) } : { state: 'none' };
  }
  /** Ціна на касі: вагове рахуємо за потрібну кількість, решту — цілими упаковками. */
  const cost = (r, p) => (p.kilo ? p.price * (want(r) || 1) : p.price) * r.qty;
  const portion = r => { const n = want(r) || 1; return n < 1 ? `${Math.round(n * 1000)} г` : `${String(n).replace('.', ',')} кг`; };

  function cell(r, [s, name], got, low) {
    if (!got.p) return `<div class="bcell"><small class="shop">${name}</small><p class="muted">${{ wait: '<i class="dots">Шукаю…</i>', fail: 'Магазин не відповідає', none: 'Немає в каталозі' }[got.state]}</p></div>`;
    const p = got.p, on = open?.id === r.id && open.s === s;
    return `<div class="bcell${low ? ' low' : ''}"><small class="shop">${name}${low ? '<em>Найвигідніше</em>' : ''}</small>${link(p, `${photo(p)}<span>${esc(fullTitle(p))}</span>`, 'bitem')}
      <div class="line"><p><b>${money(cost(r, p))} грн</b><small>${p.gone ? '<span class="t-warn">немає в наявності</span>' : [p.kilo ? `${portion(r)} · ${money(p.price)} за кг` : perUnit(p), got.off && 'інша фасовка'].filter(Boolean).join(' · ')}</small></p><button class="chip" data-act="bagSwap" data-v="${esc(r.id)}|${s}" aria-expanded="${on}">${on ? 'Закрити' : 'Замінити'}</button></div></div>`;
  }
  function options(r) {
    const s = open.s, now = choose(r, s).p, l = (list(col(r), s) || []).filter(p => !p.gone && !p.other && p.lead !== 1).sort((a, b) => near(r, b) - near(r, a) || byWorth(a, b));
    const only = r.k === 'p' && base(r).only ? new Set(fit(col(r), s, base(r).only).map(p => p.url)) : null, all = only ? l.filter(p => only.has(p.url)) : l;
    return `<div class="swap"><h4>${SHOPS.find(x => x[0] === s)[1]}: на що замінити</h4><div class="bpicks">${all.slice(0, more).map(p => `<button class="bpick" data-act="bagPick" data-v="${esc(p.url)}" aria-pressed="${p.url === now?.url}">${photo(p)}<span>${esc(fullTitle(p))}<small>${perUnit(p) || (p.kilo ? 'за кг' : '')}</small></span><b>${money(p.price)}</b></button>`).join('')}</div>${all.length > more ? `<button class="btn soft" data-act="bagMore">Показати ще (${all.length - more})</button>` : ''}</div>`;
  }
  function rowView({ r, got }) {
    const per = got.map(g => (g.p && !g.p.gone ? g.p.per : null)), have = per.filter(v => v != null), units = new Set(got.filter(g => g.p).map(g => g.p.unit));
    const min = have.length > 1 && units.size === 1 && got.every(g => g.state !== 'wait') ? Math.min(...have) : null;
    return `<article class="buy"><header><h3>${esc(r.k === 'p' ? base(r).name : r.name)}${r.k === 'p' ? `<small>${base(r).text}</small>` : ''}</h3>
      <div class="qty" role="group" aria-label="Кількість"><button data-act="bagQty" data-v="${esc(r.id)}|-1" aria-label="Менше"${r.qty < 2 ? ' disabled' : ''}>−</button><b>${r.qty}</b><button data-act="bagQty" data-v="${esc(r.id)}|1" aria-label="Більше">+</button></div><button class="icon" data-act="bagDrop" data-v="${esc(r.id)}" aria-label="Прибрати зі списку">${ic('x')}</button></header>
      <div class="bcells">${got.map((g, i) => cell(r, SHOPS[i], g, min != null && per[i] === min)).join('')}</div>${open?.id === r.id ? options(r) : ''}</article>`;
  }
  function total(rows) {
    const wait = rows.filter(x => x.got.some(g => g.state === 'wait')).length, ok = g => g.p && !g.p.gone, all = rows.filter(x => x.got.every(ok));
    const sums = SHOPS.map((_, i) => rows.reduce((a, x) => a + (ok(x.got[i]) ? cost(x.r, x.got[i].p) : 0), 0)), n = SHOPS.map((_, i) => rows.filter(x => ok(x.got[i])).length);
    const fair = SHOPS.map((_, i) => all.reduce((a, x) => a + cost(x.r, x.got[i].p), 0)), min = Math.min(...fair), win = all.length && !wait ? fair.indexOf(min) : -1;
    const mix = rows.reduce((a, x) => { const l = x.got.filter(ok).map(g => cost(x.r, g.p)); return a + (l.length ? Math.min(...l) : 0); }, 0), off = rows.some(x => x.got.some(g => g.off));
    return card(`<div role="status"><p class="title">${wait ? 'Збираю ціни…' : win >= 0 ? `Найдешевше: ${SHOPS[win][1]}` : 'Разом'}</p><p class="muted">${wait ? `Залишилося товарів: ${wait}` : win >= 0 ? `${all.length < rows.length ? `Порівняно ${all.length} із ${rows.length} товарів, які є всюди. ` : ''}Різниця з найдорожчим — ${money(Math.max(...fair) - min)} грн` : 'Немає товарів, які були б в усіх трьох магазинах'}</p></div>
      <div class="bsum">${SHOPS.map((s, i) => `<div class="${i === win ? 'low' : ''}"><small>${s[1]}</small><b>${money(sums[i])}</b><small>${n[i] === rows.length ? 'усі товари' : `${n[i]} із ${rows.length}`}</small></div>`).join('')}</div>
      ${!wait && rows.length > 1 ? `<p class="small">Якщо кожен товар брати там, де він коштує найменше: <b>${money(mix)} грн</b></p>` : ''}${off ? '<p class="muted small">Є товари з іншою фасовкою: для них дивіться ціну за кг або літр.</p>' : ''}`);
  }
  /** Видача ручного пошуку: конкретні товари з усіх магазинів. */
  function found() {
    const c = keyFor(q);
    if (!c) return q.trim() ? '<p class="muted small">Введіть щонайменше три літери.</p>' : '';
    need(c, q);
    const hint = complete(q), l = sorted(c).filter(p => !p.gone), chips = hint.guess ? `<div class="scroll" role="group" aria-label="Підказки">${[hint.word, ...hint.more].map((w, i) => `<button class="chip" data-act="bagWord" data-v="${esc(w)}" aria-pressed="${!i}">${esc(w)}</button>`).join('')}</div>` : '';
    if (!l.length) return chips + (G[c].busy ? '<div class="skel"></div>' : '<p class="muted">Нічого не знайдено. Спробуйте коротшу назву.</p>');
    return `${chips}<div class="bpicks">${l.slice(0, shown).map(p => `<button class="bpick" data-act="bagAdd" data-v="${p.shop}|${esc(p.url)}">${photo(p)}<span>${esc(fullTitle(p))}<small>${[SHOPS.find(s => s[0] === p.shop)[1], perUnit(p)].filter(Boolean).join(' · ')}</small></span><b>${money(p.price)}</b>${ic('plus')}</button>`).join('')}</div>${l.length > shown ? `<button class="btn soft" data-act="bagFind">Показати ще (${l.length - shown})</button>` : ''}`;
  }
  const typing = () => document.activeElement?.dataset?.live === 'bag';
  function refresh() { const el = document.querySelector('#bfound'); if (el && typing()) el.innerHTML = found(); else paint(); }
  function view() {
    const list = items().filter(r => r.k !== 'p' || base(r));
    // Пошуків може бути багато, тож магазини питаємо по два за раз.
    for (const r of list) need(col(r), r.q, true);
    const rows = list.map(r => ({ r, got: SHOPS.map(([s]) => choose(r, s)) })), has = new Set(list.map(r => r.id));
    return `<div class="bask"><div class="col">${card(`${head('search', 'Додати товар')}<label class="field">Знайти конкретний товар<input type="search" data-live="bag" value="${esc(q)}" placeholder="Йогурт Чудо, Jacobs, Fairy" maxlength="60" autocomplete="off" enterkeyhint="search"></label><div id="bfound">${found()}</div>
      <p class="muted small">Або додайте звичне:</p><div class="row">${BASKET.map(b => `<button class="chip" data-act="basket" data-v="${b.id}" aria-pressed="${has.has(b.id)}">${b.name}</button>`).join('')}</div>`)}${rows.length ? total(rows) : ''}</div>
      <div class="col">${rows.length ? rows.map(rowView).join('') + '<p class="end"><button class="chip" data-act="bagClear">Очистити список</button></p>' : card('<p class="muted">Список порожній. Знайдіть товар або оберіть зі звичних.</p>')}</div></div>`;
  }
  // Після натискання поле пошуку відпускаємо, інакше список не перемалюється.
  const done = f => (...a) => { if (typing()) document.activeElement.blur(); f(...a); paint(); };
  return {
    view, refresh, key: () => keyFor(q),
    live(v) { q = v; shown = 8; clearTimeout(timer); timer = setTimeout(refresh, 300); },
    act: {
      basket: done(v => set(items().some(r => r.id === v) ? items().filter(r => r.id !== v) : [...items(), { id: v, k: 'p', qty: 1, pick: {} }])),
      bagAdd: done(v => {
        const i = v.indexOf('|'), s = v.slice(0, i), url = v.slice(i + 1), p = list(keyFor(q), s)?.find(x => x.url === url);
        if (!p) return;
        const id = 'q:' + url, there = items().find(r => r.id === id);
        if (there) change(id, r => ({ ...r, qty: Math.min(20, r.qty + 1) }));
        else set([{ id, k: 'q', q: complete(q).word, name: fullTitle(p), key: p.key, n: p.kilo ? 1 : p.amount, unit: p.unit, qty: 1, pick: { [s]: url } }, ...items()]);
        q = ''; shown = 8;
      }),
      bagQty: done(v => { const i = v.lastIndexOf('|'); change(v.slice(0, i), r => ({ ...r, qty: Math.max(1, Math.min(20, r.qty + +v.slice(i + 1))) })); }),
      bagDrop: done(v => { set(items().filter(r => r.id !== v)); if (open?.id === v) open = null; }),
      bagSwap: done(v => { const i = v.lastIndexOf('|'), id = v.slice(0, i), s = v.slice(i + 1); open = open?.id === id && open.s === s ? null : { id, s }; more = 8; }),
      bagPick: done(v => { if (open) { const { id, s } = open; change(id, r => { r.pick[s] = v; return r; }); open = null; } }),
      bagWord: done(v => { q = v; shown = 8; }), bagFind: done(() => { shown += 12; }), bagMore: done(() => { more += 12; }), bagClear: done(() => { set([]); open = null; })
    }
  };
}
