// 歌舞伎町ネオンアーチ
import * as THREE from 'three';
import { sharedMat, createSignTexture } from '../../../materials.js';

export function buildKabukiArch(ctx) {
  const kabukiArch = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pL.position.set(-10.2, 4.9, 0);
  const pR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pR.position.set(10.2, 4.9, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2.2, 0.8), sharedMat.neonRed); top.position.set(0, 9.2, 0);
  const archTex = createSignTexture('新宿・歌舞伎町', '#b80f32', '#ffffff', '#ffdd55', false);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.0), new THREE.MeshBasicMaterial({ map: archTex, side: THREE.DoubleSide, toneMapped: false }));
  board.position.set(0, 9.2, 0.45);
  kabukiArch.add(pL, pR, top, board);
  kabukiArch.position.z = -79;
  ctx.group.add(kabukiArch);
  return kabukiArch;
}
