import * as THREE from 'three';
import { sharedMat, mergeGeos, addCylinderToGeoList } from '../../../materials.js';
import { BAYSHORE_SECTIONS, placeOnCourse, sectionIndexAt } from '../../../bayshoreSections.js';

// 運転席から海面との距離感をつかめる航路標識。船の航路より沖に点在させる。
const BUOYS = [
  [300, -90], [960, -95], [1350, -88], [1810, -94],
  [2270, -89], [2690, -96], [3010, -88], [3900, -94]
];

export function buildBuoys({ group }) {
  const base = [], top = [];
  addCylinderToGeoList(base, 1.1, 1.7, 1.3, 10, 0, -2.55, 0);
  addCylinderToGeoList(base, 0.18, 0.24, 2.2, 8, 0, -0.8, 0);
  addCylinderToGeoList(top, 0.45, 0.45, 0.6, 8, 0, 0.6, 0);
  const hulls = new THREE.InstancedMesh(mergeGeos(base), sharedMat.silverMetal, BUOYS.length);
  const lights = new THREE.InstancedMesh(mergeGeos(top), sharedMat.neonAmber, BUOYS.length);
  hulls.name = 'bayshore-buoys';
  for (const mesh of [hulls, lights]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
  }
  return { hulls, lights, dummy: new THREE.Object3D() };
}

export function updateBuoys({ hulls, lights, dummy }, lapD) {
  let count = 0;
  if (BAYSHORE_SECTIONS[sectionIndexAt(lapD)].key !== 'tunnel') {
    for (const [coursePos, x] of BUOYS) {
      placeOnCourse(dummy, coursePos, lapD, 20);
      if (!dummy.visible) continue;
      dummy.position.x = x;
      dummy.updateMatrix();
      hulls.setMatrixAt(count, dummy.matrix);
      lights.setMatrixAt(count, dummy.matrix);
      count++;
    }
  }
  hulls.count = lights.count = count;
  hulls.instanceMatrix.needsUpdate = true;
  lights.instanceMatrix.needsUpdate = true;
}
