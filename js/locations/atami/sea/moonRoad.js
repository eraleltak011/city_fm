// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { scene } from '../../../graphics.js';

export function buildMoonRoad(ctx) {
  const moonRoadTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    // 帯の芯（中央ほど明るい柔らかな光の帯：水平線側が明るい）
    for (let y = 0; y < 512; y++) {
      const v = 1 - y / 512;                         // 0=手前 → 1=水平線
      const g = ctx.createLinearGradient(0, 0, 256, 0);
      const a = 0.10 + 0.30 * v;
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, 1);
    }
    // 波頭のきらめき（横長の光の粒：中央に集まる）
    for (let i = 0; i < 2600; i++) {
      const y = Math.random() * 512;
      const v = 1 - y / 512;
      const x = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 150;
      const len = 6 + Math.random() * 26 * (1 - v * 0.6);
      const center = 1 - Math.min(1, Math.abs(x - 128) / 128);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + Math.random() * 0.65) * (0.3 + 0.7 * center)})`;
      ctx.fillRect(x - len / 2, y, len, 2 + Math.random() * 3);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  })();
  const MOON_ROAD_LEN = 360;
  const atamiMoonRoad = (() => {
    // 手前が細く奥が広い台形（-z 方向へ伸びる）
    const geo = new THREE.BufferGeometry();
    const nearW = 8, farW = 70;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -nearW / 2, 0, 0, nearW / 2, 0, 0, farW / 2, 0, -MOON_ROAD_LEN, -farW / 2, 0, -MOON_ROAD_LEN
    ], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.MeshBasicMaterial({
      map: moonRoadTex, color: 0xffd98a, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  })();

  return { atamiMoonRoad, moonRoadTex, MOON_ROAD_LEN };
}
