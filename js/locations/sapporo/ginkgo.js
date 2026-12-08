// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { mergeGeos, addCylinderToGeoList } from '../../materials.js';

export function buildGinkgo(ctx) {
  const {
    snowMat,
    trunkMat,
    sapporoGroup,
  } = ctx;
  function createGinkgo(i) {
    const g = new THREE.Group();
    const trunkGeos = [];
    const snowGeos = [];
    const h = 7 + (i % 3) * 0.8;
    addCylinderToGeoList(trunkGeos, 0.16, 0.24, h, 7, 0, h / 2, 0);
    for (let b = 0; b < 8; b++) {
      const y = h * 0.35 + b * h * 0.08;
      const a = b * 2.4;
      const len = 2.2 - b * 0.18;
      addCylinderToGeoList(trunkGeos, 0.03, 0.07, len, 5,
        Math.cos(a) * len * 0.4, y + len * 0.3, Math.sin(a) * len * 0.4, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      const tuft = new THREE.SphereGeometry(0.32, 6, 4);
      tuft.scale(1.3, 0.45, 1.3);
      tuft.translate(Math.cos(a) * len * 0.62, y + len * 0.5, Math.sin(a) * len * 0.62);
      snowGeos.push(tuft);
    }
    g.add(new THREE.Mesh(mergeGeos(trunkGeos), trunkMat));
    g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));
    return g;
  }

  const sapporoGinkgos = [];
  const GINKGO_COUNT = 20;
  [-1, 1].forEach(side => {
    for (let i = 0; i < GINKGO_COUNT; i++) {
      const t = createGinkgo(i);
      t.position.set(side * 12.9, 0.2, -i * (CONFIG.LOOP_DEPTH / GINKGO_COUNT) - (side > 0 ? 11 : 0));
      t.userData.side = side;
      sapporoGroup.add(t);
      sapporoGinkgos.push(t);
    }
  });

  return { sapporoGinkgos };
}
