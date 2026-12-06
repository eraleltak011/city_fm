// =========================================================================
// 熱海：区間専用ランドマーク（周回位置固定）
//   熱海港   : 親水公園ムーンテラス（海上デッキ・白いアーチ回廊・三日月モニュメント・愛の鐘）
//   サンビーチ: ツインタワーの大型リゾートホテル（スカイブリッジ・王冠ネオン）
//   錦ヶ浦   : 岩山を抜ける錦ヶ浦トンネル（吹付けコンクリートの山岳トンネル）
//   ニューアカオ: 断崖から海へ降りていく巨大なクリフサイドホテル
// =========================================================================

import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  createBayshoreBuildingMaterial,
  makeHDRNeonMat,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { atamiCourse, ATAMI_LANDMARK_POS } from './atamiSections.js';
import { createTunnel } from './tunnelBuilder.js';
import { registerTunnel } from './tunnelFx.js';

export const atamiLandmarkGroup = new THREE.Group();

function signPlane(tex, w, h, side = THREE.FrontSide) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side }));
}
function addMerged(parent, geos, mat) {
  const g = mergeGeos(geos);
  if (!g) return null;
  const m = new THREE.Mesh(g, mat);
  parent.add(m);
  return m;
}

const rockMat = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.95, metalness: 0.02, emissive: 0x0b0806, emissiveIntensity: 0.6 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeef2fa, roughness: 0.45, metalness: 0.1, emissive: 0x6f7fa8, emissiveIntensity: 0.35 });
const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x1a1928, roughness: 0.8, metalness: 0.15 });
const warmGlass = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.4 });
const moonGold = makeHDRNeonMat(0xffd76a, 2.4);
const uplightBlue = makeHDRNeonMat(0x5a6bff, 2.4);

// -------------------------------------------------------------------------
// ニューアカオ（海側の断崖に建つ・道路から海面へ段々に降りる巨大ホテル）
// -------------------------------------------------------------------------
const akaoFacade = createBayshoreBuildingMaterial('#ffcf8a');
const akaoFacadeUpper = createBayshoreBuildingMaterial('#ff9a7a');
const akaoRed = makeHDRNeonMat(0xff2a3a, 2.6);
export const newAkao = new THREE.Group();
(() => {
  const g = newAkao;
  const SEG = 5;
  const SEG_LEN = 26;
  const concGeos = [];
  const balcGeos = [];
  const neonGeos = [];

  // 足元の断崖の岩盤
  const rockGeos = [];
  for (let i = 0; i < 18; i++) {
    const geo = new THREE.IcosahedronGeometry(7 + (i % 4) * 2, 0);
    geo.scale(1.3, 0.8, 1.1);
    geo.translate(-30 - (i % 3) * 14, -8 + (i % 2) * 2, -70 + i * 8.5);
    rockGeos.push(geo);
  }
  addMerged(g, rockGeos, rockMat);

  for (let s = 0; s < SEG; s++) {
    const zc = (s - (SEG - 1) / 2) * SEG_LEN;
    const u = zc / (SEG_LEN * (SEG - 1) / 2);   // -1〜1
    const bulge = -5 * (1 - u * u);             // 中央ほど海側へ張り出す弧
    const seg = new THREE.Group();
    seg.position.set(bulge, 0, zc);
    seg.rotation.y = u * 0.09;

    // 下層（海面〜道路レベル）：奥行きのある客室棟
    const lowD = 26;
    const lowH = 16;
    const low = new THREE.Mesh(new THREE.BoxGeometry(lowD, lowH, SEG_LEN - 0.6), akaoFacade);
    low.position.set(-22 - lowD / 2, -3.2 + lowH / 2, 0);
    // 上層（道路より上に立ち上がる）：セットバックした客室棟
    const upD = 15;
    const upH = 17;
    const up = new THREE.Mesh(new THREE.BoxGeometry(upD, upH, SEG_LEN - 0.6), s === 2 ? akaoFacadeUpper : akaoFacade);
    up.position.set(-21 - upD / 2, -3.2 + lowH + upH / 2, 0);
    seg.add(low, up);

    // 海側のバルコニー帯（各階）
    for (let fl = 1; fl < 5; fl++) {
      const y = -3.2 + fl * 3.2;
      addBoxToGeoList(balcGeos, 1.2, 0.22, SEG_LEN - 0.4, -22 - lowD - 0.6, y, 0);
      addBoxToGeoList(balcGeos, 0.08, 0.8, SEG_LEN - 0.4, -22 - lowD - 1.2, y + 0.5, 0);
    }
    for (let fl = 1; fl < 6; fl++) {
      const y = -3.2 + lowH + fl * 3.2;
      addBoxToGeoList(balcGeos, 1.0, 0.2, SEG_LEN - 0.4, -21 - upD - 0.5, y, 0);
      addBoxToGeoList(balcGeos, 0.08, 0.75, SEG_LEN - 0.4, -21 - upD - 1.0, y + 0.45, 0);
    }
    // 下層屋上のテラス（段々の屋上庭園）とネオン縁
    addBoxToGeoList(concGeos, lowD - upD + 0.6, 0.6, SEG_LEN - 0.4, -22 - upD - (lowD - upD) / 2, -3.2 + lowH + 0.3, 0);
    addBoxToGeoList(neonGeos, 0.16, 0.16, SEG_LEN - 0.4, -22 - lowD - 0.1, -3.2 + lowH + 0.75, 0);
    addBoxToGeoList(neonGeos, 0.16, 0.16, SEG_LEN - 0.4, -21 - upD - 0.1, -3.2 + lowH + upH + 0.6, 0);
    // 屋上パラペット
    addBoxToGeoList(concGeos, upD + 0.4, 0.9, SEG_LEN - 0.2, -21 - upD / 2, -3.2 + lowH + upH + 0.45, 0);

    const mb = mergeGeos(balcGeos.splice(0));
    if (mb) seg.add(new THREE.Mesh(mb, darkConcrete));
    const mc = mergeGeos(concGeos.splice(0));
    if (mc) seg.add(new THREE.Mesh(mc, darkConcrete));
    const mn = mergeGeos(neonGeos.splice(0));
    if (mn) seg.add(new THREE.Mesh(mn, akaoRed));
    g.add(seg);
  }

  const roofY = -3.2 + 16 + 17;
  // 屋上の大看板（道路側・海側の両面）
  const signTex = createSignTexture('HOTEL NEW AKAO', '#1a0406', '#ff3a48', '#ffd0d4', false);
  const frameGeos = [];
  addBoxToGeoList(frameGeos, 0.5, 7.6, 0.5, -26, roofY + 4, -16);
  addBoxToGeoList(frameGeos, 0.5, 7.6, 0.5, -26, roofY + 4, 16);
  addBoxToGeoList(frameGeos, 0.5, 0.5, 32.5, -26, roofY + 7.6, 0);
  addMerged(g, frameGeos, sharedMat.steel);
  const signRoad = signPlane(signTex, 32, 6.6);
  signRoad.rotation.y = Math.PI / 2;
  signRoad.position.set(-25.7, roofY + 4.2, 0);
  const signSea = signPlane(signTex, 32, 6.6);
  signSea.rotation.y = -Math.PI / 2;
  signSea.position.set(-26.3, roofY + 4.2, 0);
  g.add(signRoad, signSea);

  // 道路側の縦看板「ニューアカオ」
  const vSign = signPlane(createSignTexture('ニューアカオ', '#1a0406', '#ffffff', '#ff3a48', true, { subText: 'HOTEL' }), 3.2, 12.5);
  vSign.rotation.y = Math.PI / 2;
  vSign.position.set(-24.4, 7.5, 34);
  g.add(vSign);

  // 道路から館内へのエントランスブリッジ＆車寄せ（キャノピー下面が光る）
  const entGeos = [];
  addBoxToGeoList(entGeos, 16, 0.6, 14, -18.5, -0.3, 0);
  addBoxToGeoList(entGeos, 16, 0.5, 16, -18.5, 4.6, 0);
  [-7, 7].forEach(z => addBoxToGeoList(entGeos, 0.6, 4.6, 0.6, -11.6, 2.3, z));
  addMerged(g, entGeos, darkConcrete);
  const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.08, 15.4), makeHDRNeonMat(0xffd9a0, 1.8));
  canopyGlow.position.set(-18.5, 4.32, 0);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 12), warmGlass);
  lobby.position.set(-26.4, 2.0, 0);
  g.add(canopyGlow, lobby);

  // 海面レベルのプールデッキ（シアンに光るプール＆ストリングライト）
  const deckGeos = [];
  addBoxToGeoList(deckGeos, 18, 1.4, 60, -62, -2.7, 0);
  addMerged(g, deckGeos, darkConcrete);
  const pool = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 38), makeHDRNeonMat(0x18e6ff, 1.6));
  pool.position.set(-62, -1.95, 0);
  g.add(pool);
  const bulbGeos = [];
  for (let z = -28; z <= 28; z += 2) addBoxToGeoList(bulbGeos, 0.22, 0.22, 0.22, -70.5, 1.2 + Math.cos(z * 0.4) * 0.3, z);
  addMerged(g, bulbGeos, makeHDRNeonMat(0xffd27a, 2.4));

  // 航空障害灯
  [-40, 40].forEach(z => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
    b.position.set(-28, roofY + 1.4, z);
    g.add(b);
  });

  atamiLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 親水公園ムーンテラス
// -------------------------------------------------------------------------
export const moonTerrace = new THREE.Group();
let moonBellPivot = null;
(() => {
  const g = moonTerrace;
  // 海上デッキ
  const deckGeos = [];
  addBoxToGeoList(deckGeos, 20, 0.5, 30, -29, -0.05, 0);
  for (let z = -13; z <= 13; z += 6.5) {
    [-21, -37].forEach(x => addCylinderToGeoList(deckGeos, 0.4, 0.4, 3.6, 8, x, -2.1, z));
  }
  addMerged(g, deckGeos, sharedMat.concrete);

  // 白いアーチ回廊（半円アーチを5連）
  const archGeos = [];
  for (let i = 0; i < 5; i++) {
    const arc = new THREE.TorusGeometry(4.2, 0.22, 6, 20, Math.PI);
    arc.rotateY(Math.PI / 2);
    arc.translate(-26, 0.2, -10 + i * 5);
    archGeos.push(arc);
  }
  addBoxToGeoList(archGeos, 0.3, 0.3, 21, -26, 4.4, 0);
  addMerged(g, archGeos, whiteMat);

  // 三日月モニュメント（ポール上の金色の月）
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 7.5, 8), whiteMat);
  pole.position.set(-33, 3.75, 6);
  const moon = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.38, 10, 32, Math.PI * 1.25), moonGold);
  moon.rotation.set(0, Math.PI / 2, -0.9);
  moon.position.set(-33, 9.6, 6);
  g.add(pole, moon);

  // 愛の鐘（小さな鐘楼）
  const towerGeos = [];
  [-1, 1].forEach(s => addBoxToGeoList(towerGeos, 0.3, 4.2, 0.3, -33, 2.1, -6 + s * 1.2));
  addBoxToGeoList(towerGeos, 0.5, 0.3, 3.0, -33, 4.3, -6);
  addMerged(g, towerGeos, whiteMat);
  moonBellPivot = new THREE.Group();
  moonBellPivot.position.set(-33, 4.15, -6);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 0.8, 12, 1, true), moonGold);
  bell.position.y = -0.45;
  moonBellPivot.add(bell);
  g.add(moonBellPivot);

  // デッキ縁のブルーアップライト＆手すり
  const upGeos = [];
  for (let z = -14; z <= 14; z += 3.5) addBoxToGeoList(upGeos, 0.5, 0.1, 0.5, -38.6, 0.25, z);
  addMerged(g, upGeos, uplightBlue);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 30), sharedMat.silverMetal);
  rail.position.set(-38.9, 1.2, 0);
  g.add(rail);

  const sign = signPlane(createSignTexture('MOON TERRACE', '#0b0a24', '#ffe39a', '#7a7cff', false), 7.2, 1.8);
  sign.rotation.y = Math.PI / 2;
  sign.position.set(-20.2, 1.8, -12);
  g.add(sign);
  atamiLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// ツインタワーの大型リゾートホテル（サンビーチ沿い・道路右側）
// -------------------------------------------------------------------------
export const bayResort = new THREE.Group();
let resortCrown = null;
(() => {
  const g = bayResort;
  const towerMat = createBayshoreBuildingMaterial('#ffd8a8');
  const towerMat2 = createBayshoreBuildingMaterial('#9ad8ff');
  const concGeos = [];
  const balcGeos = [];
  // 低層ポディウム（ロビー・宴会場）
  addBoxToGeoList(concGeos, 48, 8, 34, 50, 4, 0);
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.6, 28), warmGlass);
  lobby.position.set(25.9, 3.0, 0);
  g.add(lobby);

  const towers = [[38, 58, towerMat], [64, 48, towerMat2]];
  towers.forEach(([x, h, mat]) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(18, h, 22), mat);
    t.position.set(x, 8 + h / 2, 0);
    g.add(t);
    for (let y = 11; y < 8 + h; y += 3.2) {
      addBoxToGeoList(balcGeos, 0.9, 0.2, 22.4, x - 9.45, y, 0);
    }
    addBoxToGeoList(concGeos, 18.6, 1.2, 22.6, x, 8 + h + 0.6, 0);
  });
  // スカイブリッジ
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 10), warmGlass);
  bridge.position.set(51, 44, 0);
  g.add(bridge);
  addMerged(g, concGeos, darkConcrete);
  addMerged(g, balcGeos, darkConcrete);

  // 王冠ネオン（高い方のタワー頂部・色が巡る）
  resortCrown = new THREE.Mesh(
    new THREE.TorusGeometry(10.5, 0.28, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  );
  resortCrown.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  resortCrown.scale.set(1.0, 1.2, 1);
  resortCrown.position.set(38, 8 + 58 + 1.8, 0);
  g.add(resortCrown);
  const sign = signPlane(createSignTexture('ATAMI BAY RESORT', '#06101e', '#ffffff', '#ffd27a', false), 17, 4.2);
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(28.8, 8 + 58 - 4, 0);
  g.add(sign);
  [38, 64].forEach((x, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), aviationBeaconMat);
    b.position.set(x, 8 + towers[i][1] + 2.4, 0);
    g.add(b);
  });
  atamiLandmarkGroup.add(g);
})();

// -------------------------------------------------------------------------
// 錦ヶ浦トンネル（岩山を抜ける山岳トンネル）
// -------------------------------------------------------------------------
const TUNNEL_LEN = ATAMI_LANDMARK_POS.tunnelEnd - ATAMI_LANDMARK_POS.tunnelStart;
const nishikigauraTunnel = createTunnel({
  length: TUNNEL_LEN,
  wallStyle: 'concrete',
  portalText: 'NISHIKIGAURA TUNNEL',
  portalSub: '錦ヶ浦隧道',
  moundMat: rockMat,
  moundWidth: 26,
  moundHeight: 30,
  rockPortal: true,
  exitSigns: false
});
registerTunnel('atami', ATAMI_LANDMARK_POS.tunnelStart, ATAMI_LANDMARK_POS.tunnelEnd, 5);
export const atamiTunnelGroup = nishikigauraTunnel.group;
atamiLandmarkGroup.add(atamiTunnelGroup);

// -------------------------------------------------------------------------
// 毎フレーム更新
// -------------------------------------------------------------------------
const _c = new THREE.Color();
export function updateAtamiLandmarks(dt, elapsed, lapD) {
  const P = ATAMI_LANDMARK_POS;
  atamiCourse.placeOnCourse(newAkao, P.akao, lapD, 110);
  atamiCourse.placeOnCourse(moonTerrace, P.moonTerrace, lapD, 60);
  atamiCourse.placeOnCourse(bayResort, P.bayResort, lapD, 70);
  atamiCourse.placeOnCourse(atamiTunnelGroup, P.tunnelStart, lapD, TUNNEL_LEN + 60);
  nishikigauraTunnel.update(elapsed);

  if (moonTerrace.visible && moonBellPivot) moonBellPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.25;
  if (bayResort.visible && resortCrown) {
    resortCrown.material.color.copy(_c.setHSL((elapsed * 0.04) % 1, 0.8, 0.62)).multiplyScalar(2.0);
  }
  if (newAkao.visible) {
    // 看板の縁ネオンがゆっくり呼吸
    const k = 0.75 + 0.25 * Math.sin(elapsed * 1.6);
    akaoRed.color.setRGB(2.6 * k, 0.42 * k, 0.55 * k);
  }
}
