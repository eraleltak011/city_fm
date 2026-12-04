// =========================================================================
// 湾岸お台場（Bayshore）:
// 左＝海＆観覧車＆メカスタチュー／右＝フジテレビ＆湾岸ビル＆女神像＆吊り橋＆モノレール
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import {
  sharedMat,
  createSignTexture,
  bayshoreBuildMats,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList
} from './materials.js';
import { scene } from './graphics.js';

export const bayshoreGroup = new THREE.Group();
scene.add(bayshoreGroup);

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
  }
  g.position.z = -i * CONFIG.ARCH_SPACING;
  bayshoreGroup.add(g);
  bayshoreGantries.push(g);
}

// 湾岸レインボー吊り橋×2基（主塔基礎ピア・吊り下げワイヤー・アンカーブロック・航空障害灯・補剛トラス）
export const bridges = [];
function createSuspensionBridge(zPos) {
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
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 50, 2.7), sharedMat.neonCyan);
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
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.28, 6, false), sharedMat.neonWhite);
    bg.add(cable);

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

  bg.position.z = zPos;
  bayshoreGroup.add(bg);
  return bg;
}
bridges.push(createSuspensionBridge(-130));
bridges.push(createSuspensionBridge(-370));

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
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 9.5), sharedMat.silverMetal);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 8.2), sharedMat.neonCyan);
    win.position.y = 0.25;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.22, 9.4), sharedMat.neonPink);
    stripe.position.y = -0.55;
    car.add(body, win, stripe);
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
  // フジテレビ専用広場（z ≈ -210〜-290）と女神広場（z ≈ -70〜-120）付近は開ける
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
  const midMesh = new THREE.Mesh(new THREE.BoxGeometry(w, midH, d), bMat);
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
  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), bMat);
  topMesh.position.y = podH - 2 + midH + topH / 2;
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.35, 0.4, topD + 0.35), i % 2 === 0 ? sharedMat.neonCyan : sharedMat.neonPink);
  topTrim.position.y = podH - 2 + midH + topH;
  g.add(topMesh, topTrim);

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

// お台場主役②：自由の女神風ネオン像（右側専用広場）
export const libertyStatue = new THREE.Group();
export let libertyFlame = null;
(() => {
  const ped = new THREE.Mesh(new THREE.BoxGeometry(7, 8, 7), sharedMat.concrete);
  ped.position.y = 2;
  const robe = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13, 8), new THREE.MeshStandardMaterial({ color: 0x35c2a8, roughness: 0.4, metalness: 0.6 }));
  robe.position.y = 12.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), sharedMat.neonMint);
  head.position.y = 19.6;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 6.2, 8), sharedMat.silverMetal);
  arm.position.set(-1.6, 20.5, 0.6);
  arm.rotation.z = 0.28;
  libertyFlame = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 1), sharedMat.neonAmber);
  libertyFlame.position.set(-2.5, 24.2, 0.6);
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(5.5, 30, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x05ffa1, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  beam.position.y = 16;
  libertyStatue.add(ped, robe, head, arm, libertyFlame, beam);
  libertyStatue.position.set(24, -1, -96);
  bayshoreGroup.add(libertyStatue);
})();

// お台場主役③：左側オープン海域・浮島の実物大ネオン・メカスタチュー（アップライト付き）
export const mechaStatue = new THREE.Group();
export const mechaPsychoMats = [];
(() => {
  const island = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 2.2, 16), sharedMat.concrete);
  island.position.y = -2.2;
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6eefc, roughness: 0.25, metalness: 0.55 });
  const psychoMat = makeHDRNeonMat(0xff4fc6, 2.1);
  mechaPsychoMats.push(psychoMat);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(2.3, 10, 2.6), whiteMat); legL.position.set(-2.4, 4, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(2.3, 10, 2.6), whiteMat); legR.position.set(2.4, 4, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.5, 4.2), whiteMat); torso.position.set(0, 12.5, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 4.5), psychoMat); chest.position.set(0, 13.5, 0);
  const shL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 3.6), whiteMat); shL.position.set(-4.8, 14.8, 0);
  const shR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 3.6), whiteMat); shR.position.set(4.8, 14.8, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.6), whiteMat); head.position.set(0, 17.8, 0);
  const vFinL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.25), sharedMat.neonAmber);
  vFinL.position.set(-1.3, 19.3, 1.3); vFinL.rotation.z = 0.45;
  const vFinR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.25), sharedMat.neonAmber);
  vFinR.position.set(1.3, 19.3, 1.3); vFinR.rotation.z = -0.45;
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(8, 38, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x01cdfe, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  beam.position.y = 18;
  mechaStatue.add(island, legL, legR, torso, chest, shL, shR, head, vFinL, vFinR, beam);
  mechaStatue.rotation.y = 0.48;
  mechaStatue.position.set(-34, 0, -165);
  bayshoreGroup.add(mechaStatue);
})();

// お台場遠景：大観覧車（左オープン海上にそびえる・Instancedスポーク＆ゴンドラ）
export const ferrisWheel = new THREE.Group();
export const ferrisRotor = new THREE.Group();
(() => {
  const legMat = sharedMat.silverMetal;
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg1.position.set(-9, 18, 0); leg1.rotation.z = -0.24;
  const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg2.position.set(9, 18, 0); leg2.rotation.z = 0.24;
  ferrisWheel.add(leg1, leg2);

  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(28, 0.55, 10, 48), sharedMat.neonPink);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(22, 0.35, 8, 40), sharedMat.neonCyan);
  ferrisRotor.add(rimOuter, rimInner);

  const spokeCount = 24;
  const spokeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 56, 0.24), sharedMat.neonWhite, spokeCount / 2);
  const gondolaInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 2.3, 2.1), sharedMat.neonAmber, spokeCount);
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
  tower.position.set(58, -4, -365);
  bayshoreGroup.add(tower);
})();

// 東京湾ナイトクルーズ船＆屋形船（左側オープン海域を航行）
export const bayBoats = [];
for (let i = 0; i < 4; i++) {
  const isYakatabune = i % 2 === 0;
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(isYakatabune ? 4.2 : 6.5, 1.6, isYakatabune ? 12 : 24),
    sharedMat.concrete
  );
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(isYakatabune ? 3.5 : 5.2, isYakatabune ? 2.1 : 3.8, isYakatabune ? 8.5 : 16),
    isYakatabune ? sharedMat.neonAmber : sharedMat.neonCyan
  );
  cabin.position.y = isYakatabune ? 1.7 : 2.5;
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(isYakatabune ? 4.4 : 6.7, 0.3, isYakatabune ? 11.5 : 22),
    isYakatabune ? sharedMat.neonRed : sharedMat.neonPink
  );
  trim.position.y = 0.6;
  boat.add(hull, cabin, trim);
  boat.position.set(-28 - i * 16, -2.5, -60 - i * 95);
  boat.userData = { speed: (isYakatabune ? 3.5 : 6.5) * (i % 2 === 0 ? 1 : -1) };
  bayshoreGroup.add(boat);
  bayBoats.push(boat);
}

// 湾岸お台場アニメーション更新
export function updateBayshore(dt, elapsed, dz) {
  for (let i = 0; i < bayshoreGantries.length; i++) wrapZ(bayshoreGantries[i], dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
  for (let i = 0; i < bridges.length; i++) wrapZ(bridges[i], dz, CONFIG.LOOP_DEPTH, 56);
  for (let i = 0; i < bayshoreBuildings.length; i++) wrapZ(bayshoreBuildings[i], dz, CONFIG.LOOP_DEPTH, 55);
  wrapZ(fujiBuilding, dz, CONFIG.LOOP_DEPTH, 65);
  wrapZ(libertyStatue, dz, CONFIG.LOOP_DEPTH, 55);
  wrapZ(mechaStatue, dz, CONFIG.LOOP_DEPTH, 60);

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
    b.position.y = -2.5 + Math.sin(elapsed * 2 + i) * 0.22;
    if (b.position.z > 65) b.position.z = -410;
    if (b.position.z < -430) b.position.z = 55;
  }
}
