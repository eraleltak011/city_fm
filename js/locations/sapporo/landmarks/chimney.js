// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { aviationBeaconMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildChimney(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    uplight,
    snowMat,
    brickMat,
    warmWinMat,
  } = ctx;
  const brickChimney = new THREE.Group();
  (() => {
    const g = brickChimney;
    const geos = [];
    addCylinderToGeoList(geos, 1.6, 2.8, 42, 12, 0, 21, 0);
    addCylinderToGeoList(geos, 2.0, 2.0, 1.2, 12, 0, 41.4, 0);
    addBoxToGeoList(geos, 16, 9, 30, 10, 4.5, 0);
    addMerged(g, geos, brickMat);
    const snowGeos = [];
    addBoxToGeoList(snowGeos, 16.4, 0.4, 30.4, 10, 9.2, 0);
    addMerged(g, snowGeos, snowMat);
    const winGeos = [];
    for (let z = -12; z <= 12; z += 4) addBoxToGeoList(winGeos, 0.1, 3, 1.8, 1.95, 4, z);
    addMerged(g, winGeos, warmWinMat);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
    bl.position.y = 42.6;
    g.add(bl);
    uplight(g, 3.5, 3, 0.8);
    g.position.set(-52, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { brickChimney };
}
