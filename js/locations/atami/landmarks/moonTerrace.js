// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, createSignTexture, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildMoonTerrace(ctx) {
  const {
    atamiLandmarkGroup,
    signPlane,
    addMerged,
    whiteMat,
    moonGold,
    uplightBlue,
  } = ctx;
  const moonTerrace = new THREE.Group();
  let moonBellPivot = null;
  (() => {
    const g = moonTerrace;
    // 海上デッキ
    const deckGeos = [];
    addBoxToGeoList(deckGeos, 20, 0.5, 30, -29, -0.05, 0);
    for (let z = -13; z <= 13; z += 6.5) {
      [-21, -37].forEach(x => addCylinderToGeoList(deckGeos, 0.4, 0.4, 3.6, 8, x, -2.1, z));
    }
    addMerged(g, deckGeos, sharedMat.concrete);

    // 白いアーチ回廊（半円アーチを5連）
    const archGeos = [];
    for (let i = 0; i < 5; i++) {
      const arc = new THREE.TorusGeometry(4.2, 0.22, 6, 20, Math.PI);
      arc.rotateY(Math.PI / 2);
      arc.translate(-26, 0.2, -10 + i * 5);
      archGeos.push(arc);
    }
    addBoxToGeoList(archGeos, 0.3, 0.3, 21, -26, 4.4, 0);
    addMerged(g, archGeos, whiteMat);

    // 三日月モニュメント（ポール上の金色の月）
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 7.5, 8), whiteMat);
    pole.position.set(-33, 3.75, 6);
    const moon = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.38, 10, 32, Math.PI * 1.25), moonGold);
    moon.rotation.set(0, Math.PI / 2, -0.9);
    moon.position.set(-33, 9.6, 6);
    g.add(pole, moon);

    // 愛の鐘（小さな鐘楼）
    const towerGeos = [];
    [-1, 1].forEach(s => addBoxToGeoList(towerGeos, 0.3, 4.2, 0.3, -33, 2.1, -6 + s * 1.2));
    addBoxToGeoList(towerGeos, 0.5, 0.3, 3.0, -33, 4.3, -6);
    addMerged(g, towerGeos, whiteMat);
    moonBellPivot = new THREE.Group();
    moonBellPivot.position.set(-33, 4.15, -6);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 0.8, 12, 1, true), moonGold);
    bell.position.y = -0.45;
    moonBellPivot.add(bell);
    g.add(moonBellPivot);

    // デッキ縁のブルーアップライト＆手すり
    const upGeos = [];
    for (let z = -14; z <= 14; z += 3.5) addBoxToGeoList(upGeos, 0.5, 0.1, 0.5, -38.6, 0.25, z);
    addMerged(g, upGeos, uplightBlue);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 30), sharedMat.silverMetal);
    rail.position.set(-38.9, 1.2, 0);
    g.add(rail);

    const sign = signPlane(createSignTexture('MOON TERRACE', '#0b0a24', '#ffe39a', '#7a7cff', false), 7.2, 1.8);
    sign.rotation.y = Math.PI / 2;
    sign.position.set(-20.2, 1.8, -12);
    g.add(sign);
    atamiLandmarkGroup.add(g);
  })();

  return { moonTerrace, moonBellPivot };
}
