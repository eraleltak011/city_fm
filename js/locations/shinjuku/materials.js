// =========================================================================
// 新宿固有の材質
//   生成は関数の中だけ。呼ぶ順番＝材質の生成順（material.id の順）なので、
//   index.js / landmarks/index.js の呼び出し位置を変えないこと。
// =========================================================================
import * as THREE from 'three';
import { makeHDRNeonMat } from '../../materials.js';

// 区間専用景観の灯り（西新宿オフィスより前に作る）
export function buildLandmarkLightMaterials() {
  const warm = makeHDRNeonMat(0xffc479, 1.8);
  const green = makeHDRNeonMat(0x71de92, 1.4);
  return { warm, green };
}

// 伊勢丹・花園神社・思い出横丁の材質（大ガードの後、伊勢丹の前に作る）
export function buildStreetLandmarkMaterials() {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc3ab88, roughness: 0.8,
    emissive: 0x59432c, emissiveIntensity: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x403028, roughness: 0.92,
    emissive: 0x25130b, emissiveIntensity: 0.3 });
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xb82d25, roughness: 0.65,
    emissive: 0x69150b, emissiveIntensity: 0.45 });
  const lanternMat = makeHDRNeonMat(0xff5e32, 1.65);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x202c32, roughness: 0.85 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x29465b, roughness: 1,
    emissive: 0x10212e, emissiveIntensity: 0.4 });
  return { stoneMat, woodMat, vermilionMat, lanternMat, roofMat, curtainMat };
}

// 交差点・街路設備の材質（歩道ブロックの後、交差点の前に作る）
export function buildStreetMaterials() {
  const crossRoadMat = new THREE.MeshStandardMaterial({
    color: 0x222336, // 洗練された濃色アスファルト（本線0x141322との明瞭なコントラスト・質感改善）
    roughness: 0.38,
    metalness: 0.22
  });
  const crossCenterLineMat = makeHDRNeonMat(0xff9c38, 1.4);
  const mailboxMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.35, metalness: 0.4 });
  const phoneBoothMat = new THREE.MeshStandardMaterial({ color: 0x196f3d, roughness: 0.35, metalness: 0.45 });
  const phoneMat = makeHDRNeonMat(0x05ffa1, 2.2);
  return { crossRoadMat, crossCenterLineMat, mailboxMat, phoneBoothMat, phoneMat };
}
