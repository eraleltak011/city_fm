// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../config.js';

export function buildSteam(ctx) {
  const {
    atamiMat,
    hillY,
    atamiGroup,
  } = ctx;
  const steamTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.45, 'rgba(230,236,255,0.35)');
    grad.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const steamGeo = new THREE.PlaneGeometry(1, 1);
  const atamiSteams = [];
  const STEAM_PUFFS = 4;
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const x = 16 + (i % 5) * 11 + (i % 2) * 4;
    for (let p = 0; p < STEAM_PUFFS; p++) {
      const mat = new THREE.MeshBasicMaterial({
        map: steamTex, color: 0xd8e2ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false
      });
      const puff = new THREE.Mesh(steamGeo, mat);
      puff.userData.phase = p / STEAM_PUFFS;
      puff.userData.drift = (p % 2 === 0 ? 1 : -1) * 0.6;
      g.add(puff);
    }
    // 噴気口（石組みの湯元）
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.8, 8), atamiMat.stone);
    vent.position.y = 0.4;
    g.add(vent);
    g.userData.speed = 0.12 + (i % 3) * 0.03;
    g.position.set(x, hillY(x) + 0.2, -i * (CONFIG.LOOP_DEPTH / 10) - 15);
    atamiGroup.add(g);
    atamiSteams.push(g);
  }

  return { atamiSteams, STEAM_PUFFS };
}
