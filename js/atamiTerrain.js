// =========================================================================
// 熱海：区間ごとの海側地形（周回位置固定）
//   promenade : 護岸プロムナード（タイル舗装・手すり・護岸ネオン）  … 温泉街・港・サンビーチ
//   beach     : ライトアップされたサンビーチ＆波打ち際              … サンビーチ
//   cliff     : 錦ヶ浦の断崖（岩の斜面・白波・岩礁）＋右手の法枠岩壁 … 錦ヶ浦・ニューアカオ
//   coast     : 低い護岸＋消波ブロック（テトラポッド）                … 相模湾の海岸線
// =========================================================================

import * as THREE from 'three';
import { mergeGeos, makeHDRNeonMat } from './materials.js';
import { atamiCourse } from './atamiSections.js';

export const atamiTerrainGroup = new THREE.Group();
const SEG_PER_M = 1 / 8;
const runs = [];

function addRun(group, start, len) {
  atamiTerrainGroup.add(group);
  runs.push({ group, start, len });
}

// -------------------------------------------------------------------------
// 共有マテリアル
// -------------------------------------------------------------------------
const seawallMat = new THREE.MeshStandardMaterial({ color: 0x1d1c2a, roughness: 0.8, metalness: 0.12 });
const railMat = new THREE.MeshStandardMaterial({ color: 0xc9d4e6, roughness: 0.35, metalness: 0.7 });
const seawallNeonMat = makeHDRNeonMat(0xffa850, 1.6);
const embankMat = new THREE.MeshStandardMaterial({ color: 0x15141f, roughness: 0.88, metalness: 0.1 });
const rockMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.95, metalness: 0.02, emissive: 0x0b0806, emissiveIntensity: 0.6 });
const tetraMat = new THREE.MeshStandardMaterial({ color: 0x8b8a86, roughness: 0.9, metalness: 0.02, emissive: 0x15141a, emissiveIntensity: 0.5 });
export const surfFoamMat = new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });

const promenadeMats = [];
// 雨ムードでは路面・舗装を濡れた質感に
export function setAtamiWet(isWet) {
  for (let i = 0; i < promenadeMats.length; i++) promenadeMats[i].roughness = isWet ? 0.12 : 0.55;
}

function makePromenadeTexture(len) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2c2723';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      ctx.fillStyle = Math.random() > 0.5 ? '#36302a' : '#302a25';
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
    }
  }
  ctx.fillStyle = '#4d3a2c';
  ctx.fillRect(0, 0, 18, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, len / 4.8);
  tex.anisotropy = 8;
  return tex;
}

const sandTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 4;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, '#0d0b18');
  grad.addColorStop(0.55, '#1c1838');
  grad.addColorStop(0.85, '#3b3a8c');
  grad.addColorStop(1.0, '#5560c8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
const sandMat = new THREE.MeshStandardMaterial({
  color: 0x2a2433, roughness: 0.95, metalness: 0.0,
  emissive: 0xffffff, emissiveMap: sandTex, emissiveIntensity: 0.55
});

// 法枠（斜面保護の格子コンクリート）テクスチャ：ExtrudeGeometry 側面のワールドUV（m単位）で 6m 格子
const latticeTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e1c1a';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    const v = 26 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 5})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 8, 3 + Math.random() * 8);
  }
  // 格子梁（上面を明るく・下側に影を落として立体感を出す）
  ctx.fillStyle = '#3e3b37';
  ctx.fillRect(0, 0, 128, 18);
  ctx.fillRect(0, 0, 18, 128);
  ctx.fillStyle = '#4a4741';
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 0, 6, 128);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(18, 18, 110, 6);
  ctx.fillRect(18, 18, 6, 110);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 6, 1 / 6);
  t.anisotropy = 8;
  return t;
})();
const latticeMat = new THREE.MeshStandardMaterial({ map: latticeTex, color: 0x9a948a, roughness: 0.95, metalness: 0.02, emissive: 0x060504, emissiveIntensity: 0.4 });

// 押し出し断面を z 方向に len だけ伸ばす（z=0 が区間の始点、-len へ）
function extrudeProfile(points, len) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, steps: Math.ceil(len * SEG_PER_M), bevelEnabled: false });
  geo.translate(0, 0, -len);
  return geo;
}

// 岩肌らしい凹凸（道路から離れるほど大きく揺らす）
function roughen(geo, xFrom, dir, amp) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const depth = Math.max(0, (x - xFrom) * dir);
    if (depth <= 0.2) continue;
    const n = Math.sin(z * 0.13) + Math.sin(z * 0.37 + 1.7) * 0.6 + Math.sin(z * 0.91 + x) * 0.25;
    pos.setX(i, x + dir * n * amp * Math.min(1, depth / 6));
    pos.setY(i, pos.getY(i) + Math.sin(z * 0.53 + x * 0.7) * 0.5 * Math.min(1, depth / 6));
  }
  geo.computeVertexNormals();
  return geo;
}

// -------------------------------------------------------------------------
// promenade（＋ beach）
// -------------------------------------------------------------------------
function buildPromenade(run) {
  const len = run.end - run.start;
  const zSeg = Math.ceil(len * SEG_PER_M);
  const g = new THREE.Group();
  const zc = -len / 2;
  const pMat = new THREE.MeshStandardMaterial({ map: makePromenadeTexture(len), roughness: 0.55, metalness: 0.2 });
  promenadeMats.push(pMat);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(9.0, len, 1, zSeg), pMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(-14.6, 0.22, zc);
  const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.9, len, 1, 1, zSeg), seawallMat);
  body.position.set(-14.6, -1.75, zc);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len, 1, 1, zSeg), railMat);
  rail.position.set(-19.0, 1.25, zc);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len, 1, 1, zSeg), seawallNeonMat);
  neon.position.set(-19.28, -0.6, zc);
  g.add(top, body, rail, neon);
  addRun(g, run.start, len);
}

function buildBeach(run) {
  const len = run.end - run.start;
  const zSeg = Math.ceil(len * SEG_PER_M);
  const g = new THREE.Group();
  const zc = -len / 2;
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(30, len, 1, zSeg), sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(-34.2, -2.75, zc);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9, len, 1, 1, zSeg), embankMat);
  skirt.position.set(-34.2, -3.25, zc);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, len, 1, zSeg), surfFoamMat);
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(-49.6, -3.3, zc);
  g.add(sand, skirt, surf);
  // 砂浜の両端は岩場で締める
  const rockGeos = [];
  [0, -len].forEach((z, e) => {
    for (let i = 0; i < 7; i++) {
      const geo = new THREE.IcosahedronGeometry(1.4 + (i % 3) * 0.8, 0);
      geo.translate(-22 - i * 4.2, -3 + (i % 2) * 0.6, z + (e === 0 ? -2 : 2) + (i % 3));
      rockGeos.push(geo);
    }
  });
  g.add(new THREE.Mesh(mergeGeos(rockGeos), rockMat));
  addRun(g, run.start, len);
}

// -------------------------------------------------------------------------
// cliff（左：断崖、右：法枠の岩壁）
// -------------------------------------------------------------------------
function buildCliff(run) {
  const len = run.end - run.start;
  const zSeg = Math.ceil(len * SEG_PER_M);
  const g = new THREE.Group();
  const zc = -len / 2;

  const left = roughen(extrudeProfile([
    [-10.2, -0.15], [-12.2, -1.4], [-15.0, -3.8], [-18.5, -6.6], [-24, -9], [-24, -12], [-10.2, -12]
  ], len), -11, -1, 2.4);
  g.add(new THREE.Mesh(left, rockMat));

  // 岩礁に砕ける白波
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, len, 1, zSeg), surfFoamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(-15.6, -3.3, zc);
  g.add(foam);

  // 沖の岩礁（InstancedMesh）
  const n = Math.floor(len / 9);
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMat, n);
  const dm = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const s = 1.4 + ((i * 37) % 10) * 0.28;
    dm.position.set(-19 - ((i * 53) % 13), -3.4 + s * 0.2, -i * 9 - ((i * 17) % 6));
    dm.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    dm.scale.set(s * 1.3, s, s);
    dm.updateMatrix();
    rocks.setMatrixAt(i, dm.matrix);
  }
  rocks.frustumCulled = false;
  g.add(rocks);

  // 右：法枠の岩壁（歩道の奥から立ち上がる）
  const wallGeo = extrudeProfile([
    [13.4, -1], [13.4, 0.2], [14.6, 6], [17.0, 16], [21, 26], [28, 32], [42, 35], [42, -1]
  ], len);
  g.add(new THREE.Mesh(wallGeo, latticeMat));
  // 壁の上の木立（暗いシルエット）
  const treeN = Math.floor(len / 7);
  const trees = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(2.4, 0),
    new THREE.MeshStandardMaterial({ color: 0x0c1f16, roughness: 0.9, emissive: 0x03100a }),
    treeN
  );
  for (let i = 0; i < treeN; i++) {
    const s = 0.8 + ((i * 29) % 10) * 0.05;
    dm.position.set(24 + ((i * 41) % 14), 30 + ((i * 13) % 5), -i * 7 - 3);
    dm.rotation.set(0, i, 0);
    dm.scale.set(s, s * 1.2, s);
    dm.updateMatrix();
    trees.setMatrixAt(i, dm.matrix);
  }
  trees.frustumCulled = false;
  g.add(trees);
  addRun(g, run.start, len);
}

// -------------------------------------------------------------------------
// coast（低い護岸＋消波ブロック）
// -------------------------------------------------------------------------
function tetrapodGeometry() {
  const geos = [];
  const legs = [
    [0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]
  ];
  legs.forEach(([x, y, z]) => {
    const leg = new THREE.CylinderGeometry(0.28, 0.55, 1.6, 7);
    leg.translate(0, 0.8, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z));
    leg.applyQuaternion(q);
    geos.push(leg);
  });
  return mergeGeos(geos);
}

function buildCoast(run) {
  const len = run.end - run.start;
  const zSeg = Math.ceil(len * SEG_PER_M);
  const g = new THREE.Group();
  const zc = -len / 2;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, len, 1, 1, zSeg), seawallMat);
  wall.position.set(-11.8, -1.6, zc);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, len, 1, 1, zSeg), seawallMat);
  parapet.position.set(-13.1, 1.05, zc);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len, 1, 1, zSeg), seawallNeonMat);
  neon.position.set(-13.4, 0.2, zc);
  g.add(wall, parapet, neon);

  const tGeo = tetrapodGeometry();
  const rows = 3;
  const step = 2.6;
  const n = Math.floor(len / step);
  const tet = new THREE.InstancedMesh(tGeo, tetraMat, n * rows);
  const dm = new THREE.Object3D();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n; i++) {
      dm.position.set(-15 - r * 2.6 - ((i * 7) % 3) * 0.4, -3.2 + (rows - r) * 0.55, -i * step - r * 1.3);
      dm.rotation.set((i * 1.7 + r) % 6.28, (i * 2.3) % 6.28, (i * 0.9 + r * 2) % 6.28);
      dm.scale.setScalar(1.15);
      dm.updateMatrix();
      tet.setMatrixAt(k++, dm.matrix);
    }
  }
  tet.frustumCulled = false;
  g.add(tet);

  const foam = new THREE.Mesh(new THREE.PlaneGeometry(4, len, 1, zSeg), surfFoamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(-21.5, -3.3, zc);
  g.add(foam);
  addRun(g, run.start, len);
}

// promenade は beach 区間にも続く
const promenadeRuns = [];
atamiCourse.sections.forEach(sec => {
  if (sec.shore !== 'promenade' && sec.shore !== 'beach') return;
  const last = promenadeRuns[promenadeRuns.length - 1];
  if (last && last.end === sec.start) last.end = sec.end;
  else promenadeRuns.push({ start: sec.start, end: sec.end });
});
promenadeRuns.forEach(buildPromenade);
atamiCourse.collectRuns('shore', 'beach').forEach(buildBeach);
atamiCourse.collectRuns('shore', 'cliff').forEach(buildCliff);
atamiCourse.collectRuns('shore', 'coast').forEach(buildCoast);

export function updateAtamiTerrain(lapD) {
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    atamiCourse.placeOnCourse(r.group, r.start, lapD, r.len + 60);
  }
}

