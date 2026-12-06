// 中央公園：街路の左側に低い生垣、樹冠、暖色の園路照明。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { addBranch } from '../../../vegetationGeometry.js';
import { modelMats, addTreeCrown } from '../../../modelDetails.js';
import { merged, sign, fixture } from './helpers.js';

export function buildPark(ctx) {
  const { warm, foliage } = ctx.mats;
  for (let i = 0; i < 8; i++) {
    const group = new THREE.Group();
    const trunks = [], crowns = [], lamps = [], lampPoles = [];
    for (let j = 0; j < 10; j++) {
      const x = -23 - (j % 3) * 12;
      const z = -48 + Math.floor(j / 3) * 29;
      addBranch(trunks, x, 0, z, x + 0.16, 5.5, z - 0.1, 0.28, 0.1);
      addTreeCrown(crowns, x, 7.3, z, 3.1 + (j % 3) * 0.25, j + i);
      // 上向きの枝が幹から樹冠へつながる。
      for (let branch = 0; branch < 4; branch++) {
        const angle = branch * 2.4 + j;
        const bx = x + Math.cos(angle) * 1.8, bz = z + Math.sin(angle) * 1.8;
        addBranch(trunks, x, 3.7, z, bx, 6.5 + branch % 2 * 0.6, bz, 0.11, 0.035);
        addBranch(trunks, bx, 6.5 + branch % 2 * 0.6, bz, bx + Math.cos(angle) * 0.7, 7.6, bz + Math.sin(angle) * 0.7, 0.035, 0.01);
      }
    }
    addBoxToGeoList(crowns, 1.5, 1.1, 106, -18.5, 0.55, 0);
    for (const z of [-38, 0, 38]) {
      addBoxToGeoList(lampPoles, 0.18, 4, 0.18, -20, 2, z);
      addBoxToGeoList(lamps, 0.8, 0.5, 0.8, -20, 4, z);
    }
    merged(group, trunks, modelMats.bark);
    merged(group, lampPoles, sharedMat.steel);
    merged(group, crowns, foliage);
    merged(group, lamps, warm);
    if (i === 1) sign(group, '新宿中央公園', 13, 2.4, -28, 3.5, 20);
    fixture(ctx, group, 1020 + i * 120, 130);
  }
}
