// =========================================================================
// ムード・ロケーション・ブルーム・カメラ切替＆イベント制御
// =========================================================================

import { CONFIG, MOODS, BAND_CONFIG } from './config.js';
import { state, showToast } from './state.js';
import { canvas, scene, hemiLight, keyLight, rimLight, rebuildEnvironment, chromaEffect } from './graphics.js';
import { updateSkyTexture, updateCelestial, waterPlane, roadMat } from './environment.js';
import { bayshoreGroup } from './bayshore.js';
import { shinjukuGroup, sidewalkMat, pedestrians, updateShinjukuVision } from './shinjuku.js';
import { radioState, updateRadioHUD, turnRadioOn, turnRadioOff, tuneStation, playStaticNoise } from './radio.js';
import { rainSystem } from './events.js';

export function applyMood(moodKey) {
  state.mood = moodKey;
  const m = MOODS[moodKey];
  updateSkyTexture(moodKey);
  updateCelestial(moodKey);
  rebuildEnvironment(moodKey);
  scene.fog.color.setHex(m.fogColor);
  scene.fog.density = m.fogDensity;
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGround);
  keyLight.color.setHex(m.keyColor);
  keyLight.intensity = m.keyIntensity;
  rimLight.color.setHex(m.rimColor);
  rimLight.intensity = m.rimIntensity;
  roadMat.roughness = m.roadRoughness;
  roadMat.metalness = m.roadMetalness;
  sidewalkMat.roughness = m.showRain ? 0.14 : 0.55;
  waterPlane.material.color.setHex(m.waterColor);
  rainSystem.visible = m.showRain;

  // 新宿の歩行者に雨の傘を自動開閉！
  for (let i = 0; i < pedestrians.length; i++) {
    pedestrians[i].userData.umbrella.visible = m.showRain;
  }

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.mood === moodKey);
  });
}

export const FILTER_CONFIG = {
  none: {
    name: 'OFF',
    toast: '✨ フィルター: OFF (通常表示)',
    className: '',
    chromaOffset: [0.0005, 0.00025]
  },
  vhs: {
    name: '80s VHS',
    toast: '📼 フィルター: 80s VHSビデオ・走査線',
    className: 'filter-vhs',
    chromaOffset: [0.0028, 0.0014]
  },
  cyber: {
    name: 'Cyber Neon',
    toast: '⚡ フィルター: Cyber Neon・シンセウェイブ',
    className: 'filter-cyber',
    chromaOffset: [0.0016, 0.0008]
  },
  nostalgia: {
    name: 'Tokyo 1989',
    toast: '🎞️ フィルター: Tokyo 1989・シティポップフィルム',
    className: 'filter-nostalgia',
    chromaOffset: [0.0008, 0.0004]
  }
};

export function applyFilter(filterKey) {
  state.screenFilter = filterKey;
  const cfg = FILTER_CONFIG[filterKey] || FILTER_CONFIG.none;
  const layer = document.getElementById('screen-filter-layer');
  if (layer) {
    layer.className = cfg.className;
  }
  const readout = document.getElementById('filter-name-readout');
  if (readout) {
    readout.textContent = cfg.name;
  }
  if (chromaEffect && chromaEffect.offset) {
    chromaEffect.offset.set(cfg.chromaOffset[0], cfg.chromaOffset[1]);
  }
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.filter === filterKey);
  });
}

export function commitLocation(locKey) {
  state.location = locKey;
  bayshoreGroup.visible = locKey === 'bayshore';
  shinjukuGroup.visible = locKey === 'shinjuku';
  waterPlane.visible = locKey === 'bayshore';
  state.lapDistance = 0;
  state.lapCount = 1;

  const lapEl = document.getElementById('lap-readout');
  const lapPctEl = document.getElementById('lap-pct-readout');
  if (lapEl) lapEl.textContent = 'LAP 1';
  if (lapPctEl) lapPctEl.textContent = '0% LOOP';

  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.location === locKey);
  });
  updateRadioHUD(radioState.stations[radioState.index], state.isRadioPlaying ? 'ON AIR' : 'STANDBY');
  if (locKey === 'shinjuku') updateShinjukuVision(0, 0);
}

export function applyLocation(locKey, withTransition = false) {
  if (!withTransition) {
    commitLocation(locKey);
    return;
  }
  if (state.isSwitchingLocation) return;

  state.isSwitchingLocation = true;
  const loader = document.getElementById('location-loader');
  const bar = document.getElementById('loader-bar-fill');
  const title = document.getElementById('loader-title');
  const sub = document.getElementById('loader-sub');

  if (title) title.textContent = locKey === 'bayshore' ? 'BAYSIDE ODAIBA 1989' : 'SHINJUKU MIDNIGHT';
  if (sub) sub.textContent = locKey === 'bayshore' ? '湾岸線・レインボーブリッジ＆お台場へ移動中...' : '新宿・歌舞伎町＆都庁ルートへ移動中...';
  if (bar) bar.style.width = '18%';
  if (loader) { loader.classList.remove('opacity-0', 'pointer-events-none'); loader.classList.add('opacity-100'); }

  setTimeout(() => {
    if (bar) bar.style.width = '68%';
    commitLocation(locKey);
  }, 220);

  setTimeout(() => {
    if (bar) bar.style.width = '100%';
  }, 420);

  setTimeout(() => {
    if (loader) { loader.classList.remove('opacity-100'); loader.classList.add('opacity-0', 'pointer-events-none'); }
    if (bar) bar.style.width = '0%';
    state.isSwitchingLocation = false;
    showToast(locKey === 'bayshore' ? '🌉 湾岸お台場ルートに到着' : '🏙️ 新宿ナイトクルーズに到着');
  }, 650);
}

// DOMイベント登録
export function initControls() {
  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.location !== state.location) applyLocation(btn.dataset.location, true);
    });
  });

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyMood(btn.dataset.mood);
      showToast(`✨ ${MOODS[btn.dataset.mood].name}`);
    });
  });

  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.cameraMode = btn.dataset.cam;
      state.orbitYaw = 0;
      state.orbitPitch = btn.dataset.cam === 'highway' ? -0.06 : 0.08;
      document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('pill-active', b.dataset.cam === state.cameraMode));
    });
  });

  document.querySelectorAll('.band-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const band = btn.dataset.band;
      state.radioBand = band;
      document.querySelectorAll('.band-btn').forEach(b => b.classList.toggle('pill-active', b.dataset.band === band));
      if (state.isRadioOn) turnRadioOn(band);
      else showToast(`📻 バンド選択: ${BAND_CONFIG[band].label}（FM ONで再生）`);
    });
  });

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const fKey = btn.dataset.filter;
      applyFilter(fKey);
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

  const radioPrevBtn = document.getElementById('radio-prev-btn');
  if (radioPrevBtn) {
    radioPrevBtn.addEventListener('click', () => {
      playStaticNoise();
      if (!state.isRadioOn) turnRadioOn(state.radioBand);
      else tuneStation(radioState.index - 1, true);
    });
  }

  const radioNextBtn = document.getElementById('radio-next-btn');
  if (radioNextBtn) {
    radioNextBtn.addEventListener('click', () => {
      playStaticNoise();
      if (!state.isRadioOn) turnRadioOn(state.radioBand);
      else tuneStation(radioState.index + 1, true);
    });
  }

  const radioVolSlider = document.getElementById('radio-vol-slider');
  if (radioVolSlider) {
    radioVolSlider.addEventListener('input', (e) => {
      state.radioVolume = Number(e.target.value) / 100;
      if (radioState.audioEl) radioState.audioEl.volume = state.radioVolume;
    });
  }

  const controlDeck = document.getElementById('control-deck');
  const togglePanelBtn = document.getElementById('toggle-panel-btn');
  function updatePanelOpenState(isOpen) {
    state.isPanelOpen = isOpen;
    if (controlDeck) {
      controlDeck.classList.toggle('hidden', !isOpen);
      controlDeck.classList.toggle('pointer-events-none', !isOpen);
      controlDeck.classList.toggle('pointer-events-auto', isOpen);
      controlDeck.querySelectorAll('button, input').forEach(el => {
        el.disabled = !isOpen;
        if (!isOpen) el.setAttribute('tabindex', '-1');
        else el.removeAttribute('tabindex');
      });
    }
  }

  if (togglePanelBtn && controlDeck) {
    togglePanelBtn.addEventListener('click', () => {
      updatePanelOpenState(!state.isPanelOpen);
    });
  }

  const hudLayer = document.getElementById('hud-layer');
  const exitZenBtn = document.getElementById('exit-zen-btn');
  const zenBtn = document.getElementById('zen-btn');
  if (zenBtn && hudLayer && exitZenBtn) {
    zenBtn.addEventListener('click', () => {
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
        if (el.closest('#control-deck') && !state.isPanelOpen) return;
        el.disabled = false;
        el.removeAttribute('tabindex');
      });
      exitZenBtn.classList.add('hidden', 'pointer-events-none');
      exitZenBtn.disabled = true;
    });
  }

  // キーボードショートカット
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'l') applyLocation(state.location === 'bayshore' ? 'shinjuku' : 'bayshore', true);
    else if (e.key.toLowerCase() === 'm') { state.isRadioOn ? turnRadioOff() : turnRadioOn(state.radioBand); }
    else if (e.key.toLowerCase() === 'f') {
      const keys = ['vhs', 'nostalgia', 'cyber', 'none'];
      const nextIdx = (keys.indexOf(state.screenFilter) + 1) % keys.length;
      const nextKey = keys[nextIdx];
      applyFilter(nextKey);
      showToast(FILTER_CONFIG[nextKey].toast);
    }
    else if (e.key === '[') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index - 1, true); }
    else if (e.key === ']') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index + 1, true); }
  });

  // 視点移動ドラッグ判定（HUD非表示時はどこ触っても視点移動、表示時はHUDないところ触ったら視点移動）
  function shouldStartDrag(target) {
    if (!target || !(target instanceof Element)) return true;
    // Zenモード（HUD非表示）時：解除ボタン以外は全画面どこでも視点移動
    if (state.isZen) {
      return !target.closest('#exit-zen-btn');
    }
    // HUD表示時：ボタン、入力、HUDカード本体（.city-glass, #control-deck）上のタッチはUI操作とし除外
    if (target.closest('button, input, a, select, textarea, [role="button"], #control-deck, .city-glass')) {
      return false;
    }
    return true;
  }

  // キャンバス操作（ドラッグ視点回転・ドラッグ中の誤タップ防止）
  function onDown(x, y) {
    state.isDragging = true;
    state.pointerDownTime = performance.now();
    state.pointerStart = { x, y };
    state.lastPointer = { x, y };
    document.body.classList.add('dragging-camera');
  }
  function onMove(x, y) {
    if (!state.isDragging) return;
    state.orbitYaw -= (x - state.lastPointer.x) * 0.0055;
    state.orbitPitch = Math.max(-0.18, Math.min(0.62, state.orbitPitch + (y - state.lastPointer.y) * 0.004));
    state.lastPointer = { x, y };
  }
  function onUp() {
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

  updatePanelOpenState(state.isPanelOpen);
  applyFilter(state.screenFilter || 'vhs');
}
