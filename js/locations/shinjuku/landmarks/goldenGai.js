// ゴールデン街をモチーフにした狭い路地と小さなバーの街並み。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList, addCylinderToGeoList, makeHDRNeonMat } from '../../../materials.js';
import { SHINJUKU_STREET_LANDMARKS as SITES } from '../../../shinjukuSections.js';
import { merged, fixture } from './helpers.js';
import { createSignAtlas, addAtlasQuad } from './signAtlas.js';

export function buildGoldenGai(ctx) {
  const group = new THREE.Group();
  group.name = 'shinjuku-golden-gai';
  const atlas = createSignAtlas();
  const walls = [], roofs = [], framing = [], windows = [], lanterns = [], signs = [], paving = [];
  const names = ['BAR 月', 'ジャズ 燈', '珈琲 夜', '小さな酒場', '音楽室', 'BAR 青', 'スナック 星', 'カウンター'];
  const colors = ['#352522', '#253547', '#49352b', '#333b2e'];
  // 三つの路地入口を空けて小さな2階建てを配置。
  const openings = [-27, 0, 27];
  for (let i = 0; i < 14; i++) {
    const z = -45 + i * 7;
    if (openings.some(o => Math.abs(o - z) < 4)) continue;
    const h = 5.1 + (i % 3) * 0.8;
    addBoxToGeoList(walls, 8, h, 6.4, -21.3, h / 2, z);
    addBoxToGeoList(roofs, 8.4, 0.18, 6.7, -21.2, h + 0.1, z, 0, 0, (i % 2 ? 1 : -1) * 0.06);
    addBoxToGeoList(windows, 0.1, 2.1, 3.5, -17.25, 1.6, z);
    addBoxToGeoList(windows, 0.1, 0.9, 2.4, -17.25, h - 1.1, z);
    addBoxToGeoList(framing, 1.2, 0.16, 5.8, -16.8, 3.1, z, 0, 0, -0.12);
    const color = colors[i % colors.length];
    addAtlasQuad(signs, atlas.board(names[i % names.length], color, '#fff3d9', '#d8b98a'), 4.6, 1.0, -17.1, 3.7, z, 'road');
    // 手前から近づく車に見える袖看板。
    addAtlasQuad(signs, atlas.vertical(names[i % names.length], color, '#fff4df', '#d8b98a'), 0.8, 2.8, -15.8, 4.5, z + 2.3, 'ahead');
    addCylinderToGeoList(lanterns, 0.28, 0.32, 0.7, 8, -16.3, 2.6, z - 2);
  }
  for (const z of openings) {
    // 路地の舗装と、両側の奥へ重なる店・小さな窓。
    addBoxToGeoList(paving, 31, 0.08, 5.0, -32.5, 0.12, z);
    for (let k = 0; k < 5; k++) {
      const x = -21 - k * 5.3;
      for (const side of [-1, 1]) {
        const h = 4.5 + ((k + side + 3) % 3) * 0.65;
        addBoxToGeoList(walls, 5, h, 3.2, x, h / 2, z + side * 4.1);
        addBoxToGeoList(roofs, 5.2, 0.18, 3.4, x, h + 0.12, z + side * 4.1);
        addBoxToGeoList(windows, 3.2, 1.8, 0.1, x, 1.6, z + side * 2.46);
      }
      addBoxToGeoList(framing, 0.06, 0.06, 5, x, 4.7, z);
      addCylinderToGeoList(lanterns, 0.2, 0.22, 0.52, 8, x, 4.25, z);
    }
    addAtlasQuad(signs, atlas.board('新宿 ゴールデン街', '#2f2019', '#fff1d0', '#dca85c'), 5.8, 1.3, -17.0, 5.5, z, 'road');
    addAtlasQuad(signs, atlas.vertical('ゴールデン街', '#29342b', '#fff1d0', '#dca85c'), 0.95, 3.7, -15.5, 5.2, z + 2.8, 'ahead');
  }
  const warm = makeHDRNeonMat(0xffb66b, 1.05);
  merged(group, walls, ctx.mats.woodMat); merged(group, roofs, ctx.mats.roofMat);
  merged(group, framing, sharedMat.steel); merged(group, windows, warm);
  merged(group, lanterns, ctx.mats.lanternMat); merged(group, paving, sharedMat.concrete);
  merged(group, signs, new THREE.MeshBasicMaterial({ map: atlas.finish(), side: THREE.DoubleSide, toneMapped: false }));
  fixture(ctx, group, SITES.goldenGai.distance, 100);
  return group;
}
