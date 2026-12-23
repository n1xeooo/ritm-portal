// Мапи транспорту й укриттів (Leaflet + OpenStreetMap), у стилі застосунку.
import { loadCars, loadPath, loadStops } from './data.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CENTER = [49.5883, 34.5514];

let loading;
/** Leaflet вантажиться лише тоді, коли відкрили мапу. */
const leaflet = () => loading ||= new Promise((ok, no) => {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet.css' });
  const js = Object.assign(document.createElement('script'), { src: 'vendor/leaflet.js', onload: () => ok(window.L), onerror: () => { loading = null; no(new Error('Мапа не завантажилася')); } });
  document.head.prepend(css); document.head.append(js);
});
function base(L, el) {
  const map = L.map(el, { zoomControl: false, zoomSnap: 0.25 }).setView(CENTER, 13);
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Наблизити', zoomOutTitle: 'Віддалити' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  return map;
}
function meters(a, b) {
  const k = Math.cos(a[0] * Math.PI / 180);
  return Math.hypot((b[1] - a[1]) * k, b[0] - a[0]) * 111320;
}
function bearing(a, b) {
  const k = Math.cos(a[0] * Math.PI / 180);
  return (Math.atan2((b[1] - a[1]) * k, b[0] - a[0]) * 180 / Math.PI + 360) % 360;
}

/** Один маршрут (route) або всі, що на лінії (online: { id: кількість }). */
export async function transportMap(el, { route, online, onStatus }) {
  const L = await leaflet();
  if (!el.isConnected) return () => {};
  const map = base(L, el), cars = L.layerGroup().addTo(map), heads = {};
  let dead = false, segs = [];

  // У машини, що стоїть, сайт надсилає Dir = 0, тому віримо йому лише в русі.
  const heading = (key, r) => {
    const at = [+r.X, +r.Y], prev = [+r.pX, +r.pY];
    let h = null;
    if (+r.speed > 2 && r.Dir != null && r.Dir !== '') h = +r.Dir;
    else if (prev[0] > 49.3 && prev[0] < 49.8 && meters(prev, at) > 8) h = bearing(prev, at);
    else if (key in heads) h = heads[key];
    else {
      let best = 60;
      for (const [a, b] of segs) { const d = meters(at, a); if (d < best) { best = d; h = bearing(a, b); } }
    }
    if (h != null) heads[key] = h;
    return h;
  };
  if (route) {
    loadPath(route.id).then(points => {
      if (dead || !points?.length) return;
      const runs = [];
      for (const p of points) {
        const f = p.direction === 'f';
        if (runs.at(-1)?.f !== f) runs.push({ f, pts: [] });
        runs.at(-1).pts.push([+p.lat, +p.lng]);
      }
      for (const r of runs) L.polyline(r.pts, { className: 'route-case', weight: 10, interactive: false }).addTo(map);
      for (const r of runs) L.polyline(r.pts, { className: r.f ? 'route-back' : 'route-fwd', weight: 5, interactive: false }).addTo(map);
      segs = runs.flatMap(r => r.pts.slice(1).map((b, i) => [r.pts[i], b]));
      map.fitBounds(L.latLngBounds(runs.flatMap(r => r.pts)), { padding: [30, 30], animate: false });
    }).catch(() => {});
    loadStops(route.id).then(list => {
      if (dead) return;
      for (const s of list || []) L.circleMarker([+s.lat, +s.lng], { radius: 4, className: 'stop', weight: 2 }).addTo(map).bindPopup(`<span>Зупинка</span><b>${esc(s.name)}</b>`);
    }).catch(() => {});
  }
  const poll = async () => {
    if (document.hidden) return;
    try {
      const ids = route ? [route.id] : Object.keys(online).filter(k => online[k]);
      const res = await Promise.allSettled(ids.map(async id => (await loadCars(id)).map(row => ({ id, row }))));
      if (dead) return;
      if (res.length && res.every(r => r.status === 'rejected')) throw res[0].reason;
      const list = res.flatMap(r => r.value || []);
      cars.clearLayers();
      for (const { id, row } of list) {
        const num = id.replace(/^pt_(trol|bus)/, ''), kind = id.includes('trol') ? 'Тролейбус' : 'Автобус';
        const silent = row.Timestamp ? Date.now() / 1000 - row.Timestamp : 0, still = silent >= 120, h = heading(id + row.CarName, row);
        const tone = still ? 'still' : row.color === 'green' ? 'fwd' : 'rev';
        L.marker([+row.X, +row.Y], { zIndexOffset: 1000, title: `${kind} ${num}`, icon: L.divIcon({
          className: '', iconSize: [30, 30], iconAnchor: [15, 15],
          html: `<div class="veh ${tone}"><div class="dot">${still || h == null ? '<i class="halt"></i>' : `<i class="arr" style="transform:rotate(${Math.round(h)}deg)"></i>`}</div><em>${esc(num)}</em></div>`
        }) }).addTo(cars).bindPopup(`<b>${kind} ${esc(num)}</b><span>Борт</span> ${esc(String(row.CarName || '').replace('_pt', ''))}<br>${
          still ? `Стоїть · без сигналу ${Math.round(silent / 60)} хв` : `${Math.round(+row.speed || 0)} км/год`}`);
      }
      onStatus(list.length ? `Наживо · ${new Date().toTimeString().slice(0, 5)}` : 'Зараз машин із сигналом GPS немає', !!list.length);
    } catch { if (!dead) onStatus("Немає зв'язку з gps.poltava.ua", false); }
  };
  poll();
  const timer = setInterval(poll, route ? 5000 : 15000);
  return () => { dead = true; clearInterval(timer); map.remove(); };
}

const TONE = ['#16a34a', '#f59e0b', '#9ca3af'];
/** Мапа укриттів. Повертає { filter, locate, stop }. */
export async function shelterMap(el, list, onNearest) {
  const L = await leaflet();
  if (!el.isConnected) return null;
  const map = base(L, el), layer = L.layerGroup().addTo(map);
  let me = null;
  const go = s => `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${s.la},${s.lo}`;
  const marks = list.map(s => L.circleMarker([s.la, s.lo], { radius: s.p ? 8 : 7, color: '#fff', weight: 1.5, fillOpacity: 0.95, fillColor: s.p ? '#2563eb' : TONE[s.s] })
    .bindPopup(`<b>${esc(s.t || (s.p ? 'Пункт незламності' : 'Укриття'))}</b>${esc(s.a)}<br><span>${[s.p ? 'Пункт незламності' : s.k, s.c ? `місць: ${s.c}` : '', s.m ? 'доступно маломобільним' : ''].filter(Boolean).map(esc).join(' · ')}</span>${
      s.ac ? `<br>${esc(s.ac)}` : ''}${s.r ? `<br><span>Стан:</span> ${esc(s.r)}` : ''}${s.am ? `<br><span>${esc(s.am)}</span>` : ''}<br><a href="${go(s)}" target="_blank" rel="noopener">Прокласти маршрут</a>`));
  const filter = (openOnly, points) => {
    layer.clearLayers();
    list.forEach((s, i) => { if (s.p ? points : !openOnly || s.s === 0) layer.addLayer(marks[i]); });
  };
  filter(false, true);
  return {
    filter,
    locate: () => new Promise((ok, no) => {
      if (!navigator.geolocation) return no(new Error('Цей браузер не вміє визначати місце.'));
      navigator.geolocation.getCurrentPosition(p => {
        const at = [p.coords.latitude, p.coords.longitude];
        me?.remove();
        me = L.circleMarker(at, { radius: 9, color: '#fff', weight: 3, fillColor: '#38bdf8', fillOpacity: 1 }).addTo(map).bindPopup('<b>Ви тут</b>');
        const near = list.filter(s => !s.p && s.s !== 2).map(s => ({ ...s, d: meters(at, [s.la, s.lo]), url: go(s) })).sort((a, b) => a.d - b.d).slice(0, 3);
        map.fitBounds(L.latLngBounds([at, ...near.map(s => [s.la, s.lo])]), { padding: [40, 40], maxZoom: 17 });
        onNearest(near); ok();
      }, e => no(new Error(e.code === 1 ? 'Немає доступу до геолокації — знайдіть себе на мапі вручну.' : 'Не вдалося визначити місце. Увімкніть геолокацію.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 120000 });
    }),
    stop: () => map.remove()
  };
}
