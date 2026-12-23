// Міні-ігри з «Ритму»: «Під'єднай», «Злови світло», «Реакція». Працюють без інтернету.
const rec = {
  get: (k, d = 0) => +(localStorage.getItem('ritm_game_' + k) ?? d),
  set: (k, v) => localStorage.setItem('ritm_game_' + k, v)
};
const DIFF = ['Легко', 'Нормально', 'Складно'];
export const GAMES = {
  connect: { title: "Під'єднай", text: 'Поверніть дроти, щоб світло дійшло до всіх будинків', tint: '#f59e0b' },
  catch: { title: 'Злови світло', text: 'Тисніть на лампочки, поки не згасли', tint: '#22c55e' },
  reaction: { title: 'Реакція', text: 'Тисніть, щойно засвітиться зелене', tint: '#ef4444' }
};
const diffOf = g => rec.get('diff_' + g, 1);
export function record(g) {
  const d = diffOf(g), v = rec.get(`${g}_${d}`);
  return `${DIFF[d]} · ` + (g === 'connect' ? `рівнів: ${v}` : g === 'catch' ? `рекорд: ${v}` : v ? `рекорд: ${v} мс` : 'рекорду ще немає');
}

/** Запускає гру в root; повертає функцію зупинки. */
export function startGame(name, root) {
  let stop = () => {};
  const open = () => {
    stop();
    const d = diffOf(name);
    root.style.setProperty('--tint', GAMES[name].tint);
    root.innerHTML = `<div class="seg" role="group" aria-label="Складність">${DIFF.map((t, i) =>
      `<button data-d="${i}" aria-pressed="${i === d}">${t}</button>`).join('')}</div><div class="stats"></div><div class="stage"></div>`;
    root.querySelector('.seg').onclick = e => {
      const b = e.target.closest('[data-d]');
      if (b) { rec.set('diff_' + name, b.dataset.d); open(); }
    };
    stop = { connect, catch: catchLight, reaction }[name](root.querySelector('.stage'), pairs => {
      root.querySelector('.stats').innerHTML = pairs.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('');
    }, d) || (() => {});
  };
  open();
  return () => stop();
}

/* ───────── Під'єднай ───────── */
const DIRS = [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]; // біт, dx, dy, зворотний біт
const turn = m => ((m << 1) | (m >> 3)) & 15;
const bits = m => [1, 2, 4, 8].filter(b => m & b).length;
function reach(tiles, n, src) {
  const seen = new Set([src]), stack = [src];
  while (stack.length) {
    const i = stack.pop(), x = i % n, y = (i / n) | 0;
    for (const [b, dx, dy, back] of DIRS) {
      const nx = x + dx, ny = y + dy, j = ny * n + nx;
      if (!(tiles[i] & b) || nx < 0 || ny < 0 || nx >= n || ny >= n || !(tiles[j] & back) || seen.has(j)) continue;
      seen.add(j); stack.push(j);
    }
  }
  return seen;
}
function level(n, exits) {
  const tiles = Array(n * n).fill(0), src = (n >> 1) * n + (n >> 1), seen = new Set([src]);
  while (seen.size < n * n) {
    const edges = [];
    for (const i of seen) for (const [b, dx, dy, back] of DIRS) {
      const x = i % n + dx, y = ((i / n) | 0) + dy, j = y * n + x;
      if (x >= 0 && y >= 0 && x < n && y < n && !seen.has(j)) edges.push([i, j, b, back]);
    }
    const free = edges.filter(e => bits(tiles[e[0]]) < exits), pool = free.length ? free : edges;
    const [i, j, b, back] = pool[(Math.random() * pool.length) | 0];
    tiles[i] |= b; tiles[j] |= back; seen.add(j);
  }
  const solved = [...tiles];
  do for (let i = 0; i < tiles.length; i++) for (let k = (Math.random() * 4) | 0; k; k--) tiles[i] = turn(tiles[i]);
  while (reach(tiles, n, src).size === tiles.length);
  const min = tiles.reduce((sum, m, i) => { let k = 0; while (m !== solved[i]) { m = turn(m); k++; } return sum + k; }, 0);
  return { n, tiles, src, min, houses: new Set(tiles.flatMap((m, i) => (i !== src && bits(m) === 1 ? [i] : []))) };
}
function connect(stage, stats, d) {
  let lv, moves, angle;
  const key = 'connect_' + d;
  const draw = () => {
    const on = reach(lv.tiles, lv.n, lv.src), won = on.size === lv.tiles.length;
    stats([['Рівень', rec.get(key) + 1], ['Будинки', `${[...lv.houses].filter(i => on.has(i)).length}/${lv.houses.size}`], ['Ходи', moves]]);
    [...stage.querySelectorAll('.tile')].forEach((b, i) => {
      b.classList.toggle('on', on.has(i));
      b.disabled = won;
      b.firstElementChild.style.transform = `rotate(${angle[i] * 90}deg)`;
      b.setAttribute('aria-label', `Клітинка ${i + 1}: ${i === lv.src ? 'станція' : lv.houses.has(i) ? 'будинок' : 'дріт'}, ${on.has(i) ? 'світло є' : 'світла немає'}`);
    });
    if (!won) return;
    const stars = moves <= lv.min ? 3 : moves <= lv.min * 1.5 + 1 ? 2 : 1;
    stage.insertAdjacentHTML('beforeend', `<div class="over"><p class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p><b>Світло є в усіх будинках!</b>
      <p>Ходів: ${moves} · мінімум: ${lv.min}</p><button class="btn">Наступний рівень</button></div>`);
    const next = stage.querySelector('.over .btn');
    next.onclick = () => { rec.set(key, rec.get(key) + 1); start(); };
    next.focus();
  };
  const start = () => {
    lv = level([4, 5, 7][d], d === 2 ? 4 : 3); moves = 0; angle = lv.tiles.map(() => 0);
    const wire = m => DIRS.filter(x => m & x[0]).map(([, dx, dy]) => `<path d="M20 20L${20 + dx * 20} ${20 + dy * 20}"/>`).join('');
    stage.innerHTML = `<div class="board" style="--n:${lv.n}">${lv.tiles.map((m, i) => `<button class="tile"><svg viewBox="0 0 40 40">${wire(m)}<circle cx="20" cy="20" r="3.5"/></svg>${
      i === lv.src ? '<i class="station">⚡</i>' : lv.houses.has(i) ? '<i class="house"><svg viewBox="0 0 24 24"><path d="M12 3 3 11h2v9h14v-9h2z"/><rect x="10" y="13" width="4" height="4"/></svg></i>' : ''}</button>`).join('')}</div>`;
    stage.querySelector('.board').onclick = e => {
      const b = e.target.closest('.tile');
      if (!b || b.disabled) return;
      const i = [...b.parentNode.children].indexOf(b);
      lv.tiles[i] = turn(lv.tiles[i]); angle[i]++; moves++;
      draw();
    };
    draw();
  };
  start();
}

/* ───────── Злови світло ───────── */
function catchLight(stage, stats, d) {
  const R = [{ lives: 5, life: [2300, 1000], gap: [1100, 500], bad: 0 }, { lives: 3, life: [1700, 650], gap: [900, 330], bad: 0 }, { lives: 3, life: [1300, 500], gap: [750, 280], bad: 0.25 }][d];
  const key = 'catch_' + d;
  let score = 0, lives = R.lives, raf = 0, bulbs = [], next = 0;
  stage.innerHTML = '<div class="sky"></div>';
  const sky = stage.firstElementChild;
  const show = () => stats([['Спіймано', score], ['Життя', '♥'.repeat(Math.max(0, lives)) || '—'], ['Рекорд', rec.get(key)]]);
  const menu = over => {
    const best = over && score > rec.get(key);
    if (best) rec.set(key, score);
    show();
    sky.innerHTML = `<div class="over"><b>${over ? 'Світло згасло!' : 'Злови світло'}</b><p>${over ? (best ? `Новий рекорд: ${score}!` : `Спіймано: ${score} · рекорд: ${rec.get(key)}`)
      : 'Тисніть на лампочки, поки вони не згасли.' + (R.bad ? ' Перегорілих (сірих) не чіпайте!' : '')}</p><button class="btn">${over ? 'Ще раз' : 'Почати'}</button></div>`;
    sky.querySelector('.btn').onclick = run;
  };
  const lose = () => { lives--; show(); if (lives <= 0) { cancelAnimationFrame(raf); raf = 0; bulbs = []; menu(true); } };
  const frame = t => {
    raf = requestAnimationFrame(frame);
    const lv = Math.min(10, (score / 8) | 0), mix = ([a, b]) => a - lv * (a - b) / 10;
    if (t >= next) {
      const bad = Math.random() < R.bad, el = document.createElement('button');
      el.className = 'bulb' + (bad ? ' bad' : '');
      el.setAttribute('aria-label', bad ? 'Перегоріла лампочка' : 'Лампочка');
      el.style.left = 12 + Math.random() * 76 + '%'; el.style.top = 12 + Math.random() * 76 + '%';
      const b = { el, bad, born: t, life: mix(R.life) + (bad ? 500 : 0) };
      el.onpointerdown = () => { if (!raf) return; bulbs = bulbs.filter(x => x !== b); el.remove(); if (bad) lose(); else { score++; show(); } };
      sky.append(el); bulbs.push(b); next = t + mix(R.gap);
    }
    for (const b of [...bulbs]) {
      const left = 1 - (t - b.born) / b.life;
      if (left > 0) { b.el.style.setProperty('--left', left); continue; }
      bulbs = bulbs.filter(x => x !== b); b.el.remove();
      if (!b.bad) lose();
      if (!raf) return;
    }
  };
  const run = () => { score = 0; lives = R.lives; bulbs = []; next = 0; sky.innerHTML = ''; show(); raf = requestAnimationFrame(frame); };
  menu(false);
  return () => { cancelAnimationFrame(raf); raf = 0; };
}

/* ───────── Реакція ───────── */
function reaction(stage, stats, d) {
  const R = [{ rounds: 1, min: 1500, max: 3000 }, { rounds: 3, min: 1500, max: 4500 }, { rounds: 5, min: 2000, max: 5000, decoy: true }][d];
  const key = 'reaction_' + d;
  let state = 'idle', results = [], goAt = 0, timers = [];
  stage.innerHTML = '<button class="react"><i class="lamp"></i><b></b><span></span></button>';
  const btn = stage.firstElementChild;
  const set = (s, big, small = '') => {
    state = s; btn.dataset.s = s;
    btn.querySelector('b').textContent = big; btn.querySelector('span').textContent = small;
    stats([['Раунд', `${results.length}/${R.rounds}`], ['Останній', results.length ? results.at(-1) + ' мс' : '—'], ['Рекорд', rec.get(key) ? rec.get(key) + ' мс' : '—']]);
  };
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  const wait = () => {
    const total = R.min + Math.random() * (R.max - R.min), round = `Раунд ${results.length + 1} з ${R.rounds}`;
    const go = () => { set('go', 'Тисніть!'); goAt = performance.now(); };
    set('wait', 'Світла немає…', round);
    if (R.decoy && Math.random() < 0.5) {
      later(total / 2, () => set('decoy', 'Не те!', 'Чекайте зеленого'));
      later(total / 2 + 450, () => set('wait', 'Світла немає…', round));
      later(total + 450, go);
    } else later(total, go);
  };
  const press = () => {
    timers.forEach(clearTimeout); timers = [];
    if (state === 'idle' || state === 'result') { results = []; wait(); }
    else if (state === 'early' || state === 'done') wait();
    else if (state === 'wait' || state === 'decoy') set('early', 'Зарано!', 'Натисніть і спробуйте цей раунд знову');
    else {
      results.push(Math.round(performance.now() - goAt));
      if (results.length < R.rounds) return set('done', results.at(-1) + ' мс', 'Натисніть — наступний раунд');
      const avg = Math.round(results.reduce((a, b) => a + b) / results.length), best = !rec.get(key) || avg < rec.get(key);
      if (best) rec.set(key, avg);
      set('result', avg + ' мс', (best ? 'Новий рекорд! ' : `Рекорд: ${rec.get(key)} мс. `) + 'Натисніть, щоб ще раз');
    }
  };
  btn.onpointerdown = press;
  btn.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } };
  set('idle', 'Натисніть, щоб почати', R.rounds === 1 ? 'Коли лампа стане зеленою — тисніть'
    : `Раундів: ${R.rounds}, рахується середній час.` + (R.decoy ? ' Жовте — обман, не тисніть!' : ''));
  return () => timers.forEach(clearTimeout);
}
