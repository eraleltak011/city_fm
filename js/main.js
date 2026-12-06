// =========================================================================
// アプリケーションエントリーポイント & メインアニメーションループ
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS, getLapDistance } from './config.js';
import { state, showToast } from './state.js';
import {
  renderer,
  scene,
  camera,
  composer,
  chromaEffect,
  usePostProcessing,
  computeOptimalFov
} from './graphics.js';
import {
  courseUniforms,
  computeCourseCurvature,
  applyWorldCurvature
} from './curvature.js';
import { signalMats, aviationBeaconMat, rooftopChaseMats } from './materials.js';
import {
  skyDome,
  starField,
  retroSun,
  waterPlane,
  roadTexture,
  updateWater
} from './environment.js';
import { updateBayshore, getBayshoreSectionLabel } from './bayshore.js';
import { updateShinjuku, updateShinjukuVision } from './shinjuku.js';
import { updateAtami, getAtamiSectionLabel, atamiMoonRoad } from './atami.js';
import { updateSapporo, getSapporoSectionLabel } from './sapporo.js';
import { updateTraffic, trafficCars } from './traffic.js';
import { rainSystem, snowSystem, updateEvents } from './events.js';
import { skylineNoCurveMeshes } from './bayshoreSkyline.js';
import { setRadioMuffle } from './radio.js';
import { updateTunnelFx, getTunnelProgress } from './tunnelFx.js';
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
initControls();

// 初期状態適用
applyMood('midnight');
applyLocation('bayshore', false);
updateShinjukuVision(0, 0);

// =========================================================================
// メインアニメーションループ（Zero-Allocation最適化）
// =========================================================================
const clock = new THREE.Clock();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const eqBars = document.querySelectorAll('.eq-bar');
const perfBadge = document.getElementById('perf-badge');
const lapReadout = document.getElementById('lap-readout');
const lapPctReadout = document.getElementById('lap-pct-readout');

let fpsFrames = 0;
let lastTunnelShake = 0;
let lastFpsTime = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  const speedMps = state.speedKmh * 0.42;
  const dz = speedMps * dt;
  const now = performance.now();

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
            : `${pct}% LOOP`;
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
    const cOff = 0.00045 + state.beatEnergy * 0.00055;
    chromaEffect.offset.set(cOff, cOff * 0.5);
  }

  // 3. 自車走行レーン（日本規格：自車が能動的に前方の他車を避けて車線変更・追越）
  const playerZ = 5.2;

  // 自車線（現在のstate.laneIndex）の前方にいる車を探す
  let carAheadCurrentLane = null;
  let minAheadDist = 999;
  for (let i = 0; i < trafficCars.length; i++) {
    const car = trafficCars[i];
    if (car.userData.isOncoming) continue;
    if (car.userData.laneIdx === state.laneIndex || car.userData.targetLaneIdx === state.laneIndex) {
      const dz = playerZ - car.position.z;
      if (dz > 2 && dz < minAheadDist) {
        minAheadDist = dz;
        carAheadCurrentLane = car;
      }
    }
  }

  if (state.laneIndex === 0) {
    // 左側走行車線（レーン0）を走行中：前方に車（距離46m以内）がいる場合、自車が右側ファストレーン（レーン1）へ車線変更！
    if (carAheadCurrentLane && minAheadDist < 46) {
      let lane1Safe = true;
      for (let i = 0; i < trafficCars.length; i++) {
        const car = trafficCars[i];
        if (car.userData.isOncoming) continue;
        if (car.userData.laneIdx === 1 || car.userData.targetLaneIdx === 1) {
          if (Math.abs(playerZ - car.position.z) < 24) {
            lane1Safe = false;
            break;
          }
        }
      }
      if (lane1Safe) {
        state.laneIndex = 1;
      }
    }
  } else if (state.laneIndex === 1) {
    // ファストレーン（レーン1）で追越中：左側走行車線（レーン0）がクリアなら左車線へ復帰
    let hasCarNearLane0 = false;
    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (car.userData.isOncoming) continue;
      if (car.userData.laneIdx === 0 || car.userData.targetLaneIdx === 0) {
        const dz = playerZ - car.position.z;
        if (dz > -12 && dz < 22) {
          hasCarNearLane0 = true;
          break;
        }
      }
    }

    if (!hasCarNearLane0) {
      state.laneIndex = 0;
    } else if (carAheadCurrentLane && minAheadDist < 40) {
      // ファストレーン前方にも車がいる場合、左車線が空いていれば左へ避ける
      let lane0Safe = true;
      for (let i = 0; i < trafficCars.length; i++) {
        const car = trafficCars[i];
        if (car.userData.isOncoming) continue;
        if (car.userData.laneIdx === 0 || car.userData.targetLaneIdx === 0) {
          if (Math.abs(playerZ - car.position.z) < 22) {
            lane0Safe = false;
            break;
          }
        }
      }
      if (lane0Safe) {
        state.laneIndex = 0;
      }
    }
  }

  // 道路テクスチャ1タイル = 580m / repeat12 ≈ 48.3m
  roadTexture.offset.y += dz * 0.0207;
  if (waterPlane.visible) updateWater(elapsed);
  if (state.autoEvadeCooldown > 0) state.autoEvadeCooldown -= dt;
  const targetX = CONFIG.LANE_X[state.laneIndex];
  const dxCar = targetX - state.carX;
  state.carX += dxCar * Math.min(1, dt * 1.85); // 緩やかで自然な車線変更（約2秒かけて移行）
  const curveBankRoll = -state.courseCurveX * 95;
  state.carRoll += (-dxCar * 0.02 + curveBankRoll - state.carRoll) * Math.min(1, dt * 4.5);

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

  // 6. ランダムヘリ＆航空機＆雨＆花火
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

  // 運転席の計器・オーディオ・ルームミラー
  updateCockpit(dt, elapsed, dz, playerZ);
  renderCockpitMirror(playerZ);

  // 8. 描画
  if (usePostProcessing && composer) {
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }
}

animate();
