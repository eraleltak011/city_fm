// =========================================================================
// Three.js レンダラー・シーン・HDRポストプロセス・環境マップ
// =========================================================================

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  Effect,
  EffectAttribute,
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  SMAAEffect,
  SMAAPreset
} from 'postprocessing';
import { CONFIG, MOODS, isMobileDevice } from './config.js';
import { mobileRendering, readQuality, saveQuality } from './rendering/profile.js';
import { AdaptiveResolution, resolutionLimits, normalizeQuality } from './rendering/quality.js';
import { createMobilePipeline } from './rendering/mobile.js';
import { GRADE_GLSL, createGradeUniforms, applyGradeUniforms } from './rendering/grade.js';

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

// ポストプロセス（Bloom + Chromatic Aberration + フィルターの色づくり、PCは別パスでSMAA）
// 色づくり（ブルーム合成・ACES・周辺減光・走査線など）は rendering/grade.js をPC・スマホで共有する。
export let composer = null;
let bloomEffect = null;
const gradeUniforms = createGradeUniforms();
let gradeFilter = null, gradeDaylight = false;

class GradeEffect extends Effect {
  constructor() {
    // 読み出し位置をずらす（歪み・揺れ・ピクセル化）ので、色収差とは別パスで入力を直接読む
    super('GradeEffect', `
      vec3 gradeScene(vec2 uv) { return texture2D(inputBuffer, uv).rgb; }
      vec3 gradeSceneRaw(vec2 uv) { return texture2D(inputBuffer, uv).rgb; }
      ${GRADE_GLSL}
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        outputColor = vec4(gradeImage(uv, gl_FragCoord.xy), inputColor.a);
      }`, {
      blendFunction: BlendFunction.SRC, attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map(Object.entries(gradeUniforms))
    });
  }
}
export let chromaEffect = null;
export let usePostProcessing = false;

let mobilePipeline = null;
if (mobileRendering) {
  try {
    mobilePipeline = createMobilePipeline(renderer, scene, camera, gradeUniforms);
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
  // HDRのまま（トーンマップ前）に掛けるので、しきい値で発光材質・ハローだけを拾える。
  // 合成は自前（SKIP）で、GradeEffect がフィルターの色を付けて足す。
  // 強さとしきい値はムードの `bloom` × フィルターの `bloom` で `setBloom` から変える。
  bloomEffect = new BloomEffect({
    blendFunction: BlendFunction.SKIP,
    mipmapBlur: true, luminanceThreshold: 0.6, luminanceSmoothing: 0.3, radius: 0.72
  });
  gradeUniforms.tBloom.value = bloomEffect.texture;

  // ChromaticAberration と SMAA はどちらも畳み込み系エフェクトで同一 EffectPass に結合できない
  // （結合すると例外で全ポストプロセスがフォールバックしていた）。トーンマップ後のLDR画像に
  // 対して SMAA を別パスで掛けることで、エッジ検出も安定する。
  composer.addPass(new EffectPass(camera, bloomEffect, chromaEffect));
  composer.addPass(new EffectPass(camera, new GradeEffect()));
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
  bloomEffect = null;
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
    if (gradeFilter) setGrade(gradeFilter, gradeDaylight);
  }
}
export function renderFrame(dt) {
  gradeUniforms.uTime.value = (gradeUniforms.uTime.value + dt) % 600;
  if (mobilePipeline) mobilePipeline.render();
  else if (usePostProcessing && composer) composer.render(dt);
  else renderer.render(scene, camera);
}
// ブルームの強さ（0で無効）と、光り始める輝度。PC・スマホの両経路に効く。
export function setBloom(intensity, threshold) {
  gradeUniforms.uBloom.value = intensity;
  if (mobilePipeline) mobilePipeline.setBloom(intensity, threshold);
  if (bloomEffect) bloomEffect.luminanceMaterial.threshold = threshold;
}
// 画面フィルターの色づくり（filters.js の1件）。昼は控えめにする。
export function setGrade(filter, daylight) {
  gradeFilter = filter;
  gradeDaylight = daylight;
  gradeUniforms.uMaskScale.value = Math.max(1, Math.round(renderer.getPixelRatio()));
  renderer.getDrawingBufferSize(gradeUniforms.uResolution.value);
  applyGradeUniforms(gradeUniforms, filter, daylight, window.innerHeight);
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
  if (gradeFilter) setGrade(gradeFilter, gradeDaylight);
}
window.addEventListener('resize', resizeGraphics);
