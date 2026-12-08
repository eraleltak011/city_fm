import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../materials.js';

// 小さな港と湯屋。運転席から低い位置で読める形を、材質ごとに結合する。
export function buildShoreLife({ atamiGroup, atamiMat, shopWindowMat }) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x514033, roughness: 0.95 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x44484a, roughness: 0.85 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0xc3b99d, roughness: 0.9 });
  const water = new THREE.MeshStandardMaterial({ color: 0x598c88, roughness: 0.3, metalness: 0.1 });
  wood.userData.daylight = { color: 0x9c7954 };
  roof.userData.daylight = { color: 0x777b75 };
  canvas.userData.daylight = { color: 0xe9dfc7 };
  water.userData.daylight = { color: 0x6dc2b4 };
  function add(group, geos, mat) {
    const geometry = mergeGeos(geos);
    if (geometry) group.add(new THREE.Mesh(geometry, mat));
  }
  function fishingHut() {
    const g = new THREE.Group(), boards = [], roofs = [], hulls = [], lit = [];
    // 護岸の外に建つ小屋と海へ延びる桟橋。
    addBoxToGeoList(boards, 7, 4.2, 7, -25, 2.1, 0);
    addBoxToGeoList(roofs, 8.3, 0.3, 8, -25, 4.4, 0, 0, 0, 0.12);
    addBoxToGeoList(lit, 0.08, 1.4, 2.2, -21.46, 2.1, 0);
    addBoxToGeoList(boards, 14, 0.45, 3.6, -32, -0.25, 5);
    for (const x of [-27, -33, -38]) for (const z of [3.7, 6.3])
      addBoxToGeoList(boards, 0.3, 3.2, 0.3, x, -1.8, z);
    // 手前の小舟、船縁と船首。海面上に固定して桟橋につなぐ。
    addBoxToGeoList(hulls, 2.5, 0.7, 6.5, -36, -2.9, -2);
    addBoxToGeoList(boards, 0.16, 0.42, 6.6, -34.7, -2.35, -2);
    addBoxToGeoList(boards, 0.16, 0.42, 6.6, -37.3, -2.35, -2);
    addBoxToGeoList(boards, 2.5, 0.15, 0.35, -36, -2.25, -1);
    // 竿と浮き球はシルエットを優先。
    addBoxToGeoList(boards, 0.09, 7, 0.09, -22.1, 3.5, 3, 0, 0, -0.42);
    addBoxToGeoList(hulls, 0.7, 0.7, 0.7, -22.2, 0.6, -3.3);
    add(g, boards, wood); add(g, roofs, roof); add(g, hulls, canvas); add(g, lit, shopWindowMat);
    atamiGroup.add(g); return g;
  }
  function bathhouse() {
    const g = new THREE.Group(), timber = [], roofs = [], plaster = [], lit = [];
    // 湯屋の入口は道路側、露天風呂はその奥。
    addBoxToGeoList(plaster, 8, 5.6, 15, 20, 2.8, 0);
    addBoxToGeoList(roofs, 9.5, 0.35, 16.2, 20, 5.8, 0);
    addBoxToGeoList(roofs, 5, 0.3, 7, 15.5, 3.35, 2);
    for (const z of [-1, 5]) addBoxToGeoList(timber, 0.25, 3.3, 0.25, 13.3, 1.65, z);
    addBoxToGeoList(lit, 0.08, 2.1, 4.5, 15.95, 1.25, 2);
    for (let z = -6; z <= 6; z += 1.2) addBoxToGeoList(timber, 0.12, 4.6, 0.12, 15.9, 2.5, z);
    addBoxToGeoList(timber, 4.4, 0.8, 5, 26, 0.4, -3);
    addBoxToGeoList(plaster, 3.8, 0.12, 4.4, 26, 0.85, -3);
    // 旅館の屋上に載る、少し大げさな木桶の看板。
    addCylinderToGeoList(timber, 1.55, 1.3, 2.4, 12, 18, 7.1, -3);
    addCylinderToGeoList(roofs, 1.59, 1.59, 0.12, 12, 18, 6.3, -3);
    addCylinderToGeoList(roofs, 1.59, 1.59, 0.12, 12, 18, 7.8, -3);
    add(g, timber, wood); add(g, roofs, roof); add(g, plaster, canvas); add(g, lit, shopWindowMat);
    const bath = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.06, 4.1), water);
    bath.position.set(26, 0.94, -3); g.add(bath);
    atamiGroup.add(g); return g;
  }
  return { fishingHuts: [fishingHut(), fishingHut()], bathhouse: bathhouse() };
}
