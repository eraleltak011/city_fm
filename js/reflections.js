// =========================================================================
// 実写の夜景HDRIを映す材質の登録（車の塗装・ガラス・メッキ、ビルの窓とガラス）。
//   シーン全体の環境マップ（scene.environment）は手描きの街のまま（路面・水面の照りの色を変えない）。
//   ここに登録した光る材質だけ、graphics.js の rebuildEnvironment が作る「夜景HDRI＋手描きの街」を
//   material.envMap に差す。昼・HDRIを読めないときは null（＝scene.environment に戻る）。
// 読み込み時には何も生成しない。
// =========================================================================
const materials = new Set();
let current = null;

function assign(material, texture) {
  const changedKind = !material.envMap !== !texture;
  material.envMap = texture;
  if (changedKind) material.needsUpdate = true;
}

export function useCityReflections(material) {
  materials.add(material);
  if (current) assign(material, current);
  return material;
}

// 捨てた街の材質を登録から外す（js/cities.js の disposeCity）
export function releaseCityReflections(material) {
  materials.delete(material);
}

export function setCityReflections(texture) {
  current = texture;
  for (const material of materials) assign(material, texture);
}
