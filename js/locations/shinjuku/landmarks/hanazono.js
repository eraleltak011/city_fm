// 花園神社風の境内：高層ビルの間に空を開け、鳥居と低い反り屋根を見せる。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { addBranch } from '../../../vegetationGeometry.js';
import { modelMats, addTreeCrown } from '../../../modelDetails.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { merged, streetSign, fixture } from './helpers.js';

export function buildHanazono(ctx) {
  const { warm, foliage, vermilionMat, roofMat } = ctx.mats;
  const shrine = new THREE.Group();
  shrine.name = 'hanazono';
  const red = [], roofs = [], stone = [], lamps = [], trees = [], trunks = [];
  addBoxToGeoList(stone, 48, 0.35, 74, -42, 0.18, 0);
  addBoxToGeoList(stone, 37, 0.15, 8, -36, 0.4, 0);
  // 鳥居は道路へ向いた参道上に並ぶ。横木はZ方向、参道はX方向。
  for (const x of [-23, -34]) {
    for (const z of [-6, 6]) {
      addCylinderToGeoList(red, 0.35, 0.48, 8, 8, x, 4, z);
      addBoxToGeoList(stone, 1.2, 0.45, 1.2, x, 0.5, z);
    }
    addBoxToGeoList(red, 0.65, 0.55, 14, x, 6.3, 0);
    addBoxToGeoList(red, 0.95, 0.75, 17, x, 8, 0);
    addBoxToGeoList(red, 0.4, 1.5, 0.5, x, 7.1, 0);
    for (const z of [-7.5, 7.5]) {
      addBoxToGeoList(roofs, 1.1, 0.3, 3.2, x, 8.5, z, z < 0 ? 0.12 : -0.12);
    }
  }
  addBoxToGeoList(stone, 18, 1, 24, -53, 0.8, 0);
  addBoxToGeoList(red, 15, 6, 20, -53, 4, 0);
  addBoxToGeoList(lamps, 0.15, 2.8, 9, -45.4, 3.8, 0);
  for (const z of [-9, -3, 3, 9]) addBoxToGeoList(red, 0.7, 6.5, 0.6, -44.8, 4, z);
  for (const side of [-1, 1]) {
    addBoxToGeoList(roofs, 12, 0.8, 26, -53 + side * 5.3, 8.2, 0, 0, 0, -side * 0.3);
    addBoxToGeoList(roofs, 3, 0.55, 27, -53 + side * 11, 6.85, 0, 0, 0, side * 0.12);
    for (const x of [-25, -37]) {
      addBoxToGeoList(stone, 0.5, 2.4, 0.5, x, 1.6, side * 14);
      addBoxToGeoList(lamps, 1, 0.9, 1, x, 3, side * 14);
      addBoxToGeoList(roofs, 1.5, 0.3, 1.5, x, 3.6, side * 14);
    }
    for (let i = 0; i < 4; i++) {
      const x = -28 - i * 10, z = side * 28;
      addBranch(trunks, x, 0.3, z, x, 5, z, 0.35, 0.12);
      addTreeCrown(trees, x, 6.5, z, 3.3, i);
    }
  }
  merged(shrine, red, vermilionMat);
  merged(shrine, roofs, roofMat);
  merged(shrine, stone, sharedMat.concrete);
  merged(shrine, lamps, warm);
  merged(shrine, trees, foliage);
  merged(shrine, trunks, modelMats.bark);
  streetSign(shrine, '花園神社', 4, 1.4, -22.4, 7, 0, '#491a18');
  fixture(ctx, shrine, SHINJUKU_STREET_LANDMARKS.hanazono.distance, 110);
  return shrine;
}
