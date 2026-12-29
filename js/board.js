// Табло на весь екран: для телевізора чи монітора в кафе, офісі або вдома. На телефоні такого не треба, тож у застосунку його немає.
import { cap, kyiv } from './data.js';
import { skyIcon } from './weather.js';

const NEWS_MS = 12e3;
export function createBoard({ S, D, QUEUES, esc, ic, analyze, qName, changeText, bar, alertTile, emergency, paint }) {
  let at = 0;
  /** Своя черга — з відліком; якщо її не обрано — стан усіх, щоб табло годилося й для людного місця. */
  function light(t) {
    const a = S.onboarded ? analyze(S.queue, t) : null;
    const dots = `<ul class="qdots">${QUEUES.map(q => { const x = analyze(q, t); return `<li class="${x ? (x.off ? 'off' : 'on') : ''}${S.onboarded && q === S.queue ? ' me' : ''}"><b>${q}</b><small>${x ? ((x.off ? 'Немає' : 'Є') + (x.change ? ` до ${x.at}` : '')) : '—'}</small></li>`; }).join('')}</ul>`;
    const note = emergency() ? '<p class="t-danger">Аварійні вимкнення: графік може не діяти</p>' : '';
    if (!S.onboarded) return `<section class="blight every"><h2>Світло за чергами</h2>${note}${dots}</section>`;
    if (!a) return `<section class="blight"><h2>${esc(qName(S.queue))}</h2><p class="muted">Графіка на сьогодні немає</p>${dots}</section>`;
    return `<section class="blight"><h2>${esc(qName(S.queue))}</h2><p class="bstate ${a.off ? 't-danger' : 't-ok'}">${a.off ? 'Світла немає' : 'Світло є'}</p>
      ${a.change ? `<p class="bleft"><strong id="count" role="timer"></strong><span>${a.off ? 'до увімкнення' : 'до вимкнення'} о ${a.at}</span></p>` : `<p class="bleft"><span>${changeText(a)}</span></p>`}${note}${bar(a.today, t.sec - t.s)}${dots}</section>`;
  }
  function view() {
    const t = kyiv(), w = D.weather.data, [av, as, tone] = alertTile(), news = (D.news.data || []).slice(0, 12), n = news[at % (news.length || 1)];
    const date = new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Kyiv' });
    const from = w ? w.hours.findIndex(x => x.iso === t.iso && +x.time.slice(0, 2) === t.h) : -1;
    return `<div class="tablo"><div class="bhead"><time class="bclock">${t.hhmm}</time><p>${date}</p></div>${light(t)}
      <section class="bside"><div class="balert ${tone}">${ic('warn')}<p><small>Тривога</small><b>${av}</b><span>${esc(cap(as))}</span></p></div>
        <div class="bwx">${w ? `<p class="bnow">${ic(skyIcon(w.text, w.night))}<b>${w.temp}°</b><span>${w.text}<small>Відчувається як ${w.feels}°</small></span></p><ul>${(from < 0 ? [] : [3, 6, 9, 12]).map(i => w.hours[from + i]).filter(Boolean).map(x => `<li><small>${x.time}</small>${ic(skyIcon(x.text, x.night))}<b>${x.temp}°</b></li>`).join('')}</ul>` : '<p class="muted">Погода завантажується…</p>'}</div></section>
      <section class="bnews">${n ? `${n.image ? `<img src="${esc(n.image)}" alt="" referrerpolicy="no-referrer">` : ''}<p><small>${esc(n.source)} · ${kyiv(n.at).hhmm}</small><b>${esc(n.title)}</b></p>` : '<p class="muted">Новини завантажуються…</p>'}</section>
      <div class="bctl"><button class="btn" data-act="boardFull">${document.fullscreenElement ? 'Звичайний вигляд' : 'На весь екран'}</button><a class="btn ghost" href="#/svitlo">Закрити табло</a></div></div>`;
  }
  /** Поки табло відкрите: екран не гасне, новини змінюються, кнопки й курсор ховаються. Повертає функцію, що все прибирає. */
  function start() {
    const root = document.documentElement, off = new AbortController(), on = { signal: off.signal };
    let lock = null, idle = 0;
    const awake = async () => { try { if (!document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch { /* браузер не дозволив — екран погасне за своїми правилами */ } if (off.signal.aborted) lock?.release().catch(() => {}); };
    const wake = () => { root.removeAttribute('data-idle'); clearTimeout(idle); idle = setTimeout(() => root.setAttribute('data-idle', ''), 4000); };
    root.setAttribute('data-board', '');
    const timer = setInterval(() => {
      at++;
      // Кілька пікселів зсуву щохвилини, щоб на телевізорі не вигорала картинка.
      const m = Date.now() / 60e3 | 0; root.style.setProperty('--shift', `${(m % 5 - 2) * 3}px ${(m % 3 - 1) * 3}px`);
      paint();
    }, NEWS_MS);
    for (const e of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(e, wake, on);
    document.addEventListener('visibilitychange', awake, on);
    document.addEventListener('fullscreenchange', () => paint(), on);
    wake(); awake();
    return () => { off.abort(); clearInterval(timer); clearTimeout(idle); lock?.release().catch(() => {}); root.removeAttribute('data-board'); root.removeAttribute('data-idle'); root.style.removeProperty('--shift'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }
  return { view, start, act: { boardFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } } };
}
