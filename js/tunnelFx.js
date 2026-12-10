// =========================================================================
// トンネル走行演出（エリア共通：お台場の東京港トンネル、熱海の錦ヶ浦トンネル など）
//   各エリアは registerTunnel(locKey, start, end, lampSpacing) で周回位置を登録する
//   ・坑口が近づくとナトリウム灯のオレンジが画面に滲み始める
//   ・突入時はオレンジのフラッシュ → 目が慣れて落ち着く
//   ・頭上を通過する照明の光がリズミカルに画面を流れる（ドライブ／運転席視点）
//   ・夜のトンネル出口は外が暗く、一瞬視界が沈んでから戻る
//   ・車体・路面のライティングをナトリウム色へ寄せ、照明の通過に合わせて明滅
//   ・トンネル特有の「ゴォー」という反響ロードノイズ
//   ・継ぎ目を越える微振動
// =========================================================================

import * as THREE from 'three';
import { CONFIG, MOODS, getLapDistance } from './config.js';
import { state } from './state.js';
import { hemiLight, keyLight } from './graphics.js';

// --- トンネル登録 ----------------------------------------------------------
const tunnels = {};
export function registerTunnel(locKey, start, end, lampSpacing = 5) {
  (tunnels[locKey] || (tunnels[locKey] = [])).push({ start, end, lampSpacing });
}

// 捨てた街のトンネルを外す（作り直すと registerTunnel がもう一度登録するため）
export function clearTunnels(locKey) {
  delete tunnels[locKey];
}

function lapD() {
  const lap = getLapDistance(state.location);
  const d = state.lapDistance % lap;
  return d < 0 ? d + lap : d;
}

// 現在エリアで、トンネル内なら 0〜1 の進行度、外なら -1
export function getTunnelProgress() {
  const list = tunnels[state.location];
  if (!list) return -1;
  const d = lapD();
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (d >= t.start && d <= t.end) return (d - t.start) / (t.end - t.start);
  }
  return -1;
}

// 現在いる（または60m以内に近づいている）トンネル
function nearestTunnel(d) {
  const list = tunnels[state.location];
  if (!list) return null;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (d >= t.start - 60 && d <= t.end) return t;
  }
  return null;
}

// --- 画面オーバーレイ（不透明度と transform だけを毎フレーム更新） ---------
function makeLayer(css) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;will-change:opacity,transform;' + css;
  return el;
}
const washLayer = makeLayer(
  'background:radial-gradient(ellipse at 50% 35%, rgba(255,170,70,0.42) 0%, rgba(255,120,30,0.22) 55%, rgba(60,20,0,0.45) 100%);mix-blend-mode:screen;'
);
const sweepWrap = makeLayer('overflow:hidden;opacity:1;');
const sweepBand = document.createElement('div');
sweepBand.style.cssText =
  'position:absolute;left:0;right:0;top:0;height:38%;opacity:0;will-change:transform,opacity;mix-blend-mode:screen;' +
  'background:linear-gradient(180deg, rgba(255,190,110,0) 0%, rgba(255,175,90,0.30) 45%, rgba(255,150,60,0.12) 70%, rgba(255,150,60,0) 100%);';
sweepWrap.appendChild(sweepBand);
const darkLayer = makeLayer('background:radial-gradient(ellipse at center, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.85) 100%);');

const canvasEl = document.getElementById('city-canvas');
if (canvasEl && canvasEl.parentNode) {
  canvasEl.after(washLayer, sweepWrap, darkLayer);
}

// --- 反響ロードノイズ（最初のユーザー操作で AudioContext を用意） ---------
let audioCtx = null;
let roarGain = null;
let lastRoar = -1;
function initAudio() {
  if (audioCtx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    audioCtx = new AC();
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // ブラウンノイズ（低域の「ゴォー」）
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.2;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const peak = audioCtx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 140;
    peak.gain.value = 6;
    roarGain = audioCtx.createGain();
    roarGain.gain.value = 0;
    src.connect(lp).connect(peak).connect(roarGain).connect(audioCtx.destination);
    src.start();
  } catch (_) {
    audioCtx = null;
  }
}
['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
  window.addEventListener(ev, initAudio, { once: true, passive: true });
});

function setRoar(v) {
  if (!audioCtx || !roarGain) return;
  const a = Math.round(v * 50) / 50;
  if (a === lastRoar) return;
  lastRoar = a;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  roarGain.gain.setTargetAtTime(a, audioCtx.currentTime, 0.18);
}

// --- 状態 ----------------------------------------------------------------
let wasInside = false;
let entryFlash = 0;
let exitDip = 0;
let inside = 0;      // 0〜1（坑口接近〜トンネル内のなじみ度）
let shake = 0;
let lastJoint = 0;
let jointKick = 0;
const _baseSky = new THREE.Color();
const _sodium = new THREE.Color(0xff9a3c);

function smooth01(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

// 毎フレーム呼ぶ。戻り値はカメラの上下揺れ量（m）
export function updateTunnelFx(dt, elapsed) {
  const d = lapD();
  const tun = nearestTunnel(d);
  const isInside = !!tun && d >= tun.start;

  // 坑口手前60mから滲み始める
  let target = 0;
  if (tun) target = isInside ? 1 : smooth01(1 - (tun.start - d) / 60) * 0.45;
  inside += (target - inside) * Math.min(1, dt * (target > inside ? 5 : 3));

  if (isInside && !wasInside) entryFlash = 1;
  if (!isInside && wasInside) exitDip = 1;
  wasInside = isInside;
  entryFlash = Math.max(0, entryFlash - dt * 0.9);
  exitDip = Math.max(0, exitDip - dt * 0.75);

  // 頭上の照明通過（入口80mは倍密度）
  const into = tun ? d - tun.start : 0;
  const baseSpacing = tun ? tun.lampSpacing : 5;
  const spacing = into < 80 ? baseSpacing / 2 : baseSpacing;
  const phase = isInside ? ((into % spacing) + spacing) % spacing / spacing : 0;
  const pulse = isInside ? Math.pow(Math.sin(phase * Math.PI), 6) : 0;

  const groundView = state.cameraMode !== 'aerial';
  washLayer.style.opacity = (inside * (0.55 + pulse * 0.12) + entryFlash * 0.55).toFixed(3);
  if (isInside && groundView && state.isStarted) {
    sweepBand.style.opacity = (0.85 * (1 - Math.abs(phase - 0.5) * 1.4)).toFixed(3);
    sweepBand.style.transform = `translate3d(0, ${(-40 + phase * 300).toFixed(1)}%, 0)`;
  } else {
    sweepBand.style.opacity = '0';
  }
  darkLayer.style.opacity = (Math.sin(Math.min(1, exitDip) * Math.PI * 0.5) * exitDip * 0.7).toFixed(3);

  // ライティングをナトリウム色へ（ムードの基準色からブレンド）
  const mood = MOODS[state.mood];
  _baseSky.setHex(mood.hemiSky);
  hemiLight.color.copy(_baseSky).lerp(_sodium, inside * 0.85);
  const ambient = mood.hemiIntensity ?? 1.0;
  hemiLight.intensity = ambient + inside * (1.5 + pulse * 0.45 - ambient);
  keyLight.intensity = mood.keyIntensity * (1 - inside * 0.65);

  // 反響ロードノイズ（速度に応じて少し強く）
  const actualKmh = state.actualSpeedMps === null ? state.speedKmh
    : state.actualSpeedMps / CONFIG.WORLD_SPEED_PER_KMH;
  const speedK = Math.min(1, actualKmh / 100);
  setRoar(state.isStarted ? inside * (0.05 + speedK * 0.07) + entryFlash * 0.04 : 0);

  // 継ぎ目（12mごと）の微振動＋常時の細かいロードノイズ振動
  if (isInside) {
    const joint = Math.floor(into / 12);
    if (joint !== lastJoint) { lastJoint = joint; jointKick = 1; }
  }
  jointKick = Math.max(0, jointKick - dt * 9);
  shake = isInside && groundView
    ? jointKick * 0.035 * Math.sin(jointKick * 18) + Math.sin(elapsed * 61) * 0.004 * inside
    : 0;
  return shake;
}
