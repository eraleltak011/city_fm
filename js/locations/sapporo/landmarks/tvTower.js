// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { aviationBeaconMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildTvTower(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    addBeam,
    uplight,
    snowMat,
    towerOrangeMat,
    towerWhiteMat,
    darkMat,
    warmWinMat,
  } = ctx;
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 512; clockCanvas.height = 192;
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  clockTex.anisotropy = 8;
  function drawClock(text) {
    const ctx = clockCanvas.getContext('2d');
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#3a3f55';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 182);
    ctx.font = '900 132px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f4fbff';
    ctx.fillText(text, 256, 102);
    clockTex.needsUpdate = true;
  }

  const tvTower = new THREE.Group();
  (() => {
    const g = tvTower;
    const H = 92;            // 展望台の高さ
    const steelGeos = [];
    const legHalf = (y) => 9 - (y / H) * 5.6;  // 根元18m角 → 展望台下 6.8m角
    // 4本の主脚
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    corners.forEach(([sx, sz]) => {
      addBeam(steelGeos, sx * legHalf(0), 0, sz * legHalf(0), sx * legHalf(H), H, sz * legHalf(H), 0.42, 6);
    });
    // 水平材＋X字ブレース（パネルごと）
    const panels = 9;
    for (let p = 0; p < panels; p++) {
      const y0 = (p / panels) * H;
      const y1 = ((p + 1) / panels) * H;
      const h0 = legHalf(y0);
      const h1 = legHalf(y1);
      // 水平リング
      addBeam(steelGeos, -h1, y1, h1, h1, y1, h1, 0.18);
      addBeam(steelGeos, -h1, y1, -h1, h1, y1, -h1, 0.18);
      addBeam(steelGeos, h1, y1, -h1, h1, y1, h1, 0.18);
      addBeam(steelGeos, -h1, y1, -h1, -h1, y1, h1, 0.18);
      // 4面のX字
      addBeam(steelGeos, -h0, y0, h0, h1, y1, h1, 0.12);
      addBeam(steelGeos, h0, y0, h0, -h1, y1, h1, 0.12);
      addBeam(steelGeos, -h0, y0, -h0, h1, y1, -h1, 0.12);
      addBeam(steelGeos, h0, y0, -h0, -h1, y1, -h1, 0.12);
      addBeam(steelGeos, h0, y0, -h0, h1, y1, h1, 0.12);
      addBeam(steelGeos, h0, y0, h0, h1, y1, -h1, 0.12);
      addBeam(steelGeos, -h0, y0, -h0, -h1, y1, h1, 0.12);
      addBeam(steelGeos, -h0, y0, h0, -h1, y1, -h1, 0.12);
    }
    // 根元のアーチ状の脚の開き（足元の門型）
    addMerged(g, steelGeos, towerOrangeMat);

    // 展望台（ガラス張り）＋屋根
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 10), warmWinMat);
    deck.position.y = H + 2.6;
    g.add(deck);
    const deckGeos = [];
    addBoxToGeoList(deckGeos, 11, 0.6, 11, 0, H + 0.1, 0);
    addBoxToGeoList(deckGeos, 11, 0.8, 11, 0, H + 5.4, 0);
    for (let k = -4; k <= 4; k += 2) {
      addBoxToGeoList(deckGeos, 0.2, 5, 10.1, k, H + 2.6, 0);
      addBoxToGeoList(deckGeos, 10.1, 5, 0.2, 0, H + 2.6, k);
    }
    addMerged(g, deckGeos, darkMat);
    const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 10.6), snowMat);
    deckSnow.position.y = H + 5.95;
    g.add(deckSnow);

    // アンテナ（段々に細くなる）＋航空障害灯
    const antGeos = [];
    addBoxToGeoList(antGeos, 3.2, 8, 3.2, 0, H + 9.8, 0);
    addCylinderToGeoList(antGeos, 0.5, 0.9, 12, 8, 0, H + 19.8, 0);
    addCylinderToGeoList(antGeos, 0.18, 0.4, 10, 6, 0, H + 30.8, 0);
    addMerged(g, antGeos, towerOrangeMat);
    [H + 14, H + 25, H + 36].forEach(y => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), aviationBeaconMat);
      b.position.set(0, y, 0);
      g.add(b);
    });
    // 白い電飾のライン（主脚に沿って）
    const lineGeos = [];
    corners.forEach(([sx, sz]) => {
      for (let k = 0; k < 24; k++) {
        const y = (k / 24) * H;
        addBoxToGeoList(lineGeos, 0.3, 0.3, 0.3, sx * (legHalf(y) + 0.45), y, sz * (legHalf(y) + 0.45));
      }
    });
    addMerged(g, lineGeos, towerWhiteMat);

    // デジタル時計（道路側と進行方向側の2面）
    drawClock('21:00');
    const clockMat = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false });
    const cy = H * 0.66;
    const cw = 13;
    const clockPanelGeos = [];
    addBoxToGeoList(clockPanelGeos, cw + 1, cw * 0.375 + 1, 0.6, 0, cy, legHalf(cy) + 0.9);
    addBoxToGeoList(clockPanelGeos, 0.6, cw * 0.375 + 1, cw + 1, legHalf(cy) + 0.9, cy, 0);
    addMerged(g, clockPanelGeos, darkMat);
    const clockFront = new THREE.Mesh(new THREE.PlaneGeometry(cw, cw * 0.375), clockMat);
    clockFront.position.set(0, cy, legHalf(cy) + 1.25);
    const clockSide = new THREE.Mesh(new THREE.PlaneGeometry(cw, cw * 0.375), clockMat);
    clockSide.position.set(legHalf(cy) + 1.25, cy, 0);
    clockSide.rotation.y = Math.PI / 2;
    g.add(clockFront, clockSide);

    // 足元の雪とライトアップ
    [[7, 7], [7, -7], [-7, 7], [-7, -7], [10, 0], [0, 10]].forEach(([x, z]) => uplight(g, x, z, 0.7));
    g.position.set(-46, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { tvTower, drawClock };
}
