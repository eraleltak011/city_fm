// UIのイベント登録（ボタン・スライダー・ラジオ・キーボード・視点ドラッグ）
//   ムード・フィルター・エリアの切替そのものは js/sceneSettings.js。

import { FILTER_CONFIG, FILTER_ORDER } from './filters.js';
import { MOODS, BAND_CONFIG } from './config.js';
import { state, showToast } from './state.js';
import { renderer, mobileRendererEnabled, getRenderQualityMode, setRenderQuality } from './graphics.js';
import { initPerfMeter, setPerfMeter, isPerfMeterOn, onPerfMeterChange } from './perfMeter.js';
import { radioState, turnRadioOn, turnRadioOff, tuneStation, playStaticNoise, loadStationList, selectStationFromList } from './radio.js';
import { applyMood, applyFilter, applyLocation, nextLocation } from './sceneSettings.js';
import { loadPrefs, savePref } from './prefs.js';
import { initDriveSound, setDriveSoundLevel } from './driveSound.js';

// 検証ハーネス（tools/verify）は controls.js からこれらを呼ぶ
export { applyMood, applyFilter, applyLocation, commitLocation } from './sceneSettings.js';

// DOMイベント登録
// 設定シートの「時間帯・天気」と「画面フィルター」のボタンを設定から作る
const MOOD_CARDS = [
  ['midnight', '🌃', '真夜中'], ['sunset', '🌇', '夕暮れ'], ['rain', '☔', '雨の夜'],
  ['snow', '❄️', '雪の夜'], ['daylight', '☀️', '昼']
];
function buildSheetButtons() {
  const moodGrid = document.getElementById('mood-grid');
  if (moodGrid && !moodGrid.childElementCount) {
    for (const [key, icon, label] of MOOD_CARDS) {
      if (!MOODS[key]) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mood-btn mood-card';
      b.dataset.mood = key;
      b.setAttribute('aria-pressed', 'false');
      b.title = MOODS[key].name;
      b.innerHTML = `<span>${icon}</span><b>${label}</b>`;
      if (key === state.mood) { b.classList.add('pill-active'); b.setAttribute('aria-pressed', 'true'); }
      moodGrid.appendChild(b);
    }
  }
  const filterGrid = document.getElementById('filter-grid');
  if (filterGrid && !filterGrid.childElementCount) {
    for (const key of FILTER_ORDER) {
      const f = FILTER_CONFIG[key];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'filter-btn filter-card';
      b.dataset.filter = key;
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<span class="filter-swatch"></span><span></span>`;
      b.firstChild.style.setProperty('--sw', f.swatch || '#222');
      b.lastChild.textContent = f.name;
      filterGrid.appendChild(b);
    }
  }
}

export function initControls() {
  // 前に選んだ設定から始める（無ければ state.js の初期値）
  const saved = loadPrefs();
  state.screenFilter = saved.filter ?? state.screenFilter;
  state.speedKmh = saved.speed ?? state.speedKmh;
  state.radioVolume = saved.volume ?? state.radioVolume;
  state.radioBand = saved.band ?? state.radioBand;
  buildSheetButtons();
  const qualityButtons = document.querySelectorAll('[data-render-quality]');
  const syncQuality = () => qualityButtons.forEach(button => {
    const active = button.dataset.renderQuality === getRenderQualityMode();
    button.classList.toggle('pill-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-mobile-quality-panel]').forEach(panel => { panel.hidden = !mobileRendererEnabled; });
  qualityButtons.forEach(button => button.addEventListener('click', () => {
    setRenderQuality(button.dataset.renderQuality);
    syncQuality();
    showToast(`描画品質: ${button.textContent.trim()}`);
  }));
  syncQuality();
  const perfButtons = document.querySelectorAll('[data-perf-meter]');
  const syncPerf = (on) => perfButtons.forEach(button => {
    const active = (button.dataset.perfMeter === 'on') === on;
    button.classList.toggle('pill-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  onPerfMeterChange(syncPerf);
  perfButtons.forEach(button => button.addEventListener('click', () => setPerfMeter(button.dataset.perfMeter === 'on')));
  initPerfMeter(renderer);
  const soundButtons = document.querySelectorAll('[data-drive-sound]');
  const syncSound = () => soundButtons.forEach(button => {
    const active = button.dataset.driveSound === saved.sound;
    button.classList.toggle('pill-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  soundButtons.forEach(button => button.addEventListener('click', () => {
    setDriveSoundLevel(button.dataset.driveSound);
    syncSound();
  }));
  syncSound();
  initDriveSound();
  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetLoc = btn.dataset.location;
      if (targetLoc && targetLoc !== state.location) applyLocation(targetLoc, true);
    });
  });

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyMood(btn.dataset.mood);
      showToast(`✨ ${MOODS[btn.dataset.mood].name}`);
    });
  });

  function setCameraMode(mode) {
    state.cameraMode = mode;
    state.orbitYaw = 0;
    state.orbitPitch = mode === 'highway' ? -0.06 : 0.08;
    document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('pill-active', b.dataset.cam === state.cameraMode));
    document.body.classList.toggle('cockpit-mode', mode === 'cockpit');
  }
  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
  });

  document.querySelectorAll('.band-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const band = btn.dataset.band;
      state.radioBand = band;
      savePref('band', band);
      document.querySelectorAll('.band-btn').forEach(b => b.classList.toggle('pill-active', b.dataset.band === band));
      if (state.isRadioOn) turnRadioOn(band);
      else {
        showToast(`📻 バンド選択: ${BAND_CONFIG[band].label}（一覧から局を選ぶかFM ONで再生）`);
        loadStationList(band);
      }
    });
  });

  // 局リスト（一覧）からの選局
  document.querySelectorAll('.station-list').forEach(list => {
    list.addEventListener('click', (e) => {
      const item = e.target.closest('.station-item');
      if (!item) return;
      e.stopPropagation();
      selectStationFromList(Number(item.dataset.index));
    });
  });
  // 起動直後は描画を優先し、少し待ってからデフォルト（JPシティポップ）の局一覧を先読み
  setTimeout(() => { if (!state.isRadioOn) loadStationList(state.radioBand); }, 2500);

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const fKey = btn.dataset.filter;
      applyFilter(fKey);
      savePref('filter', fKey);
      showToast(FILTER_CONFIG[fKey].toast);
    });
  });

  const radioPowerBtn = document.getElementById('radio-power-btn');
  if (radioPowerBtn) {
    radioPowerBtn.addEventListener('click', () => {
      if (state.isRadioOn) turnRadioOff();
      else turnRadioOn(state.radioBand);
    });
  }

  // ラジオパネル内の電源トグルボタン
  document.querySelectorAll('.radio-power-toggle-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.isRadioOn) turnRadioOff();
      else turnRadioOn(state.radioBand);
    });
  });

  // ラジオ選局ボタン（PC・スマホ両対応）
  document.querySelectorAll('.radio-prev-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playStaticNoise();
      if (!state.isRadioOn) turnRadioOn(state.radioBand);
      else tuneStation(radioState.index - 1, true);
    });
  });

  document.querySelectorAll('.radio-next-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playStaticNoise();
      if (!state.isRadioOn) turnRadioOn(state.radioBand);
      else tuneStation(radioState.index + 1, true);
    });
  });

  // 音量スライダー（PC・スマホ両対応・同期）
  const volumeSliders = document.querySelectorAll('.radio-vol-slider');
  volumeSliders.forEach(slider => {
    slider.value = Math.round(state.radioVolume * 100);
    slider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      state.radioVolume = val / 100;
      savePref('volume', state.radioVolume);
      if (radioState.audioEl) radioState.audioEl.volume = state.radioVolume;
      volumeSliders.forEach(s => {
        if (s !== e.target) s.value = val;
      });
    });
  });

  // スピード制御（巡航速度スライダー同期）
  const speedSliders = document.querySelectorAll('.speed-slider');
  const speedLabels = document.querySelectorAll('.speed-readout-label');
  function setCruiseSpeed(speed, notify = false) {
    const val = Math.max(30, Math.min(240, Math.round(speed)));
    state.speedKmh = val;
    if (state.isStarted) savePref('speed', val); // 起動時の反映では書かない
    speedSliders.forEach(s => {
      s.value = val;
    });
    speedLabels.forEach(el => {
      el.textContent = `${val} KM/H`;
    });
    if (notify) showToast(`⚡ 巡航速度: ${val} km/h`);
  }

  speedSliders.forEach(slider => {
    slider.addEventListener('input', (e) => {
      setCruiseSpeed(Number(e.target.value));
    });
  });

  // 設定シート（ドックの設定ボタン・ステレオ表示から開く。タブは ドライブ／景色／ラジオ）
  const sheet = document.getElementById('hud-sheet');
  const menuBtn = document.getElementById('toggle-panel-btn');
  const sheetTabs = document.querySelectorAll('[data-sheet-tab]');
  const sheetPages = document.querySelectorAll('[data-sheet-page]');
  let activeSheet = null;

  function showSheetTab(key) {
    activeSheet = key;
    sheetTabs.forEach(t => {
      const on = t.dataset.sheetTab === key;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    sheetPages.forEach(p => { p.hidden = p.dataset.sheetPage !== key; });
    if (key === 'radio' && !state.isRadioOn) loadStationList(state.radioBand);
  }
  function closeSheet() {
    if (!activeSheet) return;
    activeSheet = null;
    if (sheet) sheet.hidden = true;
    if (menuBtn) menuBtn.classList.remove('is-open');
  }
  function openSheet(key) {
    if (activeSheet === key || (key === 'drive' && activeSheet && menuBtn)) { closeSheet(); return; }
    if (sheet) sheet.hidden = false;
    if (menuBtn) menuBtn.classList.add('is-open');
    showSheetTab(key);
  }
  sheetTabs.forEach(t => t.addEventListener('click', (e) => { e.stopPropagation(); showSheetTab(t.dataset.sheetTab); }));
  document.querySelectorAll('[data-open-sheet]').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); openSheet(btn.dataset.openSheet); });
  });
  document.querySelectorAll('.sheet-close').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); closeSheet(); });
  });
  // シートとドックの外をタップしたら閉じる
  window.addEventListener('click', (e) => {
    if (activeSheet && e.target instanceof Element && !e.target.closest('#hud-sheet, #hud-dock')) closeSheet();
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  // ドックのエリアボタン：次のエリアへ
  const quickLocBtn = document.getElementById('quick-location-btn');
  if (quickLocBtn) {
    quickLocBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyLocation(nextLocation(state.location), true);
    });
  }

  // 左上の現在地・曲：ラジオのシートを開く
  const headerLogo = document.getElementById('header-logo-badge');
  if (headerLogo) {
    headerLogo.addEventListener('click', (e) => {
      e.stopPropagation();
      openSheet('radio');
    });
  }

  const hudLayer = document.getElementById('hud-layer');
  const exitZenBtn = document.getElementById('exit-zen-btn');
  const zenBtn = document.getElementById('zen-btn');
  // ロード完了後にメインクルーズへ移行
  function startCruise() {
    if (!state.isReady || state.isStarted) return;
    state.isStarted = true;

    // デフォルトの運転席視点でクルーズを開始
    state.cameraMode = 'cockpit';
    state.orbitYaw = 0;
    state.orbitPitch = -0.06;
    document.body.classList.add('cockpit-mode');
    document.querySelectorAll('.cam-btn').forEach(b => {
      b.classList.toggle('pill-active', b.dataset.cam === 'cockpit');
    });

    // メインHUDを表示＆アクティブ化
    if (hudLayer) {
      hudLayer.classList.remove('opacity-0', 'pointer-events-none');
      hudLayer.querySelectorAll('button, input').forEach(el => {
        el.disabled = false;
        el.removeAttribute('tabindex');
      });
    }

    showToast('🌃 TOKYO 1989 // MIDNIGHT CRUISE');
  }

  // 初期状態ではHUD内のボタンを無効化（スタート前）
  if (!state.isStarted && hudLayer) {
    hudLayer.querySelectorAll('button, input').forEach(el => {
      el.disabled = true;
      el.setAttribute('tabindex', '-1');
    });
    // スタート前のカメラボタンは俯瞰（aerial）を表示
    document.querySelectorAll('.cam-btn').forEach(b => {
      b.classList.toggle('pill-active', b.dataset.cam === 'aerial');
    });
  }

  if (zenBtn && hudLayer && exitZenBtn) {
    zenBtn.addEventListener('click', () => {
      closeSheet();
      state.isZen = true;
      hudLayer.classList.add('opacity-0', 'pointer-events-none');
      hudLayer.querySelectorAll('button, input').forEach(el => {
        el.disabled = true;
        el.setAttribute('tabindex', '-1');
      });
      exitZenBtn.disabled = false;
      exitZenBtn.classList.remove('hidden', 'pointer-events-none');
    });
    exitZenBtn.addEventListener('click', () => {
      state.isZen = false;
      hudLayer.classList.remove('opacity-0', 'pointer-events-none');
      hudLayer.querySelectorAll('button, input').forEach(el => {
        el.disabled = false;
        el.removeAttribute('tabindex');
      });
      exitZenBtn.classList.add('hidden', 'pointer-events-none');
      exitZenBtn.disabled = true;
    });
  }

  // キーボードショートカット
  window.addEventListener('keydown', (e) => {
    if (!state.isStarted) return;
    if (e.key.toLowerCase() === 'p') setPerfMeter(!isPerfMeterOn());
    else if (e.key.toLowerCase() === 'l') applyLocation(nextLocation(state.location), true);
    else if (e.key.toLowerCase() === 'm') { state.isRadioOn ? turnRadioOff() : turnRadioOn(state.radioBand); }
    else if (e.key.toLowerCase() === 'f') {
      const keys = FILTER_ORDER;
      const nextIdx = (keys.indexOf(state.screenFilter) + 1) % keys.length;
      const nextKey = keys[nextIdx];
      applyFilter(nextKey);
      savePref('filter', nextKey);
      showToast(FILTER_CONFIG[nextKey].toast);
    }
    else if (e.key === '[') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index - 1, true); }
    else if (e.key === ']') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index + 1, true); }
    else if (e.key.toLowerCase() === 'c') {
      setCameraMode(state.cameraMode === 'cockpit' ? 'highway' : 'cockpit');
    }
    else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCruiseSpeed(state.speedKmh + 5, true);
    }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCruiseSpeed(state.speedKmh - 5, true);
    }
  });

  // 視点移動ドラッグ判定（HUD非表示時はどこ触っても視点移動、表示時はHUDないところ触ったら視点移動）
  function shouldStartDrag(target) {
    if (!target || !(target instanceof Element)) return true;
    // Zenモード（HUD非表示）時：解除ボタン以外は全画面どこでも視点移動
    if (state.isZen) {
      return !target.closest('#exit-zen-btn');
    }
    // HUD表示時：ボタン・入力・HUDの面（.hud-ui, .city-glass）上のタッチはUI操作として除外
    if (target.closest('button, input, a, select, textarea, [role="button"], .hud-ui, .city-glass')) {
      return false;
    }
    return true;
  }

  // キャンバス操作（ドラッグ視点回転・ドラッグ中の誤タップ防止）
  function onDown(x, y) {
    closeSheet();
    state.isDragging = true;
    state.pointerDownTime = performance.now();
    state.pointerStart = { x, y };
    state.lastPointer = { x, y };
    document.body.classList.add('dragging-camera');
  }
  function onMove(x, y) {
    if (!state.isDragging) return;
    // 運転席視点では視点変更（ドラッグ回転）を無効化
    if (state.cameraMode === 'cockpit') { state.lastPointer = { x, y }; return; }
    state.orbitYaw -= (x - state.lastPointer.x) * 0.0055;
    state.orbitPitch = Math.max(-0.18, Math.min(0.62, state.orbitPitch + (y - state.lastPointer.y) * 0.004));
    state.lastPointer = { x, y };
  }
  function onUp(e) {
    state.isDragging = false;
    document.body.classList.remove('dragging-camera');
  }

  window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && shouldStartDrag(e.target)) onDown(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', () => onUp());

  window.addEventListener('touchstart', (e) => {
    if (e.touches[0] && shouldStartDrag(e.target)) onDown(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  window.addEventListener('touchend', () => onUp());
  window.addEventListener('touchcancel', () => onUp());
  window.addEventListener('pointercancel', () => onUp());

  applyFilter(state.screenFilter || 'tokyo_static');
  // エリアの表示は main.js の applyLocation（起動時の街）で合わせる。ここで呼ぶと選んでいない街まで作ってしまう
  setCruiseSpeed(state.speedKmh);
  return startCruise;
}
