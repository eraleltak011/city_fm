// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { addRoadLight } from '../../roadGlow.js';
import { CONFIG } from '../../config.js';
import { sharedMat, createSignTexture, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';
import { SAPPORO_SECTIONS } from '../../sapporoSections.js';

export function buildStreets(ctx) {
  const {
    snowMat,
    lampMat,
    sodiumLampMat,
    sapporoGroup,
  } = ctx;
  const SAPPORO_SIGN_TEXTS = {
    station: ['札幌駅前通  札幌駅 ↑', 'SAPPORO ❄ 1989'],
    odori: ['大通公園  テレビ塔 ←', 'さっぽろ雪まつり ←'],
    susukino: ['すすきの  中島公園 ↑', 'SUSUKINO ❄ 1989'],
    toyohira: ['豊平橋  豊平川', '藻岩山 →  定山渓 →'],
    akarenga: ['北3条通  道庁 →', 'SAPPORO ❄ 1989'],
    kita: ['北大通  札幌駅 ↑', '石狩 ←  千歳 ↑']
  };
  const sapporoSignTexs = SAPPORO_SECTIONS.map(sec =>
    SAPPORO_SIGN_TEXTS[sec.key].map(t =>
      t.includes('1989')
        ? createSignTexture(t, '#0a1430', '#e8f4ff', '#7ab8ff', false)
        : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
    )
  );

  const sapporoLamps = [];
  for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
    const g = new THREE.Group();
    const steelGeos = [];
    const snowCapGeos = [];
    const lampGeos = [];
    // 間隔の中ほどにもう1組置いて、光だまりを連ねる
    [0, -CONFIG.ARCH_SPACING / 2].forEach(lz => [-1, 1].forEach(s => {
      const px = s * 10.9;
      addCylinderToGeoList(steelGeos, 0.1, 0.16, 8.8, 8, px, 4.4, lz);
      // 二灯式：道路側と歩道側に腕を伸ばす
      addBoxToGeoList(steelGeos, 3.0, 0.12, 0.12, px, 8.6, lz);
      [-1, 1].forEach(arm => {
        addBoxToGeoList(lampGeos, 0.8, 0.2, 0.44, px + arm * 1.4, 8.45, lz);
        // 道路側の灯だけが路面に光を落とす（歩道側は roadGlow が範囲外として省く）
        addRoadLight(g, px + arm * 1.4, 8.45, lz, i % 2 === 0 ? 0xfff0d8 : 0xffb35a, { pool: true });
        addBoxToGeoList(snowCapGeos, 0.9, 0.12, 0.5, px + arm * 1.4, 8.72, lz);
      });
    }));
    if (i % 4 === 1) {
      addBoxToGeoList(steelGeos, 0.42, 9.2, 0.42, -10.5, 4.6, 0.6);
      addBoxToGeoList(steelGeos, 11.6, 0.4, 0.36, -5.2, 9.1, 0.6);
      addBoxToGeoList(snowCapGeos, 11.6, 0.18, 0.5, -5.2, 9.38, 0.6);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10.2, 2.4),
        new THREE.MeshBasicMaterial({ map: sapporoSignTexs[0][0], side: THREE.DoubleSide, toneMapped: false })
      );
      sign.position.set(-4.9, 7.7, 0.82);
      g.add(sign);
      g.userData.sign = sign;
      g.userData.signSlot = Math.floor(i / 4) % 2;
      g.userData.signSection = -1;
    }
    // 灯具は1基ぶんを1メッシュに結合する（8灯で描画1回）
    g.add(new THREE.Mesh(mergeGeos(lampGeos), i % 2 === 0 ? lampMat : sodiumLampMat));
    g.add(new THREE.Mesh(mergeGeos(steelGeos), sharedMat.steel));
    g.add(new THREE.Mesh(mergeGeos(snowCapGeos), snowMat));
    g.position.z = -i * CONFIG.ARCH_SPACING;
    sapporoGroup.add(g);
    sapporoLamps.push(g);
  }

  return { sapporoLamps, sapporoSignTexs };
}
