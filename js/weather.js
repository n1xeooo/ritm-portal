// Детальний прогноз погоди: зараз, по годинах і на тиждень.
import { cap, kyiv } from './data.js';

const ICONS = { Ясно: 'sun', Малохмарно: 'sun', Туман: 'fog', Мряка: 'rain', Дощ: 'rain', Злива: 'rain', Сніг: 'snow', Снігопад: 'snow', Гроза: 'storm' };
export const skyIcon = (text, night) => { const i = ICONS[text] || 'cloud'; return night && i === 'sun' ? 'moon' : i; };
export const WINDS = ['північний', 'північно-східний', 'східний', 'південно-східний', 'південний', 'південно-західний', 'західний', 'північно-західний'];
const deg = n => `${String(n).replace('-', '−')}°`;
const one = n => String(Math.round(n * 10) / 10).replace('.', ',');

export function createWeather({ D, ic, card, head, fail }) {
  const day = iso => { const d = new Date(iso + 'T12:00Z'); return [d.toLocaleDateString('uk-UA', { weekday: 'long', timeZone: 'UTC' }), d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' })]; };
  const hour = (x, label) => `<li><small>${label || x.time}</small>${ic(skyIcon(x.text, x.night))}<b>${deg(x.temp)}</b><small class="${x.rain >= 50 ? 'acc' : ''}">${x.rain}%</small><span class="vh">${x.text}, ймовірність опадів ${x.rain}%</span></li>`;
  const strip = (list, first) => `<ul class="hours" tabindex="0" aria-label="Прогноз по годинах">${list.map((x, i) => hour(x, i ? '' : first)).join('')}</ul>`;
  function view() {
    const w = D.weather.data, t = kyiv();
    if (!w) return card(fail('weather', 'Прогноз не завантажився.', 'https://open-meteo.com/'));
    const at = w.hours.findIndex(x => x.iso === t.iso && +x.time.slice(0, 2) === t.h), next = w.hours.slice(Math.max(0, at), Math.max(0, at) + 24);
    const tiles = [
      ['Вітер', `${w.wind} м/с`, `${cap(WINDS[Math.round(w.windFrom / 45) % 8])}, пориви до ${w.gusts}`], ['Вологість', `${w.humidity}%`, 'повітря'], ['Тиск', `${w.pressure}`, 'мм рт. ст.'],
      ['Повітря', w.air || '—', w.aqi != null ? `Індекс ${w.aqi}` : 'Немає даних', w.airTone ? 't-' + w.airTone : '']
    ];
    return `<div class="col">${card(`<div class="wx">${ic(skyIcon(w.text, w.night))}<b>${deg(w.temp)}</b><p>${w.text}<br><small>Відчувається як ${deg(w.feels)}</small></p></div>`)}
      <div class="tiles four">${tiles.map(([a, b, c, tone = '']) => `<div class="tile"><span>${a}</span><b class="${tone}">${b}</b><small>${c}</small></div>`).join('')}</div>
      ${card(`${head('clock', 'Найближчі 24 години')}${strip(next, at < 0 ? '' : 'Зараз')}<p class="muted small">Відсоток — імовірність опадів.</p>`)}
      ${card(`${head('cal', 'На тиждень')}<div>${w.days.filter(d => d.iso >= t.iso).slice(0, 7).map((d, i) => { const [name, date] = day(d.iso); return `<details class="faq day"><summary><span>${d.iso === t.iso ? 'Сьогодні' : name}<small>${date}</small></span>${ic(skyIcon(d.text), 'sky')}<span class="what">${d.text}<small>Опади ${d.rain}%</small></span><b>${deg(d.max)}<small>${deg(d.min)}</small></b>${ic('down')}</summary>
        ${strip(w.hours.filter(x => x.iso === d.iso && +x.time.slice(0, 2) % 3 === 0))}<p>Схід ${d.sunrise}, захід ${d.sunset}. Вітер до ${d.wind} м/с.${d.water ? ` Опадів ${one(d.water)} мм.` : ''}</p></details>`; }).join('')}</div>`)}
      <p class="foot">Прогноз для Полтави: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Оновлюється раз на 15 хвилин.</p></div>`;
  }
  return { view };
}
