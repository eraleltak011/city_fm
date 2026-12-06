// 区間ランドマークの共通補助（呼ばれたときだけ生成する）
import * as THREE from 'three';
import { mergeGeos } from '../../../materials.js';

export function addMerged(parent, geos, mat) {
  const g = mergeGeos(geos);
  if (!g) return null;
  const m = new THREE.Mesh(g, mat);
  parent.add(m);
  return m;
}

export function signPlane(tex, w, h) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
  );
}
