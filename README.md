# Портал «Ритм»

**Новини, ціни в магазинах, афіша, світло й усе про Полтаву на одному сайті.**

Портал проєкту [«Ритм»](https://github.com/n1xeooo/ritm): онлайн-версія застосунку, міські розділи, завантаження для Android і допомога.

<p align="center">
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/home-phone-6.jpg"><img src="docs/screenshots/home-desktop-6.jpg" width="48%" alt="Головна: вітання, фото Полтави за порою року, погода, світло й тривога"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/prices-phone-6.jpg"><img src="docs/screenshots/prices-desktop-6.jpg" width="48%" alt="Ціни: молоко в «Сільпо», АТБ і METRO"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/basket-phone-6.jpg"><img src="docs/screenshots/basket-desktop-6.jpg" width="48%" alt="Мій набір: конкретні товари й сума в кожному магазині"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/schedule-phone-6.jpg"><img src="docs/screenshots/schedule-desktop-6.jpg" width="48%" alt="Світло: циферблат на 24 години з відліком"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/afisha-phone-6.jpg"><img src="docs/screenshots/afisha-desktop-6.jpg" width="48%" alt="Афіша: сеанси кіно, концерти й театр"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/venues-phone-6.jpg"><img src="docs/screenshots/venues-desktop-6.jpg" width="48%" alt="Куди піти: кафе, ресторани й дозвілля"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/weather-phone-6.jpg"><img src="docs/screenshots/weather-desktop-6.jpg" width="48%" alt="Погода: зараз, по годинах і на тиждень"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/news-phone-6.jpg"><img src="docs/screenshots/news-desktop-6.jpg" width="48%" alt="Новини полтавських видань"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/city-phone-6.jpg"><img src="docs/screenshots/city-desktop-6.jpg" width="48%" alt="Про Полтаву: факти й головні місця міста"></picture>
  <picture><source media="(max-width: 767px)" srcset="docs/screenshots/board-phone-6.jpg"><img src="docs/screenshots/board-desktop-6.jpg" width="48%" alt="Табло на весь екран: годинник, світло, тривога й погода"></picture>
</p>

## Можливості

- **Ціни на продукти** в «Сільпо», АТБ і METRO: пошук серед усіх товарів із підказками з першої літери, де дешевше за кілограм або літр, однакові товари поруч, власний список покупок із конкретними товарами й сумою в кожному магазині.
- **Світло за вашою чергою**, якщо воно вам потрібне: таймер до перемикання, графік на сьогодні й завтра, пошук черги за адресою.
- **Кілька місць** і порівняння графіків: коли світло є і у вас, і там.
- **Зміни графіка** простими словами та їхня історія.
- **Статистика світла** за 7, 14 або 30 днів: години без світла, найважчі години доби, порівняння черг.
- **Новини** чотирьох полтавських видань із рубриками й пошуком.
- **Афіша** з трьох квиткових сайтів і розклад кіно.
- **Куди піти:** кафе, ресторани, бари, музеї, парки й розваги з пошуком, фільтром «Відчинено зараз» і найближчими до вас.
- **Довідник:** екстрені та комунальні телефони, лікарні, аптеки, пошта.
- **Транспорт** наживо на мапі, **тривоги** й мапа укриттів, повідомлення Укренерго.
- **Погода** зараз, по годинах і на тиждень, якість повітря, курси НБУ.

- **Застосунок:** завантаження, встановлення, історія версій, питання та відповіді.
- **Про Полтаву:** головні місця з фото, коротка історія, відомі люди й кухня.
- **Табло на весь екран** для телевізора чи монітора: годинник, світло з відліком, тривога, погода й новини.
- **Сповіщення**, поки сайт відкрито, і тихі години.
- **Три гри**, щоб скоротати час без світла.
- **Теми й акценти**, зміна порядку блоків; зайві можна сховати.

Віджети та сповіщення із закритим браузером є лише в [застосунку для Android](https://github.com/n1xeooo/ritm/releases/latest).

## Запуск на своєму комп'ютері

Потрібен лише Windows, нічого встановлювати не треба:

```powershell
git clone https://github.com/n1xeooo/ritm-portal.git
cd ritm-portal
powershell -ExecutionPolicy Bypass -File server.ps1
```

Графіки світла беруться з [Лапки Світла](https://api.lapka.help): створіть поруч із `server.ps1` файл `.dev.vars` з рядком `LAPKA_API_KEY=ваш_ключ`. Тривоги беруться з [«Повітряної тривоги»](https://api.ukrainealarm.com) за ключем `UKRAINEALARM_KEY=ваш_ключ` у тому ж файлі; без нього тривог не буде. Файл не потрапляє в git. Без ключа сайт бере графік обленерго.

Відкрийте http://localhost:8080/. Інший порт: додайте `-Port 8090`. Зупинити: `Ctrl+C`.

Відкрити `index.html` подвійним клацанням не вийде: браузер не запускає модулі JavaScript із файлу.

## Публікація

Частина джерел не дозволяє запити напряму з браузера, тому потрібен невеликий проксі [`worker.js`](worker.js). Він звертається лише до перелічених у ньому адрес і кешує відповіді.

- **Cloudflare Workers, сайт і проксі разом:** Workers & Pages → Create → Import a repository. Налаштування вже є у [`wrangler.jsonc`](wrangler.jsonc). Або з Node.js: `npx wrangler deploy`. Ключ «Лапки Світла» додайте як секрет `LAPKA_API_KEY`: Settings → Variables and Secrets або `npx wrangler secret put LAPKA_API_KEY`.

- **Сайт окремо, наприклад на GitHub Pages:** опублікуйте Worker і впишіть його адресу в `API_BASE` у [`js/config.js`](js/config.js).

Без проксі не буде тривог, Укренерго, транспорту, кіно й афіші, новини будуть лише від Суспільного, а мапа укриттів покаже збережену копію реєстру.

## Як влаштовано

Звичайні HTML, CSS та JavaScript: без збирання й фреймворків. Єдина бібліотека — Leaflet для мап, вона лежить у `vendor/`.

| Файл | Що всередині |
|---|---|
| `index.html`, `css/app.css` | каркас сторінки й вигляд |
| `tsiny.html`, `afisha.html`, `svitlo.html`, `transport.html`, `novyny.html`, `ukryttia.html` | сторінки розділів для пошуковиків; збирає `pages.ps1` з `index.html` |
| `js/app.js` | екрани, налаштування, сповіщення |
| `js/portal.js` | новини, афіша, довідник, статистика, застосунок, допомога |
| `js/prices.js` | порівняння цін: розділи, фасовки, збіг товарів |
| `js/history.js` | графік історії цін із `data/price-history.json`; файл раз на день пише сервер, без нього блока немає |
| `js/search.js`, `js/words.js` | пошук товарів: збіг назв, розділи АТБ, підказки під час набору |
| `js/data.js` | джерела й розбір відповідей |
| `js/map.js`, `js/games.js`, `js/tips.js` | мапи, ігри, поради |
| `js/config.js` | адреса проксі та посилання |
| `js/en.js` | англійська версія: словник і переклад готової сторінки |
| `sw.js` | робота без зв'язку із сервером сайту |
| `data/shelters.json` | запасна копія реєстру укриттів |
| `data/places.json` | заклади міста з OpenStreetMap, 23.12.2026 |
| `zastosunok.html`, `img/` | сторінка про застосунок для Android |
| `worker.js`, `server.ps1` | проксі для публікації та для локального запуску |

Змінили файли сайту — збільшіть номер `CACHE` у `sw.js`. Змінили `index.html` — запустіть `pages.ps1`.

Мова береться з пристрою: українська для українських, російських і білоруських налаштувань, для решти — англійська. Перемкнути можна в шапці, у підвалі та в «Налаштування → Вигляд». Тексти пишемо українською, переклад — рядок `українською = англійською` у `js/en.js`. Чи все перекладено, показує `node docs/en-check.mjs`.

## Джерела даних

| Дані | Джерело |
|---|---|
| Графіки світла | [Полтаваобленерго](https://www.poe.pl.ua) або [Лапка Світла](https://api.lapka.help): одне основне, друге запасне |
| Черга за адресою, статистика світла | [Полтаваобленерго](https://www.poe.pl.ua) |

| Тривоги | [«Повітряна тривога»](https://api.ukrainealarm.com) |
| Стан енергосистеми | [канал Укренерго](https://t.me/s/Ukrenergo) |
| Укриття | [«Полтава Цифрова»](https://online.poltava.ua/map/near) |
| Транспорт | [gps.poltava.ua](https://gps.poltava.ua) |
| Кіно | [Multiplex](https://multiplex.ua/cinema/poltava/ekvator) |
| Новини | [Суспільне](https://suspilne.media/poltava/), [Коло](https://kolo.news), [Полтавська хвиля](https://poltavawave.com.ua), [0532.ua](https://www.0532.ua) |
| Афіша | [Internet-bilet](https://poltava.internet-bilet.ua), [Karabas](https://poltava.karabas.com), [Concert.ua](https://concert.ua) |
| Ціни | онлайн-каталоги [Сільпо](https://silpo.ua), [АТБ](https://www.atbmarket.com), [METRO через Zakaz.ua](https://metro.zakaz.ua) |
| Версії застосунку | [GitHub](https://github.com/n1xeooo/ritm/releases) |
| Погода й повітря | [Open-Meteo](https://open-meteo.com) |
| Курси | [НБУ](https://bank.gov.ua) |
| Фото міста | Вікісховище, CC BY-SA, зменшено й обрізано: [Alina Kvasha](https://commons.wikimedia.org/?curid=92618134), [Batsv](https://commons.wikimedia.org/?curid=25913701), [Alexostrov](https://commons.wikimedia.org/?curid=21355599), [Lahgo](https://commons.wikimedia.org/?curid=59454882) |
| Розділ «Про Полтаву» | [Вікіпедія](https://uk.wikipedia.org/wiki/Полтава); фото з Вікісховища, автори підписані під знімками |
| Мапа, заклади |
 [OpenStreetMap](https://www.openstreetmap.org/copyright) |

Ціни беруться з каталогів, які магазини можуть змінити без попередження; на полиці ціна може відрізнятися. Сільпо й АТБ — по чотири полтавські магазини. Пошук АТБ закрито для роботів, тож сайт переглядає розділи каталогу, які підходять до запиту.

Сайт неофіційний. Тривоги на ньому — не єдине джерело: зважайте на сирени.

## Приватність

Облікових записів і аналітики немає. Черга, місця й налаштування зберігаються лише у вашому браузері. Адреса для пошуку черги надсилається Полтаваобленерго. Слова пошуку товарів через проксі сайту надсилаються Сільпо та METRO.

## Ліцензія

[PolyForm Noncommercial 1.0.0 з додатковими умовами](LICENSE), як і в застосунку: некомерційне використання дозволено, комерційне — ні. Leaflet має [власну ліцензію BSD-2-Clause](vendor/leaflet-LICENSE.txt). Шрифт Fixel від MacPaw — [SIL Open Font License 1.1](fonts/OFL.txt). Дані належать їхнім власникам.
