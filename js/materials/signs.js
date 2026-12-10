// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';

// ネオン看板・標識テクスチャ生成ヘルパー（1024x256高精細＆異方性フィルタリングanisotropy=8で斜め視点でも文字クッキリ）
export function createSignTexture(text, bg, fg, border, vertical = false, options = {}) {
  const c = document.createElement('canvas');
  c.width = vertical ? 256 : 1024;
  c.height = vertical ? 1024 : 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // 外枠ネオン
  ctx.strokeStyle = border;
  ctx.lineWidth = vertical ? 16 : 18;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

  // 内枠細線ネオン（80sネオン管のリアルなダブルチューブ感）
  if (vertical) {
    ctx.strokeStyle = options.innerBorder || border;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
    ctx.globalAlpha = 1.0;
  }

  ctx.fillStyle = fg;
  ctx.shadowColor = border;
  ctx.shadowBlur = 26;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = Array.from(text);
    const hasSub = !!options.subText;
    const topMargin = hasSub ? 110 : 80;
    const bottomMargin = hasSub ? 70 : 80;
    const availableH = c.height - topMargin - bottomMargin;
    const step = availableH / Math.max(1, chars.length);

    // 上部サブネオン（例: '24h', 'OPEN', 'CLUB'）
    if (hasSub) {
      ctx.font = '900 32px "Orbitron", sans-serif';
      ctx.fillStyle = options.subColor || border;
      ctx.fillText(options.subText, c.width / 2, 54);
      // 区切り線
      ctx.strokeStyle = border;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(38, 76);
      ctx.lineTo(c.width - 38, 76);
      ctx.stroke();
    }

    ctx.fillStyle = fg;
    ctx.font = `900 ${Math.min(115, Math.floor(step * 0.82))}px "Noto Sans JP", sans-serif`;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, c.width / 2, topMargin + idx * step + step * 0.5);
    });
  } else {
    ctx.font = `900 ${text.length > 9 ? 88 : 110}px "Noto Sans JP", "Orbitron", sans-serif`;
    ctx.fillText(text, c.width / 2, c.height / 2 + 4, c.width - 64); // 枠の内側に収める
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}
