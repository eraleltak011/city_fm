// =========================================================================
// 新宿（Shinjuku）:
// 歩道・点字ブロック・信号・歩行者＆傘・ゴジラ広場・3Dビジョン・都庁
// =========================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import {
  sharedMat,
  createSignTexture,
  shinjukuShopMats,
  officeTowerMats,
  signalMats,
  makeHDRNeonMat,
  aviationBeaconMat,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from './materials.js';
import { state } from './state.js';
import { shinjukuSectionAt, placeInShinjuku, wrapShinjuku, SHINJUKU_SECTIONS } from './shinjukuSections.js';
import { shinjukuLandmarks, updateShinjukuLandmarks } from './shinjukuLandmarks.js';
import { scene } from './graphics.js';

export const shinjukuGroup = new THREE.Group();
shinjukuGroup.visible = false;
scene.add(shinjukuGroup);
shinjukuGroup.add(shinjukuLandmarks);

function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  if (obj.userData.streetZ === undefined) obj.userData.streetZ = obj.position.z;
  // 距離から復元するためエリア再入場時も街区と交差点が同期する。
  obj.position.z = frontLimit - ((frontLimit - obj.userData.streetZ - state.lapDistance) % span + span) % span;
}

// 歩道テクスチャ＆マテリアル
export const sidewalkTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#25263a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  // 黄色い点字ブロック帯
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(42, 0, 22, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 56);
  return t;
})();
export const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.55, metalness: 0.18 });

// 新宿市街地ベースグラウンド（都市基盤アスファルト・暗渠地盤で隙間や水面露出を完全防止、道路と完全同期するZ96分割）
export const shinjukuGround = new THREE.Mesh(
  new THREE.PlaneGeometry(360, 580, 1, 96),
  new THREE.MeshStandardMaterial({ color: 0x0c0b16, roughness: 0.85, metalness: 0.15 })
);
shinjukuGround.rotation.x = -Math.PI / 2;
shinjukuGround.position.set(0, -0.15, -240);
shinjukuGroup.add(shinjukuGround);

// 新宿・街区歩道＆縁石＆ガードレール（交差点4箇所 z=-30, -150, -270, -390 に完全に合わせた4街区独立グループ、Z16分割でカーブ完全追従）
export const shinjukuSidewalkBlocks = [];
const blockCenters = [-90, -210, -330, -450];
const blockLen = 96.0;

blockCenters.forEach(cz => {
  const bg = new THREE.Group();
  bg.position.z = cz;

  [-1, 1].forEach(side => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, blockLen, 1, 1, 16), sidewalkMat);
    walk.position.set(side * 13.4, 0.14, 0);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, blockLen, 1, 1, 16), sharedMat.concrete);
    curb.position.set(side * 9.85, 0.16, 0);
    bg.add(walk, curb);

    // ガードレールパイプ2段
    [0.58, 0.96].forEach(py => {
      const pipe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, blockLen, 1, 1, 16), sharedMat.silverMetal);
      pipe.position.set(side * 10.15, py, 0);
      bg.add(pipe);
    });

    // ガードレール支柱（8m間隔）
    for (let pz = -blockLen / 2 + 2; pz <= blockLen / 2 - 2; pz += 8) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), sharedMat.silverMetal);
      post.position.set(side * 10.15, 0.48, pz);
      bg.add(post);
    }
  });

  shinjukuGroup.add(bg);
  shinjukuSidewalkBlocks.push(bg);
});

// 新宿交差点マテリアル＆ヘルパー
const crossRoadMat = new THREE.MeshStandardMaterial({
  color: 0x222336, // 洗練された濃色アスファルト（本線0x141322との明瞭なコントラスト・質感改善）
  roughness: 0.38,
  metalness: 0.22
});
const crossCenterLineMat = makeHDRNeonMat(0xff9c38, 1.4);
const mailboxMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.35, metalness: 0.4 });
const phoneBoothMat = new THREE.MeshStandardMaterial({ color: 0x196f3d, roughness: 0.35, metalness: 0.45 });
const phoneMat = makeHDRNeonMat(0x05ffa1, 2.2);

function createMailbox() {
  const mg = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.45), mailboxMat);
  box.position.y = 0.58;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), sharedMat.concrete);
  slot.position.set(0, 0.88, 0.23);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.35, 8), sharedMat.concrete);
  base.position.y = 0.18;
  mg.add(box, slot, base);
  return mg;
}

function createPhoneBooth() {
  const pg = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.3, 1.05), phoneBoothMat);
  frame.position.y = 1.15;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.85, 1.08), sharedMat.darkGlass);
  glass.position.y = 1.15;
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.25), phoneMat);
  phone.position.set(0, 1.18, 0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.15), phoneBoothMat);
  roof.position.y = 2.36;
  pg.add(frame, glass, phone, roof);
  return pg;
}

function createPedSignal() {
  const sg = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.68, 0.24), sharedMat.steel);
  const pedR = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), signalMats.red);
  pedR.position.set(0, 0.16, 0.13);
  const pedG = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), signalMats.off);
  pedG.position.set(0, -0.16, 0.13);
  sg.add(box, pedR, pedG);
  return { sg, pedR, pedG };
}

// 新宿交差点（交差道路開口＆側道アスファルト・側道歩道・街灯・横断歩道・3灯＆歩行者信号機・郵便ポスト・電話ボックス・青看板）
export const shinjukuIntersections = [];
const districtSignMats = SHINJUKU_SECTIONS.map(section => new THREE.MeshBasicMaterial({
  map: createSignTexture(section.name, '#0c3f8a', '#ffffff', '#ffffff', false),
  side: THREE.DoubleSide, toneMapped: false
}));
for (let i = 0; i < 4; i++) {
  const g = new THREE.Group();

  // 1. 左右に大きく開口して遠景へ抜ける交差道路アスファルト（本線道路上は空け、左右各幅38m × 奥行20.0mに配置）
  [-29, 29].forEach(cx => {
    const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(38, 20.0), crossRoadMat);
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.position.set(cx, 0.012, 0);
    g.add(crossRoad);
  });

  // 交差道路の中央線（オレンジダブルライン）
  [-30, 30].forEach(cx => {
    const cLine = new THREE.Mesh(new THREE.PlaneGeometry(36, 0.24), crossCenterLineMat);
    cLine.rotation.x = -Math.PI / 2;
    cLine.position.set(cx, 0.032, 0);
    g.add(cLine);
  });

  // 交差道路の両サイド歩道（街並みの奥へと続く歩道ブロック）
  [-32, 32].forEach(cx => {
    [-11.5, 11.5].forEach(cz => {
      const sideWalk = new THREE.Mesh(new THREE.BoxGeometry(32, 0.34, 3.0), sidewalkMat);
      sideWalk.position.set(cx, 0.14, cz);
      g.add(sideWalk);
    });
  });

  // 交差道路の街灯（左右の路地を照らすネオン街灯）
  [-24, -38, 24, 38].forEach(lx => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.8, 6), sharedMat.steel);
    pole.position.set(lx, 2.9, -9.0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.35), lx < 0 ? sharedMat.neonCyan : sharedMat.neonAmber);
    head.position.set(lx, 5.7, -9.0);
    g.add(pole, head);
  });

  // 交差道路の停止線（左右車線）
  const stopLineL = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 6.2), sharedMat.neonWhite);
  stopLineL.rotation.x = -Math.PI / 2;
  stopLineL.position.set(-10.2, 0.035, -4.2);
  const stopLineR = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 6.2), sharedMat.neonWhite);
  stopLineR.rotation.x = -Math.PI / 2;
  stopLineR.position.set(10.2, 0.035, 4.2);
  g.add(stopLineL, stopLineR);

  // 左右交差道路の横断歩道ゼブラ
  [-11.0, 11.0].forEach(cx => {
    for (let z = -6.4; z <= 6.4; z += 1.8) {
      const sb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.85), sharedMat.neonWhite);
      sb.rotation.x = -Math.PI / 2;
      sb.position.set(cx, 0.034, z);
      g.add(sb);
    }
  });

  // 交差点の4隅の角丸縁石（コーナーブロック）
  [
    [-9.85, -10.0], [-9.85, 10.0], [9.85, -10.0], [9.85, 10.0]
  ].forEach(([cx, cz]) => {
    const curbCorner = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.48), sharedMat.concrete);
    curbCorner.position.set(cx, 0.16, cz);
    g.add(curbCorner);
  });

  // 2. 本線横断歩道ゼブラ
  for (let x = -7.5; x <= 7.5; x += 2.15) {
    const zBar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.6), sharedMat.neonWhite);
    zBar.rotation.x = -Math.PI / 2;
    zBar.position.set(x, 0.04, 0);
    g.add(zBar);
  }

  // 3. 信号柱＆車両用3灯ランプ＆歩行者用信号
  const lights = [];
  const pedLights = [];
  [-1, 1].forEach(s => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.8, 8), sharedMat.steel);
    pole.position.set(s * 10.2, 3.4, -3.2);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.16), sharedMat.steel);
    arm.position.set(s * 7.6, 6.2, -3.2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 0.45), sharedMat.concrete);
    box.position.set(s * 5.6, 6.2, -3.2);
    const lG = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.green); lG.position.set(s * 5.6 - 0.55, 6.2, -2.95);
    const lY = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.off); lY.position.set(s * 5.6, 6.2, -2.95);
    const lR = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), signalMats.off); lR.position.set(s * 5.6 + 0.55, 6.2, -2.95);
    g.add(pole, arm, box, lG, lY, lR);
    lights.push({ lG, lY, lR });

    // 歩行者用縦型信号機
    const ped = createPedSignal();
    ped.sg.position.set(s * 10.2, 2.5, -3.2);
    ped.sg.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(ped.sg);
    pedLights.push(ped);

    // 街路樹
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.8, 6), sharedMat.concrete);
    trunk.position.set(s * 11.2, 1.4, 7.5);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 0), new THREE.MeshStandardMaterial({ color: 0x165e46, roughness: 0.8 }));
    foliage.position.set(s * 11.2, 3.6, 7.5);
    g.add(trunk, foliage);
  });

  // 4. 80s角地ストリートファニチャー（郵便ポスト＆緑の公衆電話ボックス）
  const mb = createMailbox();
  mb.position.set(-10.5, 0.16, -9.0);
  const pb = createPhoneBooth();
  pb.position.set(10.5, 0.16, -9.0);
  g.add(mb, pb);

  // 5. 交差点名青看板（スチール裏面フレーム付きで全角度対応）
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(5.7, 1.3, 0.12), sharedMat.steel);
  signBack.position.set(5.6, 7.15, -3.16);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.25), districtSignMats[0]);
  sign.position.set(5.6, 7.15, -3.09);
  g.add(signBack, sign);

  g.position.z = -i * 120 - 30;
  g.userData = { lights, pedLights, phaseOffset: i * 2.5, districtSign: sign };
  shinjukuGroup.add(g);
  shinjukuIntersections.push(g);
}

// 歌舞伎町ネオンアーチ
export const kabukiArch = new THREE.Group();
(() => {
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pL.position.set(-10.2, 4.9, 0);
  const pR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.8, 0.7), sharedMat.neonRed); pR.position.set(10.2, 4.9, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2.2, 0.8), sharedMat.neonRed); top.position.set(0, 9.2, 0);
  const archTex = createSignTexture('新宿・歌舞伎町', '#b80f32', '#ffffff', '#ffdd55', false);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.0), new THREE.MeshBasicMaterial({ map: archTex, side: THREE.DoubleSide, toneMapped: false }));
  board.position.set(0, 9.2, 0.45);
  kabukiArch.add(pL, pR, top, board);
  kabukiArch.position.z = -79;
  shinjukuGroup.add(kabukiArch);
})();

// 新宿・歩道の歩行者たち（80sスタイリッシュモデリング＆Rain傘連動）
export const pedestrians = [];
const pedSkinMat = new THREE.MeshStandardMaterial({ color: 0xf4d3bf, roughness: 0.65 });
const pedHairMat = new THREE.MeshStandardMaterial({ color: 0x181420, roughness: 0.85 });
const pedPantMat = new THREE.MeshStandardMaterial({ color: 0x1c2438, roughness: 0.7 });
const pedShoeMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.5 });
const pedCoatMats = [
  new THREE.MeshStandardMaterial({ color: 0xc89e6e, roughness: 0.6 }), // キャメルトレンチ
  new THREE.MeshStandardMaterial({ color: 0xff2a75, roughness: 0.55 }), // マゼンタボディコン
  new THREE.MeshStandardMaterial({ color: 0x00d2d3, roughness: 0.55 }), // ターコイズジャケット
  new THREE.MeshStandardMaterial({ color: 0x845ec2, roughness: 0.6 }), // パープルジャケット
  new THREE.MeshStandardMaterial({ color: 0x2d3436, roughness: 0.65 }), // ブラックモードコート
  new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6 }) // アンバーゴールド
];

for (let i = 0; i < 24; i++) {
  const p = new THREE.Group();
  const side = i % 2 === 0 ? -1 : 1;
  const dir = i % 3 === 0 ? 1 : -1;
  const coatMat = pedCoatMats[i % pedCoatMats.length];

  // 1. 頭部（顔＋80sボリュームヘア＋サングラス）
  const headGroup = new THREE.Group();
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.22), pedSkinMat);
  face.position.y = 1.54;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.26), pedHairMat);
  hair.position.set(0, 1.64, -0.02);
  headGroup.add(face, hair);
  if (i % 2 === 0) {
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.06), sharedMat.darkGlass);
    glasses.position.set(0, 1.55, 0.11);
    headGroup.add(glasses);
  }
  p.add(headGroup);

  // 2. 胴体（80sパワーショルダーコート/ジャケット）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.28), coatMat);
  torso.position.y = 1.10;
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.30, 0.25), pedPantMat);
  waist.position.y = 0.78;
  p.add(torso, waist);

  // 3. 左右の脚（股関節ピボットで歩行スイング）
  const legL = new THREE.Group();
  legL.position.set(-0.12, 0.65, 0);
  const legMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.15), pedPantMat);
  legMeshL.position.y = -0.31;
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), pedShoeMat);
  shoeL.position.set(0, -0.62, 0.04);
  legL.add(legMeshL, shoeL);

  const legR = new THREE.Group();
  legR.position.set(0.12, 0.65, 0);
  const legMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.15), pedPantMat);
  legMeshR.position.y = -0.31;
  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), pedShoeMat);
  shoeR.position.set(0, -0.62, 0.04);
  legR.add(legMeshR, shoeR);
  p.add(legL, legR);

  // 4. 左右の腕（肩ピボットで歩行スイング＋アタッシュケース）
  const armL = new THREE.Group();
  armL.position.set(-0.32, 1.30, 0);
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.13), coatMat);
  armMeshL.position.y = -0.24;
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), pedSkinMat);
  handL.position.y = -0.52;
  armL.add(armMeshL, handL);

  const armR = new THREE.Group();
  armR.position.set(0.32, 1.30, 0);
  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.13), coatMat);
  armMeshR.position.y = -0.24;
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), pedSkinMat);
  handR.position.y = -0.52;
  armR.add(armMeshR, handR);

  if (i % 3 !== 1) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.32), sharedMat.steel);
    bag.position.set(0.05, -0.60, 0.02);
    armR.add(bag);
  }
  p.add(armL, armR);

  // 5. 傘（Rain時のみ表示）
  const umbrella = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.92, 0.44, 10),
    makeHDRNeonMat(pedCoatMats[(i + 2) % pedCoatMats.length].color.getHex(), 1.25)
  );
  canopy.position.y = 2.22;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 6), sharedMat.silverMetal);
  handle.position.y = 1.75;
  umbrella.add(canopy, handle);
  umbrella.position.set(0.25, 0, 0.12);
  umbrella.visible = false;
  p.add(umbrella);

  // 向き（進行方向に向ける）
  p.rotation.y = dir > 0 ? Math.PI : 0;
  p.position.set(side * (12.2 + (i % 3) * 1.45), 0.28, -i * 19 - 5);

  p.userData = {
    dir,
    walkSpeed: 1.8 + (i % 4) * 0.55,
    phase: Math.random() * Math.PI * 2,
    umbrella,
    legL,
    legR,
    armL,
    armR
  };
  shinjukuGroup.add(p);
  pedestrians.push(p);
}

// 新宿商業雑居ビルの屋上機器＆構造体（マージ結合用リストに登録）
function buildCommercialRooftop(g, roofW, roofD, roofY, side, concGeos, steelGeos) {
  // 1. 屋上床面＆パラペット4辺＆天端笠木（コンクリートジオメトリリストに追加）
  const parH = 0.75;
  const parThick = 0.3;
  addBoxToGeoList(concGeos, roofW - 0.2, 0.22, roofD - 0.2, 0, roofY + 0.11, 0);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, roofD / 2 - parThick / 2);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, -roofD / 2 + parThick / 2);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, -roofW / 2 + parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, roofW / 2 - parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, roofW + 0.12, 0.1, roofD + 0.12, 0, roofY + parH + 0.05, 0);

  // 2. 小型給水タンク架台＆室外機＆ダクト（スチールジオメトリリストに追加）
  const standX = -side * roofW * 0.22;
  const standZ = -roofD * 0.2;
  addBoxToGeoList(steelGeos, 1.5, 0.8, 1.5, standX, roofY + 0.4, standZ);
  for (let k = 0; k < 2; k++) {
    addBoxToGeoList(steelGeos, 1.3, 0.9, 0.8, side * (roofW * 0.15 + k * 1.5), roofY + 0.45, roofD * 0.15);
  }
  addBoxToGeoList(steelGeos, 1.1, 1.4, 1.1, side * roofW * 0.18, roofY + 0.7, -roofD * 0.22);

  // 独立パーツ（給水タンク円筒、避雷針）
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 10), sharedMat.tankSteel);
  tank.position.set(standX, roofY + 1.6, standZ);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.2, 6), sharedMat.silverMetal);
  rod.position.set(standX, roofY + 2.4 + 1.6, standZ);
  g.add(tank, rod);
}

// 新宿・手前商業雑居ビル＆中景オフィスビル（交差点4箇所を完全に避ける4街区・スロット配置＆マージ最適化）
export const shinjukuBuildings = [];

// 80年代新宿雑居ビル・多彩なネオン袖看板カタログ＆ネオンカラーパレット
const shinjukuSignCatalog = [
  { text: '深夜営業', sub: '24h OPEN' },
  { text: 'カラオケ', sub: 'LASER' },
  { text: '新宿一番街', sub: 'KABUKI' },
  { text: '純喫茶89', sub: 'COFFEE' },
  { text: 'BAR夢幻', sub: 'NIGHT' },
  { text: 'スナック恋', sub: 'LOUNGE' },
  { text: '麻雀新宿', sub: 'CLUB' },
  { text: 'サウナ89', sub: '24 HOURS' },
  { text: '酒処深夜', sub: 'MIDNIGHT' },
  { text: 'カセット堂', sub: 'AUDIO' },
  { text: '居酒屋錦', sub: 'IZAKAYA' },
  { text: 'DISCO渚', sub: 'DANCE' }
];

const signColorPalettes = [
  // 0: ネオンピンク（歌舞伎町の艶やかな夜）
  { border: '#ff2a8d', text: '#ffffff', bg: '#180414', sub: '#ff71ce', inner: '#ff80bf' },
  // 1: エレクトリックアンバー／ゴールド（「深夜営業」「酒処」「純喫茶」に最高）
  { border: '#ffb300', text: '#fff6cc', bg: '#1c1002', sub: '#ffd54f', inner: '#ffe082' },
  // 2: サイバーシアン／アクア（クールなBAR・カラオケ）
  { border: '#00e5ff', text: '#e6ffff', bg: '#021220', sub: '#80d8ff', inner: '#b3f5ff' },
  // 3: エメラルドグリーン／ライム（サウナ・麻雀・レトロビル）
  { border: '#00e676', text: '#f0fff4', bg: '#02180c', sub: '#69f0ae', inner: '#b9f6ca' },
  // 4: ディープバイオレット／パープル（スナック・ラウンジ）
  { border: '#d500f9', text: '#fce4ec', bg: '#180220', sub: '#ea80fc', inner: '#f3e5f5' },
  // 5: クリムゾンレッド（赤提灯・新宿一番街・居酒屋）
  { border: '#ff1744', text: '#fff0f0', bg: '#200206', sub: '#ff8a80', inner: '#ffcdd2' },
  // 6: ネオンオレンジ（24h深夜営業）
  { border: '#ff6d00', text: '#fffde7', bg: '#1a0902', sub: '#ffab40', inner: '#ffe0b2' },
  // 7: ネオンブルー＆イエローツートン
  { border: '#2979ff', text: '#ffff8d', bg: '#060b24', sub: '#ffea00', inner: '#82b1ff' }
];

const bCenters = [-90, -210, -330, -450];
const bOffsets = [-32, -11, 11, 32];

for (let b = 0; b < 4; b++) {
  for (let s = 0; s < 4; s++) {
    const i = b * 4 + s;
    const z = bCenters[b] + bOffsets[s];

    [-1, 1].forEach(side => {
      // 左側ゴジラ専用広場（Block 1, side -1, s = 1〜2）は視界を開放
      if (side === -1 && b === 1 && (s === 1 || s === 2)) return;
      // 右側3Dビジョン広場（Block 0, side 1, s = 1）も開放
      if (side === 1 && b === 0 && s === 1) return;

      // 手前雑居ビル（1F奥まりピロティ＋ピロティ柱3本＋上下窓分離＋ジオメトリマージ）
      const fg = new THREE.Group();
      const fw = 10 + (i % 3) * 2.5;
      const fh = 12 + ((i * 5 + (side > 0 ? 3 : 0)) % 10);
      const fd = 13;
      const sMat = shinjukuShopMats[(i + (side > 0 ? 1 : 0)) % shinjukuShopMats.length];
      const neonTrimCol = side === -1 ? sharedMat.neonPink : sharedMat.neonCyan;

      // ジオメトリ結合用リスト（コンクリート構造体とスチールパーツをマージしてDraw call圧縮）
      const concGeos = [];
      const steelGeos = [];

      // 1. 低層階（1F奥まり店舗 ＋ 道路側ピロティ柱）
      const podH = Math.min(5.2, fh * 0.42);
      const insetDepth = 1.15; // 道路からの奥まり量
      const shopW = fw - insetDepth;
      const shopD = fd - 0.4;
      // 奥まった店舗メッシュ
      const shopMesh = new THREE.Mesh(new THREE.BoxGeometry(shopW, podH, shopD), sMat);
      shopMesh.position.set(side * (insetDepth / 2), podH / 2, 0);
      fg.add(shopMesh);

      // 道路沿いピロティ柱（3本）＆上部ビーム梁（コンクリート）
      const colSize = 0.48;
      const roadEdgeX = -side * (fw / 2 - colSize / 2);
      [-fd * 0.38, 0, fd * 0.38].forEach(pz => {
        addBoxToGeoList(concGeos, colSize, podH, colSize, roadEdgeX, podH / 2, pz);
      });
      // ピロティ上部の梁（ビーム）
      addBoxToGeoList(concGeos, colSize * 1.2, 0.5, fd, roadEdgeX, podH - 0.25, 0);

      // 道路側エントランス庇（キャノピー）＆奥まり店舗の温かいエントランス照明
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, fd * 0.6), sharedMat.silverMetal);
      canopy.position.set(roadEdgeX - side * 0.3, podH, 0);
      const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, fd * 0.55), sharedMat.neonAmber);
      canopyGlow.position.set(roadEdgeX - side * 0.25, podH - 0.18, 0);
      fg.add(canopy, canopyGlow);

      // 2. 2F〜上階テナント本体（道路沿いまで出てくるどっしりした構え）
      const bodyH = fh - podH;
      const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(fw, bodyH, fd), sMat);
      bodyMesh.position.set(0, podH + bodyH / 2, 0);
      fg.add(bodyMesh);

      // 3. 屋根部ネオントリム
      const neonRoof = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.3, 0.4, fd + 0.3), neonTrimCol);
      neonRoof.position.set(0, fh + 0.2, 0);
      fg.add(neonRoof);

      // 4. 屋上ディテール（パラペット・設備をジオメトリリストに追加）
      buildCommercialRooftop(fg, fw, fd, fh + 0.4, side, concGeos, steelGeos);

      // Street-facing mullions and floor rails give the shopfront a real facade profile.
      const facadeX = -side * (fw / 2 + 0.045);
      const facadeFloors = Math.max(2, Math.floor(bodyH / 3.1));
      for (let floor = 1; floor < facadeFloors; floor++) {
        const y = podH + (bodyH / facadeFloors) * floor;
        addBoxToGeoList(steelGeos, 0.09, 0.08, fd * 0.96, facadeX, y, 0);
      }
      for (let mullion = -2; mullion <= 2; mullion++) {
        addBoxToGeoList(steelGeos, 0.08, bodyH * 0.96, 0.1, facadeX, podH + bodyH / 2, mullion * fd * 0.19);
      }

      // 看板支持アーム（スチールアーム・ブラケット）をマージ対象steelGeosに追加してDraw call圧縮
      const bSeed = (i * 7 + (side > 0 ? 13 : 5)) % 97;
      const wallEdgeX = -side * (fw / 2);
      const signArmDist = 1.15; // 壁面からの突出距離
      const signPosX = wallEdgeX - side * signArmDist;

      // 決定論的パラメータ決定（位置・色・サイズを多彩にばらつかせる）
      // メイン看板
      const signIdx1 = (bSeed + (side > 0 ? 5 : 0)) % shinjukuSignCatalog.length;
      const palIdx1 = (bSeed * 3 + (side > 0 ? 2 : 0)) % signColorPalettes.length;
      const signItem1 = shinjukuSignCatalog[signIdx1];
      const pal1 = signColorPalettes[palIdx1];

      // 看板サイズバリエーション（幅1.8〜2.3, 高さ5.4〜7.5）
      const signW1 = 1.8 + (bSeed % 3) * 0.22;
      const signH1 = 5.4 + ((bSeed * 5) % 4) * 0.65;

      // 前後オフセットZ（中央固定を廃止し、ビル奥行きfd=13内で -3.6m 〜 +3.6m にばらつく）
      const signZ1 = (((bSeed * 11) % 7) - 3) * 1.15;

      // 高さY（ビル高さfhおよびpodHに応じて2階〜4階付近にばらつく）
      const availSignH1 = Math.max(2, fh - podH - signH1 - 0.8);
      const signY1 = podH + 0.6 + (((bSeed * 17) % 10) / 10) * availSignH1 + signH1 / 2;

      // 壁面支持スチールブラケット（上下アームパイプ）をsteelGeosに追加
      [signY1 - signH1 * 0.36, signY1 + signH1 * 0.36].forEach(armY => {
        addBoxToGeoList(steelGeos, signArmDist + 0.2, 0.08, 0.08, wallEdgeX - side * (signArmDist / 2), armY, signZ1);
      });
      // 斜め補強ブレース
      addBoxToGeoList(steelGeos, signArmDist * 1.05, 0.06, 0.06, wallEdgeX - side * (signArmDist / 2), signY1, signZ1);

      // 看板テクスチャとメッシュ
      const sTex1 = createSignTexture(signItem1.text, pal1.bg, pal1.text, pal1.border, true, {
        subText: signItem1.sub,
        innerBorder: pal1.inner
      });
      const signMesh1 = new THREE.Mesh(
        new THREE.PlaneGeometry(signW1, signH1),
        new THREE.MeshBasicMaterial({ map: sTex1, side: THREE.DoubleSide, toneMapped: false })
      );
      signMesh1.position.set(signPosX, signY1, signZ1);
      fg.add(signMesh1);

      // 一部のビル（約40%）には、2連の段違い袖看板を配置！（新宿のリアルな雑居ビル感）
      if (bSeed % 5 < 2 && fh >= 15) {
        const signIdx2 = (signIdx1 + 6) % shinjukuSignCatalog.length;
        const palIdx2 = (palIdx1 + 3) % signColorPalettes.length;
        const signItem2 = shinjukuSignCatalog[signIdx2];
        const pal2 = signColorPalettes[palIdx2];
        const signW2 = 1.6 + (bSeed % 2) * 0.2;
        const signH2 = 4.2 + (bSeed % 3) * 0.5;
        // メイン看板と反対側またはずれた位置
        const signZ2 = signZ1 > 0 ? signZ1 - 4.5 : signZ1 + 4.5;
        const signY2 = signY1 > (fh * 0.55) ? signY1 - 4.2 : signY1 + 3.8;

        [signY2 - signH2 * 0.36, signY2 + signH2 * 0.36].forEach(armY => {
          addBoxToGeoList(steelGeos, signArmDist + 0.2, 0.08, 0.08, wallEdgeX - side * (signArmDist / 2), armY, signZ2);
        });
        const sTex2 = createSignTexture(signItem2.text, pal2.bg, pal2.text, pal2.border, true, {
          subText: signItem2.sub,
          innerBorder: pal2.inner
        });
        const signMesh2 = new THREE.Mesh(
          new THREE.PlaneGeometry(signW2, signH2),
          new THREE.MeshBasicMaterial({ map: sTex2, side: THREE.DoubleSide, toneMapped: false })
        );
        signMesh2.position.set(signPosX, signY2, signZ2);
        fg.add(signMesh2);
      }

      // 5. コンクリート構造体＆スチールパーツを一括マージしてメッシュ化！
      const mergedConc = mergeGeos(concGeos);
      if (mergedConc) fg.add(new THREE.Mesh(mergedConc, sharedMat.concrete));
      const mergedSteel = mergeGeos(steelGeos);
      if (mergedSteel) fg.add(new THREE.Mesh(mergedSteel, sharedMat.hvacBox));

      // 6. 80s巨大ルーフトップ広告看板（マージ最適化済み）
      if ((i === 1 && side === 1) || (i === 5 && side === -1) || (i === 11 && side === 1) || (i === 13 && side === -1)) {
        const adIdx = (i + (side > 0 ? 1 : 2)) % 5;
        const billboard = buildRooftopBillboard(Math.min(fw * 0.88, 10), 4.8, adIdx, side > 0 ? -Math.PI / 2 + 0.2 : Math.PI / 2 - 0.2);
        billboard.position.set(0, fh + 0.4, 0);
        fg.add(billboard);
      }

      fg.position.set(side * (17.2 + fw / 2), 0, z);
      shinjukuGroup.add(fg);
      fg.userData.commercial = true;
      shinjukuBuildings.push(fg);

      // 中景オフィスビル（街区あたり2棟、交差点を完全に避けて配置）
      if (s === 0 || s === 2) {
        if (side === -1 && b === 1 && s === 2) return;
        const bg = new THREE.Group();
        const bw = 15, bh = 26 + (i % 4) * 4.5, bd = 16;
        const oMat = officeTowerMats[i % officeTowerMats.length];
        const officeConcGeos = [];
        const officeFrameGeos = [];

        // 1. 基壇部ポディウム
        const bPodH = 6.0;
        const bPodW = bw * 1.14;
        const bPodD = bd * 1.12;
        addBoxToGeoList(officeConcGeos, bPodW, bPodH, bPodD, 0, bPodH / 2, 0);

        // 2. メインタワー
        const bMidH = (bh - bPodH) * 0.68;
        const bMidMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bMidH, bd), oMat);
        bMidMesh.position.y = bPodH + bMidH / 2;
        const bMidTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 0.4, bd + 0.35), sharedMat.neonCyan);
        bMidTrim.position.y = bPodH + bMidH;
        bg.add(bMidMesh, bMidTrim);

        // 3. 上層ステップバック
        const bTopH = (bh - bPodH) * 0.32;
        const bTopW = bw * 0.82;
        const bTopD = bd * 0.82;
        const bTopMesh = new THREE.Mesh(new THREE.BoxGeometry(bTopW, bTopH, bTopD), oMat);
        bTopMesh.position.y = bPodH + bMidH + bTopH / 2;
        const bTopTrim = new THREE.Mesh(new THREE.BoxGeometry(bTopW + 0.35, 0.4, bTopD + 0.35), sharedMat.neonPink);
        bTopTrim.position.y = bPodH + bMidH + bTopH;
        bg.add(bTopMesh, bTopTrim);

        // 4. 道路側窓面の垂直マリオン柱（縦リブフィン・80s高層ビルの陰影）
        const finSpacing = 1.8;
        const finCount = Math.floor(bd / finSpacing);
        const finX = -side * (bw / 2 + 0.14);
        for (let f = 0; f < finCount; f++) {
          const fz = -bd / 2 + 1.0 + f * finSpacing;
          addBoxToGeoList(officeFrameGeos, 0.18, bMidH + bTopH, 0.12, finX, bPodH + (bMidH + bTopH) / 2, fz);
        }
        const floorCount = Math.floor((bMidH + bTopH) / 3.4);
        for (let floor = 1; floor < floorCount; floor++) {
          const y = bPodH + ((bMidH + bTopH) / floorCount) * floor;
          addBoxToGeoList(officeFrameGeos, bw * 0.94, 0.075, 0.10, -side * (bw / 2 + 0.06), y, 0, 0, Math.PI / 2, 0);
        }

        // 5. 屋上設備（機械室・パラペット）をジオメトリリストに追加
        const bRoofY = bPodH + bMidH + bTopH;
        addBoxToGeoList(officeConcGeos, bTopW - 0.2, 0.25, bTopD - 0.2, 0, bRoofY + 0.12, 0);
        const parH = 0.9, parThick = 0.35;
        addBoxToGeoList(officeConcGeos, bTopW, parH, parThick, 0, bRoofY + parH / 2, bTopD / 2 - parThick / 2);
        addBoxToGeoList(officeConcGeos, bTopW, parH, parThick, 0, bRoofY + parH / 2, -bTopD / 2 + parThick / 2);
        addBoxToGeoList(officeConcGeos, parThick, parH, bTopD - parThick * 2, -bTopW / 2 + parThick / 2, bRoofY + parH / 2, 0);
        addBoxToGeoList(officeConcGeos, parThick, parH, bTopD - parThick * 2, bTopW / 2 - parThick / 2, bRoofY + parH / 2, 0);
        addBoxToGeoList(officeConcGeos, bTopW + 0.15, 0.12, bTopD + 0.15, 0, bRoofY + parH + 0.06, 0);
        const phW = bTopW * 0.42, phD = bTopD * 0.42, phH = 2.8;
        addBoxToGeoList(officeConcGeos, phW, phH, phD, bTopW * 0.12, bRoofY + phH / 2, 0);

        // マージしてコンクリートメッシュ追加！
        const mergedOfficeConc = mergeGeos(officeConcGeos);
        if (mergedOfficeConc) bg.add(new THREE.Mesh(mergedOfficeConc, sharedMat.concrete));
        const mergedOfficeFrame = mergeGeos(officeFrameGeos);
        if (mergedOfficeFrame) bg.add(new THREE.Mesh(mergedOfficeFrame, sharedMat.silverMetal));

        // クーリングタワー ＆ アンテナ＋航空障害灯
        const cooling = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.0, 12), sharedMat.hvacBox);
        cooling.position.set(-bTopW * 0.24, bRoofY + 1.0, -bTopD * 0.18);
        const mastH = 5.8;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, mastH, 8), sharedMat.silverMetal);
        mast.position.set(bTopW * 0.12, bRoofY + phH + mastH / 2, 0);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
        beacon.position.set(bTopW * 0.12, bRoofY + phH + mastH + 0.22, 0);
        bg.add(cooling, mast, beacon);

        bg.position.set(side * 38, 0, z - 3);
        shinjukuGroup.add(bg);
        shinjukuBuildings.push(bg);
      }
    });
  }
}

// 新宿主役①：ゴジラ専用広場（シネマビル＋巨大ネオン怪獣＋前足爪＋鋭い牙列＋背びれチャージ＆放射熱線！）
export const godzillaPlaza = new THREE.Group();
export const godzillaSpines = [];
export let godzillaBeam = null;
export let godzillaMouthGlow = null;
(() => {
  // 1. シネマビル本体＆テラス構造
  const cinema = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), shinjukuShopMats[0]);
  cinema.position.set(0, 12, 0);

  const marqueeTex = createSignTexture('CINEMA 89 // SHINJUKU', '#1c0726', '#ffd166', '#ff3596', false);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.6), new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false }));
  marquee.position.set(12.2, 21.5, 0);
  marquee.rotation.y = Math.PI / 2;

  // テラスコンクリート＆スチール手すりジオメトリ
  const terraceConcGeos = [];
  const terraceSteelGeos = [];
  // 屋上パラペット壁（道路側・X=12）
  addBoxToGeoList(terraceConcGeos, 0.6, 1.4, 24, 12.1, 24.7, 0);
  addBoxToGeoList(terraceConcGeos, 24, 1.4, 0.6, 0, 24.7, -11.8);
  addBoxToGeoList(terraceConcGeos, 24, 1.4, 0.6, 0, 24.7, 11.8);
  // 黒いスチール手すりパイプ
  addBoxToGeoList(terraceSteelGeos, 0.08, 0.08, 23.6, 12.1, 25.7, 0);
  [-10, -5, 0, 5, 10].forEach(pz => {
    addBoxToGeoList(terraceSteelGeos, 0.08, 0.8, 0.08, 12.1, 25.3, pz);
  });

  const mergedTerraceConc = mergeGeos(terraceConcGeos);
  if (mergedTerraceConc) godzillaPlaza.add(new THREE.Mesh(mergedTerraceConc, sharedMat.concrete));
  const mergedTerraceSteel = mergeGeos(terraceSteelGeos);
  if (mergedTerraceSteel) godzillaPlaza.add(new THREE.Mesh(mergedTerraceSteel, sharedMat.silverMetal));

  // 2. ゴジラヘッド本体（迫力の怪獣骨格・皮膚・筋肉ジオメトリ）
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x222a3e,
    roughness: 0.58,
    metalness: 0.32,
    emissive: 0x091428,
    emissiveIntensity: 0.75
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.35,
    metalness: 0.85
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xf5f7ec,
    roughness: 0.3,
    metalness: 0.1,
    emissive: 0x282c20,
    emissiveIntensity: 0.3
  });

  const skinGeos = [];
  const teethGeos = [];
  const clawGeos = [];

  // 首筋＆喉元プレート（前傾してビルから身を乗り出す迫力のシルエット）
  addCylinderToGeoList(skinGeos, 4.6, 6.8, 16, 10, 0, 31, 0);
  addBoxToGeoList(skinGeos, 4.4, 9.0, 3.6, 2.6, 30.5, 0); // 喉仏・前面甲殻
  addBoxToGeoList(skinGeos, 4.0, 11.0, 4.2, -3.0, 32.2, 0); // 首背面隆起

  // 頭蓋骨本体（角ばった重厚な頭頂・後頭部）
  addBoxToGeoList(skinGeos, 8.0, 5.8, 9.8, 2.0, 40.0, 0);
  addBoxToGeoList(skinGeos, 4.8, 4.5, 8.4, -2.5, 39.6, 0); // 後頭部プレート

  // 突出した眉丘（獰猛な眼窩のひさし）
  [-1, 1].forEach(side => {
    addBoxToGeoList(skinGeos, 3.8, 1.5, 3.6, 4.4, 42.1, side * 2.8);
    // 側頭部エラ・甲殻突起
    addBoxToGeoList(skinGeos, 2.4, 2.2, 1.2, 0.8, 38.6, side * 5.2);
  });

  // マズル（上顎・先端に向かってシェイプされた鼻先＆鼻孔）
  addBoxToGeoList(skinGeos, 6.0, 3.4, 7.0, 6.4, 39.8, 0);
  addBoxToGeoList(skinGeos, 1.8, 1.3, 3.4, 9.2, 40.6, 0); // 鼻先・鼻孔ブロック

  // 下顎（大きく開口した迫力の下顎枝＆オトガイ）
  addBoxToGeoList(skinGeos, 6.4, 2.2, 6.6, 5.5, 34.6, 0);
  addBoxToGeoList(skinGeos, 2.2, 2.4, 4.8, 8.6, 35.1, 0); // オトガイ顎先
  [-1, 1].forEach(side => {
    addBoxToGeoList(skinGeos, 3.6, 4.0, 1.8, 2.0, 36.4, side * 3.8); // 顎関節
  });

  // 3. 鋭利な牙列（上下の顎にずらりと並ぶ白い牙！）
  // 上顎の牙（下向き・左右各6本）
  for (let t = 0; t < 6; t++) {
    const tx = 4.2 + t * 0.95;
    [-1, 1].forEach(side => {
      const tz = side * (3.1 - t * 0.28);
      const tooth = new THREE.ConeGeometry(0.2, 0.9, 5);
      tooth.rotateZ(Math.PI);
      tooth.translate(tx, 38.2, tz);
      teethGeos.push(tooth);
    });
  }
  // 下顎の牙（上向き・左右各5本）
  for (let t = 0; t < 5; t++) {
    const tx = 4.6 + t * 0.95;
    [-1, 1].forEach(side => {
      const tz = side * (2.8 - t * 0.26);
      const tooth = new THREE.ConeGeometry(0.2, 0.85, 5);
      tooth.translate(tx, 35.7, tz);
      teethGeos.push(tooth);
    });
  }

  // 4. 新宿東宝ビルの象徴：ビルテラスの壁をガシッと掴む巨大な前足＆鋭利な黒爪！
  [-1, 1].forEach(side => {
    const armZ = side * 6.8;
    // 前腕筋肉
    addBoxToGeoList(skinGeos, 3.8, 2.8, 3.4, 10.4, 25.6, armZ);
    // パラペットを乗り越える手首
    addBoxToGeoList(skinGeos, 2.6, 2.0, 3.8, 12.1, 25.2, armZ);
    // 3本の太い指（壁面に垂れ下がる）
    [-1.2, 0, 1.2].forEach(fz => {
      addBoxToGeoList(skinGeos, 1.2, 3.4, 0.9, 12.7, 23.4, armZ + fz);
      // 指先の鋭利な黒光りする鉤爪
      const claw = new THREE.ConeGeometry(0.38, 1.4, 5);
      claw.rotateZ(-Math.PI * 0.65);
      claw.translate(13.2, 21.6, armZ + fz);
      clawGeos.push(claw);
    });
  });

  // 結合してメッシュ生成
  const mergedSkin = mergeGeos(skinGeos);
  if (mergedSkin) godzillaPlaza.add(new THREE.Mesh(mergedSkin, skinMat));
  const mergedTeeth = mergeGeos(teethGeos);
  if (mergedTeeth) godzillaPlaza.add(new THREE.Mesh(mergedTeeth, teethMat));
  const mergedClaws = mergeGeos(clawGeos);
  if (mergedClaws) godzillaPlaza.add(new THREE.Mesh(mergedClaws, clawMat));

  // 5. 獰猛なネオンアンバーの瞳
  [-1, 1].forEach(ez => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), sharedMat.neonAmber);
    eye.position.set(6.4, 41.2, ez * 2.6);
    godzillaPlaza.add(eye);
  });

  // 口内発光球
  godzillaMouthGlow = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 10), makeHDRNeonMat(0x00e5ff, 0.2));
  godzillaMouthGlow.position.set(5.8, 37.2, 0);

  // 6. 三叉状のギザギザ背びれ列（中央メイン6枚＋左右サブ8枚、合計14枚で順次チャージ！）
  // 中央メイン背びれ
  for (let s = 0; s < 6; s++) {
    const spMat = makeHDRNeonMat(0x00d9ff, 0.45);
    const spGroup = new THREE.Group();
    // メイン突起
    const mainFin = new THREE.Mesh(new THREE.ConeGeometry(1.8 - s * 0.12, 5.8 - s * 0.45, 4), spMat);
    mainFin.rotation.z = 0.72;
    spGroup.add(mainFin);
    // 枝角状サブ突起（ゴジラ独特の炎のようなギザギザ結晶フィン）
    const subFin = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.6, 4), spMat);
    subFin.position.set(-0.8, -1.0, 0);
    subFin.rotation.z = 1.05;
    spGroup.add(subFin);

    spGroup.position.set(-4.6 - s * 0.45, 24 + s * 3.6, 0);
    godzillaPlaza.add(spGroup);
    godzillaSpines.push({ mesh: spGroup, mat: spMat });
  }
  // 左右サブ背びれ列（各4枚）
  for (let s = 0; s < 4; s++) {
    [-1, 1].forEach(side => {
      const spMat = makeHDRNeonMat(0x00bfff, 0.4);
      const subSp = new THREE.Mesh(new THREE.ConeGeometry(1.0 - s * 0.1, 3.6 - s * 0.35, 4), spMat);
      subSp.position.set(-4.0 - s * 0.4, 25 + s * 3.4, side * 2.5);
      subSp.rotation.z = 0.75;
      subSp.rotation.x = side * 0.28;
      godzillaPlaza.add(subSp);
      godzillaSpines.push({ mesh: subSp, mat: spMat });
    });
  }

  // 7. 放射熱線ビーム
  godzillaBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.8, 125, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f0ff).multiplyScalar(2.6),
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  godzillaBeam.position.set(58, 62, 0);
  godzillaBeam.rotation.z = -1.16;

  // 専用広場アップライト光柱×3本
  for (let b = -1; b <= 1; b++) {
    const pillar = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 58, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38b6ff,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    pillar.position.set(b * 6, 29, b * 4);
    godzillaPlaza.add(pillar);
  }

  godzillaPlaza.add(cinema, marquee, godzillaMouthGlow, godzillaBeam);
  godzillaPlaza.position.set(-30, 0, -210);
  shinjukuGroup.add(godzillaPlaza);
})();

// 新宿主役②：交差点角の大型曲面3Dビジョン（サングラス猫＆リアルタイムEQ連動）
export const visionCanvas = document.createElement('canvas');
visionCanvas.width = 512; visionCanvas.height = 256;
export const visionCtx = visionCanvas.getContext('2d');
export const visionTex = new THREE.CanvasTexture(visionCanvas);
visionTex.colorSpace = THREE.SRGBColorSpace;

export function updateShinjukuVision(elapsed, beat) {
  const ctx = visionCtx;
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, '#13052e');
  g.addColorStop(1, '#082542');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  // 背後EQバー
  for (let i = 0; i < 16; i++) {
    const h = 28 + Math.abs(Math.sin(elapsed * 4.5 + i * 0.6)) * (95 + beat * 90);
    ctx.fillStyle = i % 2 === 0 ? '#ff4fc6' : '#01cdfe';
    ctx.fillRect(18 + i * 30, 240 - h, 18, h);
  }
  // ネオンサングラス猫シルエット
  const bounce = Math.sin(elapsed * 4) * 8 - beat * 12;
  ctx.save();
  ctx.translate(256, 134 + bounce);
  ctx.fillStyle = '#ffe29a';
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-46, -24); ctx.lineTo(-32, -68); ctx.lineTo(-8, -42); ctx.fill();
  ctx.beginPath(); ctx.moveTo(46, -24); ctx.lineTo(32, -68); ctx.lineTo(8, -42); ctx.fill();
  // サングラス
  ctx.fillStyle = '#090418';
  ctx.fillRect(-40, -16, 34, 20);
  ctx.fillRect(6, -16, 34, 20);
  ctx.strokeStyle = '#01cdfe';
  ctx.lineWidth = 3;
  ctx.strokeRect(-40, -16, 34, 20);
  ctx.strokeRect(6, -16, 34, 20);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHINJUKU 3D VISION // FM 89.4', 256, 38);
  visionTex.needsUpdate = true;
}

export const visionBuilding = new THREE.Group();
(() => {
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 26, 16), shinjukuShopMats[1]);
  base.position.y = 13;
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 10.5, 9.6, 20, 1, true, Math.PI * 0.9, Math.PI * 0.65),
    new THREE.MeshBasicMaterial({ map: visionTex, side: THREE.DoubleSide, toneMapped: false })
  );
  screen.position.set(-2, 16.5, 2);
  visionBuilding.add(base, screen);
  visionBuilding.position.set(27, 0, -101);
  shinjukuGroup.add(visionBuilding);
})();

// 新宿超遠景：東京都庁ツインタワー＆コクーン風タワー（奥の夜空に抜ける）
export const tocho = new THREE.Group();
export const cocoon = new THREE.Mesh(
  new THREE.SphereGeometry(14, 16, 14),
  new THREE.MeshStandardMaterial({ color: 0x1a284c, wireframe: true, emissive: 0x01cdfe, emissiveIntensity: 0.65 })
);
cocoon.scale.set(1.0, 4.2, 1.0);
cocoon.position.set(52, 54, -330);
shinjukuGroup.add(cocoon);

(() => {
  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 70, 22), officeTowerMats[0]); base.position.y = 35;
  const leftT = new THREE.Mesh(new THREE.BoxGeometry(13, 52, 18), officeTowerMats[0]); leftT.position.set(-10.5, 96, 0);
  const rightT = new THREE.Mesh(new THREE.BoxGeometry(13, 52, 18), officeTowerMats[0]); rightT.position.set(10.5, 96, 0);
  const neonL = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.8, 18.4), sharedMat.neonCyan); neonL.position.set(-10.5, 122, 0);
  const neonR = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.8, 18.4), sharedMat.neonCyan); neonR.position.set(10.5, 122, 0);
  // 左右タワー頂部アンテナトラス＆赤色航空障害灯
  [-10.5, 10.5].forEach(tx => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 8.0, 8), sharedMat.silverMetal);
    mast.position.set(tx, 126.4, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), aviationBeaconMat);
    beacon.position.set(tx, 130.8, 0);
    tocho.add(mast, beacon);
  });
  tocho.add(base, leftT, rightT, neonL, neonR);
  tocho.position.set(-46, -2, -330);
  shinjukuGroup.add(tocho);
})();

let lastVisionTime = 0;

// 新宿アニメーション更新
export function updateShinjuku(dt, elapsed, dz, beatEnergy, now) {
  const WRAP_LIMIT = 60;

  // すべての街区歩道・建造物・交差点を同一基準（LOOP_DEPTH=480, WRAP_LIMIT=60）で完全同期ラップ
  // （交差点の滑りや街区とのズレ・干渉を完全排除し、交差点位置を街区に恒久固定）
  for (let i = 0; i < shinjukuSidewalkBlocks.length; i++) wrapZ(shinjukuSidewalkBlocks[i], dz, CONFIG.LOOP_DEPTH, WRAP_LIMIT);
  for (let i = 0; i < shinjukuBuildings.length; i++) {
    const building = shinjukuBuildings[i];
    wrapZ(building, dz, CONFIG.LOOP_DEPTH, WRAP_LIMIT);
    const district = shinjukuSectionAt(state.lapDistance - building.position.z);
    // 公園は左側を開き、西新宿では商業ビルを抑えてオフィス街を見せる。
    building.visible = !(district.key === 'park' && building.position.x < 0)
      && !(district.key === 'west' && building.userData.commercial);
    // 駅・シネマ・高架の設置街区では沿道建物を退ける。
    const d = state.lapDistance - building.position.z;
    const courseD = wrapShinjuku(d);
    if (building.position.x > 0 && ((courseD > 2080 && courseD < 2240)
      || (courseD > 2940 && courseD < 3070))) building.visible = false;
    if (building.position.x < 0 && courseD > 3880 && courseD < 4050) building.visible = false;
    if (courseD > 4490 && courseD < 4570) building.visible = false;
  }
  for (let i = 0; i < shinjukuIntersections.length; i++) {
    const inter = shinjukuIntersections[i];
    wrapZ(inter, dz, CONFIG.LOOP_DEPTH, WRAP_LIMIT);
    const section = shinjukuSectionAt(state.lapDistance - inter.position.z);
    inter.userData.districtSign.material = districtSignMats[SHINJUKU_SECTIONS.indexOf(section)];
    const cyc = (elapsed + inter.userData.phaseOffset) % 10;
    const phase = cyc < 5.5 ? 'g' : (cyc < 7.0 ? 'y' : 'r');
    for (const L of inter.userData.lights) {
      L.lG.material = phase === 'g' ? signalMats.green : signalMats.off;
      L.lY.material = phase === 'y' ? signalMats.yellow : signalMats.off;
      L.lR.material = phase === 'r' ? signalMats.red : signalMats.off;
    }
    if (inter.userData.pedLights) {
      for (const P of inter.userData.pedLights) {
        P.pedG.material = phase === 'r' ? signalMats.green : signalMats.off;
        P.pedR.material = phase === 'r' ? signalMats.off : signalMats.red;
      }
    }
  }
  placeInShinjuku(tocho, 570, state.lapDistance, 160);
  placeInShinjuku(cocoon, 810, state.lapDistance, 120);
  placeInShinjuku(visionBuilding, 3000, state.lapDistance);
  placeInShinjuku(kabukiArch, 3460, state.lapDistance);
  placeInShinjuku(godzillaPlaza, 3960, state.lapDistance, 140);
  updateShinjukuLandmarks(state.lapDistance, elapsed);

  // 歩行者アニメーション（手足の交互スイング＆自然な歩行ピッチ）
  for (let i = 0; i < pedestrians.length; i++) {
    const p = pedestrians[i];
    if (p.userData.streetZ === undefined) p.userData.streetZ = p.position.z;
    p.position.z = 60 - ((60 - p.userData.streetZ - state.lapDistance
      - p.userData.dir * p.userData.walkSpeed * elapsed) % CONFIG.LOOP_DEPTH + CONFIG.LOOP_DEPTH) % CONFIG.LOOP_DEPTH;
    const district = shinjukuSectionAt(state.lapDistance - p.position.z);
    p.visible = district.key !== 'park' || p.position.x > 0;
    const walkPhase = elapsed * p.userData.walkSpeed * 3.8 + p.userData.phase;
    const swing = Math.sin(walkPhase);

    // 手足の交互スイング
    p.userData.legL.rotation.x = swing * 0.48;
    p.userData.legR.rotation.x = -swing * 0.48;
    p.userData.armL.rotation.x = -swing * 0.42;
    p.userData.armR.rotation.x = swing * 0.42;

    // 自然な上下バウンス＆腰の微小スウェイ
    p.position.y = 0.25 + Math.abs(swing) * 0.06;
    p.rotation.z = (p.userData.dir > 0 ? -1 : 1) * Math.sin(walkPhase) * 0.02;

    if (p.position.z > 60) p.position.z -= CONFIG.LOOP_DEPTH;
    if (p.position.z < -420) p.position.z += CONFIG.LOOP_DEPTH;
  }

  // ゴジラ背びれチャージ＆放射熱線サイクル（10秒周期）
  const gCycle = elapsed % 10.0;
  const charge = gCycle > 4.2 && gCycle < 6.4 ? (gCycle - 4.2) / 2.2 : (gCycle >= 6.4 && gCycle < 8.4 ? 1.0 : 0.0);
  const firing = gCycle >= 6.4 && gCycle < 8.4;
  for (let s = 0; s < godzillaSpines.length; s++) {
    const thresh = s / godzillaSpines.length;
    const glow = charge > thresh ? 2.4 : 0.42;
    godzillaSpines[s].mat.color.setHex(0x00e5ff).multiplyScalar(glow);
  }
  if (godzillaMouthGlow) godzillaMouthGlow.material.color.setHex(0x00f0ff).multiplyScalar(firing ? 2.8 : charge * 1.4);
  if (godzillaBeam) {
    godzillaBeam.material.opacity = firing ? (0.55 + Math.sin(elapsed * 40) * 0.18) : 0.0;
    godzillaBeam.scale.set(firing ? 1.0 + Math.sin(elapsed * 30) * 0.15 : 0.1, 1, 1);
  }

  if (now - lastVisionTime > 65) {
    updateShinjukuVision(elapsed, beatEnergy);
    lastVisionTime = now;
  }
}
