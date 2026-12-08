// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createSignTexture, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildClockTower(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    makeCanvasTex,
    uplight,
    snowMat,
    woodWhiteMat,
    redRoofMat,
    darkMat,
    warmWinMat,
  } = ctx;
  const clockTower = new THREE.Group();
  (() => {
    const g = clockTower;
    const L = 22;   // 道路沿いの長さ
    const D = 11;
    const H = 8.5;
    const wallGeos = [];
    const roofGeos = [];
    const winGeos = [];
    // 本館
    addBoxToGeoList(wallGeos, D, H, L, 0, H / 2, 0);
    // 下見板の水平ライン（陰影）
    for (let y = 0.6; y < H; y += 0.55) addBoxToGeoList(roofGeos, 0.05, 0.05, L + 0.02, -D / 2 - 0.03, y, 0);
    // 切妻屋根（棟は道路と平行）
    const pitch = 0.5;
    const half = D / 2 + 0.6;
    const slabL = half / Math.cos(pitch);
    const rise = half * Math.tan(pitch);
    addBoxToGeoList(roofGeos, slabL, 0.3, L + 1.2, -half / 2, H + rise / 2, 0, 0, 0, pitch);
    addBoxToGeoList(roofGeos, slabL, 0.3, L + 1.2, half / 2, H + rise / 2, 0, 0, 0, -pitch);
    // 縦長の上げ下げ窓（道路側2層）
    for (let k = 0; k < 7; k++) {
      const z = -L / 2 + 2 + k * ((L - 4) / 6);
      addBoxToGeoList(winGeos, 0.08, 1.9, 0.9, -D / 2 - 0.05, 2.2, z);
      addBoxToGeoList(winGeos, 0.08, 1.9, 0.9, -D / 2 - 0.05, 6.0, z);
    }
    // 時計塔（進行方向手前の妻側の屋根から立ち上がる）
    const tz = L / 2 - 3.2;
    addBoxToGeoList(wallGeos, 4.2, 6.5, 4.2, 0, H + 3.25, tz);
    addBoxToGeoList(wallGeos, 3.4, 3.0, 3.4, 0, H + 8.0, tz);
    addCylinderToGeoList(roofGeos, 0.01, 3.0, 3.2, 4, 0, H + 11.1, tz, 0, Math.PI / 4, 0);
    addBoxToGeoList(roofGeos, 4.8, 0.3, 4.8, 0, H + 6.6, tz);
    addCylinderToGeoList(roofGeos, 0.05, 0.05, 2.4, 4, 0, H + 13.6, tz);
    // 玄関ポーチ
    addBoxToGeoList(wallGeos, 2.4, 3.2, 3.6, -D / 2 - 1.2, 1.6, -2);
    addBoxToGeoList(roofGeos, 2.8, 0.25, 4.2, -D / 2 - 1.3, 3.35, -2, 0, 0, 0.25);
    addMerged(g, wallGeos, woodWhiteMat);
    addMerged(g, roofGeos, redRoofMat);
    addMerged(g, winGeos, warmWinMat);
    // 屋根の雪
    const snowGeos = [];
    addBoxToGeoList(snowGeos, slabL * 0.9, 0.18, L + 1.0, -half / 2 + 0.05, H + rise / 2 + 0.22, 0, 0, 0, pitch);
    addBoxToGeoList(snowGeos, slabL * 0.9, 0.18, L + 1.0, half / 2 - 0.05, H + rise / 2 + 0.22, 0, 0, 0, -pitch);
    addMerged(g, snowGeos, snowMat);

    // 時計の文字盤（4面）
    const faceTex = makeCanvasTex(256, 256, (ctx) => {
      ctx.fillStyle = '#f8f4e8';
      ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(128 + Math.sin(a) * 96 - 4, 128 - Math.cos(a) * 96 - 10, 8, 20);
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 52, 128 - 30); ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 10, 128 - 92); ctx.stroke();
    });
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, toneMapped: false });
    faceMat.color.setRGB(1.5, 1.45, 1.3);
    const fy = H + 4.2;
    [[-2.13, 0, -Math.PI / 2], [2.13, 0, Math.PI / 2], [0, 2.13, 0], [0, -2.13, Math.PI]].forEach(([x, z, ry]) => {
      const f = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), faceMat);
      f.position.set(x, fy, tz + z);
      f.rotation.y = ry;
      g.add(f);
    });

    // 前庭の雪・柵・ライトアップ
    const fenceGeos = [];
    for (let z = -L / 2 - 3; z <= L / 2 + 3; z += 1.5) addBoxToGeoList(fenceGeos, 0.12, 1.0, 0.12, -D / 2 - 4.5, 0.5, z);
    addBoxToGeoList(fenceGeos, 0.08, 0.08, L + 6, -D / 2 - 4.5, 0.95, 0);
    addMerged(g, fenceGeos, darkMat);
    [-8, -1, 6].forEach(z => uplight(g, -D / 2 - 2.5, z, 0.45));
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.05),
      new THREE.MeshBasicMaterial({ map: createSignTexture('札幌市時計台', '#1b1712', '#ffe6b0', '#ffb35a', false), toneMapped: false })
    );
    plaque.position.set(-D / 2 - 4.6, 1.5, -L / 2 - 1);
    plaque.rotation.y = -Math.PI / 2;
    g.add(plaque);
    g.position.set(22 + D / 2, 0.2, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { clockTower };
}
