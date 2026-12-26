// Історія цін: найдешевша пропозиція кожної мережі за день. Дані раз на день збирає сервер (функція cheapest у prices.js).
import { dm } from './data.js';

const DAYS = 90;

export function createHistory({ SHOPS, card, head, money, paint }) {
  let data = null, asked = false, kind = '';

  /** Немає файлу (сайт запущено без збирача) — блок просто не з'являється. */
  function load() {
    if (asked) return;
    asked = true;
    fetch('data/price-history.json', { cache: 'no-cache', signal: AbortSignal.timeout(15000) })
      .then(r => (r.ok ? r.json() : null)).then(j => { if (j?.days?.length) { data = j; paint(); } }).catch(() => {});
  }
  const last = l => l.findLastIndex(v => v != null);

  function chart(days, lines, unit) {
    const all = lines.flatMap(s => s.vals).filter(v => v != null), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * .12 || hi * .05;
    const n = days.length, x = i => (i + .5) / n * 100, y = v => (1 - (v - lo + pad) / (hi - lo + 2 * pad)) * 100;
    // Пропущений день розриває лінію: вигаданих цін не домальовуємо.
    const path = vals => vals.map((v, i) => (v == null ? '' : `${i && vals[i - 1] != null ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`)).join('');
    const tip = i => [dm(days[i]), ...lines.map(s => `${s.name}: ${s.vals[i] == null ? 'немає даних' : money(s.vals[i]) + ' грн'}`)].join('\n');
    const dots = lines.map(s => s.vals.map((v, i) => (v != null && (i === last(s.vals) || (s.vals[i - 1] == null && s.vals[i + 1] == null)) ? `<b class="${s.id}" style="left:${x(i).toFixed(2)}%;top:${y(v).toFixed(2)}%"></b>` : '')).join('')).join('');
    return `<div class="hist"><div class="hplot"><span style="top:${y(hi).toFixed(1)}%">${money(hi)}</span>${hi > lo ? `<span style="top:${y(lo).toFixed(1)}%">${money(lo)}</span>` : ''}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines.map(s => `<path class="${s.id}" d="${path(s.vals)}"/>`).join('')}</svg>${dots}
      <div class="hdays">${days.map((d, i) => `<i data-tip="${tip(i)}"></i>`).join('')}</div></div>
      <div class="axis"><span>${dm(days[0])}</span><span>грн за ${unit}</span><span>${dm(days.at(-1))}</span></div></div>`;
  }

  function view(cat, kinds, unit) {
    load();
    if (!data) return '';
    const names = kinds?.map(k => k.name), one = names && (names.includes(kind) ? kind : names[0]);
    const set = data.prices[one ? `${cat}/${one}` : cat];
    if (!set) return '';
    const days = data.days.slice(-DAYS), lines = SHOPS.map(([id, name]) => ({ id, name, vals: (set[id] || []).slice(-DAYS) })).filter(s => last(s.vals) >= 0);
    if (!lines.length) return '';
    const chips = names ? `<div class="scroll" role="group" aria-label="Вид товару">${names.map(k => `<button class="chip" data-act="priceHist" data-v="${k}" aria-pressed="${k === one}">${k}</button>`).join('')}</div>` : '';
    const ago = Math.max(0, days.length - 8), span = days.length - 1 - ago;
    const legend = lines.map(s => {
      const now = s.vals.at(-1), was = s.vals[ago], diff = now != null && was != null ? Math.round((now - was) * 100) / 100 : null;
      const text = !span || diff == null ? '' : !diff ? 'без змін' : `${diff > 0 ? '▲ +' : '▼ −'}${money(Math.abs(diff))}`;
      return `<li><i class="${s.id}"></i><span>${s.name}</span><b>${now == null ? '—' : `${money(now)} грн`}</b><small>${text}</small></li>`;
    }).join('');
    const body = days.length < 2
      ? `<p class="muted small">Записуємо ціни щодня з ${dm(days[0])}. Графік з'явиться, коли буде хоча б два дні.</p>`
      : `${chart(days, lines, unit)}<p class="muted small">Найдешевший товар мережі за ${unit}; зміна — за ${span} дн. Коли дешева позиція зникає з продажу, лінія стрибає вгору.</p>
        <details><summary>Показати таблицею</summary><table class="cmp"><thead><tr><th scope="col">День</th>${lines.map(s => `<th scope="col">${s.name}</th>`).join('')}</tr></thead><tbody>${days.map((d, i) => `<tr><th scope="row">${dm(d)}</th>${lines.map(s => `<td>${s.vals[i] == null ? '—' : money(s.vals[i])}</td>`).join('')}</tr>`).slice(-14).reverse().join('')}</tbody></table></details>`;
    return card(`${head('chart', 'Як змінювалася ціна')}${chips}<ul class="hlegend">${legend}</ul>${body}`);
  }
  return { view, pick(v) { kind = v; paint(); } };
}
