// Розділи порталу: новини, афіша, довідник, статистика світла, застосунок, допомога.
import * as X from './data.js';
import { RELEASES, REPO } from './config.js';

const { QUEUES, SLOTS, kyiv, addDays, dm } = X;
const DAY = 864e5;
/** Перевірено 23.12.2026 на сайтах служб і в довіднику «Полтави Цифрової». */
export const PHONES = [
  ['Екстрені', [['Єдиний номер допомоги', '112', 'цілодобово'], ['Рятувальники', '101', 'пожежа, надзвичайна ситуація'], ['Поліція', '102', ''], ['Швидка допомога', '103', ''], ['Аварійна газова служба', '104', 'запах газу, витік']]],
  ['Світло, вода, тепло, газ', [['Полтаваобленерго', '0800205035', 'кол-центр, безкоштовно, цілодобово'], ['Полтаваобленерго', '0972020207', 'кол-центр'], ['Полтаваобленерго', '0503059910', 'кол-центр'], ['Полтававодоканал', '0504955700', 'повідомити про аварію'], ['Полтаватеплоенерго', '0501091450', 'аварійно-диспетчерська'], ['Полтавагаз', '0800204104', 'консультації, безкоштовно']]],
  ['Місто', [['Міська гаряча лінія', '1580', 'звернення й довідка'], ['Довідка міської ради', '0532522526', ''], ['ЦНАП', '0532641500', 'вул. Соборності, 45А'], ['Урядова гаряча лінія', '1545', ''], ['Lifeline Ukraine', '7333', 'психологічна підтримка, цілодобово']]]
];
export const phone = n => (n.length < 6 ? n : n.startsWith('0532') ? n.replace(/(\d{4})(\d\d)(\d\d)(\d\d)/, '($1) $2-$3-$4') : n.startsWith('0800') ? n.replace(/(\d)(\d{3})(\d{3})(\d{3})/, '$1 $2 $3 $4') : n.replace(/(\d{3})(\d{3})(\d\d)(\d\d)/, '$1 $2 $3 $4'));
export const KINDS = { hospital: 'Лікарні', clinic: 'Поліклініки й клініки', pharmacy: 'Аптеки', post_office: 'Пошта', library: 'Бібліотеки', police: 'Поліція', theatre: 'Театри', townhall: 'Органи влади' };
const FAQ = [
  ['Яка в мене черга?', 'У розділі «Світло» натисніть «Знайти за адресою». Якщо в будинку кілька підключень, точну чергу підкаже пошук за особовим рахунком на сайті Полтаваобленерго.'],
  ['Чому світла немає, хоча за графіком воно є?', 'Можлива аварія або аварійні відключення: тоді графіки не діють. Перевірте картку «Укренерго» в розділі «Світло» та зателефонуйте до Полтаваобленерго.'],
  ['Коли з\'являється графік на завтра?', 'Обленерго зазвичай публікує його ввечері. Поки сайт відкрито, він сам перевіряє оновлення.'],
  ['Чому не приходять сповіщення?', 'Сайт нагадує, лише поки його відкрито, хоч і у фоновій вкладці. Перевірте дозвіл у браузері та «Налаштування → Сповіщення». Застосунок для Android нагадує й тоді, коли його закрито.'],
  ['Чи є застосунок для iPhone?', 'Ні, лише для Android 9 і новіших. На iPhone користуйтеся сайтом: «Поділитися → На початковий екран».'],
  ['Що сайт знає про мене?', 'Облікових записів і аналітики немає. Черга, місця й налаштування зберігаються лише у вашому браузері.']
];

export function createPortal({ S, D, esc, ic, card, head, go, more, fail, ago, hours, count, qName, paint, ios }) {
  let topic = '', source = '', q = '', shown = 30, evType = '', evShown = 24, kind = 'hospital', placeQ = '', period = 14, histBusy = false, histFail = false, histTried = '';
  const ext = (url, html, cls = '') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${html}</a>`;
  const chip = (act, v, name, on) => `<button class="chip" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${name}</button>`;

  const photo = url => (url ? `<span class="ph"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : '');

  /* ── Новини ── */
  const newsRow = n => ext(n.url, `${photo(n.image)}<span><b>${esc(n.title)}</b><small>${esc(n.source)} · ${ago(n.at)}</small></span>`);
  const by = n => `<small>${esc(n.source)} · ${ago(n.at)}</small>`;
  const cover = n => ext(n.url, `${photo(n.image)}<span><b>${esc(n.title)}</b>${by(n)}</span>`, 'cover');
  const story = n => ext(n.url, `${photo(n.image)}<span><b>${esc(n.title)}</b>${by(n)}</span>`, 'story');
  const newsFail = () => (D.news.data ? '<p class="muted">Свіжих новин немає.</p>' : fail('news', 'Новини не завантажилися.', 'https://suspilne.media/poltava/'));
  function newsCard() {
    const list = D.news.data || [], lead = list.slice(0, 8).find(n => n.image) || list[0];
    return card(head('news', 'Новини Полтави', more('novyny', 'Усі новини')) + (lead ? `<div class="newsgrid">${cover(lead)}<div class="news">${list.filter(n => n !== lead).slice(0, 6).map(newsRow).join('')}</div></div>` : newsFail()));
  }
  function newsList() {
    const need = X.normalize(q), list = (D.news.data || []).filter(n => (!topic || n.topic === topic) && (!source || n.source === source) && (!need || X.normalize(n.title).includes(need)));
    if (!list.length) return card(D.news.data?.length ? '<p class="muted">За цими умовами новин немає. Змініть рубрику або запит.</p>' : newsFail());
    const page = list.slice(0, shown), lead = page.slice(0, 8).find(n => n.image);
    return `<div class="mag">${lead ? cover(lead) : ''}${page.filter(n => n !== lead).map(story).join('')}</div>${list.length > shown ? `<p class="row more-row"><button class="btn soft" data-act="newsMore">Показати ще (${list.length - shown})</button></p>` : ''}`;
  }
  function viewNews() {
    const all = D.news.data || [], topics = X.TOPICS.map(t => t[0]).concat('Суспільство').filter(t => all.some(n => n.topic === t)), sources = [...new Set(all.map(n => n.source))];
    return `<div class="tools"><label class="field">Пошук у новинах<input type="search" data-live="news" value="${esc(q)}" placeholder="Наприклад, вода"></label><label class="select">Джерело<select data-act="newsSource"><option value="">Усі джерела</option>${sources.map(s => `<option ${s === source ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div>
      <div class="scroll">${chip('newsTopic', '', 'Усі', !topic)}${topics.map(t => chip('newsTopic', t, t, topic === t)).join('')}</div><div id="results">${newsList()}</div>
      <p class="foot">Заголовки збираються автоматично, повний текст відкривається на сайті видання.</p>`;
  }

  /* ── Афіша ── */
  const when = e => { const t = kyiv(e.at), d = new Date(t.iso + 'T12:00Z').toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }); return `${d}, ${t.hhmm}`; };
  const stamp = e => { const [d, m] = new Date(kyiv(e.at).iso + 'T12:00Z').toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).split(' '); return `<time aria-hidden="true"><b>${d}</b>${m.replace('.', '')}</time>`; };
  const eventCard = e => `<article class="event">${ext(e.links[0].url, `${e.image ? photo(e.image) : `<span class="ph">${ic('ticket')}</span>`}${stamp(e)}<b>${esc(e.title)}</b>`)}<p>${X.cap(when(e))}</p><small>${esc(e.venue)}</small><small>${e.price ? `Від ${e.price} грн · ` : ''}${e.links.map(l => ext(l.url, l.name)).join(', ')}</small></article>`;
  const evFail = () => (D.events.data ? '<p class="muted">Подій поки немає.</p>' : fail('events', 'Афіша не завантажилася.', 'https://poltava.internet-bilet.ua/'));
  const upcoming = () => (D.events.data || []).filter(e => e.at > Date.now() - 36e5);
  const eventsCard = () => card(head('ticket', 'Афіша', more('afisha', 'Уся афіша')) + (upcoming().length ? `<div class="rail">${upcoming().slice(0, 10).map(eventCard).join('')}</div>` : evFail()));
  function viewEvents() {
    const all = upcoming(), types = [...new Set(all.map(e => e.type))], list = all.filter(e => !evType || e.type === evType);
    return `<h2 class="section">Концерти, театр, події</h2><div class="scroll">${chip('evType', '', 'Усе', !evType)}${types.map(t => chip('evType', t, t, evType === t)).join('')}</div>`
      + card(list.length ? `<div class="events">${list.slice(0, evShown).map(eventCard).join('')}</div>${list.length > evShown ? `<button class="btn soft" data-act="evMore">Показати ще (${list.length - evShown})</button>` : ''}` : evFail())
      + '<p class="foot">Дані Concert.ua, Karabas та Internet-bilet. Час і ціну перевіряйте на сайті продавця.</p>';
  }

  /* ── Довідник ── */
  const phoneRow = ([name, n, note]) => `<a class="item" href="tel:${n}"><span>${name}${note ? `<small>${X.cap(note)}</small>` : ''}</span><em>${phone(n)}</em></a>`;
  const phonesCard = () => card(head('phone', 'Важливі телефони', more('dovidnyk', 'Довідник')) + [PHONES[0][1][0], PHONES[1][1][0], PHONES[1][1][3], PHONES[2][1][0]].map(phoneRow).join(''));
  const DAYS = { Mo: 'Пн', Tu: 'Вт', We: 'Ср', Th: 'Чт', Fr: 'Пт', Sa: 'Сб', Su: 'Нд', PH: 'свята' };
  const openText = h => (h === '24/7' ? 'Цілодобово' : h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => DAYS[d]).replace(/\boff\b/g, 'зачинено').replace(/;\s*/g, '; '));
  function placeList() {
    const data = D.places.data;
    if (!data) return card(D.places.error ? '<p class="muted">Список місць не завантажився. Оновіть сторінку.</p>' : '<div class="skel"></div>');
    const need = X.normalize(placeQ), list = data.list.filter(p => (need ? X.normalize(`${p.n} ${p.a}`).includes(need) : p.k === kind));
    return card(list.length ? `<div class="two">${list.slice(0, 60).map(p => `<div class="item"><span><b>${esc(p.n)}</b><small>${[need && KINDS[p.k], p.a, p.h && openText(p.h)].filter(Boolean).map(esc).join(' · ') || 'Адреса на мапі'}</small>${p.p ? `<a href="tel:${esc(p.p.split(/[;,]/)[0].replace(/[^\d+]/g, ''))}">${esc(p.p.split(/[;,]/)[0])}</a>` : ''}</span>${ext(`https://www.openstreetmap.org/?mlat=${p.la}&mlon=${p.lo}#map=18/${p.la}/${p.lo}`, 'Мапа', 'chip acc')}</div>`).join('')}</div>${list.length > 60 ? `<p class="muted">Показано 60 із ${list.length}. Уточніть пошук за назвою чи вулицею.</p>` : ''}` : '<p class="muted">Нічого не знайдено. Спробуйте іншу назву чи вулицю.</p>');
  }
  const viewDirectory = () => `<div class="sos">${PHONES[0][1].map(([name, n, note]) => `<a href="tel:${n}"><b>${n}</b><span>${name}</span>${note ? `<small>${X.cap(note)}</small>` : ''}</a>`).join('')}</div><div class="cols2">${PHONES.slice(1).map(([t, l]) => card(head('phone', t) + l.map(phoneRow).join(''))).join('')}</div><h2 class="section">Заклади міста</h2>
    <label class="field">Назва або вулиця<input type="search" data-live="place" value="${esc(placeQ)}" placeholder="Соборності"></label><div class="scroll">${Object.entries(KINDS).map(([k, n]) => chip('kind', k, n, !placeQ && kind === k)).join('')}</div>
    <div id="results">${placeList()}</div><p class="foot">Телефони перевірено 23.12.2026. Заклади: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">учасники OpenStreetMap</a>, години роботи можуть бути неактуальні. Укриття є на <a href="#/ukryttia">окремій мапі</a>.</p>`;

  /* ── Статистика світла ── */
  let H = {};
  try { H = JSON.parse(localStorage.getItem('ritm_hist') || '{}'); } catch { /* почнемо спочатку */ }
  const dates = () => Array.from({ length: period }, (_, i) => addDays(kyiv().iso, i - period));
  /** Минулі графіки не змінюються, тому кожен день завантажуємо один раз. */
  async function loadHistory(force) {
    const key = kyiv().iso + period;
    if (histBusy || (histTried === key && !force)) return;
    histBusy = true; histTried = key; histFail = false;
    const need = dates().filter(d => !(d in H)).reverse();
    const worker = async () => { for (let d; (d = need.shift());) { try { H[d] = await X.loadSchedule(d) || S.versions[d]?.at(-1)?.q || null; } catch { histFail = true; } paint(); } };
    await Promise.all([worker(), worker(), worker()]);
    const cut = addDays(kyiv().iso, -31);
    for (const d in H) if (d < cut) delete H[d];
    try { localStorage.setItem('ritm_hist', JSON.stringify(Object.fromEntries(Object.entries(H).filter(x => x[1])))); } catch { /* сховище повне */ }
    histBusy = false; paint();
    if (kyiv().iso + period !== histTried) loadHistory();
  }
  const one = n => String(Math.round(n * 10) / 10).replace('.', ',');
  function viewStats() {
    const all = dates(), have = all.filter(d => H[d]?.[S.queue]), off = d => count(H[d][S.queue], '1') / 2;
    const seg = `<div class="seg" role="group" aria-label="Період">${[7, 14, 30].map(n => `<button data-act="period" data-v="${n}" aria-pressed="${period === n}">${n} днів</button>`).join('')}</div>`;
    const state = histBusy ? `<p class="foot" role="status">Завантажую архів: ${all.filter(d => d in H).length} із ${period}</p>${have.length ? "" : `<div class="skel tall"></div>`}` : histFail ? '<div class="row"><p class="muted">Частина днів не завантажилася.</p><button class="btn soft" data-act="histRetry">Повторити</button></div>' : '';
    if (!have.length) return seg + (state || card('<p class="muted">За цей період графіків немає.</p>'));
    const vals = have.map(off), avg = vals.reduce((a, b) => a + b, 0) / vals.length, max = Math.max(...vals), worst = have[vals.indexOf(max)], top = Math.max(4, Math.ceil(max / 4) * 4);
    const days = card(`${head('chart', `Годин без світла за день · ${esc(qName(S.queue))}`)}<div class="chart" style="--top:'${top} год';--half:'${top / 2} год'"><div class="plot">${all.map(d => { const v = H[d]?.[S.queue] ? off(d) : null; return `<i tabindex="0" class="${v == null ? 'none' : ''}" style="--h:${v == null ? 0 : v / top * 100}%" data-tip="${dm(d)}: ${v == null ? 'немає даних' : one(v) + ' год'}" aria-label="${dm(d)}: ${v == null ? 'немає даних' : one(v) + ' год'}" role="img"></i>`; }).join('')}</div><div class="axis"><span>${dm(all[0])}</span><span>${dm(all.at(-1))}</span></div></div>
      <details><summary>Показати таблицею</summary><table><tr><th>День</th><th>Без світла</th></tr>${have.map(d => `<tr><td>${dm(d)}</td><td>${one(off(d))} год</td></tr>`).join('')}</table></details>`);
    const byHour = Array.from({ length: 24 }, (_, h) => have.reduce((a, d) => a + (H[d][S.queue][h * 2] === '1') + (H[d][S.queue][h * 2 + 1] === '1'), 0) / have.length / 2 * 100);
    const hour = h => `${String(h).padStart(2, '0')}:00–${String(h + 1).padStart(2, '0')}:00`;
    const hoursCard = card(`${head('clock', 'Коли вимикають найчастіше')}<div class="chart" style="--top:'100%';--half:'50%'"><div class="plot">${byHour.map((v, h) => `<i tabindex="0" role="img" style="--h:${v}%" data-tip="${hour(h)}: ${Math.round(v)}%" aria-label="${hour(h)}: ${Math.round(v)}%"></i>`).join('')}</div><div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div><p class="muted small">Частка днів, коли в цю годину за графіком не було світла.</p>`);
    const full = all.filter(d => H[d] && QUEUES.every(x => H[d][x])), rank = full.length ? QUEUES.map(x => [x, full.reduce((a, d) => a + count(H[d][x], '1') / 2, 0) / full.length]).sort((a, b) => a[1] - b[1]) : [], most = Math.max(1, ...rank.map(r => r[1]));
    const ranks = card(`${head('bulb', 'Порівняння черг')}<ul class="ranks">${rank.map(([x, v]) => `<li class="${x === S.queue ? 'me' : ''}"><span>${x}</span><i><b style="width:${v / most * 100}%"></b></i><em>${one(v)} год</em></li>`).join('')}</ul><p class="muted small">У середньому без світла за день. Згори черги, де світла більше.</p>`);
    return seg + state + `<div class="tiles three">${[['У середньому без світла', `${one(avg)} год`, 'за день'], ['Найважчий день', `${one(max)} год`, dm(worst)], ['Усього без світла', `${one(avg * have.length)} год`, `Днів із даними: ${have.length}`]].map(([a, b, c]) => `<div class="tile"><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div><div class="cols2"><div class="col">${days}${hoursCard}</div>${ranks}</div>
      <p class="foot">Пораховано за графіками Полтаваобленерго, а не за фактичними вимкненнями. Аварії сюди не входять.</p>`;
  }

  /* ── Застосунок ── */
  const latest = () => D.releases.data?.[0];
  /** Опис версії пишуть у Markdown: показуємо жирний текст і посилання, решту — як є. */
  const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/`([^`]+)`/g, '$1');
  const notes = r => `<ul class="notes">${r.notes.map(n => `<li${n.title ? ' class="nt"' : ''}>${rich(n.text)}</li>`).join('')}</ul>`;
  const release = r => `<div class="release"><div><b>${esc(r.version)}</b><small>${new Date(r.at).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })}</small></div>${notes(r)}</div>`;
  const relFail = () => fail('releases', 'Список версій не завантажився.', REPO + '/releases');
  const versionCard = () => { const r = latest(); return card(head('refresh', 'Що нового в «Ритмі»', more('zastosunok', 'Усі версії')) + (r ? `<div class="${r.notes.length > 3 ? 'peek' : ''}">${release(r)}</div>` : relFail()));

 };
  function viewApp() {
    const r = latest(), feats = [['bell', 'Нагадує, коли закрито', 'Про вимкнення, зміни графіка й тривоги'], ['home', 'Віджети й плитка', 'Таймер на головному екрані та у шторці'], ['share', 'Сповіщення в Telegram', 'Собі або в сімейну групу'], ['refresh', 'Оновлюється сам', 'Пропонує нову версію однією кнопкою']];
    return card(`<div><h2 class="huge2">«Ритм» для Android</h2><p class="muted">Усе, що є на порталі про світло, і нагадування, які приходять без відкритого браузера. Безкоштовно, без реклами та облікових записів.</p>
      ${ios ? '<p>Для iPhone застосунку немає. Додайте цей сайт на початковий екран.</p>' : ''}<div class="row"><a class="btn" href="${esc(r?.apk || RELEASES)}" target="_blank" rel="noopener">Завантажити APK</a><a class="btn ghost" href="zastosunok.html">Подивитися презентацію</a></div><p class="muted small">${r ? `Версія ${esc(r.version)}${r.size ? ` · ${one(r.size / 1048576)} МБ` : ''} · ` : ''}Android 9 і новіше</p><h3>Чого немає на сайті</h3><div class="two">${feats.map(([i, t, d]) => `<div class="item">${ic(i, 'acc')}<span><b>${t}</b><small>${d}</small></span></div>`).join('')}</div></div><img src="img/app-home.webp" alt="Головний екран застосунку «Ритм»" width="230">`, 'apphero')
      + card(head('down', 'Як встановити') + '<ol class="steps"><li>Відкрийте цю сторінку на телефоні й завантажте APK.</li><li>Відкрийте файл і натисніть «Встановити». Якщо Android попросить, дозвольте встановлення з браузера.</li><li>Оберіть чергу та сповіщення.</li></ol>')
      + card(head('refresh', 'Історія версій') + (D.releases.data ? D.releases.data.map(release).join('') + `<p>${ext(REPO + '/releases', 'Усі версії на GitHub')}</p>` : relFail()));
  }
  const viewHelp = () => `<div class="narrow col">${card(FAQ.map(([a, b]) => `<details class="faq"><summary>${a}${ic('down')}</summary><p>${b}</p></details>`).join(''))}
    ${card(`${head('info', 'Не знайшли відповіді?')}<p>Опишіть, що сталося, на сторінці проєкту. Для цього потрібен обліковий запис GitHub.</p><div class="row">${ext(REPO + '-portal/issues/new', 'Помилка на сайті', 'btn soft')}${ext(REPO + '/issues/new/choose', 'Помилка в застосунку', 'btn ghost')}</div>`)}
    ${card(go('nal/pro', `${ic('info', 'acc')}<span>Джерела даних і приватність<small>Звідки інформація та що зберігається</small></span>${ic('right')}`, 'item'))}</div>`;
  const MENU = [['tsiny', 'cart', 'Ціни', 'Сільпо, АТБ і METRO поруч'], ['svitlo', 'bulb', 'Світло', 'Графік, місця, порівняння'], ['svitlo/statystyka', 'chart', 'Статистика світла', 'Скільки годин без світла'], ['tablo', 'screen', 'Табло', 'На весь екран, для телевізора'], ['novyny', 'news', 'Новини', 'Полтавські видання'], ['pohoda', 'sun', 'Погода', 'По годинах і на тиждень'],
 ['afisha', 'ticket', 'Афіша', 'Кіно, концерти, театр'], ['afisha/zaklady', 'cup', 'Заклади', 'Кафе, ресторани, дозвілля'], ['misto', 'pin', 'Про Полтаву', 'Місця, історія, люди'], ['transport', 'bus', 'Транспорт', 'Наживо на мапі'], ['ukryttia', 'home', 'Укриття', 'Мапа й найближчі'], ['dovidnyk', 'phone', 'Довідник', 'Телефони й заклади'], ['ihry', 'play', 'Ігри', 'Працюють без інтернету'], ['zastosunok', 'down', 'Застосунок', 'Завантажити й що нового'], ['dopomoha', 'info', 'Допомога', 'Питання та відповіді'], ['nal', 'sliders', 'Налаштування', 'Черга, сповіщення, вигляд']];
  const viewMenu = () => card(`<div class="two">${MENU.map(([to, i, t, d]) => go(to, `${ic(i, 'acc')}<span>${t}<small>${d}</small></span>${ic('right')}`, 'item')).join('')}</div>`);

  return {
    cards: { news: newsCard, events: eventsCard, phones: phonesCard, version: versionCard },
    views: { novyny: viewNews, afisha: viewEvents, dovidnyk: viewDirectory, statystyka: viewStats, zastosunok: viewApp, dopomoha: viewHelp, menu: viewMenu },
    loadHistory, openText,
    act: {
      newsTopic(v) { topic = v; shown = 30; paint(); }, newsMore() { shown += 30; paint(); }, evType(v) { evType = v; evShown = 24; paint(); }, evMore() { evShown += 24; paint(); },
      kind(v) { kind = v; placeQ = ''; paint(); }, period(v) { period = +v; paint(); loadHistory(); }, histRetry() { loadHistory(true); }
    },
    source(v) { source = v; shown = 30; },
    live(k, v) { if (k === 'news') { q = v; shown = 30; } else placeQ = v; const el = document.querySelector('#results'); if (el) el.innerHTML = k === 'news' ? newsList() : placeList(); }
  };
}
