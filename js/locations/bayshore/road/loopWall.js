// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreRoad.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS } from '../../../bayshoreSections.js';
import { SEG_PER_M } from './common.js';

const loopSec = BAYSHORE_SECTIONS.find(s => s.key === 'loop');
export const LOOP_LEN = loopSec.end - LANDMARK_COURSE_POS.loopWall;

// -------------------------------------------------------------------------
// 芝浦ループ：外周（右側）の高い遮音壁＋矢羽根標識
// -------------------------------------------------------------------------
export function buildLoopWall({ group }) {
  const loopWall = new THREE.Group();
  const g = loopWall;
  const zSeg = Math.ceil(LOOP_LEN * SEG_PER_M);
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x7fa7c9, roughness: 0.15, metalness: 0.3,
    transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(LOOP_LEN, 4.2, zSeg, 1), panelMat);
  panel.rotation.y = -Math.PI / 2;
  panel.position.set(10.75, 3.0, -LOOP_LEN / 2);
  const topNeon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, LOOP_LEN, 1, 1, zSeg), sharedMat.neonPink);
  topNeon.position.set(10.75, 5.15, -LOOP_LEN / 2);
  g.add(panel, topNeon);

  // 支柱
  const postGeos = [];
  for (let z = 0; z > -LOOP_LEN; z -= 6) addBoxToGeoList(postGeos, 0.22, 4.4, 0.22, 10.85, 3.0, z);
  const posts = mergeGeos(postGeos);
  if (posts) g.add(new THREE.Mesh(posts, sharedMat.steel));

  // 矢羽根（左カーブ）標識
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b0b10';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath();
  ctx.moveTo(30, 64); ctx.lineTo(80, 14); ctx.lineTo(104, 14); ctx.lineTo(54, 64);
  ctx.lineTo(104, 114); ctx.lineTo(80, 114); ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const chevMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) });
  const n = Math.floor(LOOP_LEN / 14);
  const chev = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 1.6), chevMat, n);
  const dm = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    dm.position.set(10.55, 2.1, -i * 14 - 8);
    dm.rotation.set(0, -Math.PI / 2, 0);
    dm.updateMatrix();
    chev.setMatrixAt(i, dm.matrix);
  }
  chev.frustumCulled = false;
  g.add(chev);
  group.add(g);

  return { loopWall };
}
