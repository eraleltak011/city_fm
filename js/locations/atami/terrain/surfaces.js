// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildTerrainSurfaces(ctx) {
  const sandTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 4;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, '#0d0b18');
    grad.addColorStop(0.55, '#1c1838');
    grad.addColorStop(0.85, '#3b3a8c');
    grad.addColorStop(1.0, '#5560c8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 4);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0x2a2433, roughness: 0.95, metalness: 0.0,
    emissive: 0xffffff, emissiveMap: sandTex, emissiveIntensity: 0.55
  });
  sandMat.userData.daylight = { color: 0xffe5b5, emissiveIntensity: 0.015 };

  // 法枠（斜面保護の格子コンクリート）テクスチャ：ExtrudeGeometry 側面のワールドUV（m単位）で 6m 格子
  const latticeTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e1c1a';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) {
      const v = 26 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 5})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 8, 3 + Math.random() * 8);
    }
    // 格子梁（上面を明るく・下側に影を落として立体感を出す）
    ctx.fillStyle = '#3e3b37';
    ctx.fillRect(0, 0, 128, 18);
    ctx.fillRect(0, 0, 18, 128);
    ctx.fillStyle = '#4a4741';
    ctx.fillRect(0, 0, 128, 6);
    ctx.fillRect(0, 0, 6, 128);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(18, 18, 110, 6);
    ctx.fillRect(18, 18, 6, 110);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 6, 1 / 6);
    t.anisotropy = 8;
    return t;
  })();
  const latticeMat = new THREE.MeshStandardMaterial({ map: latticeTex, color: 0x9a948a, roughness: 0.95, metalness: 0.02, emissive: 0x060504, emissiveIntensity: 0.4 });
  latticeMat.userData.daylight = { color: 0xd5d1bf, emissiveIntensity: 0.05 };

  return { sandMat, latticeMat };
}
