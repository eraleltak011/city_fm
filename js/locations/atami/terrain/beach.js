// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos } from '../../../materials.js';

export function buildBeachFactory(ctx) {
  const {
    SEG_PER_M,
    addRun,
    embankMat,
    rockMat,
    surfFoamMat,
    sandMat,
  } = ctx;
  function buildBeach(run) {
    const len = run.end - run.start;
    const zSeg = Math.ceil(len * SEG_PER_M);
    const g = new THREE.Group();
    const zc = -len / 2;
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(30, len, 1, zSeg), sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(-34.2, -2.75, zc);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9, len, 1, 1, zSeg), embankMat);
    skirt.position.set(-34.2, -3.25, zc);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, len, 1, zSeg), surfFoamMat);
    surf.rotation.x = -Math.PI / 2;
    surf.position.set(-49.6, -3.3, zc);
    g.add(sand, skirt, surf);
    // 砂浜の両端は岩場で締める
    const rockGeos = [];
    [0, -len].forEach((z, e) => {
      for (let i = 0; i < 7; i++) {
        const geo = new THREE.IcosahedronGeometry(1.4 + (i % 3) * 0.8, 0);
        geo.translate(-22 - i * 4.2, -3 + (i % 2) * 0.6, z + (e === 0 ? -2 : 2) + (i % 3));
        rockGeos.push(geo);
      }
    });
    g.add(new THREE.Mesh(mergeGeos(rockGeos), rockMat));
    addRun(g, run.start, len);
  }

  return { buildBeach };
}
