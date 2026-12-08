// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos } from '../../../materials.js';

export function buildCoastFactory(ctx) {
  const {
    SEG_PER_M,
    addRun,
    seawallMat,
    seawallNeonMat,
    tetraMat,
    surfFoamMat,
  } = ctx;
  function tetrapodGeometry() {
    const geos = [];
    const legs = [
      [0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]
    ];
    legs.forEach(([x, y, z]) => {
      const leg = new THREE.CylinderGeometry(0.28, 0.55, 1.6, 7);
      leg.translate(0, 0.8, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z));
      leg.applyQuaternion(q);
      geos.push(leg);
    });
    return mergeGeos(geos);
  }

  function buildCoast(run) {
    const len = run.end - run.start;
    const zSeg = Math.ceil(len * SEG_PER_M);
    const g = new THREE.Group();
    const zc = -len / 2;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, len, 1, 1, zSeg), seawallMat);
    wall.position.set(-11.8, -1.6, zc);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, len, 1, 1, zSeg), seawallMat);
    parapet.position.set(-13.1, 1.05, zc);
    const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len, 1, 1, zSeg), seawallNeonMat);
    neon.position.set(-13.4, 0.2, zc);
    g.add(wall, parapet, neon);

    const tGeo = tetrapodGeometry();
    const rows = 3;
    const step = 2.6;
    const n = Math.floor(len / step);
    const tet = new THREE.InstancedMesh(tGeo, tetraMat, n * rows);
    const dm = new THREE.Object3D();
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < n; i++) {
        dm.position.set(-15 - r * 2.6 - ((i * 7) % 3) * 0.4, -3.2 + (rows - r) * 0.55, -i * step - r * 1.3);
        dm.rotation.set((i * 1.7 + r) % 6.28, (i * 2.3) % 6.28, (i * 0.9 + r * 2) % 6.28);
        dm.scale.setScalar(1.15);
        dm.updateMatrix();
        tet.setMatrixAt(k++, dm.matrix);
      }
    }
    tet.frustumCulled = false;
    g.add(tet);

    const foam = new THREE.Mesh(new THREE.PlaneGeometry(4, len, 1, zSeg), surfFoamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(-21.5, -3.3, zc);
    g.add(foam);
    addRun(g, run.start, len);
  }

  return { buildCoast };
}
