// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { sharedMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';

export function buildIllumination(ctx) {
  const {
    trunkMat,
    illumWarmMat,
    illumBlueMat,
    illumPinkMat,
    sapporoGroup,
    rand,
  } = ctx;
  function createIllumTree(i) {
    const g = new THREE.Group();
    const trunkGeos = [];
    const h = 6 + (i % 3) * 1.5;
    addCylinderToGeoList(trunkGeos, 0.18, 0.28, h * 0.5, 7, 0, h * 0.25, 0);
    // 枝分かれ
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      addCylinderToGeoList(trunkGeos, 0.05, 0.1, h * 0.45, 5,
        Math.cos(a) * 0.8, h * 0.55, Math.sin(a) * 0.8, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    g.add(new THREE.Mesh(mergeGeos(trunkGeos), trunkMat));
    // 樹冠を覆う電飾の粒
    const dotGeos = [];
    for (let k = 0; k < 70; k++) {
      const t = rand();
      const a = rand() * Math.PI * 2;
      const r = (1 - Math.abs(t - 0.45) * 1.6) * (2.0 + (i % 2) * 0.5);
      const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
      geo.translate(Math.cos(a) * r, h * 0.35 + t * h * 0.75, Math.sin(a) * r);
      dotGeos.push(geo);
    }
    g.add(new THREE.Mesh(mergeGeos(dotGeos), [illumWarmMat, illumBlueMat, illumPinkMat][i % 3]));
    return g;
  }

  const sapporoIllumTrees = [];
  const ILLUM_COUNT = 18;
  for (let i = 0; i < ILLUM_COUNT; i++) {
    const t = createIllumTree(i);
    t.position.set(-17.5 - (i % 3) * 13 - ((i * 7) % 5), 0, -i * (CONFIG.LOOP_DEPTH / ILLUM_COUNT));
    sapporoGroup.add(t);
    sapporoIllumTrees.push(t);
  }

  // 光のアーチ（公園の園路に架かる電飾アーチ）
  const sapporoIllumArches = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const dotGeos = [];
    const steelGeos = [];
    const R = 5.2;
    for (let k = 0; k <= 26; k++) {
      const a = Math.PI * (k / 26);
      const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
      geo.translate(Math.cos(a) * R, Math.sin(a) * R, 0);
      dotGeos.push(geo);
    }
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * ((k + 0.5) / 13);
      addBoxToGeoList(steelGeos, 0.1, 1.3, 0.1, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a);
    }
    g.add(new THREE.Mesh(mergeGeos(dotGeos), i % 2 === 0 ? illumWarmMat : illumBlueMat));
    g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));
    g.position.set(-26, 0, -i * (CONFIG.LOOP_DEPTH / 4) - 40);
    g.rotation.y = Math.PI / 2;
    sapporoGroup.add(g);
    sapporoIllumArches.push(g);
  }

  return { sapporoIllumTrees, sapporoIllumArches };
}
