// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { roundedBox, addFacadeRelief, mergeStaticGroup, facadeGrid, addFacadeRelief2, addPodiumFacade, getLobbyGlassMat } from '../../../modelDetails.js';
import { hash01 } from '../../variety.js';
import {
  sharedMat,
  createSignTexture,
  bayshoreBuildMats,
  officeTowerMats,
  aviationBeaconMat,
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
// i = 形の番号（幅・奥行き・高さ・材質・看板が決まる）。x, z は置く位置。
function buildHotel(group, i, x, z) {
  {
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
    addFacadeRelief(concGeos, steelGeos, w, d, podH - 2 + midH, 1, i, false);
    const midMesh = new THREE.Mesh(roundedBox(w, midH, d, 0.08), bMat);
    midMesh.position.y = podH - 2 + midH / 2;
    const midTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.4, d + 0.35), sharedMat.parapetCap); // 段の見切りは金属
    midTrim.position.y = podH - 2 + midH;
    g.add(midMesh, midTrim);

    // 物理バルコニー床板（スラブ）＆手すり壁の張り出し凹凸（中層各フロア）
    const floorHeight = 3.2;
    const numMidFloors = Math.floor(midH / floorHeight);
    const slabSlabWidth = 0.55; // 道路側への張り出し量
    const slabX = -w / 2 - slabSlabWidth / 2;
    const railX = -w / 2 - slabSlabWidth + 0.05;

    for (let fl = 1; fl < numMidFloors; fl++) {
      // 窓テクスチャの階（地面から 3.2m ごと）にスラブをそろえる
      const fy = Math.ceil((podH - 2) / floorHeight) * floorHeight + (fl - 1) * floorHeight;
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
    // 頂部の光る縁取りは3棟に1棟だけ
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.35, 0.4, topD + 0.35), i % 3 === 0 ? neonAccent : sharedMat.parapetCap);
    topTrim.position.y = podH - 2 + midH + topH;
    g.add(topMesh, topTrim);

    // 外壁の凹凸：窓の柱間に合わせたフィンと角の柱（前後の面）、道路側は上のバルコニーのスラブ
    const grid = facadeGrid(bMat);
    addFacadeRelief2({ fins: steelGeos, corners: concGeos }, {
      w, d, y0: podH - 2, y1: podH - 2 + midH, faces: [[0, 1], [0, -1]], bay: grid.bay, floor: grid.floor,
      finDepth: 0.3, finW: 0.18, cornerSize: 0.8
    });

    // 上層セットバック階のスカイテラスバルコニー張り出し
    const numTopFloors = Math.floor(topH / floorHeight);
    const topSlabX = -topW / 2 - slabSlabWidth / 2;
    const topRailX = -topW / 2 - slabSlabWidth + 0.05;
    for (let fl = 1; fl < numTopFloors; fl++) {
      const fy = Math.ceil((podH - 2 + midH) / floorHeight) * floorHeight + (fl - 1) * floorHeight;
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
    g.position.set(x, 0, z);
    group.add(g);
    return g;
  }
}

// 青海：ガラスのカーテンウォールの超高層オフィス（細い塔・角の柱・頂部の段と航空障害灯）
function buildGlassTower(group, k, x, z) {
  const g = new THREE.Group();
  const w = 15 + (k % 3) * 2, d = 15 + ((k + 1) % 2) * 2.5;
  const h = 52 + (k % 4) * 8;
  const oMat = officeTowerMats[k % officeTowerMats.length];
  const conc = [], frame = [], glass = [], light = [];
  const podH = 6.5, podW = w * 1.3, podD = d * 1.25;
  addBoxToGeoList(conc, podW, podH, podD, 0, podH / 2, 0);
  addPodiumFacade({ conc, glass, metal: frame, light }, { w: podW, d: podD, h: podH, faces: [[-1, 0], [0, 1], [0, -1]] });
  // 塔：下の主部と、少し細い上部（2段）
  const midH = (h - podH) * 0.72, topH = h - podH - midH;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(w, midH, d), oMat);
  mid.position.y = podH + midH / 2;
  const topW = w * 0.84, topD = d * 0.84;
  const top = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), oMat);
  top.position.y = podH + midH + topH / 2;
  g.add(mid, top);
  addBoxToGeoList(frame, w + 0.4, 0.45, d + 0.4, 0, podH + midH, 0);
  const grid = facadeGrid(oMat);
  addFacadeRelief2({ fins: frame, ledges: conc, corners: conc }, {
    w, d, y0: podH, y1: podH + midH, faces: [[-1, 0], [0, 1], [0, -1]], bay: grid.bay, floor: grid.floor,
    ledgeEvery: 4, finDepth: 0.35, finW: 0.2, cornerSize: 1.0
  });
  addFacadeRelief2({ fins: frame, corners: conc }, {
    w: topW, d: topD, y0: podH + midH, y1: h, faces: [[-1, 0]], bay: grid.bay, floor: grid.floor,
    finDepth: 0.3, finW: 0.18, cornerSize: 0.8
  });
  // 頂部：機械室を隠す格子の冠。白い帯の灯りは一部の塔だけ。
  const crownH = 4.2;
  for (let a = -topW / 2; a <= topW / 2 + 0.01; a += 1.5) {
    addBoxToGeoList(frame, 0.16, crownH, 0.16, a, h + crownH / 2, -topD / 2);
    addBoxToGeoList(frame, 0.16, crownH, 0.16, a, h + crownH / 2, topD / 2);
  }
  for (let a = -topD / 2; a <= topD / 2 + 0.01; a += 1.5) {
    addBoxToGeoList(frame, 0.16, crownH, 0.16, -topW / 2, h + crownH / 2, a);
    addBoxToGeoList(frame, 0.16, crownH, 0.16, topW / 2, h + crownH / 2, a);
  }
  addBoxToGeoList(frame, topW + 0.3, 0.3, topD + 0.3, 0, h + crownH, 0);
  addBoxToGeoList(conc, topW - 1, 0.3, topD - 1, 0, h + 0.15, 0);
  if (k % 3 === 0) addBoxToGeoList(light, topW + 0.36, 0.22, topD + 0.36, 0, h + crownH - 0.4, 0);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), aviationBeaconMat);
  beacon.position.set(topW * 0.3, h + crownH + 0.5, topD * 0.3);
  g.add(beacon);
  const add = (list, mat) => { const m = mergeGeos(list); if (m) g.add(new THREE.Mesh(m, mat)); };
  add(conc, sharedMat.concrete);
  add(frame, sharedMat.parapetCap);
  add(glass, getLobbyGlassMat());
  add(light, sharedMat.neonWhite);
  mergeStaticGroup(g);
  g.position.set(x, 0, z);
  group.add(g);
  return g;
}

// 有明：倉庫を改装した低層のショールーム／ボウリング場（横長の箱・ガラスの1階・屋上の大看板）
const LOWRISE_SIGNS = [
  ['BOWL 89', '#140a24', '#ffffff', '#ff4fc6'],
  ['SHOWROOM', '#06121c', '#ffffff', '#01cdfe'],
  ['DISCO WHARF', '#1a0820', '#fff3a8', '#ffb300'],
  ['ARIAKE HALL', '#041a14', '#f0fff4', '#00e676']
];
function buildLowRise(group, k, x, z) {
  const g = new THREE.Group();
  const w = 18 + (k % 2) * 4, d = 24, floors = 2 + (k % 2), h = floors * 4.2;
  const conc = [], frame = [], glass = [], light = [];
  addBoxToGeoList(conc, w, h, d, 0, h / 2, 0);
  // 外壁の横の帯（折板風）
  for (let y = 4.2; y < h; y += 4.2) addBoxToGeoList(frame, w + 0.25, 0.25, d + 0.25, 0, y, 0);
  for (let a = -d / 2 + 2; a < d / 2; a += 2) addBoxToGeoList(frame, 0.12, h - 4.4, 0.12, -w / 2 - 0.06, 4.2 + (h - 4.2) / 2, a);
  // 1階：道路側の連続したガラスと庇・帯照明
  addBoxToGeoList(glass, 0.1, 3.2, d - 2, -w / 2 - 0.06, 1.8, 0);
  for (let a = -d / 2 + 1; a <= d / 2 - 1; a += 3) addBoxToGeoList(frame, 0.2, 3.4, 0.2, -w / 2 - 0.12, 1.7, a);
  addBoxToGeoList(frame, 2.2, 0.25, d, -w / 2 - 1.0, 3.7, 0);
  addBoxToGeoList(light, 2.0, 0.08, d - 0.4, -w / 2 - 1.0, 3.55, 0);
  // 屋上：パラペットと室外機、道路を向く大看板
  addBoxToGeoList(conc, w + 0.3, 0.8, 0.3, 0, h + 0.4, d / 2);
  addBoxToGeoList(conc, w + 0.3, 0.8, 0.3, 0, h + 0.4, -d / 2);
  addBoxToGeoList(conc, 0.3, 0.8, d, w / 2, h + 0.4, 0);
  addBoxToGeoList(conc, 0.3, 0.8, d, -w / 2, h + 0.4, 0);
  for (let n = 0; n < 3; n++) addBoxToGeoList(frame, 1.4, 1.0, 1.0, w * 0.2, h + 0.5, -d * 0.3 + n * 2.2);
  for (const a of [-4, 0, 4]) addBoxToGeoList(frame, 0.2, 4.2, 0.2, -w * 0.15, h + 2.1, a);
  const add = (list, mat) => { const m = mergeGeos(list); if (m) g.add(new THREE.Mesh(m, mat)); };
  add(conc, sharedMat.concrete);
  add(frame, sharedMat.hvacBox);
  add(glass, getLobbyGlassMat());
  add(light, sharedMat.neonWhite);
  const [text, bg, fg, glow] = LOWRISE_SIGNS[k % LOWRISE_SIGNS.length];
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.4),
    new THREE.MeshBasicMaterial({ map: createSignTexture(text, bg, fg, glow, false), side: THREE.DoubleSide, toneMapped: false }));
  sign.position.set(-w * 0.15 - 0.15, h + 4.2 + 1.2, 0);
  sign.rotation.y = -Math.PI / 2 + 0.25;
  g.add(sign);
  mergeStaticGroup(g);
  g.position.set(x, 0, z);
  group.add(g);
  return g;
}

// お台場・右側の沿道ビル群：480m の輪の各区画（30m 間隔）に外観違いを4通り作り、
// 回り込むたびに区間の性格（台場＝ホテル、青海＝ガラスの塔、有明＝低層の倉庫街）で選ぶ。
//   look 0: 従来のホテル（ところどころ空き地）、look 1: 形違いのホテル、look 2: ガラスの塔、look 3: 低層
const HOTEL_GAPS = new Set([2, 3, 7, 8, 9]);
export function buildHotels({ group }) {
  const bayshoreBuildings = [];
  for (let i = 0; i < 16; i++) {
    const z = -i * 30 - 10;
    const tag = (g, look) => { g.userData.slot = i; g.userData.look = look; g.userData.baseZ = z; bayshoreBuildings.push(g); };
    // ところどころ空き地を残して街並みにリズムを付ける（ランドマーク周辺の空きは isHotelSlotOpen で判定）
    if (!HOTEL_GAPS.has(i)) tag(buildHotel(group, i, 27 + (i % 3) * 6, z), 0);
    if (!HOTEL_GAPS.has((i + 6) % 16)) tag(buildHotel(group, i + 5, 27 + ((i + 1) % 3) * 6, z), 1);
    tag(buildGlassTower(group, i, 30 + (i % 2) * 5, z), 2);
    tag(buildLowRise(group, i, 30 + (i % 2) * 3, z), 3);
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

// 区画 slot に、この周回位置で見せる look（区間ごとに寄せる）
function chooseHotelLook(slot, courseD, key) {
  const h = hash01(Math.round(courseD), slot);
  if (key === 'aomi') return h < 0.45 ? 2 : (h < 0.75 ? 0 : 1);
  if (key === 'ariake') return h < 0.5 ? 3 : (h < 0.75 ? 2 : 0);
  if (key === 'daiba') return h < 0.5 ? 0 : (h < 0.9 ? 1 : 3);
  return h < 0.55 ? 0 : (h < 0.85 ? 1 : 2);
}

// 沿道のビル群（フィラー）：480mでループしつつ、セクションとランドマーク周辺で出し分け
export function updateHotels({ bayshoreBuildings }, dz, lapD) {
  for (let i = 0; i < bayshoreBuildings.length; i++) {
    const b = bayshoreBuildings[i];
    wrapZ(b, dz, CONFIG.LOOP_DEPTH, 55);
    const courseD = wrapLap(lapD - b.position.z);
    // 区画の基準位置（同じ区画の look はすべて同じ z なので、選ぶ結果も同じになる）
    b.visible = isHotelSlotOpen(courseD)
      && chooseHotelLook(b.userData.slot, courseD, BAYSHORE_SECTIONS[sectionIndexAt(courseD)].key) === b.userData.look;
  }
}
