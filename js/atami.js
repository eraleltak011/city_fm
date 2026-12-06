// =========================================================================
// 熱海（Atami）:
// 左＝相模湾＆ライトアップサンビーチ＆ヤシ並木プロムナード＆防波堤灯台＆ヨット＆初島
// 右＝温泉街（土産物屋・提灯）＆海辺のリゾートホテル群＆山肌の旅館＆湯けむり＆山頂の城＆ロープウェイ
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import {
  sharedMat,
  createSignTexture,
  createBayshoreBuildingMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene, camera } from './graphics.js';

export const atamiGroup = new THREE.Group();
atamiGroup.visible = false;
scene.add(atamiGroup);

function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  obj.position.z += dz;
  if (obj.position.z > frontLimit) obj.position.z -= span;
}

// -------------------------------------------------------------------------
// 共有マテリアル
// -------------------------------------------------------------------------
const atamiMat = {
  embankment: new THREE.MeshStandardMaterial({ color: 0x15141f, roughness: 0.88, metalness: 0.1 }),
  seawall: new THREE.MeshStandardMaterial({ color: 0x1d1c2a, roughness: 0.8, metalness: 0.12 }),
  hill: new THREE.MeshStandardMaterial({ color: 0x08110f, roughness: 0.95, metalness: 0.05 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0x24222f, roughness: 0.6, metalness: 0.2 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xc9d4e6, roughness: 0.35, metalness: 0.7 }),
  palmTrunk: new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9, metalness: 0.05 }),
  palmFrond: new THREE.MeshStandardMaterial({ color: 0x0f3a2a, roughness: 0.7, metalness: 0.1, emissive: 0x05221a, emissiveIntensity: 0.6 }),
  pineFoliage: new THREE.MeshStandardMaterial({ color: 0x0c2a1c, roughness: 0.85, metalness: 0.05, emissive: 0x031a10, emissiveIntensity: 0.5 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x3b3a45, roughness: 0.9, metalness: 0.05 }),
  castleWall: new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.6, metalness: 0.05, emissive: 0x8fa6d6, emissiveIntensity: 0.45 }),
  castleRoof: new THREE.MeshStandardMaterial({ color: 0x1f3a3c, roughness: 0.5, metalness: 0.4, emissive: 0x0a1c20, emissiveIntensity: 0.5 }),
  hotelBase: new THREE.MeshStandardMaterial({ color: 0x1a1928, roughness: 0.8, metalness: 0.15 }),
  shopWood: new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.85, metalness: 0.05 }),
  shopRoof: new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.6, metalness: 0.35 }),
  houseDark: new THREE.MeshStandardMaterial({ color: 0x15161f, roughness: 0.85, metalness: 0.1 }),
  hullWhite: new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: 0.35, metalness: 0.3 }),
  cable: new THREE.MeshBasicMaterial({ color: 0x4a5068 }),
  gondola: new THREE.MeshStandardMaterial({ color: 0xc8283c, roughness: 0.4, metalness: 0.4 })
};
const lanternMat = makeHDRNeonMat(0xff3a2a, 2.2);
const norenMat = makeHDRNeonMat(0xffa450, 1.25);
const shopWindowMat = makeHDRNeonMat(0xffd9a0, 1.5);
const lobbyGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.32 });
const sodiumLampMat = makeHDRNeonMat(0xffb35a, 2.3);
const beachUplightMat = makeHDRNeonMat(0x5a6bff, 2.4);
const houseLightMat = makeHDRNeonMat(0xffcf8a, 1.6);
const castleGoldMat = makeHDRNeonMat(0xffcc55, 2.0);
const mastLightMat = makeHDRNeonMat(0xf2f6ff, 2.4);
const lighthouseRedMat = makeHDRNeonMat(0xff2840, 3.0);
const lighthouseGreenMat = makeHDRNeonMat(0x20ff8a, 3.0);
const islandBeaconMat = makeHDRNeonMat(0xffffff, 3.0);
const seawallNeonMat = makeHDRNeonMat(0x6a5cff, 1.9);
const surfMat = new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false });

const atamiHotelMats = [
  createBayshoreBuildingMaterial('#ffb36b'),
  createBayshoreBuildingMaterial('#ff7aa8'),
  createBayshoreBuildingMaterial('#7ae7ff')
];

// 山の稜線プロファイル（道路右側：x=13から山頂へ向けて段々に上る熱海の斜面）
const HILL_PROFILE = [
  [13, -0.1], [24, 0.2], [46, 2.4], [60, 11.5], [98, 17], [126, 29],
  [172, 41], [214, 47], [262, 78], [330, 70], [420, 44]
];
function hillY(x) {
  if (x <= HILL_PROFILE[0][0]) return HILL_PROFILE[0][1];
  for (let i = 1; i < HILL_PROFILE.length; i++) {
    const [x1, y1] = HILL_PROFILE[i];
    const [x0, y0] = HILL_PROFILE[i - 1];
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
  }
  return HILL_PROFILE[HILL_PROFILE.length - 1][1];
}

// -------------------------------------------------------------------------
// 1. 地形：道路盛土・右歩道・山肌・左プロムナード＆護岸・ライトアップ砂浜・波打ち際
// -------------------------------------------------------------------------
const LONG = 580;
const LONG_Z = -240;

const embankment = new THREE.Mesh(new THREE.BoxGeometry(20.4, 3.6, LONG, 1, 1, 72), atamiMat.embankment);
embankment.position.set(0, -1.82, LONG_Z);
atamiGroup.add(embankment);

// 右歩道（温泉街側）
const rightWalk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, LONG, 1, 1, 72), atamiMat.sidewalk);
rightWalk.position.set(11.6, 0.02, LONG_Z);
const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, LONG, 1, 1, 72), atamiMat.rail);
rightCurb.position.set(9.85, 0.05, LONG_Z);
atamiGroup.add(rightWalk, rightCurb);

// 山肌（押し出し断面をZ72分割して曲率に追従）
(() => {
  const shape = new THREE.Shape();
  shape.moveTo(HILL_PROFILE[0][0], -3.0);
  HILL_PROFILE.forEach(([x, y]) => shape.lineTo(x, y));
  shape.lineTo(HILL_PROFILE[HILL_PROFILE.length - 1][0], -3.0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: LONG, steps: 72, bevelEnabled: false });
  geo.translate(0, 0, LONG_Z - LONG / 2);
  const hill = new THREE.Mesh(geo, atamiMat.hill);
  atamiGroup.add(hill);
})();

// 左：海岸プロムナード（タイル模様をスクロールさせて走行感を出す）
const promenadeTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b2636';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      ctx.fillStyle = Math.random() > 0.5 ? '#332d40' : '#2e2939';
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
    }
  }
  // 海側ライン（ウッドデッキ縁）
  ctx.fillStyle = '#4d3a2c';
  ctx.fillRect(0, 0, 18, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 120);
  tex.anisotropy = 8;
  return tex;
})();
const PROMENADE_REPEAT = 120;
const promenadeMat = new THREE.MeshStandardMaterial({ map: promenadeTex, roughness: 0.55, metalness: 0.2 });
export { promenadeMat };

const promenadeTop = new THREE.Mesh(new THREE.PlaneGeometry(9.0, LONG, 1, 96), promenadeMat);
promenadeTop.rotation.x = -Math.PI / 2;
promenadeTop.position.set(-14.6, 0.22, LONG_Z);
const seawallBody = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.9, LONG, 1, 1, 72), atamiMat.seawall);
seawallBody.position.set(-14.6, -1.75, LONG_Z);
atamiGroup.add(promenadeTop, seawallBody);

// 道路と歩道の境のガードレール（2段レール）＆海側の手すり
[0.55, 0.95].forEach(y => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, LONG, 1, 1, 72), atamiMat.rail);
  rail.position.set(-10.15, y, LONG_Z);
  atamiGroup.add(rail);
});
const seaRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, LONG, 1, 1, 72), atamiMat.rail);
seaRail.position.set(-19.0, 1.25, LONG_Z);
const seawallNeon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, LONG, 1, 1, 72), seawallNeonMat);
seawallNeon.position.set(-19.28, -0.6, LONG_Z);
atamiGroup.add(seaRail, seawallNeon);

// ライトアップされたサンビーチ（護岸側ほど青紫に光るグラデーション砂浜：X方向のみの変化なので静止でも違和感なし）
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
const sand = new THREE.Mesh(new THREE.PlaneGeometry(30, LONG, 1, 96), sandMat);
sand.rotation.x = -Math.PI / 2;
sand.position.set(-34.2, -2.75, LONG_Z);
const sandSkirt = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9, LONG, 1, 1, 72), atamiMat.embankment);
sandSkirt.position.set(-34.2, -3.25, LONG_Z);
const surf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, LONG, 1, 96), surfMat);
surf.rotation.x = -Math.PI / 2;
surf.position.set(-49.6, -3.3, LONG_Z);
atamiGroup.add(sand, sandSkirt, surf);

// -------------------------------------------------------------------------
// 2. 街灯（ナトリウム灯）＆国道135号の案内標識ガントリー
// -------------------------------------------------------------------------
export const atamiLamps = [];
const atamiSignTexs = [
  createSignTexture('国道135号  熱海駅 ↑', '#07482b', '#ffffff', '#ffffff', false),
  createSignTexture('ATAMI ONSEN ♨ 1989', '#1a0c2e', '#ffd166', '#ff71ce', false),
  createSignTexture('伊東 ↑   湯河原 ←', '#07482b', '#ffffff', '#ffffff', false)
];
for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
  const g = new THREE.Group();
  const steelGeos = [];
  // 左（海側）・右（温泉街側）の湾曲アーム街灯
  [-1, 1].forEach(s => {
    const px = s * 10.6;
    addCylinderToGeoList(steelGeos, 0.1, 0.16, 8.4, 8, px, 4.2, 0);
    addBoxToGeoList(steelGeos, 2.4, 0.12, 0.12, px - s * 1.1, 8.3, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.42), sodiumLampMat);
    lamp.position.set(px - s * 2.1, 8.18, 0);
    g.add(lamp);
  });
  if (i % 4 === 1) {
    addBoxToGeoList(steelGeos, 0.42, 9.0, 0.42, -10.4, 4.5, 0.6);
    addBoxToGeoList(steelGeos, 11.6, 0.4, 0.36, -5.2, 8.9, 0.6);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 2.4),
      new THREE.MeshBasicMaterial({ map: atamiSignTexs[Math.floor(i / 4) % atamiSignTexs.length], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(-4.9, 7.5, 0.82);
    g.add(sign);
  }
  const merged = mergeGeos(steelGeos);
  if (merged) g.add(new THREE.Mesh(merged, sharedMat.steel));
  g.position.z = -i * CONFIG.ARCH_SPACING;
  atamiGroup.add(g);
  atamiLamps.push(g);
}

// -------------------------------------------------------------------------
// 3. プロムナードのヤシ並木（足元に青いアップライト）＆お宮の松
// -------------------------------------------------------------------------
function createPalm(height, lean) {
  const g = new THREE.Group();
  const trunkGeos = [];
  const segs = 6;
  const segH = height / segs;
  for (let k = 0; k < segs; k++) {
    const t = k / segs;
    addCylinderToGeoList(trunkGeos, 0.2 - t * 0.06, 0.24 - t * 0.06, segH * 1.02, 7,
      lean * t * t * height * 0.35, segH * (k + 0.5), 0, 0, 0, -lean * 0.25);
  }
  g.add(new THREE.Mesh(mergeGeos(trunkGeos), atamiMat.palmTrunk));

  const topX = lean * height * 0.35;
  const frondGeos = [];
  const frondCount = 9;
  for (let f = 0; f < frondCount; f++) {
    const ang = (f / frondCount) * Math.PI * 2;
    const geo = new THREE.BoxGeometry(3.4, 0.05, 0.62);
    geo.translate(1.6, 0, 0);
    geo.rotateZ(-0.42 - (f % 2) * 0.18);
    geo.rotateY(ang);
    geo.translate(topX, height, 0);
    frondGeos.push(geo);
  }
  g.add(new THREE.Mesh(mergeGeos(frondGeos), atamiMat.palmFrond));

  const uplight = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), beachUplightMat);
  uplight.position.y = 0.05;
  g.add(uplight);
  return g;
}

export const atamiPalms = [];
const PALM_COUNT = 20;
for (let i = 0; i < PALM_COUNT; i++) {
  const palm = createPalm(7.2 + (i % 3) * 1.1, (i % 2 === 0 ? -1 : 1) * (0.12 + (i % 4) * 0.04));
  palm.position.set(-15.6 + (i % 2) * 1.6, 0.22, -i * (CONFIG.LOOP_DEPTH / PALM_COUNT));
  atamiGroup.add(palm);
  atamiPalms.push(palm);
}

// お宮の松（海辺の名松と石碑）
export const omiyaPine = new THREE.Group();
(() => {
  const trunkGeos = [];
  addCylinderToGeoList(trunkGeos, 0.28, 0.42, 4.2, 8, 0.4, 2.0, 0, 0, 0, -0.32);
  addCylinderToGeoList(trunkGeos, 0.2, 0.28, 3.6, 8, 1.9, 4.9, 0, 0, 0, -0.85);
  addCylinderToGeoList(trunkGeos, 0.14, 0.2, 2.8, 8, -0.4, 4.6, 0.3, 0.2, 0, 0.55);
  omiyaPine.add(new THREE.Mesh(mergeGeos(trunkGeos), atamiMat.palmTrunk));

  const foliageGeos = [];
  [[3.3, 6.1, 0, 2.4], [1.2, 6.6, 0.6, 2.0], [-1.3, 5.6, 0.4, 1.7], [4.6, 5.4, -0.3, 1.5], [2.2, 7.4, -0.4, 1.4]].forEach(([x, y, z, r]) => {
    const geo = new THREE.SphereGeometry(r, 10, 6);
    geo.scale(1.3, 0.38, 1.1);
    geo.translate(x, y, z);
    foliageGeos.push(geo);
  });
  omiyaPine.add(new THREE.Mesh(mergeGeos(foliageGeos), atamiMat.pineFoliage));

  const stone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 1.0), atamiMat.stone);
  stone.position.set(3.0, 0.9, 2.6);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 1.6),
    new THREE.MeshBasicMaterial({ map: createSignTexture('お宮の松', '#1b1712', '#ffe6b0', '#ffb35a', true), toneMapped: false })
  );
  plaque.position.set(3.0 + 0.26, 1.0, 2.6);
  plaque.rotation.y = Math.PI / 2;
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 10), castleGoldMat);
  spot.position.set(0.3, 0.05, 1.2);
  omiyaPine.add(stone, plaque, spot);
  omiyaPine.position.set(-15.2, 0.22, -150);
  atamiGroup.add(omiyaPine);
})();

// -------------------------------------------------------------------------
// 4. 温泉街の土産物屋（提灯・暖簾）
// -------------------------------------------------------------------------
const shopSignTexts = ['温泉まんじゅう', 'ひもの', '射的', '喫茶 渚', '湯の街', 'みやげ'];
const shopSignTexs = shopSignTexts.map((t, i) =>
  createSignTexture(t, '#1b0d0a', i % 2 === 0 ? '#ffe2b0' : '#ffffff', i % 2 === 0 ? '#ff4a2a' : '#ffb35a', false)
);
function createOnsenShop(w, d, idx) {
  const g = new THREE.Group();
  const woodGeos = [];
  const roofGeos = [];
  const h = 6.4;
  addBoxToGeoList(woodGeos, d, h, w, d / 2, h / 2, 0);
  // 1F庇＆瓦屋根
  addBoxToGeoList(roofGeos, 1.6, 0.22, w + 0.4, -0.6, 3.25, 0, 0, 0, 0.32);
  addBoxToGeoList(roofGeos, d + 1.2, 0.3, w + 0.6, d / 2, h + 0.1, 0, 0, 0, 0);
  g.add(new THREE.Mesh(mergeGeos(woodGeos), atamiMat.shopWood));
  g.add(new THREE.Mesh(mergeGeos(roofGeos), atamiMat.shopRoof));

  // 店先の明るいガラス戸＆暖簾
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, w * 0.72), shopWindowMat);
  win.position.set(-0.03, 1.1, 0);
  const noren = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, w * 0.5), norenMat);
  noren.position.set(-0.12, 2.5, 0);
  // 2F窓
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, w * 0.6), shopWindowMat);
  win2.position.set(-0.03, 4.6, 0);
  g.add(win, noren, win2);

  // 赤提灯
  [-1, 1].forEach(s => {
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lanternMat);
    lan.scale.set(1, 1.35, 1);
    lan.position.set(-0.9, 2.55, s * (w * 0.38));
    g.add(lan);
  });

  // 屋根上の横看板
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.92, w * 0.23),
    new THREE.MeshBasicMaterial({ map: shopSignTexs[idx % shopSignTexs.length], toneMapped: false })
  );
  sign.position.set(-0.05, 3.9, 0);
  sign.rotation.y = -Math.PI / 2;
  g.add(sign);
  return g;
}

// -------------------------------------------------------------------------
// 5. 海辺のリゾートホテル＆山肌の旅館（バルコニー凹凸・屋上ネオン・航空障害灯）
// -------------------------------------------------------------------------
const hotelSignTexts = ['ホテル潮騒', '熱海温泉', '湯の宿 月光', 'HOTEL ATAMI', '海の見える宿', 'ホテル渚', '観光ホテル', '♨ 大浴場'];
const hotelSignTexs = hotelSignTexts.map((t, i) => {
  const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
  const [bg, fg, border] = palettes[i % palettes.length];
  return createSignTexture(t, bg, fg, border, false);
});

function createHotel({ w, d, h, matIdx, signIdx, beacon = false, billboard = -1 }) {
  const g = new THREE.Group();
  const concGeos = [];
  const neonGeos = [];
  const neonMat = [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber][matIdx % 3];

  // 斜面に食い込む基礎（低い側の隙間を隠す）
  addBoxToGeoList(concGeos, w * 1.1, 10, d * 1.1, 0, -4.8, 0);
  // ロビー階
  addBoxToGeoList(concGeos, w * 1.1, 0.4, d * 1.1, 0, 3.6, 0);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 3.4, d * 1.02), lobbyGlassMat);
  lobby.position.y = 1.7;
  g.add(lobby);

  // 客室タワー
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), atamiHotelMats[matIdx % atamiHotelMats.length]);
  tower.position.y = 3.8 + h / 2;
  g.add(tower);

  // 海側（-X面）のバルコニースラブ＆手すり（オーシャンビュー客室）
  const floorH = 3.1;
  const floors = Math.floor(h / floorH);
  for (let fl = 1; fl < floors; fl++) {
    const fy = 3.8 + fl * floorH;
    addBoxToGeoList(concGeos, 0.9, 0.2, d + 0.3, -w / 2 - 0.45, fy, 0);
    addBoxToGeoList(concGeos, 0.08, 0.6, d + 0.3, -w / 2 - 0.86, fy + 0.4, 0);
  }

  // 屋上パラペット＆機械室
  const roofY = 3.8 + h;
  addBoxToGeoList(concGeos, w + 0.3, 0.9, d + 0.3, 0, roofY + 0.45, 0);
  addBoxToGeoList(concGeos, w * 0.36, 2.4, d * 0.32, w * 0.15, roofY + 1.2, d * 0.18);
  // 屋上パラペット外周のネオン縁取り（4辺）
  addBoxToGeoList(neonGeos, w + 0.4, 0.16, 0.16, 0, roofY + 0.95, d / 2 + 0.2);
  addBoxToGeoList(neonGeos, w + 0.4, 0.16, 0.16, 0, roofY + 0.95, -d / 2 - 0.2);
  addBoxToGeoList(neonGeos, 0.16, 0.16, d + 0.4, w / 2 + 0.2, roofY + 0.95, 0);
  addBoxToGeoList(neonGeos, 0.16, 0.16, d + 0.4, -w / 2 - 0.2, roofY + 0.95, 0);

  g.add(new THREE.Mesh(mergeGeos(concGeos), atamiMat.hotelBase));
  g.add(new THREE.Mesh(mergeGeos(neonGeos), neonMat));

  // 屋上ネオンサイン（道路＆海側に向けて斜めに）
  const signW = Math.min(w * 1.05, 13);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signW * 0.25),
    new THREE.MeshBasicMaterial({ map: hotelSignTexs[signIdx % hotelSignTexs.length], side: THREE.DoubleSide, toneMapped: false })
  );
  sign.position.set(-w / 2 - 0.2, roofY + 2.4, 0);
  sign.rotation.y = -Math.PI / 2 + 0.32;
  g.add(sign);

  if (billboard >= 0) {
    const bb = buildRooftopBillboard(Math.min(d * 0.85, 10), 4.4, billboard, -Math.PI / 2 + 0.2);
    bb.position.set(w * 0.18, roofY + 0.9, -d * 0.1);
    g.add(bb);
  }

  if (beacon) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 4.2, 8), sharedMat.silverMetal);
    mast.position.set(w * 0.15, roofY + 4.5, d * 0.18);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), aviationBeaconMat);
    bl.position.set(w * 0.15, roofY + 6.7, d * 0.18);
    g.add(mast, bl);
  }
  return g;
}

export const atamiBuildings = [];
// 5-1. 沿道（温泉街ライン）：土産物屋とホテルを交互に
for (let i = 0; i < 16; i++) {
  const z = -i * 30 - 8;
  let obj;
  if (i % 3 === 1) {
    obj = createOnsenShop(9 + (i % 2) * 3, 7, i);
    obj.position.set(13.7, 0.2, z);
  } else {
    const w = 11 + (i % 4) * 2;
    obj = createHotel({
      w, d: 14 + (i % 3) * 3, h: 10 + (i % 5) * 4,
      matIdx: i, signIdx: i, beacon: i % 4 === 0, billboard: i % 5 === 2 ? i : -1
    });
    obj.position.set(17.5 + w / 2 + (i % 2) * 2.5, 0.2, z);
  }
  atamiGroup.add(obj);
  atamiBuildings.push(obj);
}

// 5-2. 斜面中腹の大型ホテル群
for (let i = 0; i < 9; i++) {
  const w = 16 + (i % 3) * 4;
  const x = 66 + (i % 3) * 16 + w / 2;
  const obj = createHotel({
    w, d: 20 + (i % 2) * 6, h: 26 + (i % 4) * 8,
    matIdx: i + 1, signIdx: i + 3, beacon: true
  });
  obj.position.set(x, hillY(x - w / 2), -i * (CONFIG.LOOP_DEPTH / 9) - 20);
  atamiGroup.add(obj);
  atamiBuildings.push(obj);
}

// 5-3. 山肌に点在する民家・旅館の灯り（クラスターごとにマージ）
for (let i = 0; i < 24; i++) {
  const g = new THREE.Group();
  const darkGeos = [];
  const lightGeos = [];
  const baseX = 110 + (i % 4) * 34 + (i % 3) * 7;
  const count = 5 + (i % 4);
  for (let k = 0; k < count; k++) {
    const hx = (k % 3) * 7 - 7 + ((k * 13) % 5);
    const hz = Math.floor(k / 3) * 8 - 6;
    const hw = 4 + (k % 2) * 2;
    const hh = 3.5 + (k % 3) * 2.5;
    const y = hillY(baseX + hx - hw / 2) - hillY(baseX);
    addBoxToGeoList(darkGeos, hw, hh + 4, hw, hx, y + (hh - 4) / 2, hz);
    if ((k + i) % 3 !== 0) addBoxToGeoList(lightGeos, 0.1, 0.9, hw * 0.5, hx - hw / 2 - 0.05, y + hh * 0.6, hz);
    if ((k + i) % 2 === 0) addBoxToGeoList(lightGeos, 0.1, 0.8, hw * 0.4, hx - hw / 2 - 0.05, y + hh * 0.25, hz + 0.4);
  }
  g.add(new THREE.Mesh(mergeGeos(darkGeos), atamiMat.houseDark));
  const mergedLights = mergeGeos(lightGeos);
  if (mergedLights) g.add(new THREE.Mesh(mergedLights, houseLightMat));
  g.position.set(baseX, hillY(baseX), -i * (CONFIG.LOOP_DEPTH / 24) - 4);
  atamiGroup.add(g);
  atamiBuildings.push(g);
}

// -------------------------------------------------------------------------
// 6. 湯けむり（温泉の噴気：カメラ正対ビルボードで立ち昇り＆フェード）
// -------------------------------------------------------------------------
const steamTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(230,236,255,0.35)');
  grad.addColorStop(1, 'rgba(220,230,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
const steamGeo = new THREE.PlaneGeometry(1, 1);
export const atamiSteams = [];
const STEAM_PUFFS = 4;
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group();
  const x = 16 + (i % 5) * 11 + (i % 2) * 4;
  for (let p = 0; p < STEAM_PUFFS; p++) {
    const mat = new THREE.MeshBasicMaterial({
      map: steamTex, color: 0xd8e2ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false
    });
    const puff = new THREE.Mesh(steamGeo, mat);
    puff.userData.phase = p / STEAM_PUFFS;
    puff.userData.drift = (p % 2 === 0 ? 1 : -1) * 0.6;
    g.add(puff);
  }
  // 噴気口（石組みの湯元）
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.8, 8), atamiMat.stone);
  vent.position.y = 0.4;
  g.add(vent);
  g.userData.speed = 0.12 + (i % 3) * 0.03;
  g.position.set(x, hillY(x) + 0.2, -i * (CONFIG.LOOP_DEPTH / 10) - 15);
  atamiGroup.add(g);
  atamiSteams.push(g);
}

// -------------------------------------------------------------------------
// 7. 山頂の城（ライトアップ天守閣）＆ロープウェイ
// -------------------------------------------------------------------------
export const castleHill = new THREE.Group();
export let ropewayGondola = null;
const ropewayStart = new THREE.Vector3();
const ropewayEnd = new THREE.Vector3();
(() => {
  const g = castleHill;
  // 石垣（台形の四角錐台）
  const baseGeo = new THREE.CylinderGeometry(9.5, 13, 7, 4, 1);
  baseGeo.rotateY(Math.PI / 4);
  const base = new THREE.Mesh(baseGeo, atamiMat.stone);
  base.position.y = 3.0;
  g.add(base);

  // 天守閣：白壁の層＋反り屋根（4段）
  const tiers = [[12, 4.2], [9.6, 3.8], [7.4, 3.4], [5.4, 3.2]];
  let y = 6.5;
  const wallGeos = [];
  const roofGeos = [];
  const winGeos = [];
  tiers.forEach(([size, h], idx) => {
    addBoxToGeoList(wallGeos, size, h, size * 0.85, 0, y + h / 2, 0);
    // 窓列（四方）
    addBoxToGeoList(winGeos, size * 0.7, 0.5, 0.08, 0, y + h * 0.55, size * 0.425 + 0.05);
    addBoxToGeoList(winGeos, size * 0.7, 0.5, 0.08, 0, y + h * 0.55, -size * 0.425 - 0.05);
    addBoxToGeoList(winGeos, 0.08, 0.5, size * 0.6, -size / 2 - 0.05, y + h * 0.55, 0);
    addBoxToGeoList(winGeos, 0.08, 0.5, size * 0.6, size / 2 + 0.05, y + h * 0.55, 0);
    y += h;
    const roof = new THREE.ConeGeometry(size * 0.86, idx === tiers.length - 1 ? 3.6 : 1.9, 4, 1);
    roof.rotateY(Math.PI / 4);
    roof.scale(1, 1, 0.85);
    roof.translate(0, y + (idx === tiers.length - 1 ? 1.8 : 0.95), 0);
    roofGeos.push(roof);
    y += idx === tiers.length - 1 ? 0 : 0.9;
  });
  g.add(new THREE.Mesh(mergeGeos(wallGeos), atamiMat.castleWall));
  g.add(new THREE.Mesh(mergeGeos(roofGeos), atamiMat.castleRoof));
  g.add(new THREE.Mesh(mergeGeos(winGeos), castleGoldMat));
  // 金の鯱
  [-1, 1].forEach(s => {
    const shachi = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 6), castleGoldMat);
    shachi.position.set(s * 1.6, y + 3.3, 0);
    shachi.rotation.z = s * 0.4;
    g.add(shachi);
  });

  // ロープウェイ（山頂駅⇄中腹駅）
  ropewayStart.set(-7, 9.5, 6);
  const bottomX = 64;
  const castleX = 168;
  ropewayEnd.set(bottomX - castleX, hillY(bottomX) - hillY(castleX) + 6.5, 24);
  const dir = new THREE.Vector3().subVectors(ropewayEnd, ropewayStart);
  const len = dir.length();
  [-0.6, 0.6].forEach(off => {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 4), atamiMat.cable);
    cable.position.copy(ropewayStart).add(ropewayEnd).multiplyScalar(0.5);
    cable.position.z += off;
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.add(cable);
  });
  // 両端の駅舎
  const stationGeos = [];
  addBoxToGeoList(stationGeos, 4.5, 3.4, 5, ropewayStart.x, ropewayStart.y - 2.4, ropewayStart.z);
  addBoxToGeoList(stationGeos, 4.5, 3.4, 5, ropewayEnd.x, ropewayEnd.y - 2.4, ropewayEnd.z);
  addBoxToGeoList(stationGeos, 4.5, 12, 5, ropewayEnd.x, ropewayEnd.y - 10, ropewayEnd.z);
  g.add(new THREE.Mesh(mergeGeos(stationGeos), atamiMat.hotelBase));

  const gondola = new THREE.Group();
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 1.6), atamiMat.gondola);
  cabin.position.y = -1.6;
  const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.6, 1.64), shopWindowMat);
  cabinWin.position.y = -1.3;
  const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), sharedMat.steel);
  hanger.position.y = -0.45;
  gondola.add(cabin, cabinWin, hanger);
  g.add(gondola);
  ropewayGondola = gondola;

  g.position.set(castleX, hillY(castleX) - 0.5, -250);
  atamiGroup.add(g);
})();

// -------------------------------------------------------------------------
// 8. 熱海港の防波堤＆紅白灯台・ヨット・初島
// -------------------------------------------------------------------------
export const breakwater = new THREE.Group();
(() => {
  const geos = [];
  addBoxToGeoList(geos, 70, 2.0, 5, -35, -2.6, 0);
  addBoxToGeoList(geos, 5, 2.0, 40, -68, -2.6, -18);
  breakwater.add(new THREE.Mesh(mergeGeos(geos), atamiMat.seawall));
  const towers = [[-68, -38, lighthouseRedMat, 0xd8283a], [-36, 2.5, lighthouseGreenMat, 0xe8f0ff]];
  towers.forEach(([x, z, lightMat, bodyHex]) => {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.3, 7, 10),
      new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.45, metalness: 0.2, emissive: bodyHex, emissiveIntensity: 0.25 })
    );
    body.position.set(x, 1.0, z);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), lightMat);
    lamp.position.set(x, 5.0, z);
    breakwater.add(body, lamp);
  });
  breakwater.position.set(-50, 0, -320);
  atamiGroup.add(breakwater);
})();

export const atamiYachts = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  const hullGeo = new THREE.BoxGeometry(2.2, 1.1, 7.2);
  const hull = new THREE.Mesh(hullGeo, atamiMat.hullWhite);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 4), atamiMat.hullWhite);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.5);
  bow.position.z = -4.8;
  const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 2.6), shopWindowMat);
  cabinWin.position.set(0, 0.85, 0.6);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 10, 6), sharedMat.silverMetal);
  mast.position.set(0, 5.5, -0.6);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), mastLightMat);
  mastLight.position.set(0, 10.6, -0.6);
  g.add(hull, bow, cabinWin, mast, mastLight);
  g.position.set(-60 - (i % 3) * 16, -3.1, -i * (CONFIG.LOOP_DEPTH / 6) - 30);
  g.rotation.y = (i % 2 === 0 ? 0.3 : -0.25);
  atamiGroup.add(g);
  atamiYachts.push(g);
}

// 初島（沖合の遠景シルエット＋集落の灯り＋灯台）
export const hatsushima = new THREE.Group();
export let hatsushimaBeacon = null;
(() => {
  const islandGeo = new THREE.SphereGeometry(40, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  islandGeo.scale(1.6, 0.22, 1.0);
  const island = new THREE.Mesh(islandGeo, atamiMat.hill);
  island.position.y = -3.4;
  hatsushima.add(island);
  const lightGeos = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    addBoxToGeoList(lightGeos, 0.8, 0.8, 0.8, Math.cos(a) * 52, -1.6 + (k % 3) * 0.6, Math.sin(a) * 30);
  }
  hatsushima.add(new THREE.Mesh(mergeGeos(lightGeos), houseLightMat));
  const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 9, 8), atamiMat.hullWhite);
  lhBody.position.set(14, 9, -6);
  hatsushimaBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), islandBeaconMat);
  hatsushimaBeacon.position.set(14, 14.5, -6);
  hatsushima.add(lhBody, hatsushimaBeacon);
  hatsushima.position.set(-230, 0, -300);
  atamiGroup.add(hatsushima);
})();

// -------------------------------------------------------------------------
// 毎フレーム更新（Zero-Allocation）
// -------------------------------------------------------------------------
export function updateAtami(dt, elapsed, dz) {
  promenadeTex.offset.y += dz * (PROMENADE_REPEAT / LONG);

  for (let i = 0; i < atamiLamps.length; i++) wrapZ(atamiLamps[i], dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
  for (let i = 0; i < atamiPalms.length; i++) wrapZ(atamiPalms[i], dz, CONFIG.LOOP_DEPTH, 46);
  for (let i = 0; i < atamiBuildings.length; i++) wrapZ(atamiBuildings[i], dz, CONFIG.LOOP_DEPTH, 60);
  wrapZ(omiyaPine, dz, CONFIG.LOOP_DEPTH, 50);
  wrapZ(castleHill, dz, CONFIG.LOOP_DEPTH, 90);
  wrapZ(breakwater, dz, CONFIG.LOOP_DEPTH, 70);

  // 湯けむり：ゆっくり立ち昇りながら膨らんで消える
  for (let i = 0; i < atamiSteams.length; i++) {
    const g = atamiSteams[i];
    wrapZ(g, dz, CONFIG.LOOP_DEPTH, 55);
    const speed = g.userData.speed;
    for (let p = 0; p < STEAM_PUFFS; p++) {
      const puff = g.children[p];
      const t = (elapsed * speed + puff.userData.phase) % 1;
      const s = 2.2 + t * 7.5;
      puff.position.set(puff.userData.drift * t * 3.2 + Math.sin(elapsed * 0.7 + p) * 0.4, 1.2 + t * 13, 0);
      puff.scale.set(s, s, s);
      puff.quaternion.copy(camera.quaternion);
      puff.material.opacity = Math.sin(t * Math.PI) * 0.42;
    }
  }

  // ロープウェイのゴンドラ往復（両端で一旦停車）
  if (ropewayGondola) {
    const cycle = (elapsed * 0.035) % 2;
    let t = cycle < 1 ? cycle : 2 - cycle;
    t = Math.min(1, Math.max(0, (t - 0.06) / 0.88));
    t = t * t * (3 - 2 * t);
    ropewayGondola.position.lerpVectors(ropewayStart, ropewayEnd, t);
    ropewayGondola.rotation.z = Math.sin(elapsed * 1.3) * 0.03;
  }

  // ヨットの揺れ（ゆっくり沖を流れる）
  for (let i = 0; i < atamiYachts.length; i++) {
    const y = atamiYachts[i];
    y.position.z += dz * 0.85 + 1.2 * dt;
    if (y.position.z > 70) y.position.z -= CONFIG.LOOP_DEPTH;
    y.position.y = -3.1 + Math.sin(elapsed * 1.7 + i * 1.4) * 0.16;
    y.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.05;
    y.rotation.x = Math.cos(elapsed * 0.9 + i * 0.7) * 0.02;
  }

  // 波打ち際の白波の明滅
  surfMat.opacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 1.4));

  // 防波堤灯台（赤：4秒1閃、緑：3秒1閃）＆初島灯台
  const redOn = (elapsed % 4.0) < 0.6 ? 3.2 : 0.12;
  lighthouseRedMat.color.setRGB(1.0 * redOn, 0.16 * redOn, 0.25 * redOn);
  const greenOn = ((elapsed + 1.3) % 3.0) < 0.6 ? 3.2 : 0.12;
  lighthouseGreenMat.color.setRGB(0.12 * greenOn, 1.0 * greenOn, 0.54 * greenOn);
  if (hatsushimaBeacon) {
    const w = Math.pow(Math.max(0, Math.sin(elapsed * 1.6)), 8) * 3.6 + 0.15;
    islandBeaconMat.color.setRGB(w, w, w);
  }
}
