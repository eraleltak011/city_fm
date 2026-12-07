// 新宿・中景のオフィスビル（基壇＋ステップバック＋垂直マリオン＋屋上設備＋航空障害灯）
import * as THREE from 'three';
import {
  sharedMat,
  officeTowerMats,
  aviationBeaconMat,
  mergeGeos,
  addBoxToGeoList
} from '../../../materials.js';
import { mergeStaticGroup, addRooftopSilhouette, addPodiumFacade, getLobbyGlassMat, facadeGrid, addFacadeRelief2 } from '../../../modelDetails.js';
import { markDetail } from '../mobileLod.js';

// スロット (b, s, side) のオフィスビルを1棟作る。i = b * 4 + s、z はスロットの位置。
export function buildOfficeBuilding(ctx, { i, side, z }) {
  const bg = new THREE.Group();
  // 幅・奥行き・高さ・頂部の形をビルごとに変え、同じ塔が並ばないようにする
  const variant = (i * 3 + (side > 0 ? 1 : 0)) % 4;
  const bw = 13 + ((i * 7 + (side > 0 ? 2 : 0)) % 4) * 1.6;
  const bd = 14 + (i % 3) * 1.8;
  const bh = 24 + ((i * 5 + (side > 0 ? 3 : 0)) % 6) * 4 + (variant === 2 ? 10 : 0);
  const oMat = officeTowerMats[i % officeTowerMats.length];
  const officeConcGeos = [];
  const officeFrameGeos = [];

  // 1. 基壇部ポディウム
  const bPodH = 6.0;
  const bPodW = bw * 1.14;
  const bPodD = bd * 1.12;
  addBoxToGeoList(officeConcGeos, bPodW, bPodH, bPodD, 0, bPodH / 2, 0);
  // 道路側と前後の面：明るいロビーのガラス・柱型・胴帯・玄関庇
  const lobbyGlassGeos = [], lobbyLightGeos = [];
  addPodiumFacade({ conc: officeConcGeos, glass: lobbyGlassGeos, metal: officeFrameGeos, light: lobbyLightGeos },
    { w: bPodW, d: bPodD, h: bPodH, faces: [[-side, 0], [0, 1], [0, -1]] });

  // 2. メインタワー
  const bMidH = (bh - bPodH) * 0.68;
  const bMidMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bMidH, bd), oMat);
  bMidMesh.position.y = bPodH + bMidH / 2;
  const trimA = [sharedMat.neonCyan, sharedMat.neonWhite, sharedMat.neonBlue, sharedMat.neonMint][variant];
  const trimB = [sharedMat.neonPink, sharedMat.neonAmber, sharedMat.neonWhite, sharedMat.neonCyan][(variant + i) % 4];
  // 段の見切りは金属の笠木。光る縁取りは一部の塔の頂部だけに残す（ネオンの出し過ぎを抑える）
  const bMidTrim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 0.4, bd + 0.35), sharedMat.parapetCap);
  bMidTrim.position.y = bPodH + bMidH;
  bg.add(bMidMesh, bMidTrim);

  // 3. 上層ステップバック
  const bTopH = (bh - bPodH) * 0.32;
  const bTopW = bw * 0.82;
  const bTopD = bd * 0.82;
  const bTopMesh = new THREE.Mesh(new THREE.BoxGeometry(bTopW, bTopH, bTopD), oMat);
  bTopMesh.position.y = bPodH + bMidH + bTopH / 2;
  const glowTop = (i + (side > 0 ? 1 : 0)) % 3 === 0;
  const bTopTrim = new THREE.Mesh(new THREE.BoxGeometry(bTopW + 0.35, 0.4, bTopD + 0.35), glowTop ? trimB : sharedMat.parapetCap);
  bTopTrim.position.y = bPodH + bMidH + bTopH;
  bg.add(bTopMesh, bTopTrim);

  // 4. 外壁の凹凸：窓の柱間に合わせた方立のフィン、階ごとの庇、角の柱（窓テクスチャの格子とそろえる）
  const grid = facadeGrid(oMat);
  addFacadeRelief2({ fins: officeFrameGeos, ledges: officeConcGeos, corners: officeConcGeos }, {
    w: bw, d: bd, y0: bPodH, y1: bPodH + bMidH, faces: [[-side, 0], [0, 1], [0, -1]],
    bay: grid.bay, floor: grid.floor, ledgeEvery: 2, cornerSize: 0.9
  });
  addFacadeRelief2({ fins: officeFrameGeos, corners: officeConcGeos }, {
    w: bTopW, d: bTopD, y0: bPodH + bMidH, y1: bPodH + bMidH + bTopH, faces: [[-side, 0]],
    bay: grid.bay, floor: grid.floor, cornerSize: 0.7
  });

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
  bg.add(new THREE.Mesh(mergeGeos(lobbyGlassGeos), getLobbyGlassMat()));
  bg.add(new THREE.Mesh(mergeGeos(lobbyLightGeos), sharedMat.neonWhite));

  // クーリングタワー ＆ アンテナ＋航空障害灯
  const cooling = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.0, 12), sharedMat.hvacBox);
  cooling.position.set(-bTopW * 0.24, bRoofY + 1.0, -bTopD * 0.18);
  const mastH = 5.8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, mastH, 8), sharedMat.silverMetal);
  mast.position.set(bTopW * 0.12, bRoofY + phH + mastH / 2, 0);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), aviationBeaconMat);
  beacon.position.set(bTopW * 0.12, bRoofY + phH + mastH + 0.22, 0);
  bg.add(cooling, mast, beacon);
  if (variant === 1) {
    // 80年代ポストモダンの切妻クラウン（ネオンで縁取った三角屋根）
    const crown = new THREE.Mesh(new THREE.ConeGeometry(Math.min(bTopW, bTopD) * 0.62, 5.5, 4), oMat);
    crown.rotation.y = Math.PI / 4;
    crown.position.set(0, bRoofY + 0.9 + 2.75, 0);
    bg.add(crown);
    mast.position.set(0, bRoofY + 0.9 + 5.2 + mastH / 2, 0);
    beacon.position.set(0, bRoofY + 0.9 + 5.2 + mastH + 0.22, 0);
  } else if (variant === 3) {
    // 頂部の発光する王冠フレーム（夜空に浮かぶ輪郭）
    const frame = [];
    const fw2 = bTopW * 0.9, fd2 = bTopD * 0.9;
    for (const y of [bRoofY + 2.0, bRoofY + 3.4]) {
      for (const s2 of [-1, 1]) {
        addBoxToGeoList(frame, fw2, 0.2, 0.2, 0, y, s2 * fd2 / 2);
        addBoxToGeoList(frame, 0.2, 0.2, fd2, s2 * fw2 / 2, y, 0);
      }
    }
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      addBoxToGeoList(frame, 0.2, 2.6, 0.2, cx * fw2 / 2, bRoofY + 2.1, cz * fd2 / 2);
    }
    bg.add(new THREE.Mesh(mergeGeos(frame), trimA));
  }
  // 室外機・アンテナで屋上の輪郭を崩す（材質ごとの結合で既存メッシュにまとまる）
  const roofKit = [];
  addRooftopSilhouette(roofKit, bTopW - 1.2, bTopD - 1.2, bRoofY + 0.25, i * 2 + (side > 0 ? 1 : 0));
  bg.add(new THREE.Mesh(mergeGeos(roofKit), sharedMat.hvacBox));

  mergeStaticGroup(bg);
  markDetail(bg, officeTowerMats);
  bg.position.set(side * 38, 0, z - 3);
  ctx.group.add(bg);
  ctx.buildings.push(bg);
}
