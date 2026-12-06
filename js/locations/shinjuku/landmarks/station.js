// 南口駅舎：階段状の駅ビル、軒下照明、緑の駅名サイン。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, addBoxToGeoList } from '../../../materials.js';
import { merged, sign, fixture } from './helpers.js';

export function buildStation(ctx) {
  const { warm } = ctx.mats;
  const station = new THREE.Group();
  const walls = [], glass = [], lights = [];
  addBoxToGeoList(walls, 33, 7, 90, 38, 3.5, 0);
  addBoxToGeoList(glass, 29, 14, 82, 40, 14, 0);
  addBoxToGeoList(walls, 36, 0.8, 94, 37, 7.2, 0);
  for (let z = -40; z <= 40; z += 10) {
    addBoxToGeoList(walls, 1, 6, 1, 20, 3, z);
    addBoxToGeoList(lights, 0.35, 0.2, 7, 21, 6.6, z);
  }
  merged(station, walls, sharedMat.concrete);
  merged(station, glass, officeTowerMats[0]);
  merged(station, lights, warm);
  sign(station, '新宿駅 南口 // SHINJUKU', 29, 4, 38, 11, 45.2);
  fixture(ctx, station, 2130, 170);
  return station;
}
