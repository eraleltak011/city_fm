// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, addBoxToGeoList } from '../../../materials.js';

export function buildWhiskyCorner(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    makeCanvasTex,
    snowMat,
    darkMat,
    warmWinMat,
  } = ctx;
  const whiskyTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#060a1e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffcc55';
    ctx.lineWidth = 10;
    ctx.shadowColor = '#ffb030';
    ctx.shadowBlur = 20;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    // ひげの紳士（横顔・グラスを掲げる）
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffe6a8';
    ctx.beginPath(); ctx.arc(250, 190, 70, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();   // 頭
    ctx.beginPath(); ctx.moveTo(318, 205); ctx.lineTo(340, 232); ctx.lineTo(316, 240); ctx.stroke(); // 鼻
    ctx.beginPath(); ctx.arc(282, 175, 7, 0, Math.PI * 2); ctx.stroke();  // 目
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();                                                     // ふさふさの顎ひげ
    ctx.moveTo(316, 248);
    ctx.quadraticCurveTo(330, 330, 250, 350);
    ctx.quadraticCurveTo(180, 340, 182, 230);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(290, 252); ctx.quadraticCurveTo(320, 262, 336, 250); ctx.stroke(); // 口ひげ
    ctx.strokeStyle = '#ff9a3a';
    ctx.beginPath(); ctx.moveTo(180, 150); ctx.quadraticCurveTo(250, 100, 318, 150); ctx.stroke(); // 髪
    // グラス
    ctx.strokeStyle = '#7ae7ff';
    ctx.shadowColor = '#01cdfe';
    ctx.strokeRect(370, 210, 56, 74);
    ctx.fillStyle = 'rgba(255,170,60,0.55)';
    ctx.fillRect(374, 240, 48, 40);
    ctx.shadowColor = '#ffb030';
    ctx.font = '900 64px "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('WHISKY', w / 2, 430);
    ctx.font = '700 30px "Orbitron", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SUSUKINO  1989', w / 2, 478);
  });
  const whiskyMat = new THREE.MeshBasicMaterial({ map: whiskyTex, toneMapped: false });
  whiskyMat.color.setRGB(1.25, 1.25, 1.25);

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = 512; tempCanvas.height = 128;
  const tempTex = new THREE.CanvasTexture(tempCanvas);
  tempTex.colorSpace = THREE.SRGBColorSpace;
  function drawTempBoard(text) {
    const ctx = tempCanvas.getContext('2d');
    ctx.fillStyle = '#020308';
    ctx.fillRect(0, 0, 512, 128);
    ctx.font = '900 76px "Orbitron", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff6a2a';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffb35a';
    ctx.fillText(text, 256, 68);
    tempTex.needsUpdate = true;
  }

  const whiskyCorner = new THREE.Group();
  (() => {
    const g = whiskyCorner;
    const W = 18;   // 道路沿い
    const D = 16;
    const H = 30;
    const body = new THREE.Mesh(new THREE.BoxGeometry(D, H, W), darkMat);
    body.position.y = H / 2;
    g.add(body);
    // 道路側（+x）と進行方向手前側（+z）の大看板
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, W - 1), whiskyMat);
    front.position.set(D / 2 + 0.1, H - W / 2 - 1, 0);
    front.rotation.y = Math.PI / 2;
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D - 1, D - 1), whiskyMat);
    side.position.set(0, H - D / 2 - 1, W / 2 + 0.1);
    g.add(front, side);
    // 下層のテナント窓帯＋気温・時刻表示板
    const bandGeos = [];
    for (let k = 0; k < 2; k++) {
      addBoxToGeoList(bandGeos, 0.08, 1.4, W - 2, D / 2 + 0.06, 2.4 + k * 3.2, 0);
      addBoxToGeoList(bandGeos, D - 2, 1.4, 0.08, 0, 2.4 + k * 3.2, W / 2 + 0.06);
    }
    addMerged(g, bandGeos, warmWinMat);
    drawTempBoard('-8°C  21:00');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: tempTex, toneMapped: false }));
    board.position.set(D / 2 + 0.12, 9.0, 0);
    board.rotation.y = Math.PI / 2;
    g.add(board);
    // 外周ネオン管（ゴールド）＋屋上の雪
    const neonGeos = [];
    addBoxToGeoList(neonGeos, 0.2, 0.2, W + 0.4, D / 2 + 0.2, H + 0.1, 0);
    addBoxToGeoList(neonGeos, D + 0.4, 0.2, 0.2, 0, H + 0.1, W / 2 + 0.2);
    addBoxToGeoList(neonGeos, 0.2, H, 0.2, D / 2 + 0.2, H / 2, W / 2 + 0.2);
    addMerged(g, neonGeos, sharedMat.neonAmber);
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(D - 0.4, 0.5, W - 0.4), snowMat);
    roofSnow.position.y = H + 0.25;
    g.add(roofSnow);
    g.position.set(-14.4 - D / 2, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { whiskyCorner, drawTempBoard };
}
