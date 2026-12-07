import { isMobileDevice } from '../../config.js';

// 遠景は建物の躯体と屋根を残し、個別の看板・設備を省く。
export function markAtamiDetail(group, coreMaterials) {
  if (!isMobileDevice) return;
  group.userData.atamiDetails = group.children.filter(child =>
    child.isMesh && !coreMaterials.includes(child.material) &&
    (child.material.map || child.material.name === 'atami-detail'));
  group.userData.atamiDetailShown = true;
}

export function updateAtamiDetail(group) {
  const details = group.userData.atamiDetails;
  if (!details) return;
  const show = group.position.z > -180;
  if (show === group.userData.atamiDetailShown) return;
  group.userData.atamiDetailShown = show;
  for (const detail of details) detail.visible = show;
}
