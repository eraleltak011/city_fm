// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../../config.js';
import { sharedMat } from '../../../materials.js';

export function buildYachts(ctx) {
  const {
    atamiMat,
    shopWindowMat,
    mastLightMat,
    atamiGroup,
  } = ctx;
  const atamiYachts = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const hullGeo = new THREE.BoxGeometry(2.2, 1.1, 7.2);
    const hull = new THREE.Mesh(hullGeo, atamiMat.hullWhite);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 4), atamiMat.hullWhite);
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, 0.5);
    bow.position.z = -4.8;
    const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 2.6), shopWindowMat);
    cabinWin.position.set(0, 0.85, 0.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 10, 6), sharedMat.silverMetal);
    mast.position.set(0, 5.5, -0.6);
    const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), mastLightMat);
    mastLight.position.set(0, 10.6, -0.6);
    g.add(hull, bow, cabinWin, mast, mastLight);
    g.position.set(-60 - (i % 3) * 16, -3.1, -i * (CONFIG.LOOP_DEPTH / 6) - 30);
    g.rotation.y = (i % 2 === 0 ? 0.3 : -0.25);
    atamiGroup.add(g);
    atamiYachts.push(g);
  }

  return { atamiYachts };
}
