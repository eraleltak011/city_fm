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

// 2点 a→b を結ぶ細い角柱（トラスの部材）をジオメトリリストに足す。seg=4 で四角断面
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _q = new THREE.Quaternion();
export function addBeam(list, a, b, r, seg = 4) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-4) return;
  const geo = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  _q.setFromUnitVectors(_up, _dir.normalize());
  geo.applyQuaternion(_q);
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  list.push(geo);
}
