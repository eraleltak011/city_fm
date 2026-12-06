// 屋上設備（呼ばれたときだけ生成する）
import * as THREE from 'three';
import { sharedMat, aviationBeaconMat, addBoxToGeoList } from '../../../materials.js';

// お台場ホテル屋上機器＆構造体（マージ結合リストに追加）
export function buildBayshoreRooftop(g, roofW, roofD, roofY, concGeos, steelGeos, options = {}) {
  // 1. 屋上床面＆パラペット4辺＆笠木（コンクリートジオメトリリストに追加）
  const parH = 0.85;
  const parThick = 0.35;
  addBoxToGeoList(concGeos, roofW - 0.2, 0.25, roofD - 0.2, 0, roofY + 0.12, 0);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, roofD / 2 - parThick / 2);
  addBoxToGeoList(concGeos, roofW, parH, parThick, 0, roofY + parH / 2, -roofD / 2 + parThick / 2);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, -roofW / 2 + parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, parThick, parH, roofD - parThick * 2, roofW / 2 - parThick / 2, roofY + parH / 2, 0);
  addBoxToGeoList(concGeos, roofW + 0.15, 0.12, roofD + 0.15, 0, roofY + parH + 0.06, 0);

  // 2. エレベーター機械室（ペントハウスボックス）
  const phW = Math.max(3.2, roofW * 0.32);
  const phD = Math.max(3.2, roofD * 0.32);
  const phH = 2.4;
  addBoxToGeoList(concGeos, phW, phH, phD, roofW * 0.12, roofY + phH / 2, -roofD * 0.08);

  // 3. 給水塔スタンド脚＆室外機（スチールジオメトリリストに追加）
  const phX = roofW * 0.12;
  const phZ = -roofD * 0.08;
  const tankX = -roofW * 0.22;
  const tankZ = roofD * 0.18;
  if (options.hasWaterTower !== false) {
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([lx, lz]) => {
      addBoxToGeoList(steelGeos, 0.14, 1.4, 0.14, tankX + lx, roofY + 0.7, tankZ + lz);
    });
    // 給水塔タンク本体
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 12), sharedMat.tankSteel);
    tank.position.set(tankX, roofY + 2.3, tankZ);
    g.add(tank);
  }

  // 室外機
  const hvacCount = options.hvacCount || 2;
  for (let k = 0; k < hvacCount; k++) {
    addBoxToGeoList(steelGeos, 1.5, 1.1, 1.1, -roofW * 0.2 + k * 1.8, roofY + 0.55, -roofD * 0.22);
  }

  // 4. アンテナ尖塔＆赤色航空障害灯
  const mastH = 4.8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, mastH, 8), sharedMat.silverMetal);
  mast.position.set(phX, roofY + phH + mastH / 2, phZ);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), aviationBeaconMat);
  beacon.position.set(phX, roofY + phH + mastH + 0.2, phZ);
  g.add(mast, beacon);
}
