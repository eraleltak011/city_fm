// =========================================================================
// 汎用トンネル生成（坑口・内壁・天井・照明・腰壁・ペースメーカーライト・距離表示）
//   createTunnel({ length, ... }) → { group, update(elapsed) }
//   group のローカル座標で z=0 が入口、z=-length が出口。
//   照明の並びは tunnelFx の照明通過演出と同じ規則（入口80mは倍密度）。
// =========================================================================

import * as THREE from 'three';
import { sharedMat, createSignTexture, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from './materials.js';

const HALF_W = 10.9;
const H = 6.8;

function signPlane(tex, w, h) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
}

function makeWallTexture(style) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  if (style === 'tile') {
    ctx.fillStyle = '#6f6a62';
    ctx.fillRect(0, 0, 256, 256);
    const s = 32;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = 214 + Math.floor(Math.random() * 22);
        ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 16})`;
        ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
      }
    }
  } else {
    // 吹付けコンクリート（山岳トンネル）：ムラと打継ぎ目地
    ctx.fillStyle = '#8a857c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 110 + Math.floor(Math.random() * 50);
      ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 10}, 0.35)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2 + Math.random() * 6);
    }
    ctx.fillStyle = 'rgba(40, 36, 30, 0.6)';
    ctx.fillRect(0, 0, 3, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const _c = new THREE.Color();

export function createTunnel({
  length,
  wallStyle = 'tile',          // 'tile' | 'concrete'
  lampSpacing = 5,
  portalText = 'TUNNEL',
  portalSub = null,            // 坑口上の扁額（縦長の和文銘板）
  moundMat,
  moundWidth = 9,
  moundHeight = 11,
  rockPortal = false,          // 岩山に掘られた坑口（坑門を岩肌で囲む）
  pacer = true,
  exitSigns = true
}) {
  const g = new THREE.Group();
  const zSeg = Math.ceil(length / 8);
  const zc = -length / 2;

  const wallTex = makeWallTexture(wallStyle);
  wallTex.repeat.set(wallStyle === 'tile' ? length / 3.2 : length / 10.5, wallStyle === 'tile' ? 2.2 : 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: wallStyle === 'tile' ? 0xc9b9a0 : 0xb0a390,
    emissive: 0x6a3608,
    emissiveIntensity: wallStyle === 'tile' ? 0.55 : 0.42,
    roughness: wallStyle === 'tile' ? 0.35 : 0.85,
    metalness: 0.1
  });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, emissive: 0x2a1404, emissiveIntensity: 0.6, roughness: 0.85 });
  const kickMat = new THREE.MeshStandardMaterial({ color: 0x2b2d33, emissive: 0x1a0d03, roughness: 0.6, metalness: 0.2 });
  const sodium = makeHDRNeonMat(0xff9a2e, 2.5);
  const mound = moundMat || new THREE.MeshStandardMaterial({ color: 0x15211c, roughness: 1.0 });

  [-1, 1].forEach(side => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(length, H + 0.4, zSeg, 1), wallMat);
    wall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    wall.position.set(side * HALF_W, H / 2 - 0.2, zc);
    const kick = new THREE.Mesh(new THREE.PlaneGeometry(length, 1.3, zSeg, 1), kickMat);
    kick.rotation.y = wall.rotation.y;
    kick.position.set(side * (HALF_W - 0.02), 0.65, zc);
    g.add(wall, kick);

    const m = new THREE.Mesh(new THREE.BoxGeometry(moundWidth, moundHeight, length, 1, 1, zSeg), mound);
    m.position.set(side * (HALF_W + 0.15 + moundWidth / 2), moundHeight / 2 - 3.2, zc);
    g.add(m);
  });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, length, 1, zSeg), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, zc);
  const top = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.3, Math.max(1.2, moundHeight - H - 3.0), length, 1, 1, zSeg), mound);
  top.position.set(0, H + 0.15 + Math.max(1.2, moundHeight - H - 3.0) / 2, zc);
  g.add(ceil, top);

  // 照明（入口80mは倍密度）
  const lampZs = [];
  for (let z = -3; z > -length; z -= (z > -80 ? lampSpacing / 2 : lampSpacing)) lampZs.push(z);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.22, 2.2), sodium, lampZs.length * 2);
  const dm = new THREE.Object3D();
  let k = 0;
  lampZs.forEach(z => {
    [-1, 1].forEach(side => {
      dm.position.set(side * (HALF_W - 0.25), H - 0.6, z);
      dm.updateMatrix();
      lamps.setMatrixAt(k++, dm.matrix);
    });
  });
  lamps.frustumCulled = false;
  g.add(lamps);

  // ジェットファン＆避難誘導灯
  const steelGeos = [];
  const greenGeos = [];
  for (let z = -50; z > -length + 25; z -= 90) {
    [-4.2, 4.2].forEach(x => addCylinderToGeoList(steelGeos, 0.7, 0.7, 4.0, 10, x, H - 1.1, z, Math.PI / 2, 0, 0));
    [-1, 1].forEach(side => addBoxToGeoList(greenGeos, 0.12, 0.5, 1.4, side * (HALF_W - 0.08), 2.6, z + 30));
  }
  const ms = mergeGeos(steelGeos);
  if (ms) g.add(new THREE.Mesh(ms, sharedMat.steel));
  const mg = mergeGeos(greenGeos);
  if (mg) g.add(new THREE.Mesh(mg, sharedMat.neonMint));

  // ペースメーカーライト
  let pacerMesh = null;
  const PACER = 4;
  if (pacer) {
    const n = Math.floor(length / PACER);
    pacerMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.16, 0.7),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      n * 2
    );
    k = 0;
    for (let i = 0; i < n; i++) {
      [-1, 1].forEach(side => {
        dm.position.set(side * (HALF_W - 0.06), 1.45, -i * PACER - 2);
        dm.updateMatrix();
        pacerMesh.setMatrixAt(k, dm.matrix);
        pacerMesh.setColorAt(k, _c.setRGB(0.1, 0.25, 0.15));
        k++;
      });
    }
    pacerMesh.frustumCulled = false;
    g.add(pacerMesh);
  }

  // 出口までの距離表示
  if (exitSigns) {
    for (let dist = Math.floor((length - 30) / 100) * 100; dist >= 100; dist -= 100) {
      const sgn = signPlane(createSignTexture(`出口まで ${dist}m`, '#0a2a5a', '#ffffff', '#ffffff', false), 4.4, 1.1);
      sgn.rotation.y = Math.PI / 2;
      sgn.position.set(-HALF_W + 0.05, 3.4, -(length - dist));
      g.add(sgn);
    }
  }

  // 坑口（入口・出口）
  const portalTex = createSignTexture(portalText, '#0a1a3a', '#ffffff', '#ffb830', false);
  [0, -length].forEach((pz, idx) => {
    const facing = idx === 0 ? 1 : -1;
    const geos = [];
    addBoxToGeoList(geos, 12, 14, 2.2, -(HALF_W + 6), 5.4, pz + facing * 1.1);
    addBoxToGeoList(geos, 12, 14, 2.2, HALF_W + 6, 5.4, pz + facing * 1.1);
    addBoxToGeoList(geos, HALF_W * 2 + 0.4, 5.6, 2.2, 0, H + 2.8, pz + facing * 1.1);
    for (let i = 0; i < 6; i++) addBoxToGeoList(geos, HALF_W * 2 + 1, 0.35, 0.5, 0, H + 0.2, pz + facing * (3 + i * 2.6));
    [-1, 1].forEach(side => addBoxToGeoList(geos, 0.8, H + 0.6, 16, side * (HALF_W + 0.4), H / 2, pz + facing * 9));
    const mp = mergeGeos(geos);
    if (mp) g.add(new THREE.Mesh(mp, sharedMat.concrete));
    const trim = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.6, 0.25, 0.3), sharedMat.neonAmber);
    trim.position.set(0, H + 0.05, pz + facing * 2.35);
    g.add(trim);

    if (rockPortal) {
      // 坑門の周囲を岩肌で覆う（ランダムな岩塊を積む）
      const rockGeos = [];
      for (let i = 0; i < 26; i++) {
        const geo = new THREE.IcosahedronGeometry(3 + (i % 5) * 1.1, 0);
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (HALF_W + 4 + ((i * 7) % 13));
        const y = 2 + ((i * 5) % 11) * 1.4;
        geo.translate(x, y, pz + facing * (0.5 - ((i * 3) % 4)));
        rockGeos.push(geo);
      }
      for (let i = 0; i < 8; i++) {
        const geo = new THREE.IcosahedronGeometry(3.4 + (i % 3), 0);
        geo.translate(-14 + i * 4, H + 6 + (i % 3) * 1.5, pz + facing * (-1 - (i % 2) * 2));
        rockGeos.push(geo);
      }
      const mr = mergeGeos(rockGeos);
      if (mr) g.add(new THREE.Mesh(mr, mound));
    }

    if (idx === 0) {
      const sign = signPlane(portalTex, 16, 2.6);
      sign.position.set(0, H + 3.6, pz + 2.6);
      g.add(sign);
      if (portalSub) {
        const plaque = signPlane(createSignTexture(portalSub, '#1b1712', '#ffe6b0', '#ffb35a', true), 1.6, 5.2);
        plaque.position.set(-HALF_W - 3.2, 6.2, pz + 2.6);
        g.add(plaque);
      }
    }
  });

  function update(elapsed) {
    if (!pacerMesh || !g.visible) return;
    const n = pacerMesh.count / 2;
    const head = (elapsed * 19.5) / PACER;
    for (let i = 0; i < n; i++) {
      const ph = ((head - i) % 12 + 12) % 12;
      const kk = ph < 3 ? 1 - ph / 3 : 0;
      _c.setRGB(0.08 + kk * 0.4, 0.22 + kk * 2.4, 0.14 + kk * 1.2);
      pacerMesh.setColorAt(i * 2, _c);
      pacerMesh.setColorAt(i * 2 + 1, _c);
    }
    pacerMesh.instanceColor.needsUpdate = true;
  }

  return { group: g, update };
}
