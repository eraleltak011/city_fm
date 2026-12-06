// 昼夜の切替時だけ材質を更新する。夜の色は保持し、往復で色が累積しないようにする。
export function buildAtamiDaylight({ atamiGroup, surfFoamMat }) {
  const materials = new Map();
  atamiGroup.traverse(object => {
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      if (!material?.isMeshStandardMaterial || materials.has(material)) continue;
      const daylight = material.userData.daylight || (material.emissiveMap
        ? { color: 0xf2f1df, emissiveIntensity: material.emissiveIntensity * 0.22 }
        : null);
      if (!daylight) continue;
      materials.set(material, {
        color: material.color.clone(), emissiveIntensity: material.emissiveIntensity, daylight
      });
    }
  });
  const nightFoamColor = surfFoamMat.color.clone();
  let active = false;
  return function setAtamiDaylight(enabled) {
    if (enabled === active) return;
    active = enabled;
    if (enabled) surfFoamMat.color.setHex(0xeffff9);
    else surfFoamMat.color.copy(nightFoamColor);
    materials.forEach((base, material) => {
      if (enabled) {
        material.color.setHex(base.daylight.color);
        material.emissiveIntensity = base.daylight.emissiveIntensity ?? base.emissiveIntensity * 0.15;
      } else {
        material.color.copy(base.color);
        material.emissiveIntensity = base.emissiveIntensity;
      }
    });
  };
}
