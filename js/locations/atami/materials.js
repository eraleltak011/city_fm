// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createOnsenHotelMaterial, makeHDRNeonMat } from '../../materials.js';

export function buildAtamiMaterials(ctx) {
  const atamiMat = {
    embankment: new THREE.MeshStandardMaterial({ color: 0x15141f, roughness: 0.88, metalness: 0.1 }),
    seawall: new THREE.MeshStandardMaterial({ color: 0x1d1c2a, roughness: 0.8, metalness: 0.12 }),
    hill: new THREE.MeshStandardMaterial({ color: 0x08110f, roughness: 0.95, metalness: 0.05 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0x24222f, roughness: 0.6, metalness: 0.2 }),
    rail: new THREE.MeshStandardMaterial({ color: 0xc9d4e6, roughness: 0.35, metalness: 0.7 }),
    palmTrunk: new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9, metalness: 0.05 }),
    palmFrond: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x244c2c, roughness: 0.7, metalness: 0.1, emissive: 0x05221a, emissiveIntensity: 0.6 }),
    pineFoliage: new THREE.MeshStandardMaterial({ color: 0x0c2a1c, roughness: 0.85, metalness: 0.05, emissive: 0x031a10, emissiveIntensity: 0.5 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x3b3a45, roughness: 0.9, metalness: 0.05 }),
    castleWall: new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.6, metalness: 0.05, emissive: 0x8fa6d6, emissiveIntensity: 0.45 }),
    castleRoof: new THREE.MeshStandardMaterial({ color: 0x1f3a3c, roughness: 0.5, metalness: 0.4, emissive: 0x0a1c20, emissiveIntensity: 0.5 }),
    hotelBase: new THREE.MeshStandardMaterial({ color: 0x1a1928, roughness: 0.8, metalness: 0.15 }),
    shopWood: new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.85, metalness: 0.05 }),
    shopRoof: new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.6, metalness: 0.35 }),
    houseDark: new THREE.MeshStandardMaterial({ color: 0x15161f, roughness: 0.85, metalness: 0.1 }),
    hullWhite: new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: 0.35, metalness: 0.3 }),
    cable: new THREE.MeshBasicMaterial({ color: 0x4a5068 }),
    gondola: new THREE.MeshStandardMaterial({ color: 0xc8283c, roughness: 0.4, metalness: 0.4 })
  };
  const lanternMat = makeHDRNeonMat(0xffad6a, 0.9);
  const norenMat = new THREE.MeshStandardMaterial({ color: 0x66505a, roughness: 0.95, side: THREE.DoubleSide });
  const shopWindowMat = makeHDRNeonMat(0xffd9a0, 0.8);
  const lobbyGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.2, metalness: 0.6, emissive: 0xffb070, emissiveIntensity: 0.32 });
  const sodiumLampMat = makeHDRNeonMat(0xffb35a, 2.3);
  const beachUplightMat = makeHDRNeonMat(0xffd49a, 0.55);
  const houseLightMat = makeHDRNeonMat(0xffcf8a, 1.6);
  const castleGoldMat = makeHDRNeonMat(0xffcc55, 2.0);
  const mastLightMat = makeHDRNeonMat(0xf2f6ff, 2.4);
  const lighthouseRedMat = makeHDRNeonMat(0xff2840, 3.0);
  const lighthouseGreenMat = makeHDRNeonMat(0x20ff8a, 3.0);
  const islandBeaconMat = makeHDRNeonMat(0xffffff, 3.0);

  // 温泉ホテルの外壁（お台場のガラス張りとは違う、タイル壁＋障子の灯りの昭和ホテル）
  const atamiHotelMats = [
    createOnsenHotelMaterial('#ff4a2a'),
    createOnsenHotelMaterial('#ffb35a'),
    createOnsenHotelMaterial('#7ae7ff')
  ];

  // 日中の自然色。夜の材質値はdaylight側で保存・復元する。
  const dayColors = {
    embankment: 0xbdcdd0, seawall: 0xe2ece8, hill: 0x348365,
    sidewalk: 0xe9e2cc, palmTrunk: 0x98744e, palmFrond: 0x176b50,
    pineFoliage: 0x21664d, stone: 0xb5c4c0, castleWall: 0xfff8e5,
    castleRoof: 0x28665d, hotelBase: 0xf2f0de, houseDark: 0xd0c6ad,
    shopWood: 0x8c6440, shopRoof: 0x486b70
  };
  for (const [key, color] of Object.entries(dayColors)) atamiMat[key].userData.daylight = { color };

  return {
    atamiMat,
    lanternMat,
    norenMat,
    shopWindowMat,
    lobbyGlassMat,
    sodiumLampMat,
    beachUplightMat,
    houseLightMat,
    castleGoldMat,
    mastLightMat,
    lighthouseRedMat,
    lighthouseGreenMat,
    islandBeaconMat,
    atamiHotelMats,
  };
}
