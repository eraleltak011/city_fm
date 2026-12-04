// =========================================================================
// Three.js レンダラー・シーン・HDRポストプロセス・環境マップ
// =========================================================================

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ChromaticAberrationEffect,
  VignetteEffect,
  ToneMappingEffect,
  ToneMappingMode,
  SMAAEffect,
  SMAAPreset
} from 'postprocessing';
import { CONFIG, MOODS } from './config.js';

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

export const isPortrait = () => window.innerHeight > window.innerWidth;
export const camera = new THREE.PerspectiveCamera(isPortrait() ? 64 : 56, window.innerWidth / window.innerHeight, 0.2, 900);
camera.position.set(2.3, 4.0, 16.5);

// ポストプロセス（HDR MipmapBlur Bloom + SMAA + Chromatic + ACES）
export let composer = null;
export let bloomEffect = null;
export let chromaEffect = null;
export let usePostProcessing = false;

try {
  composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));

  bloomEffect = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 0.76,
    luminanceSmoothing: 0.24,
    intensity: 1.05,
    radius: 0.68
  });
  chromaEffect = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0.0005, 0.00025),
    radialModulation: true,
    modulationOffset: 0.2
  });
  const vignetteEffect = new VignetteEffect({ darkness: 0.36, offset: 0.32 });
  const smaaEffect = new SMAAEffect({ preset: SMAAPreset.MEDIUM });
  const toneMappingEffect = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });

  composer.addPass(new EffectPass(camera, bloomEffect, chromaEffect, vignetteEffect, smaaEffect, toneMappingEffect));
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
export function rebuildEnvironment(moodKey) {
  const m = MOODS[moodKey];
  const envScene = new THREE.Scene();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, m.skyTop);
  g.addColorStop(0.45, m.skyMid);
  g.addColorStop(0.7, m.skyHorizon);
  g.addColorStop(1, '#080514');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // ネオン反射帯
  ctx.fillStyle = 'rgba(255, 113, 206, 0.85)';
  ctx.fillRect(20, 68, 70, 8);
  ctx.fillStyle = 'rgba(1, 205, 254, 0.9)';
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
  camera.fov = isPortrait() ? 64 : 56;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR));
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
});
