// 東口：伊勢丹をモチーフに、縦の付柱・アーチ窓・段状の塔屋を持つ百貨店。
// 看板は進行方向の正面と道路側の両方へ向け、通過中にも建物を識別できる。
import * as THREE from 'three';
import { officeTowerMats, addBoxToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS } from '../../../shinjukuSections.js';
import { merged, sign, streetSign, fixture } from './helpers.js';

export function buildIsetan(ctx) {
  const { warm, stoneMat } = ctx.mats;
  const department = new THREE.Group();
  department.name = 'isetan';
  const walls = [], windows = [], trim = [], lights = [];
  addBoxToGeoList(walls, 32, 27, 74, 35, 13.5, 0);
  addBoxToGeoList(walls, 27, 3, 68, 37, 28.5, 0);
  addBoxToGeoList(walls, 10, 6, 16, 30, 32, 20);
  addBoxToGeoList(walls, 7, 2, 13, 30, 36, 20);
  for (let z = -33; z <= 33; z += 6) {
    addBoxToGeoList(trim, 0.8, 28.5, 0.7, 18.6, 14.25, z);
    addBoxToGeoList(trim, 1.3, 1.5, 1.4, 18.4, 28, z);
    for (let floor = 0; floor < 6; floor++) {
      addBoxToGeoList(windows, 0.18, 2.2, 3.8, 18.85, 7.2 + floor * 3.3, z + 0.3);
    }
    // 1Fのショーウィンドウと半円アーチの装飾。
    addBoxToGeoList(lights, 0.15, 2.8, 3.6, 18.8, 2, z);
    const arch = new THREE.TorusGeometry(1.85, 0.16, 4, 12, Math.PI);
    arch.rotateY(Math.PI / 2);
    arch.translate(18.55, 3.4, z);
    trim.push(arch);
  }
  for (const y of [5, 10.6, 20.5, 26.8, 30]) {
    addBoxToGeoList(trim, 33.5, 0.45, 75.5, 34.5, y, 0);
  }
  // 前方から見える妻面にも窓と付柱を回す。
  for (let x = 23; x <= 47; x += 6) {
    addBoxToGeoList(trim, 0.7, 27, 0.7, x, 13.5, 37.3);
    for (let y = 8; y < 25; y += 3.3) {
      addBoxToGeoList(windows, 3.8, 2.2, 0.18, x + 0.4, y, 37.1);
    }
  }
  addBoxToGeoList(trim, 4.5, 0.5, 13, 17.5, 4.6, 0);
  addBoxToGeoList(lights, 0.25, 0.18, 72, 18.1, 5.35, 0);
  merged(department, walls.concat(trim), stoneMat);
  merged(department, windows, officeTowerMats[0]);
  merged(department, lights, warm);
  sign(department, 'ISETAN 伊勢丹', 25, 3.8, 35, 24, 37.7, '#33291e');
  streetSign(department, 'ISETAN 伊勢丹', 26, 3.2, 18.05, 24, 0, '#33291e', -1);
  fixture(ctx, department, SHINJUKU_STREET_LANDMARKS.isetan.distance, 100);
  return department;
}
