// GPUの代わりに実Three.jsの全景観・mainループを回す。実機FPSの測定ではない。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import * as RoundedBox from 'three/addons/geometries/RoundedBoxGeometry.js';
import { advanceCourse, CruiseLoop } from '../../js/session.js';

for (const hz of [20, 30, 50, 60, 90, 120, 144, 165, 240]) {
  let frames = 0, elapsed = 0;
  const loop = new CruiseLoop((dt, time) => { assert.ok(dt >= 0 && dt <= 0.05); frames++; elapsed = time; }, { request: () => 1, cancel() {} });
  loop.start();
  for (let i = 0; i <= hz * 10; i++) loop.tick(i * 1000 / hz);
  assert.equal(frames, hz * 10 + 1, 'Do not drop display callbacks to force a fixed frame rate');
  assert.ok(Math.abs(elapsed - 10) < 1e-8, 'Display sync must preserve simulation speed');
}
// 平均fpsだけでなく、可変リフレッシュや揺らぎのある各コールバックの間隔も確認する。
for (const hz of [30, 60, 90, 120, 144, 165, 240]) {
  let frames = 0, previous = 0;
  const loop = new CruiseLoop((dt, elapsed, now) => {
    assert.ok(Math.abs(dt - (now - previous) / 1000) < 1e-9);
    previous = now; frames++;
  }, { request: () => 1, cancel() {} });
  loop.start();
  for (let i = 0; i <= hz * 10; i++) loop.tick(i * 1000 / hz + Math.sin(i * 3.1) * 0.8);
  assert.equal(frames, hz * 10 + 1, 'Every callback must update even with timestamp jitter');
}
const position = { lapDistance: 0 };
let wraps = 0;
for (let i = 0; i < 100000; i++) if (advanceCourse(position, 31, 3000)) wraps++;
assert.equal(position.lapDistance, 1000); assert.equal(wraps, 1033);
assert.equal(advanceCourse(position, 10000, 3000), true); assert.equal(position.lapDistance, 2000);
assert.deepEqual(Object.keys(position), ['lapDistance']);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const callbacks = new Map(), events = new Map();
let nextId = 0, now = 0, renders = 0;
const request = cb => { const id = ++nextId; callbacks.set(id, cb); return id; };
const cancel = id => callbacks.delete(id);
function pump(ms = 50) {
  now += ms;
  const frame = [...callbacks.values()]; callbacks.clear();
  for (const cb of frame) cb(now);
}
const gradient = { addColorStop() {} };
function element() {
  const el = { width: 0, height: 0, style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, appendChild() {}, after() {}, setAttribute() {}, removeAttribute() {}, querySelectorAll: () => [],
    querySelector: () => element(), getContext: () => ctx };
  const ctx = new Proxy({
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: text => ({ width: text.length * 12 })
  }, { get: (target, key) => key in target ? target[key] : () => {} });
  return el;
}
const document = { hidden: false, createElement: () => element(), getElementById: () => null,
  querySelectorAll: () => [], body: element(), addEventListener: (name, fn) => events.set(name, fn) };
const window = { innerWidth: 1440, innerHeight: 900, location: { search: '' }, addEventListener() {} };
const context = vm.createContext({ console, URLSearchParams, Float32Array, Uint32Array, Uint16Array, Uint8Array, Uint8ClampedArray,
  window, document, navigator: { userAgent: 'Desktop' },
  performance: { now: () => now }, requestAnimationFrame: request, cancelAnimationFrame: cancel,
  setTimeout: () => 1, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {} } });
const cache = new Map();
function synthetic(name, exports) {
  cache.set(name, new vm.SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context, identifier: name }));
}
synthetic('three', THREE);
synthetic('three/addons/utils/BufferGeometryUtils.js', BufferGeometryUtils);
synthetic('three/addons/geometries/RoundedBoxGeometry.js', RoundedBox);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1.6, 0.2, 900);
scene.fog = new THREE.FogExp2(0x182036, 0.004);
const renderer = { extensions: { has: () => false }, autoClear: true, compileAsync: async () => {},
  renderLists: { dispose() { assert.fail('Do not evict reusable render lists during cruising or area changes'); } },
  info: { render: { calls: 1, triangles: 0 }, memory: { geometries: 0, textures: 0 }, autoReset: true, reset() {} }, getRenderTarget: () => null, setRenderTarget() {}, render() {} };
synthetic(path.join(root, 'js/graphics.js'), { scene, camera, renderer, canvas: element(),
  hemiLight: new THREE.HemisphereLight(), keyLight: new THREE.DirectionalLight(), rimLight: new THREE.DirectionalLight(),
  mobileRendererEnabled: false, getRenderQualityMode: () => 'auto', setRenderQuality() {},
  chromaEffect: { offset: new THREE.Vector2() }, rebuildEnvironment() {}, computeOptimalFov: () => 56,
  renderFrame() { renders++; }, prepareGraphics: async () => {}, loadEnvironmentAssets: async () => {}, applyEnvironmentAssets() {}, updateRenderQuality() {}, updateSceneMatrices() {}, prewarmObjects() {} });
function getModule(name) {
  if (cache.has(name)) return cache.get(name);
  const mod = new vm.SourceTextModule(fs.readFileSync(name, 'utf8'), { context, identifier: name });
  cache.set(name, mod); return mod;
}
const main = getModule(path.join(root, 'js/main.js'));
await main.link((specifier, ref) => getModule(cache.has(specifier) ? specifier : path.resolve(path.dirname(ref.identifier), specifier)));
await main.evaluate();
const namespace = file => cache.get(path.join(root, file)).namespace;
const state = namespace('js/state.js').state;
const controls = namespace('js/controls.js');
const config = namespace('js/config.js');
const environment = namespace('js/environment.js');

const boot = main.namespace.startRendering();
let booted = false;
boot.then(() => { booted = true; });
for (let i = 0; i < 30 && !booted; i++) { await Promise.resolve(); pump(); }
assert.equal(booted, true, 'Boot must finish after compiling and rendering');
await boot;
assert.equal(main.namespace.startRendering(), boot, 'Starting twice must not create another render loop');
main.namespace.startCruise();
assert.equal(state.isStarted, true);
assert.equal(callbacks.size, 1);
const beforeHighHz = renders;
for (let i = 0; i < 240; i++) pump(1000 / 144);
assert.equal(renders - beforeHighHz, 240, 'The actual main loop must render on every 144Hz callback');
// 非表示中はrAFを残さず、長い中断後も位置が飛ばない。復帰の繰り返しでもループは1本。
const distance = state.lapDistance, rendered = renders;
document.hidden = true; events.get('visibilitychange')();
assert.equal(callbacks.size, 0);
pump(3600000); assert.equal(renders, rendered); assert.equal(state.lapDistance, distance);
document.hidden = false; events.get('visibilitychange')(); events.get('visibilitychange')();
assert.equal(callbacks.size, 1);
pump(); assert.equal(state.lapDistance, distance);

// 非表示の大型看板は描き直さず、近づいたらすぐ再開する。
controls.commitLocation('shinjuku'); // 街は初めて行くときに作られる
const shinjuku = namespace('js/cities.js').cities.shinjuku.vision;
state.lapDistance = 0; pump();
assert.equal(shinjuku.visionBuilding.visible, false);
const version = shinjuku.visionTex.version;
for (let i = 0; i < 10; i++) pump();
assert.equal(shinjuku.visionTex.version, version);
state.lapDistance = 2850; pump(100);
assert.equal(shinjuku.visionBuilding.visible, true);
assert.ok(shinjuku.visionTex.version > version);

function resources() {
  const objects = new Set(), geometries = new Set(), materials = new Set(), textures = new Set();
  scene.traverse(object => {
    objects.add(object);
    for (const value of object.position) assert.ok(Number.isFinite(value));
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  return [objects, geometries, materials, textures];
}
let lapsTested = 0;
for (const location of ['bayshore', 'shinjuku', 'atami', 'sapporo']) {
  controls.commitLocation(location);
  state.speedKmh = 240;
  pump();
  const baseline = resources();
  // 標識・信号は既存の素材を差し替えるので、接続中の集合ではなく新規生成を監視する。
  let textureMarker = new THREE.Texture(), materialMarker = new THREE.Material();
  const length = config.getLapDistance(location);
  for (let lap = 0; lap < 20; lap++) {
    // 全区間を実際のmainループで通過し、境界直前からも通常の移動量で次周へ入る。
    for (let d = 0; d < length; d += 25) { state.lapDistance = d; pump(); }
    state.lapDistance = length - 0.001;
    pump();
    assert.ok(state.lapDistance >= 0 && state.lapDistance < length);
    const current = resources();
    for (let kind = 0; kind < 2; kind++) {
      const added = [...current[kind]].filter(value => !baseline[kind].has(value));
      const removed = [...baseline[kind]].filter(value => !current[kind].has(value));
      assert.equal(added.length + removed.length, 0,
        `${location} cycle ${lap}: resource ${kind} changed: added ${added.map(v => `${v.type}:${v.id}:${v.name}`).join(',')}; removed ${removed.map(v => `${v.type}:${v.id}:${v.name}`).join(',')}`);
    }
    const nextTextureMarker = new THREE.Texture();
    assert.equal(nextTextureMarker.id, textureMarker.id + 1, 'Do not allocate textures during repeated course cycles');
    const nextMaterialMarker = new THREE.Material();
    assert.equal(nextMaterialMarker.id, materialMarker.id + 1, 'Do not allocate materials during repeated course cycles');
    textureMarker.dispose();
    textureMarker = nextTextureMarker;
    materialMarker.dispose();
    materialMarker = nextMaterialMarker;
    assert.ok(environment.roadTexture.offset.y >= 0 && environment.roadTexture.offset.y < 1);
    assert.ok(environment.waterNormalMap.offset.x >= 0 && environment.waterNormalMap.offset.x < 1);
    assert.equal(callbacks.size, 1);
    lapsTested++;
  }
  textureMarker.dispose();
  materialMarker.dispose();
  assert.equal('lapCount' in state, false);
  console.log(`PASS: ${location}, 20 course cycles, stable scene/geometry/material/texture instances.`);
}
console.log(`PASS: ${lapsTested} course cycles without render-list eviction, every rAF at 20–240Hz including timestamp jitter, 1-hour background stop/resume, single rAF loop, hidden-screen updates, bounded UV offsets. GPU memory/FPS/heat are not measured.`);
