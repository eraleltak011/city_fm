// 新宿・手前の商業雑居ビル（1F奥まりピロティ＋ピロティ柱3本＋上下窓分離＋袖看板＋ジオメトリマージ）
import * as THREE from 'three';
import { addFacadeRelief, addShopShowcase, mergeStaticGroup } from '../../../modelDetails.js';
import {
  sharedMat,
  createSignTexture,
  shinjukuShopMats,
  buildRooftopBillboard,
  mergeGeos,
  addBoxToGeoList
} from '../../../materials.js';
import { shinjukuSignCatalog, signColorPalettes } from './signCatalog.js';
import { addRoadLight } from '../../../roadGlow.js';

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

// スロット (b, s, side) の雑居ビルを1棟作る。i = b * 4 + s、z はスロットの位置。
export function buildCommercialBuilding(ctx, { i, s, side, z }) {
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
  if (s === 0 || s === 2) addFacadeRelief(concGeos, steelGeos, fw, fd, fh, side, i);
  if (s === 0) addShopShowcase(fg, fw, fd, side, i);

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

  let secondSign = null;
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
    secondSign = { y: signY2, z: signZ2, color: pal2.border };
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

  mergeStaticGroup(fg);
  // 袖看板と店先の灯りを濡れた路面に映す（路肩から映り込みを伸ばす）
  addRoadLight(fg, signPosX, signY1, signZ1, pal1.border, { edge: true, strength: 0.75 });
  if (secondSign) addRoadLight(fg, signPosX, secondSign.y, secondSign.z, secondSign.color, { edge: true, strength: 0.6 });
  addRoadLight(fg, roadEdgeX, podH, 0, 0xffb830, { edge: true, strength: 0.4 });
  fg.position.set(side * (17.2 + fw / 2), 0, z);
  ctx.group.add(fg);
  fg.userData.commercial = true;
  ctx.buildings.push(fg);
}
