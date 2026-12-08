// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createSignTexture, createOnsenHotelMaterial, aviationBeaconMat, addBoxToGeoList } from '../../../materials.js';

export function buildBayResort(ctx) {
  const {
    atamiLandmarkGroup,
    signPlane,
    addMerged,
    darkConcrete,
    warmGlass,
  } = ctx;
  const bayResort = new THREE.Group();
  let resortCrown = null;
  (() => {
    const g = bayResort;
    const towerMat = createOnsenHotelMaterial('#ffd8a8');
    const towerMat2 = createOnsenHotelMaterial('#9ad8ff');
    const concGeos = [];
    const balcGeos = [];
    // 低層ポディウム（ロビー・宴会場）
    addBoxToGeoList(concGeos, 48, 8, 34, 50, 4, 0);
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.6, 28), warmGlass);
    lobby.position.set(25.9, 3.0, 0);
    g.add(lobby);

    const towers = [[38, 58, towerMat], [64, 48, towerMat2]];
    towers.forEach(([x, h, mat]) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(18, h, 22), mat);
      t.position.set(x, 8 + h / 2, 0);
      g.add(t);
      for (let y = 11; y < 8 + h; y += 3.2) {
        addBoxToGeoList(balcGeos, 0.9, 0.2, 22.4, x - 9.45, y, 0);
      }
      addBoxToGeoList(concGeos, 18.6, 1.2, 22.6, x, 8 + h + 0.6, 0);
    });
    // スカイブリッジ
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 10), warmGlass);
    bridge.position.set(51, 44, 0);
    g.add(bridge);
    addMerged(g, concGeos, darkConcrete);
    addMerged(g, balcGeos, darkConcrete);

    // 王冠形の屋上装飾
    resortCrown = new THREE.Mesh(
      new THREE.TorusGeometry(10.5, 0.28, 6, 4),
      new THREE.MeshStandardMaterial({ color: 0xb19c70, roughness: 0.55, metalness: 0.35 })
    );
    resortCrown.rotation.set(Math.PI / 2, 0, Math.PI / 4);
    resortCrown.scale.set(1.0, 1.2, 1);
    resortCrown.position.set(38, 8 + 58 + 1.8, 0);
    g.add(resortCrown);
    const sign = signPlane(createSignTexture('ATAMI BAY RESORT', '#06101e', '#ffffff', '#ffd27a', false), 17, 4.2);
    sign.rotation.y = -Math.PI / 2;
    sign.position.set(28.8, 8 + 58 - 4, 0);
    g.add(sign);
    [38, 64].forEach((x, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), aviationBeaconMat);
      b.position.set(x, 8 + towers[i][1] + 2.4, 0);
      g.add(b);
    });
    atamiLandmarkGroup.add(g);
  })();

  return { bayResort, resortCrown };
}
