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

// 2点 a→b を結ぶ先細りの円柱（腕・脚・支柱）。r0 が a 側、r1 が b 側の半径
export function addTaperBeam(list, a, b, r0, r1, seg = 8) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-4) return;
  // CylinderGeometry は +y が radiusTop。+y を a→b に向けるので、上端が b（r1）
  const geo = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false);
  _q.setFromUnitVectors(_up, _dir.normalize());
  geo.applyQuaternion(_q);
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  list.push(geo);
}

// 回転・移動を付けたジオメトリをリストに足す（球・回転体・角丸箱など、形を作ってから置く用）
const _e = new THREE.Euler();
export function placeGeo(list, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx || ry || rz) geo.applyQuaternion(_q.setFromEuler(_e.set(rx, ry, rz)));
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}
