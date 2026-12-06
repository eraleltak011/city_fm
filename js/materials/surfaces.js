// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';

// Shared tileable surface maps add material detail without increasing draw calls.
export function createSurfaceMaps(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const concrete = kind === 'concrete';
  const base = concrete ? [104, 108, 121] : [103, 117, 135];
  let seed = concrete ? 19890317 : 19891108;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const pixels = ctx.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * (concrete ? 28 : 16);
    pixels.data[i] = Math.max(0, Math.min(255, base[0] + grain));
    pixels.data[i + 1] = Math.max(0, Math.min(255, base[1] + grain));
    pixels.data[i + 2] = Math.max(0, Math.min(255, base[2] + grain));
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);

  if (concrete) {
    ctx.strokeStyle = 'rgba(18, 22, 32, 0.34)';
    ctx.lineWidth = 2;
    [0, 128, 255].forEach(p => {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(218, 222, 226, 0.24)';
    for (let i = 0; i < 420; i++) {
      const size = 0.5 + random() * 1.5;
      ctx.fillRect(random() * 256, random() * 256, size, size);
    }
  } else {
    for (let y = 1; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 1 ? 'rgba(225, 235, 246, 0.10)' : 'rgba(12, 18, 28, 0.08)';
      ctx.fillRect(0, y, 256, 1);
    }
  }

  const color = new THREE.CanvasTexture(canvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(concrete ? 2 : 3, concrete ? 2 : 3);
  color.anisotropy = 8;
  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.copy(color.repeat);
  bump.anisotropy = 8;
  return { color, bump };
}
