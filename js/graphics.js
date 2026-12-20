// Three.js レンダラー・シーン・HDRポストプロセス・環境マップ

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  ChromaticAberrationEffect,
  VignetteEffect,
  ToneMappingEffect,
  ToneMappingMode,
  FXAAEffect
} from 'postprocessing';
import { CONFIG, MOODS, isMobileDevice } from './config.js';
import { mobileRendering, readQuality, saveQuality } from './rendering/profile.js';
import { AdaptiveResolution, resolutionLimits, normalizeQuality } from './rendering/quality.js';
import { createMobilePipeline } from './rendering/mobile.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { setCityReflections } from './reflections.js';
import { FilmGrainEffect, filmStrength } from './filmGrain.js';

export const canvas = document.getElementById('city-canvas');

export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: mobileRendering,
  powerPreference: 'high-performance',
  stencil: false
});
let qualityMode = readQuality();
function mobileLimits() {
  return resolutionLimits(qualityMode, window.innerWidth, window.innerHeight,
    window.devicePixelRatio || 1, Math.min(renderer.capabilities.maxTextureSize, renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE)));
}
const qualityController = mobileRendering ? new AdaptiveResolution(mobileLimits()) : null;
// PC も重いときだけ描画倍率を下げる（上限 MAX_DPR → 1.0 まで 0.25 刻み。判定はスマホと同じ rAF の実間隔）。
// 後処理（色収差・トーンマップ・フィルム感・FXAA）は画素数に比例するので、倍率を下げるのが一番効く。
function desktopLimits() {
  const max = Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR);
  return { max, min: Math.min(1, max), initial: max };
}
const desktopController = mobileRendering ? null : new AdaptiveResolution(desktopLimits());
export const mobileRendererEnabled = mobileRendering;
document.body.classList.toggle('mobile-renderer', mobileRendering);
renderer.setPixelRatio(mobileRendering ? qualityController.ratio : desktopController.ratio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

export const scene = new THREE.Scene();
// 行列の更新は1フレームに1回、表示中の物だけ（updateSceneMatrices）。three.js の既定では描画のたびに
// （ルームミラー・後処理の分も）シーン全体を計算し直し、非表示の他の街（全体の約3分の2）まで含めていた。
scene.matrixWorldAutoUpdate = false;
export function updateSceneMatrices() {
  // 一番上の階層で非表示の物（他の街など）は飛ばす。表示に戻ったフレームで、動いた分はまとめて反映される。
  // シーン自体は動かさないので、子の計算は scene.updateMatrixWorld と同じ結果になる。
  const children = scene.children;
  for (let i = 0; i < children.length; i++) {
    if (children[i].visible) children[i].updateMatrixWorld();
  }
}
scene.fog = new THREE.FogExp2(MOODS.midnight.fogColor, MOODS.midnight.fogDensity);

// 画角（横長の画面は56°のまま、縦長のスマホだけ広げる）
export function computeOptimalFov(aspect) {
  if (aspect >= 1.0) return 56;
  const t = Math.max(0, Math.min(1, (1.0 - aspect) / 0.55));
  return 56 + t * 12;
}

const initAspect = window.innerWidth / window.innerHeight;
export const camera = new THREE.PerspectiveCamera(computeOptimalFov(initAspect), initAspect, 0.2, 900);
camera.position.set(-6.9, 2.4, 11.2);

// ポストプロセス（Chromatic Aberration + Vignette + ACES + フィルム感 → FXAA）
export let composer = null;
export let chromaEffect = null;
export let usePostProcessing = false;
let filmEffect = null;
const filmLevel = { grain: 0, scan: 0 };

let mobilePipeline = null;
if (mobileRendering) {
  try {
    mobilePipeline = createMobilePipeline(renderer, scene, camera);
    if (mobilePipeline) {
      // にじみ（ブルーム）は軽量モードでは切る
      mobilePipeline.setBloom(qualityMode !== 'light');
      chromaEffect = { offset: mobilePipeline.offset };
      renderer.toneMapping = THREE.NoToneMapping;
    }
  } catch (error) {
    console.warn('Mobile renderer fallback:', error);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
} else try {
  composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));

  chromaEffect = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0.0005, 0.00025),
    radialModulation: true,
    modulationOffset: 0.2
  });
  const vignetteEffect = new VignetteEffect({ darkness: 0.36, offset: 0.32 });
  const toneMappingEffect = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });

  // ChromaticAberration と FXAA はどちらも畳み込み系エフェクトで同一 EffectPass に結合できない
  // （結合すると例外で全ポストプロセスがフォールバックしていた）。トーンマップ後のLDR画像に
  // 対して FXAA を別パスで掛ける。SMAA（3段＋コピー）は GPU の約半分を使っていたので FXAA（1段）にした。
  // フィルム感（粒子・走査線）はトーンマップ後の色に掛ける。畳み込みではないので同じパスに入る。
  filmEffect = new FilmGrainEffect();
  composer.addPass(new EffectPass(camera, chromaEffect, vignetteEffect, toneMappingEffect, filmEffect));
  // モバイル・Androidではアンチエイリアスのパスを省いて60FPSを維持
  if (!isMobileDevice) {
    composer.addPass(new EffectPass(camera, new FXAAEffect()));
  }
  usePostProcessing = true;
  renderer.toneMapping = THREE.NoToneMapping;
} catch (err) {
  console.warn('Postprocessing fallback to WebGLRenderer:', err);
  if (composer) composer.dispose();
  composer = null;
  chromaEffect = null;
  filmEffect = null;
  usePostProcessing = false;
  renderer.autoClear = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
}

// フィルターの色調を出力シェーダーで掛けるとき（スマホの HDR 経路）は、CSS の backdrop-filter を止める（css/style.css）
document.body.classList.toggle('shader-grade', !!mobilePipeline);
const drawingSize = new THREE.Vector2();
function resizeMobileTarget() {
  if (!mobilePipeline) return;
  renderer.getDrawingBufferSize(drawingSize);
  mobilePipeline.setSize(drawingSize.x, drawingSize.y);
}
resizeMobileTarget();

export const getRenderQualityMode = () => qualityMode;
export function getRenderQuality() {
  return { enabled: mobileRendering, mode: qualityMode, ratio: renderer.getPixelRatio(),
    width: canvas.width, height: canvas.height, backend: mobilePipeline ? 'mobile-hdr' : (mobileRendering ? 'native' : 'desktop'),
    bloom: !!mobilePipeline && mobilePipeline.hasBloom() };
}
export function setRenderQuality(mode) {
  if (!mobileRendering) return;
  qualityMode = normalizeQuality(mode);
  saveQuality(qualityMode);
  qualityController.configure(mobileLimits());
  if (mobilePipeline) mobilePipeline.setBloom(qualityMode !== 'light');
  resizeGraphics();
}
export function updateRenderQuality(now, active) {
  if (desktopController) {
    if (desktopController.sample(now, active && !document.hidden)) {
      renderer.setPixelRatio(desktopController.ratio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    }
    return;
  }
  if (qualityMode !== 'auto') return;
  if (qualityController.sample(now, active && !document.hidden)) {
    renderer.setPixelRatio(qualityController.ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    resizeMobileTarget();
  }
}
export function renderFrame(dt, filter, daylight) {
  if (mobilePipeline) mobilePipeline.render(filter, daylight);
  else if (usePostProcessing && composer) {
    if (filmEffect) {
      filmStrength(filter, daylight, filmLevel);
      filmEffect.uniforms.get('grain').value = filmLevel.grain;
      filmEffect.uniforms.get('scan').value = filmLevel.scan;
    }
    composer.render(dt);
  }
  else renderer.render(scene, camera);
}
// 下描き：roots の下の物を一時的に全部表示・画面外判定なしにして、小さな画面へ1回描く。
// 走行中に初めて画面へ入った物のシェーダー生成とGPUへの転送（1周目の引っかかり）をロード中に済ませる。
// 描き先は本描画と同じ HDR（HalfFloat）なので、シェーダーも本描画と同じ種類ができる。
// materials：シーンに無い、走行中に差し替える材質（板1枚に貼って一緒に描く）。textures：走行中に差し替えるテクスチャ（先に送る）。
// 運転席のレイヤーも描く。
let warmTarget = null;
let warmPlane = null;
export function prewarmObjects(roots, materials = [], textures = []) {
  for (const texture of textures) renderer.initTexture(texture);
  if (!warmTarget) warmTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  if (!warmPlane) warmPlane = new THREE.PlaneGeometry(1, 1);
  const extra = new THREE.Group();
  for (const material of materials) extra.add(new THREE.Mesh(warmPlane, material));
  scene.add(extra);
  roots = [...roots, extra];
  const layerMask = camera.layers.mask;
  camera.layers.enableAll();
  const saved = [];
  for (const root of roots) {
    root.traverse(o => {
      saved.push(o, o.visible, o.frustumCulled);
      o.visible = true;
      o.frustumCulled = false;
    });
    root.updateMatrixWorld(true);
  }
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(warmTarget);
    renderer.render(scene, camera);
  } catch (error) {
    console.warn('Prewarm skipped:', error);
  } finally {
    renderer.setRenderTarget(previous);
    camera.layers.mask = layerMask;
    scene.remove(extra);
    for (let i = 0; i < saved.length; i += 3) {
      saved[i].visible = saved[i + 1];
      saved[i].frustumCulled = saved[i + 2];
    }
  }
}

export async function prepareGraphics() {
  if (mobilePipeline) await mobilePipeline.compile();
}

// ライト
export const hemiLight = new THREE.HemisphereLight(0x7d5fff, 0x09041c, 1.0);
scene.add(hemiLight);
export const keyLight = new THREE.DirectionalLight(0xff71ce, 1.5);
keyLight.position.set(-40, 65, -80);
scene.add(keyLight);
export const rimLight = new THREE.DirectionalLight(0x01cdfe, 1.35);
rimLight.position.set(45, 35, 30);
scene.add(rimLight);

// 車の塗装・ガラス・ビルのカーテンウォールに映る「街」：空、地平線のビル群と窓明かり、
// ネオン、街灯の列、路面。光の点が映り込みのハイライトになり、のっぺりした面を崩す。
// 乱数は固定シードの線形合同法（Math.random は使わない）。
function paintEnvironment(ctx, m, atamiSunset) {
  const W = 512, H = 256, HOR = 128;
  let seed = 1989;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const day = !!m.daylight;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, m.skyTop);
  g.addColorStop(0.3, m.skyMid);
  g.addColorStop(0.5, m.skyHorizon);
  g.addColorStop(0.52, m.skyGround || '#080514');
  g.addColorStop(1, day ? '#3a3d44' : '#050409');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (day) {
    // 太陽のにじみと雲
    const sun = ctx.createRadialGradient(140, 40, 2, 140, 40, 70);
    sun.addColorStop(0, 'rgba(255, 255, 240, 1)');
    sun.addColorStop(1, 'rgba(255, 255, 240, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(60, 0, 160, 120);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 9; i++) ctx.fillRect(rnd() * W, 30 + rnd() * 60, 40 + rnd() * 70, 4 + rnd() * 6);
  } else {
    // 上空の街明かりのにじみ
    const glow = ctx.createLinearGradient(0, HOR - 50, 0, HOR);
    glow.addColorStop(0, 'rgba(255, 120, 170, 0)');
    glow.addColorStop(1, atamiSunset ? 'rgba(255, 200, 150, 0.35)' : 'rgba(255, 120, 170, 0.3)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HOR - 50, W, 50);
  }
  // 地平線のビル群（2層）
  const layers = day ? ['#a4b0c4', '#7d8aa0'] : ['#120f24', '#07060f'];
  for (let L = 0; L < 2; L++) {
    let x = 0;
    while (x < W) {
      const w = 8 + rnd() * 22, h = (L ? 10 : 18) + rnd() * (L ? 26 : 40);
      ctx.fillStyle = layers[L];
      ctx.fillRect(x, HOR - h, w + 1, h);
      if (!day) {
        // 窓明かり
        for (let wy = HOR - h + 3; wy < HOR - 2; wy += 3) {
          for (let wx = x + 2; wx < x + w - 1; wx += 3) {
            if (rnd() < (L ? 0.32 : 0.2)) {
              ctx.fillStyle = rnd() < 0.7 ? 'rgba(255, 226, 170, 0.9)' : 'rgba(200, 230, 255, 0.85)';
              ctx.fillRect(wx, wy, 1.5, 1.5);
            }
          }
        }
      }
      x += w + (L ? 0 : rnd() * 6);
    }
  }
  // ネオン（夜だけ）と、反射帯
  if (!day) {
    const neon = atamiSunset ? ['#ffd8b1', '#aec7d1'] : ['#ff71ce', '#01cdfe', '#ffcf6e', '#ff3d6e', '#9b5cff'];
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = neon[i % neon.length];
      ctx.fillRect(rnd() * W, HOR - 4 - rnd() * 34, 3 + rnd() * 10, 2 + rnd() * 3);
    }
  }
  ctx.fillStyle = day ? 'rgba(255, 255, 245, 0.35)' : (atamiSunset ? 'rgba(255, 216, 177, 0.25)' : 'rgba(255, 113, 206, 0.7)');
  ctx.fillRect(40, HOR - 14, 140, 4);
  ctx.fillStyle = day ? 'rgba(230, 247, 255, 0.3)' : (atamiSunset ? 'rgba(174, 199, 209, 0.2)' : 'rgba(1, 205, 254, 0.75)');
  ctx.fillRect(300, HOR - 18, 170, 4);
  // 街灯の列（ボンネット・屋根に流れる光の点）
  for (let x = 6; x < W; x += 32) {
    const lg = ctx.createRadialGradient(x, HOR - 44, 0, x, HOR - 44, 7);
    lg.addColorStop(0, day ? 'rgba(255, 255, 255, 0)' : 'rgba(255, 236, 200, 1)');
    lg.addColorStop(1, 'rgba(255, 236, 200, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x - 7, HOR - 51, 14, 14);
  }
  // 路面：中央線と、濡れたような光の縦筋
  ctx.fillStyle = day ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 220, 160, 0.12)';
  for (let x = 0; x < W; x += 64) ctx.fillRect(x, HOR + 6, 2, H - HOR);
  if (!day) {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255, 113, 206, 0.12)' : 'rgba(1, 205, 254, 0.1)';
      ctx.fillRect(rnd() * W, HOR + 2, 3, 30 + rnd() * 40);
    }
  }
}

// PBR環境マップ（PMREM）。シーン全体（scene.environment）は手描きの街（paintEnvironment）。
// 夜はもう1枚、実写の夜景HDRI（Poly Haven「Shanghai Bund」CC0、assets/hdri/）をムードの色で染めて敷き、
// 手描きの街を加算で重ねた環境マップを作り、車の塗装・ガラス・ビルの窓など光る材質だけに差す
// （js/reflections.js）。HDRIは街灯・窓の光が本物のHDR（1を大きく超える）なので鋭い光の点が映る。
// 路面・水面は手描きのままなので、ネオンの照りの色は変わらない。昼と読み込み失敗時は手描きだけ。
export const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
let reflectRT = null;
let nightHdri = null;
let lastEnvArgs = null;
const NIGHT_HDRI_URL = 'assets/hdri/shanghai_bund_1k.hdr';
// 夜景HDRIの明るさ。実写は平均輝度が約0.5（街灯の芯は数千）で手描きの約10倍あるので大きく絞り、
// 芯は HDRI_CAP で頭打ちにする（PMREM のぼかしで粗い面が白く飛ぶのを防ぐ）。ムードごとの倍率は MOOD_GAIN。
const HDRI_GAIN = 0.16;
const HDRI_CAP = 6.0;
const MOOD_GAIN = { sunset: 0.75, rain: 1.15, snow: 0.9 };

// 起動時に1回だけ読む（失敗しても手描きの環境マップのまま走れる）
let hdriPromise = null;
export function loadEnvironmentAssets() {
  if (!hdriPromise) {
    // 環境マップの作り直しは、ほかの読み込み（路面・壁のテクスチャ）が済んでから main.js が
    // applyEnvironmentAssets で行う。読み込み完了の早い遅いでテクスチャの生成順が入れ替わらないように
    hdriPromise = new RGBELoader().loadAsync(NIGHT_HDRI_URL).then((tex) => {
      // 球の UV へそのまま貼る（正距円筒の並びと同じ）
      nightHdri = tex;
    }).catch((error) => {
      console.warn('Night HDRI unavailable, using painted environment:', error);
    });
  }
  return hdriPromise;
}

export function applyEnvironmentAssets() {
  if (nightHdri && lastEnvArgs) rebuildEnvironment(...lastEnvArgs);
}

function hdriDome(m, moodKey) {
  // ムードの空の色（hemiSky）へ少し寄せて、街の配色から浮かないようにする
  const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(m.hemiSky), 0.35)
    .multiplyScalar(HDRI_GAIN * (MOOD_GAIN[moodKey] ?? 1));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { map: { value: nightHdri }, tint: { value: tint }, cap: { value: HDRI_CAP } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 tint; uniform float cap; varying vec2 vUv;'
        + 'void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb * tint, vec3(cap)), 1.0); }',
      side: THREE.BackSide,
      depthWrite: false
    })
  );
  // 明るい対岸のビル群が進行方向の左右に来るように回す
  dome.rotation.y = Math.PI * 0.5;
  return dome;
}

export function rebuildEnvironment(moodKey, location = '') {
  lastEnvArgs = [moodKey, location];
  const atamiSunset = moodKey === 'sunset' && location === 'atami';
  const base = MOODS[moodKey];
  const m = atamiSunset ? { ...base, skyTop: '#31557d', skyMid: '#c88081', skyHorizon: '#ffd0a0', skyGround: '#dca995' } : base;
  const useHdri = !!nightHdri && !m.daylight;
  const envScene = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  paintEnvironment(c.getContext('2d'), m, atamiSunset);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const painted = new THREE.Mesh(
    new THREE.SphereGeometry(40, 20, 12),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
  );
  envScene.add(painted);
  const disposables = [tex, painted.geometry, painted.material];
  try {
    const next = pmrem.fromScene(envScene, 0.04);
    const previous = envRT;
    envRT = next;
    scene.environment = next.texture;
    if (previous) previous.dispose();

    let nextReflect = null;
    if (useHdri) {
      // 光る材質用：HDRIの上に手描きの街を加算で重ねる
      const dome = hdriDome(m, moodKey);
      disposables.push(dome.geometry, dome.material);
      painted.material.transparent = true;
      painted.material.blending = THREE.AdditiveBlending;
      painted.material.depthWrite = false;
      painted.material.needsUpdate = true;
      envScene.add(dome);
      dome.renderOrder = -1;
      nextReflect = pmrem.fromScene(envScene, 0.04);
    }
    const previousReflect = reflectRT;
    reflectRT = nextReflect;
    setCityReflections(nextReflect ? nextReflect.texture : null);
    if (previousReflect) previousReflect.dispose();
  } finally {
    for (const d of disposables) d.dispose();
    envScene.clear();
  }
}

// ウィンドウリサイズ対応
function resizeGraphics() {
  const w = window.innerWidth, h = window.innerHeight;
  const aspect = w / h;
  camera.fov = computeOptimalFov(aspect);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  if (mobileRendering) qualityController.configure(mobileLimits(), qualityMode === 'auto' ? qualityController.ratio : undefined);
  else desktopController.configure(desktopLimits(), desktopController.ratio);
  renderer.setPixelRatio(mobileRendering ? qualityController.ratio : desktopController.ratio);
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  resizeMobileTarget();
}
window.addEventListener('resize', resizeGraphics);
