// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { CONFIG } from '../../../config.js';
import { makeHDRNeonMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';

export function buildIsaribi(ctx) {
  const {
    atamiMat,
    atamiGroup,
  } = ctx;
  const isaribiMat = makeHDRNeonMat(0xe8fff0, 3.0);
  const isaribiGlowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(220,255,235,0.9)');
    g.addColorStop(0.4, 'rgba(160,255,210,0.25)');
    g.addColorStop(1, 'rgba(120,255,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const isaribiGlowMat = new THREE.SpriteMaterial({ map: isaribiGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const atamiIsaribi = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 9), atamiMat.houseDark);
    g.add(hull);
    // 船上に張った電球の列
    const bulbGeos = [];
    for (let k = 0; k < 7; k++) addBoxToGeoList(bulbGeos, 0.5, 0.5, 0.5, 0, 3.2 + Math.sin((k / 6) * Math.PI) * 0.9, -3.6 + k * 1.2);
    addBoxToGeoList(bulbGeos, 0.12, 4.4, 0.12, 0, 2.2, 0);
    g.add(new THREE.Mesh(mergeGeos(bulbGeos), isaribiMat));
    const glow = new THREE.Sprite(isaribiGlowMat);
    glow.scale.set(22, 12, 1);
    glow.position.y = 3.6;
    g.add(glow);
    g.position.set(-150 - (i % 4) * 38 - (i % 3) * 9, -3.2, -i * (CONFIG.LOOP_DEPTH / 12) - 10);
    g.userData.phase = i * 1.7;
    atamiGroup.add(g);
    atamiIsaribi.push(g);
  }

  return { atamiIsaribi };
}
