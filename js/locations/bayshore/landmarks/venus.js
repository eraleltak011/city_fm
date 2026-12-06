import * as THREE from 'three';
import { addBoxToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';
import { addWaterfrontSign } from './waterfrontCommon.js';

// ヴィーナスフォート風：暖色の街路壁、アーケード、時計塔。
export function buildVenusQuarter({ group }, palette) {
  const g = new THREE.Group();
  g.name = 'odaiba-venus-quarter';
  const walls = [], trim = [], windows = [], roofs = [];
  addBoxToGeoList(trim, 45, 3, 108, 0, -1.8, 0);
  for (let i = 0; i < 7; i++) {
    const z = -42 + i * 14;
    const h = [14, 18, 16, 22, 16, 18, 14][i];
    addBoxToGeoList(walls, 24, h, 13, 0, h / 2 - 0.3, z);
    addBoxToGeoList(trim, 25, 0.6, 13.5, 0, h - 0.3, z);
    addBoxToGeoList(roofs, 25, 1.1, 14, 0, h + 0.5, z);
    for (let y = 8; y < h - 1; y += 4) {
      for (const dz of [-3.8, 0, 3.8]) addBoxToGeoList(windows, 0.14, 2.4, 1.6, -12.1, y, z + dz);
    }
    // 窓の上の半円アーチ。奥にガラス、手前に細い石の輪郭。
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3, 0.38, 5, 12, Math.PI), palette.ivory);
    arch.rotation.y = -Math.PI / 2;
    arch.position.set(-13, 4.2, z);
    g.add(arch);
    addBoxToGeoList(windows, 0.12, 5, 5.3, -12.2, 2.8, z);
    for (const dz of [-3, 3]) addBoxToGeoList(trim, 1, 4.5, 0.8, -13, 2, z + dz);
  }
  addMerged(g, walls, palette.coral); addMerged(g, trim, palette.ivory);
  addMerged(g, windows, palette.window); addMerged(g, roofs, palette.roof);
  const clock = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), palette.ivory);
  clock.add(face);
  const hands = [];
  addBoxToGeoList(hands, 0.12, 1.6, 0.1, 0, 0.7, 0.08);
  addBoxToGeoList(hands, 1.2, 0.12, 0.1, -0.5, 0, 0.08);
  addMerged(clock, hands, palette.roof);
  clock.rotation.y = -Math.PI / 2; clock.position.set(-12.3, 18, 0);
  g.add(clock);
  addWaterfrontSign(g, 'VENUS / PORT TOWN', 10.8, 25, -13.1, 23);
  g.position.x = 46;
  group.add(g);
  return g;
}
