// スタート画面の入口：3D背景・音・メニューの状態をまとめる。
// 状態: boot → attract（PRESS START）→ menu ⇄ area / photo → launch（本編へ）
import { AREAS, ON_AIR } from './areas.js';
import { TitleAudio } from './audio.js';
import { initPerfMeter, setPerfMeter, isPerfMeterOn, tickPerfMeter, resetPerfMeter } from '../perfMeter.js';

const $ = (id) => document.getElementById(id);
const body = document.body;
const AREA_KEY = 'cityfm.title.area';
const SOUND_KEY = 'cityfm.title.sound';
const WEEK = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 保存できなくても続ける */ } },
};

const audio = new TitleAudio();
audio.enabled = store.get(SOUND_KEY, 'on') !== 'off';

let areaIndex = Math.max(0, AREAS.findIndex((a) => a.id === store.get(AREA_KEY, 'odaiba')));
let menuIndex = 0;
let cardIndex = areaIndex;
let state = 'boot';
let scene = null;

// 表示まわり
const menuItems = [...document.querySelectorAll('#ts-menu-list li')];
const cardsEl = $('ts-area-cards');

function buildCards() {
  cardsEl.innerHTML = '';
  AREAS.forEach((a, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ts-card';
    card.setAttribute('role', 'option');
    card.dataset.index = String(i);
    card.style.setProperty('--c1', a.card[0]);
    card.style.setProperty('--c2', a.card[1]);
    card.style.setProperty('--ac', a.accent);
    card.style.setProperty('--shot-x', a.shot[0]);
    card.style.setProperty('--shot-y', a.shot[1]);
    card.innerHTML = `
      <span class="ts-card-art" aria-hidden="true"></span>
      <span class="ts-card-no">${a.no}</span>
      <span class="ts-card-en">${a.en}</span>
      <span class="ts-card-jp">${a.jp}</span>
      <span class="ts-card-tag">${a.tag}</span>
      <span class="ts-card-mark">NOW SELECTED</span>`;
    card.addEventListener('pointerenter', () => { if (state === 'area' && cardIndex !== i) { cardIndex = i; audio.move(); renderCards(true); } });
    card.addEventListener('click', (ev) => { ev.stopPropagation(); if (state !== 'area') return; cardIndex = i; confirmArea(); });
    cardsEl.appendChild(card);
  });
}

function renderMenu() {
  menuItems.forEach((li, i) => {
    const on = i === menuIndex;
    li.classList.toggle('is-active', on);
    li.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $('ts-menu-area').textContent = AREAS[areaIndex].jp;
  $('ts-menu-sound').textContent = audio.enabled ? 'ON' : 'OFF';
}

function renderCards(preview) {
  [...cardsEl.children].forEach((c, i) => {
    c.classList.toggle('is-active', i === cardIndex);
    c.classList.toggle('is-current', i === areaIndex);
    c.setAttribute('aria-selected', i === cardIndex ? 'true' : 'false');
  });
  // 選んでいる最中から背景の景色を切り替えて見せる
  if (preview && scene) scene.setArea(AREAS[cardIndex]);
  applyAreaTheme(AREAS[preview ? cardIndex : areaIndex]);
}

function applyAreaTheme(a) {
  const root = document.documentElement.style;
  root.setProperty('--glow', a.glow);
  root.setProperty('--accent', a.accent);
  root.setProperty('--hor', a.sky[2]);
}

const HINTS = {
  attract: [],
  menu: [['↑↓', 'えらぶ'], ['ENTER', 'けってい']],
  area: [['←→', 'えらぶ'], ['ENTER', 'けってい'], ['ESC', 'もどる']],
  photo: [],
  launch: [],
  boot: [],
};
function renderHints() {
  $('ts-hints').innerHTML = (HINTS[state] || []).map(([k, v]) => `<span><kbd>${k}</kbd>${v}</span>`).join('');
}

function setState(next) {
  state = next;
  body.dataset.state = next;
  $('ts-attract').hidden = next !== 'attract';
  $('ts-menu').hidden = next !== 'menu';
  $('ts-area').hidden = next !== 'area';
  $('ts-photo-hint').hidden = next !== 'photo';
  renderHints();
  if (next === 'menu') { renderMenu(); menuItems[menuIndex].focus({ preventScroll: true }); }
  if (next === 'area') { cardIndex = areaIndex; renderCards(true); cardsEl.children[cardIndex].focus({ preventScroll: true }); }
  if (next === 'attract') $('ts-press').focus({ preventScroll: true });
}

// 操作
function pressStart() {
  if (state !== 'attract') return;
  audio.ensure();
  audio.decide();
  if (audio.enabled) audio.startMusic();
  flash(0.5);
  setState('menu');
}

function activate(action) {
  switch (action) {
    case 'start': launch(); break;
    case 'area': audio.decide(); setState('area'); break;
    case 'sound':
      audio.ensure();
      audio.setEnabled(!audio.enabled);
      store.set(SOUND_KEY, audio.enabled ? 'on' : 'off');
      audio.decide();
      renderMenu();
      break;
    case 'photo': audio.decide(); setState('photo'); break;
    default: break;
  }
}

function confirmArea() {
  areaIndex = cardIndex;
  store.set(AREA_KEY, AREAS[areaIndex].id);
  audio.decide();
  flash(0.35);
  menuIndex = 0;
  setState('menu');
  renderCards(false);
  if (scene) scene.setArea(AREAS[areaIndex]);
}

function backFromArea() {
  audio.back();
  if (scene) scene.setArea(AREAS[areaIndex]);
  applyAreaTheme(AREAS[areaIndex]);
  menuIndex = 1;
  setState('menu');
}

function launch() {
  if (state === 'launch') return;
  audio.start();
  setState('launch');
  $('ts-launch-title').textContent = AREAS[areaIndex].en;
  if (scene) scene.startLaunch();
  setTimeout(() => { $('ts-launch').hidden = false; }, 700);
  setTimeout(() => { audio.fadeOutAll(1.2); flash(1, true); }, 1700);
  // 選択エリアをURLで渡すので、保存が使えない環境でも出発できる。
  setTimeout(() => {
    const destination = new URL('cruise.html', window.location.href);
    destination.searchParams.set('area', AREAS[areaIndex].id);
    const current = new URLSearchParams(window.location.search);
    for (const key of ['render', 'quality']) {
      if (current.has(key)) destination.searchParams.set(key, current.get(key));
    }
    window.location.href = destination.href;
  }, 2900);
}

let flashTimer = 0;
function flash(strength, hold = false) {
  const el = $('ts-flash');
  el.style.transition = 'none';
  el.style.opacity = String(strength);
  clearTimeout(flashTimer);
  if (hold) {
    el.style.transition = 'opacity 1s ease';
    return;
  }
  flashTimer = setTimeout(() => {
    el.style.transition = 'opacity 0.9s ease';
    el.style.opacity = '0';
  }, 40);
}

window.addEventListener('keydown', (e) => {
  const k = e.key;
  // 性能表示（走行画面と同じ P キー・保存も共通）
  if ((k === 'p' || k === 'P') && !e.repeat && scene) { setPerfMeter(!isPerfMeterOn()); return; }
  if (state === 'attract') {
    if (k === 'Enter' || k === ' ') { e.preventDefault(); pressStart(); }
    return;
  }
  if (state === 'menu') {
    if (k === 'ArrowDown' || k === 's') { menuIndex = (menuIndex + 1) % menuItems.length; audio.move(); renderMenu(); menuItems[menuIndex].focus({ preventScroll: true }); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'w') { menuIndex = (menuIndex + menuItems.length - 1) % menuItems.length; audio.move(); renderMenu(); menuItems[menuIndex].focus({ preventScroll: true }); e.preventDefault(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); activate(menuItems[menuIndex].dataset.action); }
    return;
  }
  if (state === 'area') {
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd') { cardIndex = (cardIndex + 1) % AREAS.length; audio.move(); renderCards(true); cardsEl.children[cardIndex].focus({ preventScroll: true }); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a') { cardIndex = (cardIndex + AREAS.length - 1) % AREAS.length; audio.move(); renderCards(true); cardsEl.children[cardIndex].focus({ preventScroll: true }); e.preventDefault(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); confirmArea(); }
    else if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); backFromArea(); }
    return;
  }
  if (state === 'photo') { e.preventDefault(); audio.back(); setState('menu'); }
});

$('ts-press').addEventListener('click', (e) => { e.stopPropagation(); pressStart(); });
menuItems.forEach((li, i) => {
  li.addEventListener('pointerenter', () => { if (state === 'menu' && menuIndex !== i) { menuIndex = i; audio.move(); renderMenu(); } });
  li.addEventListener('click', (e) => { e.stopPropagation(); if (state !== 'menu') return; menuIndex = i; renderMenu(); activate(li.dataset.action); });
});
// 画面のどこを押しても PRESS START / 鑑賞モード解除
window.addEventListener('pointerdown', (e) => {
  if (state === 'attract' && !e.target.closest('button')) pressStart();
  else if (state === 'photo') { audio.back(); setState('menu'); }
});
window.addEventListener('pointermove', (e) => {
  if (!scene) return;
  scene.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
});

// 時計・ティッカー・メーター
const clockEl = $('ts-clock');
function tickClock() {
  const now = new Date();
  // 今日と同じ月日・時刻の 1989 年
  const d = new Date(1989, now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const p = (n) => String(n).padStart(2, '0');
  const colon = now.getSeconds() % 2 === 0 ? ':' : ' ';
  clockEl.textContent = `1989.${p(d.getMonth() + 1)}.${p(d.getDate())} ${WEEK[d.getDay()]} ${p(d.getHours())}${colon}${p(d.getMinutes())}`;
}
tickClock();
setInterval(tickClock, 1000);

$('ts-ticker-text').textContent = ON_AIR.map((s) => `♪ ${s}`).join('　　　') + '　　　';

const eqBars = [...document.querySelectorAll('#ts-eq i')];
const eqLevels = new Float32Array(eqBars.length);
const speedEl = $('ts-speed');
let lastSpeed = -1;
function updateHud(t) {
  audio.levels(eqLevels);
  for (let i = 0; i < eqBars.length; i++) {
    const idle = 0.12 + 0.08 * Math.sin(t * 0.004 + i * 0.9);
    const v = audio.musicOn && audio.enabled ? Math.max(0.08, eqLevels[i]) : idle;
    eqBars[i].style.transform = `scaleY(${v.toFixed(3)})`;
  }
  if (scene) {
    const kmh = scene.kmh;
    if (kmh !== lastSpeed) { speedEl.textContent = String(kmh); lastSpeed = kmh; }
  }
  $('ts-stereo').classList.toggle('is-on', audio.musicOn && audio.enabled);
}

// 起動
buildCards();
renderCards(false);
renderHints();

async function boot() {
  let last = performance.now();
  const loop = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    if (scene) scene.update(dt);
    tickPerfMeter(now);
    updateHud(now);
    requestAnimationFrame(loop);
  };
  try {
    const { TitleScene } = await import('./scene.js');
    scene = new TitleScene($('title-canvas'), AREAS[areaIndex]);
    await scene.loadAssets();
    scene.update(0.016);
    initPerfMeter(scene.renderer);
    resetPerfMeter();
  } catch (err) {
    // 3Dが使えない環境でもメニューは動かす（背景はCSSのグラデーション）
    console.error('Title scene failed:', err);
    body.classList.add('no-webgl');
  }
  requestAnimationFrame(loop);
  $('ts-boot').classList.add('is-done');
  setTimeout(() => { $('ts-boot').hidden = true; }, 600);
  setState('attract');
  body.classList.add('is-ready');
}

boot();
