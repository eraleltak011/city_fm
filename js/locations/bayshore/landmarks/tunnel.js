// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreLandmarks.js から行範囲ごとに移した。
import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  makeHDRNeonMat,
  aviationBeaconMat,
  addBoxToGeoList,
  addCylinderToGeoList
} from '../../../materials.js';
import { BAYSHORE_SECTIONS, wrapLap } from '../../../bayshoreSections.js';
import { registerTunnel } from '../../../tunnelFx.js';
import { addMerged, signPlane } from './common.js';

// -------------------------------------------------------------------------
// 東京港トンネル
// -------------------------------------------------------------------------
const tunnelSec = BAYSHORE_SECTIONS.find(s => s.key === 'tunnel');
export const TUNNEL_START = tunnelSec.start + 10; // 区間に入ってすぐ坑口（V字勾配の開始と揃える）
export const TUNNEL_END = tunnelSec.end - 30;
export const TUNNEL_LEN = TUNNEL_END - TUNNEL_START;
const T_HALF_W = 10.9;
const T_H = 6.8;
const Z_SEG = Math.ceil(TUNNEL_LEN / 8); // 曲率シェーダーに追従させる分割
export const TUNNEL_LAMP_SPACING = 5;
const PACER_SPACING = 4;

function createTileTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6f6a62';
  ctx.fillRect(0, 0, 256, 256);
  const n = 8;
  const s = 256 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 214 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 16})`;
      ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// 東京港トンネル（坑口・白タイル壁・ナトリウム灯・換気塔）。トンネル演出への登録もここで行う
export function buildTunnel({ group }) {
  const tileTex = createTileTexture();
  tileTex.repeat.set(TUNNEL_LEN / 3.2, 2.2);
  // ナトリウム灯に照らされた白タイル（自発光でオレンジ寄りに持ち上げる）
  const tunnelWallMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    color: 0xc9b9a0,
    emissive: 0x6a3608,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.1
  });
  const tunnelCeilMat = new THREE.MeshStandardMaterial({
    color: 0x2a2622, emissive: 0x2a1404, emissiveIntensity: 0.6, roughness: 0.8, metalness: 0.2
  });
  const moundMat = new THREE.MeshStandardMaterial({ color: 0x15211c, roughness: 1.0, metalness: 0.0 });
  const kickMat = new THREE.MeshStandardMaterial({ color: 0x2b2d33, emissive: 0x1a0d03, roughness: 0.6, metalness: 0.2 });
  registerTunnel('bayshore', TUNNEL_START, TUNNEL_END, TUNNEL_LAMP_SPACING);
  let pacerLights = null;
  const _pacerColor = new THREE.Color();
  const sodiumMat = makeHDRNeonMat(0xff9a2e, 2.5);

  const tunnelGroup = new THREE.Group();
  const g = tunnelGroup;
  const zc = -TUNNEL_LEN / 2;

  // 内壁（内向き）
  [-1, 1].forEach(side => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(TUNNEL_LEN, T_H + 0.4, Z_SEG, 1), tunnelWallMat);
    wall.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    wall.position.set(side * T_HALF_W, T_H / 2 - 0.2, zc);
    g.add(wall);
  });
  // 天井（下向き）
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(T_HALF_W * 2, TUNNEL_LEN, 1, Z_SEG), tunnelCeilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, T_H, zc);
  g.add(ceil);

  // 外側の盛土（内壁の裏に隠れる位置から外へ）
  const moundW = 9.0;
  [-1, 1].forEach(side => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(moundW, 11, TUNNEL_LEN, 1, 1, Z_SEG), moundMat);
    m.position.set(side * (T_HALF_W + 0.15 + moundW / 2), 2.3, zc);
    g.add(m);
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(T_HALF_W * 2 + 0.3, 1.2, TUNNEL_LEN, 1, 1, Z_SEG), moundMat);
  top.position.set(0, T_H + 0.75, zc);
  g.add(top);

  // ナトリウム灯（両壁上部に連続）。入口80mは目を慣らすための「入口照明」で倍密度
  const lampZs = [];
  for (let z = -3; z > -TUNNEL_LEN; z -= (z > -80 ? TUNNEL_LAMP_SPACING / 2 : TUNNEL_LAMP_SPACING)) lampZs.push(z);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.22, 2.2), sodiumMat, lampZs.length * 2);
  const dummy = new THREE.Object3D();
  let k = 0;
  lampZs.forEach(z => {
    [-1, 1].forEach(side => {
      dummy.position.set(side * (T_HALF_W - 0.25), T_H - 0.6, z);
      dummy.updateMatrix();
      lamps.setMatrixAt(k++, dummy.matrix);
    });
  });
  lamps.frustumCulled = false;
  g.add(lamps);

  // 腰壁（汚れの目立たない濃色の帯）
  [-1, 1].forEach(side => {
    const kick = new THREE.Mesh(new THREE.PlaneGeometry(TUNNEL_LEN, 1.3, Z_SEG, 1), kickMat);
    kick.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    kick.position.set(side * (T_HALF_W - 0.02), 0.65, zc);
    g.add(kick);
  });

  // ペースメーカーライト（進行方向へ流れる誘導灯・色は毎フレーム更新）
  const pmCount = Math.floor(TUNNEL_LEN / PACER_SPACING);
  pacerLights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 0.16, 0.7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    pmCount * 2
  );
  k = 0;
  for (let i = 0; i < pmCount; i++) {
    [-1, 1].forEach(side => {
      dummy.position.set(side * (T_HALF_W - 0.06), 1.45, -i * PACER_SPACING - 2);
      dummy.updateMatrix();
      pacerLights.setMatrixAt(k, dummy.matrix);
      pacerLights.setColorAt(k, _pacerColor.setRGB(0.1, 0.25, 0.15));
      k++;
    });
  }
  pacerLights.frustumCulled = false;
  g.add(pacerLights);

  // 出口までの距離表示・トンネル内ラジオ再放送の案内（左壁）
  for (let dist = 400; dist >= 100; dist -= 100) {
    const z = -(TUNNEL_LEN - dist);
    if (z > -20) continue;
    const sgn = signPlane(createSignTexture(`出口まで ${dist}m`, '#0a2a5a', '#ffffff', '#ffffff', false), 4.4, 1.1);
    sgn.rotation.y = Math.PI / 2;
    sgn.position.set(-T_HALF_W + 0.05, 3.4, z);
    g.add(sgn);
  }
  const radioSign = signPlane(createSignTexture('トンネル内 FM89.4 再放送中', '#14082e', '#ffd36b', '#ff4fc6', false), 6.2, 1.5);
  radioSign.rotation.y = Math.PI / 2;
  radioSign.position.set(-T_HALF_W + 0.05, 3.6, -45);
  g.add(radioSign);

  // 坑口手前の標識（速度制限50・ライト点灯）
  const limitTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d0142c'; ctx.lineWidth = 26;
    ctx.beginPath(); ctx.arc(128, 128, 104, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#1846b8';
    ctx.font = '900 120px "Orbitron", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('50', 128, 136);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const preGeos = [];
  [[40, 'limit'], [70, 'light']].forEach(([z, kind]) => {
    addBoxToGeoList(preGeos, 0.16, 3.2, 0.16, 11.2, 1.6, z);
    const sgn = kind === 'limit'
      ? new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ map: limitTex, toneMapped: false }))
      : signPlane(createSignTexture('ライト点灯', '#0a2a5a', '#ffffff', '#ffffff', false), 2.8, 0.75);
    sgn.position.set(11.2, 3.6, z + 0.1);
    g.add(sgn);
  });
  addMerged(g, preGeos, sharedMat.steel);

  // ジェットファン・非常電話・避難誘導灯（100mごと）
  const steelGeos = [];
  const greenGeos = [];
  for (let z = -60; z > -TUNNEL_LEN + 30; z -= 100) {
    [-4.2, 4.2].forEach(x => {
      addCylinderToGeoList(steelGeos, 0.75, 0.75, 4.2, 10, x, T_H - 1.1, z, Math.PI / 2, 0, 0);
    });
    [-1, 1].forEach(side => {
      addBoxToGeoList(greenGeos, 0.12, 0.5, 1.4, side * (T_HALF_W - 0.08), 2.6, z + 40);
    });
  }
  addMerged(g, steelGeos, sharedMat.steel);
  addMerged(g, greenGeos, sharedMat.neonMint);

  // 坑口（入口・出口）
  const portalTex = createSignTexture('TOKYO PORT TUNNEL', '#0a1a3a', '#ffffff', '#ffb830', false);
  [0, -TUNNEL_LEN].forEach((pz, idx) => {
    const facing = idx === 0 ? 1 : -1;
    const geos = [];
    addBoxToGeoList(geos, 12, 14, 2.2, -(T_HALF_W + 6), 5.4, pz + facing * 1.1);
    addBoxToGeoList(geos, 12, 14, 2.2, T_HALF_W + 6, 5.4, pz + facing * 1.1);
    addBoxToGeoList(geos, T_HALF_W * 2 + 0.4, 5.6, 2.2, 0, T_H + 2.8, pz + facing * 1.1);
    // 坑口から張り出すルーバー庇
    for (let i = 0; i < 6; i++) {
      addBoxToGeoList(geos, T_HALF_W * 2 + 1, 0.35, 0.5, 0, T_H + 0.2, pz + facing * (3 + i * 2.6));
    }
    [-1, 1].forEach(side => addBoxToGeoList(geos, 0.8, T_H + 0.6, 16, side * (T_HALF_W + 0.4), T_H / 2, pz + facing * 9));
    addMerged(g, geos, sharedMat.concrete);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(T_HALF_W * 2 + 0.6, 0.25, 0.3), sharedMat.neonAmber);
    trim.position.set(0, T_H + 0.05, pz + facing * 2.35);
    g.add(trim);

    if (idx === 0) {
      const sign = signPlane(portalTex, 16, 2.6);
      sign.position.set(0, T_H + 3.6, pz + 2.6);
      g.add(sign);
    }
  });

  // 換気塔（海側の盛土中央にそびえる・リング照明＋航空障害灯）
  const vz = -TUNNEL_LEN * 0.5;
  const vx = -(T_HALF_W + 0.15 + moundW / 2);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 34, 16, 1, true), sharedMat.concrete);
  shaft.position.set(vx, 7.8 + 17, vz);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.4, 3.2, 16), sharedMat.steel);
  cap.position.set(vx, 7.8 + 35.6, vz);
  g.add(shaft, cap);
  [12, 22, 32].forEach(y => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.0 - y * 0.02, 0.16, 6, 32), sharedMat.neonCyan);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(vx, 7.8 + y, vz);
    g.add(ring);
  });
  const vb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
  vb.position.set(vx, 7.8 + 37.6, vz);
  g.add(vb);

  group.add(g);

  return { tunnelGroup, pacerLights, _pacerColor, sodiumMat };
}

// 現在 lapD がトンネル内か。inner には 0〜1 の内部進行度を入れる
export function tunnelProgress(lapD) {
  const d = wrapLap(lapD);
  if (d < TUNNEL_START || d > TUNNEL_END) return -1;
  return (d - TUNNEL_START) / TUNNEL_LEN;
}

// ペースメーカーライトの流れ
export function updateTunnel({ tunnelGroup, pacerLights, _pacerColor }, elapsed) {
  if (tunnelGroup.visible && pacerLights) {
    // 光の帯が約70km/hで進行方向へ流れる
    const n = pacerLights.count / 2;
    const head = (elapsed * 19.5) / PACER_SPACING;
    for (let i = 0; i < n; i++) {
      const ph = ((head - i) % 12 + 12) % 12;
      const k = ph < 3 ? 1 - ph / 3 : 0;
      _pacerColor.setRGB(0.08 + k * 0.4, 0.22 + k * 2.4, 0.14 + k * 1.2);
      pacerLights.setColorAt(i * 2, _pacerColor);
      pacerLights.setColorAt(i * 2 + 1, _pacerColor);
    }
    pacerLights.instanceColor.needsUpdate = true;
  }
}
