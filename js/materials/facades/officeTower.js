// 読み込み時には何も生成しない（呼ばれたときだけ作る）。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife, seededRandom, paintRecess } from '../facade.js';
import { applyFacadeMapping } from '../facadeMapping.js';

// 超高層オフィスのカーテンウォール。1タイル = 8柱間（3.0m）× 12階（3.8m）を実寸で繰り返す。
//   窓は「腰壁（スパンドレル）の帯 + 方立で区切ったガラス」。点灯は部屋ごとのまとまり（2〜5柱間）で、
//   残業フロア・消灯フロア・半分だけ点いたフロアを混ぜる。色は蛍光灯の白と電球色が中心で、
//   塔の色（tint）はごくまれ。ガラスの上端と左に窪みの影、下端に水切りの光を描いて奥行きを出す。
export const OFFICE_TILE = { tileW: 24, tileH: 45.6, bays: 8, floors: 12 };

// scale: 遠景（湾の向こうのスカイライン）は窓を大きめにして、点の砂粒に見えないようにする
export function createOfficeTowerMaterial(tintHex, { scale = 1 } = {}) {
  const W = 512, H = 768, BAY = W / OFFICE_TILE.bays, FL = H / OFFICE_TILE.floors;
  const rnd = seededRandom('office' + tintHex);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const glass = [];
  // 腰壁・方立（暗いスレート）
  ctx.fillStyle = '#141b2e';
  ctx.fillRect(0, 0, W, H);

  const gTop = 7, gH = 40; // ガラスは階の上から 7px〜47px（残りは腰壁）
  for (let f = 0; f < OFFICE_TILE.floors; f++) {
    const y = f * FL;
    // 腰壁：上端に明るい見切り、下へ少し暗く
    const sg = ctx.createLinearGradient(0, y + gTop + gH, 0, y + FL + gTop);
    sg.addColorStop(0, '#1e2740');
    sg.addColorStop(1, '#10162a');
    ctx.fillStyle = sg;
    ctx.fillRect(0, y + gTop + gH, W, FL - gH);
    ctx.fillStyle = 'rgba(160, 180, 220, 0.18)';
    ctx.fillRect(0, y + gTop + gH + 2, W, 1);

    const t = rnd();
    const floorKind = t > 0.86 ? 'overtime' : (t < 0.3 ? 'dark' : 'some');
    let lit = false, run = 0;
    for (let b = 0; b < OFFICE_TILE.bays; b++) {
      // 部屋単位：2〜5柱間ずつ点灯・消灯を決める
      if (run <= 0) {
        run = 2 + Math.floor(rnd() * 4);
        lit = floorKind === 'overtime' ? rnd() > 0.12 : (floorKind === 'some' ? rnd() > 0.55 : rnd() > 0.95);
      }
      run--;
      const x = b * BAY;
      const gx = x + 5, gw = BAY - 5;
      glass.push([gx, y + gTop, gw, gH]);
      if (lit) {
        const tone = rnd();
        const col = tone > 0.96 ? tintHex : (tone > 0.66 ? '#fff0d4' : '#e6f0ff');
        paintLitWindow(ctx, gx, y + gTop, gw, gH, col, true, rnd);
        // 天井の照明器具の列
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(gx + 4, y + gTop + 3, gw - 8, 2);
      } else {
        // 消灯：夜空と街明かりの映り込み（上が少し明るい）
        const dg = ctx.createLinearGradient(0, y + gTop, 0, y + gTop + gH);
        dg.addColorStop(0, '#1f2b4a');
        dg.addColorStop(0.5, '#0e1530');
        dg.addColorStop(1, '#0a0f22');
        ctx.fillStyle = dg;
        ctx.fillRect(gx, y + gTop, gw, gH);
      }
      // ガラス中央の方立（細）・窪みの影
      ctx.fillStyle = 'rgba(12, 16, 30, 0.85)';
      ctx.fillRect(gx + gw / 2 - 1, y + gTop, 2, gH);
      paintRecess(ctx, gx, y + gTop, gw, gH);
      // 方立（太）：左に光、右に影
      ctx.fillStyle = '#1a2238';
      ctx.fillRect(x, y + gTop - 1, 5, gH + 2);
      ctx.fillStyle = 'rgba(170, 190, 230, 0.22)';
      ctx.fillRect(x, y + gTop - 1, 1, gH + 2);
    }
  }

  const tex = finishFacadeTexture(c, true);
  const spec = createFacadeSpecMap(W, glass, 0.6, 0.35, rnd, H);
  spec.wrapS = spec.wrapT = THREE.RepeatWrapping;
  enableWindowLife(tex, glass);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0e1428,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.0,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec,
    envMapIntensity: 1.4
  });
  // 屋上は腰壁の行（最下階の腰壁の中ほど）を読む
  return applyFacadeMapping(mat, { ...OFFICE_TILE, tileW: OFFICE_TILE.tileW * scale, tileH: OFFICE_TILE.tileH * scale, roofV: (FL - gTop - gH) * 0.5 / H });
}
