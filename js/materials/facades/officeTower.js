// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';
import { paintLitWindow, createFacadeSpecMap, finishFacadeTexture, enableWindowLife } from '../facade.js';

// 西新宿超高層オフィス：深夜残業フロア・クラスタ密集点灯・アルミサッシ窓マテリアル
export function createOfficeTowerMaterial(tintHex) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // ダークスレート外壁
  ctx.fillStyle = '#070b18';
  ctx.fillRect(0, 0, 512, 512);
  const glass = [];

  const floorHeight = 16;
  const winW = 16;
  const winH = 9;

  for (let y = 10; y < 504; y += floorHeight) {
    // フロアごとの残業確率（リアルな残業都市パターン！）
    // あるフロアは全室点灯（締切前の開発フロア）、あるフロアは全消灯、あるフロアは小クラスタ
    const floorType = Math.random();
    const isOvertimeFloor = floorType > 0.82; // 深夜残業フロア（全点灯）
    const isDarkFloor = floorType < 0.32; // 消灯フロア

    for (let x = 10; x < 500; x += 22) {
      let isLit = false;
      if (isOvertimeFloor) {
        isLit = Math.random() > 0.12;
      } else if (!isDarkFloor) {
        isLit = Math.random() > 0.62;
      }

      glass.push([x, y, winW, winH]);
      if (isLit) {
        const tone = Math.random();
        // 蛍光灯クールホワイト、会議室アンバー、タワーティント
        let officeCol = '#d8f4ff';
        if (tone > 0.88) officeCol = tintHex;
        else if (tone > 0.68) officeCol = '#fff4db';

        paintLitWindow(ctx, x, y, winW, winH, officeCol, false);

        // 蛍光灯ルーバーの微細な横縞スリット
        ctx.fillStyle = 'rgba(7, 11, 24, 0.32)';
        ctx.fillRect(x, y + 4, winW, 1.2);
      } else {
        // 消灯窓＋ダークサッシ
        ctx.fillStyle = '#0c1224';
        ctx.fillRect(x, y, winW, winH);
      }

      // サッシフレーム
      ctx.fillStyle = '#151d34';
      ctx.fillRect(x + winW, y - 2, 6, floorHeight);
    }

    // スラブフレーム
    ctx.fillStyle = '#18223e';
    ctx.fillRect(0, y + winH + 1, 512, floorHeight - winH - 1);
  }

  const tex = finishFacadeTexture(c);
  const spec = createFacadeSpecMap(512, glass, 0.55, 0.45);
  enableWindowLife(tex, glass);
  return new THREE.MeshStandardMaterial({
    color: 0x0e1428,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 1.1,
    roughness: 1.0,
    metalness: 1.0,
    roughnessMap: spec,
    metalnessMap: spec
  });
}
