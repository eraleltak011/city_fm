import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';
import { addWaterfrontSign } from './waterfrontCommon.js';

// デックスをモチーフにした段々テラス。ホテルの垂直線と違う低い水平線を作る。
export function buildDecks({ group }, palette) {
  const g = new THREE.Group();
  g.name = 'odaiba-decks';
  const walls = [], floors = [], rails = [], windows = [], awnings = [];
  addBoxToGeoList(walls, 42, 3, 112, 0, -1.8, 0);
  for (let floor = 0; floor < 3; floor++) {
    const x = floor * 4;
    const y = floor * 4;
    addBoxToGeoList(walls, 24 - floor * 4, 3.6, 96 - floor * 8, x + 6, y + 1.8, 0);
    addBoxToGeoList(floors, 32 - floor * 4, 0.32, 104 - floor * 8, x, y + 3.7, 0);
    addBoxToGeoList(windows, 0.15, 2.4, 90 - floor * 8, x - 6.1 + floor * 2, y + 1.9, 0);
    const edge = x - (32 - floor * 4) / 2;
    addBoxToGeoList(rails, 0.12, 0.12, 104 - floor * 8, edge, y + 4.7, 0);
    for (let z = -44 + floor * 4; z <= 44 - floor * 4; z += 8) {
      addBoxToGeoList(rails, 0.1, 1, 0.1, edge, y + 4.2, z);
      addBoxToGeoList(awnings, 4, 0.18, 5, edge + 3, y + 3, z, 0, 0, -0.12);
    }
  }
  // 海を眺める幅広の外階段（道路の外側に収める）。
  for (let step = 0; step < 12; step++) {
    addBoxToGeoList(floors, 0.65, (step + 1) * 0.31, 12, -19 + step * 0.65, step * 0.155, 32);
  }
  addMerged(g, walls, palette.ivory); addMerged(g, floors, palette.wood);
  addMerged(g, rails, sharedMat.silverMetal); addMerged(g, windows, palette.window);
  addMerged(g, awnings, palette.teal);
  addWaterfrontSign(g, 'DECKS / SEASIDE TERRACE', 12.8, 30, -4);
  g.position.x = 43;
  group.add(g);
  return g;
}
