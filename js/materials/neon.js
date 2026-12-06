// HDRネオン材質の生成（呼ばれたときだけ作る）
import * as THREE from 'three';

export function makeHDRNeonMat(hex, mult = 1.9) {
  const col = new THREE.Color(hex).multiplyScalar(mult);
  return new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
}
