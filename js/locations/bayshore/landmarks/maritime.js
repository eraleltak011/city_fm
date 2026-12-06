import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';
import { addWaterfrontSign } from './waterfrontCommon.js';

// 船の科学館をモチーフに、船首・デッキ・煙突・マストでシルエットを変える。
export function buildMaritimeMuseum({ group }, palette) {
  const g = new THREE.Group();
  g.name = 'odaiba-maritime-museum';
  const hull = new THREE.Shape();
  hull.moveTo(-13, 40); hull.lineTo(-13, -31); hull.lineTo(-8, -43);
  hull.lineTo(0, -52); hull.lineTo(8, -43); hull.lineTo(13, -31);
  hull.lineTo(13, 40); hull.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hull, { depth: 8, bevelEnabled: false });
  hullGeo.rotateX(Math.PI / 2); hullGeo.translate(0, 8, 0);
  g.add(new THREE.Mesh(hullGeo, palette.ivory));
  const walls = [], windows = [], trim = [], mast = [];
  addBoxToGeoList(walls, 35, 3, 110, 0, -1.8, 0);
  for (let deck = 0; deck < 3; deck++) {
    addBoxToGeoList(walls, 22 - deck * 3, 3, 65 - deck * 14, 0, 9.5 + deck * 3.5, 4);
    addBoxToGeoList(windows, 22.3 - deck * 3, 1.2, 58 - deck * 14, 0, 10 + deck * 3.5, 4);
    addBoxToGeoList(trim, 25 - deck * 3, 0.35, 70 - deck * 14, 0, 11.2 + deck * 3.5, 4);
  }
  addBoxToGeoList(trim, 7, 10, 9, 0, 23, 15, -0.15);
  addBoxToGeoList(mast, 0.4, 17, 0.4, 0, 26, -19);
  addBoxToGeoList(mast, 12, 0.3, 0.3, 0, 30, -19);
  addBoxToGeoList(mast, 7, 0.3, 0.3, 0, 34, -19);
  addMerged(g, walls, palette.ivory); addMerged(g, windows, palette.window);
  addMerged(g, trim, palette.coral); addMerged(g, mast, sharedMat.silverMetal);
  addWaterfrontSign(g, 'MARITIME MUSEUM', 8.8, 26, -13.2);
  // 芝浦の左海上。近い船の航路（x=-28〜-76）と対岸スカイラインの間。
  g.position.x = -118;
  group.add(g);
  return g;
}
