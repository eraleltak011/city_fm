// 新宿主役②：交差点角の大型曲面3Dビジョン（サングラス猫＆リアルタイムEQ連動）
import * as THREE from 'three';
import { shinjukuShopMats } from '../../../materials.js';

export function buildVision(ctx) {
  const visionCanvas = document.createElement('canvas');
  visionCanvas.width = 512; visionCanvas.height = 256;
  const visionCtx = visionCanvas.getContext('2d');
  const visionTex = new THREE.CanvasTexture(visionCanvas);
  visionTex.colorSpace = THREE.SRGBColorSpace;

  const visionBuilding = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 26, 16), shinjukuShopMats[1]);
  base.position.y = 13;
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 10.5, 9.6, 20, 1, true, Math.PI * 0.9, Math.PI * 0.65),
    new THREE.MeshBasicMaterial({ map: visionTex, side: THREE.DoubleSide, toneMapped: false })
  );
  screen.position.set(-2, 16.5, 2);
  visionBuilding.add(base, screen);
  visionBuilding.position.set(27, 0, -101);
  ctx.group.add(visionBuilding);
  return { visionCanvas, visionCtx, visionTex, visionBuilding };
}

// ビジョンの画面を描き直す（呼ぶ間隔は index.js の updateShinjuku が決める）
export function drawVision(vision, elapsed, beat) {
  const ctx = vision.visionCtx;
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, '#13052e');
  g.addColorStop(1, '#082542');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  // 背後EQバー
  for (let i = 0; i < 16; i++) {
    const h = 28 + Math.abs(Math.sin(elapsed * 4.5 + i * 0.6)) * (95 + beat * 90);
    ctx.fillStyle = i % 2 === 0 ? '#ff4fc6' : '#01cdfe';
    ctx.fillRect(18 + i * 30, 240 - h, 18, h);
  }
  // ネオンサングラス猫シルエット
  const bounce = Math.sin(elapsed * 4) * 8 - beat * 12;
  ctx.save();
  ctx.translate(256, 134 + bounce);
  ctx.fillStyle = '#ffe29a';
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-46, -24); ctx.lineTo(-32, -68); ctx.lineTo(-8, -42); ctx.fill();
  ctx.beginPath(); ctx.moveTo(46, -24); ctx.lineTo(32, -68); ctx.lineTo(8, -42); ctx.fill();
  // サングラス
  ctx.fillStyle = '#090418';
  ctx.fillRect(-40, -16, 34, 20);
  ctx.fillRect(6, -16, 34, 20);
  ctx.strokeStyle = '#01cdfe';
  ctx.lineWidth = 3;
  ctx.strokeRect(-40, -16, 34, 20);
  ctx.strokeRect(6, -16, 34, 20);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHINJUKU 3D VISION // FM 89.4', 256, 38);
  vision.visionTex.needsUpdate = true;
}
