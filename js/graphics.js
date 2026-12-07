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

export const canvas = document.getElementById('city-canvas');

export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR));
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

export const isPortrait = () => window.innerHeight > window.innerWidth;
const initAspect = window.innerWidth / window.innerHeight;
export const camera = new THREE.PerspectiveCamera(computeOptimalFov(initAspect), initAspect, 0.2, 900);
camera.position.set(-6.9, 2.4, 11.2);

// ポストプロセス（SMAA + Chromatic Aberration + Vignette + ACES）
export let composer = null;
export let chromaEffect = null;
export let usePostProcessing = false;

try {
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
  usePostProcessing = false;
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

// プロシージャルPBR環境マップ生成（PMREM）
export const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
export function rebuildEnvironment(moodKey, location = '') {
  const atamiSunset = moodKey === 'sunset' && location === 'atami';
  const base = MOODS[moodKey];
  const m = atamiSunset ? { ...base, skyTop: '#31557d', skyMid: '#c88081', skyHorizon: '#ffd0a0', skyGround: '#dca995' } : base;
  const envScene = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, m.skyTop);
  g.addColorStop(0.45, m.skyMid);
  g.addColorStop(0.7, m.skyHorizon);
  g.addColorStop(1, m.skyGround || '#080514');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // 昼は白い空の反射、夜はネオン反射帯。
  ctx.fillStyle = m.daylight ? 'rgba(255, 255, 245, 0.35)' : (atamiSunset ? 'rgba(255, 216, 177, 0.25)' : 'rgba(255, 113, 206, 0.85)');
  ctx.fillRect(20, 68, 70, 8);
  ctx.fillStyle = m.daylight ? 'rgba(230, 247, 255, 0.3)' : (atamiSunset ? 'rgba(174, 199, 209, 0.2)' : 'rgba(1, 205, 254, 0.9)');
  ctx.fillRect(150, 62, 85, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 20, 12),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
  );
  envScene.add(dome);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  tex.dispose();
}

// ウィンドウリサイズ対応
window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  const aspect = w / h;
  camera.fov = computeOptimalFov(aspect);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR));
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
});
