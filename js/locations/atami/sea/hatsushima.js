// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildHatsushima(ctx) {
  const {
    atamiMat,
    houseLightMat,
    islandBeaconMat,
    atamiGroup,
  } = ctx;
  const hatsushima = new THREE.Group();
  let hatsushimaBeacon = null;
  (() => {
    const islandGeo = new THREE.SphereGeometry(40, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    islandGeo.scale(1.6, 0.22, 1.0);
    const island = new THREE.Mesh(islandGeo, atamiMat.hill);
    island.position.y = -3.4;
    hatsushima.add(island);
    const lightGeos = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      addBoxToGeoList(lightGeos, 0.8, 0.8, 0.8, Math.cos(a) * 52, -1.6 + (k % 3) * 0.6, Math.sin(a) * 30);
    }
    hatsushima.add(new THREE.Mesh(mergeGeos(lightGeos), houseLightMat));
    const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 9, 8), atamiMat.hullWhite);
    lhBody.position.set(14, 9, -6);
    hatsushimaBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), islandBeaconMat);
    hatsushimaBeacon.position.set(14, 14.5, -6);
    hatsushima.add(lhBody, hatsushimaBeacon);
    hatsushima.position.set(-230, 0, -300);
    atamiGroup.add(hatsushima);
  })();

  return { hatsushima, hatsushimaBeacon };
}
