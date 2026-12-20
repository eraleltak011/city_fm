// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { addRoadLight } from '../../roadGlow.js';
import { CONFIG } from '../../config.js';
import { sharedMat, createSignTexture, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';
import { ATAMI_SECTIONS } from '../../atamiSections.js';

export function buildStreets(ctx) {
  const {
    sodiumLampMat,
    atamiGroup,
  } = ctx;
  const atamiLamps = [];
  const ATAMI_SIGN_TEXTS = {
    station: ['国道135号  熱海駅 ←', 'ATAMI ONSEN ♨ 1989'],
    port: ['熱海港  親水公園 ←', '初島航路 ← 熱海港'],
    beach: ['熱海サンビーチ ←', 'ATAMI ONSEN ♨ 1989'],
    nishikigaura: ['錦ヶ浦  伊東 ↑', '錦ヶ浦トンネル'],
    akao: ['ニューさざなみ ←', '伊東 ↑  網代 ↑'],
    coast: ['国道135号  熱海 ↑', '湯河原 ←  熱海駅 ↑']
  };
  const atamiSectionSignTexs = ATAMI_SECTIONS.map(sec =>
    ATAMI_SIGN_TEXTS[sec.key].map(t =>
      t.includes('1989')
        ? createSignTexture(t, '#1a0c2e', '#ffd166', '#ff71ce', false)
        : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
    )
  );
  for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
    const g = new THREE.Group();
    const steelGeos = [];
    const lampGeos = [];
    // 左（海側）・右（温泉街側）の湾曲アーム街灯。間隔の中ほどにもう1組置いて、光だまりを連ねる
    [0, -CONFIG.ARCH_SPACING / 2].forEach(lz => [-1, 1].forEach(s => {
      const px = s * 10.6;
      addCylinderToGeoList(steelGeos, 0.1, 0.16, 8.4, 8, px, 4.2, lz);
      addBoxToGeoList(steelGeos, 2.4, 0.12, 0.12, px - s * 1.1, 8.3, lz);
      addBoxToGeoList(lampGeos, 0.9, 0.18, 0.42, px - s * 2.1, 8.18, lz);
      addRoadLight(g, px - s * 2.1, 8.18, lz, 0xffb35a, { pool: true });
    }));
    if (i % 4 === 1) {
      addBoxToGeoList(steelGeos, 0.42, 9.0, 0.42, -10.4, 4.5, 0.6);
      addBoxToGeoList(steelGeos, 11.6, 0.4, 0.36, -5.2, 8.9, 0.6);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10.2, 2.4),
        new THREE.MeshBasicMaterial({ map: atamiSectionSignTexs[0][0], side: THREE.DoubleSide, toneMapped: false })
      );
      sign.position.set(-4.9, 7.5, 0.82);
      g.add(sign);
      g.userData.sign = sign;
      g.userData.signSlot = Math.floor(i / 4) % 2;
      g.userData.signSection = -1;
    }
    // 灯具は1基ぶんを1メッシュに結合する（4灯で描画1回）
    g.add(new THREE.Mesh(mergeGeos(lampGeos), sodiumLampMat));
    const merged = mergeGeos(steelGeos);
    if (merged) g.add(new THREE.Mesh(merged, sharedMat.steel));
    g.position.z = -i * CONFIG.ARCH_SPACING;
    atamiGroup.add(g);
    atamiLamps.push(g);
  }

  return { atamiLamps, atamiSectionSignTexs };
}
