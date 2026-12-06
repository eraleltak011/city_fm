// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { roundedBox, addFacadeRelief, mergeStaticGroup } from '../../../modelDetails.js';
import {
  sharedMat,
  createSignTexture,
  bayshoreBuildMats,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList
} from '../../../materials.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS, sectionIndexAt, wrapLap } from '../../../bayshoreSections.js';
import { wrapZ } from '../common.js';
import { CONFIG } from '../../../config.js';
import { buildBayshoreRooftop } from './rooftop.js';
import { STREETSCAPE_STOPS } from '../streetscape/index.js';
import { STREET_HOTEL_CLEARANCE } from '../streets/layout.js';

const baySignTexts = ['お台場', '東京湾', 'FM89.4', 'BAYSIDE', '夢幻都市'];

// お台場・右側湾岸ホテル群（物理バルコニースラブ凹凸化・セットバック・マージ最適化）
export function buildHotels({ group }) {
  const bayshoreBuildings = [];
  for (let i = 0; i < 16; i++) {
    const z = -i * 30 - 10;
    // ところどころ空き地を残して街並みにリズムを付ける（ランドマーク周辺の空きは isHotelSlotOpen で判定）
    if ((i >= 2 && i <= 3) || (i >= 7 && i <= 9)) continue;
    const g = new THREE.Group();
    const w = 13 + (i % 3) * 4;
    const d = 14 + (i % 2) * 5;
    const totalH = 24 + (i % 4) * 9;
    const bMat = bayshoreBuildMats[i % bayshoreBuildMats.length];
    const neonAccent = i % 2 === 0 ? sharedMat.neonPink : sharedMat.neonCyan;

    // ジオメトリ結合用リスト（同一マテリアルをマージしてDraw call圧縮）
    const concGeos = [];
    const steelGeos = [];

    // 1. 低層ポディウム（エントランス＆テラス基壇）
    const podH = 5.5;
    const podW = w * 1.15;
    const podD = d * 1.12;
    addBoxToGeoList(concGeos, podW, podH, podD, 0, podH / 2 - 2, 0);

    // 道路側エントランスキャノピー（庇）＆照明
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.35, podD * 0.45), sharedMat.silverMetal);
    canopy.position.set(-podW / 2 - 1.2, podH - 2.8, 0);
    const canopyLight = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, podD * 0.42), sharedMat.neonWhite);
    canopyLight.position.set(-podW / 2 - 1.2, podH - 3.0, 0);
    g.add(canopy, canopyLight);

    // 2. 中層メインタワー
    const midH = (totalH - podH) * 0.65;
    addFacadeRelief(concGeos, steelGeos, w, d, podH - 2 + midH, 1, i);
    const midMesh = new THREE.Mesh(roundedBox(w, midH, d, 0.08), bMat);
    midMesh.position.y = podH - 2 + midH / 2;
    const midTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.4, d + 0.35), neonAccent);
    midTrim.position.y = podH - 2 + midH;
    g.add(midMesh, midTrim);

    // 物理バルコニー床板（スラブ）＆手すり壁の張り出し凹凸（中層各フロア）
    const floorHeight = 3.2;
    const numMidFloors = Math.floor(midH / floorHeight);
    const slabSlabWidth = 0.55; // 道路側への張り出し量
    const slabX = -w / 2 - slabSlabWidth / 2;
    const railX = -w / 2 - slabSlabWidth + 0.05;

    for (let fl = 1; fl < numMidFloors; fl++) {
      const fy = podH - 2 + fl * floorHeight;
      // 張り出しバルコニースラブ床板
      addBoxToGeoList(concGeos, slabSlabWidth, 0.22, d + 0.2, slabX, fy, 0);
      // バルコニー手すり壁
      addBoxToGeoList(concGeos, 0.1, 0.55, d + 0.2, railX, fy + 0.35, 0);
      // 部屋間の仕切りマリオン壁（3枚）
      [-d * 0.3, 0, d * 0.3].forEach(mz => {
        addBoxToGeoList(concGeos, slabSlabWidth, floorHeight * 0.85, 0.12, slabX, fy + floorHeight * 0.45, mz);
      });
    }

    // 3. 上層セットバック部（ペントハウス/スカイフロア）
    const topH = (totalH - podH) * 0.35;
    const topW = w * 0.8;
    const topD = d * 0.82;
    const topMesh = new THREE.Mesh(roundedBox(topW, topH, topD, 0.08), bMat);
    topMesh.position.y = podH - 2 + midH + topH / 2;
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.35, 0.4, topD + 0.35), i % 2 === 0 ? sharedMat.neonCyan : sharedMat.neonPink);
    topTrim.position.y = podH - 2 + midH + topH;
    g.add(topMesh, topTrim);

    // Recessed curtain-wall lines make the hotel facade read as floors and bays,
    // while keeping the added geometry in one shared-material batch.
    const facadeX = -w / 2 - 0.09;
    const facadeHeight = midH + topH;
    const facadeCenterY = podH - 2 + facadeHeight / 2;
    const mullionCount = Math.max(4, Math.floor(d / 2.8));
    for (let mullion = 0; mullion <= mullionCount; mullion++) {
      const z = -d / 2 + (d / mullionCount) * mullion;
      addBoxToGeoList(steelGeos, 0.12, facadeHeight, 0.10, facadeX, facadeCenterY, z);
    }
    const facadeFloorCount = Math.floor(facadeHeight / floorHeight);
    for (let floor = 1; floor < facadeFloorCount; floor++) {
      const y = podH - 2 + (facadeHeight / facadeFloorCount) * floor;
      addBoxToGeoList(steelGeos, d * 0.94, 0.075, 0.10, facadeX, y, 0, 0, Math.PI / 2, 0);
    }

    // 上層セットバック階のスカイテラスバルコニー張り出し
    const numTopFloors = Math.floor(topH / floorHeight);
    const topSlabX = -topW / 2 - slabSlabWidth / 2;
    const topRailX = -topW / 2 - slabSlabWidth + 0.05;
    for (let fl = 1; fl < numTopFloors; fl++) {
      const fy = podH - 2 + midH + fl * floorHeight;
      addBoxToGeoList(concGeos, slabSlabWidth, 0.22, topD + 0.2, topSlabX, fy, 0);
      addBoxToGeoList(concGeos, 0.1, 0.55, topD + 0.2, topRailX, fy + 0.35, 0);
    }

    // 4. 屋上ディテール群（パラペット・設備をジオメトリリストに追加）
    const roofY = podH - 2 + midH + topH;
    buildBayshoreRooftop(g, topW, topD, roofY, concGeos, steelGeos, { hasWaterTower: i % 2 === 0, hvacCount: 2 + (i % 2) });

    // 5. コンクリート構造体＆スチールパーツを一括マージ結合！
    const mergedConc = mergeGeos(concGeos);
    if (mergedConc) g.add(new THREE.Mesh(mergedConc, sharedMat.concrete));
    const mergedSteel = mergeGeos(steelGeos);
    if (mergedSteel) g.add(new THREE.Mesh(mergedSteel, sharedMat.hvacBox));

    // 6. 突き出し縦ネオン看板
    if (i % 2 === 0) {
      const sTex = createSignTexture(baySignTexts[i % baySignTexts.length], '#0c0824', '#ffffff', i % 4 === 0 ? '#ff4fc6' : '#01cdfe', true);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 9.5), new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide, toneMapped: false }));
      sign.position.set(-w / 2 - 0.8, (podH - 2 + midH) * 0.65, 0);
      sign.rotation.y = -Math.PI / 2;
      g.add(sign);
    }

    // 7. 80s巨大ルーフトップ広告看板（マージ最適化済み）
    if (i === 1 || i === 5 || i === 11) {
      const adIdx = i === 1 ? 0 : (i === 5 ? 1 : 2);
      const billboard = buildRooftopBillboard(Math.min(topW * 0.85, 11), 5.2, adIdx, -Math.PI / 2 + 0.16);
      billboard.position.set(0, roofY, 0);
      g.add(billboard);
    }

    mergeStaticGroup(g);
    g.position.set(27 + (i % 3) * 6, 0, z);
    group.add(g);
    bayshoreBuildings.push(g);
  }

  return { bayshoreBuildings };
}

// ホテルを置いてよい周回位置か（セクション設定＋ランドマーク周辺の空き地）
const HOTEL_CLEARANCE = [
  [LANDMARK_COURSE_POS.liberty, 32],
  [LANDMARK_COURSE_POS.fuji, 42],
  [LANDMARK_COURSE_POS.decks, 88],
  [LANDMARK_COURSE_POS.venus, 80],
  ...STREETSCAPE_STOPS.filter(stop => stop.clearance > 0).map(stop => [stop.coursePos, stop.clearance]),
  [LANDMARK_COURSE_POS.warehouse - 5, 48],
  [LANDMARK_COURSE_POS.convention, 52],
  ...STREET_HOTEL_CLEARANCE
];
function isHotelSlotOpen(courseD) {
  const d = wrapLap(courseD);
  if (!BAYSHORE_SECTIONS[sectionIndexAt(d)].hotels) return false;
  for (let i = 0; i < HOTEL_CLEARANCE.length; i++) {
    if (Math.abs(d - HOTEL_CLEARANCE[i][0]) < HOTEL_CLEARANCE[i][1]) return false;
  }
  return true;
}

// 沿道ホテル群（フィラー）：480mでループしつつ、セクションとランドマーク周辺で出し分け
export function updateHotels({ bayshoreBuildings }, dz, lapD) {
  for (let i = 0; i < bayshoreBuildings.length; i++) {
    const b = bayshoreBuildings[i];
    wrapZ(b, dz, CONFIG.LOOP_DEPTH, 55);
    b.visible = isHotelSlotOpen(lapD - b.position.z);
  }
}
