// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildBreakwater(ctx) {
  const {
    atamiMat,
    lighthouseRedMat,
    lighthouseGreenMat,
    atamiGroup,
  } = ctx;
  const breakwater = new THREE.Group();
  (() => {
    const geos = [];
    addBoxToGeoList(geos, 70, 2.0, 5, -35, -2.6, 0);
    addBoxToGeoList(geos, 5, 2.0, 40, -68, -2.6, -18);
    breakwater.add(new THREE.Mesh(mergeGeos(geos), atamiMat.seawall));
    const towers = [[-68, -38, lighthouseRedMat, 0xd8283a], [-36, 2.5, lighthouseGreenMat, 0xe8f0ff]];
    towers.forEach(([x, z, lightMat, bodyHex]) => {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.3, 7, 10),
        new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.45, metalness: 0.2, emissive: bodyHex, emissiveIntensity: 0.25 })
      );
      body.position.set(x, 1.0, z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), lightMat);
      lamp.position.set(x, 5.0, z);
      breakwater.add(body, lamp);
    });
    breakwater.position.set(-50, 0, -320);
    atamiGroup.add(breakwater);
  })();

  return { breakwater };
}
