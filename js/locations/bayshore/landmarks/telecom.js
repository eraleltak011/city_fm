import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';
import { addWaterfrontSign } from './waterfrontCommon.js';

// テレコムセンター風の門型輪郭。中央の抜けで、箱ビルの連続を切る。
export function buildTelecomGate({ group }, palette) {
  const g = new THREE.Group();
  g.name = 'odaiba-telecom-gate';
  const walls = [], glass = [], grid = [], lights = [];
  addBoxToGeoList(walls, 60, 3, 72, 0, -1.8, 0);
  addBoxToGeoList(walls, 42, 5, 64, 0, 2.2, 0);
  // 進行方向に並ぶ2塔。道路側から門の開口が見える。
  for (const z of [-22, 22]) {
    addBoxToGeoList(glass, 26, 68, 17, 0, 38, z);
    for (let y = 9; y <= 72; y += 4) addBoxToGeoList(grid, 26.4, 0.3, 17.4, 0, y, z);
    for (const dz of [-7, -3.5, 0, 3.5, 7]) addBoxToGeoList(grid, 0.25, 68, 0.25, -13.25, 38, z + dz);
    addBoxToGeoList(lights, 0.18, 68, 0.18, -13.5, 38, z - 8.5);
  }
  addBoxToGeoList(walls, 28, 9, 62, 0, 75, 0);
  addBoxToGeoList(glass, 28.3, 3, 60, 0, 75, 0);
  addBoxToGeoList(lights, 28.5, 0.25, 62.5, 0, 80, 0);
  addMerged(g, walls, palette.ivory); addMerged(g, glass, palette.glass);
  addMerged(g, grid, palette.stone); addMerged(g, lights, sharedMat.neonCyan);
  addWaterfrontSign(g, 'TELECOM CENTER', 76, 24, -14.3);
  g.position.x = 57;
  group.add(g);
  return g;
}
