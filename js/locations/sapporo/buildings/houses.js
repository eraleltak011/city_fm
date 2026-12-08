// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList } from '../../../materials.js';

// 雪国の木造住宅：道路側に妻面を向けた急勾配の切妻屋根（棟は道路と直交）、
// 玄関の風除室、窓枠と屋根裏の窓、ストーブの煙突、軒下の雪だまり。
export function buildHouseFactory(ctx) {
  const {
    snowMat,
    houseWallMats,
    darkConc,
    warmWinMat,
  } = ctx;
  function createHouses(i, side) {
    const g = new THREE.Group();
    const count = 2 + (i % 2);
    for (let k = 0; k < count; k++) {
      const hw = 7 + (k + i) % 3;
      const hd = 8;
      const hh = 5.6 + ((k + i) % 2) * 2.8;
      const zc = -10 + k * (22 / count) + 3;
      const xc = side * (16 + hd / 2 + ((i + k) % 3) * 3);
      const wallMat = houseWallMats[(i + k) % houseWallMats.length];
      const face = xc - side * (hd / 2); // 道路側の妻面
      const out = -side; // 道路側へ向かう向き
      const wallGeos = [], roofGeos = [], trimGeos = [], winGeos = [];

      // 壁と妻壁（屋根下の三角形）
      addBoxToGeoList(wallGeos, hd, hh, hw, xc, hh / 2, zc);
      const pitch = 0.62;
      const half = hw / 2 + 0.5;
      const slabL = half / Math.cos(pitch);
      const rise = half * Math.tan(pitch);
      const tri = new THREE.Shape();
      tri.moveTo(-hw / 2, 0);
      tri.lineTo(hw / 2, 0);
      tri.lineTo(0, rise * 0.92);
      tri.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: hd, bevelEnabled: false });
      gableGeo.rotateY(Math.PI / 2);
      gableGeo.translate(xc - hd / 2, hh, zc);
      wallGeos.push(gableGeo);

      // 屋根：棟へ向かって上がる2枚（手前 -z 側は -pitch、奥 +z 側は +pitch）。
      // 下に濃色の野地板を少し大きく敷き、雪の厚みと軒の小口を見せる。
      for (const s of [-1, 1]) {
        const zSlab = zc + s * half / 2;
        addBoxToGeoList(trimGeos, hd + 1.1, 0.22, slabL + 0.15, xc, hh + rise / 2 - 0.12, zSlab, s * pitch, 0, 0);
        addBoxToGeoList(roofGeos, hd + 0.9, 0.36, slabL, xc, hh + rise / 2 + 0.08, zSlab, s * pitch, 0, 0);
        // 軒先の雪の張り出し（巻きだれ）
        addBoxToGeoList(roofGeos, hd + 0.9, 0.3, 0.45, xc, hh - 0.05, zc + s * (half + 0.05));
      }
      // 棟の雪
      addBoxToGeoList(roofGeos, hd + 0.9, 0.3, 0.7, xc, hh + rise + 0.12, zc);

      // 道路側の窓（1階・2階）と屋根裏の小窓。枠・水切りは濃色。
      const floors = hh > 7 ? [1.7, 4.5] : [1.7];
      for (const y of floors) {
        for (const dz of [-hw * 0.22, hw * 0.22]) {
          if (y < 2 && dz > 0) continue; // 1階の右は風除室
          addBoxToGeoList(winGeos, 0.08, 1.15, 1.5, face + out * 0.04, y, zc + dz);
          addBoxToGeoList(trimGeos, 0.16, 0.12, 1.75, face + out * 0.07, y - 0.64, zc + dz);
          addBoxToGeoList(trimGeos, 0.12, 0.1, 1.7, face + out * 0.06, y + 0.63, zc + dz);
          addBoxToGeoList(trimGeos, 0.1, 1.15, 0.08, face + out * 0.06, y, zc + dz);
        }
      }
      const atticY = hh + rise * 0.3;
      addBoxToGeoList(winGeos, 0.08, 0.8, 0.9, face + out * 0.04, atticY, zc);
      addBoxToGeoList(trimGeos, 0.14, 0.1, 1.05, face + out * 0.07, atticY - 0.45, zc);

      // 玄関の風除室（雪国の二重玄関）：小さな箱に明るい引き戸と雪の載った屋根
      const pz = zc + hw * 0.24;
      addBoxToGeoList(wallGeos, 1.5, 2.5, 2.2, face + out * 0.75, 1.25, pz);
      addBoxToGeoList(winGeos, 0.08, 1.9, 1.2, face + out * 1.52, 1.05, pz);
      addBoxToGeoList(trimGeos, 0.1, 0.12, 1.4, face + out * 1.54, 2.06, pz);
      addBoxToGeoList(roofGeos, 1.9, 0.3, 2.6, face + out * 0.8, 2.66, pz);
      addBoxToGeoList(trimGeos, 1.8, 0.14, 2.5, face + out * 0.8, 2.48, pz);
      // 灯油タンク（脚つき）
      addBoxToGeoList(trimGeos, 0.7, 0.9, 1.2, face + out * 0.5, 1.2, zc - hw * 0.4);
      for (const dz of [-0.4, 0.4]) addBoxToGeoList(trimGeos, 0.08, 0.75, 0.08, face + out * 0.5, 0.38, zc - hw * 0.4 + dz);

      // 煙突（ストーブの煙突）と雪の帽子
      const chimX = xc + side * hd * 0.2, chimZ = zc + hw * 0.25;
      const chimY = hh + rise * 0.6 + 0.6;
      addBoxToGeoList(trimGeos, 0.6, 2.2, 0.6, chimX, chimY, chimZ);
      addBoxToGeoList(roofGeos, 0.75, 0.2, 0.75, chimX, chimY + 1.18, chimZ);
      // 軒下に落ちた雪だまり
      for (const s of [-1, 1]) addBoxToGeoList(roofGeos, hd + 0.6, 0.7, 0.9, xc, 0.3, zc + s * (hw / 2 + 0.55), s * 0.25, 0, 0);

      g.add(new THREE.Mesh(mergeGeos(wallGeos), wallMat));
      g.add(new THREE.Mesh(mergeGeos(roofGeos), snowMat));
      g.add(new THREE.Mesh(mergeGeos(trimGeos), darkConc));
      g.add(new THREE.Mesh(mergeGeos(winGeos), warmWinMat));
    }
    return g;
  }

  return { createHouses };
}
