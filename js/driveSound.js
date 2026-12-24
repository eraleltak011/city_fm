// 走行音（エンジン・路面・風・雨・ウインカーのリレー）。録音は使わず、その場で合成する。
//   ・大きさと音色は driveMix() が「速度・天気・視点・トンネル・ラジオ」だけから決める（音を鳴らさずに試験できる）
//   ・ラジオが鳴っている間は下げて、曲の後ろに回る
//   ・トンネルの反響は tunnelFx.js が別に鳴らすので、ここでは雨と風を止めるだけにする
//   ・雑音の種は固定（Math.random を使わない。検証ハーネスの乱数の並びを変えないため）

import { CONFIG } from './config.js';
import { state } from './state.js';
import { prefs, savePref } from './prefs.js';

export const DRIVE_SOUND_LEVELS = { off: 0, soft: 0.5, normal: 1 };

// 4速。各ギアの上限（km/h）と、上限での回転数。巡航（60km/h）は4速の低い回転に収まる
const GEARS = [18, 34, 52, 250];
const IDLE_RPM = 850;
const TOP_RPM = 3300;

export function engineRpm(kmh) {
  let low = 0;
  for (let g = 0; g < GEARS.length; g++) {
    const high = GEARS[g];
    if (kmh <= high) {
      const from = g === 0 ? IDLE_RPM : 1750;
      return from + (TOP_RPM - from) * Math.max(0, (kmh - low) / (high - low)) * (g === GEARS.length - 1 ? 0.9 : 1);
    }
    low = high;
  }
  return TOP_RPM;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// s: { kmh, rain, snow, tunnel(0〜1), camera, radio }。out に書いて返す（毎フレーム新しい物を作らない）
export function driveMix(s, out = {}) {
  const v = clamp01(s.kmh / 120);
  const cockpit = s.camera === 'cockpit';
  const far = s.camera === 'aerial';
  const open = 1 - clamp01(s.tunnel); // 空の下にいる度合い
  const rpm = engineRpm(s.kmh);
  out.engineHz = rpm / 60 * 2; // 4気筒：1回転に2回の爆発
  out.engineTone = 170 + (rpm - IDLE_RPM) * 0.09;
  out.engine = far ? 0.02 : (cockpit ? 0.055 : 0.05) * (0.65 + 0.35 * v);
  out.roadTone = 260 + 420 * v;
  out.road = (0.02 + 0.15 * v) * (s.snow ? 0.55 : 1);
  out.wind = 0.1 * v * v * (0.35 + 0.65 * open);
  out.spray = s.rain ? 0.035 * v * open : 0;       // 濡れた路面を切る「シャー」
  out.rain = s.rain ? (cockpit ? 0.034 : 0.045) * open : 0;
  out.drops = s.rain ? (cockpit ? 0.16 : 0.05) * open : 0; // 屋根に当たる粒
  out.cabin = cockpit ? 2400 : (far ? 3200 : 7500);   // 車内はこもる
  out.master = (far ? 0.6 : 0.9) * (s.radio ? 0.5 : 1);
  return out;
}

function seededNoise() {
  let a = 0x1989;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 音の部品をつなぐ。OfflineAudioContext でも動くので、書き出して大きさを測れる
export function buildDriveGraph(ctx) {
  const rnd = seededNoise();
  const rate = ctx.sampleRate;
  const white = ctx.createBuffer(1, rate * 3, rate);
  const w = white.getChannelData(0);
  for (let i = 0; i < w.length; i++) w[i] = rnd() * 2 - 1;

  // 屋根の雨粒：大きさの違う短い粒を散らす。端をまたぐ粒は先頭へ回し、継ぎ目をなくす
  const roof = ctx.createBuffer(1, Math.round(rate * 3.7), rate);
  const r = roof.getChannelData(0);
  for (let n = 0; n < 420; n++) {
    const at = Math.floor(rnd() * r.length);
    const amp = 0.15 + 0.85 * rnd() ** 4;
    const hz = 700 + rnd() * 1500;
    const len = Math.floor(rate * (0.006 + rnd() * 0.016));
    for (let i = 0; i < len; i++) {
      r[(at + i) % r.length] += amp * Math.sin(i / rate * hz * Math.PI * 2) * (1 - i / len) ** 3;
    }
  }

  const bus = ctx.createGain();
  bus.gain.value = 0;
  const cabin = ctx.createBiquadFilter();
  cabin.type = 'lowpass';
  cabin.frequency.value = 2400;
  cabin.Q.value = 0.5;
  // 小さなスピーカーで鳴らず、ヘッドホンではこもるだけの低音を切る
  const floor = ctx.createBiquadFilter();
  floor.type = 'highpass';
  floor.frequency.value = 55;
  floor.Q.value = 0.6;
  cabin.connect(floor).connect(bus).connect(ctx.destination);

  const layer = () => {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(cabin);
    return g;
  };
  const filter = (type, hz, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };
  const loop = (buffer, offset) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start(0, offset);
    return src;
  };

  const engine = layer();
  const engineTone = filter('lowpass', 220, 0.9);
  const fire = ctx.createOscillator();
  fire.type = 'sawtooth';
  const half = ctx.createOscillator();
  half.type = 'triangle';
  half.detune.value = 7;
  fire.connect(engineTone);
  half.connect(engineTone);
  engineTone.connect(engine);
  fire.start();
  half.start();

  const road = layer();
  const roadTone = filter('lowpass', 400, 0.6);
  loop(white, 0).connect(roadTone).connect(road);
  const wind = layer();
  loop(white, 0.7).connect(filter('bandpass', 820, 0.6)).connect(wind);
  const spray = layer();
  loop(white, 1.3).connect(filter('highpass', 1500)).connect(spray);
  const rain = layer();
  loop(white, 1.9).connect(filter('bandpass', 1900, 0.5)).connect(rain);
  const drops = layer();
  loop(roof, 0).connect(drops);
  const relay = ctx.createGain();
  relay.gain.value = 0.3;
  relay.connect(bus);

  return {
    apply(mix, level, at, tau = 0.25) {
      const to = (param, value, k = tau) => param.setTargetAtTime(value, at, k);
      to(fire.frequency, mix.engineHz, 0.18);
      to(half.frequency, mix.engineHz / 2, 0.18);
      to(engineTone.frequency, mix.engineTone);
      to(engine.gain, mix.engine);
      to(roadTone.frequency, mix.roadTone);
      to(road.gain, mix.road);
      to(wind.gain, mix.wind);
      to(spray.gain, mix.spray);
      to(rain.gain, mix.rain);
      to(drops.gain, mix.drops);
      to(cabin.frequency, mix.cabin);
      to(bus.gain, mix.master * level, 0.4);
    },
    // ウインカーのリレー：入りは高く、戻りは低く「カッ・チッ」
    click(at, on) {
      const src = ctx.createBufferSource();
      src.buffer = white;
      const tone = filter('bandpass', on ? 2600 : 1700, 5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(1, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.035);
      src.connect(tone).connect(g).connect(relay);
      src.onended = () => { src.disconnect(); tone.disconnect(); g.disconnect(); };
      src.start(at, on ? 0.2 : 0.5, 0.05);
    }
  };
}

// ---------------------------------------------------------------- 走行画面とのつなぎ
let ctx = null;
let graph = null;
const input = { kmh: 0, rain: false, snow: false, tunnel: 0, camera: 'cockpit', radio: false };
const mix = {};
let wait = 0;
let lastBlink = false;

// ブラウザの決まりで、最初の操作まで音は出せない
function initAudio() {
  if (ctx || prefs.sound === 'off') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    graph = buildDriveGraph(ctx);
    if (ctx.state === 'suspended') ctx.resume();
  } catch (_) {
    ctx = null;
    graph = null;
  }
}

export function setDriveSoundLevel(key) {
  if (!Object.hasOwn(DRIVE_SOUND_LEVELS, key)) return;
  savePref('sound', key);
  wait = 0;
  initAudio();
}

export function initDriveSound() {
  for (const ev of ['pointerdown', 'keydown', 'touchend']) {
    window.addEventListener(ev, initAudio, { passive: true });
  }
  // 画面を隠している間は描画が止まるので、走行音も止める（ラジオはそのまま鳴る）
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
}

// 毎フレーム呼ぶ。音の作り替えは0.1秒に1回
export function updateDriveSound(dt, elapsed, mood, inTunnel) {
  if (!graph) return;
  const now = ctx.currentTime;
  const blinking = state.isStarted && state.cameraMode === 'cockpit' && state.laneIndex !== state.drivingLaneIndex;
  const blink = blinking && Math.floor(elapsed * 2.5) % 2 === 0; // 灯火（traffic.js）と同じ拍
  if (blink !== lastBlink) {
    lastBlink = blink;
    if (prefs.sound !== 'off' && !state.isSwitchingLocation) graph.click(now, blink);
  }
  wait -= dt;
  if (wait > 0) return;
  wait = 0.1;
  input.kmh = state.actualSpeedMps === null ? state.speedKmh : state.actualSpeedMps / CONFIG.WORLD_SPEED_PER_KMH;
  input.rain = !!mood.showRain;
  input.snow = !!mood.showSnow;
  input.tunnel = inTunnel ? 1 : 0;
  input.camera = state.cameraMode;
  input.radio = state.isRadioPlaying && state.radioVolume > 0.02;
  const audible = state.isStarted && !state.isSwitchingLocation;
  graph.apply(driveMix(input, mix), audible ? DRIVE_SOUND_LEVELS[prefs.sound] : 0, now);
}
