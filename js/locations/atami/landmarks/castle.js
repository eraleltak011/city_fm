// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildCastle(ctx) {
  const {
    atamiMat,
    shopWindowMat,
    castleGoldMat,
    hillY,
    atamiGroup,
  } = ctx;
  const castleHill = new THREE.Group();
  let ropewayGondola = null;
  const ropewayStart = new THREE.Vector3();
  const ropewayEnd = new THREE.Vector3();
  (() => {
    const g = castleHill;
    // 石垣（台形の四角錐台）
    const baseGeo = new THREE.CylinderGeometry(9.5, 13, 7, 4, 1);
    baseGeo.rotateY(Math.PI / 4);
    const base = new THREE.Mesh(baseGeo, atamiMat.stone);
    base.position.y = 3.0;
    g.add(base);

    // 天守閣：白壁の層＋反り屋根（4段）
    const tiers = [[12, 4.2], [9.6, 3.8], [7.4, 3.4], [5.4, 3.2]];
    let y = 6.5;
    const wallGeos = [];
    const roofGeos = [];
    const winGeos = [];
    tiers.forEach(([size, h], idx) => {
      addBoxToGeoList(wallGeos, size, h, size * 0.85, 0, y + h / 2, 0);
      // 窓列（四方）
      addBoxToGeoList(winGeos, size * 0.7, 0.5, 0.08, 0, y + h * 0.55, size * 0.425 + 0.05);
      addBoxToGeoList(winGeos, size * 0.7, 0.5, 0.08, 0, y + h * 0.55, -size * 0.425 - 0.05);
      addBoxToGeoList(winGeos, 0.08, 0.5, size * 0.6, -size / 2 - 0.05, y + h * 0.55, 0);
      addBoxToGeoList(winGeos, 0.08, 0.5, size * 0.6, size / 2 + 0.05, y + h * 0.55, 0);
      y += h;
      const roof = new THREE.ConeGeometry(size * 0.86, idx === tiers.length - 1 ? 3.6 : 1.9, 4, 1);
      roof.rotateY(Math.PI / 4);
      roof.scale(1, 1, 0.85);
      roof.translate(0, y + (idx === tiers.length - 1 ? 1.8 : 0.95), 0);
      roofGeos.push(roof);
      y += idx === tiers.length - 1 ? 0 : 0.9;
    });
    g.add(new THREE.Mesh(mergeGeos(wallGeos), atamiMat.castleWall));
    g.add(new THREE.Mesh(mergeGeos(roofGeos), atamiMat.castleRoof));
    g.add(new THREE.Mesh(mergeGeos(winGeos), castleGoldMat));
    // 金の鯱
    [-1, 1].forEach(s => {
      const shachi = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 6), castleGoldMat);
      shachi.position.set(s * 1.6, y + 3.3, 0);
      shachi.rotation.z = s * 0.4;
      g.add(shachi);
    });

    // ロープウェイ（山頂駅⇄中腹駅）
    ropewayStart.set(-7, 9.5, 6);
    const bottomX = 64;
    const castleX = 168;
    ropewayEnd.set(bottomX - castleX, hillY(bottomX) - hillY(castleX) + 6.5, 24);
    const dir = new THREE.Vector3().subVectors(ropewayEnd, ropewayStart);
    const len = dir.length();
    [-0.6, 0.6].forEach(off => {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 4), atamiMat.cable);
      cable.position.copy(ropewayStart).add(ropewayEnd).multiplyScalar(0.5);
      cable.position.z += off;
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      g.add(cable);
    });
    // 両端の駅舎
    const stationGeos = [];
    addBoxToGeoList(stationGeos, 4.5, 3.4, 5, ropewayStart.x, ropewayStart.y - 2.4, ropewayStart.z);
    addBoxToGeoList(stationGeos, 4.5, 3.4, 5, ropewayEnd.x, ropewayEnd.y - 2.4, ropewayEnd.z);
    addBoxToGeoList(stationGeos, 4.5, 12, 5, ropewayEnd.x, ropewayEnd.y - 10, ropewayEnd.z);
    g.add(new THREE.Mesh(mergeGeos(stationGeos), atamiMat.hotelBase));

    const gondola = new THREE.Group();
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 1.6), atamiMat.gondola);
    cabin.position.y = -1.6;
    const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.6, 1.64), shopWindowMat);
    cabinWin.position.y = -1.3;
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), sharedMat.steel);
    hanger.position.y = -0.45;
    gondola.add(cabin, cabinWin, hanger);
    g.add(gondola);
    ropewayGondola = gondola;

    g.position.set(castleX, hillY(castleX) - 0.5, -250);
    atamiGroup.add(g);
  })();

  return { castleHill, ropewayGondola, ropewayStart, ropewayEnd };
}
