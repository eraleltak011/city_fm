// 新宿駅東口の駅舎と、東西口へ続く地下入口の景観。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, addBoxToGeoList } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS as SITES } from '../../../shinjukuSections.js';
import { merged, sign, streetSign, fixture } from './helpers.js';

export function buildStationExits(ctx) {
  const { warm } = ctx.mats;
  const station = new THREE.Group();
  station.name = 'shinjuku-east-station';
  const stone = [], glass = [], metal = [], lights = [];
  // 道路側に低いコンコースと庇、その奥に階段状の駅ビル。
  addBoxToGeoList(stone, 29, 7, 75, 35.5, 3.5, 0);
  addBoxToGeoList(glass, 23, 11, 64, 39, 12.5, 0);
  addBoxToGeoList(stone, 24, 0.6, 65, 39, 18.2, 0);
  addBoxToGeoList(stone, 4, 0.45, 71, 19.2, 5.6, 0);
  for (let z = -30; z <= 30; z += 10) {
    addBoxToGeoList(stone, 0.55, 5.3, 0.55, 17.5, 2.65, z);
    addBoxToGeoList(lights, 1.8, 0.1, 4, 19, 5.3, z);
    addBoxToGeoList(glass, 0.16, 3.7, 7.4, 20.92, 2.55, z);
    addBoxToGeoList(metal, 0.18, 4.1, 0.16, 20.8, 2.4, z);
  }
  addBoxToGeoList(lights, 0.15, 0.35, 58, 20.6, 6.2, 0);
  merged(station, stone, sharedMat.concrete); merged(station, glass, officeTowerMats[0]);
  merged(station, metal, sharedMat.silverMetal); merged(station, lights, warm);
  streetSign(station, '新宿駅 東口 / SHINJUKU', 27, 3.0, 20.5, 7.8, 0, '#164839', -1);
  sign(station, '新宿駅 東口', 12, 2.1, 27, 6.6, 37.65, '#164839');
  fixture(ctx, station, SITES.stationEast.distance, 100);

  const entries = [];
  const dark = new THREE.MeshStandardMaterial({ color: 0x17212a, roughness: 0.9 });
  for (const [side, site, label] of [
    [-1, SITES.undergroundWest, '新宿駅 西口 地下'],
    [1, SITES.undergroundEast, '新宿駅 東口 地下']
  ]) {
    const entry = new THREE.Group();
    entry.name = side < 0 ? 'shinjuku-west-underground' : 'shinjuku-east-underground';
    const masonry = [], rail = [], steps = [], stripe = [];
    const x = side * 23;
    // 地面を切り抜かず、暗い開口と細い踏み面で地下へ下る奥行きを表現する。
    addBoxToGeoList(masonry, 10, 0.36, 10, x, -0.02, 0);
    addBoxToGeoList(steps, 8, 0.04, 7, x, 0.19, 0);
    for (let n = 0; n < 8; n++) {
      addBoxToGeoList(stripe, 0.11, 0.035, 6.4, x + side * (-3.5 + n), 0.23, 0);
    }
    for (const z of [-4.1, 4.1]) {
      addBoxToGeoList(masonry, 10, 0.75, 0.35, x, 0.38, z);
      addBoxToGeoList(rail, 10, 0.12, 0.12, x, 1.24, z);
      for (const dx of [-4, 0, 4]) addBoxToGeoList(rail, 0.12, 0.9, 0.12, x + dx, 0.8, z);
    }
    // 入口の看板は進行方向と道路側の両方から読める。
    const sx = side * 18.2;
    for (const z of [-3.5, 3.5]) addBoxToGeoList(rail, 0.2, 4.7, 0.2, sx, 2.35, z);
    merged(entry, masonry, sharedMat.concrete); merged(entry, rail, sharedMat.silverMetal);
    merged(entry, steps, dark); merged(entry, stripe, sharedMat.silverMetal);
    streetSign(entry, label, 7.2, 1.65, sx - side * 0.12, 4.25, 0, '#174638', -side);
    sign(entry, side < 0 ? 'WEST EXIT ↓' : 'EAST EXIT ↓', 4.4, 1.2, x, 2.7, 4.2, '#174638');
    fixture(ctx, entry, site.distance, 45);
    entries.push(entry);
  }
  return { station, entries };
}
