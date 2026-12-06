// ジオメトリ結合の補助（純粋関数のみ）
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

// ジオメトリ結合ユーティリティ（Draw call圧縮用）
export function mergeGeos(geoList) {
  if (!geoList || geoList.length === 0) return null;
  if (geoList.length === 1) return geoList[0];
  // インデックス有無が混在（Box＋Extrude/Icosahedron 等）するとマージできないため非インデックスに揃える
  const hasIndexed = geoList.some(g => g.index !== null);
  const hasNonIndexed = geoList.some(g => g.index === null);
  if (hasIndexed && hasNonIndexed) {
    for (let i = 0; i < geoList.length; i++) {
      if (geoList[i].index !== null) {
        const flat = geoList[i].toNonIndexed();
        geoList[i].dispose();
        geoList[i] = flat;
      }
    }
  }
  const merged = BufferGeometryUtils.mergeGeometries(geoList, false);
  for (let i = 0; i < geoList.length; i++) {
    geoList[i].dispose();
  }
  return merged;
}

export function addBoxToGeoList(list, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}

export function addCylinderToGeoList(list, rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  geo.translate(x, y, z);
  list.push(geo);
  return geo;
}
