// =========================================================================
// 歩道橋（新宿）：本線をまたぐ横断歩道橋。運転席から見ると、遠くから行き先の青看板が近づき、
//   頭上を通り過ぎる。左右の歩道へ降りる階段と橋脚で、道路を横切る方向（x）の立体感を出す。
//   周回距離に固定配置する（街区の中ほど＝交差点のあいだ）。材質は全橋で共有する。
// =========================================================================
import * as THREE from 'three';
import { sharedMat, createSignTexture, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';
import { placeInShinjuku } from '../../shinjukuSections.js';
import { addRoadLight } from '../../roadGlow.js';

// [周回距離, 青看板の文字, 補助文字]
const BRIDGES = [
  [330, '西新宿', '← NISHI-SHINJUKU'],
  [1290, '新宿駅 西口', 'SHINJUKU WEST →'],
  [2490, '新宿駅東口', 'SHINJUKU EAST EXIT'],
  [3810, '歌舞伎町', 'KABUKICHO →'],
  [4410, '新宿大ガード西', '← SHINJUKU O-GUARD']
];
const DECK_Y = 5.6;
const HALF = 15.6;   // 橋桁の半長（x）
const WIDTH = 3.0;   // 通路の幅（z）
const STAIR_X = 13.4;
const STEPS = 18;

export function buildFootbridges(ctx) {
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x2f6f8f, roughness: 0.45, metalness: 0.35 });
  const deckLightMat = makeHDRNeonMat(0xfff1d6, 1.6);
  const trimMat = sharedMat.neonCyan;

  // 1基ぶんのジオメトリ（看板以外）を作り、全橋で共有する
  const girder = [], steel = [], lamps = [], trim = [];
  // 床版と両側の桁（側面の化粧板）
  addBoxToGeoList(girder, HALF * 2, 0.45, WIDTH, 0, DECK_Y, 0);
  for (const s of [-1, 1]) {
    addBoxToGeoList(girder, HALF * 2, 1.05, 0.14, 0, DECK_Y + 0.05, s * (WIDTH / 2 + 0.07));
    // 桁の下端を走る細いネオン（夜でも橋の形が浮かぶ）
    addBoxToGeoList(trim, HALF * 2, 0.07, 0.07, 0, DECK_Y - 0.5, s * (WIDTH / 2 + 0.12));
    // 手すり：上段の笠木と縦格子
    addBoxToGeoList(steel, HALF * 2, 0.08, 0.08, 0, DECK_Y + 1.25, s * (WIDTH / 2 - 0.05));
    for (let x = -HALF + 0.4; x <= HALF - 0.4; x += 0.55) {
      addBoxToGeoList(steel, 0.04, 0.7, 0.04, x, DECK_Y + 0.9, s * (WIDTH / 2 - 0.05));
    }
  }
  // 橋脚（歩道の縁石ぎわ）
  for (const px of [-10.5, 10.5]) {
    for (const pz of [-0.9, 0.9]) addCylinderToGeoList(girder, 0.3, 0.34, DECK_Y - 0.2, 10, px, (DECK_Y - 0.2) / 2, pz);
    addBoxToGeoList(girder, 0.6, 0.5, WIDTH + 0.4, px, DECK_Y - 0.45, 0);
  }
  // 桁下の照明（路面に光だまりを落とす）
  for (const lx of [-6, 0, 6]) addBoxToGeoList(lamps, 1.4, 0.06, 0.5, lx, DECK_Y - 0.25, 0);
  // 左右の階段：橋のたもとから手前（+z）へ歩道に降りる
  for (const s of [-1, 1]) {
    const run = 0.56, rise = DECK_Y / STEPS;
    for (let k = 0; k < STEPS; k++) {
      const y = DECK_Y - (k + 1) * rise;
      addBoxToGeoList(girder, 2.0, rise, run, s * STAIR_X, y + rise / 2, WIDTH / 2 + run * (k + 0.5));
    }
    const len = STEPS * run;
    const slope = Math.atan2(DECK_Y, len);
    const mid = WIDTH / 2 + len / 2;
    for (const e of [-1, 1]) {
      // 階段の側板と手すり（斜め）
      addBoxToGeoList(girder, 0.12, 0.8, Math.hypot(len, DECK_Y), s * STAIR_X + e * 1.05, DECK_Y / 2 + 0.1, mid, slope, 0, 0);
      addBoxToGeoList(steel, 0.06, 0.06, Math.hypot(len, DECK_Y), s * STAIR_X + e * 1.05, DECK_Y / 2 + 1.0, mid, slope, 0, 0);
    }
    // 階段の踊り場の柱
    addCylinderToGeoList(girder, 0.18, 0.2, DECK_Y / 2, 8, s * STAIR_X, DECK_Y / 4, mid);
  }
  const shared = {
    girder: mergeGeos(girder), steel: mergeGeos(steel), lamps: mergeGeos(lamps), trim: mergeGeos(trim)
  };

  const bridges = BRIDGES.map(([distance, name, sub]) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(shared.girder, girderMat), new THREE.Mesh(shared.steel, sharedMat.steel),
      new THREE.Mesh(shared.lamps, deckLightMat), new THREE.Mesh(shared.trim, trimMat));
    // 手前（近づく車）へ向く青い行き先看板
    const tex = createSignTexture(name, '#0c3f8a', '#ffffff', '#ffffff', false, { subText: sub });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.7),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    plate.position.set(-3.2, DECK_Y + 0.15, WIDTH / 2 + 0.16);
    g.add(plate);
    for (const lx of [-6, 6]) addRoadLight(g, lx, DECK_Y - 0.3, 0, 0xfff1d6, { pool: true, poolSize: 8, strength: 0.7 });
    g.userData.distance = distance;
    ctx.group.add(g);
    return g;
  });
  return bridges;
}

export function updateFootbridges(bridges, lapDistance) {
  for (let i = 0; i < bridges.length; i++) {
    placeInShinjuku(bridges[i], bridges[i].userData.distance, lapDistance, 60);
  }
}
