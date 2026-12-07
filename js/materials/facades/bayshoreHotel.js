// 読み込み時には何も生成しない（呼ばれたときだけ作る）。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife, seededRandom, paintRecess } from '../facade.js';
import { applyFacadeMapping } from '../facadeMapping.js';

// 湾岸のホテル・マンション。1タイル = 8柱間（3.6m）× 12階（3.2m）を実寸で繰り返す。
//   各階：掃き出し窓（カーテン・ブラインド）→ 手前にすりガラスの手すり → スラブの小口。
//   2柱間ごとに戸境の壁。灯りは電球色が中心で、アクセント色はごくまれ。
export const HOTEL_TILE = { tileW: 28.8, tileH: 38.4, bays: 8, floors: 12 };

// scale: 遠景（湾の向こうのスカイライン）は窓を大きめにして、点の砂粒に見えないようにする
export function createBayshoreBuildingMaterial(accentHex, { scale = 1 } = {}) {
  const W = 512, H = 768, BAY = W / HOTEL_TILE.bays, FL = H / HOTEL_TILE.floors;
  const rnd = seededRandom('hotel' + accentHex);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const glass = [];
  ctx.fillStyle = '#1a2036';
  ctx.fillRect(0, 0, W, H);

  const gTop = 8, gH = 42; // 窓は階の上から 8px〜50px、その下が手すりの上端〜スラブ
  for (let f = 0; f < HOTEL_TILE.floors; f++) {
    const y = f * FL;
    const vacancy = rnd(); // 階ごとの在室率のむら
    for (let b = 0; b < HOTEL_TILE.bays; b++) {
      const x = b * BAY;
      const gx = x + 6, gw = BAY - 12;
      glass.push([gx, y + gTop, gw, gH]);
      const r = rnd();
      if (r > 0.3 + vacancy * 0.35) {
        const tone = rnd();
        const col = tone > 0.97 ? accentHex : (tone > 0.8 ? '#dcecff' : (tone > 0.45 ? '#ffe2b0' : '#ffd49a'));
        paintLitWindow(ctx, gx, y + gTop, gw, gH, col, true, rnd);
        // 左右のカーテン（開き具合はまちまち）
        ctx.fillStyle = 'rgba(30, 18, 24, 0.5)';
        const cl = gw * (0.1 + rnd() * 0.25), cr = gw * (0.1 + rnd() * 0.25);
        ctx.fillRect(gx, y + gTop, cl, gH);
        ctx.fillRect(gx + gw - cr, y + gTop, cr, gH);
      } else {
        const dg = ctx.createLinearGradient(0, y + gTop, 0, y + gTop + gH);
        dg.addColorStop(0, '#26304e');
        dg.addColorStop(1, '#0c1124');
        ctx.fillStyle = dg;
        ctx.fillRect(gx, y + gTop, gw, gH);
      }
      ctx.fillStyle = 'rgba(14, 16, 30, 0.9)';
      ctx.fillRect(gx + gw / 2 - 1, y + gTop, 2, gH); // 引き違いの召し合わせ
      paintRecess(ctx, gx, y + gTop, gw, gH);
      // 戸境の壁（2柱間ごと）
      if (b % 2 === 0) {
        ctx.fillStyle = '#232a44';
        ctx.fillRect(x, y, 6, FL);
        ctx.fillStyle = 'rgba(180, 190, 230, 0.16)';
        ctx.fillRect(x, y, 1, FL);
      }
    }
    // すりガラスの手すり（窓の下側に半透明の帯）とスラブの小口
    ctx.fillStyle = 'rgba(150, 170, 210, 0.22)';
    ctx.fillRect(0, y + 34, W, 18);
    ctx.fillStyle = 'rgba(220, 230, 255, 0.35)';
    ctx.fillRect(0, y + 34, W, 1.5);
    ctx.fillStyle = '#2a3150';
    ctx.fillRect(0, y + 52, W, 12);
    ctx.fillStyle = 'rgba(200, 210, 240, 0.25)';
    ctx.fillRect(0, y + 52, W, 1);
    ctx.fillStyle = 'rgba(0, 0, 10, 0.35)';
    ctx.fillRect(0, y + 63, W, 1);
  }

  const tex = finishFacadeTexture(c, true);
  const spec = createFacadeSpecMap(W, glass, 0.72, 0.2, rnd, H);
  spec.wrapS = spec.wrapT = THREE.RepeatWrapping;
  enableWindowLife(tex, glass);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x141a32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.05,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec,
    envMapIntensity: 1.4
  });
  // 屋上はスラブ小口の行を読む
  return applyFacadeMapping(mat, { ...HOTEL_TILE, tileW: HOTEL_TILE.tileW * scale, tileH: HOTEL_TILE.tileH * scale, roofV: 6 / H });
}
