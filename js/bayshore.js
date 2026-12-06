// =========================================================================
// 湾岸お台場（Bayshore）:
// 左＝海＆観覧車＆メカスタチュー／右＝フジテレビ＆湾岸ビル＆女神像＆吊り橋＆モノレール
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { roundedBox, modelMats, addFacadeRelief } from './modelDetails.js';
import {
  sharedMat,
  createSignTexture,
  bayshoreBuildMats,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { scene } from './graphics.js';
import { state, showToast } from './state.js';
import {
  BAYSHORE_LAP,
  BAYSHORE_SECTIONS,
  LANDMARK_COURSE_POS,
  sectionIndexAt,
  placeOnCourse,
  wrapLap
} from './bayshoreSections.js';
import {
  bayshoreLandmarkGroup,
  updateBayshoreLandmarks,
  TUNNEL_START,
  TUNNEL_END
} from './bayshoreLandmarks.js';
import { bayshoreRoadGroup, updateBayshoreRoad } from './bayshoreRoad.js';
import { bayshoreSkylineGroup, updateBayshoreSkyline } from './bayshoreSkyline.js';

export const bayshoreGroup = new THREE.Group();
scene.add(bayshoreGroup);
bayshoreGroup.add(bayshoreSkylineGroup);
bayshoreGroup.add(bayshoreLandmarkGroup);
bayshoreGroup.add(bayshoreRoadGroup);

function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  obj.position.z += dz;
  if (obj.position.z > frontLimit) obj.position.z -= span;
}

// 高架床版＆ガードレール＆ネオン帯＆コンクリート橋脚（Z72分割）
export const viaductUnderDeck = new THREE.Mesh(new THREE.BoxGeometry(21.2, 1.4, 580, 1, 1, 72), sharedMat.concrete);
viaductUnderDeck.position.set(0, -0.78, -240);
bayshoreGroup.add(viaductUnderDeck);

// 海上高架橋脚（44mおきに海中へ打ち込まれた強固なコンクリート橋脚）
for (let pz = 12; pz >= -520; pz -= 44) {
  const pierL = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 7.5, 8), sharedMat.concrete);
  pierL.position.set(-6.5, -4.5, pz);
  const pierR = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 7.5, 8), sharedMat.concrete);
  pierR.position.set(6.5, -4.5, pz);
  const pierBeam = new THREE.Mesh(new THREE.BoxGeometry(19.4, 1.3, 2.4), sharedMat.concrete);
  pierBeam.position.set(0, -1.2, pz);
  bayshoreGroup.add(pierL, pierR, pierBeam);
}

[-1, 1].forEach(side => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 580, 1, 1, 72), sharedMat.concrete);
  wall.position.set(side * 10.25, 0.45, -240);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 580, 1, 1, 72), sharedMat.steel);
  beam.position.set(side * 9.7, 0.78, -240);
  const neon = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.14, 580, 1, 1, 72),
    side === -1 ? sharedMat.neonPink : sharedMat.neonCyan
  );
  neon.position.set(side * 9.76, 1.28, -240);
  bayshoreGroup.add(wall, beam, neon);
});

// 首都高ガントリー＆街灯（スクロール配列）
export const bayshoreGantries = [];
const gantrySignTexs = [
  createSignTexture('湾岸線 B  お台場・羽田', '#07482b', '#ffffff', '#ffffff', false),
  createSignTexture('RAINBOW BRIDGE ↗ C1', '#07482b', '#ffffff', '#ffffff', false),
  createSignTexture('TOKYO BAY // FM 89.4', '#160a38', '#01cdfe', '#ff4fc6', false)
];
// セクションごとの案内標識（ガントリーの周回位置に応じて差し替え）
const SECTION_SIGN_TEXTS = {
  shibaura: ['芝浦  SHIBAURA', 'RAINBOW BRIDGE ↗ C1'],
  loop: ['RAINBOW BRIDGE ↗ C1', 'TOKYO BAY // FM 89.4'],
  rainbow: ['レインボーブリッジ', 'RAINBOW BRIDGE'],
  daiba: ['台場  DAIBA  EXIT', 'お台場海浜公園 ←'],
  aomi: ['青海  AOMI', '有明  ARIAKE →'],
  ariake: ['有明  ARIAKE', '東京港トンネル ↓'],
  tunnel: ['東京港トンネル ↓', '東京港トンネル ↓'],
  wangan: ['湾岸線 B  芝浦・羽田', 'TOKYO BAY // FM 89.4']
};
const sectionSignTexs = BAYSHORE_SECTIONS.map(sec =>
  SECTION_SIGN_TEXTS[sec.key].map(t =>
    t.includes('FM 89.4')
      ? createSignTexture(t, '#160a38', '#01cdfe', '#ff4fc6', false)
      : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
  )
);
const gantrySigns = [];
for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
  const g = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.45, 9.2, 0.45);
  const pL = new THREE.Mesh(postGeo, sharedMat.steel); pL.position.set(-10.2, 4.6, 0);
  const pR = new THREE.Mesh(postGeo, sharedMat.steel); pR.position.set(10.2, 4.6, 0);
  g.add(pL, pR);

  // 街灯アーム
  [-1, 1].forEach(s => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.35), s === -1 ? sharedMat.neonAmber : sharedMat.neonCyan);
    lamp.position.set(s * 8.6, 8.9, 0);
    g.add(lamp);
  });

  if (i % 3 === 0) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.55, 0.45), sharedMat.steel);
    beam.position.set(0, 8.9, 0);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.36, 0.12), sharedMat.steel);
    signBack.position.set(0, 8.85, 0.22);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.3),
      new THREE.MeshBasicMaterial({ map: gantrySignTexs[(i / 3) % gantrySignTexs.length], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(0, 8.85, 0.29);
    g.add(beam, signBack, sign);
    g.userData.sign = sign;
    g.userData.signSlot = (i / 3) % 2;
    g.userData.signSection = -1;
  }
  g.position.z = -i * CONFIG.ARCH_SPACING;
  bayshoreGroup.add(g);
  bayshoreGantries.push(g);
}

// 湾岸レインボー吊り橋×2基（主塔基礎ピア・吊り下げワイヤー・アンカーブロック・航空障害灯・補剛トラス）
export const bridges = [];
// 「レインボー」照明：メインケーブルの色相がゆっくり巡回し、ケーブル上のランプ列に虹が流れる
const rainbowCableMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const rainbowTowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
let rainbowLamps = null;
const _rbColor = new THREE.Color();
function createSuspensionBridge(zPos) {
  const lampPositions = [];
  const bg = new THREE.Group();
  const towerGeo = new THREE.BoxGeometry(2.2, 54, 2.6);

  // 主塔・基礎ケーソン・航空障害灯
  [-12.2, 12.2].forEach(x => {
    // 海中深く打ち込まれたコンクリート基礎ケーソン
    const caisson = new THREE.Mesh(new THREE.BoxGeometry(5.4, 14, 7.2), sharedMat.concrete);
    caisson.position.set(x, -3.5, 0);
    // 巨大主塔
    const tower = new THREE.Mesh(towerGeo, sharedMat.silverMetal);
    tower.position.set(x, 23, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 50, 2.7), rainbowTowerMat);
    strip.position.set(x, 23, 0);
    // 主塔頂部・赤色航空障害灯
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), aviationBeaconMat);
    beacon.position.set(x, 50.8, 0);
    bg.add(caisson, tower, strip, beacon);
  });

  // 主塔水平ブレース梁（ネオン装飾付き）
  [17, 34, 48].forEach(y => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(25.2, 1.5, 1.6), sharedMat.silverMetal);
    cross.position.set(0, y, 0);
    const led = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.28, 1.75), sharedMat.neonPink);
    led.position.set(0, y, 0);
    bg.add(cross, led);
  });

  // 立体メインケーブル＆アンカーブロック＆吊り下げワイヤー
  [-12.2, 12.2].forEach(x => {
    const pts = [];
    for (let k = -8; k <= 8; k++) {
      const dz = k * 9; // -72m 〜 +72m
      const norm = Math.abs(dz) / 72;
      const dy = norm === 0 ? 49 : (1.2 + (1 - norm) * 47.8 * (1 - norm * 0.25));
      pts.push(new THREE.Vector3(x, Math.max(1.2, dy), dz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.28, 6, false), rainbowCableMat);
    bg.add(cable);
    curve.getSpacedPoints(56).forEach(p => lampPositions.push(p.x, p.y + 0.42, p.z));

    // 道路両端のケーブル固定アンカーブロック
    [-72, 72].forEach(az => {
      const anc = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 5.2), sharedMat.concrete);
      anc.position.set(x, 1.2, az);
      bg.add(anc);
    });

    // 垂直吊り下げハンガーワイヤー
    for (let hz = -64; hz <= 64; hz += 8) {
      if (Math.abs(hz) < 3) continue;
      const norm = Math.abs(hz) / 72;
      const topY = 1.2 + (1 - norm) * 47.8 * (1 - norm * 0.25);
      const wireH = topY - 1.2;
      if (wireH > 0.6) {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, wireH, 6), sharedMat.silverMetal);
        wire.position.set(x, 1.2 + wireH / 2, hz);
        bg.add(wire);
      }
    }
  });

  // 道路側面の補剛トラス桁
  [-11.4, 11.4].forEach(tx => {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.6, 144), sharedMat.steel);
    truss.position.set(tx, 1.2, 0);
    const tNeon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 144), sharedMat.neonCyan);
    tNeon.position.set(tx, 2.4, 0);
    bg.add(truss, tNeon);
  });

  // ケーブル上のランプ列（InstancedMesh・色を毎フレーム流す）
  const lampCount = lampPositions.length / 3;
  const lamps = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.42, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    lampCount
  );
  const dm = new THREE.Object3D();
  for (let i = 0; i < lampCount; i++) {
    dm.position.set(lampPositions[i * 3], lampPositions[i * 3 + 1], lampPositions[i * 3 + 2]);
    dm.updateMatrix();
    lamps.setMatrixAt(i, dm.matrix);
    lamps.setColorAt(i, _rbColor.setRGB(1, 1, 1));
  }
  lamps.frustumCulled = false;
  bg.add(lamps);
  rainbowLamps = lamps;

  // 主塔を下から照らすアップライト光柱
  [-12.2, 12.2].forEach(x => {
    const up = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.6, 52, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xbfe8ff).multiplyScalar(0.35),
        transparent: true, opacity: 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      })
    );
    up.position.set(x, 26, 0);
    bg.add(up);
  });

  bg.position.z = zPos;
  bayshoreGroup.add(bg);
  return bg;
}
// レインボーブリッジは1周に1基のみ（S3 セクションの主役）。位置は周回距離で決まる
bridges.push(createSuspensionBridge(-130));

// 高架ネオン・モノレール（右側上空を疾走）
export const monorailTrain = new THREE.Group();
(() => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 560, 1, 1, 64), sharedMat.concrete);
  rail.position.set(16.4, 13.8, -240);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.2, 560, 1, 1, 64), sharedMat.neonCyan);
  glow.position.set(16.4, 14.7, -240);
  bayshoreGroup.add(rail, glow);

  for (let c = 0; c < 4; c++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(roundedBox(2.4, 2.5, 9.5, 0.15), modelMats.coachPaint);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 8.2), modelMats.glass);
    win.position.y = 0.25;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.22, 9.4), sharedMat.neonPink);
    stripe.position.y = -0.55;
    const dividers = [];
    for (let z = -3.6; z <= 3.7; z += 1.2) addBoxToGeoList(dividers, 2.55, 0.9, 0.08, 0, 0.25, z);
    car.add(body, win, stripe, new THREE.Mesh(mergeGeos(dividers), sharedMat.silverMetal));
    car.position.z = -c * 10.2;
    monorailTrain.add(car);
  }
  monorailTrain.position.set(16.4, 16.0, -180);
  bayshoreGroup.add(monorailTrain);
})();

// お台場ホテル屋上機器＆構造体（マージ結合リストに追加）
function buildBayshoreRooftop(g, roofW, roofD, roofY, concGeos, steelGeos, options = {}) {
  // 1. 屋上床面＆パラペット4辺＆笠木（コンクリートジオメトリリストに追加）
  const parH = 0.85;
  const parThick = 0.35;
  addBoxToGeoList(concGeos, roofW - 0.2, 0.25, roofD - 0.2, 0, roofY + 0.12, 0);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, roofD / 2 - parThick / 2);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, -roofD / 2 + parThick / 2);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, -roofW / 2 + parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, roofW / 2 - parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, roofW + 0.15, 0.12, roofD + 0.15, 0, roofY + parH + 0.06, 0);

  // 2. エレベーター機械室（ペントハウスボックス）
  const phW = Math.max(3.2, roofW * 0.32);
  const phD = Math.max(3.2, roofD * 0.32);
  const phH = 2.4;
  addBoxToGeoList(concGeos, phW, phH, phD, roofW * 0.12, roofY + phH / 2, -roofD * 0.08);

  // 3. 給水塔スタンド脚＆室外機（スチールジオメトリリストに追加）
  const phX = roofW * 0.12;
  const phZ = -roofD * 0.08;
  const tankX = -roofW * 0.22;
  const tankZ = roofD * 0.18;
  if (options.hasWaterTower !== false) {
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([lx, lz]) => {
      addBoxToGeoList(steelGeos, 0.14, 1.4, 0.14, tankX + lx, roofY + 0.7, tankZ + lz);
    });
    // 給水塔タンク本体
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 12), sharedMat.tankSteel);
    tank.position.set(tankX, roofY + 2.3, tankZ);
    g.add(tank);
  }

  // 室外機
  const hvacCount = options.hvacCount || 2;
  for (let k = 0; k < hvacCount; k++) {
    addBoxToGeoList(steelGeos, 1.5, 1.1, 1.1, -roofW * 0.2 + k * 1.8, roofY + 0.55, -roofD * 0.22);
  }

  // 4. アンテナ尖塔＆赤色航空障害灯
  const mastH = 4.8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, mastH, 8), sharedMat.silverMetal);
  mast.position.set(phX, roofY + phH + mastH / 2, phZ);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), aviationBeaconMat);
  beacon.position.set(phX, roofY + phH + mastH + 0.2, phZ);
  g.add(mast, beacon);
}

// お台場・右側湾岸ホテル群（物理バルコニースラブ凹凸化・セットバック・マージ最適化）
export const bayshoreBuildings = [];
const baySignTexts = ['お台場', '東京湾', 'FM89.4', 'BAYSIDE', '夢幻都市'];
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

  g.position.set(27 + (i % 3) * 6, 0, z);
  bayshoreGroup.add(g);
  bayshoreBuildings.push(g);
}

// お台場主役①：フジテレビ球体展望室メガビル（専用広場ごとスクロール接近！）
export const fujiBuilding = new THREE.Group();
(() => {
  const seaWall = new THREE.Mesh(new THREE.BoxGeometry(32, 6, 26), sharedMat.concrete);
  seaWall.position.y = -1;
  const base = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 22), bayshoreBuildMats[1]);
  base.position.y = 4;
  const tL = new THREE.Mesh(new THREE.BoxGeometry(7.5, 42, 16), bayshoreBuildMats[0]);
  tL.position.set(-9.5, 29, 0);
  const tR = new THREE.Mesh(new THREE.BoxGeometry(7.5, 42, 16), bayshoreBuildMats[0]);
  tR.position.set(9.5, 29, 0);
  // 空中渡り廊下×3本
  [18, 28, 38].forEach(y => {
    const corridor = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 4.2), sharedMat.silverMetal);
    corridor.position.set(0, y, 4);
    const cNeon = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.35, 4.4), sharedMat.neonCyan);
    cNeon.position.set(0, y, 4);
    fujiBuilding.add(corridor, cNeon);
  });
  // 銀色の巨大球体展望室
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(7.6, 24, 18), sharedMat.silverMetal);
  sphere.position.set(0, 32, -2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.25, 10, 36), sharedMat.neonPink);
  ring.position.set(0, 32, -2);
  ring.rotation.x = Math.PI / 2.2;
  // 左右タワー頂部アンテナマスト＆赤色航空障害灯
  [-9.5, 9.5].forEach(tx => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 6.0, 8), sharedMat.silverMetal);
    mast.position.set(tx, 53, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
    beacon.position.set(tx, 56.2, 0);
    fujiBuilding.add(mast, beacon);
  });
  fujiBuilding.add(seaWall, base, tL, tR, sphere, ring);
  fujiBuilding.position.set(34, -1, -245);
  bayshoreGroup.add(fujiBuilding);
})();

// お台場主役②：自由の女神風ネオン像（多段ペデスタル台座＋緑青ローブ＋7条冠スパイク＋独立宣言書銘板＋黄金トーチ炎）
export const libertyStatue = new THREE.Group();
export let libertyFlame = null;
(() => {
  // 1. 多段石造りペデスタル台座（コーニスモールディング＋展望テラスフェンス）
  const pedGeos = [];
  const steelGeos = [];
  addBoxToGeoList(pedGeos, 9.2, 1.2, 9.2, 0, 0.6, 0); // 基壇ステップ1
  addBoxToGeoList(pedGeos, 7.8, 1.0, 7.8, 0, 1.7, 0); // 基壇ステップ2
  addBoxToGeoList(pedGeos, 6.8, 0.6, 6.8, 0, 2.5, 0); // 台座下部モール
  addBoxToGeoList(pedGeos, 5.8, 5.2, 5.8, 0, 5.4, 0); // 台座メイン角柱
  addBoxToGeoList(pedGeos, 6.6, 0.7, 6.6, 0, 8.35, 0); // 上部キャピタルモール
  addBoxToGeoList(pedGeos, 7.2, 0.3, 7.2, 0, 8.85, 0); // 展望テラスフロア
  addCylinderToGeoList(pedGeos, 2.4, 2.6, 1.2, 12, 0, 9.6, 0); // 像直下円筒台座

  // 展望テラスの黒スチール手すり
  addBoxToGeoList(steelGeos, 7.0, 0.8, 0.08, 0, 9.4, 3.5);
  addBoxToGeoList(steelGeos, 7.0, 0.8, 0.08, 0, 9.4, -3.5);
  addBoxToGeoList(steelGeos, 0.08, 0.8, 7.0, -3.5, 9.4, 0);
  addBoxToGeoList(steelGeos, 0.08, 0.8, 7.0, 3.5, 9.4, 0);

  const mPed = mergeGeos(pedGeos);
  if (mPed) libertyStatue.add(new THREE.Mesh(mPed, sharedMat.concrete));
  const mSteel = mergeGeos(steelGeos);
  if (mSteel) libertyStatue.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

  // 2. 自由の女神像本体（クラシカルな緑青ブロンズ像）
  const statueMat = new THREE.MeshStandardMaterial({
    color: 0x2e9b88,
    roughness: 0.38,
    metalness: 0.45,
    emissive: 0x0a3328,
    emissiveIntensity: 0.5
  });
  const statueGeos = [];

  // ローブ裾・下部ドレープ（優美に広がる衣のひだ）
  addCylinderToGeoList(statueGeos, 2.0, 2.8, 6.0, 10, 0, 13.2, 0);
  // 左足の踏み出しドレープ（クラシカルなコントラポスト姿勢）
  addBoxToGeoList(statueGeos, 0.9, 2.2, 1.4, -0.5, 11.3, 1.2, 0.14, 0, 0);

  // ローブ上部・胸元・肩掛けトーガ
  addBoxToGeoList(statueGeos, 3.2, 4.4, 2.4, 0, 17.6, 0);
  addBoxToGeoList(statueGeos, 2.6, 3.6, 1.2, 0.2, 17.4, 0.8, 0, 0, 0.28);

  // 首＆頭部
  addCylinderToGeoList(statueGeos, 0.65, 0.8, 1.4, 8, 0, 20.2, 0);
  addBoxToGeoList(statueGeos, 1.4, 1.6, 1.5, 0, 21.4, 0.1); // クラシカルな顔立ち
  addBoxToGeoList(statueGeos, 1.8, 1.8, 1.0, 0, 21.2, -0.5); // 髪のウェーブ

  // 象徴的な7つのスパイク冠（頭部から放射状に伸びる7本の光条スパイク！）
  for (let k = -3; k <= 3; k++) {
    const ang = k * (Math.PI / 8.5);
    const spike = new THREE.ConeGeometry(0.12, 1.3, 5);
    spike.rotateZ(-ang);
    spike.translate(-Math.sin(ang) * 1.1, 22.2 + Math.cos(ang) * 0.35, 0.4);
    statueGeos.push(spike);
  }

  // 左腕＆独立宣言書の銘板（タブレット・胸元に抱える）
  addBoxToGeoList(statueGeos, 0.8, 2.4, 0.8, 1.8, 17.2, 0.4, 0, 0, -0.4);
  addBoxToGeoList(statueGeos, 1.4, 2.0, 0.35, 1.2, 17.4, 1.0, 0.15, -0.2, 0.3);

  // 右腕（高く空へ掲げられた腕＆トーチの柄）
  addBoxToGeoList(statueGeos, 0.8, 2.6, 0.8, -1.6, 19.4, 0.3, 0, 0, 0.55);
  addCylinderToGeoList(statueGeos, 0.36, 0.44, 3.2, 8, -2.5, 22.0, 0.4, 0, 0, 0.32);
  addCylinderToGeoList(statueGeos, 0.24, 0.32, 2.2, 8, -3.2, 24.2, 0.5, 0, 0, 0.25);
  // トーチの火皿（ゴールドカップ）
  addCylinderToGeoList(statueGeos, 0.9, 0.4, 0.7, 8, -3.5, 25.4, 0.55, 0, 0, 0.25);

  const mStatue = mergeGeos(statueGeos);
  if (mStatue) libertyStatue.add(new THREE.Mesh(mStatue, statueMat));

  // 3. トーチの黄金の炎（揺らめくアンバーネオン）
  libertyFlame = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 1), sharedMat.neonAmber);
  libertyFlame.position.set(-3.6, 26.4, 0.55);

  // 4. 台座アップライト光柱（ミントグリーン）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(6.5, 36, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x05ffa1,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  beam.position.y = 18;

  libertyStatue.add(libertyFlame, beam);
  libertyStatue.position.set(24, -1, -96);
  bayshoreGroup.add(libertyStatue);
})();

// お台場主役③：左側オープン海域・浮島の実物大ネオン・メカスタチュー（実物大RX-0多層装甲＆全身サイコフレーム呼吸発光）
export const mechaStatue = new THREE.Group();
export const mechaPsychoMats = [];
(() => {
  // 1. 海上浮島プラットフォーム＆ステージ
  const islandGeos = [];
  addCylinderToGeoList(islandGeos, 13, 15, 2.8, 16, 0, -2.0, 0); // 浮島コンクリート
  addBoxToGeoList(islandGeos, 11, 0.6, 8, 0, -0.3, 0); // 立像展示ペデスタル
  addCylinderToGeoList(islandGeos, 13.2, 13.2, 0.8, 16, 0, 0.1, 0); // スチール手すりリング

  const mIsland = mergeGeos(islandGeos);
  if (mIsland) mechaStatue.add(new THREE.Mesh(mIsland, sharedMat.concrete));

  // マテリアル定義
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xecf2fd,
    roughness: 0.28,
    metalness: 0.52,
    envMapIntensity: 1.5
  });
  const psychoMat = makeHDRNeonMat(0xff4fc6, 2.1);
  mechaPsychoMats.push(psychoMat); // アニメーションで赤〜緑へ呼吸変色

  const whiteGeos = [];
  const psychoGeos = [];
  const frameGeos = [];
  const accentGeos = [];

  // 2. 左右脚部（堂々とした八の字立ち・多面装甲＆サイコフレーム露出）
  [-1, 1].forEach(side => {
    const lx = side * 2.8;
    const yaw = -side * 0.1;

    // ソール（足裏・つま先・フットカウル）
    addBoxToGeoList(whiteGeos, 2.2, 1.0, 4.4, lx, 0.5, 0.2, 0, yaw, 0);
    // アンクルガード（足首アーマーブロック）
    addBoxToGeoList(whiteGeos, 2.4, 1.4, 2.6, lx, 1.6, -0.2, 0, yaw, 0);
    // すねシンガード（前面エッジの効いた装甲）
    addBoxToGeoList(whiteGeos, 2.2, 5.2, 2.6, lx, 4.8, 0.1, 0, yaw, 0);
    // ふくらはぎ大型バーニアスラスターカウル
    addBoxToGeoList(whiteGeos, 2.4, 4.2, 1.8, lx, 4.4, -1.2, -0.15, yaw, 0);
    // 膝ニークラッシャーアーマー
    addBoxToGeoList(whiteGeos, 1.8, 1.8, 1.4, lx, 7.6, 1.4, 0.1, yaw, 0);
    // 太ももサイハイアーマー
    addBoxToGeoList(whiteGeos, 2.0, 4.4, 2.2, lx, 9.8, 0.1, 0, yaw, 0);

    // 脚部露出サイコフレーム（膝・すね側面）
    addBoxToGeoList(psychoGeos, 1.4, 0.9, 0.8, lx, 7.8, 2.0, 0.1, yaw, 0);
    addBoxToGeoList(psychoGeos, 0.4, 3.8, 1.6, side * 3.8, 4.8, 0.1, 0, yaw, 0);

    // 膝関節＆足首メカフレーム
    addBoxToGeoList(frameGeos, 1.6, 1.6, 1.6, lx, 7.4, 0.1);
    addBoxToGeoList(frameGeos, 1.4, 1.2, 1.4, lx, 1.4, 0.1);
  });

  // 3. 腰部（スカートアーマー＆連邦ブロック）
  addBoxToGeoList(whiteGeos, 1.8, 2.4, 0.6, -1.1, 11.8, 1.6, 0.22, 0, 0); // フロントスカート左
  addBoxToGeoList(whiteGeos, 1.8, 2.4, 0.6, 1.1, 11.8, 1.6, 0.22, 0, 0); // フロントスカート右
  addBoxToGeoList(whiteGeos, 0.6, 2.2, 2.2, -2.6, 11.8, 0.1, 0, 0, 0.18); // サイドスカート左
  addBoxToGeoList(whiteGeos, 0.6, 2.2, 2.2, 2.6, 11.8, 0.1, 0, 0, -0.18); // サイドスカート右
  addBoxToGeoList(whiteGeos, 4.2, 2.6, 0.6, 0, 11.8, -1.5, -0.22, 0, 0); // リアスカート
  addBoxToGeoList(accentGeos, 1.4, 1.4, 1.2, 0, 12.6, 1.6); // センターVブロック（赤）

  // 4. 胴体（トルソー・チェスト＆サイコフレーム呼吸スリット）
  addBoxToGeoList(whiteGeos, 4.2, 2.2, 3.2, 0, 13.8, 0); // 腹部カウル
  addBoxToGeoList(whiteGeos, 6.4, 2.8, 4.2, 0, 16.2, 0.1); // 胸部メインブレスト装甲
  addBoxToGeoList(whiteGeos, 4.4, 0.8, 2.8, 0, 17.8, 0); // 襟元カラー装甲
  addBoxToGeoList(accentGeos, 1.2, 1.8, 1.2, 0, 15.6, 1.9); // コックピットハッチ（赤）

  // 胸部エアインテークダクト（ゴールドイエロー）
  [-1, 1].forEach(side => {
    addBoxToGeoList(accentGeos, 1.4, 0.9, 0.5, side * 1.8, 15.6, 2.1);
    // 胸部サイコフレームスリット
    addBoxToGeoList(psychoGeos, 1.8, 1.2, 0.8, side * 1.8, 16.4, 2.1);
  });
  // 腹部中央サイコフレームリブ
  addBoxToGeoList(psychoGeos, 1.6, 1.4, 0.6, 0, 14.0, 1.5);

  // 5. 肩アーマー（大型ショルダースラスター）＆腕部
  [-1, 1].forEach(side => {
    const sx = side * 5.2;
    // 肩アーマー本体＆サイコフレームスリット
    addBoxToGeoList(whiteGeos, 3.4, 3.6, 4.2, sx, 16.8, 0);
    addBoxToGeoList(whiteGeos, 0.6, 2.4, 3.6, side * 7.0, 16.8, 0);
    addBoxToGeoList(psychoGeos, 2.6, 0.4, 3.4, sx, 18.7, 0); // 肩上面サイコフレーム
    addBoxToGeoList(psychoGeos, 0.4, 1.8, 2.6, side * 7.2, 16.8, 0); // 肩側面サイコフレーム

    // 上腕・前腕・マニピュレーター
    const ax = side * 4.8;
    addBoxToGeoList(whiteGeos, 1.8, 3.2, 2.0, ax, 13.8, 0); // 上腕
    addBoxToGeoList(frameGeos, 1.6, 1.4, 1.6, ax, 12.0, 0); // 肘関節
    addBoxToGeoList(whiteGeos, 2.0, 3.6, 2.4, side * 5.0, 10.4, 0.3); // 前腕
    addBoxToGeoList(frameGeos, 1.4, 1.4, 1.4, side * 5.0, 8.2, 0.4); // 握り拳マニピュレーター
  });

  // 6. 頭部（ガンダムフェイス＆シャープなV字ブレードアンテナ）
  addBoxToGeoList(whiteGeos, 2.2, 2.2, 2.6, 0, 19.4, 0.1); // ヘルメット
  [-1, 1].forEach(side => {
    addBoxToGeoList(whiteGeos, 0.4, 1.4, 1.6, side * 1.0, 18.9, 0.7); // 頬当て
    // ツインアイカメラ（ゴールドイエロー/ミント発光）
    addBoxToGeoList(accentGeos, 0.4, 0.28, 0.4, side * 0.45, 19.3, 1.25);
    // シャープな大型ツインブレードアンテナ
    const fin = new THREE.ConeGeometry(0.35, 4.6, 4);
    fin.rotateZ(side * -1.05);
    fin.translate(side * 1.6, 21.2, 1.2);
    whiteGeos.push(fin);
  });
  // アゴの赤いチンガード＆額メインカメラ
  addBoxToGeoList(accentGeos, 0.6, 0.7, 0.6, 0, 18.2, 1.2);
  addBoxToGeoList(accentGeos, 0.5, 0.5, 0.5, 0, 20.6, 1.1);

  // 7. バックパック（ランドセル・バーニアスラスター＆サーベル）
  addBoxToGeoList(frameGeos, 4.4, 4.6, 2.2, 0, 16.0, -1.6);
  addBoxToGeoList(psychoGeos, 3.2, 1.6, 0.5, 0, 16.0, -2.4); // バックパックサイコフレーム
  [-1.2, 1.2].forEach(bx => {
    addCylinderToGeoList(frameGeos, 0.7, 0.9, 1.4, 8, bx, 13.8, -2.6, -0.4, 0, 0); // バーニア
    addCylinderToGeoList(frameGeos, 0.22, 0.26, 3.2, 6, bx * 1.2, 19.6, -2.0, -0.25, 0, 0); // ビームサーベル
  });

  // 各ジオメトリをマージしてパーツ追加（極小Draw call化）
  const mWhite = mergeGeos(whiteGeos);
  if (mWhite) mechaStatue.add(new THREE.Mesh(mWhite, whiteMat));
  const mPsycho = mergeGeos(psychoGeos);
  if (mPsycho) mechaStatue.add(new THREE.Mesh(mPsycho, psychoMat));
  const mFrame = mergeGeos(frameGeos);
  if (mFrame) mechaStatue.add(new THREE.Mesh(mFrame, sharedMat.steel));
  const mAccent = mergeGeos(accentGeos);
  if (mAccent) mechaStatue.add(new THREE.Mesh(mAccent, sharedMat.neonAmber));

  // 8. アップライト光柱（サイアンビーム）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(8, 38, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x01cdfe,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  beam.position.y = 18;

  mechaStatue.add(beam);
  mechaStatue.rotation.y = 0.48;
  mechaStatue.position.set(-34, 0, -165);
  bayshoreGroup.add(mechaStatue);
})();

// お台場遠景：大観覧車（左オープン海上にそびえる・Instancedスポーク＆ゴンドラ）
// 観覧車イルミネーション（虹の回転 → チェイス → 全体パルス を周期的に切替）
const ferrisRimOuterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const ferrisRimInnerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
let ferrisGondolas = null;
const _fwColor = new THREE.Color();
export const ferrisWheel = new THREE.Group();
export const ferrisRotor = new THREE.Group();
(() => {
  const legMat = sharedMat.silverMetal;
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg1.position.set(-9, 18, 0); leg1.rotation.z = -0.24;
  const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg2.position.set(9, 18, 0); leg2.rotation.z = 0.24;
  ferrisWheel.add(leg1, leg2);

  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(28, 0.55, 10, 48), ferrisRimOuterMat);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(22, 0.35, 8, 40), ferrisRimInnerMat);
  ferrisRotor.add(rimOuter, rimInner);

  const spokeCount = 24;
  const spokeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 56, 0.24), sharedMat.neonWhite, spokeCount / 2);
  const gondolaInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 2.3, 2.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    spokeCount
  );
  ferrisGondolas = gondolaInst;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    if (i < spokeCount / 2) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, ang);
      dummy.updateMatrix();
      spokeInst.setMatrixAt(i, dummy.matrix);
    }
    dummy.position.set(Math.cos(ang) * 28.6, Math.sin(ang) * 28.6, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    gondolaInst.setMatrixAt(i, dummy.matrix);
    gondolaInst.setColorAt(i, _fwColor.setRGB(1, 1, 1));
  }
  ferrisRotor.add(spokeInst, gondolaInst);
  ferrisRotor.position.y = 40;
  ferrisWheel.add(ferrisRotor);
  ferrisWheel.rotation.y = 0.38;
  ferrisWheel.position.set(-68, -2, -255);
  bayshoreGroup.add(ferrisWheel);
})();

// お台場超遠景：東京タワー（レトロサン右脇の純粋な夜空に抜ける）
export const tokyoTower = new THREE.Group();
(() => {
  const tower = tokyoTower;
  const redSteel = makeHDRNeonMat(0xff422a, 1.55);
  const whiteBand = makeHDRNeonMat(0xffe9dc, 1.55);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 14, 0, sz * 14),
      new THREE.Vector3(sx * 6.5, 42, sz * 6.5),
      new THREE.Vector3(sx * 2.2, 85, sz * 2.2),
      new THREE.Vector3(0, 128, 0)
    ]);
    tower.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.75, 6, false), redSteel));
  });
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), whiteBand); deck1.position.y = 52;
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 7.5), whiteBand); deck2.position.y = 88;
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.1, 24, 8), whiteBand); antenna.position.y = 136;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), aviationBeaconMat);
  beacon.position.set(0, 148.5, 0);
  tower.add(deck1, deck2, antenna, beacon);
  tower.position.set(90, -4, -365);
  bayshoreGroup.add(tower);
})();

// 船専用マテリアルプール＆プロシージャル引き波テクスチャ
const yakatabuneWoodMat = new THREE.MeshStandardMaterial({
  color: 0x1c140d,
  roughness: 0.78,
  metalness: 0.12
});
const yakatabuneRoofMat = new THREE.MeshStandardMaterial({
  color: 0x11161d,
  roughness: 0.65,
  metalness: 0.35
});
const cruiseHullMat = new THREE.MeshStandardMaterial({
  color: 0xe2ecf5,
  roughness: 0.3,
  metalness: 0.28,
  envMapIntensity: 1.4
});
const cruiseDeckMat = new THREE.MeshStandardMaterial({
  color: 0x3e2b20,
  roughness: 0.75,
  metalness: 0.1
});

// 水面引き波テクスチャ（V字白波）
const boatWakeCanvas = document.createElement('canvas');
boatWakeCanvas.width = 128; boatWakeCanvas.height = 256;
(() => {
  const ctx = boatWakeCanvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  g.addColorStop(0.35, 'rgba(180, 230, 255, 0.45)');
  g.addColorStop(0.75, 'rgba(100, 180, 255, 0.18)');
  g.addColorStop(1, 'rgba(60, 140, 240, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(64, 8);
  ctx.lineTo(124, 250);
  ctx.lineTo(4, 250);
  ctx.closePath();
  ctx.fill();
})();
const boatWakeTex = new THREE.CanvasTexture(boatWakeCanvas);
boatWakeTex.colorSpace = THREE.SRGBColorSpace;

// 東京湾ナイトクルーズ船＆屋形船（左側オープン海域を航行）
export const bayBoats = [];
for (let i = 0; i < 4; i++) {
  const isYakatabune = i % 2 === 0;
  const isForward = i % 2 === 0;
  const boat = new THREE.Group();

  if (isYakatabune) {
    // -----------------------------------------------------------------
    // 江戸前伝統の屋形船（反り上がった舳先＋瓦屋根＋障子窓＋両舷赤提灯列！）
    // -----------------------------------------------------------------
    const hullGeos = [];
    const roofGeos = [];
    const lightGeos = [];
    const lanternGeos = [];
    const steelGeos = [];

    // 1. 木造船体（フラットボトム＋スラントした舳先＋先端みよし）
    addBoxToGeoList(hullGeos, 4.2, 1.2, 11.0, 0, 0.6, 0.5);
    addBoxToGeoList(hullGeos, 3.8, 1.1, 3.4, 0, 0.95, -5.8, 0.22, 0, 0); // 反り上がる舳先
    addBoxToGeoList(hullGeos, 0.5, 1.6, 1.2, 0, 1.3, -7.6); // 舳先（みよし）先端突起
    addBoxToGeoList(hullGeos, 4.0, 0.3, 2.2, 0, 1.1, 5.8); // 船尾デッキ

    // 2. 切妻造りの黒瓦屋根
    addBoxToGeoList(roofGeos, 4.6, 0.22, 9.6, 0, 2.5, 0.2);
    addBoxToGeoList(roofGeos, 0.3, 0.3, 9.8, 0, 2.65, 0.2); // 屋根棟木

    // 3. 障子格子窓（内側から温かい琥珀色の明かり）＆船首ライト
    addBoxToGeoList(lightGeos, 3.6, 1.1, 8.8, 0, 1.7, 0.2);
    addBoxToGeoList(lightGeos, 0.4, 0.4, 0.5, 0, 1.7, -6.8);

    // 4. 朱色喫水線トリム ＆ 両舷にずらりと並ぶ赤提灯列（左右各7個、計14個）
    addBoxToGeoList(lanternGeos, 4.3, 0.18, 11.2, 0, 0.5, 0.5);
    for (let l = 0; l < 7; l++) {
      const lz = -3.8 + l * 1.25;
      [-2.25, 2.25].forEach(lx => {
        addCylinderToGeoList(lanternGeos, 0.26, 0.26, 0.35, 8, lx, 2.2, lz);
      });
    }

    // 5. 舳先の旗竿 ＆ 船尾スチール手すり
    addCylinderToGeoList(steelGeos, 0.04, 0.06, 2.0, 6, 0, 2.1, -7.2);
    addBoxToGeoList(steelGeos, 3.8, 0.6, 0.08, 0, 1.5, 6.7);

    // マージしてパーツ追加
    const mHull = mergeGeos(hullGeos);
    if (mHull) boat.add(new THREE.Mesh(mHull, yakatabuneWoodMat));
    const mRoof = mergeGeos(roofGeos);
    if (mRoof) boat.add(new THREE.Mesh(mRoof, yakatabuneRoofMat));
    const mLight = mergeGeos(lightGeos);
    if (mLight) boat.add(new THREE.Mesh(mLight, sharedMat.neonAmber));
    const mLantern = mergeGeos(lanternGeos);
    if (mLantern) boat.add(new THREE.Mesh(mLantern, sharedMat.neonRed));
    const mSteel = mergeGeos(steelGeos);
    if (mSteel) boat.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

    // 6. 水面の扇形引き波（Wake）
    const wakeMat = new THREE.MeshBasicMaterial({
      map: boatWakeTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 18), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.02, 6.5);
    boat.add(wake);
    boat.userData.wake = wake;

  } else {
    // -----------------------------------------------------------------
    // モダンナイトクルーズ客船（クリッパーバウ＋多層デッキ＋客室パノラマ窓＋煙突＋航海灯）
    // -----------------------------------------------------------------
    const hullGeos = [];
    const deckGeos = [];
    const winGeos = [];
    const trimGeos = [];
    const steelGeos = [];

    // 1. 流線型ホワイト船体（クリッパーバウ・前傾船首＆トランサム船尾）
    addBoxToGeoList(hullGeos, 6.4, 1.8, 18.0, 0, 0.9, 1.0);
    addBoxToGeoList(hullGeos, 5.4, 1.8, 7.2, 0, 1.1, -9.5, 0.18, 0, 0); // スラント前傾船首
    addBoxToGeoList(hullGeos, 0.6, 2.2, 2.5, 0, 1.4, -13.1); // 最先端クリッパーステム
    addBoxToGeoList(hullGeos, 6.0, 0.4, 2.2, 0, 0.5, 10.8); // 船尾スイムステップ
    addBoxToGeoList(hullGeos, 4.2, 1.4, 4.8, 0, 4.3, -2.5); // フライングブリッジ操舵室

    // 2. ウッド調オープンデッキ
    addBoxToGeoList(deckGeos, 5.2, 0.25, 14.0, 0, 3.5, 1.5);

    // 3. 客室パノラマ窓（ネオンシアン）＆操舵室フロントウインドウ
    addBoxToGeoList(winGeos, 5.6, 1.2, 16.0, 0, 2.3, 1.0);
    addBoxToGeoList(winGeos, 3.8, 0.8, 0.6, 0, 4.4, -4.8, -0.22, 0, 0);

    // 4. マリンピンク／レッドの喫水線アクセント＆スポーティ煙突
    addBoxToGeoList(trimGeos, 6.55, 0.22, 18.2, 0, 0.65, 1.0);
    addCylinderToGeoList(trimGeos, 0.8, 1.0, 2.2, 8, 0, 5.2, 2.2, 0.25, 0, 0);

    // 5. ステンレス手すり ＆ レーダーマスト
    addBoxToGeoList(steelGeos, 5.3, 0.6, 0.08, 0, 3.9, 8.4);
    addBoxToGeoList(steelGeos, 0.08, 0.6, 13.8, -2.6, 3.9, 1.5);
    addBoxToGeoList(steelGeos, 0.08, 0.6, 13.8, 2.6, 3.9, 1.5);
    addCylinderToGeoList(steelGeos, 0.08, 0.14, 3.2, 6, 0, 6.2, -1.0);
    addBoxToGeoList(steelGeos, 1.8, 0.08, 0.08, 0, 7.2, -1.0);

    // マージしてパーツ追加
    const mHull = mergeGeos(hullGeos);
    if (mHull) boat.add(new THREE.Mesh(mHull, cruiseHullMat));
    const mDeck = mergeGeos(deckGeos);
    if (mDeck) boat.add(new THREE.Mesh(mDeck, cruiseDeckMat));
    const mWin = mergeGeos(winGeos);
    if (mWin) boat.add(new THREE.Mesh(mWin, sharedMat.neonCyan));
    const mTrim = mergeGeos(trimGeos);
    if (mTrim) boat.add(new THREE.Mesh(mTrim, sharedMat.neonPink));
    const mSteel = mergeGeos(steelGeos);
    if (mSteel) boat.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

    // 6. 公式航海灯（右舷グリーン、左舷レッド、マストホワイト）
    const stLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), sharedMat.neonMint);
    stLight.position.set(3.2, 3.8, -1.0);
    const portLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), sharedMat.neonRed);
    portLight.position.set(-3.2, 3.8, -1.0);
    const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), sharedMat.neonWhite);
    mastLight.position.set(0, 7.8, -1.0);
    boat.add(stLight, portLight, mastLight);

    // 7. クルーズ船V字白波（Wake）
    const wakeMat = new THREE.MeshBasicMaterial({
      map: boatWakeTex,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(12, 28), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.02, 11);
    boat.add(wake);
    boat.userData.wake = wake;
  }

  // 進行方向に合わせて船首を向ける
  boat.rotation.y = isForward ? Math.PI : 0;
  boat.position.set(-28 - i * 16, -2.5, -60 - i * 95);
  boat.userData.speed = (isYakatabune ? 3.8 : 7.2) * (isForward ? 1 : -1);
  bayshoreGroup.add(boat);
  bayBoats.push(boat);
}

// -------------------------------------------------------------------------
// セクション制コース配置
// -------------------------------------------------------------------------
// 東京タワー：芝浦〜レインボーブリッジでは遠景としてゆっくり近づき（視差1/4）、
// 台場に降りると右手後方へ流れ去る
const TOWER_PARALLAX_FROM = -300;
function placeTokyoTower(lapD) {
  let d = wrapLap(lapD);
  if (d > BAYSHORE_LAP + TOWER_PARALLAX_FROM) d -= BAYSHORE_LAP;
  const pass = LANDMARK_COURSE_POS.tokyoTowerPass;
  let z;
  if (d < TOWER_PARALLAX_FROM) z = -1000;
  else if (d < pass) z = -700 + (d - TOWER_PARALLAX_FROM) * 0.25;
  else z = -700 + (pass - TOWER_PARALLAX_FROM) * 0.25 + (d - pass);
  tokyoTower.visible = z > -900 && z < 120;
  tokyoTower.position.z = z;
}

// ホテルを置いてよい周回位置か（セクション設定＋ランドマーク周辺の空き地）
const HOTEL_CLEARANCE = [
  [LANDMARK_COURSE_POS.liberty, 32],
  [LANDMARK_COURSE_POS.fuji, 42],
  [LANDMARK_COURSE_POS.warehouse - 5, 48],
  [LANDMARK_COURSE_POS.convention, 52]
];
function isHotelSlotOpen(courseD) {
  const d = wrapLap(courseD);
  if (!BAYSHORE_SECTIONS[sectionIndexAt(d)].hotels) return false;
  for (let i = 0; i < HOTEL_CLEARANCE.length; i++) {
    if (Math.abs(d - HOTEL_CLEARANCE[i][0]) < HOTEL_CLEARANCE[i][1]) return false;
  }
  return true;
}

let currentSectionIndex = -1;

function updateRainbowLights(elapsed) {
  const base = (elapsed * 0.035) % 1;
  rainbowCableMat.color.setHSL(base, 0.85, 0.62).multiplyScalar(1.9);
  rainbowTowerMat.color.setHSL((base + 0.5) % 1, 0.9, 0.6).multiplyScalar(2.0);
  if (!rainbowLamps) return;
  const n = rainbowLamps.count;
  const half = n / 2;
  for (let i = 0; i < n; i++) {
    const t = (i % half) / half;
    const h = (t * 1.0 - elapsed * 0.12 + 10) % 1;
    _rbColor.setHSL(h, 1.0, 0.6).multiplyScalar(2.2);
    rainbowLamps.setColorAt(i, _rbColor);
  }
  rainbowLamps.instanceColor.needsUpdate = true;
}

function updateFerrisLights(elapsed) {
  const cycle = elapsed % 24;
  const mode = cycle < 9 ? 0 : cycle < 16 ? 1 : 2;
  const hueBase = (elapsed * 0.05) % 1;
  ferrisRimOuterMat.color.setHSL(hueBase, 0.9, 0.6).multiplyScalar(2.0);
  ferrisRimInnerMat.color.setHSL((hueBase + 0.33) % 1, 0.9, 0.6).multiplyScalar(2.0);
  if (!ferrisGondolas) return;
  const n = ferrisGondolas.count;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (mode === 0) {
      // 虹が回転
      _fwColor.setHSL((u + elapsed * 0.08) % 1, 1.0, 0.6).multiplyScalar(2.0);
    } else if (mode === 1) {
      // 光の粒が周回（チェイス）
      const head = (elapsed * 0.45) % 1;
      const dist = Math.min(Math.abs(u - head), 1 - Math.abs(u - head));
      const k = Math.max(0, 1 - dist * 7);
      _fwColor.setRGB(0.25 + k * 1.9, 0.12 + k * 1.2, 0.5 + k * 1.6);
    } else {
      // 全体が同色でゆっくり呼吸
      const k = 0.55 + 0.45 * Math.sin(elapsed * 3.0);
      _fwColor.setHSL(hueBase, 0.95, 0.55).multiplyScalar(0.6 + k * 1.6);
    }
    ferrisGondolas.setColorAt(i, _fwColor);
  }
  ferrisGondolas.instanceColor.needsUpdate = true;
}

export function getBayshoreSectionLabel() {
  return BAYSHORE_SECTIONS[sectionIndexAt(state.lapDistance)].label;
}

// 湾岸お台場アニメーション更新
export function updateBayshore(dt, elapsed, dz) {
  for (let i = 0; i < bayshoreGantries.length; i++) {
    const gt = bayshoreGantries[i];
    wrapZ(gt, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
    const gd = wrapLap(state.lapDistance - gt.position.z);
    // トンネル内は天井を突き抜けるので出さない
    gt.visible = gd < TUNNEL_START - 6 || gd > TUNNEL_END + 6;
    if (gt.userData.sign) {
      const si = sectionIndexAt(gd);
      if (si !== gt.userData.signSection) {
        gt.userData.signSection = si;
        gt.userData.sign.material.map = sectionSignTexs[si][gt.userData.signSlot];
      }
    }
  }
  const lapD = state.lapDistance;

  // ランドマーク：周回距離上の固定位置に配置（1周で1回だけ登場）
  placeOnCourse(bridges[0], LANDMARK_COURSE_POS.bridge, lapD, 100);
  placeOnCourse(fujiBuilding, LANDMARK_COURSE_POS.fuji, lapD, 80);
  placeOnCourse(libertyStatue, LANDMARK_COURSE_POS.liberty, lapD, 70);
  placeOnCourse(mechaStatue, LANDMARK_COURSE_POS.mecha, lapD, 70);
  placeOnCourse(ferrisWheel, LANDMARK_COURSE_POS.ferris, lapD, 110);
  placeTokyoTower(lapD);
  updateBayshoreLandmarks(dt, elapsed, lapD);
  updateBayshoreRoad(dt, elapsed, lapD);
  updateBayshoreSkyline(dt, elapsed, dz);
  if (bridges[0].visible) updateRainbowLights(elapsed);
  if (ferrisWheel.visible) updateFerrisLights(elapsed);

  // 沿道ホテル群（フィラー）：480mでループしつつ、セクションとランドマーク周辺で出し分け
  for (let i = 0; i < bayshoreBuildings.length; i++) {
    const b = bayshoreBuildings[i];
    wrapZ(b, dz, CONFIG.LOOP_DEPTH, 55);
    b.visible = isHotelSlotOpen(lapD - b.position.z);
  }

  // セクション進入通知
  const secIdx = sectionIndexAt(lapD);
  if (secIdx !== currentSectionIndex) {
    const entered = currentSectionIndex !== -1;
    currentSectionIndex = secIdx;
    if (entered && state.isStarted && state.location === 'bayshore') {
      showToast(`🌉 ${BAYSHORE_SECTIONS[secIdx].name}`);
    }
  }

  ferrisRotor.rotation.z += dt * 0.14;
  if (libertyFlame) libertyFlame.scale.setScalar(0.92 + Math.sin(elapsed * 9) * 0.16);
  // メカスタチューのサイコフレーム呼吸
  const psychoMix = 0.5 + 0.5 * Math.sin(elapsed * 1.1);
  mechaPsychoMats[0].color.setRGB(
    (1.0 - psychoMix * 0.95) * 2.1,
    (0.3 + psychoMix * 0.7) * 2.1,
    (0.78 - psychoMix * 0.15) * 2.1
  );

  monorailTrain.position.z += (dz + 22 * dt);
  if (monorailTrain.position.z > 85) monorailTrain.position.z = -460;

  for (let i = 0; i < bayBoats.length; i++) {
    const b = bayBoats[i];
    b.position.z += (dz * 0.6 + b.userData.speed * dt);
    b.position.y = -2.5 + Math.sin(elapsed * 2.2 + i * 1.3) * 0.18;
    // 波による微小なピッチングとローリング
    b.rotation.z = Math.sin(elapsed * 1.6 + i * 1.5) * 0.022;
    b.rotation.x = Math.cos(elapsed * 1.1 + i * 1.2) * 0.014;

    if (b.userData.wake) {
      b.userData.wake.material.opacity = 0.28 + Math.sin(elapsed * 3.5 + i) * 0.08;
    }

    if (b.position.z > 65) b.position.z = -410;
    if (b.position.z < -430) b.position.z = 55;
  }
}
