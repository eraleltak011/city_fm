// 大ガードの先：思い出横丁。背の低い木造店・赤提灯・暖簾で高層街とリズムを変える。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { merged, sign, streetSign, fixture } from './helpers.js';

export function buildOmoide(ctx) {
  const { warm, woodMat, roofMat, lanternMat, curtainMat } = ctx.mats;
  const alley = new THREE.Group();
  alley.name = 'omoide';
  const walls = [], roofs = [], frames = [], windows = [], lanterns = [], caps = [], curtains = [];
  addBoxToGeoList(frames, 40, 0.15, 74, -38, 0.15, 0);
  // 道路沿いに左右3軒ずつ。中央の横丁入口を開けて奥の店まで見通す。
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = side * (12 + i * 9);
      const h = 4.5 + (i % 2) * 1.1;
      addBoxToGeoList(walls, 12, h, 8.4, -25, h / 2 + 0.2, z);
      addBoxToGeoList(roofs, 13.5, 0.45, 9, -24.5, h + 0.5, z, 0, 0, 0.06);
      addBoxToGeoList(windows, 0.15, 1.6, 6.3, -18.9, 2, z);
      addBoxToGeoList(frames, 2.5, 0.25, 8.7, -18.5, 3.8, z);
      for (const offset of [-3, 0, 3]) {
        addBoxToGeoList(frames, 0.25, 3.5, 0.18, -18.6, 1.95, z + offset);
      }
      for (const offset of [-2, 0, 2]) {
        addBoxToGeoList(curtains, 0.08, 0.85, 1.85, -18.25, 2.75, z + offset);
      }
      addBoxToGeoList(lanterns, 0.18, 0.85, 5.8, -17.8, 3.3, z);
      // 上下に口金の付いた提灯。材質別結合で数が増えてもメッシュは増やさない。
      for (const offset of [-2.5, 2.5]) {
        addCylinderToGeoList(lanterns, 0.34, 0.34, 0.85, 8, -17.3, 3.2, z + offset);
        for (const y of [2.72, 3.68]) addCylinderToGeoList(caps, 0.25, 0.25, 0.12, 8, -17.3, y, z + offset);
      }
      streetSign(alley, ['やきとり', 'もつ煮', '酒処'][i], 5, 0.9, -17.65, 3.3, z, '#552019');
    }
    // 路地の両側に奥へ続く小さな店と軒下の灯り。
    for (let i = 0; i < 3; i++) {
      const x = -36 - i * 8;
      addBoxToGeoList(walls, 7.5, 4.2, 11, x, 2.3, side * 12);
      addBoxToGeoList(roofs, 8, 0.35, 12, x, 4.6, side * 12);
      addBoxToGeoList(windows, 5.8, 1.5, 0.15, x, 2, side * 6.4);
      addCylinderToGeoList(lanterns, 0.3, 0.3, 0.8, 8, x, 3.3, side * 5.8);
    }
    addBoxToGeoList(frames, 0.35, 5.6, 0.35, -18, 2.8, side * 6.5);
  }
  addBoxToGeoList(frames, 0.6, 0.5, 14.5, -18, 5.6, 0);
  merged(alley, walls.concat(caps), woodMat);
  merged(alley, roofs, roofMat);
  merged(alley, frames, sharedMat.steel);
  merged(alley, windows, warm);
  merged(alley, lanterns, lanternMat);
  merged(alley, curtains, curtainMat);
  streetSign(alley, '思い出横丁', 13, 2.1, -17.5, 5.1, 0, '#174636');
  sign(alley, '思い出横丁', 10, 2.2, -25, 4, 34.4, '#174636');
  fixture(ctx, alley, SHINJUKU_STREET_LANDMARKS.omoide.distance, 100);
  return alley;
}
