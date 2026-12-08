// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { palmFrondGeometry } from '../../vegetationGeometry.js';
import { mergeGeos, addCylinderToGeoList } from '../../materials.js';

export function buildPalms(ctx) {
  const {
    atamiMat,
    beachUplightMat,
    atamiGroup,
  } = ctx;
  function createPalm(height, lean) {
    const g = new THREE.Group();
    const trunkGeos = [];
    const segs = 6;
    const segH = height / segs;
    for (let k = 0; k < segs; k++) {
      const t = k / segs;
      addCylinderToGeoList(trunkGeos, 0.2 - t * 0.06, 0.24 - t * 0.06, segH * 1.02, 7,
        lean * t * t * height * 0.35, segH * (k + 0.5), 0, 0, 0, -lean * 0.25);
    }
    g.add(new THREE.Mesh(mergeGeos(trunkGeos), atamiMat.palmTrunk));

    const topX = lean * height * 0.35;
    const frondGeos = [];
    const frondCount = 9;
    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2;
      const geo = palmFrondGeometry(3.1 + (f % 3) * 0.22, f);
      geo.rotateZ(-0.1 - (f % 2) * 0.07);
      geo.rotateY(ang);
      geo.translate(topX, height, 0);
      frondGeos.push(geo);
    }
    g.add(new THREE.Mesh(mergeGeos(frondGeos), atamiMat.palmFrond));

    const uplight = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), beachUplightMat);
    uplight.position.y = 0.05;
    g.add(uplight);
    return g;
  }

  const atamiPalms = [];
  const PALM_COUNT = 20;
  for (let i = 0; i < PALM_COUNT; i++) {
    const palm = createPalm(7.2 + (i % 3) * 1.1, (i % 2 === 0 ? -1 : 1) * (0.12 + (i % 4) * 0.04));
    palm.position.set(-15.6 + (i % 2) * 1.6, 0.22, -i * (CONFIG.LOOP_DEPTH / PALM_COUNT));
    atamiGroup.add(palm);
    atamiPalms.push(palm);
  }

  return { atamiPalms };
}
