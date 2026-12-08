// =========================================================================
// 遠景のビル群（夜景の奥行き）と屋上の赤い航空障害灯
//   街ごとの `farSkyline`（cities.js の各街）で、左右・距離・高さ・密度を決める。無い街は出さない。
//   1つの InstancedMesh（描画1回）。窓はシェーダーで描き（建物ごとの固定の乱数で点灯・色）、
//   外壁は霧の色へ溶け、窓明かりだけが霧を抜けて残る。道路と同じカーブで曲げる。
//   建物は周回せず、走行に合わせて奥へ送り返すだけ（帯の中で循環）。
// =========================================================================
import * as THREE from 'three';
import { scene } from './graphics.js';
import { MOODS } from './config.js';
import { state } from './state.js';
import { courseUniforms, CURVE_GLSL } from './curvature.js';
import { createLightSprites } from './lightSprites.js';

const MAX_TOWERS = 220;
const SPAN = 1300;         // 奥行きの循環幅
const FRONT = 120;         // これより手前に来たら奥へ送る

const uniforms = {
  ...courseUniforms,
  uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0.003 },
  uNight: { value: 1 }, uWall: { value: new THREE.Color(0x0b0a16) }
};
const geo = new THREE.BoxGeometry(1, 1, 1);
geo.translate(0, 0.5, 0);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `${CURVE_GLSL}
    varying vec3 vLocal; varying vec3 vNormal; varying float vDist; varying float vSeed;
    void main() {
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vLocal = position * sc;
      vNormal = normal;
      vSeed = float(gl_InstanceID);
      vec4 wp = curveWorld(modelMatrix * instanceMatrix * vec4(position, 1.0));
      vec4 mv = viewMatrix * wp;
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform vec3 uFogColor, uWall;
    uniform float uFogDensity, uNight;
    varying vec3 vLocal; varying vec3 vNormal; varying float vDist; varying float vSeed;
    float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    void main() {
      vec3 col = uWall * (vNormal.y > 0.5 ? 0.6 : (abs(vNormal.x) > 0.5 ? 1.0 : 0.8));
      vec3 light = vec3(0.0);
      if (vNormal.y < 0.5) {
        vec2 fp = vec2(abs(vNormal.x) > 0.5 ? vLocal.z : vLocal.x, vLocal.y);
        vec2 cell = vec2(3.0, 3.4);
        vec2 id = floor(fp / cell);
        vec2 f = fract(fp / cell);
        float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.25, f.y) * step(f.y, 0.78);
        float r = hash(vec3(id, vSeed * 7.13 + (vNormal.x + vNormal.z * 2.0)));
        float floorBand = hash(vec3(0.0, id.y, vSeed * 3.1));
        float lit = step(r, 0.18 + floorBand * 0.38) * step(1.5, id.y);
        vec3 tint = r < 0.08 ? vec3(0.55, 0.75, 1.0) : (fract(r * 13.0) < 0.55 ? vec3(1.0, 0.78, 0.48) : vec3(0.95, 0.95, 0.88));
        light = win * lit * tint * (0.9 + fract(r * 31.0) * 0.6) * uNight;
        col += win * vec3(0.03, 0.035, 0.05) * (1.0 - lit);
      }
      float fog = 1.0 - exp(-pow(uFogDensity * vDist, 2.0));
      float fogLight = 1.0 - exp(-pow(uFogDensity * 0.45 * vDist, 2.0));
      col = mix(col, uFogColor, fog) + light * (1.0 - fogLight);
      gl_FragColor = vec4(col, 1.0);
    }`
});
const mesh = new THREE.InstancedMesh(geo, material, MAX_TOWERS);
mesh.count = 0;
mesh.frustumCulled = false;
mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(mesh);

const beacons = createLightSprites(MAX_TOWERS, { falloff: 0.0012, grow: 0.008 });

// 建物ごと：x, z, 幅, 高さ, 奥行き, 地面の高さ
const tx = new Float32Array(MAX_TOWERS), tz = new Float32Array(MAX_TOWERS);
const tw = new Float32Array(MAX_TOWERS), th = new Float32Array(MAX_TOWERS), td = new Float32Array(MAX_TOWERS), ty = new Float32Array(MAX_TOWERS);
let count = 0;
let builtFor = null;
const _m = new THREE.Matrix4();

function build(cfg) {
  count = 0;
  if (!cfg) { mesh.count = 0; return; }
  let s = 1234;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const per = Math.round(70 * (cfg.density ?? 1));
  for (const side of cfg.sides) {
    for (let i = 0; i < per && count < MAX_TOWERS; i++) {
      const k = count++;
      const lateral = cfg.near + Math.pow(rnd(), 0.8) * (cfg.far - cfg.near);
      tx[k] = side * lateral;
      tz[k] = FRONT - (i + rnd()) * SPAN / per;
      tw[k] = 14 + rnd() * 26;
      td[k] = 14 + rnd() * 26;
      // 奥ほど高い建物を混ぜて、スカイラインに抑揚をつける
      th[k] = cfg.minH + Math.pow(rnd(), 1.8) * (cfg.maxH - cfg.minH) * (0.6 + 0.4 * (lateral - cfg.near) / (cfg.far - cfg.near));
      ty[k] = (cfg.rise ?? 0) * (lateral - cfg.near) - 0.5;
    }
  }
  mesh.count = count;
}

export function updateFarCity(dt, elapsed, dz, city) {
  if (builtFor !== state.location) { build(city?.farSkyline); builtFor = state.location; }
  if (!count) { beacons.commit(0); return; }
  const m = MOODS[state.mood];
  uniforms.uNight.value = m.daylight ? 0 : 1;
  uniforms.uFogColor.value.copy(scene.fog.color);
  uniforms.uFogDensity.value = scene.fog.density;
  uniforms.uWall.value.set(m.daylight ? 0x7d8fa3 : 0x0b0a16);
  // 一斉に点滅する航空障害灯（約1.5秒周期）
  const blink = Math.max(0, Math.sin(elapsed * 4.2)) ** 3;
  let nb = 0;
  for (let k = 0; k < count; k++) {
    let z = tz[k] + dz;
    if (z > FRONT) z -= SPAN;
    tz[k] = z;
    _m.makeScale(tw[k], th[k], td[k]);
    _m.setPosition(tx[k], ty[k], z);
    mesh.setMatrixAt(k, _m);
    if (th[k] > 55 && !m.daylight) {
      const on = 0.25 + 0.75 * blink;
      beacons.set(nb++, tx[k], ty[k] + th[k] + 1.0, z, 1.6 * on, 0.08 * on, 0.05 * on, 1.4);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  beacons.commit(nb);
}
