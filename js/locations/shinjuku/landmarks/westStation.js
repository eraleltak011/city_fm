// 新宿駅西口をモチーフにした駅舎とバスターミナル。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, addBoxToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS as SITES } from '../../../shinjukuSections.js';
import { fixture, merged, sign, streetSign } from './helpers.js';

export function buildWestStation(ctx) {
  const g = new THREE.Group();
  g.name = 'shinjuku-west-station';
  const walls = [], glass = [], frame = [], lights = [];
  // 低い改札階、駅ビルのガラス面、車寄せへ張り出す大きな庇。
  addBoxToGeoList(walls, 30, 7, 80, -36, 3.5, 0);
  addBoxToGeoList(glass, 24, 14, 66, -40, 14, 0);
  addBoxToGeoList(walls, 26, 0.65, 68, -40, 21.2, 0);
  addBoxToGeoList(walls, 6, 0.45, 72, -20.5, 5.4, 0);
  for (let z = -30; z <= 30; z += 10) {
    addBoxToGeoList(walls, 0.55, 5.15, 0.55, -17.8, 2.6, z);
    addBoxToGeoList(glass, 0.16, 3.4, 7.2, -20.92, 2.4, z);
    addBoxToGeoList(frame, 0.18, 4.0, 0.16, -20.8, 2.3, z);
    addBoxToGeoList(lights, 2.5, 0.12, 3.5, -20, 5.1, z);
  }
  // バス乗り場の上屋と、運転席から見える停留所の柱。
  addBoxToGeoList(walls, 6.5, 0.35, 26, -24.5, 3.7, 29);
  for (const z of [18, 27, 36]) {
    addBoxToGeoList(frame, 0.24, 3.5, 0.24, -21.5, 1.75, z);
    addBoxToGeoList(lights, 0.3, 0.12, 3.2, -23, 3.5, z);
  }
  merged(g, walls, sharedMat.concrete);
  merged(g, glass, officeTowerMats[0]);
  merged(g, frame, sharedMat.silverMetal);
  merged(g, lights, ctx.mats.warm);
  streetSign(g, '新宿駅 西口 / SHINJUKU', 28, 3.0, -20.65, 7.7, 0, '#164839', 1);
  sign(g, '新宿駅 西口 BUS TERMINAL', 14, 2, -28, 6.8, 40.2, '#164839');
  fixture(ctx, g, SITES.stationWest.distance, 110);
  return g;
}
