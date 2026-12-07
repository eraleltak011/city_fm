// 大ガード：本線を跨ぐ鉄道橋。下面・背面にも構造材を設ける。上を電車が往復する。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { merged, sign, fixture } from './helpers.js';
import { SHINJUKU_OGUARD_POSITION } from '../../../shinjukuSections.js';

export function buildRailway(ctx) {
  const { warm, green } = ctx.mats;
  const railway = new THREE.Group();
  const train = new THREE.Group();
  const steel = [], concrete = [];
  for (const x of [-16, 16]) {
    addBoxToGeoList(concrete, 3, 8, 15, x, 4, 0);
  }
  addBoxToGeoList(concrete, 104, 0.9, 13, 0, 8.4, 0);
  for (const z of [-6, 6]) {
    addBoxToGeoList(steel, 104, 2, 0.5, 0, 9.5, z);
    for (let x = -49; x < 50; x += 7) {
      addBoxToGeoList(steel, 0.45, 3, 0.5, x, 10, z);
    }
  }
  merged(railway, concrete, sharedMat.concrete);
  merged(railway, steel, sharedMat.steel);
  sign(railway, '新宿大ガード // WEST ← → EAST', 20, 1.5, 0, 7.3, 6.6);
  const bodies = [], stripes = [], windows = [];
  for (let car = 0; car < 4; car++) {
    const x = (car - 1.5) * 19;
    addBoxToGeoList(bodies, 18, 3.2, 3.4, x, 11.2, 0);
    addBoxToGeoList(stripes, 18.1, 0.45, 3.5, x, 10.6, 0);
    for (let w = -7; w <= 7; w += 3.5) {
      addBoxToGeoList(windows, 2.3, 1.1, 3.55, x + w, 11.6, 0);
    }
  }
  merged(train, bodies, sharedMat.silverMetal);
  merged(train, stripes, green);
  merged(train, windows, warm);
  railway.add(train);
  fixture(ctx, railway, SHINJUKU_OGUARD_POSITION, 150);
  return { railway, train };
}

// 電車の往復
export function updateRailway(parts, elapsed) {
  parts.train.position.x = Math.sin(elapsed * 0.22) * 12;
}
