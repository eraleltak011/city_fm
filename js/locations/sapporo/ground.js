// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos } from '../../materials.js';
import { sapporoCourse } from '../../sapporoSections.js';

export function buildGround(ctx) {
  const {
    snowMat,
    groundMat,
    walkMat,
    curbMat,
    sapporoGroup,
    rand,
  } = ctx;
  const groundRuns = [];
  const SEG_PER_M = 1 / 8;

  function buildGroundRun(len) {
    const g = new THREE.Group();
    const segs = Math.max(4, Math.ceil(len * SEG_PER_M));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, len, 1, segs), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.15, -len / 2);
    g.add(ground);

    const walkGeos = [];
    const curbGeos = [];
    [-1, 1].forEach(s => {
      const walk = new THREE.BoxGeometry(3.6, 0.36, len, 1, 1, segs);
      walk.translate(s * 11.8, 0.02, -len / 2);
      walkGeos.push(walk);
      const curb = new THREE.BoxGeometry(0.24, 0.42, len, 1, 1, segs);
      curb.translate(s * 9.95, 0.05, -len / 2);
      curbGeos.push(curb);
    });
    g.add(new THREE.Mesh(mergeGeos(walkGeos), walkMat));
    g.add(new THREE.Mesh(mergeGeos(curbGeos), curbMat));

    // 路肩の排雪：ベースの雪の帯＋不揃いな雪の塊（交差点ごとに切れ目）
    const snowGeos = [];
    [-1, 1].forEach(s => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.9, 0);
      shape.quadraticCurveTo(-0.7, 0.62, 0, 0.7);
      shape.quadraticCurveTo(0.7, 0.62, 0.9, 0);
      shape.closePath();
      let z = 0;
      while (z < len - 4) {
        const blockLen = Math.min(len - z, 34 + rand() * 30);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: blockLen - 6, steps: Math.ceil(blockLen / 8), curveSegments: 4, bevelEnabled: false });
        geo.translate(s * 10.7, 0.18, -z - (blockLen - 6));
        snowGeos.push(geo);
        for (let k = 0; k < blockLen - 6; k += 4.0 + rand() * 3.0) {
          const cr = 0.55 + rand() * 0.45;
          const clump = new THREE.SphereGeometry(1, 7, 4);
          clump.scale(cr * 1.2, cr * (0.7 + rand() * 0.5), cr * 1.4);
          clump.translate(s * (10.7 + (rand() - 0.5) * 0.6), 0.55 + rand() * 0.25, -z - k);
          snowGeos.push(clump);
        }
        z += blockLen;
      }
      // 建物側の歩道際にも低い雪の帯
      const back = new THREE.BoxGeometry(1.4, 0.5, len, 1, 1, segs);
      back.translate(s * 13.4, 0.3, -len / 2);
      snowGeos.push(back);
    });
    g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));
    return g;
  }

  sapporoCourse.collectRuns('ground', true).forEach(run => {
    const len = run.end - run.start;
    const g = buildGroundRun(len);
    sapporoGroup.add(g);
    groundRuns.push({ group: g, start: run.start, len });
  });

  return { groundRuns };
}
