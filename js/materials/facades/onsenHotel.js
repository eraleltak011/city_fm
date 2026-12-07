// 読み込み時には何も生成しない（呼ばれたときだけ作る）。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife, seededRandom, paintRecess } from '../facade.js';
import { applyFacadeMapping } from '../facadeMapping.js';

// 熱海：昭和の温泉ホテル。1タイル = 8客室（4.0m）× 12階（3.2m）を実寸で繰り返す。
//   磁器タイルの外壁、客室ごとの引き違い窓（障子越しの暖かい灯り・カーテン・TVの青い光）、
//   各階の手すり帯（上端が灯りを受けて明るい）。
export const ONSEN_TILE = { tileW: 32, tileH: 38.4, bays: 8, floors: 12 };

export function createOnsenHotelMaterial(accentHex) {
  const W = 512, H = 768, BAY = W / ONSEN_TILE.bays, FL = H / ONSEN_TILE.floors;
  const rnd = seededRandom('onsen' + accentHex);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const glass = [];
  ctx.fillStyle = '#2a231d';
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 8) { // 磁器タイルの縦目地
    ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(255, 230, 200, 0.03)' : 'rgba(0, 0, 0, 0.05)';
    ctx.fillRect(x, 0, 8, H);
  }

  const gTop = 8, gH = 30;
  for (let f = 0; f < ONSEN_TILE.floors; f++) {
    const y = f * FL;
    for (let b = 0; b < ONSEN_TILE.bays; b++) {
      const wx = b * BAY + 8, wy = y + gTop, ww = BAY - 16, wh = gH;
      glass.push([wx, wy, ww, wh]);
      const r = rnd();
      if (r < 0.24) {
        ctx.fillStyle = '#0d0d16';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(120, 130, 170, 0.12)';
        ctx.fillRect(wx, wy, ww, 4);
      } else if (r < 0.31) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#7a9cff', false, rnd);  // テレビの青い光
      } else if (r < 0.45) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#ffa860', false, rnd);  // 橙のカーテン
      } else {
        // 障子越しの灯り（格子）
        ctx.fillStyle = rnd() > 0.5 ? '#ffe3b0' : '#ffd590';
        ctx.fillRect(wx, wy, ww, wh);
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(1, 'rgba(120,60,10,0.3)');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(90, 55, 25, 0.7)';
        for (let k = 1; k < 8; k++) ctx.fillRect(wx + (ww / 8) * k, wy, 1, wh);
        for (let k = 1; k < 3; k++) ctx.fillRect(wx, wy + (wh / 3) * k, ww, 1);
        if (rnd() < 0.2) { // 浴衣の人影
          ctx.fillStyle = 'rgba(60, 35, 20, 0.55)';
          const px = wx + 10 + rnd() * (ww - 20);
          ctx.fillRect(px, wy + 9, 7, wh - 9);
          ctx.beginPath(); ctx.arc(px + 3.5, wy + 6, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = '#2a221c';
      ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh); // 中央框
      paintRecess(ctx, wx, wy, ww, wh);
      // 客室の境の柱型
      ctx.fillStyle = 'rgba(255, 235, 210, 0.07)';
      ctx.fillRect(b * BAY, y, 3, FL);
    }
    // 手すり帯（上端が灯りを受けて明るい）と縦格子
    ctx.fillStyle = '#41362d';
    ctx.fillRect(0, y + 44, W, 14);
    ctx.fillStyle = '#7a6654';
    ctx.fillRect(0, y + 44, W, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < W; x += 6) ctx.fillRect(x, y + 46, 1, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, y + 58, W, 2);
  }
  const tex = finishFacadeTexture(c, true);
  const spec = createFacadeSpecMap(W, glass, 0.85, 0.08, rnd, H);
  spec.wrapS = spec.wrapT = THREE.RepeatWrapping;
  enableWindowLife(tex, glass);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1e1814,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.0,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
  return applyFacadeMapping(mat, { ...ONSEN_TILE, roofV: 2 / H });
}
