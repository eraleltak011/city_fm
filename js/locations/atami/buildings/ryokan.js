import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList, createSignTexture } from '../../../materials.js';

// 道路に面した玄関と、奥に重なる客室棟を持つ温泉旅館。
export function buildRyokanFactory({ atamiMat, shopWindowMat, norenMat }) {
  const signMaps = ['湯宿 松風', '割烹旅館 海月', '温泉旅館 山乃井'].map(name =>
    createSignTexture(name, '#33251b', '#f6e5c4', '#a58a60', true));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x34383a, roughness: 0.8 });
  roofMat.userData.daylight = { color: 0x626969 };
  function createRyokan(idx) {
    const g = new THREE.Group();
    const wood = [], roof = [], light = [];
    // 客室棟の雁行と深い軒が、車から見た輪郭を作る。
    addBoxToGeoList(wood, 9, 7.2, 15, 5.5, 3.6, 0);
    addBoxToGeoList(wood, 7, 9.7, 7, 10, 4.85, -7);
    for (const [x, y, z, depth, width] of [[5.5, 7.4, 0, 10.5, 16], [10, 9.9, -7, 8.5, 8]]) {
      addBoxToGeoList(roof, depth, 0.35, width, x, y, z);
      addBoxToGeoList(roof, depth - 1, 0.4, width - 0.5, x + 0.3, y + 0.35, z);
    }
    // 玄関の庇、柱、格子と二階の欄干。
    addBoxToGeoList(roof, 3.3, 0.3, 7, -0.4, 3.3, 2);
    for (const z of [-1, 5]) addBoxToGeoList(wood, 0.22, 3.2, 0.22, -1.9, 1.6, z);
    addBoxToGeoList(light, 0.08, 2.3, 5.2, 0.94, 1.3, 2);
    addBoxToGeoList(light, 0.08, 1.5, 12, 0.94, 5.2, 0);
    addBoxToGeoList(wood, 0.8, 0.18, 14, 0.6, 4.1, 0);
    addBoxToGeoList(wood, 0.12, 0.12, 14, 0.15, 4.9, 0);
    for (let z = -6.5; z <= 6.5; z += 0.65) {
      addBoxToGeoList(wood, 0.1, 0.8, 0.1, 0.15, 4.5, z);
      addBoxToGeoList(wood, 0.1, 1.5, 0.08, 0.88, 5.2, z);
    }
    g.add(new THREE.Mesh(mergeGeos(wood), atamiMat.shopWood));
    g.add(new THREE.Mesh(mergeGeos(roof), roofMat));
    g.add(new THREE.Mesh(mergeGeos(light), shopWindowMat));
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 3.8), norenMat);
    curtain.position.set(0.7, 2.6, 2);
    g.add(curtain);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.8), new THREE.MeshBasicMaterial({ map: signMaps[idx % signMaps.length], side: THREE.DoubleSide, toneMapped: false }));
    sign.position.set(-1.7, 2.3, 5.8);
    g.add(sign);
    return g;
  }
  return { createRyokan };
}
