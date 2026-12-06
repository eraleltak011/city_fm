// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildHouseFactory(ctx) {
  const { mergeGeos, addBoxToGeoList, snowMat, houseWallMats, darkConc, warmWinMat } = ctx;
  function createHouses(i, side) {
    const g = new THREE.Group();
    const count = 2 + (i % 2);
    for (let k = 0; k < count; k++) {
      const hw = 7 + (k + i) % 3;
      const hd = 8;
      const hh = 5.6 + ((k + i) % 2) * 2.8;
      const zc = -10 + k * (22 / count) + 3;
      const xc = side * (16 + hd / 2 + ((i + k) % 3) * 3);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(hd, hh, hw), houseWallMats[(i + k) % houseWallMats.length]);
      wall.position.set(xc, hh / 2, zc);
      g.add(wall);
      // 急勾配の切妻屋根（棟は道路と直交）を雪で覆う
      const roofGeos = [];
      const pitch = 0.62;
      const half = hw / 2 + 0.5;
      const slabL = half / Math.cos(pitch);
      const rise = half * Math.tan(pitch);
      addBoxToGeoList(roofGeos, hd + 0.9, 0.42, slabL, xc, hh + rise / 2, zc - half / 2, pitch, 0, 0);
      addBoxToGeoList(roofGeos, hd + 0.9, 0.42, slabL, xc, hh + rise / 2, zc + half / 2, -pitch, 0, 0);
      g.add(new THREE.Mesh(mergeGeos(roofGeos), snowMat));
      // 妻壁（屋根下の三角形）
      const tri = new THREE.Shape();
      tri.moveTo(-hw / 2, 0);
      tri.lineTo(hw / 2, 0);
      tri.lineTo(0, rise * 0.92);
      tri.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: hd, bevelEnabled: false });
      gableGeo.rotateY(Math.PI / 2);
      gableGeo.translate(xc - hd / 2, hh, zc);
      g.add(new THREE.Mesh(gableGeo, houseWallMats[(i + k) % houseWallMats.length]));
      // 窓（道路側）
      const winGeos = [];
      addBoxToGeoList(winGeos, 0.08, 1.1, hw * 0.3, xc - side * (hd / 2 + 0.04), hh * 0.3, zc - hw * 0.2);
      if ((i + k) % 2 === 0) addBoxToGeoList(winGeos, 0.08, 1.0, hw * 0.25, xc - side * (hd / 2 + 0.04), hh * 0.72, zc + hw * 0.2);
      g.add(new THREE.Mesh(mergeGeos(winGeos), warmWinMat));
      // 煙突（ストーブの煙突）
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 0.6), darkConc);
      chim.position.set(xc + side * hd * 0.2, hh + rise * 0.6 + 0.6, zc + hw * 0.25);
      g.add(chim);
    }
    return g;
  }

  return { createHouses };
}
