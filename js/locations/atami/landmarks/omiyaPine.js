// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createSignTexture, mergeGeos, addCylinderToGeoList } from '../../../materials.js';

export function buildOmiyaPine(ctx) {
  const {
    atamiMat,
    castleGoldMat,
    atamiGroup,
  } = ctx;
  const omiyaPine = new THREE.Group();
  (() => {
    const trunkGeos = [];
    addCylinderToGeoList(trunkGeos, 0.28, 0.42, 4.2, 8, 0.4, 2.0, 0, 0, 0, -0.32);
    addCylinderToGeoList(trunkGeos, 0.2, 0.28, 3.6, 8, 1.9, 4.9, 0, 0, 0, -0.85);
    addCylinderToGeoList(trunkGeos, 0.14, 0.2, 2.8, 8, -0.4, 4.6, 0.3, 0.2, 0, 0.55);
    omiyaPine.add(new THREE.Mesh(mergeGeos(trunkGeos), atamiMat.palmTrunk));

    const foliageGeos = [];
    [[3.3, 6.1, 0, 2.4], [1.2, 6.6, 0.6, 2.0], [-1.3, 5.6, 0.4, 1.7], [4.6, 5.4, -0.3, 1.5], [2.2, 7.4, -0.4, 1.4]].forEach(([x, y, z, r]) => {
      const geo = new THREE.SphereGeometry(r, 10, 6);
      geo.scale(1.3, 0.38, 1.1);
      geo.translate(x, y, z);
      foliageGeos.push(geo);
    });
    omiyaPine.add(new THREE.Mesh(mergeGeos(foliageGeos), atamiMat.pineFoliage));

    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 1.0), atamiMat.stone);
    stone.position.set(3.0, 0.9, 2.6);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 1.6),
      new THREE.MeshBasicMaterial({ map: createSignTexture('お宮の松', '#1b1712', '#ffe6b0', '#ffb35a', true), toneMapped: false })
    );
    plaque.position.set(3.0 + 0.26, 1.0, 2.6);
    plaque.rotation.y = Math.PI / 2;
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 10), castleGoldMat);
    spot.position.set(0.3, 0.05, 1.2);
    omiyaPine.add(stone, plaque, spot);
    omiyaPine.position.set(-15.2, 0.22, -150);
    atamiGroup.add(omiyaPine);
  })();

  return { omiyaPine };
}
