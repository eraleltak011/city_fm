// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { makeHDRNeonMat, mergeGeos } from '../../../materials.js';

export function buildLandmarkContext(ctx) {
  const atamiLandmarkGroup = new THREE.Group();

  function signPlane(tex, w, h, side = THREE.FrontSide) {
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side }));
  }
  function addMerged(parent, geos, mat) {
    const g = mergeGeos(geos);
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    parent.add(m);
    return m;
  }

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.95, metalness: 0.02, emissive: 0x0b0806, emissiveIntensity: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeef2fa, roughness: 0.45, metalness: 0.1, emissive: 0x6f7fa8, emissiveIntensity: 0.35 });
  const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x1a1928, roughness: 0.8, metalness: 0.15 });
  const warmGlass = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.4 });
  const moonGold = new THREE.MeshStandardMaterial({ color: 0xc5a262, roughness: 0.45, metalness: 0.5 });
  const uplightBlue = makeHDRNeonMat(0xffd9a0, 0.55);

  return {
    atamiLandmarkGroup,
    signPlane,
    addMerged,
    rockMat,
    whiteMat,
    darkConcrete,
    warmGlass,
    moonGold,
    uplightBlue,
  };
}
