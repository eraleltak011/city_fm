// =========================================================================
// アプリケーションエントリーポイント & メインアニメーションループ
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS, getLapDistance, isMobileDevice } from './config.js';
import { FILTER_CONFIG } from './filters.js';
import { state } from './state.js';
import {
  renderer,
  scene,
  camera,
  chromaEffect,
  renderFrame, updateRenderQuality, prepareGraphics, loadEnvironmentAssets, updateSceneMatrices, prewarmObjects,
  computeOptimalFov
} from './graphics.js';
import { advanceCourse, CruiseLoop } from './session.js';
import {
  courseUniforms,
  computeCourseCurvature,
  applyWorldCurvature,
  setSlopeFade
} from './curvature.js';
import { signalMats, aviationBeaconMat, rooftopChaseMats, updateWindowLife } from './materials.js';
import {
  skyDome,
  updateSky,
  starField,
  retroSun,
  waterPlane,
  roadTexture,
  updateWater
} from './environment.js';
import { cities, ensureCity, isCityKey, setCitySetup, setCityTeardown } from './cities.js';
import { updateDistrictGrade } from './districtGrade.js';
import { updateTraffic, updatePlayerDriving } from './traffic.js';
import { rainSystem, snowSystem, updateEvents } from './events.js';
import { setRadioMuffle, radioState } from './radio.js';
import { updateTunnelFx, getTunnelProgress } from './tunnelFx.js';
import { updateRoadGlow } from './roadGlow.js';
import { updateFarTraffic } from './farTraffic.js';
import { updateCarGlow } from './carGlow.js';
import { trafficCars } from './vehicles.js';
import { loadSurfaceTextures, scrollRoadDetail } from './surfaceTextures.js';
import { updateFarCity } from './farCity.js';
import { updateRoadStuds } from './roadStuds.js';
import {
  initCockpit,
  isCockpit,
  placeCockpitCamera,
  updateCockpit,
  renderCockpitMirror,
  leaveCockpit
} from './cockpit.js';
import { initControls } from './controls.js';
import { initPerfMeter, tickPerfMeter, resetPerfMeter } from './perfMeter.js';
import { applyMood, applyLocation } from './sceneSettings.js';
import { applyMassShadeTo } from './materials/massShade.js';

// 空間曲率シェーダーの注入（街を作るたびに、増えた材質へ掛ける。済んだ材質は飛ばされる）
const curveExcludes = [skyDome, starField, retroSun, waterPlane, rainSystem, snowSystem];
function curveScene() {
  applyWorldCurvature(scene, curveExcludes, Object.values(signalMats));
}

// 街は選んだものだけ作る（js/cities.js）。作った街には、建物の量感（接地の暗がり・高さの
// グラデーション・夜の照り返し・汚れ筋）を曲率より先に差し込み、曲げない物を除外リストへ足す
setCitySetup((city) => {
  applyMassShadeTo(city.group);
  if (city.moonRoad) curveExcludes.push(city.moonRoad);
  if (city.noCurveMeshes) curveExcludes.push(...city.noCurveMeshes);
  curveScene();
});
setCityTeardown((city) => {
  for (let i = curveExcludes.length - 1; i >= 0; i--) {
    const o = curveExcludes[i];
    if (o === city.moonRoad || (city.noCurveMeshes && city.noCurveMeshes.includes(o))) curveExcludes.splice(i, 1);
  }
});
const launchArea = new URLSearchParams(window.location.search).get('area');
const initialLocation = isCityKey(launchArea) ? launchArea : 'bayshore';
ensureCity(initialLocation); // state.location は applyLocation で切り替える（札幌・熱海の入場時のムードのため）
curveScene();

// 運転席リグ（曲率シェーダー注入の後にカメラごとシーンへ追加し、車内パーツは曲げない）
initCockpit();

// UIコントロール・イベント初期化
export const startCruise = initControls();

// 初期状態適用
applyMood('midnight');
applyLocation(initialLocation, false);

// =========================================================================
// メインアニメーションループ（Zero-Allocation最適化）
// =========================================================================
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const eqBars = document.querySelectorAll('.eq-bar');
const actualSpeedReadouts = document.querySelectorAll('.actual-speed-readout');
const drivingModeReadouts = document.querySelectorAll('.driving-mode-readout');
const drivingModeLabels = { cruise: '左車線巡航', passing: '追越加速', returning: '左車線へ復帰', following: '前車に追従' };
const chaseColors = [0xff1866, 0x00e5ff, 0xffcc00, 0x05ffa1];
let lastSpeedTime = 0;
let lastShownSpeed = -1;
let lastDrivingMode = '';

let lastTunnelShake = 0;

function animate(dt, elapsed, now) {
  const speedMps = updatePlayerDriving(dt);
  const dz = speedMps * dt;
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
  advanceCourse(state, dz, lapLength);
  const lapProgress = state.lapDistance / lapLength;
  const targetCurve = computeCourseCurvature(lapProgress, state.location);
  state.courseCurveX += (targetCurve.curveX - state.courseCurveX) * Math.min(1, dt * 2.2);
  state.courseSlopeY += (targetCurve.slopeY - state.courseSlopeY) * Math.min(1, dt * 2.2);
  courseUniforms.uCurveX.value = state.courseCurveX;
  courseUniforms.uSlopeY.value = state.courseSlopeY;
  setSlopeFade(state.location); // お台場は沖ほど起伏を弱める

  // 区間ごとの空気の色（区間タイトルは各街の更新で出す）
  const city = cities[state.location];
  updateDistrictGrade(dt, state.location, city.sectionKey ? city.sectionKey(state.lapDistance) : null);

  retroSun.position.x = (state.celestialBaseX || 0) + state.courseCurveX * 42000;
  retroSun.position.y = (state.celestialBaseY || 120) + state.courseSlopeY * 22000;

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
  roadTexture.offset.y = (roadTexture.offset.y + dz * 0.0207) % 1;
  scrollRoadDetail(dz);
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
  updateCarGlow(trafficCars);

  // 航空障害灯の同調フラッシュ（1.2秒周期：0.75秒点灯 / 0.45秒消灯残光・Zero-Allocation一括更新）
  const beaconCycle = elapsed % 1.2;
  const beaconIntensity = beaconCycle < 0.75 ? 3.4 : 0.18;
  aviationBeaconMat.color.setRGB(1.0 * beaconIntensity, 0.08 * beaconIntensity, 0.12 * beaconIntensity);

  // 看板外枠チェイスネオンのZero-Allocation巡回更新（約0.14秒ごとに1ステップシフト）
  const chaseStep = Math.floor(elapsed * 7.2) % 4;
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
  city.update(dt, elapsed, dz, state.beatEnergy, now);
  // 夜景の共通部品（遠くの車の光・遠景のビル群・道路の反射物）。街ごとの設定は city の farTraffic など
  updateFarTraffic(dt, dz, city);
  updateFarCity(dt, elapsed, dz, city);
  updateRoadStuds(dz, city);

  // 6. 航空機・雨・雪
  const tunnelP = getTunnelProgress();
  const inTunnel = tunnelP >= 0;
  rainSystem.visible = MOODS[state.mood].showRain && !inTunnel;
  snowSystem.visible = !!MOODS[state.mood].showSnow && !inTunnel;
  setRadioMuffle(inTunnel ? Math.min(1, tunnelP * 12, (1 - tunnelP) * 12) * 0.85 : 0);
  updateEvents(dt, elapsed, dz);
  updateSky(dt);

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
  updateSceneMatrices(); // 描画（ルームミラー・本描画）の前に1回だけ
  renderCockpitMirror(playerZ);

  // 8. 描画
  renderFrame(dt, state.screenFilter, !!MOODS[state.mood].daylight);
  tickPerfMeter(now); // 性能表示（表示中だけ。周回数・周回履歴は記録しない）
}

const cruiseLoop = new CruiseLoop(animate);
let renderingStarted = false;
function syncRenderVisibility() {
  if (!renderingStarted) return;
  if (document.hidden) {
    cruiseLoop.stop();
    state.isDragging = false;
    document.body.classList.remove('dragging-camera');
  } else {
    resetPerfMeter();
    cruiseLoop.start();
  }
}
document.addEventListener('visibilitychange', syncRenderVisibility);

let renderStartPromise = null;
export function startRendering() {
  if (!renderStartPromise) renderStartPromise = prepareRendering();
  return renderStartPromise;
}

async function prepareRendering() {
  // 初回シェーダー生成と実際の描画が終わるまではロード画面で覆う。
  // 夜景HDRI（環境マップ）と路面・壁の実写テクスチャを先に読む。読めなくても手描きのまま続ける。
  await Promise.all([loadEnvironmentAssets(), loadSurfaceTextures()]);
  scene.updateMatrixWorld(true);
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  // 隠れている物・画面外の物も、シェーダーとGPUへの転送をロード中に済ませる（1周目の引っかかり対策）
  const startCity = cities[state.location];
  prewarmObjects([scene], [...Object.values(signalMats), ...(startCity?.warmMaterials ?? [])], startCity?.warmTextures);
  await prepareGraphics();
  renderingStarted = true;
  syncRenderVisibility();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  state.isReady = true;
}
