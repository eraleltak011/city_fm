// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { addRooftopSilhouette, facadeGrid, addFacadeRelief2 } from '../../../modelDetails.js';
import { createSignTexture, aviationBeaconMat, buildRooftopBillboard, mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildOfficeFactory(ctx) {
  const {
    snowMat,
    darkConc,
    warmWinMat,
    lobbyGlassMat,
    officeFacades,
  } = ctx;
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
    addBoxToGeoList(concGeos, w + 1.4, 0.4, d + 0.6, 0, 3.7, 0);
    addBoxToGeoList(snowGeos, w + 1.4, 0.22, d + 0.6, 0, 4.0, 0);
    // 道路側の外壁：縦のフィン（マリオン）と角の柱、数階ごとの水平の庇。窓の面に奥行きを付ける。
    // 柱間・階高は窓テクスチャに合わせる（フィンが窓の真ん中に来ないように）
    const faceX = -side * (w / 2 + 0.16);
    const grid = facadeGrid(facade);
    addFacadeRelief2({ fins: concGeos, corners: concGeos }, {
      w, d, y0: 3.6, y1: 3.6 + h, faces: [[-side, 0], [0, 1], [0, -1]], bay: grid.bay, floor: grid.floor,
      finDepth: 0.36, finW: 0.3, cornerSize: 0.9
    });
    const ledgeStep = grid.floor * 3;
    for (let y = Math.ceil((3.6 + 6) / ledgeStep) * ledgeStep; y < h + 3.6 - 2; y += ledgeStep) {
      addBoxToGeoList(concGeos, 0.55, 0.3, d + 0.4, faceX - side * 0.1, y + 0.3, 0);
      addBoxToGeoList(snowGeos, 0.5, 0.12, d + 0.3, faceX - side * 0.1, y + 0.5, 0);
    }
    // ロビーの柱と回転扉の風除室
    for (let z = -d / 2 + 0.4; z <= d / 2 - 0.3; z += d / 4) addBoxToGeoList(concGeos, 0.45, 3.4, 0.45, -side * (w / 2 + 0.2), 1.7, z);
    addBoxToGeoList(concGeos, 1.0, 2.9, 3.2, -side * (w / 2 + 0.5), 1.45, -d * 0.18);
    addBoxToGeoList(snowGeos, 1.2, 0.16, 3.4, -side * (w / 2 + 0.5), 2.98, -d * 0.18);
    addBoxToGeoList(shopGeos, 0.08, 2.2, 2.0, -side * (w / 2 + 1.02), 1.2, -d * 0.18);
    g.add(new THREE.Mesh(mergeGeos(shopGeos), warmWinMat));
    // 屋上パラペット＋積雪＋機械室
    const roofY = h + 3.6;
    addBoxToGeoList(concGeos, w + 0.3, 0.8, d + 0.3, 0, roofY + 0.4, 0);
    addBoxToGeoList(snowGeos, w - 0.2, 0.5, d - 0.2, 0, roofY + 0.55, 0);
    addBoxToGeoList(concGeos, w * 0.34, 2.6, d * 0.3, w * 0.12, roofY + 1.3, d * 0.15);
    addBoxToGeoList(snowGeos, w * 0.36, 0.3, d * 0.32, w * 0.12, roofY + 2.7, d * 0.15);
    addRooftopSilhouette(concGeos, w - 1.2, d - 1.2, roofY + 0.8, i * 5 + (side > 0 ? 3 : 1));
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

  return { createOffice };
}
