// =========================================================================
// 共有の材質・テクスチャのインスタンスを、元の js/materials.js と同じ順に1回だけ作る。
//   createMaterialPools() の中の並びが、そのまま生成順（材質・テクスチャの id 順と乱数の消費順）。
//   新しい共有材質は最後に足すこと。窓口 js/materials.js が読み込み時に1回だけ呼ぶ。
// =========================================================================
import * as THREE from 'three';
import { useCityReflections } from '../reflections.js';
import { createSurfaceMaps } from './surfaces.js';
import { makeHDRNeonMat } from './neon.js';
import { createBayshoreBuildingMaterial } from './facades/bayshoreHotel.js';
import { createShinjukuCommercialMaterial } from './facades/shinjukuCommercial.js';
import { createOfficeTowerMaterial } from './facades/officeTower.js';
import { createRooftopAdTexture, rooftopAdPresets } from './rooftopAds.js';

export function createMaterialPools() {
  // 1. 表面テクスチャ（固定シードの擬似乱数。Math.random は使わない）
  const concreteSurface = createSurfaceMaps('concrete');
  const steelSurface = createSurfaceMaps('steel');

  // 2. 共有材質・航空障害灯
  const sharedMat = {
    concrete: new THREE.MeshStandardMaterial({ map: concreteSurface.color, bumpMap: concreteSurface.bump, bumpScale: 0.028, color: 0x55596b, roughness: 0.94, metalness: 0.04 }),
    steel: new THREE.MeshStandardMaterial({ map: steelSurface.color, bumpMap: steelSurface.bump, bumpScale: 0.012, color: 0x59647a, roughness: 0.56, metalness: 0.74 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x0b1024, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.7 }),
    silverMetal: new THREE.MeshStandardMaterial({ color: 0xb8c8df, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.9 }),
    neonPink: makeHDRNeonMat(0xff4fc6, 2.0),
    neonCyan: makeHDRNeonMat(0x00d9ff, 2.0),
    neonAmber: makeHDRNeonMat(0xffb830, 1.9),
    neonMint: makeHDRNeonMat(0x05ffa1, 1.85),
    neonRed: makeHDRNeonMat(0xff2855, 2.15),
    neonWhite: makeHDRNeonMat(0xdff8ff, 1.95),
    neonBlue: makeHDRNeonMat(0x3894ff, 2.1),
    // 屋上設備・パラペット用共有マテリアル
    roofFloor: new THREE.MeshStandardMaterial({ color: 0x0e111a, roughness: 0.92, metalness: 0.08 }),
    tankSteel: new THREE.MeshStandardMaterial({ color: 0x485568, roughness: 0.32, metalness: 0.78 }),
    hvacBox: new THREE.MeshStandardMaterial({ color: 0x222838, roughness: 0.65, metalness: 0.45 }),
    trussSteel: new THREE.MeshStandardMaterial({ color: 0x1c2030, roughness: 0.48, metalness: 0.75 }),
    parapetCap: new THREE.MeshStandardMaterial({ color: 0x30364d, roughness: 0.4, metalness: 0.6 })
  };

  useCityReflections(sharedMat.darkGlass);
  useCityReflections(sharedMat.silverMetal);

  // 航空障害灯用共有HDRネオンマテリアル（全塔一括で同調明滅制御）
  const aviationBeaconMat = makeHDRNeonMat(0xff1828, 3.2);

  // 3. 沿道ビルの窓材質（材質ごとの固定シードで描く。Math.random は使わない）・信号
  const bayshoreBuildMats = [
    createBayshoreBuildingMaterial('#ff71ce'),
    createBayshoreBuildingMaterial('#01cdfe'),
    createBayshoreBuildingMaterial('#ffd166')
  ];

  const shinjukuShopMats = [
    createShinjukuCommercialMaterial('#ff55b8'),
    createShinjukuCommercialMaterial('#01cdfe'),
    createShinjukuCommercialMaterial('#ffb830'),
    createShinjukuCommercialMaterial('#05ffa1')
  ];

  const officeTowerMats = [
    createOfficeTowerMaterial('#01cdfe'),
    createOfficeTowerMaterial('#ff71ce')
  ];

  const signalMats = {
    green: makeHDRNeonMat(0x00ffaa, 2.2),
    yellow: makeHDRNeonMat(0xffcc22, 2.2),
    red: makeHDRNeonMat(0xff2244, 2.2),
    off: new THREE.MeshBasicMaterial({ color: 0x161824 })
  };

  // 4. 屋上広告
  // =========================================================================
  // 80s巨大ルーフトップ広告看板＆チェイス点滅用マテリアルプール
  // =========================================================================

  // 外枠チェイス点滅用HDRマテリアル（4フェーズ循環・Zero-Allocation一括更新）
  const rooftopChaseMats = [
    makeHDRNeonMat(0xff1866, 3.0),
    makeHDRNeonMat(0x00e5ff, 3.0),
    makeHDRNeonMat(0xffcc00, 3.0),
    makeHDRNeonMat(0x05ffa1, 3.0)
  ];

  const rooftopAdMaterials = rooftopAdPresets.map(preset => {
    const tex = createRooftopAdTexture(preset);
    return new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.DoubleSide,
      toneMapped: false
    });
  });

  return {
    sharedMat,
    aviationBeaconMat,
    bayshoreBuildMats,
    shinjukuShopMats,
    officeTowerMats,
    signalMats,
    rooftopChaseMats,
    rooftopAdMaterials
  };
}
