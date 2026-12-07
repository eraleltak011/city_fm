// =========================================================================
// アプリケーションエントリーポイント & メインアニメーションループ
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS, getLapDistance, isMobileDevice } from './config.js';
import { FILTER_CONFIG } from './filters.js';
import { state, showToast } from './state.js';
import {
  renderer,
  scene,
  camera,
  chromaEffect,
  renderFrame, updateRenderQuality, prepareGraphics,
  computeOptimalFov
} from './graphics.js';
import {
  courseUniforms,
  computeCourseCurvature,
  applyWorldCurvature
} from './curvature.js';
import { signalMats, aviationBeaconMat, rooftopChaseMats, updateWindowLife } from './materials.js';
import {
  skyDome,
  starField,
  retroSun,
  waterPlane,
  roadTexture,
  updateWater
} from './environment.js';
import { updateBayshore, getBayshoreSectionLabel } from './bayshore.js';
import { shinjukuSectionAt } from './shinjukuSections.js';
import { BAYSHORE_SECTIONS, sectionIndexAt as bayshoreSectionIndexAt } from './bayshoreSections.js';
import { updateDistrictGrade, showDistrictTitle } from './districtGrade.js';
import { updateShinjuku, updateShinjukuVision } from './shinjuku.js';
import { updateAtami, getAtamiSectionLabel, atamiMoonRoad } from './atami.js';
import { updateSapporo, getSapporoSectionLabel } from './sapporo.js';
import { updateTraffic, updatePlayerDriving } from './traffic.js';
import { rainSystem, snowSystem, updateEvents } from './events.js';
import { skylineNoCurveMeshes } from './bayshoreSkyline.js';
import { setRadioMuffle } from './radio.js';
import { updateTunnelFx, getTunnelProgress } from './tunnelFx.js';
import { updateRoadGlow } from './roadGlow.js';
import { radioState } from './radio.js';
import {
  initCockpit,
  isCockpit,
  placeCockpitCamera,
  updateCockpit,
  renderCockpitMirror,
  leaveCockpit
} from './cockpit.js';
import {
  initControls,
  applyMood,
  applyLocation
} from './controls.js';

// 空間曲率シェーダーの注入
applyWorldCurvature(
  scene,
  [skyDome, starField, retroSun, waterPlane, rainSystem, snowSystem, atamiMoonRoad, ...skylineNoCurveMeshes],
  Object.values(signalMats)
);

// 運転席リグ（曲率シェーダー注入の後にカメラごとシーンへ追加し、車内パーツは曲げない）
initCockpit();

// UIコントロール・イベント初期化
export const startCruise = initControls();

// 初期状態適用
applyMood('midnight');
const launchArea = new URLSearchParams(window.location.search).get('area');
const initialLocation = ['shinjuku', 'atami', 'sapporo'].includes(launchArea) ? launchArea : 'bayshore';
applyLocation(initialLocation, false);
updateShinjukuVision(0, 0);

// =========================================================================
// メインアニメーションループ（Zero-Allocation最適化）
// =========================================================================
const clock = new THREE.Clock();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const eqBars = document.querySelectorAll('.eq-bar');
const perfBadge = document.getElementById('perf-badge');
const actualSpeedReadouts = document.querySelectorAll('.actual-speed-readout');
const drivingModeReadouts = document.querySelectorAll('.driving-mode-readout');
const drivingModeLabels = { cruise: '左車線巡航', passing: '追越加速', returning: '左車線へ復帰', following: '前車に追従' };
let lastSpeedTime = 0;
let lastShownSpeed = -1;
let lastDrivingMode = '';
const lapReadout = document.getElementById('lap-readout');
const lapPctReadout = document.getElementById('lap-pct-readout');

let fpsFrames = 0;
let lastShinjukuSection = null;
let lastTunnelShake = 0;
let lastFpsTime = performance.now();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  const speedMps = updatePlayerDriving(dt);
  const dz = speedMps * dt;
  const now = performance.now();
  updateRenderQuality(now, state.isReady && state.isStarted && !state.isSwitchingLocation);
  if (now - lastSpeedTime >= 100) {
    const shownSpeed = Math.round(speedMps / CONFIG.WORLD_SPEED_PER_KMH);
    if (shownSpeed !== lastShownSpeed) {
      for (let i = 0; i < actualSpeedReadouts.length; i++) actualSpeedReadouts[i].textContent = String(shownSpeed);
      lastShownSpeed = shownSpeed;
    }
    if (state.drivingMode !== lastDrivingMode) {
      for (let i = 0; i < drivingModeReadouts.length; i++) drivingModeReadouts[i].textContent = drivingModeLabels[state.drivingMode];
      lastDrivingMode = state.drivingMode;
    }
    lastSpeedTime = now;
  }

  // 1. 周回サーキット進行＆空間曲率（カーブ＆起伏）更新
  const lapLength = getLapDistance(state.location);
  state.lapDistance += dz;
  if (state.lapDistance >= lapLength) {
    state.lapDistance -= lapLength;
    state.lapCount++;
  }
  const lapProgress = state.lapDistance / lapLength;
  const targetCurve = computeCourseCurvature(lapProgress, state.location);
  state.courseCurveX += (targetCurve.curveX - state.courseCurveX) * Math.min(1, dt * 2.2);
  state.courseSlopeY += (targetCurve.slopeY - state.courseSlopeY) * Math.min(1, dt * 2.2);
  courseUniforms.uCurveX.value = state.courseCurveX;
  courseUniforms.uSlopeY.value = state.courseSlopeY;

  // 区間ごとの空気の色と、新宿の区間タイトル（他のエリアは各エリアの更新で出す）
  const sectionKey = state.location === 'shinjuku' ? shinjukuSectionAt(state.lapDistance).key
    : state.location === 'bayshore' ? BAYSHORE_SECTIONS[bayshoreSectionIndexAt(state.lapDistance)].key : null;
  updateDistrictGrade(dt, state.location, sectionKey);
  if (state.location === 'shinjuku') {
    if (lastShinjukuSection !== null && sectionKey !== lastShinjukuSection && state.isStarted) {
      const sec = shinjukuSectionAt(state.lapDistance);
      showDistrictTitle('shinjuku', sec.label, sec.name);
    }
    lastShinjukuSection = sectionKey;
  } else lastShinjukuSection = null;

  retroSun.position.x = (state.celestialBaseX || 0) + state.courseCurveX * 42000;
  retroSun.position.y = (state.celestialBaseY || 120) + state.courseSlopeY * 22000;

  // FPS＆LAP表示
  fpsFrames++;
  if (now - lastFpsTime >= 1000) {
    if (perfBadge) perfBadge.textContent = `${fpsFrames} FPS · ${renderer.info.render.calls} CALLS`;
    if (lapReadout) lapReadout.textContent = `LAP ${state.lapCount}`;
    if (lapPctReadout) {
      const pct = Math.floor(lapProgress * 100);
      lapPctReadout.textContent = state.location === 'bayshore'
        ? `${pct}% · ${getBayshoreSectionLabel()}`
        : state.location === 'atami'
          ? `${pct}% · ${getAtamiSectionLabel()}`
          : state.location === 'sapporo'
            ? `${pct}% · ${getSapporoSectionLabel()}`
            : `${pct}% · ${shinjukuSectionAt(state.lapDistance).label}`;
    }
    fpsFrames = 0;
    lastFpsTime = now;
  }

  // 2. リアルFMラジオ音声解析＆EQ＆ブルーム連動
  let beat = 0;
  if (state.isRadioPlaying && radioState.corsConnected && radioState.analyser && radioState.freqData) {
    radioState.analyser.getByteFrequencyData(radioState.freqData);
    let low = 0;
    for (let i = 0; i < 8; i++) low += radioState.freqData[i];
    beat = Math.min(1, (low / (8 * 255)) * 1.45);
    for (let i = 0; i < eqBars.length; i++) {
      const v = radioState.freqData[i * 4 + 1] / 255;
      eqBars[i].style.height = `${Math.max(18, Math.floor(v * 100))}%`;
    }
  } else if (state.isRadioPlaying) {
    beat = 0.25 + 0.2 * Math.abs(Math.sin(elapsed * 4.2));
    for (let i = 0; i < eqBars.length; i++) {
      const v = 0.28 + 0.65 * Math.abs(Math.sin(elapsed * (5.2 + i * 1.1) + i));
      eqBars[i].style.height = `${Math.floor(v * 100)}%`;
    }
  } else {
    for (let i = 0; i < eqBars.length; i++) eqBars[i].style.height = '22%';
  }
  state.beatEnergy += (beat - state.beatEnergy) * Math.min(1, dt * 10);

  if (chromaEffect) {
    if (state.screenFilter === 'tokyo_static') {
      // デフォルトの見た目は従来のビート連動量を維持。
      const cOff = 0.00045 + state.beatEnergy * 0.00055;
      chromaEffect.offset.set(cOff, cOff * 0.5);
    } else {
      const filter = FILTER_CONFIG[state.screenFilter] || FILTER_CONFIG.none;
      const gain = 1 + state.beatEnergy * 0.25;
      chromaEffect.offset.set(filter.chromaOffset[0] * gain, filter.chromaOffset[1] * gain);
    }
  }

  // 3. 自車の横移動（判断・追従速度はフレーム冒頭で更新）
  const playerZ = 5.2;

  // 道路テクスチャ1タイル = 580m / repeat12 ≈ 48.3m
  roadTexture.offset.y += dz * 0.0207;
  if (waterPlane.visible) updateWater(elapsed);
  // 車線変更：ウインカーを先に出し（約0.6秒）、ハンドル操作（目標の平滑化）に
  // 臨界減衰ばねで追従させる。動き出し・収まりとも滑らかなS字で約2秒かけて移る。
  state.laneSignalLead = Math.max(0, state.laneSignalLead - dt);
  if (state.laneSignalLead === 0) {
    state.carSteerX += (CONFIG.LANE_X[state.laneIndex] - state.carSteerX) * Math.min(1, dt * 3);
  }
  const LANE_OMEGA = 3;
  state.carAX = LANE_OMEGA * LANE_OMEGA * (state.carSteerX - state.carX) - 2 * LANE_OMEGA * state.carVX;
  state.carVX += state.carAX * dt;
  state.carX += state.carVX * dt;
  const curveBankRoll = -state.courseCurveX * 95;
  state.carRoll += (-state.carVX * 0.02 + curveBankRoll - state.carRoll) * Math.min(1, dt * 4.5);

  // 4. トラフィック車更新
  updateTraffic(dt, elapsed, speedMps, playerZ);

  // 航空障害灯の同調フラッシュ（1.2秒周期：0.75秒点灯 / 0.45秒消灯残光・Zero-Allocation一括更新）
  const beaconCycle = elapsed % 1.2;
  const beaconIntensity = beaconCycle < 0.75 ? 3.4 : 0.18;
  aviationBeaconMat.color.setRGB(1.0 * beaconIntensity, 0.08 * beaconIntensity, 0.12 * beaconIntensity);

  // 看板外枠チェイスネオンのZero-Allocation巡回更新（約0.14秒ごとに1ステップシフト）
  const chaseStep = Math.floor(elapsed * 7.2) % 4;
  const chaseColors = [0xff1866, 0x00e5ff, 0xffcc00, 0x05ffa1];
  for (let c = 0; c < 4; c++) {
    const activeIdx = (c + chaseStep) % 4;
    const mult = activeIdx === 0 ? 3.6 : (activeIdx === 1 ? 1.8 : 0.45);
    const hex = chaseColors[c];
    const r = ((hex >> 16) & 255) / 255;
    const g = ((hex >> 8) & 255) / 255;
    const b = (hex & 255) / 255;
    rooftopChaseMats[c].color.setRGB(r * mult, g * mult, b * mult);
  }

  // 窓の明かりがときどき点いたり消えたりする（テクスチャ更新はモバイルでは控えめに）
  if (!MOODS[state.mood].daylight) updateWindowLife(elapsed, isMobileDevice ? 1.2 : 0.4);

  // 5. ロケーション別オブジェクト更新
  const tunnelP = getTunnelProgress();
  if (state.location === 'bayshore') {
    updateBayshore(dt, elapsed, dz);
    // 東京港トンネル：V字の下り区間は水面を隠す（雨・ラジオはエリア共通で下で処理）
    waterPlane.visible = !(tunnelP >= 0 && tunnelP < 0.6);
  } else if (state.location === 'atami') {
    updateAtami(dt, elapsed, dz);
  } else if (state.location === 'sapporo') {
    updateSapporo(dt, elapsed, dz);
  } else {
    updateShinjuku(dt, elapsed, dz, state.beatEnergy, now);
  }

  // 6. 航空機・雨・雪
  const inTunnel = tunnelP >= 0;
  rainSystem.visible = MOODS[state.mood].showRain && !inTunnel;
  snowSystem.visible = !!MOODS[state.mood].showSnow && !inTunnel;
  setRadioMuffle(inTunnel ? Math.min(1, tunnelP * 12, (1 - tunnelP) * 12) * 0.85 : 0);
  updateEvents(dt, elapsed, dz);

  // 7. カメラ追従（カーブ先読み＆バンク角連動＆スマホ画角最適化）
  // 前フレームのトンネル振動を戻してから追従計算
  camera.position.y -= lastTunnelShake;
  if (!state.isStarted && !state.isDragging) {
    state.orbitYaw += dt * 0.045;
  }

  const aheadCurveShift = state.courseCurveX * 2200;
  const aheadSlopeShift = state.courseSlopeY * 1400;
  const aspect = window.innerWidth / window.innerHeight;
  // PC横画面（aspect >= 1.0）では従来の完全等倍（1.0）、スマホ縦画面のみ適正スケール（最大1.18倍）
  const distScale = aspect < 1.0 ? 1.0 + (1.0 - aspect) * 0.32 : 1.0;

  if (isCockpit()) {
    // 運転席視点：視点ドラッグは無効、右ハンドルの運転席目線に固定
    placeCockpitCamera(dt, elapsed, playerZ, aheadCurveShift, aheadSlopeShift);
  } else if (state.cameraMode === 'highway') {
    const r = 11.2 * distScale;
    _camTargetPos.set(
      state.carX * 0.72 + Math.sin(state.orbitYaw) * r,
      2.7 + state.orbitPitch * 5.0,
      playerZ + Math.cos(state.orbitYaw) * r
    );
    _camLookAt.set(state.carX * 0.55 + aheadCurveShift, 2.2 + aheadSlopeShift, -36);
  } else if (state.cameraMode === 'aerial') {
    const r = 34 * distScale;
    _camTargetPos.set(
      Math.sin(state.orbitYaw + 0.32) * r,
      (24 + state.orbitPitch * 10) * distScale,
      playerZ + Math.cos(state.orbitYaw + 0.32) * r
    );
    _camLookAt.set(aheadCurveShift * 1.2, 2 + aheadSlopeShift, -48);
  } else {
    _camTargetPos.set(
      state.carX + 7.5 + Math.sin(state.orbitYaw) * 5,
      2.6 + state.orbitPitch * 4,
      playerZ + (5.2 + Math.cos(state.orbitYaw) * 3) * distScale
    );
    _camLookAt.set(state.carX + aheadCurveShift * 0.5, 2.2 + aheadSlopeShift * 0.5, -18);
  }

  if (!isCockpit()) {
    leaveCockpit(computeOptimalFov(aspect));
    camera.position.lerp(_camTargetPos, Math.min(1, dt * 6.5));
    camera.lookAt(_camLookAt);
    // 俯瞰（aerial）時は車線変更でカメラが揺れないようロール加算を排除
    if (state.cameraMode !== 'aerial') {
      camera.rotation.z += state.carRoll * 0.45;
    }
  }

  // トンネル走行演出（画面の滲み・照明通過・ライティング・反響音・継ぎ目の振動）
  lastTunnelShake = updateTunnelFx(dt, elapsed);
  camera.position.y += lastTunnelShake;

  // 濡れた路面の光（カメラ位置が決まってから並べる）
  updateRoadGlow(camera);

  // 運転席の計器・オーディオ・ルームミラー
  updateCockpit(dt, elapsed, dz, playerZ);
  renderCockpitMirror(playerZ);

  // 8. 描画
  renderFrame(dt, state.screenFilter, !!MOODS[state.mood].daylight);
  requestAnimationFrame(animate);
}

let renderStartPromise = null;
export function startRendering() {
  if (!renderStartPromise) renderStartPromise = prepareRendering();
  return renderStartPromise;
}

async function prepareRendering() {
  // 初回シェーダー生成と実際の描画が終わるまではロード画面で覆う。
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  await prepareGraphics();
  clock.start();
  animate();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  state.isReady = true;
}
