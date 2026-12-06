// =========================================================================
// 湾岸お台場：道路形式の区間別構造
//   ground : 台場〜有明の地上区間（埋立地の地盤・歩道・街路樹・街灯・護岸プロムナード）
//            区間の入口は海面から地盤が立ち上がる盛土スロープで高架からの接地を表現
//   loop   : 芝浦ループの外周遮音壁＋矢羽根（シェブロン）標識
//   wangan : 羽田へ降りていく低空進入の旅客機
// =========================================================================

import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList } from './materials.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS, placeOnCourse, wrapLap } from './bayshoreSections.js';

export const bayshoreRoadGroup = new THREE.Group();

const SEG_PER_M = 1 / 8; // 曲率シェーダー追従用のZ分割密度
const WATER_Y = -3.4;

// 連続する ground 区間をまとめる
function collectRuns(roadType) {
  const runs = [];
  for (const sec of BAYSHORE_SECTIONS) {
    const last = runs[runs.length - 1];
    if (sec.road !== roadType) continue;
    if (last && last.end === sec.start) last.end = sec.end;
    else runs.push({ start: sec.start, end: sec.end });
  }
  return runs;
}

// -------------------------------------------------------------------------
// 地上区間（埋立地）
// -------------------------------------------------------------------------
const landMat = new THREE.MeshStandardMaterial({ color: 0x1a1c25, roughness: 0.92, metalness: 0.05 });
const walkMat = new THREE.MeshStandardMaterial({ color: 0x3b3e4c, roughness: 0.7, metalness: 0.1 });
const seawallMat = sharedMat.concrete;
const leafMat = new THREE.MeshStandardMaterial({ color: 0x173b2a, roughness: 0.85, metalness: 0.0, emissive: 0x04140c });
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9 });
const streetLampMat = makeHDRNeonMat(0xffe2a8, 2.2);

const RAMP_LEN = 46;
const groundRuns = [];

function buildGroundRun(run) {
  const len = run.end - run.start;
  const zSeg = Math.ceil(len * SEG_PER_M);
  const g = new THREE.Group();
  const zc = -len / 2;

  // 右：埋立地の地盤（天端 y=-0.3）
  const rightW = 100;
  const right = new THREE.Mesh(new THREE.BoxGeometry(rightW, 3.6, len, 1, 1, zSeg), landMat);
  right.position.set(10.6 + rightW / 2, -2.1, zc);
  // 左：護岸プロムナード（ボートの航路にかからない幅）
  const leftW = 11.4;
  const left = new THREE.Mesh(new THREE.BoxGeometry(leftW, 3.6, len, 1, 1, zSeg), seawallMat);
  left.position.set(-10.6 - leftW / 2, -2.1, zc);
  g.add(right, left);

  // 歩道（右）とプロムナード舗装（左）
  const walkR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, len, 1, 1, zSeg), walkMat);
  walkR.position.set(12.8, -0.15, zc);
  const walkL = new THREE.Mesh(new THREE.BoxGeometry(leftW - 0.6, 0.2, len, 1, 1, zSeg), walkMat);
  walkL.position.set(-10.6 - leftW / 2 + 0.3, -0.2, zc);
  // 護岸天端の海側ネオンライン
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, len, 1, 1, zSeg), sharedMat.neonCyan);
  edge.position.set(-10.6 - leftW + 0.15, 0.55, zc);
  // 護岸の手すり
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len, 1, 1, zSeg), sharedMat.silverMetal);
  rail.position.set(-10.6 - leftW + 0.15, 1.05, zc);
  g.add(walkR, walkL, edge, rail);

  // 入口の盛土スロープ（海面から地盤が立ち上がる）
  const rampGeos = [];
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const zLen = RAMP_LEN / steps;
    const top = -0.3 - (-0.3 - WATER_Y) * (t0 + 0.5 / steps);
    addBoxToGeoList(rampGeos, rightW, 0.8, zLen + 0.2, 10.6 + rightW / 2, top - 0.4, (i + 0.5) * zLen);
    addBoxToGeoList(rampGeos, leftW, 0.8, zLen + 0.2, -10.6 - leftW / 2, top - 0.4, (i + 0.5) * zLen);
  }
  const ramp = mergeGeos(rampGeos);
  if (ramp) g.add(new THREE.Mesh(ramp, landMat));

  // 街灯（右歩道・左プロムナード）＆街路樹（InstancedMesh）
  const lampStep = 25;
  const lampN = Math.floor(len / lampStep);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), sharedMat.steel, lampN * 2);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.22, 0.5), streetLampMat, lampN * 2);
  const dm = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < lampN; i++) {
    const z = -i * lampStep - 6;
    [[14.4, -1], [-21.2, 1]].forEach(([x, dir]) => {
      dm.position.set(x, 3.4, z); dm.rotation.set(0, 0, 0); dm.updateMatrix();
      poles.setMatrixAt(k, dm.matrix);
      dm.position.set(x + dir * 0.6, 6.9, z); dm.updateMatrix();
      heads.setMatrixAt(k, dm.matrix);
      k++;
    });
  }
  const treeStep = 12.5;
  const treeN = Math.floor(len / treeStep);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 2.4, 6), trunkMat, treeN);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.6, 0), leafMat, treeN);
  for (let i = 0; i < treeN; i++) {
    const z = -i * treeStep - 12;
    const s = 0.85 + ((i * 37) % 10) * 0.04;
    dm.position.set(11.6, 1.0, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix();
    trunks.setMatrixAt(i, dm.matrix);
    dm.position.set(11.6, 2.9 * s, z); dm.rotation.set(0, i * 0.7, 0); dm.scale.set(s, s * 1.15, s); dm.updateMatrix();
    leaves.setMatrixAt(i, dm.matrix);
  }
  dm.scale.set(1, 1, 1);
  [poles, heads, trunks, leaves].forEach(m => { m.frustumCulled = false; g.add(m); });

  // 観覧車の足元広場（青海）
  const fz = -(LANDMARK_COURSE_POS.ferris - run.start);
  if (fz < 0 && fz > -len) {
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 3.6, 32), walkMat);
    plaza.position.set(-68, -2.1, fz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(24.2, 0.16, 6, 64), sharedMat.neonPink);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-68, -0.25, fz);
    g.add(plaza, ring);
  }

  bayshoreRoadGroup.add(g);
  groundRuns.push({ group: g, start: run.start, len });
}
collectRuns('ground').forEach(buildGroundRun);

// -------------------------------------------------------------------------
// 芝浦ループ：外周（右側）の高い遮音壁＋矢羽根標識
// -------------------------------------------------------------------------
const loopSec = BAYSHORE_SECTIONS.find(s => s.key === 'loop');
const LOOP_LEN = loopSec.end - LANDMARK_COURSE_POS.loopWall;
export const loopWall = new THREE.Group();
(() => {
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
  bayshoreRoadGroup.add(g);
})();

// -------------------------------------------------------------------------
// 湾岸線：羽田へ低空進入する旅客機（着陸灯つき）
// -------------------------------------------------------------------------
const wanganSec = BAYSHORE_SECTIONS.find(s => s.key === 'wangan');
export const approachPlane = new THREE.Group();
let approachStrobe = null;
(() => {
  const p = approachPlane;
  const body = new THREE.MeshStandardMaterial({ color: 0xd9dee8, roughness: 0.4, metalness: 0.5 });
  const geos = [];
  addBoxToGeoList(geos, 3.6, 3.6, 34, 0, 0, 0);
  addBoxToGeoList(geos, 36, 0.5, 6, 0, -0.6, 1);
  addBoxToGeoList(geos, 12, 0.4, 3.4, 0, 0.6, 15);
  addBoxToGeoList(geos, 0.4, 6, 4, 0, 3.6, 15.5);
  const m = mergeGeos(geos);
  if (m) p.add(new THREE.Mesh(m, body));
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, 24), sharedMat.neonAmber);
  win.position.y = 0.6;
  p.add(win);
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), sharedMat.neonRed);
  navL.position.set(-18, -0.6, 2);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), sharedMat.neonMint);
  navR.position.set(18, -0.6, 2);
  approachStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 6), sharedMat.neonWhite);
  approachStrobe.position.set(0, -2, 0);
  // 着陸灯の光芒（前方下向き）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(9, 70, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff4d6).multiplyScalar(0.6),
      transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    })
  );
  beam.rotation.x = -Math.PI / 2 - 0.25;
  beam.position.set(0, -4, -50);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), sharedMat.neonWhite);
  lamp.position.set(0, -1.6, -17);
  p.add(navL, navR, approachStrobe, beam, lamp);
  // 右手（陸側）から左手（海＝羽田方面）へ横切る
  p.rotation.y = Math.PI / 2;
  p.visible = false;
  bayshoreRoadGroup.add(p);
})();

// -------------------------------------------------------------------------
// 毎フレーム更新
// -------------------------------------------------------------------------
export function updateBayshoreRoad(dt, elapsed, lapD) {
  for (let i = 0; i < groundRuns.length; i++) {
    const r = groundRuns[i];
    placeOnCourse(r.group, r.start, lapD, r.len + 60);
  }
  placeOnCourse(loopWall, LANDMARK_COURSE_POS.loopWall, lapD, LOOP_LEN + 40);

  const d = wrapLap(lapD);
  const span = wanganSec.end - wanganSec.start;
  const t = (d - wanganSec.start) / span;
  approachPlane.visible = t > 0.05 && t < 0.95;
  if (approachPlane.visible) {
    const u = (t - 0.05) / 0.9;
    approachPlane.position.set(260 - u * 520, 78 - u * 36, -320 + u * 160);
    approachPlane.rotation.z = Math.sin(u * Math.PI) * 0.04;
    if (approachStrobe) approachStrobe.visible = (elapsed % 1.2) < 0.12;
  }
}
