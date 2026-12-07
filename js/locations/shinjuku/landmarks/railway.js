// 本線をまたぐ鉄道橋（大ガード・南口）。下面・背面にも構造材を設ける。
//   上の2本の線路を、黄緑の帯（環状線風）と橙の帯（中央線風）の電車が逆向きに走り抜ける。
//   電車は橋の両側へ伸びる高架の上を、時間差をつけて端から端まで走る（往復ではない）。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList, makeHDRNeonMat } from '../../../materials.js';
import { merged, sign, fixture } from './helpers.js';
import { SHINJUKU_OGUARD_POSITION } from '../../../shinjukuSections.js';

const DECK_HALF = 190;      // 高架の半長（x）。電車はこの範囲を走る
const TRACK_Z = [-3.1, 3.1];
const CAR_LEN = 19;

// 電車1編成（cars 両）。帯の色の材質を受け取る。窓の灯りは共有。
function buildTrain(cars, stripeMat, windowMat) {
  const train = new THREE.Group();
  const bodies = [], stripes = [], windows = [], dark = [];
  for (let car = 0; car < cars; car++) {
    const x = (car - (cars - 1) / 2) * CAR_LEN;
    addBoxToGeoList(bodies, CAR_LEN - 0.6, 3.2, 2.9, x, 11.2, 0);
    addBoxToGeoList(bodies, CAR_LEN - 1.0, 0.25, 2.6, x, 12.9, 0);     // 屋根の丸み
    addBoxToGeoList(stripes, CAR_LEN - 0.5, 0.42, 2.95, x, 10.55, 0);
    addBoxToGeoList(stripes, CAR_LEN - 0.5, 0.12, 2.95, x, 12.35, 0);
    for (let w = -7; w <= 7; w += 3.5) addBoxToGeoList(windows, 2.3, 1.1, 3.0, x + w, 11.6, 0);
    for (const dx of [-5.6, 5.6]) addBoxToGeoList(dark, 1.4, 2.2, 3.0, x + dx, 11.0, 0); // ドア
    for (const dx of [-6.5, 6.5]) addBoxToGeoList(dark, 2.4, 0.8, 2.4, x + dx, 9.3, 0);  // 台車
    addBoxToGeoList(dark, 0.6, 0.8, 0.1, x + 2, 13.4, 0);                // パンタグラフ
  }
  merged(train, bodies, sharedMat.silverMetal);
  merged(train, stripes, stripeMat);
  merged(train, windows, windowMat);
  merged(train, dark, sharedMat.hvacBox);
  return train;
}

// distance: 周回位置、label: 桁の看板
export function buildRailBridge(ctx, distance, label, behind = 150) {
  const { warm } = ctx.mats;
  const railway = new THREE.Group();
  const steel = [], concrete = [], lamps = [];
  for (const x of [-16, 16]) addBoxToGeoList(concrete, 3, 8, 15, x, 4, 0);
  // 道路の上の鉄橋と、両側へ続くコンクリートの高架（橋脚つき）
  addBoxToGeoList(concrete, DECK_HALF * 2, 0.9, 13, 0, 8.4, 0);
  for (let x = -DECK_HALF + 10; x < DECK_HALF; x += 20) {
    if (Math.abs(x) < 30) continue;
    addBoxToGeoList(concrete, 2.4, 8, 9, x, 4, 0);
  }
  for (const z of [-6, 6]) {
    addBoxToGeoList(steel, 104, 2, 0.5, 0, 9.5, z);
    for (let x = -49; x < 50; x += 7) addBoxToGeoList(steel, 0.45, 3, 0.5, x, 10, z);
    // 高架部の防音壁と架線柱
    addBoxToGeoList(concrete, DECK_HALF * 2, 1.3, 0.3, 0, 9.5, z * 1.05);
  }
  for (let x = -DECK_HALF + 6; x < DECK_HALF; x += 24) {
    addBoxToGeoList(steel, 0.35, 6.5, 0.35, x, 12, -6.6);
    addBoxToGeoList(steel, 0.25, 0.25, 13.5, x, 15.1, 0);
    addBoxToGeoList(lamps, 0.5, 0.2, 0.5, x, 8.0, 6.4); // 高架下の灯り
  }
  for (const z of TRACK_Z) addBoxToGeoList(steel, DECK_HALF * 2, 0.04, 0.04, 0, 15.0, z); // 架線
  merged(railway, concrete, sharedMat.concrete);
  merged(railway, steel, sharedMat.steel);
  merged(railway, lamps, warm);
  sign(railway, label, 20, 1.5, 0, 7.3, 6.6);
  const green = ctx.mats.green;
  const orange = makeHDRNeonMat(0xff7a1a, 1.1);
  const trains = [
    { group: buildTrain(8, green, warm), len: 8 * CAR_LEN, speed: 16, phase: 0, z: TRACK_Z[0] },
    { group: buildTrain(6, orange, warm), len: 6 * CAR_LEN, speed: -19, phase: 0.45, z: TRACK_Z[1] }
  ];
  for (const t of trains) { t.group.position.z = t.z; railway.add(t.group); }
  fixture(ctx, railway, distance, behind);
  return { railway, trains };
}

export function buildRailway(ctx) {
  return buildRailBridge(ctx, SHINJUKU_OGUARD_POSITION, '新宿大ガード // WEST ← → EAST');
}

// 電車の走行：端から端まで走り、端に着いたら少し間を置いて同じ向きに走り直す
export function updateRailway(parts, elapsed) {
  for (const t of parts.trains) {
    const len = t.len;
    const span = DECK_HALF * 2 + len;
    const period = span / Math.abs(t.speed) + 9; // 9 秒の間隔
    const u = ((elapsed / period + t.phase) % 1) * period * Math.abs(t.speed);
    const x = -DECK_HALF - len / 2 + u;
    t.group.position.x = t.speed > 0 ? x : -x;
    t.group.visible = u < span;
  }
}
