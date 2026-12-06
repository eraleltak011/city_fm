// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife } from '../facade.js';

// 熱海：昭和の温泉ホテル（磁器タイルの外壁・各階の手すり帯・障子越しの暖かい灯り・カーテン・TVの青い光）
export function createOnsenHotelMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const glass = [];
  // 外壁（温かみのあるベージュ系タイル：夜なので暗め）
  ctx.fillStyle = '#211c18';
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(255, 230, 200, 0.025)' : 'rgba(0, 0, 0, 0.05)';
    ctx.fillRect(x, 0, 8, 512);
  }
  // 屋号の帯（アクセント色）
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, 6, 512, 6);
  ctx.globalAlpha = 1;

  const floorH = 40;
  for (let y = 22; y < 500; y += floorH) {
    // 各部屋の大きな引き違い窓（客室ごとに区切る）
    for (let x = 8; x < 504; x += 64) {
      const wx = x + 4, wy = y + 4, ww = 56, wh = 24;
      glass.push([wx, wy, ww, wh]);
      const r = Math.random();
      if (r < 0.18) {
        ctx.fillStyle = '#0a0a12';             // 消灯
        ctx.fillRect(wx, wy, ww, wh);
      } else if (r < 0.28) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#5a8cff', false);  // テレビの青い光
      } else if (r < 0.42) {
        paintLitWindow(ctx, wx, wy, ww, wh, '#ff9a50', false);  // 橙のカーテン
      } else {
        // 障子越しの灯り（格子）
        ctx.fillStyle = Math.random() > 0.5 ? '#ffe3b0' : '#ffd590';
        ctx.fillRect(wx, wy, ww, wh);
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, 'rgba(255,255,255,0.25)');
        g.addColorStop(1, 'rgba(120,60,10,0.25)');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(90, 55, 25, 0.75)';
        for (let k = 1; k < 8; k++) ctx.fillRect(wx + (ww / 8) * k, wy, 1, wh);
        for (let k = 1; k < 3; k++) ctx.fillRect(wx, wy + (wh / 3) * k, ww, 1);
        if (Math.random() < 0.25) {             // 浴衣の人影
          ctx.fillStyle = 'rgba(60, 35, 20, 0.55)';
          const px = wx + 10 + Math.random() * 30;
          ctx.fillRect(px, wy + 7, 7, wh - 7);
          ctx.beginPath(); ctx.arc(px + 3.5, wy + 5, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 窓の中央框
      ctx.fillStyle = '#2a221c';
      ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    }
    // バルコニーの手すり帯（上端が灯りを受けて明るい）
    ctx.fillStyle = '#3a3029';
    ctx.fillRect(0, y + 30, 512, 8);
    ctx.fillStyle = '#6a5848';
    ctx.fillRect(0, y + 30, 512, 1);
    // 手すりの縦格子
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < 512; x += 6) ctx.fillRect(x, y + 31, 1, 7);
  }
  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.85, 0.08);
  enableWindowLife(tex, glass);
  return new THREE.MeshStandardMaterial({
    color: 0x1e1814,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.1,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}
