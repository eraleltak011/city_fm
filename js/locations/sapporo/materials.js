// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildSapporoMaterials(ctx) {
  const {
    createBayshoreBuildingMaterial,
    createShinjukuCommercialMaterial,
    createOfficeTowerMaterial,
    makeHDRNeonMat,
  } = ctx;
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x6d7790, roughness: 0.92, metalness: 0.02, emissive: 0x151c2c, emissiveIntensity: 1.0 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x9aa4bb, roughness: 0.8, metalness: 0.05, emissive: 0x1c2436, emissiveIntensity: 1.0 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x5a6070, roughness: 0.7, metalness: 0.2 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2a221e, roughness: 0.9, metalness: 0.05 });
  const houseWallMats = [
    new THREE.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.85, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.85, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0x5a4c3a, roughness: 0.85, metalness: 0.05 })
  ];
  const darkConc = new THREE.MeshStandardMaterial({ color: 0x1a1b28, roughness: 0.82, metalness: 0.15 });
  const warmWinMat = makeHDRNeonMat(0xffcf8a, 1.6);
  const lobbyGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.12 });
  const lampMat = makeHDRNeonMat(0xfff0d8, 2.4);
  const sodiumLampMat = makeHDRNeonMat(0xffb35a, 2.2);
  const illumWarmMat = makeHDRNeonMat(0xffe2a0, 2.6);
  const illumBlueMat = makeHDRNeonMat(0x7ab8ff, 2.6);
  const illumPinkMat = makeHDRNeonMat(0xff8ad8, 2.4);

  const officeFacades = [
    createOfficeTowerMaterial('#9fd4ff'),
    createOfficeTowerMaterial('#ffd7a0'),
    createBayshoreBuildingMaterial('#7ae7ff'),
    createBayshoreBuildingMaterial('#ffb36b')
  ];
  const neonFacades = [
    createShinjukuCommercialMaterial('#ff4fc6'),
    createShinjukuCommercialMaterial('#01cdfe'),
    createShinjukuCommercialMaterial('#ffb830')
  ];

  return { groundMat, walkMat, curbMat, trunkMat, houseWallMats, darkConc, warmWinMat, lobbyGlassMat, lampMat, sodiumLampMat, illumWarmMat, illumBlueMat, illumPinkMat, officeFacades, neonFacades };
}
