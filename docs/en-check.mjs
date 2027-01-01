// Перевірка англійської версії: node docs/en-check.mjs
// Показує українські тексти сайту, яких немає в словнику js/en.js. Порожній список — усе перекладено.
import { readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), CYR = /[а-яіїєґ]/i;
globalThis.document = { documentElement: { dataset: {}, nodeType: 0 } };
globalThis.MutationObserver = class { observe() {} };
const { T } = await import(new URL('js/en.js', root));

/** Рядки й шаблони коду; \u0001 — на місці виразу. */
function literals(src) {
  const out = []; let i = 0;
  const str = q => { let s = ''; i++; while (src[i] !== q) { if (src[i] === '\\') { const c = src[i + 1]; if (c === 'u') { s += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)); i += 6; } else { s += c === 'n' ? '\n' : c; i += 2; } } else s += src[i++]; } i++; return s; };
  const tpl = () => { let s = ''; i++; while (src[i] !== '`') { if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { i += 2; code('}'); i++; s += '\u0001'; } else s += src[i++]; } i++; return s; };
  const code = end => {
    let prev = '', depth = 0;
    while (i < src.length) {
      const c = src[i]; if (c === end && !depth) return;
      if (c === '{') depth++; else if (c === '}') depth--;
      if (c === "'" || c === '"') { out.push(str(c)); prev = 'x'; continue; }
      if (c === '`') { out.push(tpl()); prev = 'x'; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === '/' && /[(,=:[!&|?{};+>n]|^$/.test(prev)) { let cls = false; i++; while (src[i] !== '/' || cls) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; } i++; prev = 'x'; continue; }
      if (!/\s/.test(c)) prev = /[\w$)\]]/.test(c) ? (src.slice(Math.max(0, i - 5), i + 1) === 'return' ? 'n' : 'x') : c;
      i++;
    }
  };
  code('\u0000'); return out;
}
const pieces = s => [...[...s.matchAll(/(?:title|aria-label|placeholder|alt)="([^"]*)"/g)].map(m => m[1]), ...s.replace(/<[^<>]*>/g, '\u0002').split(/\u0002|[<>]/)].map(x => x.replace(/\s+/g, ' ').trim()).filter(x => CYR.test(x));
// Те, чого людина не бачить: розбір відповідей джерел, назви файлів у Вікісховищі, ключі пошуку.
const SKIP = { 'data.js': /^[а-яіїє ]+$|^(Полтавськ|Полтава|Полтавський|Вимкнено|с\. .*|Невідомий формат.*|Розклад не розпізнано|Оновлено:.*)$/, 'city.js': /_|wikipedia|Полтава$|Музей-садиба|Полтавський краєзнавчий|Максим Бондаревский|Пам'ятник полтавській|, суспільне/, 'prices.js': /^(асеі.*|\/кг|гр|мл|к[01]|\d.*)$/, 'search.js': /./, 'words.js': /./, 'app.js': /^(полтав|міг-31к|Українська|УК|Соборності|Почніть вводити.*|\u0001 Рівень небезпеки.*)$/, 'weather.js': /^Схід.*\u0001$/, 'basket.js': /^\u0001Різниця/, 'portal.js': /^(Наприклад, вода|Соборності)$/, 'venues.js': /^(Піца, Соборності, кава|\u0001\. Години.*)$/ };
let bad = 0;
const check = (file, list) => { for (const p of new Set(list)) { const tries = ['5', '10:00', '3.1', ''].map(v => T(p.replaceAll('\u0001', v).replaceAll('$t', v).replaceAll('$window', v).replace(/\s+/g, ' ').trim())); if (tries.every(t => CYR.test(t))) { bad++; console.log(`${file}: ${p.replaceAll('\u0001', '{}')}`); } } };
for (const f of ['app', 'hero', 'weather', 'board', 'history', 'basket', 'map', 'portal', 'venues', 'games', 'tips', 'data', 'prices', 'city']) check(f + '.js', literals(readFileSync(new URL(`js/${f}.js`, root), 'utf8')).flatMap(pieces).filter(p => !SKIP[f + '.js']?.test(p)));
for (const f of ['index', 'tsiny', 'afisha', 'svitlo', 'transport', 'novyny', 'ukryttia', 'zastosunok']) check(f + '.html', pieces(readFileSync(new URL(f + '.html', root), 'utf8').replace(/<(script|style|noscript)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<meta[^>]*>/g, '').replace(/&amp;/g, '&')));
console.log(bad ? `не перекладено: ${bad}` : 'ALL OK');
