// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife, seededRandom, paintRecess } from '../facade.js';

// 新宿手前：1〜2F赤ちょうちん・ネオン店舗＋3F以上昭和雑居テナント窓マテリアル
export function createShinjukuCommercialMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seededRandom('shop' + accentHex);
  // タイル調外壁
  ctx.fillStyle = '#130e26';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [[24, 434, 96, 64], [276, 434, 104, 64], [396, 434, 90, 64]];
  // 磁器タイルの目地（暗い外壁にうっすら格子を刻む）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let ty = 0; ty < 340; ty += 6) ctx.fillRect(0, ty, 512, 1);
  for (let tx = 0; tx < 512; tx += 12) ctx.fillRect(tx, 0, 1, 340);

  // 1F〜2F 繁華街店舗（赤ちょうちん、居酒屋、カラオケ、BAR）
  // 1F
  const g1 = ctx.createLinearGradient(0, 420, 0, 508);
  // 店先の枠は落ち着いた色に（光るのはショーウィンドウと看板だけ）
  g1.addColorStop(0, '#6a2418');
  g1.addColorStop(0.5, '#7a3c16');
  g1.addColorStop(1, '#5a3010');
  ctx.fillStyle = g1;
  ctx.fillRect(12, 420, 238, 88);

  ctx.fillStyle = '#4a1a3a';
  ctx.fillRect(262, 420, 238, 88);
  // 店舗内照明（陳列棚・客のシルエット入り）
  paintLitWindow(ctx, 24, 434, 96, 64, '#fff4d0', true, rnd);
  paintLitWindow(ctx, 276, 434, 104, 64, '#d8f2ff', true, rnd);
  paintLitWindow(ctx, 396, 434, 90, 64, '#ffd166', true, rnd);
  // ショーウィンドウの方立て
  ctx.fillStyle = '#1a1430';
  [72, 328].forEach(mx => ctx.fillRect(mx, 434, 3, 64));

  // 2F 店舗看板・帯サイン
  ctx.fillStyle = '#1c1430';
  ctx.fillRect(12, 350, 488, 56);
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = accentHex;
  ctx.fillRect(12, 350, 488, 56);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(22, 358, 220, 40);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillRect(260, 358, 228, 40);

  // 3F以上 多様で不揃いな昭和〜平成雑居ビル窓
  for (let y = 18; y < 330; y += 52) {
    const cols = 4;
    const w = 104;
    const h = 34;
    for (let i = 0; i < cols; i++) {
      const x = 16 + i * 122;
      const r = rnd();

      // サッシ枠
      ctx.fillStyle = '#261f3f';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      glass.push([x, y, w, h]);
      if (r > 0.35) {
        // テナント用途別の個性的な光
        // 事務所の蛍光灯と飲食・スナックの電球色が中心。色の強い照明は一部だけ
        let tenantCol;
        if (r > 0.93) {
          tenantCol = accentHex; // バーの色つき照明
        } else if (r > 0.66) {
          tenantCol = '#fff0bc'; // 純喫茶・小料理の電球色
        } else if (r > 0.4) {
          tenantCol = '#e4f2ff'; // クールホワイト蛍光灯（事務所・麻雀）
        } else {
          tenantCol = '#ffd9a8'; // 暖色の事務所
        }
        paintLitWindow(ctx, x, y, w, h, tenantCol, true, rnd);

        // ブラインドスリット
        ctx.fillStyle = 'rgba(18, 14, 38, 0.4)';
        for (let s = y + 5; s < y + h - 2; s += 5) {
          ctx.fillRect(x, s, w, 2);
        }
      } else {
        // 消灯テナント（ガラス越しに外の街明かりがうっすら映る）
        ctx.fillStyle = '#16122a';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(120, 110, 200, 0.10)';
        ctx.fillRect(x, y, w, 3);
      }
      paintRecess(ctx, x, y, w, h, 0.8);
      // 引き違いサッシの中央縦框
      ctx.fillStyle = '#261f3f';
      ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
    }
  }

  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.82, 0.12, rnd);
  enableWindowLife(tex, glass);
  return new THREE.MeshStandardMaterial({
    color: 0x18132e,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.25,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}
