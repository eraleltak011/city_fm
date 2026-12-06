// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife } from '../facade.js';

// お台場：ゆったり横長ガラス＆バルコニー帯・ブラインド陰影・高級リゾートホテル窓マテリアル
export function createBayshoreBuildingMaterial(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // 外壁ベース（ダークネイビー）
  ctx.fillStyle = '#0a0f24';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [[16, 12, 480, 24]];

  // 最上階ペントハウス・スカイラウンジ（y = 8〜38）
  ctx.fillStyle = '#fff0c4';
  ctx.fillRect(16, 12, 480, 24);
  ctx.fillStyle = accentHex;
  ctx.fillRect(20, 38, 472, 3); // ネオンアンダーライト

  // 各階フロア（y = 48〜496、フロア高さ36px）
  for (let y = 52; y < 490; y += 36) {
    // コンクリートスラブ＆バルコニー手すりベース
    ctx.fillStyle = '#161e38';
    ctx.fillRect(0, y + 26, 512, 10);
    // バルコニー手すり反射ライン
    ctx.fillStyle = '#3a4b78';
    ctx.fillRect(0, y + 26, 512, 2);

    for (let x = 12; x < 490; x += 60) {
      const roomSeed = Math.random();
      const w = 50;
      const h = 22;

      glass.push([x, y, w, h]);
      if (roomSeed > 0.38) {
        // 点灯部屋：ホテル・マンションの豊かな階調
        let winCol = '#ffe8b4'; // ウォームゴールド
        if (roomSeed > 0.82) winCol = accentHex; // テーマアクセントネオン
        else if (roomSeed > 0.64) winCol = '#7ae7ff'; // クールシアン

        paintLitWindow(ctx, x, y, w, h, winCol);

        // ブラインドの横縞陰影（リアルな窓の奥行き）
        ctx.fillStyle = 'rgba(10, 15, 36, 0.42)';
        for (let sl = y + 4; sl < y + h - 2; sl += 4) {
          ctx.fillRect(x, sl, w, 1.5);
        }

        // カーテンの左右影
        ctx.fillStyle = 'rgba(8, 12, 30, 0.55)';
        ctx.fillRect(x, y, 6, h);
        ctx.fillRect(x + w - 6, y, 6, h);
      } else {
        // 消灯部屋（ダークガラス＋うっすらとした外光反射）
        ctx.fillStyle = '#101730';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#182448';
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
      }

      // アルミサッシ縦フレーム
      ctx.fillStyle = '#222f52';
      ctx.fillRect(x + w, y, 10, h + 14);
    }
  }

  const tex = finishFacadeTexture(c, true);
  const spec = createFacadeSpecMap(512, glass, 0.7, 0.22);
  enableWindowLife(tex, glass);
  spec.wrapS = spec.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    color: 0x141a32,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.15,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec,
    envMapIntensity: 1.6
  });
}
