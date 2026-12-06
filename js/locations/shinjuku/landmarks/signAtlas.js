// 看板の文字アトラス：横長セル（看板・暖簾）と縦長セル（袖看板）を1枚のキャンバスに描き、
// 板ジオメトリの UV で切り出す。看板を何十枚並べても材質1つ・描画コール1回で済む。
import * as THREE from 'three';

const ATLAS_W = 1024, ATLAS_H = 2048;
const H_CELL = { w: 256, h: 96, cols: 4, rows: 12 };
const V_CELL = { w: 102, h: 440, y: 1160, cols: 10 };

export function createSignAtlas() {
  const c = document.createElement('canvas');
  c.width = ATLAS_W; c.height = ATLAS_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  let nextH = 0, nextV = 0;
  const cache = new Map(); // 同じ文字・配色のセルは使い回す
  const uvRect = (x, y, w, h) => ({ u0: x / ATLAS_W, u1: (x + w) / ATLAS_W, v0: 1 - (y + h) / ATLAS_H, v1: 1 - y / ATLAS_H });
  const atlas = {
    texture: null,
    // 看板（地色・文字色・縁の色）。noren=true は布の暖簾（切れ込み入り）
    board(text, bg, fg, border, noren = false) {
      const key = ['b', text, bg, fg, border, noren].join('|');
      if (cache.has(key)) return cache.get(key);
      if (nextH >= H_CELL.cols * H_CELL.rows) throw new Error('sign atlas: 横長セルが足りない');
      const col = nextH % H_CELL.cols, row = Math.floor(nextH / H_CELL.cols);
      nextH++;
      const x = col * H_CELL.w + 2, y = row * H_CELL.h + 2, w = H_CELL.w - 4, h = H_CELL.h - 4;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      if (noren) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        for (let k = 1; k < 4; k++) ctx.fillRect(x + (w * k) / 4 - 2, y + h * 0.3, 4, h * 0.7);
      } else {
        ctx.strokeStyle = border;
        ctx.lineWidth = 6;
        ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      }
      ctx.fillStyle = fg;
      ctx.shadowColor = border;
      ctx.shadowBlur = noren ? 0 : 14;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.min(58, Math.floor((w - 24) / Math.max(1, text.length) * 1.05))}px sans-serif`;
      ctx.fillText(text, x + w / 2, y + h / 2 + (noren ? -6 : 2));
      ctx.shadowBlur = 0;
      const rect = uvRect(x, y, w, h);
      cache.set(key, rect);
      return rect;
    },
    // 縦書きの袖看板
    vertical(text, bg, fg, border) {
      const key = ['v', text, bg, fg, border].join('|');
      if (cache.has(key)) return cache.get(key);
      if (nextV >= V_CELL.cols * 2) throw new Error('sign atlas: 縦長セルが足りない');
      const x = (nextV % V_CELL.cols) * V_CELL.w + 2, y = V_CELL.y + Math.floor(nextV / V_CELL.cols) * V_CELL.h + 2;
      const w = V_CELL.w - 4, h = V_CELL.h - 4;
      nextV++;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      ctx.fillStyle = fg;
      ctx.shadowColor = border;
      ctx.shadowBlur = 12;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = Array.from(text);
      const step = (h - 40) / chars.length;
      ctx.font = `900 ${Math.min(76, Math.floor(step * 0.86))}px sans-serif`;
      chars.forEach((ch, k) => ctx.fillText(ch, x + w / 2, y + 20 + step * (k + 0.5)));
      ctx.shadowBlur = 0;
      const rect = uvRect(x, y, w, h);
      cache.set(key, rect);
      return rect;
    },
    finish() {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      atlas.texture = tex;
      return tex;
    }
  };
  return atlas;
}

// アトラスの一部を貼った板。facing: 'road'（+x）/ 'roadR'（-x）/ 'ahead'・'alleyL'（+z）/ 'back'・'alleyR'（-z）
export function addAtlasQuad(list, rect, width, height, x, y, z, facing) {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) ? rect.u1 : rect.u0, uv.getY(i) ? rect.v1 : rect.v0);
  }
  if (facing === 'road') geo.rotateY(Math.PI / 2);
  else if (facing === 'alleyL') geo.rotateY(0);
  else if (facing === 'alleyR' || facing === 'back') geo.rotateY(Math.PI);
  else if (facing === 'roadR') geo.rotateY(-Math.PI / 2);
  geo.translate(x, y, z);
  list.push(geo);
}

