// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { addRooftopSilhouette } from '../../../modelDetails.js';

export function buildHotelFactory(ctx) {
  const {
    roundedBox,
    addFacadeRelief,
    sharedMat,
    createSignTexture,
    makeHDRNeonMat,
    aviationBeaconMat,
    buildRooftopBillboard,
    mergeGeos,
    addBoxToGeoList,
    atamiMat,
    lobbyGlassMat,
    atamiHotelMats,
  } = ctx;
  const hotelSignTexts = ['ホテル潮騒', '熱海温泉', '湯の宿 月光', 'HOTEL ATAMI', '海の見える宿', 'ホテル渚', '観光ホテル', '♨ 大浴場'];
  const hotelSignTexs = hotelSignTexts.map((t, i) => {
    const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
    const [bg, fg, border] = palettes[i % palettes.length];
    return createSignTexture(t, bg, fg, border, false);
  });

  const hotelVSignTexs = hotelSignTexts.map((t, i) => {
    const palettes = [['#2a0718', '#ffffff', '#ff4fc6'], ['#04162a', '#ffffff', '#01cdfe'], ['#2a1404', '#fff2c8', '#ffb35a']];
    const [bg, fg, border] = palettes[i % palettes.length];
    return createSignTexture(t.replace(/\s/g, ''), bg, fg, border, true, { subText: '♨' });
  });
  const canopyGlowMat = makeHDRNeonMat(0xffd9a0, 1.7);

  // 温泉ホテル：ロビー階＋客室棟（variant 1 は上層セットバック）＋海側バルコニー＋車寄せ＋縦型袖看板＋屋上機器
  function createHotel({ w, d, h, matIdx, signIdx, beacon = false, billboard = -1 }) {
    const g = new THREE.Group();
    const concGeos = [];
    const neonGeos = [];
    const steelGeos = [];
    const neonMat = [sharedMat.neonPink, sharedMat.neonCyan, sharedMat.neonAmber][matIdx % 3];
    const variant = (matIdx + signIdx) % 3;
    const facade = atamiHotelMats[matIdx % atamiHotelMats.length];

    // 斜面に食い込む基礎（低い側の隙間を隠す）
    addBoxToGeoList(concGeos, w * 1.1, 10, d * 1.1, 0, -4.8, 0);
    // ロビー階
    addBoxToGeoList(concGeos, w * 1.1, 0.4, d * 1.1, 0, 3.6, 0);
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 3.4, d * 1.02), lobbyGlassMat);
    lobby.position.y = 1.7;
    g.add(lobby);

    // 客室棟
    const lowH = variant === 1 ? Math.max(8, h * 0.62) : h;
    const tower = new THREE.Mesh(roundedBox(w, lowH, d, 0.09), facade);
    tower.position.y = 3.8 + lowH / 2;
    g.add(tower);
    addFacadeRelief(concGeos, steelGeos, w, d, lowH + 3.8, 1, matIdx);
    const floorH = 3.1;
    for (let fl = 1; fl < Math.floor(lowH / floorH); fl++) {
      const fy = 3.8 + fl * floorH;
      addBoxToGeoList(concGeos, 0.9, 0.2, d + 0.3, -w / 2 - 0.45, fy, 0);
      addBoxToGeoList(concGeos, 0.08, 0.6, d + 0.3, -w / 2 - 0.86, fy + 0.4, 0);
    }
    // 側面の縦フィン（階段室の縦ライン）
    addBoxToGeoList(concGeos, w * 0.12, lowH, 0.5, w * 0.2, 3.8 + lowH / 2, d / 2 + 0.25);

    let roofY = 3.8 + lowH;
    let topW = w;
    let topD = d;
    let topX = 0;
    if (variant === 1) {
      // 上層セットバック（山側へ下げた展望客室＋屋上テラスのネオン）
      const upH = h - lowH;
      topW = w * 0.62;
      topD = d * 0.82;
      topX = w * 0.19;
      const up = new THREE.Mesh(new THREE.BoxGeometry(topW, upH, topD), facade);
      up.position.set(topX, roofY + upH / 2, 0);
      g.add(up);
      addBoxToGeoList(concGeos, w + 0.3, 0.7, d + 0.3, 0, roofY + 0.35, 0);
      addBoxToGeoList(neonGeos, 0.16, 0.16, d + 0.4, -w / 2 - 0.2, roofY + 0.75, 0);
      for (let fl = 1; fl < Math.floor(upH / floorH); fl++) {
        const fy = roofY + fl * floorH;
        addBoxToGeoList(concGeos, 0.7, 0.2, topD + 0.2, topX - topW / 2 - 0.35, fy, 0);
      }
      roofY += upH;
    }

    // 屋上パラペット＆機械室＆外周ネオン
    addBoxToGeoList(concGeos, topW + 0.3, 0.9, topD + 0.3, topX, roofY + 0.45, 0);
    addBoxToGeoList(concGeos, topW * 0.36, 2.4, topD * 0.32, topX + topW * 0.15, roofY + 1.2, topD * 0.18);
    addBoxToGeoList(neonGeos, topW + 0.4, 0.16, 0.16, topX, roofY + 0.95, topD / 2 + 0.2);
    addBoxToGeoList(neonGeos, topW + 0.4, 0.16, 0.16, topX, roofY + 0.95, -topD / 2 - 0.2);
    addBoxToGeoList(neonGeos, 0.16, 0.16, topD + 0.4, topX + topW / 2 + 0.2, roofY + 0.95, 0);
    addBoxToGeoList(neonGeos, 0.16, 0.16, topD + 0.4, topX - topW / 2 - 0.2, roofY + 0.95, 0);
    if (variant !== 1) {
      // 給水タンク
      [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([lx, lz]) => {
        addBoxToGeoList(steelGeos, 0.12, 1.3, 0.12, topX - topW * 0.2 + lx, roofY + 1.55, -topD * 0.22 + lz);
      });
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.9, 12), sharedMat.tankSteel);
      tank.position.set(topX - topW * 0.2, roofY + 3.1, -topD * 0.22);
      g.add(tank);
    }

    // 車寄せキャノピー（道路側・下面が暖色に光る）
    addBoxToGeoList(concGeos, 3.4, 0.35, d * 0.5, -w / 2 - 1.7, 3.55, -d * 0.12);
    [-1, 1].forEach(sz => addBoxToGeoList(steelGeos, 0.18, 3.4, 0.18, -w / 2 - 3.2, 1.7, -d * 0.12 + sz * d * 0.22));
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, d * 0.48), canopyGlowMat);
    canopy.position.set(-w / 2 - 1.7, 3.35, -d * 0.12);
    g.add(canopy);

    // 縦型袖看板（昭和の温泉ホテルらしい、進行方向に向いた縦長ネオン）
    if (h >= 12) {
      const vh = Math.min(lowH * 0.72, 13);
      const vs = new THREE.Mesh(
        new THREE.PlaneGeometry(vh * 0.26, vh),
        new THREE.MeshBasicMaterial({ map: hotelVSignTexs[signIdx % hotelVSignTexs.length], toneMapped: false, side: THREE.DoubleSide })
      );
      vs.position.set(-w / 2 - 1.1, 3.8 + lowH * 0.5, d / 2 - 0.2);
      g.add(vs);
      [0.25, 0.75].forEach(f => addBoxToGeoList(steelGeos, 1.2, 0.12, 0.12, -w / 2 - 0.55, 3.8 + lowH * 0.5 + (f - 0.5) * vh, d / 2 - 0.2));
    }

    g.add(new THREE.Mesh(mergeGeos(concGeos), atamiMat.hotelBase));
    g.add(new THREE.Mesh(mergeGeos(neonGeos), neonMat));
    // 屋上の輪郭（室外機・アンテナ）。看板の裏側（山側）寄りに置く。
    addRooftopSilhouette(steelGeos, topW * 0.6, topD - 1.2, roofY + 0.9, matIdx * 7 + signIdx + w, topX + topW * 0.15);
    const ms = mergeGeos(steelGeos);
    if (ms) g.add(new THREE.Mesh(ms, sharedMat.steel));

    // 屋上ネオンサイン（道路＆海側に向けて斜めに）
    const signW = Math.min(topW * 1.05, 13);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, signW * 0.25),
      new THREE.MeshBasicMaterial({ map: hotelSignTexs[signIdx % hotelSignTexs.length], side: THREE.DoubleSide, toneMapped: false })
    );
    sign.position.set(topX - topW / 2 - 0.2, roofY + 2.4, 0);
    sign.rotation.y = -Math.PI / 2 + 0.32;
    g.add(sign);

    if (billboard >= 0 && variant !== 1) {
      const bb = buildRooftopBillboard(Math.min(d * 0.85, 10), 4.4, billboard, -Math.PI / 2 + 0.2);
      bb.position.set(w * 0.18, roofY + 0.9, -d * 0.1);
      g.add(bb);
    }

    if (beacon) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 4.2, 8), sharedMat.silverMetal);
      mast.position.set(topX + topW * 0.15, roofY + 4.5, topD * 0.18);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), aviationBeaconMat);
      bl.position.set(topX + topW * 0.15, roofY + 6.7, topD * 0.18);
      g.add(mast, bl);
    }
    return g;
  }

  return { createHotel };
}
