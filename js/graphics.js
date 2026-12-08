// =========================================================================
// Three.js レンダラー・シーン・HDRポストプロセス・環境マップ
// =========================================================================

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  ChromaticAberrationEffect,
  VignetteEffect,
  ToneMappingEffect,
  ToneMappingMode,
  SMAAEffect,
  SMAAPreset
} from 'postprocessing';
import { CONFIG, MOODS, isMobileDevice } from './config.js';
import { mobileRendering, readQuality, saveQuality } from './rendering/profile.js';
import { AdaptiveResolution, resolutionLimits, normalizeQuality } from './rendering/quality.js';
import { createMobilePipeline } from './rendering/mobile.js';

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
export const mobileRendererEnabled = mobileRendering;
document.body.classList.toggle('mobile-renderer', mobileRendering);
renderer.setPixelRatio(mobileRendering ? qualityController.ratio : Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(MOODS.midnight.fogColor, MOODS.midnight.fogDensity);

// アスペクト比に基づく最適画角計算（PC横画面は従来の基準56度を厳格維持し、スマホ縦画面のみ適正広角化）
export function computeOptimalFov(aspect) {
  if (aspect >= 1.0) return 56;
  const t = Math.max(0, Math.min(1, (1.0 - aspect) / 0.55));
  return 56 + t * 12;
}

const initAspect = window.innerWidth / window.innerHeight;
export const camera = new THREE.PerspectiveCamera(computeOptimalFov(initAspect), initAspect, 0.2, 900);
camera.position.set(-6.9, 2.4, 11.2);

// ポストプロセス（SMAA + Chromatic Aberration + Vignette + ACES）
export let composer = null;
export let chromaEffect = null;
export let usePostProcessing = false;

let mobilePipeline = null;
if (mobileRendering) {
  try {
    mobilePipeline = createMobilePipeline(renderer, scene, camera);
    if (mobilePipeline) {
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

  // ChromaticAberration と SMAA はどちらも畳み込み系エフェクトで同一 EffectPass に結合できない
  // （結合すると例外で全ポストプロセスがフォールバックしていた）。トーンマップ後のLDR画像に
  // 対して SMAA を別パスで掛けることで、エッジ検出も安定する。
  composer.addPass(new EffectPass(camera, chromaEffect, vignetteEffect, toneMappingEffect));
  // モバイル・Androidでは重いSMAAエッジ検出パスをスキップして60FPSを維持
  if (!isMobileDevice) {
    composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));
  }
  usePostProcessing = true;
  renderer.toneMapping = THREE.NoToneMapping;
} catch (err) {
  console.warn('Postprocessing fallback to WebGLRenderer:', err);
  if (composer) composer.dispose();
  composer = null;
  chromaEffect = null;
  usePostProcessing = false;
  renderer.autoClear = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
}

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
    width: canvas.width, height: canvas.height, backend: mobilePipeline ? 'mobile-hdr' : (mobileRendering ? 'native' : 'desktop') };
}
export function setRenderQuality(mode) {
  if (!mobileRendering) return;
  qualityMode = normalizeQuality(mode);
  saveQuality(qualityMode);
  qualityController.configure(mobileLimits());
  resizeGraphics();
}
export function updateRenderQuality(now, active) {
  if (!mobileRendering || qualityMode !== 'auto') return;
  if (qualityController.sample(now, active && !document.hidden)) {
    renderer.setPixelRatio(qualityController.ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    resizeMobileTarget();
  }
}
export function renderFrame(dt, filter, daylight) {
  if (mobilePipeline) mobilePipeline.render(filter, daylight);
  else if (usePostProcessing && composer) composer.render(dt);
  else renderer.render(scene, camera);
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

// プロシージャルPBR環境マップ生成（PMREM）
export const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
export function rebuildEnvironment(moodKey, location = '') {
  const atamiSunset = moodKey === 'sunset' && location === 'atami';
  const base = MOODS[moodKey];
  const m = atamiSunset ? { ...base, skyTop: '#31557d', skyMid: '#c88081', skyHorizon: '#ffd0a0', skyGround: '#dca995' } : base;
  const envScene = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  paintEnvironment(c.getContext('2d'), m, atamiSunset);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 20, 12),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
  );
  envScene.add(dome);
  try {
    const next = pmrem.fromScene(envScene, 0.04);
    const previous = envRT;
    envRT = next;
    scene.environment = next.texture;
    if (previous) previous.dispose();
  } finally {
    dome.geometry.dispose();
    dome.material.dispose();
    tex.dispose();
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
  renderer.setPixelRatio(mobileRendering ? qualityController.ratio : Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR));
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  resizeMobileTarget();
}
window.addEventListener('resize', resizeGraphics);
