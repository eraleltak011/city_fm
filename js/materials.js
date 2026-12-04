// =========================================================================
// 共有プロシージャルテクスチャ・マテリアルプール
// =========================================================================

import * as THREE from 'three';

export function makeHDRNeonMat(hex, mult = 1.9) {
  const col = new THREE.Color(hex).multiplyScalar(mult);
  return new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
}

export const sharedMat = {
  concrete: new THREE.MeshStandardMaterial({ color: 0x1b1a2d, roughness: 0.82, metalness: 0.14 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x2c3048, roughness: 0.42, metalness: 0.72 }),
  darkGlass: new THREE.MeshStandardMaterial({ color: 0x0b1024, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.7 }),
  silverMetal: new THREE.MeshStandardMaterial({ color: 0xb8c8df, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.9 }),
  neonPink: makeHDRNeonMat(0xff4fc6, 2.0),
  neonCyan: makeHDRNeonMat(0x00d9ff, 2.0),
  neonAmber: makeHDRNeonMat(0xffb830, 1.9),
  neonMint: makeHDRNeonMat(0x05ffa1, 1.85),
  neonRed: makeHDRNeonMat(0xff2855, 2.15),
  neonWhite: makeHDRNeonMat(0xdff8ff, 1.95),
  neonBlue: makeHDRNeonMat(0x3894ff, 2.1)
};

// ネオン看板テクスチャ生成ヘルパー
export function createSignTexture(text, bg, fg, border, vertical = false) {
  const c = document.createElement('canvas');
  c.width = vertical ? 128 : 512;
  c.height = vertical ? 512 : 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.fillStyle = fg;
  ctx.shadowColor = border;
  ctx.shadowBlur = 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (vertical) {
    const chars = Array.from(text);
    const step = (c.height - 70) / Math.max(1, chars.length);
    ctx.font = `900 ${Math.min(62, Math.floor(step * 0.82))}px "Noto Sans JP", sans-serif`;
    chars.forEach((ch, idx) => ctx.fillText(ch, c.width / 2, 46 + idx * step + step * 0.35));
  } else {
    ctx.font = `900 ${text.length > 9 ? 44 : 56}px "Noto Sans JP", "Orbitron", sans-serif`;
    ctx.fillText(text, c.width / 2, c.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// お台場：ゆったり横長ガラス＆バルコニー帯マテリアル
export function createBayshoreBuildingMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e142c';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 14; y < 498; y += 34) {
    ctx.fillStyle = '#1b2444';
    ctx.fillRect(0, y + 20, 256, 7);
    for (let x = 12; x < 244; x += 58) {
      const lit = Math.random();
      if (lit > 0.42) {
        ctx.fillStyle = lit > 0.82 ? accentHex : (lit > 0.62 ? '#ffe4a8' : '#7ae7ff');
        ctx.fillRect(x, y, 48, 17);
      } else {
        ctx.fillStyle = '#141d38';
        ctx.fillRect(x, y, 48, 17);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    color: 0x161d38,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.72,
    envMapIntensity: 1.5
  });
}

// 新宿手前：1〜2F大店舗ガラス＋大きめ雑居ビル窓マテリアル
export function createShinjukuCommercialMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121024';
  ctx.fillRect(0, 0, 256, 512);
  // 1F〜2F 大きな店舗ショーウィンドウ
  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 415, 236, 86);
  ctx.fillStyle = '#fff0c8';
  ctx.fillRect(18, 424, 100, 68);
  ctx.fillStyle = '#8ef5ff';
  ctx.fillRect(130, 424, 108, 68);
  // 3F以上 大きめで不規則なテナント窓
  for (let y = 20; y < 395; y += 54) {
    const cols = 3;
    const w = 68;
    for (let i = 0; i < cols; i++) {
      const x = 14 + i * 78;
      const r = Math.random();
      ctx.fillStyle = r > 0.45 ? (r > 0.8 ? accentHex : (r > 0.62 ? '#ffd88a' : '#80f0ff')) : '#1c1934';
      ctx.fillRect(x, y, w, 34);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    color: 0x1a162e,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.15,
    roughness: 0.34,
    metalness: 0.48
  });
}

// 西新宿高層オフィス：細かいグリッド窓
export function createOfficeTowerMaterial(tintHex) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1026';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 10; y < 502; y += 18) {
    for (let x = 8; x < 248; x += 22) {
      const r = Math.random();
      if (r > 0.55) {
        ctx.fillStyle = r > 0.86 ? tintHex : '#cdefff';
        ctx.fillRect(x, y, 14, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    color: 0x111730,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.78
  });
}

export const bayshoreBuildMats = [
  createBayshoreBuildingMaterial('#ff71ce'),
  createBayshoreBuildingMaterial('#01cdfe'),
  createBayshoreBuildingMaterial('#ffd166')
];

export const shinjukuShopMats = [
  createShinjukuCommercialMaterial('#ff55b8'),
  createShinjukuCommercialMaterial('#01cdfe'),
  createShinjukuCommercialMaterial('#ffb830'),
  createShinjukuCommercialMaterial('#05ffa1')
];

export const officeTowerMats = [
  createOfficeTowerMaterial('#01cdfe'),
  createOfficeTowerMaterial('#ff71ce')
];

export const signalMats = {
  green: makeHDRNeonMat(0x00ffaa, 2.2),
  yellow: makeHDRNeonMat(0xffcc22, 2.2),
  red: makeHDRNeonMat(0xff2244, 2.2),
  off: new THREE.MeshBasicMaterial({ color: 0x161824 })
};
