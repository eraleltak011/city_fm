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
  bloomEffect,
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
import { updateTraffic } from './traffic.js';
import { rainSystem, updateEvents } from './events.js';
import { radioState } from './radio.js';
import {
  initControls,
  applyMood,
  applyLocation
} from './controls.js';

// 空間曲率シェーダーの注入
applyWorldCurvature(
  scene,
  [skyDome, starField, retroSun, waterPlane, rainSystem],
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
const eqBars = document.querySelectorAll('#mini-eq .eq-bar');
const perfBadge = document.getElementById('perf-badge');
const lapReadout = document.getElementById('lap-readout');
const lapPctReadout = document.getElementById('lap-pct-readout');
const speedMobileLabel = document.getElementById('speed-mobile-label');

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
    showToast(`🏁 LAP ${state.lapCount} 突入！`);
    if (speedMobileLabel) speedMobileLabel.textContent = `${state.speedKmh} · L${state.lapCount}`;
  }
  const lapProgress = state.lapDistance / CONFIG.LAP_DISTANCE;
  const targetCurve = computeCourseCurvature(lapProgress, state.location);
  state.courseCurveX += (targetCurve.curveX - state.courseCurveX) * Math.min(1, dt * 2.2);
  state.courseSlopeY += (targetCurve.slopeY - state.courseSlopeY) * Math.min(1, dt * 2.2);
  courseUniforms.uCurveX.value = state.courseCurveX;
  courseUniforms.uSlopeY.value = state.courseSlopeY;

  retroSun.position.x = state.courseCurveX * 42000;
  retroSun.position.y = 64 + state.courseSlopeY * 22000;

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

  if (bloomEffect && state.bloomLevel > 0) {
    const base = state.bloomLevel === 2 ? 1.05 : 0.52;
    bloomEffect.intensity = (base + state.beatEnergy * 0.32) * MOODS[state.mood].bloomBoost;
  }
  if (chromaEffect) {
    const cOff = 0.00045 + state.beatEnergy * 0.00055;
    chromaEffect.offset.set(cOff, cOff * 0.5);
  }

  // 3. 道路テクスチャスクロール＆自車レーン＆ロール
  roadTexture.offset.y += dz * 0.0415;
  if (state.autoEvadeCooldown > 0) state.autoEvadeCooldown -= dt;
  const targetX = CONFIG.LANE_X[state.laneIndex];
  const dxCar = targetX - state.carX;
  state.carX += dxCar * Math.min(1, dt * 7.2);
  const curveBankRoll = -state.courseCurveX * 95;
  state.carRoll += (-dxCar * 0.045 + curveBankRoll - state.carRoll) * Math.min(1, dt * 8.5);

  // 4. トラフィック車更新（ウインカー譲り＆自動回避）
  const playerZ = 5.2;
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

  // 7. カメラ追従（カーブ先読み＆バンク角連動）
  const aheadCurveShift = state.courseCurveX * 2200;
  const aheadSlopeShift = state.courseSlopeY * 1400;
  if (state.cameraMode === 'highway') {
    const r = 11.2;
    _camTargetPos.set(
      state.carX * 0.72 + Math.sin(state.orbitYaw) * r,
      3.9 + state.orbitPitch * 5.5,
      playerZ + Math.cos(state.orbitYaw) * r
    );
    _camLookAt.set(state.carX * 0.55 + aheadCurveShift, 2.8 + aheadSlopeShift, -36);
  } else if (state.cameraMode === 'aerial') {
    const r = 34;
    _camTargetPos.set(
      Math.sin(state.orbitYaw + 0.32) * r,
      24 + state.orbitPitch * 10,
      playerZ + Math.cos(state.orbitYaw + 0.32) * r
    );
    _camLookAt.set(aheadCurveShift * 1.2, 2 + aheadSlopeShift, -48);
  } else {
    _camTargetPos.set(
      state.carX + 7.5 + Math.sin(state.orbitYaw) * 5,
      2.6 + state.orbitPitch * 4,
      playerZ + 5.2 + Math.cos(state.orbitYaw) * 3
    );
    _camLookAt.set(state.carX + aheadCurveShift * 0.5, 2.2 + aheadSlopeShift * 0.5, -18);
  }

  camera.position.lerp(_camTargetPos, Math.min(1, dt * 6.5));
  camera.lookAt(_camLookAt);
  camera.rotation.z += state.carRoll * 0.45;

  // 8. 描画
  if (usePostProcessing && composer) {
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }
}

animate();
