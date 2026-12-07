// =========================================================================
// 頭上を斜めに横切る都市高速（首都高の新宿線をモチーフ）
//   高さ14mの箱桁・T字の橋脚・防音壁と道路灯・桁の緑の路線看板・桁下の灯り。
//   桁の上を、ヘッドライト（白）とテールランプ（赤）の車の列が左右へ流れる（InstancedMesh 3つ）。
//   本線はこの手前で少し下ってから上る（shinjukuSections.js の曲率に「くぐる」勾配を足す）。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList, makeHDRNeonMat } from '../../../materials.js';
import { merged, sign, fixture } from './helpers.js';
import { SHINJUKU_EXPRESSWAY_DIP } from '../../../shinjukuSections.js';

export const EXPRESSWAY_POSITION = SHINJUKU_EXPRESSWAY_DIP;
const HALF = 170;        // 桁の半長（x）
const DECK_Y = 14;       // 桁下の高さ
const WIDTH = 19;        // 桁の幅（z）
const SKEW = 0.12;       // 本線に対する斜めの角度（rad）
const LANES = [[-6.2, -1], [-2.4, -1], [2.4, 1], [6.2, 1]]; // [z, 向き]
const CARS_PER_LANE = 7;

export function buildExpressway(ctx) {
  const { warm } = ctx.mats;
  const root = new THREE.Group();
  root.name = 'shinjuku-expressway';
  const g = new THREE.Group();
  g.rotation.y = SKEW;
  root.add(g);
  const conc = [], steel = [], lamps = [], strip = [];
  // 箱桁（下面は少し細く）と床版・地覆
  addBoxToGeoList(conc, HALF * 2, 1.6, WIDTH - 3, 0, DECK_Y + 0.8, 0);
  addBoxToGeoList(conc, HALF * 2, 0.6, WIDTH, 0, DECK_Y + 1.9, 0);
  for (const s of [-1, 1]) {
    addBoxToGeoList(conc, HALF * 2, 1.0, 0.5, 0, DECK_Y + 2.7, s * (WIDTH / 2 - 0.25));
    // 防音壁（下は不透明、上の縁に細い灯り）
    addBoxToGeoList(steel, HALF * 2, 2.2, 0.15, 0, DECK_Y + 4.3, s * (WIDTH / 2 - 0.1));
    addBoxToGeoList(strip, HALF * 2, 0.08, 0.1, 0, DECK_Y + 5.45, s * (WIDTH / 2 - 0.1));
    for (let x = -HALF + 4; x < HALF; x += 4) addBoxToGeoList(steel, 0.18, 2.4, 0.3, x, DECK_Y + 4.3, s * (WIDTH / 2 - 0.05));
  }
  // 中央分離帯と車線の白線
  addBoxToGeoList(conc, HALF * 2, 0.8, 0.6, 0, DECK_Y + 2.6, 0);
  // T字の橋脚（歩道の外側と、その先）
  for (const px of [-140, -95, -52, -24, 24, 52, 95, 140]) {
    addBoxToGeoList(conc, 2.6, DECK_Y, 2.6, px, DECK_Y / 2, 0);
    addBoxToGeoList(conc, 3.2, 1.6, WIDTH - 2, px, DECK_Y - 0.8, 0);
  }
  // 道路灯（ナトリウム灯の橙）
  for (let x = -HALF + 12; x < HALF; x += 26) {
    addBoxToGeoList(steel, 0.18, 6, 0.18, x, DECK_Y + 5, 0);
    for (const s of [-1, 1]) {
      addBoxToGeoList(steel, 0.12, 0.12, 2.6, x, DECK_Y + 8, s * 1.3);
      addBoxToGeoList(lamps, 0.7, 0.18, 0.4, x, DECK_Y + 7.9, s * 2.6);
    }
  }
  // 桁下の灯り（本線の上に光の列が通り過ぎる）
  for (let x = -18; x <= 18; x += 4.5) addBoxToGeoList(lamps, 1.2, 0.08, 0.6, x, DECK_Y - 0.02, -3);
  for (let x = -18; x <= 18; x += 4.5) addBoxToGeoList(lamps, 1.2, 0.08, 0.6, x, DECK_Y - 0.02, 3);
  merged(g, conc, sharedMat.concrete);
  merged(g, steel, sharedMat.steel);
  merged(g, lamps, makeHDRNeonMat(0xffb060, 1.5));
  merged(g, strip, warm);
  // 桁の手前と奥の面に緑の路線看板
  for (const s of [1, -1]) {
    const m = sign(g, '首都高速 4号新宿線  C4 SHINJUKU', 26, 2.2, s * 6, DECK_Y + 1.1, s * (WIDTH / 2 + 0.05), '#0d5a32');
    if (s < 0) m.rotation.y = Math.PI;
  }
  // 桁の上を流れる車の列：車体・ヘッドライト・テールランプ
  const count = LANES.length * CARS_PER_LANE;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(4.3, 1.35, 1.85), sharedMat.hvacBox, count);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.22, 1.5), makeHDRNeonMat(0xfff6e0, 2.2), count);
  const tail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.22, 1.5), makeHDRNeonMat(0xff1a24, 2.0), count);
  [body, head, tail].forEach(m => { m.frustumCulled = false; g.add(m); });
  const cars = [];
  LANES.forEach(([z, dir], li) => {
    for (let k = 0; k < CARS_PER_LANE; k++) {
      cars.push({ z, dir, x0: k * (HALF * 2 / CARS_PER_LANE) + li * 13 + ((k * 7 + li * 3) % 5) * 4, speed: 17 + ((k + li * 2) % 4) * 2.5 });
    }
  });
  fixture(ctx, root, EXPRESSWAY_POSITION, 120);
  return { root, body, head, tail, cars };
}

const _m = new THREE.Matrix4();
export function updateExpressway(parts, elapsed) {
  if (!parts.root.visible) return;
  const { body, head, tail, cars } = parts;
  const span = HALF * 2;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    const u = ((c.x0 + elapsed * c.speed) % span + span) % span - HALF;
    const x = c.dir * u;
    const y = DECK_Y + 2.2 + 0.68;
    _m.makeTranslation(x, y, c.z);
    body.setMatrixAt(i, _m);
    // 進行方向の前がヘッドライト、後ろがテールランプ
    _m.makeTranslation(x + c.dir * 2.17, y - 0.1, c.z);
    head.setMatrixAt(i, _m);
    _m.makeTranslation(x - c.dir * 2.17, y - 0.1, c.z);
    tail.setMatrixAt(i, _m);
  }
  body.instanceMatrix.needsUpdate = true;
  head.instanceMatrix.needsUpdate = true;
  tail.instanceMatrix.needsUpdate = true;
}
