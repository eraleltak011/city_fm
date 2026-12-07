// =========================================================================
// ムード・ロケーション・ブルーム・カメラ切替＆イベント制御
// =========================================================================

import * as THREE from 'three';
import { FILTER_CONFIG, FILTER_ORDER } from './filters.js';
import { CONFIG, MOODS, BAND_CONFIG } from './config.js';
import { state, showToast } from './state.js';
import { canvas, scene, hemiLight, keyLight, rimLight, rebuildEnvironment, chromaEffect } from './graphics.js';
import { updateSkyTexture, updateCelestial, waterPlane, roadMat, retroSun } from './environment.js';
import { bayshoreGroup, bayshorePedestrians } from './bayshore.js';
import { shinjukuGroup, sidewalkMat, pedestrians, updateShinjukuVision } from './shinjuku.js';
import { atamiGroup, setAtamiWet, setAtamiDaylight, atamiMoonRoad } from './atami.js';
import { sapporoGroup } from './sapporo.js';
import { radioState, updateRadioHUD, turnRadioOn, turnRadioOff, tuneStation, playStaticNoise, loadStationList, selectStationFromList } from './radio.js';
import { rainSystem, snowSystem } from './events.js';

// エリアごとの空気感（ムードの色に上書きで重ねる）
//   熱海：外洋の相模湾らしい深い藍緑の海と、潮の香りがする青みの霧／月（夕焼けは太陽）を海の上へ
//   お台場：街明かりで赤紫に霞む空気と、ネオンを映すマゼンタ寄りの海
const _tint = new THREE.Color();
const LOCATION_ATMOSPHERE = {
  // お台場：街明かりを映すマゼンタ寄りの海と、光害で赤紫に霞む空気・シアンのネオンの縁取り
  bayshore: {
    fog: 0x2c0c4a, fogMix: 0.3, fogDensityMul: 1.0, water: 0x18063a, waterMix: 0.4,
    rim: 0x00e5ff, rimMix: 0.35
  },
  atami: {
    fog: 0x05202c, fogMix: 0.5, fogDensityMul: 0.82, water: 0x021a24, waterMix: 0.75,
    key: 0xffa860, keyMix: 0.6,     // 国道135号のナトリウム灯の橙
    rim: 0x8fd0ff, rimMix: 0.55     // 海から差す月明かりの青
  }
};
const ATAMI_SUNSET_ATMOSPHERE = {
  fog: 0xd2a095, fogMix: 0.85, fogDensityMul: 0.5,
  water: 0x526e79, waterMix: 0.85,
  key: 0xffc496, keyMix: 0.8, rim: 0xb5cbd6, rimMix: 0.8
};
const LOCATION_DAY_ATMOSPHERE = {
  atami: {
    fog: 0xa0daec, fogMix: 0.3, fogDensityMul: 0.7,
    water: 0x00a4b7, waterMix: 0.8,
    key: 0xfffbed, keyMix: 0.2, rim: 0xc4f0ff, rimMix: 0.3
  }
};
export function applyLocationAtmosphere() {
  const m = MOODS[state.mood];
  const atamiSunset = state.location === 'atami' && state.mood === 'sunset';
  const a = atamiSunset ? ATAMI_SUNSET_ATMOSPHERE : (m.daylight ? LOCATION_DAY_ATMOSPHERE : LOCATION_ATMOSPHERE)[state.location];
  scene.fog.color.setHex(m.fogColor);
  scene.fog.density = m.fogDensity;
  waterPlane.material.color.setHex(m.waterColor);
  waterPlane.material.roughness = m.daylight ? 0.24 : 0.14;
  waterPlane.material.metalness = m.daylight ? 0.22 : 0.82;
  waterPlane.material.envMapIntensity = m.daylight ? 1.2 : (atamiSunset ? 1.0 : 1.8);
  if (atamiSunset) { waterPlane.material.roughness = 0.3; waterPlane.material.metalness = 0.35; }
  keyLight.color.setHex(m.keyColor);
  rimLight.color.setHex(m.rimColor);
  if (a) {
    if (a.key !== undefined) keyLight.color.lerp(_tint.setHex(a.key), a.keyMix);
    if (a.rim !== undefined) rimLight.color.lerp(_tint.setHex(a.rim), a.rimMix);
    scene.fog.color.lerp(_tint.setHex(a.fog), a.fogMix);
    scene.fog.density = m.fogDensity * a.fogDensityMul;
    waterPlane.material.color.lerp(_tint.setHex(a.water), a.waterMix);
  }
  // 月・太陽の位置（熱海は左手の海の上に大きく浮かべる）
  updateCelestial(state.mood);
  const atami = state.location === 'atami';
  if (atami) {
    state.celestialBaseX = state.mood === 'sunset' ? -105 : -118;
    state.celestialBaseY = m.daylight ? 185 : (state.mood === 'sunset' ? 36 : 66);
    retroSun.scale.multiplyScalar(m.daylight || state.mood === 'sunset' ? 1 : 1.7);
    atamiMoonRoad.material.color.setHex(m.daylight ? 0xe6fff5 :
      (state.mood === 'sunset' ? 0xffc18e : (state.mood === 'snow' ? 0xcfe2ff : 0xffd98a))).multiplyScalar(m.daylight || atamiSunset ? 1 : 1.5);
  }
  setAtamiDaylight(!!m.daylight);
  atamiMoonRoad.visible = atami;
}

export function applyMood(moodKey) {
  if (!MOODS[moodKey]) return;
  state.mood = moodKey;
  const m = MOODS[moodKey];
  updateSkyTexture(moodKey);
  rebuildEnvironment(moodKey, state.location);
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGround);
  hemiLight.intensity = m.hemiIntensity ?? 1;
  keyLight.color.setHex(m.keyColor);
  keyLight.intensity = m.keyIntensity;
  keyLight.position.set(m.daylight ? -70 : -40, m.daylight ? 150 : 65, m.daylight ? -120 : -80);
  rimLight.color.setHex(m.rimColor);
  rimLight.intensity = m.rimIntensity;
  roadMat.roughness = m.roadRoughness;
  roadMat.metalness = m.roadMetalness;
  sidewalkMat.roughness = m.showRain ? 0.14 : 0.55;
  setAtamiWet(m.showRain);
  applyLocationAtmosphere();
  rainSystem.visible = m.showRain;
  snowSystem.visible = !!m.showSnow;
  document.body.classList.toggle('daylight', !!m.daylight);

  // 新宿の歩行者に雨・雪の傘を自動開閉！
  for (let i = 0; i < pedestrians.length; i++) {
    pedestrians[i].userData.umbrella.visible = m.showRain || !!m.showSnow;
  }
  // お台場の地上区間の歩行者も同じく
  for (let i = 0; i < bayshorePedestrians.length; i++) {
    bayshorePedestrians[i].userData.umbrella.visible = m.showRain || !!m.showSnow;
  }

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.mood === moodKey);
    btn.setAttribute('aria-pressed', String(btn.dataset.mood === moodKey));
  });
}

export { FILTER_CONFIG } from './filters.js';

export function applyFilter(filterKey) {
  const key = Object.hasOwn(FILTER_CONFIG, filterKey) ? filterKey : 'none';
  state.screenFilter = key;
  const cfg = FILTER_CONFIG[key];
  const layer = document.getElementById('screen-filter-layer');
  if (layer) {
    layer.className = cfg.className;
  }
  document.querySelectorAll('.filter-name-readout').forEach(el => {
    el.textContent = cfg.name;
  });
  if (chromaEffect && chromaEffect.offset) {
    chromaEffect.offset.set(cfg.chromaOffset[0], cfg.chromaOffset[1]);
  }
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.filter === key);
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === key));
  });
}

// エリア定義（切替順：お台場 → 新宿 → 熱海 → 札幌 → お台場）
export const LOCATION_META = {
  bayshore: {
    icon: '🌉', short: 'お台場',
    title: 'BAYSIDE ODAIBA 1989', sub: '湾岸線・レインボーブリッジ＆お台場へ移動中...',
    toast: '🌉 湾岸お台場ルートに到着',
    btnClasses: ['border-cyan-400/50', 'shadow-cyan-500/20']
  },
  shinjuku: {
    icon: '🏢', short: '新宿',
    title: 'SHINJUKU MIDNIGHT', sub: '新宿4.8km・西新宿〜中央公園〜歌舞伎町へ移動中...',
    toast: '🏙️ 新宿ナイトクルーズに到着',
    btnClasses: ['border-pink-400/60', 'shadow-pink-500/20']
  },
  atami: {
    icon: '♨️', short: '熱海',
    title: 'ATAMI RESORT 1989', sub: '国道135号・熱海サンビーチ＆温泉街へ移動中...',
    toast: '♨️ 熱海オーシャンクルーズに到着',
    btnClasses: ['border-amber-400/60', 'shadow-amber-500/20']
  },
  sapporo: {
    icon: '❄️', short: '札幌',
    title: 'SAPPORO WINTER 1989', sub: '札幌駅前通・大通公園＆すすきのへ移動中...',
    toast: '❄️ 札幌スノーナイトクルーズに到着',
    btnClasses: ['border-sky-300/60', 'shadow-sky-400/20']
  }
};
export const LOCATION_ORDER = ['bayshore', 'shinjuku', 'atami', 'sapporo'];
export function nextLocation(current) {
  const idx = LOCATION_ORDER.indexOf(current);
  return LOCATION_ORDER[(idx + 1) % LOCATION_ORDER.length];
}

export function commitLocation(locKey) {
  const meta = LOCATION_META[locKey];
  if (!meta) return;
  const oldLocation = state.location;
  const enteringSapporo = locKey === 'sapporo' && oldLocation !== 'sapporo';
  const enteringAtami = locKey === 'atami' && oldLocation !== 'atami';
  state.location = locKey;
  bayshoreGroup.visible = locKey === 'bayshore';
  shinjukuGroup.visible = locKey === 'shinjuku';
  atamiGroup.visible = locKey === 'atami';
  sapporoGroup.visible = locKey === 'sapporo';
  waterPlane.visible = locKey === 'bayshore' || locKey === 'atami';
  state.lapDistance = 0;
  state.lapCount = 1;
  if (enteringSapporo) applyMood('snow');
  else if (enteringAtami) applyMood('sunset');
  else {
    if ((oldLocation === 'atami') !== (locKey === 'atami')) {
      updateSkyTexture(state.mood);
      rebuildEnvironment(state.mood, locKey);
    }
    applyLocationAtmosphere();
  }

  const lapEl = document.getElementById('lap-readout');
  const lapPctEl = document.getElementById('lap-pct-readout');
  if (lapEl) lapEl.textContent = 'LAP 1';
  if (lapPctEl) lapPctEl.textContent = '0% LOOP';

  // 上部クイックエリア切替ボタンの表示同期
  const qLocIcon = document.getElementById('quick-loc-icon');
  const qLocName = document.getElementById('quick-loc-name');
  const qLocBtn = document.getElementById('quick-location-btn');
  if (qLocIcon) qLocIcon.textContent = meta.icon;
  if (qLocName) qLocName.textContent = meta.short;
  if (qLocBtn) {
    LOCATION_ORDER.forEach(key => {
      LOCATION_META[key].btnClasses.forEach(cls => qLocBtn.classList.toggle(cls, key === locKey));
    });
  }

  // 上部メニューバーのエリアタブ表示同期
  const tabLocIcon = document.getElementById('mobile-loc-tab-icon');
  const tabLocLabel = document.getElementById('mobile-loc-tab-label');
  if (tabLocIcon) tabLocIcon.textContent = meta.icon;
  if (tabLocLabel) tabLocLabel.textContent = meta.short;

  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.location === locKey);
  });
  updateRadioHUD(radioState.stations[radioState.index], state.isRadioPlaying ? 'ON AIR' : 'STANDBY');
  if (locKey === 'shinjuku') updateShinjukuVision(0, 0);
}

export function applyLocation(locKey, withTransition = false) {
  const meta = LOCATION_META[locKey];
  if (!meta) return;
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

  if (title) title.textContent = meta.title;
  if (sub) sub.textContent = meta.sub;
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
    showToast(meta.toast);
  }, 650);
}

// DOMイベント登録
export function initControls() {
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
  document.querySelectorAll('.radio-vol-slider').forEach(slider => {
    slider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      state.radioVolume = val / 100;
      if (radioState.audioEl) radioState.audioEl.volume = state.radioVolume;
      document.querySelectorAll('.radio-vol-slider').forEach(s => {
        if (s !== e.target) s.value = val;
      });
    });
  });

  // スピード制御（巡航速度スライダー同期）
  function setCruiseSpeed(speed, notify = false) {
    const val = Math.max(30, Math.min(240, Math.round(speed)));
    state.speedKmh = val;
    document.querySelectorAll('.speed-slider').forEach(s => {
      s.value = val;
    });
    document.querySelectorAll('.speed-readout-label').forEach(el => {
      el.textContent = `${val} KM/H`;
    });
    if (notify) showToast(`⚡ 巡航速度: ${val} km/h`);
  }

  document.querySelectorAll('.speed-slider').forEach(slider => {
    slider.addEventListener('input', (e) => {
      setCruiseSpeed(Number(e.target.value));
    });
  });

  // スマホ専用上部メニュー＆ドロップダウン制御
  const mobileTabs = document.querySelectorAll('.mobile-menu-tab');
  const mobileDropdownContainer = document.getElementById('mobile-dropdown-container');
  const mobilePanels = document.querySelectorAll('.mobile-panel');
  let activeMobileMenu = null;

  function closeMobileMenu() {
    if (!activeMobileMenu) return;
    activeMobileMenu = null;
    if (mobileDropdownContainer) mobileDropdownContainer.classList.add('hidden');
    mobileTabs.forEach(t => t.classList.remove('mobile-tab-active'));
    mobilePanels.forEach(p => p.classList.add('hidden'));
  }

  function toggleMobileMenu(menuKey) {
    if (activeMobileMenu === menuKey) {
      closeMobileMenu();
      return;
    }
    activeMobileMenu = menuKey;
    if (mobileDropdownContainer) mobileDropdownContainer.classList.remove('hidden');
    mobilePanels.forEach(p => {
      const isTarget = p.id === `mobile-panel-${menuKey}`;
      p.classList.toggle('hidden', !isTarget);
    });
    mobileTabs.forEach(t => {
      t.classList.toggle('mobile-tab-active', t.dataset.mobileMenu === menuKey);
    });
  }

  mobileTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      e.stopPropagation();
      // エリアタブは直接押下でワンタップ切り替え
      if (tab.dataset.mobileMenu === 'location') {
        closeMobileMenu();
        const nextLoc = nextLocation(state.location);
        applyLocation(nextLoc, true);
        return;
      }
      toggleMobileMenu(tab.dataset.mobileMenu);
    });
  });

  // 上部クイックエリア切替ボタン（ヘッダー配置）
  const quickLocBtn = document.getElementById('quick-location-btn');
  if (quickLocBtn) {
    quickLocBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nextLoc = nextLocation(state.location);
      applyLocation(nextLoc, true);
    });
  }

  document.querySelectorAll('.close-mobile-panel-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMobileMenu();
    });
  });

  // メニュー外タップで閉じる
  window.addEventListener('click', (e) => {
    if (activeMobileMenu && !e.target.closest('#mobile-top-ui, .top-nav-container')) {
      closeMobileMenu();
    }
  });

  // 左上ヘッダーロゴのクリック演出
  const headerLogo = document.getElementById('header-logo-badge');
  if (headerLogo) {
    headerLogo.addEventListener('click', (e) => {
      e.stopPropagation();
      showToast('🌴 TOKYO // MIDNIGHT CITYPOP 1989');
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

  if (togglePanelBtn) {
    togglePanelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      // 上部メニューのラジオパネルを展開・トグル
      toggleMobileMenu('radio');
    });
  }

  // ラジオ詳細開閉ボタン（VFDチューナー・選局パネル開閉）
  const radioDetailBtn = document.getElementById('radio-detail-btn');
  if (radioDetailBtn) {
    radioDetailBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMobileMenu('radio');
    });
  }

  const hudLayer = document.getElementById('hud-layer');
  const exitZenBtn = document.getElementById('exit-zen-btn');
  const zenBtn = document.getElementById('zen-btn');
  const titleScreen = document.getElementById('title-screen');
  const startBtn = document.getElementById('start-btn');

  // スタート画面からメインクルーズへ移行
  function startCruise() {
    if (!state.isReady || state.isStarted) return;
    state.isStarted = true;

    // 1. タイトル画面をスムーズにフェードアウト・拡大演出
    if (titleScreen) {
      titleScreen.classList.add('title-screen-hidden');
      setTimeout(() => {
        titleScreen.style.display = 'none';
      }, 750);
    }

    // 2. デフォルトの運転席視点でクルーズを開始
    state.cameraMode = 'cockpit';
    state.orbitYaw = 0;
    state.orbitPitch = -0.06;
    document.body.classList.add('cockpit-mode');
    document.querySelectorAll('.cam-btn').forEach(b => {
      b.classList.toggle('pill-active', b.dataset.cam === 'cockpit');
    });

    // 3. メインHUDを表示＆アクティブ化
    if (hudLayer) {
      hudLayer.classList.remove('opacity-0', 'pointer-events-none');
      hudLayer.querySelectorAll('button, input').forEach(el => {
        if (el.closest('#control-deck') && !state.isPanelOpen) return;
        el.disabled = false;
        el.removeAttribute('tabindex');
      });
    }

    // 4. トースト通知
    showToast('🌴 TOKYO 1989 // BAYSIDE MIDNIGHT CRUISE');
  }

  const handleStartCruise = (e) => {
    if (e) {
      e.stopPropagation();
    }
    startCruise();
  };

  if (startBtn) {
    startBtn.addEventListener('click', handleStartCruise);
    startBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      handleStartCruise(e);
    });
    startBtn.addEventListener('pointerup', handleStartCruise);
  }

  if (titleScreen) {
    let titleTouchPos = { x: 0, y: 0, time: 0 };
    titleScreen.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches[0]) {
        titleTouchPos = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          time: performance.now()
        };
      }
    }, { passive: true });

    titleScreen.addEventListener('touchend', (e) => {
      if (state.isStarted) return;
      const t = e.changedTouches && e.changedTouches[0];
      if (t) {
        const dx = Math.abs(t.clientX - titleTouchPos.x);
        const dy = Math.abs(t.clientY - titleTouchPos.y);
        const dt = performance.now() - titleTouchPos.time;
        // 大きなドラッグスワイプでなければタイトル画面タップで確実にスタート
        if (dx < 40 && dy < 40 && dt < 800) {
          handleStartCruise(e);
        }
      } else {
        handleStartCruise(e);
      }
    });

    titleScreen.addEventListener('click', (e) => {
      if (!state.isStarted) {
        handleStartCruise(e);
      }
    });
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
      closeMobileMenu();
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
    if (!state.isStarted) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        startCruise();
      }
      return;
    }
    if (e.key.toLowerCase() === 'l') applyLocation(nextLocation(state.location), true);
    else if (e.key.toLowerCase() === 'm') { state.isRadioOn ? turnRadioOff() : turnRadioOn(state.radioBand); }
    else if (e.key.toLowerCase() === 'f') {
      const keys = FILTER_ORDER;
      const nextIdx = (keys.indexOf(state.screenFilter) + 1) % keys.length;
      const nextKey = keys[nextIdx];
      applyFilter(nextKey);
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
    // スタート画面中：タイトル画面上の操作はタップによるスタートを優先するためドラッグ除外
    if (!state.isStarted) {
      if (target.closest('#start-btn, #title-screen')) return false;
      return true;
    }
    // Zenモード（HUD非表示）時：解除ボタン以外は全画面どこでも視点移動
    if (state.isZen) {
      return !target.closest('#exit-zen-btn');
    }
    // HUD表示時：ボタン、入力、HUDカード本体（.city-glass, #control-deck, #mobile-top-ui）上のタッチはUI操作とし除外
    if (target.closest('button, input, a, select, textarea, [role="button"], #control-deck, .city-glass, #mobile-top-ui')) {
      return false;
    }
    return true;
  }

  // キャンバス操作（ドラッグ視点回転・ドラッグ中の誤タップ防止）
  function onDown(x, y) {
    if (activeMobileMenu) closeMobileMenu();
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
    if (state.isDragging) {
      // スタート前で、タップ判定（移動が小さく短時間）の場合は画面どこでもスタート
      if (!state.isStarted) {
        const dt = performance.now() - state.pointerDownTime;
        const dx = Math.abs(state.lastPointer.x - state.pointerStart.x);
        const dy = Math.abs(state.lastPointer.y - state.pointerStart.y);
        if (dt < 600 && dx < 30 && dy < 30) {
          startCruise();
        }
      }
    }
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

  updatePanelOpenState(state.isPanelOpen);
  applyFilter(state.screenFilter || 'tokyo_static');
  commitLocation(state.location);
  setCruiseSpeed(state.speedKmh);
}
