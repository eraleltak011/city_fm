// 西新宿のオフィス群。沿道を開けても高層街の奥行きが続く。
import * as THREE from 'three';
import { sharedMat, officeTowerMats, addBoxToGeoList } from '../../../materials.js';
import { addPodiumFacade, getLobbyGlassMat } from '../../../modelDetails.js';
import { merged, fixture } from './helpers.js';

export function buildWestOffices(ctx) {
  for (let i = 0; i < 8; i++) {
    const group = new THREE.Group();
    const concrete = [], windows = [], glass = [], metal = [], light = [];
    for (const side of [-1, 1]) {
      const h = 48 + (i % 3) * 19;
      const x = side * (33 + (i % 2) * 16);
      addBoxToGeoList(windows, 19, h, 27, x, h / 2, 0);
      addBoxToGeoList(concrete, 23, 5, 30, x, 2.5, 0);
      addPodiumFacade({ conc: concrete, glass, metal, light },
        { cx: x, w: 23, d: 30, h: 5, faces: [[-side, 0], [0, 1], [0, -1]], bay: 3.8 });
      // 縦のフィンは窓の柱間（3m）の境目にそろえる
      for (let fx = Math.ceil((x - 8.5) / 3) * 3; fx < x + 8.5; fx += 3) {
        addBoxToGeoList(concrete, 0.35, h - 5, 27.5, fx, 5 + (h - 5) / 2, 0);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBoxToGeoList(concrete, 1.0, h - 5, 1.0, x + sx * 9.3, 5 + (h - 5) / 2, sz * 13.3);
    }
    merged(group, concrete, sharedMat.concrete);
    merged(group, windows, officeTowerMats[i % officeTowerMats.length]);
    merged(group, glass, getLobbyGlassMat());
    merged(group, metal, sharedMat.silverMetal);
    merged(group, light, sharedMat.neonWhite);
    fixture(ctx, group, 90 + i * 120, 100);
  }
}
