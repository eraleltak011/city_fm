import * as THREE from 'three';
import { sharedMat, aviationBeaconMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { addMerged } from './common.js';

// 芝浦ループから橋へ向かう海上の小さな灯台。船の航路と対岸ビル群の間に置く。
export function buildLighthouse({ group }, palette) {
  const g = new THREE.Group();
  g.name = 'odaiba-lighthouse';
  const stone = [], white = [], red = [], metal = [];
  addCylinderToGeoList(stone, 9, 10, 2.2, 12, 0, -2.3, 0);
  addCylinderToGeoList(white, 3.0, 3.8, 14, 12, 0, 5.8, 0);
  addCylinderToGeoList(red, 3.15, 3.4, 2.0, 12, 0, 8.5, 0);
  addCylinderToGeoList(white, 4.2, 4.2, 0.7, 12, 0, 13.2, 0);
  addCylinderToGeoList(red, 3.1, 3.6, 1.2, 12, 0, 17, 0);
  addCylinderToGeoList(red, 0, 3.4, 2.7, 12, 0, 18.8, 0);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    addBoxToGeoList(metal, 0.13, 1.1, 0.13, Math.cos(a) * 3.7, 14.1, Math.sin(a) * 3.7);
  }
  addMerged(g, stone, palette.stone); addMerged(g, white, palette.ivory);
  addMerged(g, red, palette.coral); addMerged(g, metal, sharedMat.silverMetal);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 2.7, 12), sharedMat.neonAmber);
  lantern.position.y = 15.1;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), aviationBeaconMat);
  beacon.position.y = 20.3;
  g.add(lantern, beacon);
  g.position.x = -98;
  group.add(g);
  return g;
}
