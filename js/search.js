// Пошук серед усіх товарів: збіг назв і розділи АТБ, у яких шукати.
import { normalize } from './data.js';

const clean = s => normalize(s).replace(/[^a-zа-я0-9%]+/g, ' ').trim();
/** Основи слів запиту: «яблука» знаходить і «яблуко». open — слово може бути недописане, тоді вистачає початку. */
export const stems = (q, open) => clean(q).split(' ').filter(w => w.length > 1 || /\d/.test(w)).map(w => (w.length > 3 && w.replace(/[аеиоуюяйь]{1,2}$/, '')) || w).map(w => (open ? w + '*' : w));
const ENDING = /^[аеиоуюяйь]{0,2}(м|х|в|к|ми)?$/;
const SOUNDS = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ь: '', ю: 'iu', я: 'ia' };
/** Як слово звучить — однаково для «ліптон» і Lipton, «нескафе» і Nescafe. */
export const sound = w => w.replace(/[а-я]/g, c => SOUNDS[c] ?? c).replace(/ph/g, 'f').replace(/ch/g, '+').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/w/g, 'v').replace(/y/g, 'i').replace(/\+/g, 'ch').replace(/(.)\1+/g, '$1');
const latin = w => /^[a-z0-9]/.test(w);
/** Марка, набрана іншою абеткою. */
const alike = (word, stem) => stem.length > 3 && latin(word) !== latin(stem) && sound(word).startsWith(sound(stem));
const same = (word, stem) => alike(word, stem.replace('*', '')) || word === stem || (stem.endsWith('*') && word.startsWith(stem.slice(0, -1))) || (word.startsWith(stem) && (stem.length > 4 || /^[a-z0-9]/.test(stem) || ENDING.test(word.slice(stem.length))));
/** 0 — не те; 1 — згадано в назві; 2 — саме цей товар: слова стоять на її початку або це його марка; 3 — з них назва починається. */
export function rank(p, st) {
  const words = clean(`${p.title} ${p.brand || ''}`).split(' ');
  const at = st.map(s => words.findIndex(w => same(w, s)));
  const brand = clean(p.brand || '').split(' ');
  return at.includes(-1) ? 0 : at.includes(0) ? 3 : Math.min(...at) < 2 || st.every(s => brand.some(w => same(w, s))) ? 2 : 1;
}
/** АТБ не дозволяє роботам свій пошук, тож шукаємо у розділах каталогу, які підходять до слів. */
const ATB = [
  [/^(шокол|плитк|milka|roshen|рошен)/, '303-shokolad'], [/^(цукерк|карамел|желейк|мармел)/, '321-tsukerki'], [/^(печив|прянник|пряник|крекер)/, 'pecivo-praniki', '409-krekeri'], [/^(вафл)/, '338-vafli'], [/^(торт|тистеч|десерт|бисквит)/, '351-torti-i-tistechka', 'biskviti-ta-deserti'], [/^(батончик|сникерс|snickers|mars|twix|bounty)/, '327-batonchiki'], [/^(морозив|пломбир)/, '334-morozivo'], [/^(круасан|зефир)/, 'kruasani-ta-zefir'], [/^(халв|козинак)/, '300-skhidni-solodoshchi'], [/^(жуйк|жувальн|гумк|orbit)/, '301-zhuval-ni-gumki'], [/^(драже|льодяник)/, '490-drazhe'], [/^(мед|джем|варенн|повидл)/, 'dzem-pasta-med'], [/^(нутел|nutella)/, 'pasti-sokoladno-gorihovi'],
  [/^(чипс|lay|pringles)/, 'cipsi'], [/^(снек|насинн|попкорн|арахис)/, 'sneki'], [/^(сухар|сушк|бублик)/, 'suska-ta-suhari'], [/^(горих|горик|фундук|мигдал|кешю|фисташ|родзинк|изюм|курага|чорнослив|сухофрукт|финик)/, '446-gorikhi-sukhofrukti'],
  [/^(кав[аиуо]|jacobs|lavazza|nescafe|какао)/, '286-kava-kakao'], [/^(чай|чаю|чаи|lipton|greenfield)/, '318-chay'], [/^(вод[аиу]$|моршин|боржом|borjomi)/, '367-voda'], [/^(сик|соки|соку|нектар)/, '324-soki-nektari'], [/^(кол[аиу]$|coca|кок|pepsi|пепси|фант|fanta|sprite|спрайт|лимонад|напи|schweppes)/, '307-napoi'], [/^(енергет|энергет|red|monster|burn)/, '364-yenergetichni'], [/^(квас)/, 'kvas'],
  [/^(пив|corona|heineken)/, '310-pivo'], [/^(вин[оа]$)/, '320-vino'], [/^(шампанськ|игрист|просеко)/, 'igriste-vino'], [/^(горилк|водк)/, '296-gorilka'], [/^(коньяк|виск|ром$|джин|бренди)/, '336-inshiy-alkogol'], [/^(вермут|martini)/, 'vermut'], [/^(сидр|слабоалк)/, 'slaboalkogolni-napoi'],
  [/^(молок)/, '398-moloko'], [/^(згущ|сгущ)/, 'zgusene-moloko'], [/^(вершк|сливк)/, '399-vershki'], [/^(кефир|ряжанк|айран|закваск)/, '316-kislomolochni-napoi'], [/^(йогурт|activia|активи)/, '349-yogurti'], [/^(сметан)/, '329-smetana'], [/^(творог|кисломол)/, '379-sir-kislomolochniy'], [/^(сирок|сирк)/, '317-sirki-glazurovani'], [/^(сир$|сиру|сири|гауд|пармезан|голландськ)/, '433-siri-tverdi', '402-siri-m-yaki', '379-sir-kislomolochniy'], [/^(моцарел|фет|бринз|бри$|камамбер)/, '402-siri-m-yaki'], [/^(плавлен)/, '439-siri-plavleni'], [/^(масл|маргарин|спред)/, '414-maslo-i-margarin'], [/^(яйц|яиц)/, '381-yaytsya-kuryachi-perepelini'], [/^(майонез)/, '431-mayonez'], [/^(кетчуп|соус|гирчиц|горчиц|аджик)/, '365-sousi-ketchupi'],
  [/^(хлиб|хлеб)/, '331-khlib'], [/^(батон|багет)/, '333-baton'], [/^(булк|булочк)/, '326-bulochni-listkovi-virobi'], [/^(лаваш)/, '397-lavash'], [/^(хлибц)/, '347-khlibtsi'],
  [/^(круп|гречк|рис$|рису|пшон|булгур|кускус|горох|квасол|сочевиц|чечевиц|перлов|манк)/, '395-krupi'], [/^(макарон|спагет|вермишел|локшин|паст)/, '348-makaronni-virobi'], [/^(борошн|мук)/, '341-boroshno'], [/^(цук|сахар)/, '312-tsukor'], [/^(оли[еиюя]|подсолн|оливк|оцет|уксус)/, 'olia-ta-ocet'], [/^(вивсян|каш)/, '386-kashi'], [/^(пластивц|мюсл|гранол|снидан)/, '378-sukhi-snidanki', '386-kashi'], [/^(пюре)/, '340-pyure'], [/^(мивин|локшин|суп)/, 'iza-svidkogo-prigotuvanna'], [/^(сил|соли|соль|перец|перц|приправ|спец|лавр|кориц)/, '305-pripravi-ta-marinadi'], [/^(дриждж|дрож|ванил|розпушув|крохмал|желатин)/, '306-tovari-dlya-vipichki'],
  [/^(курк|куряч|куриц|филе|стегн|гомилк|крил|свинин|ялович|говядин|индич|фарш|мяс|ребр|ошийок)/, '344-m-yaso-okholodzhene', '421-m-yasni-napivfabrikati'], [/^(ковбас|колбас|салям)/, 'kovbasa'], [/^(шинк|бекон|балик|сал[оа]$)/, 'narizki-ta-delikatesi', '360-kovbasa-i-m-yasni-delikatesi'], [/^(сосис|сардел)/, '377-sosiski-sardel-ki'], [/^(паштет|тушкован|тушенк|шпрот|сардин)/, 'masni-ta-ribni-konservi'], [/^(пельмен|вареник|млинц|блин|голубц)/, '356-vareniki-pel-meni-mlintsi'], [/^(пиц|тист)/, '430-tisto-vipichka-pitsa'], [/^(нагетс|котлет)/, '457-napivfabrikati', '421-m-yasni-napivfabrikati'],
  [/^(риб|лосос|скумбр|хек|оселед|селед|тунец|тунц|форел|минта)/, 'riba', '440-preservi'], [/^(креветк|кальмар|миди)/, 'moreprodukti'], [/^(краб)/, '406-krabovi-palichki'], [/^(икр)/, 'ikra-ta-ribna-pasta'], [/^(нори|суш|васаб|имбир)/, '415-yapons-ka-kukhnya'],
  [/^(картопл|картошк|морк|цибул|лук|капуст|буряк|свекл|огир|огур|помидор|томат|баклажан|кабачк|часник|чеснок|редис|авокад|гарбуз)/, '289-ovochi'], [/^(гриб|печериц|шампиньон)/, '298-gribi'], [/^(зелен|крип|укроп|петруш|салат|рукол|шпинат)/, '390-zelen'], [/^(яблук|яблок|банан|апельсин|мандарин|лимон|лайм|груш|виноград|кив|гранат|хурм|ананас|манго|грейпфрут|ягод|полуниц|малин|чорниц|кавун|помел)/, '288-frukti-yagodi'], [/^(кукурудз|горошок|оливк|маслин|огирки|консерв)/, 'ovoceva-ta-fruktova-konservacia'], [/^(заморож)/, '452-ovochi-ta-frukti-svizhozamorozheni'],
  [/^(шампун)/, '345-shampuni'], [/^(бальзам|фарб)/, 'doglad-za-volossam'], [/^(мил|мыл)/, 'milo'], [/^(гел)/, 'geli-dla-dusu', '314-pral-ni-poroshki-ta-zasobi-dlya-prannya'], [/^(зубн|щитк|colgate|blend)/, 'gigiena-rotovoi-poroznini'], [/^(дезодорант|антиперсп)/, '335-dezodoranti'], [/^(крем|лосьон)/, '387-doglyad-za-tilom'], [/^(бритв|станок|голинн|gillette)/, '302-zasobi-dlya-golinnya'], [/^(туалетн)/, '291-tualetniy-papir'], [/^(серветк|салфетк|рушник|полотен)/, '423-servetki-rushniki', '450-servetki-vologi'], [/^(прокладк|тампон)/, '311-gigienichni-prokladki-tamponi'], [/^(ватн)/, '473-vatni-palichki-diski'],
  [/^(порош|прал|прання|ariel|persil|tide|кондицион|ополискув)/, '314-pral-ni-poroshki-ta-zasobi-dlya-prannya'], [/^(посуд|fairy|фейр)/, '313-zasobi-dlya-mittya-posudu'], [/^(чищен|чистящ|domestos|доместос|освижув)/, 'zasobi-dla-cisenna', '309-osvizhuvachi-povitrya'], [/^(пакет|смитт)/, '455-paketi-dlya-smittya'], [/^(пидгуз|памперс|pampers|huggies|пелюшк)/, '374-pidguzki-pelyushki'], [/^(дитяч)/, '339-dityache-kharchuvannya'], [/^(сумиш)/, '366-molochni-sumishi'], [/^(батарей)/, '383-batareyki'], [/^(лампоч|ламп)/, '459-osvitlennya'], [/^(свичк|сирник|запальнич)/, '363-sirniki-zapal-nichki'],
  [/^(корм|whiskas|вискас|pedigree|котив|собак)/, 'kormi-dla-tvarin', '437-korm'], [/^(наповнювач)/, '449-napovnyuvach']
];
const lookup = words => [...new Set(words.flatMap(w => ATB.filter(([re]) => re.test(w)).flatMap(r => r.slice(1))))];
/** Спершу за словами запиту; для марок — за тим, чим цей товар є в інших магазинах. */
export function atbSections(q, others) {
  const direct = lookup(clean(q).split(' '));
  if (direct.length || !others) return direct.slice(0, 5)
;
  const votes = {};
  for (const p of others.slice(0, 40)) for (const id of lookup(clean(p.title).split(' ').slice(0, 2))) votes[id] = (votes[id] || 0) + 1;
  return Object.entries(votes).sort((a, b) => b[1] - a[1]).slice(0, 2).map(v => v[0]);
}
/** Марка, якою магазин відповів на запит іншою абеткою: «кока кола» — це Coca-Cola. */
export function brandOf(found) {
  const n = {};
  for (const p of found.slice(0, 20)) if (p.brand) n[clean(p.brand)] = (n[clean(p.brand)] || 0) + 1;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return top?.[1] >= 5 ? top[0] : '';
}
export const isBrand = (p, brand) => !!brand && ` ${clean(`${p.title} ${p.brand || ''}`)} `.includes(` ${brand} `);
