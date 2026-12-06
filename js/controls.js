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
import { markCockpitLayoutDirty } from './cockpit.js';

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
  cyber: {
    name: 'Cyber Neon',
    toast: '⚡ フィルター: Cyber Neon・シンセウェイブ',
    className: 'filter-cyber',
    chromaOffset: [0.0016, 0.0008]
  },
  vhs: {
    name: '80s VHS',
    toast: '📼 フィルター: 80s VHSビデオ・走査線',
    className: 'filter-vhs',
    chromaOffset: [0.0028, 0.0014]
  },
  nostalgia: {
    name: 'Tokyo 1989',
    toast: '🎞️ フィルター: Tokyo 1989・シティポップフィルム',
    className: 'filter-nostalgia',
    chromaOffset: [0.0008, 0.0004]
  },
  static: {
    name: 'Static TV',
    toast: '📺 フィルター: Static TV・アナログ砂嵐ノイズ',
    className: 'filter-static',
    chromaOffset: [0.0036, 0.0018]
  },
  glitch: {
    name: 'Cyber Glitch',
    toast: '⚡ フィルター: Cyber Glitch・走査線グリッチ乱れ',
    className: 'filter-glitch',
    chromaOffset: [0.0042, 0.0021]
  },
  arcade: {
    name: 'CRT Arcade',
    toast: '📺 フィルター: CRT Arcade・ゲーセンブラウン管',
    className: 'filter-arcade',
    chromaOffset: [0.0034, 0.0017]
  },
  tokyo_static: {
    name: "Tokyo '89 Static",
    toast: '🎞️📺 フィルター: Tokyo 1989 + Static TV・哀愁フィルム砂嵐',
    className: 'filter-tokyo-static',
    chromaOffset: [0.0022, 0.0011]
  },
  glitch_arcade: {
    name: 'Arcade Glitch',
    toast: '🕹️⚡ フィルター: Glitch + CRT Arcade・ゲーセン電脳グリッチ',
    className: 'filter-glitch-arcade',
    chromaOffset: [0.0048, 0.0024]
  }
};

export function applyFilter(filterKey) {
  state.screenFilter = filterKey;
  const cfg = FILTER_CONFIG[filterKey] || FILTER_CONFIG.none;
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
    btn.classList.toggle('pill-active', btn.dataset.filter === filterKey);
  });
}

export function commitLocation(locKey) {
  if (locKey !== 'bayshore' && locKey !== 'shinjuku') return;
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

  // 上部クイックエリア切替ボタンの表示同期
  const qLocIcon = document.getElementById('quick-loc-icon');
  const qLocName = document.getElementById('quick-loc-name');
  const qLocBtn = document.getElementById('quick-location-btn');
  if (qLocIcon) qLocIcon.textContent = locKey === 'bayshore' ? '🌉' : '🏢';
  if (qLocName) qLocName.textContent = locKey === 'bayshore' ? 'お台場' : '新宿';
  if (qLocBtn) {
    qLocBtn.classList.toggle('border-cyan-400/50', locKey === 'bayshore');
    qLocBtn.classList.toggle('border-pink-400/60', locKey === 'shinjuku');
    qLocBtn.classList.toggle('shadow-cyan-500/20', locKey === 'bayshore');
    qLocBtn.classList.toggle('shadow-pink-500/20', locKey === 'shinjuku');
  }

  // 上部メニューバーのエリアタブ表示同期
  const tabLocIcon = document.getElementById('mobile-loc-tab-icon');
  const tabLocLabel = document.getElementById('mobile-loc-tab-label');
  if (tabLocIcon) tabLocIcon.textContent = locKey === 'bayshore' ? '🌉' : '🏢';
  if (tabLocLabel) tabLocLabel.textContent = locKey === 'bayshore' ? 'お台場' : '新宿';

  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.location === locKey);
  });
  updateRadioHUD(radioState.stations[radioState.index], state.isRadioPlaying ? 'ON AIR' : 'STANDBY');
  if (locKey === 'shinjuku') updateShinjukuVision(0, 0);
}

export function applyLocation(locKey, withTransition = false) {
  if (locKey !== 'bayshore' && locKey !== 'shinjuku') return;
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

export function setCameraMode(mode, showNotification = true) {
  state.cameraMode = mode;
  // コックピット時はHUD配置（トースト退避・PCメニューバー下部ドック）を切り替え
  document.body.classList.toggle('cockpit-mode', mode === 'cockpit');
  markCockpitLayoutDirty();
  state.orbitYaw = 0;
  if (mode === 'highway') {
    state.orbitPitch = -0.06;
  } else if (mode === 'cockpit') {
    state.orbitPitch = -0.01;
  } else {
    state.orbitPitch = 0.08;
  }
  document.querySelectorAll('.cam-btn').forEach(b => {
    b.classList.toggle('pill-active', b.dataset.cam === mode);
  });

  // ヘッダーのクイック視点ボタンの表示更新
  const quickCamIcon = document.getElementById('quick-cam-icon');
  const quickCamName = document.getElementById('quick-cam-name');
  if (quickCamIcon && quickCamName) {
    if (mode === 'cockpit') {
      quickCamIcon.textContent = '🚗';
      quickCamName.textContent = 'ドライブ';
    } else {
      quickCamIcon.textContent = '🏁';
      quickCamName.textContent = '運転席';
    }
  }

  if (showNotification) {
    const names = {
      highway: '🚗 ドライブ視点',
      cockpit: '🏁 運転席（コックピット視点）',
      aerial: '🚁 俯瞰パノラマ視点',
      bayside: '🌊 サイドビュー視点'
    };
    if (names[mode]) showToast(names[mode]);
  }
}

// DOMイベント登録
export function initControls() {
  // ヘッダーのクイック視点切替ボタン（運転席 ⇄ ドライブのトグル）
  const quickCamBtn = document.getElementById('quick-camera-btn');
  if (quickCamBtn) {
    quickCamBtn.addEventListener('click', () => {
      const nextMode = state.cameraMode === 'cockpit' ? 'highway' : 'cockpit';
      setCameraMode(nextMode, true);
    });
  }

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

  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setCameraMode(btn.dataset.cam, true);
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
    const spdEl = document.getElementById('speed-readout');
    if (spdEl) spdEl.textContent = String(val);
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
        const nextLoc = state.location === 'bayshore' ? 'shinjuku' : 'bayshore';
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
      const nextLoc = state.location === 'bayshore' ? 'shinjuku' : 'bayshore';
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
    if (state.isStarted) return;
    state.isStarted = true;

    // 1. タイトル画面をスムーズにフェードアウト・拡大演出
    if (titleScreen) {
      titleScreen.classList.add('title-screen-hidden');
      setTimeout(() => {
        titleScreen.style.display = 'none';
      }, 750);
    }

    // 2. カメラを運転席（コックピット視点）へ切り替え
    // main.js の lerp により、俯瞰の上空から運転席の中へスーッと吸い込まれるようにダイブイン！
    setCameraMode('cockpit', false);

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
    if (e.key.toLowerCase() === 'l') applyLocation(state.location === 'bayshore' ? 'shinjuku' : 'bayshore', true);
    else if (e.key.toLowerCase() === 'c') {
      const camModes = ['highway', 'cockpit', 'aerial', 'bayside'];
      const nextIdx = (camModes.indexOf(state.cameraMode) + 1) % camModes.length;
      setCameraMode(camModes[nextIdx], true);
    }
    else if (e.key.toLowerCase() === 'm') { state.isRadioOn ? turnRadioOff() : turnRadioOn(state.radioBand); }
    else if (e.key.toLowerCase() === 'f') {
      const keys = ['cyber', 'vhs', 'static', 'glitch', 'nostalgia', 'arcade', 'tokyo_static', 'glitch_arcade', 'none'];
      const nextIdx = (keys.indexOf(state.screenFilter) + 1) % keys.length;
      const nextKey = keys[nextIdx];
      applyFilter(nextKey);
      showToast(FILTER_CONFIG[nextKey].toast);
    }
    else if (e.key === '[') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index - 1, true); }
    else if (e.key === ']') { playStaticNoise(); if (state.isRadioOn) tuneStation(radioState.index + 1, true); }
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
