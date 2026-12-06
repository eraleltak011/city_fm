// =========================================================================
// 札幌（Sapporo）:
// 雪の街を走る冬の札幌ナイトクルーズ。路肩の排雪の雪山・雪化粧の歩道とイチョウ並木、
// 駅前のオフィス街 → 大通公園（ホワイトイルミネーション＆雪まつりの雪像）
// → すすきのの雑居ビル群 → 豊平川 → 赤れんが庁舎 → 北大通の雪国住宅街
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import {
  sharedMat,
  createSignTexture,
  createBayshoreBuildingMaterial,
  createShinjukuCommercialMaterial,
  createOfficeTowerMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene } from './graphics.js';
import { state, showToast } from './state.js';
import { sapporoCourse, SAPPORO_SECTIONS, SAPPORO_LANDMARK_POS } from './sapporoSections.js';
import { sapporoLandmarkGroup, updateSapporoLandmarks, snowMat } from './sapporoLandmarks.js';

export const sapporoGroup = new THREE.Group();
sapporoGroup.visible = false;
scene.add(sapporoGroup);
sapporoGroup.add(sapporoLandmarkGroup);

function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  obj.position.z += dz;
  if (obj.position.z > frontLimit) obj.position.z -= span;
}

// 簡易な決定的乱数（毎回同じ街並みになるように）
let seed = 1989;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// -------------------------------------------------------------------------
// 共有マテリアル
// -------------------------------------------------------------------------
const groundMat = new THREE.MeshStandardMaterial({ color: 0x6d7790, roughness: 0.92, metalness: 0.02, emissive: 0x151c2c, emissiveIntensity: 1.0 });
const walkMat = new THREE.MeshStandardMaterial({ color: 0x9aa4bb, roughness: 0.8, metalness: 0.05, emissive: 0x1c2436, emissiveIntensity: 1.0 });
const curbMat = new THREE.MeshStandardMaterial({ color: 0x5a6070, roughness: 0.7, metalness: 0.2 });
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a221e, roughness: 0.9, metalness: 0.05 });
const houseWallMats = [
  new THREE.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.85, metalness: 0.05 }),
  new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.85, metalness: 0.05 }),
  new THREE.MeshStandardMaterial({ color: 0x5a4c3a, roughness: 0.85, metalness: 0.05 })
];
const darkConc = new THREE.MeshStandardMaterial({ color: 0x1a1b28, roughness: 0.82, metalness: 0.15 });
const warmWinMat = makeHDRNeonMat(0xffcf8a, 1.6);
const lobbyGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.12 });
const lampMat = makeHDRNeonMat(0xfff0d8, 2.4);
const sodiumLampMat = makeHDRNeonMat(0xffb35a, 2.2);
const illumWarmMat = makeHDRNeonMat(0xffe2a0, 2.6);
const illumBlueMat = makeHDRNeonMat(0x7ab8ff, 2.6);
const illumPinkMat = makeHDRNeonMat(0xff8ad8, 2.4);

const officeFacades = [
  createOfficeTowerMaterial('#9fd4ff'),
  createOfficeTowerMaterial('#ffd7a0'),
  createBayshoreBuildingMaterial('#7ae7ff'),
  createBayshoreBuildingMaterial('#ffb36b')
];
const neonFacades = [
  createShinjukuCommercialMaterial('#ff4fc6'),
  createShinjukuCommercialMaterial('#01cdfe'),
  createShinjukuCommercialMaterial('#ffb830')
];

// -------------------------------------------------------------------------
// 1. 地盤・雪の歩道・縁石・路肩の雪山（地盤のある区間ごとに周回位置固定）
// -------------------------------------------------------------------------
const groundRuns = [];
const SEG_PER_M = 1 / 8;

function buildGroundRun(len) {
  const g = new THREE.Group();
  const segs = Math.max(4, Math.ceil(len * SEG_PER_M));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, len, 1, segs), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.15, -len / 2);
  g.add(ground);

  const walkGeos = [];
  const curbGeos = [];
  [-1, 1].forEach(s => {
    const walk = new THREE.BoxGeometry(3.6, 0.36, len, 1, 1, segs);
    walk.translate(s * 11.8, 0.02, -len / 2);
    walkGeos.push(walk);
    const curb = new THREE.BoxGeometry(0.24, 0.42, len, 1, 1, segs);
    curb.translate(s * 9.95, 0.05, -len / 2);
    curbGeos.push(curb);
  });
  g.add(new THREE.Mesh(mergeGeos(walkGeos), walkMat));
  g.add(new THREE.Mesh(mergeGeos(curbGeos), curbMat));

  // 路肩の排雪：ベースの雪の帯＋不揃いな雪の塊（交差点ごとに切れ目）
  const snowGeos = [];
  [-1, 1].forEach(s => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.9, 0);
    shape.quadraticCurveTo(-0.7, 0.62, 0, 0.7);
    shape.quadraticCurveTo(0.7, 0.62, 0.9, 0);
    shape.closePath();
    let z = 0;
    while (z < len - 4) {
      const blockLen = Math.min(len - z, 34 + rand() * 30);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: blockLen - 6, steps: Math.ceil(blockLen / 8), curveSegments: 4, bevelEnabled: false });
      geo.translate(s * 10.7, 0.18, -z - (blockLen - 6));
      snowGeos.push(geo);
      for (let k = 0; k < blockLen - 6; k += 4.0 + rand() * 3.0) {
        const cr = 0.55 + rand() * 0.45;
        const clump = new THREE.SphereGeometry(1, 7, 4);
        clump.scale(cr * 1.2, cr * (0.7 + rand() * 0.5), cr * 1.4);
        clump.translate(s * (10.7 + (rand() - 0.5) * 0.6), 0.55 + rand() * 0.25, -z - k);
        snowGeos.push(clump);
      }
      z += blockLen;
    }
    // 建物側の歩道際にも低い雪の帯
    const back = new THREE.BoxGeometry(1.4, 0.5, len, 1, 1, segs);
    back.translate(s * 13.4, 0.3, -len / 2);
    snowGeos.push(back);
  });
  g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));
  return g;
}

sapporoCourse.collectRuns('ground', true).forEach(run => {
  const len = run.end - run.start;
  const g = buildGroundRun(len);
  sapporoGroup.add(g);
  groundRuns.push({ group: g, start: run.start, len });
});

// -------------------------------------------------------------------------
// 2. 街灯（雪国の二灯式街灯）＆案内標識ガントリー
// -------------------------------------------------------------------------
const SAPPORO_SIGN_TEXTS = {
  station: ['札幌駅前通  札幌駅 ↑', 'SAPPORO ❄ 1989'],
  odori: ['大通公園  テレビ塔 ←', 'さっぽろ雪まつり ←'],
  susukino: ['すすきの  中島公園 ↑', 'SUSUKINO ❄ 1989'],
  toyohira: ['豊平橋  豊平川', '藻岩山 →  定山渓 →'],
  akarenga: ['北3条通  道庁 →', 'SAPPORO ❄ 1989'],
  kita: ['北大通  札幌駅 ↑', '石狩 ←  千歳 ↑']
};
const sapporoSignTexs = SAPPORO_SECTIONS.map(sec =>
  SAPPORO_SIGN_TEXTS[sec.key].map(t =>
    t.includes('1989')
      ? createSignTexture(t, '#0a1430', '#e8f4ff', '#7ab8ff', false)
      : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
  )
);

export const sapporoLamps = [];
for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
  const g = new THREE.Group();
  const steelGeos = [];
  const snowCapGeos = [];
  [-1, 1].forEach(s => {
    const px = s * 10.9;
    addCylinderToGeoList(steelGeos, 0.1, 0.16, 8.8, 8, px, 4.4, 0);
    // 二灯式：道路側と歩道側に腕を伸ばす
    addBoxToGeoList(steelGeos, 3.0, 0.12, 0.12, px, 8.6, 0);
    [-1, 1].forEach(arm => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.44), i % 2 === 0 ? lampMat : sodiumLampMat);
      lamp.position.set(px + arm * 1.4, 8.45, 0);
      g.add(lamp);
      addBoxToGeoList(snowCapGeos, 0.9, 0.12, 0.5, px + arm * 1.4, 8.72, 0);
    });
  });
  if (i % 4 === 1) {
    addBoxToGeoList(steelGeos, 0.42, 9.2, 0.42, -10.5, 4.6, 0.6);
    addBoxToGeoList(steelGeos, 11.6, 0.4, 0.36, -5.2, 9.1, 0.6);
    addBoxToGeoList(snowCapGeos, 11.6, 0.18, 0.5, -5.2, 9.38, 0.6);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 2.4),
      new THREE.MeshBasicMaterial({ map: sapporoSignTexs[0][0], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(-4.9, 7.7, 0.82);
    g.add(sign);
    g.userData.sign = sign;
    g.userData.signSlot = Math.floor(i / 4) % 2;
    g.userData.signSection = -1;
  }
  g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));
  g.add(new THREE.Mesh(mergeGeos(snowCapGeos), snowMat));
  g.position.z = -i * CONFIG.ARCH_SPACING;
  sapporoGroup.add(g);
  sapporoLamps.push(g);
}

// -------------------------------------------------------------------------
// 3. 建物（区間ごとに オフィス／すすきの雑居ビル／雪国住宅／公園の向こうの街並み を切替）
// -------------------------------------------------------------------------
const officeSignTexts = ['HOTEL NORTH', 'さっぽろ', 'SAPPORO 89', '北都ビル', 'NORTHERN', '北の生命', 'ほっかいどう', '雪の街'];
const officeSignTexs = officeSignTexts.map((t, i) => {
  const palettes = [['#04162a', '#ffffff', '#01cdfe'], ['#1a0c2e', '#ffffff', '#ff71ce'], ['#0a1a10', '#e8fff2', '#05ffa1']];
  const [bg, fg, border] = palettes[i % palettes.length];
  return createSignTexture(t, bg, fg, border, false);
});

// 3-1. オフィスビル（雪の積もった屋上・屋上ネオン・航空障害灯）
function createOffice(i, side) {
  const g = new THREE.Group();
  const w = 13 + (i % 4) * 2.5;
  const d = 15 + (i % 3) * 4;
  const h = 18 + ((i * 7) % 6) * 6;
  const concGeos = [];
  const snowGeos = [];
  const facade = officeFacades[(i + (side > 0 ? 1 : 0)) % officeFacades.length];
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facade);
  tower.position.y = h / 2 + 3.6;
  g.add(tower);
  // 1F：明るいロビーと庇
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 3.6, d * 0.98), lobbyGlassMat);
  lobby.position.y = 1.8;
  g.add(lobby);
  // 道路側の1F店舗のショーウィンドウ（間口ごとに区切る）
  const shopGeos = [];
  for (let z = -d / 2 + 1.6; z < d / 2 - 1; z += 3.4) addBoxToGeoList(shopGeos, 0.1, 2.2, 2.6, -side * (w * 0.49 + 0.05), 1.5, z + 1.3);
  g.add(new THREE.Mesh(mergeGeos(shopGeos), warmWinMat));
  addBoxToGeoList(concGeos, w + 1.4, 0.4, d + 0.6, 0, 3.7, 0);
  addBoxToGeoList(snowGeos, w + 1.4, 0.22, d + 0.6, 0, 4.0, 0);
  // 屋上パラペット＋積雪＋機械室
  const roofY = h + 3.6;
  addBoxToGeoList(concGeos, w + 0.3, 0.8, d + 0.3, 0, roofY + 0.4, 0);
  addBoxToGeoList(snowGeos, w - 0.2, 0.5, d - 0.2, 0, roofY + 0.55, 0);
  addBoxToGeoList(concGeos, w * 0.34, 2.6, d * 0.3, w * 0.12, roofY + 1.3, d * 0.15);
  addBoxToGeoList(snowGeos, w * 0.36, 0.3, d * 0.32, w * 0.12, roofY + 2.7, d * 0.15);
  g.add(new THREE.Mesh(mergeGeos(concGeos), darkConc));
  g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));

  // 屋上ネオンサイン（道路側へ斜めに）
  if (i % 3 !== 2) {
    const sw = Math.min(w * 1.0, 13);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sw * 0.25),
      new THREE.MeshBasicMaterial({ map: officeSignTexs[(i + (side > 0 ? 3 : 0)) % officeSignTexs.length], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(-side * (w / 2 + 0.1), roofY + 2.6, 0);
    sign.rotation.y = side * (Math.PI / 2 - 0.3);
    g.add(sign);
  } else {
    const bb = buildRooftopBillboard(Math.min(d * 0.8, 10), 4.2, i, side * (Math.PI / 2 - 0.25));
    bb.position.set(0, roofY + 0.8, -d * 0.1);
    g.add(bb);
  }
  if (h > 36) {
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), aviationBeaconMat);
    bl.position.set(w * 0.12, roofY + 3.2, d * 0.15);
    g.add(bl);
  }
  g.position.x = side * (15 + w / 2 + (i % 2) * 2);
  return g;
}

// 3-2. すすきのの雑居ビル（ファサードを覆うテナント看板の段々・縦型袖看板・ネオン管の縁取り）
const susukinoTexts = ['スナック 雪', 'ラーメン', 'ジンギスカン', '蟹料理', 'キャバレー', 'カラオケ', '純喫茶 北', 'BAR 白樺', 'ディスコ', 'サウナ', '炉端焼', 'パブ 流氷'];
const susukinoTexs = susukinoTexts.map((t, i) => {
  const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a'], ['#0a2214', '#ffffff', '#05ffa1'], ['#1a0730', '#ffffff', '#b061ff']];
  const [bg, fg, border] = palettes[i % palettes.length];
  return createSignTexture(t, bg, fg, border, false);
});
const susukinoVTexs = susukinoTexts.map((t, i) => {
  const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
  const [bg, fg, border] = palettes[(i + 1) % palettes.length];
  return createSignTexture(t.replace(/\s/g, ''), bg, fg, border, true, { subText: i % 2 === 0 ? 'OPEN' : '❄' });
});
const susukinoSignMats = susukinoTexs.map(map => new THREE.MeshBasicMaterial({ map, toneMapped: false }));
const susukinoVSignMats = susukinoVTexs.map(map => new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide }));
const neonEdgeMats = [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber, sharedMat.neonMint];

function createNeonBuilding(i, side) {
  const g = new THREE.Group();
  const w = 9 + (i % 3) * 2;
  const d = 13;
  const h = 15 + ((i * 5) % 5) * 4;
  const facade = neonFacades[(i + (side > 0 ? 2 : 0)) % neonFacades.length];
  const body = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), facade);
  body.position.y = h / 2;
  g.add(body);
  const faceX = -side * (d / 2 + 0.06);

  // 道路側ファサードのテナント看板（縦に積み重なる横長看板）
  const rows = Math.floor((h - 4) / 2.6);
  const planeGeo = new THREE.PlaneGeometry(w * 0.86, 1.9);
  for (let r = 0; r < rows; r++) {
    const sign = new THREE.Mesh(planeGeo, susukinoSignMats[(i * 3 + r + (side > 0 ? 5 : 0)) % susukinoSignMats.length]);
    sign.position.set(faceX, 3.2 + r * 2.6, 0);
    sign.rotation.y = -side * Math.PI / 2;
    g.add(sign);
  }
  // 縦型袖看板（進行方向へ向けて）
  const vh = Math.min(h * 0.7, 12);
  const vs = new THREE.Mesh(new THREE.PlaneGeometry(vh * 0.24, vh), susukinoVSignMats[(i + (side > 0 ? 4 : 0)) % susukinoVSignMats.length]);
  vs.position.set(faceX - side * 0.9, 3 + vh / 2, w / 2 - 0.3);
  g.add(vs);
  const steelGeos = [];
  [0.2, 0.8].forEach(f => addBoxToGeoList(steelGeos, 1.0, 0.1, 0.1, faceX - side * 0.45, 3 + f * vh, w / 2 - 0.3));
  g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));

  // ネオン管の縁取り（屋上と道路側の角）＋屋上の雪
  const neonGeos = [];
  addBoxToGeoList(neonGeos, 0.14, 0.14, w + 0.2, faceX, h + 0.1, 0);
  addBoxToGeoList(neonGeos, 0.14, h, 0.14, faceX, h / 2, w / 2);
  addBoxToGeoList(neonGeos, 0.14, h, 0.14, faceX, h / 2, -w / 2);
  g.add(new THREE.Mesh(mergeGeos(neonGeos), neonEdgeMats[(i + (side > 0 ? 1 : 0)) % neonEdgeMats.length]));
  const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(d - 0.3, 0.45, w - 0.3), snowMat);
  roofSnow.position.y = h + 0.22;
  g.add(roofSnow);
  if (i % 4 === 1) {
    const bb = buildRooftopBillboard(Math.min(w * 0.9, 9), 3.8, i + 2, side * (Math.PI / 2 - 0.2));
    bb.position.set(0, h + 0.4, 0);
    g.add(bb);
  }
  g.position.x = side * (14.2 + d / 2);
  return g;
}

// 3-3. 雪国の住宅（急勾配の雪屋根・煙突・暖かい窓）2〜3軒で1スロット
function createHouses(i, side) {
  const g = new THREE.Group();
  const count = 2 + (i % 2);
  for (let k = 0; k < count; k++) {
    const hw = 7 + (k + i) % 3;
    const hd = 8;
    const hh = 5.6 + ((k + i) % 2) * 2.8;
    const zc = -10 + k * (22 / count) + 3;
    const xc = side * (16 + hd / 2 + ((i + k) % 3) * 3);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(hd, hh, hw), houseWallMats[(i + k) % houseWallMats.length]);
    wall.position.set(xc, hh / 2, zc);
    g.add(wall);
    // 急勾配の切妻屋根（棟は道路と直交）を雪で覆う
    const roofGeos = [];
    const pitch = 0.62;
    const half = hw / 2 + 0.5;
    const slabL = half / Math.cos(pitch);
    const rise = half * Math.tan(pitch);
    addBoxToGeoList(roofGeos, hd + 0.9, 0.42, slabL, xc, hh + rise / 2, zc - half / 2, pitch, 0, 0);
    addBoxToGeoList(roofGeos, hd + 0.9, 0.42, slabL, xc, hh + rise / 2, zc + half / 2, -pitch, 0, 0);
    g.add(new THREE.Mesh(mergeGeos(roofGeos), snowMat));
    // 妻壁（屋根下の三角形）
    const tri = new THREE.Shape();
    tri.moveTo(-hw / 2, 0);
    tri.lineTo(hw / 2, 0);
    tri.lineTo(0, rise * 0.92);
    tri.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: hd, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(xc - hd / 2, hh, zc);
    g.add(new THREE.Mesh(gableGeo, houseWallMats[(i + k) % houseWallMats.length]));
    // 窓（道路側）
    const winGeos = [];
    addBoxToGeoList(winGeos, 0.08, 1.1, hw * 0.3, xc - side * (hd / 2 + 0.04), hh * 0.3, zc - hw * 0.2);
    if ((i + k) % 2 === 0) addBoxToGeoList(winGeos, 0.08, 1.0, hw * 0.25, xc - side * (hd / 2 + 0.04), hh * 0.72, zc + hw * 0.2);
    g.add(new THREE.Mesh(mergeGeos(winGeos), warmWinMat));
    // 煙突（ストーブの煙突）
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 0.6), darkConc);
    chim.position.set(xc + side * hd * 0.2, hh + rise * 0.6 + 0.6, zc + hw * 0.25);
    g.add(chim);
  }
  return g;
}

// 3-4. 大通公園の向こう側の街並み（公園越しに見えるビル群）
function createParkFar(i) {
  const g = createOffice(i + 3, -1);
  g.position.x = -82 - (i % 3) * 6;
  return g;
}

export const sapporoSlots = [];
const SLOT_COUNT = 16;
[-1, 1].forEach(side => {
  for (let i = 0; i < SLOT_COUNT; i++) {
    const slot = new THREE.Group();
    const variants = {
      office: createOffice(i, side),
      neon: createNeonBuilding(i, side),
      house: createHouses(i, side)
    };
    if (side < 0) variants.park = createParkFar(i);
    Object.values(variants).forEach(v => { v.visible = false; slot.add(v); });
    slot.userData = { side, variants, current: null };
    slot.position.z = -i * (CONFIG.LOOP_DEPTH / SLOT_COUNT) - 8 - (side > 0 ? 12 : 0);
    sapporoGroup.add(slot);
    sapporoSlots.push(slot);
  }
});

// -------------------------------------------------------------------------
// 4. 大通公園のホワイトイルミネーション（光の木＆光のアーチ）
// -------------------------------------------------------------------------
function createIllumTree(i) {
  const g = new THREE.Group();
  const trunkGeos = [];
  const h = 6 + (i % 3) * 1.5;
  addCylinderToGeoList(trunkGeos, 0.18, 0.28, h * 0.5, 7, 0, h * 0.25, 0);
  // 枝分かれ
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    addCylinderToGeoList(trunkGeos, 0.05, 0.1, h * 0.45, 5,
      Math.cos(a) * 0.8, h * 0.55, Math.sin(a) * 0.8, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
  }
  g.add(new THREE.Mesh(mergeGeos(trunkGeos), trunkMat));
  // 樹冠を覆う電飾の粒
  const dotGeos = [];
  for (let k = 0; k < 70; k++) {
    const t = rand();
    const a = rand() * Math.PI * 2;
    const r = (1 - Math.abs(t - 0.45) * 1.6) * (2.0 + (i % 2) * 0.5);
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    geo.translate(Math.cos(a) * r, h * 0.35 + t * h * 0.75, Math.sin(a) * r);
    dotGeos.push(geo);
  }
  g.add(new THREE.Mesh(mergeGeos(dotGeos), [illumWarmMat, illumBlueMat, illumPinkMat][i % 3]));
  return g;
}

export const sapporoIllumTrees = [];
const ILLUM_COUNT = 18;
for (let i = 0; i < ILLUM_COUNT; i++) {
  const t = createIllumTree(i);
  t.position.set(-17.5 - (i % 3) * 13 - ((i * 7) % 5), 0, -i * (CONFIG.LOOP_DEPTH / ILLUM_COUNT));
  sapporoGroup.add(t);
  sapporoIllumTrees.push(t);
}

// 光のアーチ（公園の園路に架かる電飾アーチ）
export const sapporoIllumArches = [];
for (let i = 0; i < 4; i++) {
  const g = new THREE.Group();
  const dotGeos = [];
  const steelGeos = [];
  const R = 5.2;
  for (let k = 0; k <= 26; k++) {
    const a = Math.PI * (k / 26);
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    geo.translate(Math.cos(a) * R, Math.sin(a) * R, 0);
    dotGeos.push(geo);
  }
  for (let k = 0; k < 13; k++) {
    const a = Math.PI * ((k + 0.5) / 13);
    addBoxToGeoList(steelGeos, 0.1, 1.3, 0.1, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a);
  }
  g.add(new THREE.Mesh(mergeGeos(dotGeos), i % 2 === 0 ? illumWarmMat : illumBlueMat));
  g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));
  g.position.set(-26, 0, -i * (CONFIG.LOOP_DEPTH / 4) - 40);
  g.rotation.y = Math.PI / 2;
  sapporoGroup.add(g);
  sapporoIllumArches.push(g);
}

// -------------------------------------------------------------------------
// 5. 雪化粧のイチョウ並木（冬の裸木＋枝の雪）
// -------------------------------------------------------------------------
function createGinkgo(i) {
  const g = new THREE.Group();
  const trunkGeos = [];
  const snowGeos = [];
  const h = 7 + (i % 3) * 0.8;
  addCylinderToGeoList(trunkGeos, 0.16, 0.24, h, 7, 0, h / 2, 0);
  for (let b = 0; b < 8; b++) {
    const y = h * 0.35 + b * h * 0.08;
    const a = b * 2.4;
    const len = 2.2 - b * 0.18;
    addCylinderToGeoList(trunkGeos, 0.03, 0.07, len, 5,
      Math.cos(a) * len * 0.4, y + len * 0.3, Math.sin(a) * len * 0.4, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
    const tuft = new THREE.SphereGeometry(0.32, 6, 4);
    tuft.scale(1.3, 0.45, 1.3);
    tuft.translate(Math.cos(a) * len * 0.62, y + len * 0.5, Math.sin(a) * len * 0.62);
    snowGeos.push(tuft);
  }
  g.add(new THREE.Mesh(mergeGeos(trunkGeos), trunkMat));
  g.add(new THREE.Mesh(mergeGeos(snowGeos), snowMat));
  return g;
}

export const sapporoGinkgos = [];
const GINKGO_COUNT = 20;
[-1, 1].forEach(side => {
  for (let i = 0; i < GINKGO_COUNT; i++) {
    const t = createGinkgo(i);
    t.position.set(side * 12.9, 0.2, -i * (CONFIG.LOOP_DEPTH / GINKGO_COUNT) - (side > 0 ? 11 : 0));
    t.userData.side = side;
    sapporoGroup.add(t);
    sapporoGinkgos.push(t);
  }
});

// -------------------------------------------------------------------------
// 毎フレーム更新（Zero-Allocation）
// -------------------------------------------------------------------------
let currentSectionIndex = -1;
export function getSapporoSectionLabel() {
  return SAPPORO_SECTIONS[sapporoCourse.sectionIndexAt(state.lapDistance)].label;
}

export function updateSapporo(dt, elapsed, dz) {
  const lapD = state.lapDistance;
  const P = SAPPORO_LANDMARK_POS;
  const C = sapporoCourse;

  for (let i = 0; i < groundRuns.length; i++) {
    const r = groundRuns[i];
    C.placeOnCourse(r.group, r.start, lapD, r.len + 60);
  }
  updateSapporoLandmarks(dt, elapsed, lapD);

  // 街灯ガントリー：案内標識は区間ごとに差し替え
  for (let i = 0; i < sapporoLamps.length; i++) {
    const g = sapporoLamps[i];
    wrapZ(g, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
    if (g.userData.sign) {
      const si = C.sectionIndexAt(lapD - g.position.z);
      if (si !== g.userData.signSection) {
        g.userData.signSection = si;
        g.userData.sign.material.map = sapporoSignTexs[si][g.userData.signSlot];
      }
    }
  }

  // 建物スロット：区間の街並み種別に合わせて表示を切替（ランドマークの敷地は空ける）
  for (let i = 0; i < sapporoSlots.length; i++) {
    const slot = sapporoSlots[i];
    wrapZ(slot, dz, CONFIG.LOOP_DEPTH, 60);
    const d = C.wrap(lapD - slot.position.z);
    const sec = SAPPORO_SECTIONS[C.sectionIndexAt(d)];
    const ud = slot.userData;
    let key = ud.side < 0 ? sec.left : sec.right;
    if (ud.side > 0 && (Math.abs(d - P.clockTower) < 30 || Math.abs(d - P.akarenga) < 80)) key = 'none';
    if (ud.side < 0 && Math.abs(d - P.whiskyCorner) < 22) key = 'none';
    // 川岸の斜面に建物がはみ出さないよう、地盤のない区間の前後は空ける
    if (!SAPPORO_SECTIONS[C.sectionIndexAt(d - 16)].ground || !SAPPORO_SECTIONS[C.sectionIndexAt(d + 16)].ground) key = 'none';
    if (key !== ud.current) {
      if (ud.current && ud.variants[ud.current]) ud.variants[ud.current].visible = false;
      if (ud.variants[key]) ud.variants[key].visible = true;
      ud.current = key;
    }
  }

  // 大通公園のイルミネーション（雪像の周りは空ける）
  for (let i = 0; i < sapporoIllumTrees.length; i++) {
    const t = sapporoIllumTrees[i];
    wrapZ(t, dz, CONFIG.LOOP_DEPTH, 46);
    const d = C.wrap(lapD - t.position.z);
    t.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].left === 'park' &&
      Math.abs(d - P.tvTower) > 22 && Math.abs(d - P.snowCastle) > 34 &&
      Math.abs(d - P.snowDaruma) > 22 && Math.abs(d - P.snowSlide) > 26;
  }
  for (let i = 0; i < sapporoIllumArches.length; i++) {
    const a = sapporoIllumArches[i];
    wrapZ(a, dz, CONFIG.LOOP_DEPTH, 46);
    const d = C.wrap(lapD - a.position.z);
    a.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].left === 'park' &&
      Math.abs(d - P.tvTower) > 20 && Math.abs(d - P.snowCastle) > 34 && Math.abs(d - P.snowDaruma) > 30 && Math.abs(d - P.snowSlide) > 26;
  }
  // 電飾のきらめき（色ごとにゆっくり明滅）
  const tw = 0.75 + 0.25 * Math.sin(elapsed * 2.1);
  illumWarmMat.color.setRGB(2.6 * tw, 2.26 * tw, 1.6 * tw);
  const tw2 = 0.75 + 0.25 * Math.sin(elapsed * 1.7 + 2.0);
  illumBlueMat.color.setRGB(1.25 * tw2, 1.88 * tw2, 2.6 * tw2);

  // イチョウ並木
  for (let i = 0; i < sapporoGinkgos.length; i++) {
    const t = sapporoGinkgos[i];
    wrapZ(t, dz, CONFIG.LOOP_DEPTH, 46);
    const d = C.wrap(lapD - t.position.z);
    t.visible = SAPPORO_SECTIONS[C.sectionIndexAt(d)].ginkgo &&
      !(t.userData.side > 0 && Math.abs(d - P.akarenga) < 40);
  }

  // 区間進入通知
  const secIdx = C.sectionIndexAt(lapD);
  if (secIdx !== currentSectionIndex) {
    const entered = currentSectionIndex !== -1;
    currentSectionIndex = secIdx;
    if (entered && state.isStarted && state.location === 'sapporo') showToast(`❄️ ${SAPPORO_SECTIONS[secIdx].name}`);
  }
}
