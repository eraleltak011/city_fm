// =========================================================================
// 路面の光：街灯の光だまり＋濡れた路面に縦へ伸びる光の映り込み
//   街の部品・他車が `addRoadLight` で光源を登録し、毎フレーム `updateRoadGlow` が
//   全光源を2つの InstancedMesh（光だまり・映り込み）にまとめて描く（描画コール2回）。
//   強さはムードの `roadGlow`（雨で最大、雪ではほぼ映らない）で変える。
// =========================================================================

import * as THREE from 'three';
import { scene } from './graphics.js';
import { patchCurvedMaterial } from './curvature.js';
import { MOODS } from './config.js';
import { state } from './state.js';

const MAX_POOLS = 96;
const MAX_STREAKS = 320;
const ROAD_HALF = 9.6;      // 路面の半幅（道路メッシュ 19.6m）
const MAX_DISTANCE = 260;   // これより遠い光源は霧に埋もれるので省く
const FOG_FALLOFF = 0.0065; // 加算合成は霧が効かないので、距離で自前に減衰させる

// 光だまり：中心が明るく縁へ柔らかく消える円
function createPoolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 映り込み：上端 = 光源の真下、下端 = カメラ側。正反射点の手前で最も明るく、
// 雨の路面の細かな凹凸で途切れながら揺らぐ縦の光の帯。
function createStreakTexture() {
  const W = 64, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rowNoise = new Float32Array(H);
  for (let y = 0; y < H; y++) rowNoise[y] = 0.62 + rand() * 0.38;
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1); // 0 = 光源側
    const along = Math.min(1, t / 0.18) * Math.pow(1 - t, 0.55) * (0.35 + t * 0.9);
    for (let x = 0; x < W; x++) {
      const u = (x / (W - 1)) * 2 - 1;
      const across = Math.exp(-u * u * 5.5);
      const v = Math.min(1, along * across * rowNoise[y] * 1.35);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowMaterial(map) {
  const mat = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    toneMapped: false, fog: false
  });
  patchCurvedMaterial(mat); // 道路と同じカーブ・起伏に沿わせる
  return mat;
}

const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
// 長さ方向に分割して、カーブの曲率シェーダーに沿って曲がるようにする。原点 = 光源側の端。
const streakGeo = new THREE.PlaneGeometry(1, 1, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, 0.5);

function createBatch(geo, map, max, renderOrder) {
  const mesh = new THREE.InstancedMesh(geo, glowMaterial(map), max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(0, 0, 0));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false; // 毎フレーム全インスタンスを置き直すので境界球は使えない
  mesh.renderOrder = renderOrder;
  scene.add(mesh);
  return mesh;
}
const pools = createBatch(poolGeo, createPoolTexture(), MAX_POOLS, 2);
const streaks = createBatch(streakGeo, createStreakTexture(), MAX_STREAKS, 3);

const lights = [];

/**
 * 路面に映る光源を登録する。座標は obj のローカル座標。
 * obj（とその親）が非表示の間は映らない。周回で動く Group に付ければ一緒に動く。
 * @param {THREE.Object3D} obj
 * @param {number} x @param {number} y @param {number} z
 * @param {number|THREE.Color} color
 * @param {object} [opts]
 * @param {number} [opts.strength=1]   明るさの倍率
 * @param {boolean} [opts.pool=false]  真下に光だまりを落とす（道路上の街灯）
 * @param {number} [opts.poolSize=11]  光だまりの直径
 * @param {boolean} [opts.edge=false]  道路の外の光源（看板など）。映り込みを路肩から伸ばす
 * @param {(out: THREE.Color) => number} [opts.colorFn] 毎フレームの色（戻り値は明るさ。0で消灯）
 */
export function addRoadLight(obj, x, y, z, color, opts = {}) {
  lights.push({
    obj,
    local: new THREE.Vector3(x, y, z),
    color: new THREE.Color(color),
    strength: opts.strength ?? 1,
    pool: !!opts.pool,
    poolSize: opts.poolSize ?? 11,
    edge: !!opts.edge,
    colorFn: opts.colorFn || null
  });
}

// 捨てた街の光源を外す（root の下にある物に付いた光源すべて）
export function removeRoadLightsUnder(root) {
  for (let i = lights.length - 1; i >= 0; i--) {
    for (let o = lights[i].obj; o; o = o.parent) {
      if (o === root) { lights.splice(i, 1); break; }
    }
  }
}

const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat = new THREE.Matrix4();
const _color = new THREE.Color();
const _tmp = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const NO_GLOW = { pool: 0, streak: 0, streakLen: 0 };

// 親をたどってワールド座標を求める（描画前なので matrixWorld はまだ前フレームの値）
function worldPosition(light, out) {
  out.copy(light.local);
  for (let o = light.obj; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === scene) return true;
    if (o.matrixAutoUpdate) o.updateMatrix();
    out.applyMatrix4(o.matrix);
  }
  return false;
}

export function updateRoadGlow(camera, hidden = false) {
  const mood = (!hidden && MOODS[state.mood].roadGlow) || NO_GLOW;
  let np = 0, ns = 0;
  if (mood.pool > 0 || mood.streak > 0) {
    const camX = camera.position.x, camZ = camera.position.z;
    const eye = Math.max(0.8, camera.position.y);
    for (let i = 0; i < lights.length; i++) {
      const L = lights[i];
      if (!worldPosition(L, _pos)) continue;
      let x = _pos.x;
      const h = Math.max(0.3, _pos.y);
      const z = _pos.z;
      if (Math.abs(x) > ROAD_HALF + 0.6) {
        if (!L.edge) continue;
        x = Math.sign(x) * ROAD_HALF;
      }
      const dx = camX - x, dz = camZ - z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > MAX_DISTANCE) continue;
      let level = L.strength;
      if (L.colorFn) {
        level *= L.colorFn(_color);
        if (level <= 0) continue;
      } else {
        _color.copy(L.color);
      }
      level *= Math.exp(-dist * FOG_FALLOFF);

      if (L.pool && mood.pool > 0 && np < MAX_POOLS) {
        _pos.set(x, 0.028, z);
        _quat.identity();
        _scale.set(L.poolSize, 1, L.poolSize * 1.35);
        pools.setMatrixAt(np, _mat.compose(_pos, _quat, _scale));
        pools.setColorAt(np, _tmp.copy(_color).multiplyScalar(level * mood.pool));
        np++;
      }
      // 映り込みはカメラより前方の光源だけ。光源から正反射点（カメラ側）へ向けて伸ばす。
      if (mood.streak > 0 && dz > 2 && ns < MAX_STREAKS) {
        const reflect = dist * h / (eye + h);
        const len = Math.min(mood.streakMax ?? 40, Math.max(1.5, reflect * mood.streakLen));
        _pos.set(x, 0.034, z);
        _quat.setFromAxisAngle(_up, Math.atan2(dx, dz));
        _scale.set(0.7 + len * 0.028 + (L.edge ? 0.5 : 0), 1, len);
        streaks.setMatrixAt(ns, _mat.compose(_pos, _quat, _scale));
        streaks.setColorAt(ns, _tmp.copy(_color).multiplyScalar(level * mood.streak));
        ns++;
      }
    }
  }
  pools.count = np;
  streaks.count = ns;
  if (np) { pools.instanceMatrix.needsUpdate = true; pools.instanceColor.needsUpdate = true; }
  if (ns) { streaks.instanceMatrix.needsUpdate = true; streaks.instanceColor.needsUpdate = true; }
}
