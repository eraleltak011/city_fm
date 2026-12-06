// =========================================================================
// 共有プロシージャルテクスチャ・マテリアルプール（互換窓口）
//   中身は js/materials/ に分割した。ここは読み込み時に共有インスタンスを1回だけ作り
//   （createMaterialPools の並び＝元の生成順）、既存の export 名でそのまま公開する。
//   部品の追加・変更は js/materials/README.md を参照。
// =========================================================================
// 元のファイルと同じ順に依存モジュールを評価させるため、元の import を残す
import 'three';
import 'three/addons/utils/BufferGeometryUtils.js';

import { createMaterialPools } from './materials/pools.js';
import { buildRooftopBillboard as buildRooftopBillboardWith } from './materials/rooftopAds.js';

// 生成しない補助（関数・データ）
export { mergeGeos, addBoxToGeoList, addCylinderToGeoList } from './materials/geometry.js';
export { makeHDRNeonMat } from './materials/neon.js';
export { createSignTexture } from './materials/signs.js';
export { createBayshoreBuildingMaterial } from './materials/facades/bayshoreHotel.js';
export { createOnsenHotelMaterial } from './materials/facades/onsenHotel.js';
export { createShinjukuCommercialMaterial } from './materials/facades/shinjukuCommercial.js';
export { createOfficeTowerMaterial } from './materials/facades/officeTower.js';
export { updateWindowLife } from './materials/facade.js';
export { createRooftopAdTexture, rooftopAdPresets } from './materials/rooftopAds.js';

// 共有インスタンス（元と同じ評価タイミングで1回だけ作る）
const pools = createMaterialPools();

export const sharedMat = pools.sharedMat;
export const aviationBeaconMat = pools.aviationBeaconMat;
export const bayshoreBuildMats = pools.bayshoreBuildMats;
export const shinjukuShopMats = pools.shinjukuShopMats;
export const officeTowerMats = pools.officeTowerMats;
export const signalMats = pools.signalMats;
export const rooftopChaseMats = pools.rooftopChaseMats;
export const rooftopAdMaterials = pools.rooftopAdMaterials;

// 80s巨大ルーフトップ広告看板ビルダー（共有の材質を渡して呼ぶ）
export function buildRooftopBillboard(width = 14, height = 7, adIndex = 0, facingAngle = 0) {
  return buildRooftopBillboardWith(pools, width, height, adIndex, facingAngle);
}
