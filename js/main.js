// =========================================================================
// アプリケーションエントリーポイント & メインアニメーションループ
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS } from './config.js';
import { state, showToast } from './state.js';
import {
  renderer,
  scene,
  camera,
  composer,
  chromaEffect,
  usePostProcessing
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
  roadTexture
} from './environment.js';
import { updateBayshore } from './bayshore.js';
import { updateShinjuku, updateShinjukuVision } from './shinjuku.js';
import { updateTraffic, trafficCars } from './traffic.js';
import { rainSystem, updateEvents } from './events.js';
import { radioState } from './radio.js';
import {
  initControls,
  applyMood,
  applyLocation
} from './controls.js';
import {
  cockpitGroup,
  buildCockpit,
  updateCockpit,
  updateCockpitLayout,
  renderCockpitMirrors,
  getCockpitFov
} from './cockpit.js';

// コックピット初期化＆カメラへマウント
buildCockpit(renderer);
camera.add(cockpitGroup);
scene.add(camera);
updateCockpitLayout(window.innerWidth / window.innerHeight);

// リサイズ時にコックピットレイアウトを更新
window.addEventListener('resize', () => {
  updateCockpitLayout(window.innerWidth / window.innerHeight);
});

// 空間曲率シェーダーの注入
applyWorldCurvature(
  scene,
  [skyDome, starField, retroSun, waterPlane, rainSystem, cockpitGroup],
  Object.values(signalMats)
);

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
let lastFpsTime = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  const speedMps = state.speedKmh * 0.42;
  const dz = speedMps * dt;
  const now = performance.now();

  // 1. 周回サーキット進行＆空間曲率（カーブ＆起伏）更新
  state.lapDistance += dz;
  if (state.lapDistance >= CONFIG.LAP_DISTANCE) {
    state.lapDistance -= CONFIG.LAP_DISTANCE;
    state.lapCount++;
  }
  const lapProgress = state.lapDistance / CONFIG.LAP_DISTANCE;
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
    if (lapPctReadout) lapPctReadout.textContent = `${Math.floor(lapProgress * 100)}% LOOP`;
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

  // 3. 自車走行レーン（日本規格：自車が能動的に前方の他車を避けて車線変更・スマート追越）
  const playerZ = 5.2;

  // 自車線（現在のstate.laneIndex）の前方にいる最も近い車を探す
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
    // 【走行車線（レーン0）走行中】
    // 前方に車（距離52m以内）を検知した場合、追越ファストレーン（レーン1）へ緩やかに車線変更！
    if (carAheadCurrentLane && minAheadDist < 52) {
      let lane1Safe = true;
      for (let i = 0; i < trafficCars.length; i++) {
        const car = trafficCars[i];
        if (car.userData.isOncoming) continue;
        if (car.userData.laneIdx === 1 || car.userData.targetLaneIdx === 1) {
          // ファストレーンの前後26mに他車がいなければ安全
          if (Math.abs(playerZ - car.position.z) < 26) {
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
    // 【ファストレーン（レーン1）で追越中】
    // 左車線（レーン0）の安全確認：
    // 1. 追い抜いた車を18m以上確実に引き離しているか（左サイドミラー・バックミラーでしっかり確認）
    // 2. 左車線の前方45m以内に別の低速車がいないか（連続している場合はそのままファストレーンでまとめて追越！）
    let lane0Clear = true;
    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (car.userData.isOncoming) continue;
      if (car.userData.laneIdx === 0 || car.userData.targetLaneIdx === 0) {
        const dz = playerZ - car.position.z;
        // dz: 自車基準の相対位置（dz > 0: 前方, dz < 0: 後方）
        // トラック・バス（type >= 4）は車体が10m以上あるため、後方26m以上確実に引き離すまで戻らない
        const isTruckOrBus = (car.userData.type >= 4);
        const rearSafetyMargin = isTruckOrBus ? -26 : -18;
        if (dz > rearSafetyMargin && dz < 45) {
          lane0Clear = false;
          break;
        }
      }
    }

    if (lane0Clear) {
      // 左車線が十分に開けていれば、優雅に左車線へ復帰
      state.laneIndex = 0;
    } else if (carAheadCurrentLane && minAheadDist < 38) {
      // ファストレーン前方にも低速車がいて詰まった場合、左車線の前後22mが空いていれば左へ避ける
      let lane0SafeToEvade = true;
      for (let i = 0; i < trafficCars.length; i++) {
        const car = trafficCars[i];
        if (car.userData.isOncoming) continue;
        if (car.userData.laneIdx === 0 || car.userData.targetLaneIdx === 0) {
          if (Math.abs(playerZ - car.position.z) < 22) {
            lane0SafeToEvade = false;
            break;
          }
        }
      }
      if (lane0SafeToEvade) {
        state.laneIndex = 0;
      }
    }
  }

  roadTexture.offset.y += dz * 0.0415;
  if (state.autoEvadeCooldown > 0) state.autoEvadeCooldown -= dt;
  const targetX = CONFIG.LANE_X[state.laneIndex];
  const dxCar = targetX - state.carX;
  state.carX += dxCar * Math.min(1, dt * 1.95); // 緩やかで上質なGTクルーズ車線変更
  const curveBankRoll = -state.courseCurveX * 95;
  state.carRoll += (-dxCar * 0.022 + curveBankRoll - state.carRoll) * Math.min(1, dt * 5.0);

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
  if (state.location === 'bayshore') {
    updateBayshore(dt, elapsed, dz);
  } else {
    updateShinjuku(dt, elapsed, dz, state.beatEnergy, now);
  }

  // 6. ランダムヘリ＆航空機＆雨＆花火
  updateEvents(dt, elapsed, dz);

  // 7. カメラ追従（カーブ先読み＆バンク角連動＆スマホ画角最適化）
  if (!state.isStarted && !state.isDragging) {
    state.orbitYaw += dt * 0.045;
  }

  const aheadCurveShift = state.courseCurveX * 2200;
  const aheadSlopeShift = state.courseSlopeY * 1400;
  const aspect = window.innerWidth / window.innerHeight;
  // PC横画面（aspect >= 1.0）では従来の完全等倍（1.0）、スマホ縦画面のみ適正スケール（最大1.18倍）
  const distScale = aspect < 1.0 ? 1.0 + (1.0 - aspect) * 0.32 : 1.0;

  // コックピット視点時は広角化して視界と3面ミラーをワイドに確保
  const targetFov = state.cameraMode === 'cockpit'
    ? getCockpitFov(aspect)
    : (aspect >= 1.0 ? 56 : 56 + Math.max(0, Math.min(1, (1.0 - aspect) / 0.55)) * 12);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.0);
    camera.updateProjectionMatrix();
  }

  if (state.cameraMode === 'cockpit') {
    // 🏁 運転席（右ハンドル自車位置・風景最大化・スマホ縦画面アダプティブ調整）
    const t = aspect < 1.0 ? Math.max(0, Math.min(1, (1.0 - aspect) / 0.55)) : 0;
    const eyeX = state.carX + (0.36 - t * 0.24); // PC: +0.36, スマホ: +0.12（正面センタリング）
    const eyeY = 1.20 + t * 0.04; // スマホでは前方の夜景と路面を見渡しやすくわずかに調整
    const eyeZ = playerZ + 0.05;
    _camTargetPos.set(eyeX, eyeY, eyeZ);

    const lookDist = 42;
    _camLookAt.set(
      eyeX + Math.sin(state.orbitYaw) * lookDist + aheadCurveShift,
      eyeY + Math.sin(state.orbitPitch) * (lookDist * 0.45) + aheadSlopeShift - t * 0.6,
      eyeZ - Math.cos(state.orbitYaw) * lookDist
    );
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

  const camLerp = state.cameraMode === 'cockpit' ? Math.min(1, dt * 22.0) : Math.min(1, dt * 6.5);
  camera.position.lerp(_camTargetPos, camLerp);
  camera.lookAt(_camLookAt);
  // 俯瞰（aerial）時は車線変更でカメラが揺れないようロール加算を排除
  if (state.cameraMode !== 'aerial') {
    camera.rotation.z += state.carRoll * (state.cameraMode === 'cockpit' ? 0.35 : 0.45);
  }

  // 8. コックピット更新＆ミラー反射レンダリング
  updateCockpit(dt, elapsed, speedMps, aspect);
  if (state.cameraMode === 'cockpit') {
    renderCockpitMirrors(renderer, scene);
  }

  // 9. 描画
  if (usePostProcessing && composer) {
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }
}

animate();
