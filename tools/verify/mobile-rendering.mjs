// GPUのない環境でも、解像度制御と描画経路の接続・復帰を検証する。
// シェーダーの見た目とFPSは実機またはブラウザで別途確認する。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { WebGLRenderLists } from '../../node_modules/three/src/renderers/webgl/WebGLRenderLists.js';
import { resolutionLimits, AdaptiveResolution } from '../../js/rendering/quality.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
for (const [w, h, dpr] of [[390, 844, 3], [844, 390, 3], [430, 932, 3], [1024, 1366, 2], [1800, 3200, 4], [390, 844, 1]]) {
  for (const [mode, budget] of [['auto', 2400000], ['high', 4000000], ['light', 900000]]) {
    const limits = resolutionLimits(mode, w, h, dpr, 4096);
    assert.ok(limits.initial <= limits.max && limits.min <= limits.initial);
    assert.ok(limits.max <= dpr);
    assert.ok(w * h * limits.max ** 2 <= budget + 0.01);
    assert.ok(Math.max(w, h) * limits.max <= 4096 + 0.01);
  }
}
const limits = resolutionLimits('auto', 390, 844, 3);
const slow = new AdaptiveResolution(limits), fast = new AdaptiveResolution(limits);
let slowTime = 0, fastTime = 0;
for (let i = 0; i < 4000; i++) { slow.sample(slowTime += 1000 / 30); fast.sample(fastTime += 1000 / 60); }
assert.equal(slow.ratio, limits.min);
assert.equal(fast.ratio, limits.max);
const overloaded = new AdaptiveResolution(limits);
for (let i = 0; i < 200; i++) overloaded.sample(i * 500);
assert.equal(overloaded.ratio, limits.min, 'Sustained very slow frames must also reduce resolution');
const steady = new AdaptiveResolution(limits);
let now = 0, changed = 0;
for (let i = 0; i < 4000; i++) if (steady.sample(now += 1000 / 50)) changed++;
assert.equal(changed, 0, 'Resolution must not oscillate near the threshold');
const before = fast.ratio;
for (let i = 0; i < 100; i++) fast.sample(fastTime += 100, false);
assert.equal(fast.ratio, before, 'Background/transfer frames must not lower resolution');
fast.configure(resolutionLimits('auto', 844, 390, 3), fast.ratio);
assert.equal(fast.ratio, before, 'Rotation must preserve the current resolution when it fits');

async function loadGraphics({ mobile = true, search = '', hdr = true, complete = true, blockedStorage = false, failComposer = false } = {}) {
  const calls = [], warnings = [], listeners = new Map(), stored = new Map(), environments = [];
  const canvas = { width: 0, height: 0 };
  const window = { innerWidth: mobile ? 390 : 1440, innerHeight: mobile ? 844 : 900, devicePixelRatio: 3,
    location: { search }, addEventListener(name, fn) { listeners.set(name, fn); } };
  const context = vm.createContext({ console: { ...console, warn: (...args) => warnings.push(args) }, URLSearchParams, window, navigator: { userAgent: mobile ? 'Android' : 'Desktop' },
    document: { hidden: false, getElementById: () => canvas, body: { classList: { toggle() {} } },
      // 2D 描画は中身を見ないので、どの呼び出しも何もしない（環境マップの絵などが通る）
      createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({
        createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} })
      }, { get: (target, key) => key in target ? target[key] : () => {} }) }) },
    localStorage: { getItem(k) { if (blockedStorage) throw Error('Storage blocked'); return stored.get(k) ?? null; },
      setItem(k, v) { if (blockedStorage) throw Error('Storage blocked'); stored.set(k, v); } }
  });
  class Renderer {
    constructor(options) {
      this.options = options; this.capabilities = { maxTextureSize: 4096 }; this.autoClear = true; this.ratio = 1; this.target = null;
      this.extensions = { has: () => hdr };
      this.info = { autoReset: true, reset() {} };
      this.renderLists = new WebGLRenderLists();
      this.gl = { FRAMEBUFFER: 1, FRAMEBUFFER_COMPLETE: 2, MAX_RENDERBUFFER_SIZE: 3,
        checkFramebufferStatus: () => complete ? 2 : 0, getParameter: () => 4096 };
    }
    getContext() { return this.gl; }
    setPixelRatio(ratio) { this.ratio = ratio; }
    getPixelRatio() { return this.ratio; }
    setSize(w, h) { canvas.width = Math.floor(w * this.ratio); canvas.height = Math.floor(h * this.ratio); }
    getDrawingBufferSize(out) { return out.set(canvas.width, canvas.height); }
    getRenderTarget() { return this.target; }
    setRenderTarget(target) { this.target = target; }
    render(scene, camera) { calls.push({ scene, camera, target: this.target }); if (this.failRender) throw Error('Render failed'); }
    compile(scene) { calls.push({ compile: scene }); }
    async compileAsync(scene) { calls.push({ compile: scene }); }
  }
  class Composer {
    constructor(renderer) { this.passes = []; renderer.autoClear = false; }
    addPass(pass) { if (failComposer) throw Error('Postprocessing failed'); this.passes.push(pass); }
    dispose() {}
    render(dt) { calls.push({ composer: dt }); }
    setSize() {}
  }
  class Effect {
    constructor(options, fragment, settings) {
      if (typeof options === 'object') Object.assign(this, options);
      if (settings && settings.uniforms) this.uniforms = settings.uniforms;
    }
  }
  class PMREM {
    fromScene(scene) {
      const dome = scene.children[0], target = new THREE.WebGLRenderTarget(16, 16);
      const entry = { scene, target, geometryDisposed: false, materialDisposed: false, textureDisposed: false, targetDisposed: false };
      dome.geometry.addEventListener('dispose', () => { entry.geometryDisposed = true; });
      dome.material.addEventListener('dispose', () => { entry.materialDisposed = true; });
      dome.material.map.addEventListener('dispose', () => { entry.textureDisposed = true; });
      target.addEventListener('dispose', () => { entry.targetDisposed = true; });
      environments.push(entry);
      if (this.fail) throw Error('PMREM failed');
      return target;
    }
  }
  const three = { ...THREE, WebGLRenderer: Renderer, PMREMGenerator: PMREM };
  const pp = { EffectComposer: Composer, RenderPass: Effect, EffectPass: Effect, ChromaticAberrationEffect: Effect,
    VignetteEffect: Effect, ToneMappingEffect: Effect, ToneMappingMode: { ACES_FILMIC: 1 }, SMAAEffect: Effect, SMAAPreset: { HIGH: 1 }, FXAAEffect: Effect,
    Effect, BlendFunction: { NORMAL: 1 } };
  const cache = new Map();
  function synthetic(name, exports) {
    const mod = new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context, identifier: name });
    cache.set(name, mod); return mod;
  }
  synthetic('three', three); synthetic('postprocessing', pp);
  // 夜景HDRIはファイルを読まない（読めなかったときの経路＝手描きの環境マップで検証する）
  synthetic('three/addons/loaders/RGBELoader.js', { RGBELoader: class { loadAsync() { return Promise.reject(new Error('no HDRI in unit test')); } } });
  function getModule(name) {
    if (cache.has(name)) return cache.get(name);
    const mod = new vm.SourceTextModule(fs.readFileSync(name, 'utf8'), { context, identifier: name });
    cache.set(name, mod); return mod;
  }
  const module = getModule(path.join(root, 'js/graphics.js'));
  await module.link((specifier, ref) => cache.get(specifier) || getModule(path.resolve(path.dirname(ref.identifier), specifier)));
  await module.evaluate();
  return { graphics: module.namespace, calls, warnings, window, listeners, canvas, stored, environments };
}

const mobile = await loadGraphics();
assert.equal(mobile.graphics.getRenderQuality().backend, 'mobile-hdr');
assert.equal(mobile.canvas.width, 780);
assert.equal(mobile.canvas.height, 1688);
assert.equal(mobile.graphics.composer, null);
await mobile.graphics.prepareGraphics();
mobile.calls.length = 0;
mobile.graphics.renderFrame(1 / 60, 'none', false);
// シーン1回 → にじみ5回（1/4 へ取り出し・1/8・1/16・戻し2回）→ 出力1回
assert.equal(mobile.graphics.getRenderQuality().bloom, true);
assert.equal(mobile.calls.length, 7);
assert.equal(mobile.calls[0].target.width, mobile.canvas.width);
assert.deepEqual(mobile.calls.slice(1, 6).map(c => c.target.width), [4, 8, 16, 8, 4].map(d => Math.round(mobile.canvas.width / d)));
assert.equal(mobile.calls[6].target, null);
assert.equal(mobile.graphics.renderer.autoClear, true);
{
  // フィルターの色調は出力シェーダーの行列で掛ける（色調のないフィルターでは切る）
  const outputUniforms = mobile.calls[6].scene.children[0].material.uniforms;
  assert.equal(outputUniforms.uGrade.value, 0);
  assert.ok(outputUniforms.uBloom.value > 0);
  mobile.graphics.renderFrame(1 / 60, 'silver', false);
  assert.equal(outputUniforms.uGrade.value, 1);
  const e = outputUniforms.uGradeMatrix.value.elements;
  assert.ok(Math.abs(e[0] - e[1]) < 1e-9 && Math.abs(e[1] - e[2]) < 1e-9, 'Silver Screen must map every channel to the same gray');
  const nightBloom = outputUniforms.uBloom.value;
  mobile.graphics.renderFrame(1 / 60, 'tokyo_static', true);
  assert.equal(outputUniforms.uGrade.value, 0);
  assert.ok(outputUniforms.uBloom.value < nightBloom, 'Bloom must be weaker in daylight');
}
mobile.graphics.setRenderQuality('high');
assert.equal(mobile.canvas.width, 1170);
assert.equal(mobile.canvas.height, 2532);
for (let i = 0; i < 2000; i++) mobile.graphics.updateRenderQuality(i * 40, true);
assert.equal(mobile.canvas.height, 2532, 'Manual high quality must stay fixed');
mobile.window.innerWidth = 844; mobile.window.innerHeight = 390;
mobile.listeners.get('resize')();
assert.equal(mobile.canvas.width, 2532);
assert.equal(mobile.canvas.height, 1170);
mobile.graphics.setRenderQuality('light');
assert.equal(mobile.graphics.getRenderQualityMode(), 'light');
assert.equal(mobile.stored.get('cityfm.mobile.quality'), 'light');
// 軽量モードはにじみを切る（シーン1回＋出力1回）
mobile.calls.length = 0;
mobile.graphics.renderFrame(1 / 60, 'none', false);
assert.equal(mobile.graphics.getRenderQuality().bloom, false);
assert.equal(mobile.calls.length, 2);
assert.equal(mobile.calls[1].scene.children[0].material.uniforms.uBloom.value, 0);
mobile.graphics.renderer.failRender = true;
assert.throws(() => mobile.graphics.renderFrame(1 / 60, 'none', false));
assert.equal(mobile.graphics.renderer.getRenderTarget(), null);
assert.equal(mobile.graphics.renderer.autoClear, true, 'Renderer state must be restored even after an error');
assert.equal(mobile.graphics.renderer.info.autoReset, true);

for (const options of [{ hdr: false }, { complete: false }]) {
  const fallback = await loadGraphics(options);
  assert.equal(fallback.graphics.getRenderQuality().backend, 'native');
  assert.equal(fallback.graphics.renderer.toneMapping, THREE.ACESFilmicToneMapping);
  assert.equal(fallback.graphics.renderer.options.antialias, true);
  fallback.graphics.renderFrame(1 / 60, 'none', false);
  assert.equal(fallback.calls.length, 1);
  assert.equal(fallback.calls[0].target, null);
}
const legacy = await loadGraphics({ search: '?render=legacy' });
assert.equal(legacy.graphics.mobileRendererEnabled, false);
assert.equal(legacy.graphics.renderer.getPixelRatio(), 1.25);
assert.equal(legacy.graphics.composer.passes.length, 2);
const desktop = await loadGraphics({ mobile: false });
assert.equal(desktop.graphics.renderer.getPixelRatio(), 1.5);
assert.equal(desktop.graphics.composer.passes.length, 3);
desktop.graphics.renderFrame(1 / 60, 'none', false);
assert.equal(desktop.calls[0].composer, 1 / 60);
// PC も描画が間に合わないときだけ倍率を下げる（1.5 → 1.0 まで）
{
  let t = 0;
  for (let i = 0; i < 600; i++) { t += 40; desktop.graphics.updateRenderQuality(t, true); }
  const dropped = desktop.graphics.renderer.getPixelRatio();
  assert.ok(dropped < 1.5 && dropped >= 1, `desktop ratio after slow frames: ${dropped}`);
  for (let i = 0; i < 2000; i++) { t += 16.7; desktop.graphics.updateRenderQuality(t, true); }
  assert.equal(desktop.graphics.renderer.getPixelRatio(), 1.5);
}
// 描画を繰り返しても、描画リストと共有素材を破棄しない。
const cachedList = desktop.graphics.renderer.renderLists.get(desktop.graphics.scene, 0);
const material = new THREE.MeshBasicMaterial(), geometry = new THREE.BoxGeometry();
let materialDisposed = false, geometryDisposed = false;
material.addEventListener('dispose', () => { materialDisposed = true; });
geometry.addEventListener('dispose', () => { geometryDisposed = true; });
const mesh = new THREE.Mesh(geometry, material);
desktop.graphics.scene.add(mesh);
for (let i = 0; i < 100; i++) desktop.graphics.renderFrame(1 / 60, 'none', false);
assert.equal(desktop.graphics.renderer.renderLists.get(desktop.graphics.scene, 0), cachedList);
assert.equal(mesh.parent, desktop.graphics.scene);
assert.equal(materialDisposed || geometryDisposed, false);
for (let i = 0; i < 40; i++) desktop.graphics.rebuildEnvironment(i % 2 ? 'midnight' : 'daylight');
for (const [i, env] of desktop.environments.entries()) {
  assert.ok(env.geometryDisposed && env.materialDisposed && env.textureDisposed);
  assert.equal(env.scene.children.length, 0);
  assert.equal(env.targetDisposed, i < desktop.environments.length - 1);
}
const currentEnvironment = desktop.graphics.scene.environment;
desktop.graphics.pmrem.fail = true;
assert.throws(() => desktop.graphics.rebuildEnvironment('midnight'), /PMREM failed/);
assert.equal(desktop.graphics.scene.environment, currentEnvironment, 'Failed rebuild must preserve the previous environment');
assert.equal(desktop.environments.at(-2).targetDisposed, false);
assert.ok(desktop.environments.at(-1).geometryDisposed && desktop.environments.at(-1).materialDisposed && desktop.environments.at(-1).textureDisposed);
const failedDesktop = await loadGraphics({ mobile: false, failComposer: true });
assert.equal(failedDesktop.warnings.length, 1);
assert.equal(failedDesktop.graphics.usePostProcessing, false);
assert.equal(failedDesktop.graphics.renderer.autoClear, true);
assert.equal(failedDesktop.graphics.renderer.toneMapping, THREE.ACESFilmicToneMapping);
const forced = await loadGraphics({ mobile: false, search: '?render=mobile&quality=high' });
assert.equal(forced.graphics.mobileRendererEnabled, true);
assert.equal(forced.graphics.getRenderQualityMode(), 'high');
const blocked = await loadGraphics({ search: '?quality=invalid', blockedStorage: true });
assert.equal(blocked.graphics.getRenderQualityMode(), 'auto');
blocked.graphics.setRenderQuality('high');
assert.equal(blocked.graphics.getRenderQualityMode(), 'high');
console.log('PASS: pixel budgets, bloom passes and filter grading, adaptive stability, portrait/landscape resize, quality persistence, blocked storage, HDR/fallback paths, render-state recovery, legacy and desktop pipelines, render-list reuse, environment disposal/failure recovery.');
console.log('390×844 / DPR 3: legacy 487×1055; auto initial 780×1688; high 1170×2532. GPU appearance/FPS not measured by this test.');
