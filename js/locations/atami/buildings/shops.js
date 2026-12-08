// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createSignTexture, mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildShopFactory(ctx) {
  const {
    atamiMat,
    lanternMat,
    norenMat,
    shopWindowMat,
  } = ctx;
  const shopSignTexts = ['温泉まんじゅう', 'ひもの', '射的', '喫茶 渚', '湯の街', 'みやげ'];
  const shopSignTexs = shopSignTexts.map((t, i) =>
    createSignTexture(t, '#1b0d0a', i % 2 === 0 ? '#ffe2b0' : '#ffffff', i % 2 === 0 ? '#ff4a2a' : '#ffb35a', false)
  );
  const shopVSignTexs = shopSignTexts.map((t, i) =>
    createSignTexture(t, i % 2 === 0 ? '#2a0a06' : '#0a0a1e', '#ffffff', i % 2 === 0 ? '#ff4a2a' : '#ffb35a', true)
  );
  const latticeWoodMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.8, metalness: 0.05 });
  const kawaraMat = new THREE.MeshStandardMaterial({ color: 0x1a1e2a, roughness: 0.45, metalness: 0.45 });

  // 2階建ての木造土産物屋：格子戸・2階の手すり・瓦の切妻屋根＋鬼瓦・提灯列・縦看板
  function createOnsenShop(w, d, idx) {
    const g = new THREE.Group();
    const woodGeos = [];
    const roofGeos = [];
    const latticeGeos = [];
    const h = 6.4;
    addBoxToGeoList(woodGeos, d, h, w, d / 2, h / 2, 0);

    // 1F庇（瓦）
    addBoxToGeoList(roofGeos, 1.8, 0.22, w + 0.4, -0.7, 3.25, 0, 0, 0, 0.32);
    // 切妻屋根（棟は道路と平行）＋棟瓦＋鬼瓦
    const pitch = 0.42;
    const half = d / 2 + 0.7;
    const slabL = half / Math.cos(pitch);
    const rise = half * Math.tan(pitch);
    addBoxToGeoList(roofGeos, slabL, 0.26, w + 0.8, d / 2 - half / 2, h + rise / 2, 0, 0, 0, pitch);
    addBoxToGeoList(roofGeos, slabL, 0.26, w + 0.8, d / 2 + half / 2, h + rise / 2, 0, 0, 0, -pitch);
    addBoxToGeoList(roofGeos, 0.5, 0.4, w + 1.0, d / 2, h + rise + 0.05, 0);
    [-1, 1].forEach(sz => addBoxToGeoList(roofGeos, 0.7, 0.8, 0.3, d / 2, h + rise + 0.2, sz * (w / 2 + 0.5)));
    // 妻側の壁（屋根下の三角部分を簡易に塞ぐ）
    addBoxToGeoList(woodGeos, d * 0.6, rise * 0.7, w - 0.2, d / 2, h + rise * 0.3, 0);

    // 1F格子（明るいガラス戸の前に縦格子）
    const winW = w * 0.72;
    for (let z = -winW / 2; z <= winW / 2; z += 0.32) addBoxToGeoList(latticeGeos, 0.06, 2.0, 0.07, -0.12, 1.1, z);
    addBoxToGeoList(latticeGeos, 0.1, 0.12, winW + 0.2, -0.12, 2.15, 0);
    // 2F：張り出し縁＋手すり＋格子窓
    addBoxToGeoList(woodGeos, 0.9, 0.16, w - 0.6, -0.45, 3.85, 0);
    addBoxToGeoList(latticeGeos, 0.08, 0.08, w - 0.6, -0.86, 4.65, 0);
    for (let z = -(w - 0.6) / 2; z <= (w - 0.6) / 2; z += 0.45) addBoxToGeoList(latticeGeos, 0.05, 0.75, 0.05, -0.86, 4.25, z);
    for (let z = -w * 0.3; z <= w * 0.3; z += 0.25) addBoxToGeoList(latticeGeos, 0.05, 0.9, 0.05, -0.08, 4.6, z);

    g.add(new THREE.Mesh(mergeGeos(woodGeos), atamiMat.shopWood));
    g.add(new THREE.Mesh(mergeGeos(roofGeos), kawaraMat));
    g.add(new THREE.Mesh(mergeGeos(latticeGeos), latticeWoodMat));

    // 店先の明るいガラス戸＆暖簾＆2F窓
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, winW), shopWindowMat);
    win.position.set(-0.03, 1.1, 0);
    const noren = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, w * 0.5), norenMat);
    noren.position.set(-0.32, 2.5, 0);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, w * 0.6), shopWindowMat);
    win2.position.set(-0.03, 4.6, 0);
    g.add(win, noren, win2);

    // 軒下の提灯列
    const lanGeos = [];
    const lanN = Math.max(3, Math.floor(w / 1.6));
    for (let k = 0; k < lanN; k++) {
      const geo = new THREE.SphereGeometry(0.28, 10, 8);
      geo.scale(1, 1.35, 1);
      geo.translate(-1.3, 2.75, -w / 2 + 0.8 + k * ((w - 1.6) / (lanN - 1)));
      lanGeos.push(geo);
    }
    g.add(new THREE.Mesh(mergeGeos(lanGeos), lanternMat));

    // 屋根上の横看板
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.92, w * 0.23),
      new THREE.MeshBasicMaterial({ map: shopSignTexs[idx % shopSignTexs.length], toneMapped: false })
    );
    sign.position.set(-0.05 - 1.0, 3.9 + 0.3, 0);
    sign.rotation.y = -Math.PI / 2;
    g.add(sign);

    // 店先の縦看板（進行方向に向けて立てる）
    const vs = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 2.6),
      new THREE.MeshBasicMaterial({ map: shopVSignTexs[(idx + 2) % shopVSignTexs.length], toneMapped: false, side: THREE.DoubleSide })
    );
    vs.position.set(-1.7, 1.55, w / 2 - 0.4);
    g.add(vs);
    return g;
  }

  return { createOnsenShop };
}
