// Адреса проксі для джерел, які не пускають браузер напряму (тривоги, Укренерго, транспорт, кіно, укриття).
// Порожньо — той самий сайт (/api/…): так працює і Cloudflare Worker, і локальний server.ps1.
// Якщо сайт лежить окремо (наприклад, на GitHub Pages), впишіть адресу Worker: 'https://ritm.example.workers.dev'
export const API_BASE = '';
export const RELEASES = 'https://github.com/n1xeooo/ritm/releases/latest';
export const REPO = 'https://github.com/n1xeooo/ritm';
export const BOT = 'https://t.me/ritm_pl_bot';
