// 歌舞伎町ネオンアーチ
import * as THREE from 'three';
import { sharedMat, createSignTexture, rooftopChaseMats, mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildKabukiArch(ctx) {
  const kabukiArch = new THREE.Group();
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pL.position.set(-10.2, 4.9, 0);
  const pR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pR.position.set(10.2, 4.9, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2.2, 0.8), sharedMat.neonRed); top.position.set(0, 9.2, 0);
  const archTex = createSignTexture('歌舞伎町一番街', '#b80f32', '#ffffff', '#ffdd55', false);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.0), new THREE.MeshBasicMaterial({ map: archTex, side: THREE.DoubleSide, toneMapped: false }));
  board.position.set(0, 9.2, 0.45);
  kabukiArch.add(pL, pR, top, board);
  // 看板の縁を回る電球。4色のチェイス材質（main.js が順に明滅させる）で光が流れて見える。
  const bulbs = [[], [], [], []];
  let k = 0;
  const ring = (x, y) => addBoxToGeoList(bulbs[k++ % 4], 0.2, 0.2, 0.2, x, y, 0.62);
  for (let x = -10.6; x <= 10.6; x += 0.7) { ring(x, 10.45); }
  for (let x = 10.6; x >= -10.6; x -= 0.7) { ring(x, 7.95); }
  for (let y = 0.6; y < 7.8; y += 0.7) { ring(-10.2, y); ring(10.2, y); }
  bulbs.forEach((list, i) => kabukiArch.add(new THREE.Mesh(mergeGeos(list), rooftopChaseMats[i])));
  kabukiArch.position.z = -79;
  ctx.group.add(kabukiArch);
  return kabukiArch;
}
