// =========================================================================
// 熱海（Atami）:
// 左＝相模湾＆ライトアップサンビーチ＆ヤシ並木プロムナード＆防波堤灯台＆ヨット＆初島
// 右＝温泉街（土産物屋・提灯）＆海辺のリゾートホテル群＆山肌の旅館＆湯けむり＆山頂の城＆ロープウェイ
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { palmFrondGeometry } from './vegetationGeometry.js';
import { roundedBox, addFacadeRelief } from './modelDetails.js';
import {
  sharedMat,
  createSignTexture,
  createOnsenHotelMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene, camera } from './graphics.js';
import { retroSun } from './environment.js';
import { state, showToast } from './state.js';
import { atamiCourse, ATAMI_SECTIONS, ATAMI_LANDMARK_POS } from './atamiSections.js';
import { atamiTerrainGroup, updateAtamiTerrain, surfFoamMat, setAtamiWet } from './atamiTerrain.js';
import { atamiLandmarkGroup, updateAtamiLandmarks } from './atamiLandmarks.js';

export { setAtamiWet };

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
  palmFrond: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x244c2c, roughness: 0.7, metalness: 0.1, emissive: 0x05221a, emissiveIntensity: 0.6 }),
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

// 温泉ホテルの外壁（お台場のガラス張りとは違う、タイル壁＋障子の灯りの昭和ホテル）
const atamiHotelMats = [
  createOnsenHotelMaterial('#ff4a2a'),
  createOnsenHotelMaterial('#ffb35a'),
  createOnsenHotelMaterial('#7ae7ff')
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

// 道路と歩道の境のガードレール（2段レール）
[0.55, 0.95].forEach(y => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, LONG, 1, 1, 72), atamiMat.rail);
  rail.position.set(-10.15, y, LONG_Z);
  atamiGroup.add(rail);
});

// 海側の地形（プロムナード・砂浜・断崖・消波ブロック）は区間ごとに atamiTerrain.js で周回位置固定
atamiGroup.add(atamiTerrainGroup);
atamiGroup.add(atamiLandmarkGroup);

// -------------------------------------------------------------------------
// 2. 街灯（ナトリウム灯）＆国道135号の案内標識ガントリー
// -------------------------------------------------------------------------
export const atamiLamps = [];
const ATAMI_SIGN_TEXTS = {
  station: ['国道135号  熱海駅 ←', 'ATAMI ONSEN ♨ 1989'],
  port: ['熱海港  親水公園 ←', '初島航路 ← 熱海港'],
  beach: ['熱海サンビーチ ←', 'ATAMI ONSEN ♨ 1989'],
  nishikigaura: ['錦ヶ浦  伊東 ↑', '錦ヶ浦トンネル'],
  akao: ['ニューアカオ ←', '伊東 ↑  網代 ↑'],
  coast: ['国道135号  熱海 ↑', '湯河原 ←  熱海駅 ↑']
};
const atamiSectionSignTexs = ATAMI_SECTIONS.map(sec =>
  ATAMI_SIGN_TEXTS[sec.key].map(t =>
    t.includes('1989')
      ? createSignTexture(t, '#1a0c2e', '#ffd166', '#ff71ce', false)
      : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
  )
);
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
      new THREE.MeshBasicMaterial({ map: atamiSectionSignTexs[0][0], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(-4.9, 7.5, 0.82);
    g.add(sign);
    g.userData.sign = sign;
    g.userData.signSlot = Math.floor(i / 4) % 2;
    g.userData.signSection = -1;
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
    const geo = palmFrondGeometry(3.1 + (f % 3) * 0.22, f);
    geo.rotateZ(-0.1 - (f % 2) * 0.07);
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
const shopVSignTexs = shopSignTexts.map((t, i) =>
  createSignTexture(t, i % 2 === 0 ? '#2a0a06' : '#0a0a1e', '#ffffff', i % 2 === 0 ? '#ff4a2a' : '#ffb35a', true)
);
const latticeWoodMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.8, metalness: 0.05 });
const kawaraMat = new THREE.MeshStandardMaterial({ color: 0x1a1e2a, roughness: 0.45, metalness: 0.45 });

// 2階建ての木造土産物屋：格子戸・2階の手すり・瓦の切妻屋根＋鬼瓦・提灯列・縦看板
function createOnsenShop(w, d, idx) {
  const g = new THREE.Group();
  const woodGeos = [];
  const roofGeos = [];
  const latticeGeos = [];
  const h = 6.4;
  addBoxToGeoList(woodGeos, d, h, w, d / 2, h / 2, 0);

  // 1F庇（瓦）
  addBoxToGeoList(roofGeos, 1.8, 0.22, w + 0.4, -0.7, 3.25, 0, 0, 0, 0.32);
  // 切妻屋根（棟は道路と平行）＋棟瓦＋鬼瓦
  const pitch = 0.42;
  const half = d / 2 + 0.7;
  const slabL = half / Math.cos(pitch);
  const rise = half * Math.tan(pitch);
  addBoxToGeoList(roofGeos, slabL, 0.26, w + 0.8, d / 2 - half / 2, h + rise / 2, 0, 0, 0, pitch);
  addBoxToGeoList(roofGeos, slabL, 0.26, w + 0.8, d / 2 + half / 2, h + rise / 2, 0, 0, 0, -pitch);
  addBoxToGeoList(roofGeos, 0.5, 0.4, w + 1.0, d / 2, h + rise + 0.05, 0);
  [-1, 1].forEach(sz => addBoxToGeoList(roofGeos, 0.7, 0.8, 0.3, d / 2, h + rise + 0.2, sz * (w / 2 + 0.5)));
  // 妻側の壁（屋根下の三角部分を簡易に塞ぐ）
  addBoxToGeoList(woodGeos, d * 0.6, rise * 0.7, w - 0.2, d / 2, h + rise * 0.3, 0);

  // 1F格子（明るいガラス戸の前に縦格子）
  const winW = w * 0.72;
  for (let z = -winW / 2; z <= winW / 2; z += 0.32) addBoxToGeoList(latticeGeos, 0.06, 2.0, 0.07, -0.12, 1.1, z);
  addBoxToGeoList(latticeGeos, 0.1, 0.12, winW + 0.2, -0.12, 2.15, 0);
  // 2F：張り出し縁＋手すり＋格子窓
  addBoxToGeoList(woodGeos, 0.9, 0.16, w - 0.6, -0.45, 3.85, 0);
  addBoxToGeoList(latticeGeos, 0.08, 0.08, w - 0.6, -0.86, 4.65, 0);
  for (let z = -(w - 0.6) / 2; z <= (w - 0.6) / 2; z += 0.45) addBoxToGeoList(latticeGeos, 0.05, 0.75, 0.05, -0.86, 4.25, z);
  for (let z = -w * 0.3; z <= w * 0.3; z += 0.25) addBoxToGeoList(latticeGeos, 0.05, 0.9, 0.05, -0.08, 4.6, z);

  g.add(new THREE.Mesh(mergeGeos(woodGeos), atamiMat.shopWood));
  g.add(new THREE.Mesh(mergeGeos(roofGeos), kawaraMat));
  g.add(new THREE.Mesh(mergeGeos(latticeGeos), latticeWoodMat));

  // 店先の明るいガラス戸＆暖簾＆2F窓
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, winW), shopWindowMat);
  win.position.set(-0.03, 1.1, 0);
  const noren = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, w * 0.5), norenMat);
  noren.position.set(-0.32, 2.5, 0);
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, w * 0.6), shopWindowMat);
  win2.position.set(-0.03, 4.6, 0);
  g.add(win, noren, win2);

  // 軒下の提灯列
  const lanGeos = [];
  const lanN = Math.max(3, Math.floor(w / 1.6));
  for (let k = 0; k < lanN; k++) {
    const geo = new THREE.SphereGeometry(0.28, 10, 8);
    geo.scale(1, 1.35, 1);
    geo.translate(-1.3, 2.75, -w / 2 + 0.8 + k * ((w - 1.6) / (lanN - 1)));
    lanGeos.push(geo);
  }
  g.add(new THREE.Mesh(mergeGeos(lanGeos), lanternMat));

  // 屋根上の横看板
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.92, w * 0.23),
    new THREE.MeshBasicMaterial({ map: shopSignTexs[idx % shopSignTexs.length], toneMapped: false })
  );
  sign.position.set(-0.05 - 1.0, 3.9 + 0.3, 0);
  sign.rotation.y = -Math.PI / 2;
  g.add(sign);

  // 店先の縦看板（進行方向に向けて立てる）
  const vs = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 2.6),
    new THREE.MeshBasicMaterial({ map: shopVSignTexs[(idx + 2) % shopVSignTexs.length], toneMapped: false, side: THREE.DoubleSide })
  );
  vs.position.set(-1.7, 1.55, w / 2 - 0.4);
  g.add(vs);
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

const hotelVSignTexs = hotelSignTexts.map((t, i) => {
  const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
  const [bg, fg, border] = palettes[i % palettes.length];
  return createSignTexture(t.replace(/\s/g, ''), bg, fg, border, true, { subText: '♨' });
});
const canopyGlowMat = makeHDRNeonMat(0xffd9a0, 1.7);

// 温泉ホテル：ロビー階＋客室棟（variant 1 は上層セットバック）＋海側バルコニー＋車寄せ＋縦型袖看板＋屋上機器
function createHotel({ w, d, h, matIdx, signIdx, beacon = false, billboard = -1 }) {
  const g = new THREE.Group();
  const concGeos = [];
  const neonGeos = [];
  const steelGeos = [];
  const neonMat = [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber][matIdx % 3];
  const variant = (matIdx + signIdx) % 3;
  const facade = atamiHotelMats[matIdx % atamiHotelMats.length];

  // 斜面に食い込む基礎（低い側の隙間を隠す）
  addBoxToGeoList(concGeos, w * 1.1, 10, d * 1.1, 0, -4.8, 0);
  // ロビー階
  addBoxToGeoList(concGeos, w * 1.1, 0.4, d * 1.1, 0, 3.6, 0);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 3.4, d * 1.02), lobbyGlassMat);
  lobby.position.y = 1.7;
  g.add(lobby);

  // 客室棟
  const lowH = variant === 1 ? Math.max(8, h * 0.62) : h;
  const tower = new THREE.Mesh(roundedBox(w, lowH, d, 0.09), facade);
  tower.position.y = 3.8 + lowH / 2;
  g.add(tower);
  addFacadeRelief(concGeos, steelGeos, w, d, lowH + 3.8, 1, matIdx);
  const floorH = 3.1;
  for (let fl = 1; fl < Math.floor(lowH / floorH); fl++) {
    const fy = 3.8 + fl * floorH;
    addBoxToGeoList(concGeos, 0.9, 0.2, d + 0.3, -w / 2 - 0.45, fy, 0);
    addBoxToGeoList(concGeos, 0.08, 0.6, d + 0.3, -w / 2 - 0.86, fy + 0.4, 0);
  }
  // 側面の縦フィン（階段室の縦ライン）
  addBoxToGeoList(concGeos, w * 0.12, lowH, 0.5, w * 0.2, 3.8 + lowH / 2, d / 2 + 0.25);

  let roofY = 3.8 + lowH;
  let topW = w;
  let topD = d;
  let topX = 0;
  if (variant === 1) {
    // 上層セットバック（山側へ下げた展望客室＋屋上テラスのネオン）
    const upH = h - lowH;
    topW = w * 0.62;
    topD = d * 0.82;
    topX = w * 0.19;
    const up = new THREE.Mesh(new THREE.BoxGeometry(topW, upH, topD), facade);
    up.position.set(topX, roofY + upH / 2, 0);
    g.add(up);
    addBoxToGeoList(concGeos, w + 0.3, 0.7, d + 0.3, 0, roofY + 0.35, 0);
    addBoxToGeoList(neonGeos, 0.16, 0.16, d + 0.4, -w / 2 - 0.2, roofY + 0.75, 0);
    for (let fl = 1; fl < Math.floor(upH / floorH); fl++) {
      const fy = roofY + fl * floorH;
      addBoxToGeoList(concGeos, 0.7, 0.2, topD + 0.2, topX - topW / 2 - 0.35, fy, 0);
    }
    roofY += upH;
  }

  // 屋上パラペット＆機械室＆外周ネオン
  addBoxToGeoList(concGeos, topW + 0.3, 0.9, topD + 0.3, topX, roofY + 0.45, 0);
  addBoxToGeoList(concGeos, topW * 0.36, 2.4, topD * 0.32, topX + topW * 0.15, roofY + 1.2, topD * 0.18);
  addBoxToGeoList(neonGeos, topW + 0.4, 0.16, 0.16, topX, roofY + 0.95, topD / 2 + 0.2);
  addBoxToGeoList(neonGeos, topW + 0.4, 0.16, 0.16, topX, roofY + 0.95, -topD / 2 - 0.2);
  addBoxToGeoList(neonGeos, 0.16, 0.16, topD + 0.4, topX + topW / 2 + 0.2, roofY + 0.95, 0);
  addBoxToGeoList(neonGeos, 0.16, 0.16, topD + 0.4, topX - topW / 2 - 0.2, roofY + 0.95, 0);
  if (variant !== 1) {
    // 給水タンク
    [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([lx, lz]) => {
      addBoxToGeoList(steelGeos, 0.12, 1.3, 0.12, topX - topW * 0.2 + lx, roofY + 1.55, -topD * 0.22 + lz);
    });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.9, 12), sharedMat.tankSteel);
    tank.position.set(topX - topW * 0.2, roofY + 3.1, -topD * 0.22);
    g.add(tank);
  }

  // 車寄せキャノピー（道路側・下面が暖色に光る）
  addBoxToGeoList(concGeos, 3.4, 0.35, d * 0.5, -w / 2 - 1.7, 3.55, -d * 0.12);
  [-1, 1].forEach(sz => addBoxToGeoList(steelGeos, 0.18, 3.4, 0.18, -w / 2 - 3.2, 1.7, -d * 0.12 + sz * d * 0.22));
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, d * 0.48), canopyGlowMat);
  canopy.position.set(-w / 2 - 1.7, 3.35, -d * 0.12);
  g.add(canopy);

  // 縦型袖看板（昭和の温泉ホテルらしい、進行方向に向いた縦長ネオン）
  if (h >= 12) {
    const vh = Math.min(lowH * 0.72, 13);
    const vs = new THREE.Mesh(
      new THREE.PlaneGeometry(vh * 0.26, vh),
      new THREE.MeshBasicMaterial({ map: hotelVSignTexs[signIdx % hotelVSignTexs.length], toneMapped: false, side: THREE.DoubleSide })
    );
    vs.position.set(-w / 2 - 1.1, 3.8 + lowH * 0.5, d / 2 - 0.2);
    g.add(vs);
    [0.25, 0.75].forEach(f => addBoxToGeoList(steelGeos, 1.2, 0.12, 0.12, -w / 2 - 0.55, 3.8 + lowH * 0.5 + (f - 0.5) * vh, d / 2 - 0.2));
  }

  g.add(new THREE.Mesh(mergeGeos(concGeos), atamiMat.hotelBase));
  g.add(new THREE.Mesh(mergeGeos(neonGeos), neonMat));
  const ms = mergeGeos(steelGeos);
  if (ms) g.add(new THREE.Mesh(ms, sharedMat.steel));

  // 屋上ネオンサイン（道路＆海側に向けて斜めに）
  const signW = Math.min(topW * 1.05, 13);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signW * 0.25),
    new THREE.MeshBasicMaterial({ map: hotelSignTexs[signIdx % hotelSignTexs.length], side: THREE.DoubleSide, toneMapped: false })
  );
  sign.position.set(topX - topW / 2 - 0.2, roofY + 2.4, 0);
  sign.rotation.y = -Math.PI / 2 + 0.32;
  g.add(sign);

  if (billboard >= 0 && variant !== 1) {
    const bb = buildRooftopBillboard(Math.min(d * 0.85, 10), 4.4, billboard, -Math.PI / 2 + 0.2);
    bb.position.set(w * 0.18, roofY + 0.9, -d * 0.1);
    g.add(bb);
  }

  if (beacon) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 4.2, 8), sharedMat.silverMetal);
    mast.position.set(topX + topW * 0.15, roofY + 4.5, topD * 0.18);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), aviationBeaconMat);
    bl.position.set(topX + topW * 0.15, roofY + 6.7, topD * 0.18);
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
  obj.userData.kind = 'town';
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
  obj.userData.kind = 'hillside';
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
  g.userData.kind = 'houses';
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
// 9. 沖の漁火（いさりび：集魚灯を連ねた漁船の灯りが水平線に並ぶ）
// -------------------------------------------------------------------------
const isaribiMat = makeHDRNeonMat(0xe8fff0, 3.0);
const isaribiGlowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(220,255,235,0.9)');
  g.addColorStop(0.4, 'rgba(160,255,210,0.25)');
  g.addColorStop(1, 'rgba(120,255,200,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const isaribiGlowMat = new THREE.SpriteMaterial({ map: isaribiGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
export const atamiIsaribi = [];
for (let i = 0; i < 12; i++) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 9), atamiMat.houseDark);
  g.add(hull);
  // 船上に張った電球の列
  const bulbGeos = [];
  for (let k = 0; k < 7; k++) addBoxToGeoList(bulbGeos, 0.5, 0.5, 0.5, 0, 3.2 + Math.sin((k / 6) * Math.PI) * 0.9, -3.6 + k * 1.2);
  addBoxToGeoList(bulbGeos, 0.12, 4.4, 0.12, 0, 2.2, 0);
  g.add(new THREE.Mesh(mergeGeos(bulbGeos), isaribiMat));
  const glow = new THREE.Sprite(isaribiGlowMat);
  glow.scale.set(22, 12, 1);
  glow.position.y = 3.6;
  g.add(glow);
  g.position.set(-150 - (i % 4) * 38 - (i % 3) * 9, -3.2, -i * (CONFIG.LOOP_DEPTH / 12) - 10);
  g.userData.phase = i * 1.7;
  atamiGroup.add(g);
  atamiIsaribi.push(g);
}

// -------------------------------------------------------------------------
// 10. 月の道（海面に映る月光のきらめき：月の真下から手前へ伸びる光の帯）
//     月と水面は曲率変形の対象外なので、この帯も対象外（main.js で除外）にして月の位置に合わせる
// -------------------------------------------------------------------------
const moonRoadTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  // 帯の芯（中央ほど明るい柔らかな光の帯：水平線側が明るい）
  for (let y = 0; y < 512; y++) {
    const v = 1 - y / 512;                         // 0=手前 → 1=水平線
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    const a = 0.10 + 0.30 * v;
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, 1);
  }
  // 波頭のきらめき（横長の光の粒：中央に集まる）
  for (let i = 0; i < 2600; i++) {
    const y = Math.random() * 512;
    const v = 1 - y / 512;
    const x = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 150;
    const len = 6 + Math.random() * 26 * (1 - v * 0.6);
    const center = 1 - Math.min(1, Math.abs(x - 128) / 128);
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + Math.random() * 0.65) * (0.3 + 0.7 * center)})`;
    ctx.fillRect(x - len / 2, y, len, 2 + Math.random() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
})();
const MOON_ROAD_LEN = 360;
export const atamiMoonRoad = (() => {
  // 手前が細く奥が広い台形（-z 方向へ伸びる）
  const geo = new THREE.BufferGeometry();
  const nearW = 8, farW = 70;
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -nearW / 2, 0, 0, nearW / 2, 0, 0, farW / 2, 0, -MOON_ROAD_LEN, -farW / 2, 0, -MOON_ROAD_LEN
  ], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.MeshBasicMaterial({
    map: moonRoadTex, color: 0xffd98a, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false
  });
  const m = new THREE.Mesh(geo, mat);
  m.visible = false;
  m.renderOrder = 2;
  scene.add(m);
  return m;
})();

// -------------------------------------------------------------------------
// 毎フレーム更新（Zero-Allocation）
// -------------------------------------------------------------------------
let currentSectionIndex = -1;
export function getAtamiSectionLabel() {
  return ATAMI_SECTIONS[atamiCourse.sectionIndexAt(state.lapDistance)].label;
}

export function updateAtami(dt, elapsed, dz) {
  const lapD = state.lapDistance;
  const P = ATAMI_LANDMARK_POS;
  const C = atamiCourse;

  updateAtamiTerrain(lapD);
  updateAtamiLandmarks(dt, elapsed, lapD);

  // 街灯ガントリー：トンネル内は出さない／案内標識は区間ごとに差し替え
  for (let i = 0; i < atamiLamps.length; i++) {
    const g = atamiLamps[i];
    wrapZ(g, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
    const d = C.wrap(lapD - g.position.z);
    g.visible = d < P.tunnelStart - 6 || d > P.tunnelEnd + 6;
    if (g.userData.sign) {
      const si = C.sectionIndexAt(d);
      if (si !== g.userData.signSection) {
        g.userData.signSection = si;
        g.userData.sign.material.map = atamiSectionSignTexs[si][g.userData.signSlot];
      }
    }
  }
  // ヤシ並木（港・サンビーチのみ、お宮の松の周りは空ける）
  for (let i = 0; i < atamiPalms.length; i++) {
    const p = atamiPalms[i];
    wrapZ(p, dz, CONFIG.LOOP_DEPTH, 46);
    const d = C.wrap(lapD - p.position.z);
    p.visible = ATAMI_SECTIONS[C.sectionIndexAt(d)].palms && Math.abs(d - P.omiyaPine) > 9 && Math.abs(d - P.moonTerrace) > 18;
  }
  // 建物（沿道=town、斜面中腹=hillside、民家の灯り=常時）
  for (let i = 0; i < atamiBuildings.length; i++) {
    const b = atamiBuildings[i];
    wrapZ(b, dz, CONFIG.LOOP_DEPTH, 60);
    const kind = b.userData.kind;
    if (kind === 'houses') continue;
    const d = C.wrap(lapD - b.position.z);
    const sec = ATAMI_SECTIONS[C.sectionIndexAt(d)];
    b.visible = (kind === 'town' ? sec.town : sec.hillside) && Math.abs(d - P.bayResort) > 48;
  }
  C.placeOnCourse(omiyaPine, P.omiyaPine, lapD, 50);
  C.placeOnCourse(castleHill, P.castle, lapD, 120);
  C.placeOnCourse(breakwater, P.breakwater, lapD, 80);

  // 区間進入通知
  const secIdx = C.sectionIndexAt(lapD);
  if (secIdx !== currentSectionIndex) {
    const entered = currentSectionIndex !== -1;
    currentSectionIndex = secIdx;
    if (entered && state.isStarted && state.location === 'atami') showToast(`♨️ ${ATAMI_SECTIONS[secIdx].name}`);
  }

  // 湯けむり：ゆっくり立ち昇りながら膨らんで消える
  for (let i = 0; i < atamiSteams.length; i++) {
    const g = atamiSteams[i];
    wrapZ(g, dz, CONFIG.LOOP_DEPTH, 55);
    g.visible = ATAMI_SECTIONS[C.sectionIndexAt(lapD - g.position.z)].steam;
    if (!g.visible) continue;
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
    if (y.position.z > 70) {
      y.position.z -= CONFIG.LOOP_DEPTH;
      // 再出現時に、ニューアカオの足元やトンネルの岩山と重なる位置なら隠す
      const d = C.wrap(lapD - y.position.z);
      y.visible = Math.abs(d - P.akao) > 130 && (d < P.tunnelStart - 40 || d > P.tunnelEnd + 40);
    }
    y.position.y = -3.1 + Math.sin(elapsed * 1.7 + i * 1.4) * 0.16;
    y.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.05;
    y.rotation.x = Math.cos(elapsed * 0.9 + i * 0.7) * 0.02;
  }

  // 漁火：沖をゆっくり流れながら波に揺れる
  for (let i = 0; i < atamiIsaribi.length; i++) {
    const b = atamiIsaribi[i];
    b.position.z += dz * 0.9 + 0.6 * dt;
    if (b.position.z > 80) b.position.z -= CONFIG.LOOP_DEPTH;
    b.position.y = -3.2 + Math.sin(elapsed * 1.1 + b.userData.phase) * 0.25;
    b.rotation.z = Math.sin(elapsed * 0.8 + b.userData.phase) * 0.06;
  }

  // 月の道：カメラから月（夕焼けは太陽）へ向かう方向に、海面の上へ光の帯を敷く
  const road = atamiMoonRoad;
  const camX = camera.position.x;
  const dx = retroSun.position.x - camX;
  const dzSun = -retroSun.position.z;
  const t0 = 0.16;
  road.position.set(camX + dx * t0, -3.32, retroSun.position.z * t0);
  road.rotation.y = -Math.atan2(dx, dzSun);
  road.scale.z = (Math.hypot(dx, dzSun) * (1 - t0)) / MOON_ROAD_LEN;
  moonRoadTex.offset.y = (elapsed * 0.02) % 1;
  road.material.opacity = 0.75 + 0.15 * Math.sin(elapsed * 2.3) + 0.08 * Math.sin(elapsed * 5.1);

  // 波打ち際の白波の明滅
  surfFoamMat.opacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 1.4));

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
