// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildCliffFactory(ctx) {
  const {
    SEG_PER_M,
    addRun,
    rockMat,
    surfFoamMat,
    extrudeProfile,
    roughen,
    latticeMat,
  } = ctx;
  function buildCliff(run) {
    const len = run.end - run.start;
    const zSeg = Math.ceil(len * SEG_PER_M);
    const g = new THREE.Group();
    const zc = -len / 2;

    const left = roughen(extrudeProfile([
      [-10.2, -0.15], [-12.2, -1.4], [-15.0, -3.8], [-18.5, -6.6], [-24, -9], [-24, -12], [-10.2, -12]
    ], len), -11, -1, 2.4);
    g.add(new THREE.Mesh(left, rockMat));

    // 岩礁に砕ける白波
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, len, 1, zSeg), surfFoamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(-15.6, -3.3, zc);
    g.add(foam);

    // 沖の岩礁（InstancedMesh）
    const n = Math.floor(len / 9);
    const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMat, n);
    const dm = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = 1.4 + ((i * 37) % 10) * 0.28;
      dm.position.set(-19 - ((i * 53) % 13), -3.4 + s * 0.2, -i * 9 - ((i * 17) % 6));
      dm.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      dm.scale.set(s * 1.3, s, s);
      dm.updateMatrix();
      rocks.setMatrixAt(i, dm.matrix);
    }
    rocks.frustumCulled = false;
    g.add(rocks);

    // 右：法枠の岩壁（歩道の奥から立ち上がる）
    const wallGeo = extrudeProfile([
      [13.4, -1], [13.4, 0.2], [14.6, 6], [17.0, 16], [21, 26], [28, 32], [42, 35], [42, -1]
    ], len);
    g.add(new THREE.Mesh(wallGeo, latticeMat));
    // 壁の上の木立（暗いシルエット）
    const treeN = Math.floor(len / 7);
    const trees = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(2.4, 0),
      new THREE.MeshStandardMaterial({ color: 0x0c1f16, roughness: 0.9, emissive: 0x03100a }),
      treeN
    );
    trees.material.userData.daylight = { color: 0x2b7255 };
    for (let i = 0; i < treeN; i++) {
      const s = 0.8 + ((i * 29) % 10) * 0.05;
      dm.position.set(24 + ((i * 41) % 14), 30 + ((i * 13) % 5), -i * 7 - 3);
      dm.rotation.set(0, i, 0);
      dm.scale.set(s, s * 1.2, s);
      dm.updateMatrix();
      trees.setMatrixAt(i, dm.matrix);
    }
    trees.frustumCulled = false;
    g.add(trees);
    addRun(g, run.start, len);
  }

  return { buildCliff };
}
