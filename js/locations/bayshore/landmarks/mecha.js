// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

// お台場主役③：左側オープン海域・浮島の実物大ネオン・メカスタチュー（実物大RX-0多層装甲＆全身サイコフレーム呼吸発光）
export function buildMechaStatue({ group }) {
  const mechaStatue = new THREE.Group();
  const mechaPsychoMats = [];
  // 1. 海上浮島プラットフォーム＆ステージ
  const islandGeos = [];
  addCylinderToGeoList(islandGeos, 13, 15, 2.8, 16, 0, -2.0, 0); // 浮島コンクリート
  addBoxToGeoList(islandGeos, 11, 0.6, 8, 0, -0.3, 0); // 立像展示ペデスタル
  addCylinderToGeoList(islandGeos, 13.2, 13.2, 0.8, 16, 0, 0.1, 0); // スチール手すりリング

  const mIsland = mergeGeos(islandGeos);
  if (mIsland) mechaStatue.add(new THREE.Mesh(mIsland, sharedMat.concrete));

  // マテリアル定義
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xecf2fd,
    roughness: 0.28,
    metalness: 0.52,
    envMapIntensity: 1.5
  });
  const psychoMat = makeHDRNeonMat(0xff4fc6, 2.1);
  mechaPsychoMats.push(psychoMat); // アニメーションで赤〜緑へ呼吸変色

  const whiteGeos = [];
  const psychoGeos = [];
  const frameGeos = [];
  const accentGeos = [];

  // 2. 左右脚部（堂々とした八の字立ち・多面装甲＆サイコフレーム露出）
  [-1, 1].forEach(side => {
    const lx = side * 2.8;
    const yaw = -side * 0.1;

    // ソール（足裏・つま先・フットカウル）
    addBoxToGeoList(whiteGeos, 2.2, 1.0, 4.4, lx, 0.5, 0.2, 0, yaw, 0);
    // アンクルガード（足首アーマーブロック）
    addBoxToGeoList(whiteGeos, 2.4, 1.4, 2.6, lx, 1.6, -0.2, 0, yaw, 0);
    // すねシンガード（前面エッジの効いた装甲）
    addBoxToGeoList(whiteGeos, 2.2, 5.2, 2.6, lx, 4.8, 0.1, 0, yaw, 0);
    // ふくらはぎ大型バーニアスラスターカウル
    addBoxToGeoList(whiteGeos, 2.4, 4.2, 1.8, lx, 4.4, -1.2, -0.15, yaw, 0);
    // 膝ニークラッシャーアーマー
    addBoxToGeoList(whiteGeos, 1.8, 1.8, 1.4, lx, 7.6, 1.4, 0.1, yaw, 0);
    // 太ももサイハイアーマー
    addBoxToGeoList(whiteGeos, 2.0, 4.4, 2.2, lx, 9.8, 0.1, 0, yaw, 0);

    // 脚部露出サイコフレーム（膝・すね側面）
    addBoxToGeoList(psychoGeos, 1.4, 0.9, 0.8, lx, 7.8, 2.0, 0.1, yaw, 0);
    addBoxToGeoList(psychoGeos, 0.4, 3.8, 1.6, side * 3.8, 4.8, 0.1, 0, yaw, 0);

    // 膝関節＆足首メカフレーム
    addBoxToGeoList(frameGeos, 1.6, 1.6, 1.6, lx, 7.4, 0.1);
    addBoxToGeoList(frameGeos, 1.4, 1.2, 1.4, lx, 1.4, 0.1);
  });

  // 3. 腰部（スカートアーマー＆連邦ブロック）
  addBoxToGeoList(whiteGeos, 1.8, 2.4, 0.6, -1.1, 11.8, 1.6, 0.22, 0, 0); // フロントスカート左
  addBoxToGeoList(whiteGeos, 1.8, 2.4, 0.6, 1.1, 11.8, 1.6, 0.22, 0, 0); // フロントスカート右
  addBoxToGeoList(whiteGeos, 0.6, 2.2, 2.2, -2.6, 11.8, 0.1, 0, 0, 0.18); // サイドスカート左
  addBoxToGeoList(whiteGeos, 0.6, 2.2, 2.2, 2.6, 11.8, 0.1, 0, 0, -0.18); // サイドスカート右
  addBoxToGeoList(whiteGeos, 4.2, 2.6, 0.6, 0, 11.8, -1.5, -0.22, 0, 0); // リアスカート
  addBoxToGeoList(accentGeos, 1.4, 1.4, 1.2, 0, 12.6, 1.6); // センターVブロック（赤）

  // 4. 胴体（トルソー・チェスト＆サイコフレーム呼吸スリット）
  addBoxToGeoList(whiteGeos, 4.2, 2.2, 3.2, 0, 13.8, 0); // 腹部カウル
  addBoxToGeoList(whiteGeos, 6.4, 2.8, 4.2, 0, 16.2, 0.1); // 胸部メインブレスト装甲
  addBoxToGeoList(whiteGeos, 4.4, 0.8, 2.8, 0, 17.8, 0); // 襟元カラー装甲
  addBoxToGeoList(accentGeos, 1.2, 1.8, 1.2, 0, 15.6, 1.9); // コックピットハッチ（赤）

  // 胸部エアインテークダクト（ゴールドイエロー）
  [-1, 1].forEach(side => {
    addBoxToGeoList(accentGeos, 1.4, 0.9, 0.5, side * 1.8, 15.6, 2.1);
    // 胸部サイコフレームスリット
    addBoxToGeoList(psychoGeos, 1.8, 1.2, 0.8, side * 1.8, 16.4, 2.1);
  });
  // 腹部中央サイコフレームリブ
  addBoxToGeoList(psychoGeos, 1.6, 1.4, 0.6, 0, 14.0, 1.5);

  // 5. 肩アーマー（大型ショルダースラスター）＆腕部
  [-1, 1].forEach(side => {
    const sx = side * 5.2;
    // 肩アーマー本体＆サイコフレームスリット
    addBoxToGeoList(whiteGeos, 3.4, 3.6, 4.2, sx, 16.8, 0);
    addBoxToGeoList(whiteGeos, 0.6, 2.4, 3.6, side * 7.0, 16.8, 0);
    addBoxToGeoList(psychoGeos, 2.6, 0.4, 3.4, sx, 18.7, 0); // 肩上面サイコフレーム
    addBoxToGeoList(psychoGeos, 0.4, 1.8, 2.6, side * 7.2, 16.8, 0); // 肩側面サイコフレーム

    // 上腕・前腕・マニピュレーター
    const ax = side * 4.8;
    addBoxToGeoList(whiteGeos, 1.8, 3.2, 2.0, ax, 13.8, 0); // 上腕
    addBoxToGeoList(frameGeos, 1.6, 1.4, 1.6, ax, 12.0, 0); // 肘関節
    addBoxToGeoList(whiteGeos, 2.0, 3.6, 2.4, side * 5.0, 10.4, 0.3); // 前腕
    addBoxToGeoList(frameGeos, 1.4, 1.4, 1.4, side * 5.0, 8.2, 0.4); // 握り拳マニピュレーター
  });

  // 6. 頭部（ガンダムフェイス＆シャープなV字ブレードアンテナ）
  addBoxToGeoList(whiteGeos, 2.2, 2.2, 2.6, 0, 19.4, 0.1); // ヘルメット
  [-1, 1].forEach(side => {
    addBoxToGeoList(whiteGeos, 0.4, 1.4, 1.6, side * 1.0, 18.9, 0.7); // 頬当て
    // ツインアイカメラ（ゴールドイエロー/ミント発光）
    addBoxToGeoList(accentGeos, 0.4, 0.28, 0.4, side * 0.45, 19.3, 1.25);
    // シャープな大型ツインブレードアンテナ
    const fin = new THREE.ConeGeometry(0.35, 4.6, 4);
    fin.rotateZ(side * -1.05);
    fin.translate(side * 1.6, 21.2, 1.2);
    whiteGeos.push(fin);
  });
  // アゴの赤いチンガード＆額メインカメラ
  addBoxToGeoList(accentGeos, 0.6, 0.7, 0.6, 0, 18.2, 1.2);
  addBoxToGeoList(accentGeos, 0.5, 0.5, 0.5, 0, 20.6, 1.1);

  // 7. バックパック（ランドセル・バーニアスラスター＆サーベル）
  addBoxToGeoList(frameGeos, 4.4, 4.6, 2.2, 0, 16.0, -1.6);
  addBoxToGeoList(psychoGeos, 3.2, 1.6, 0.5, 0, 16.0, -2.4); // バックパックサイコフレーム
  [-1.2, 1.2].forEach(bx => {
    addCylinderToGeoList(frameGeos, 0.7, 0.9, 1.4, 8, bx, 13.8, -2.6, -0.4, 0, 0); // バーニア
    addCylinderToGeoList(frameGeos, 0.22, 0.26, 3.2, 6, bx * 1.2, 19.6, -2.0, -0.25, 0, 0); // ビームサーベル
  });

  // 各ジオメトリをマージしてパーツ追加（極小Draw call化）
  const mWhite = mergeGeos(whiteGeos);
  if (mWhite) mechaStatue.add(new THREE.Mesh(mWhite, whiteMat));
  const mPsycho = mergeGeos(psychoGeos);
  if (mPsycho) mechaStatue.add(new THREE.Mesh(mPsycho, psychoMat));
  const mFrame = mergeGeos(frameGeos);
  if (mFrame) mechaStatue.add(new THREE.Mesh(mFrame, sharedMat.steel));
  const mAccent = mergeGeos(accentGeos);
  if (mAccent) mechaStatue.add(new THREE.Mesh(mAccent, sharedMat.neonAmber));

  // 8. アップライト光柱（サイアンビーム）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(8, 38, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x01cdfe,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  beam.position.y = 18;

  mechaStatue.add(beam);
  mechaStatue.rotation.y = 0.48;
  mechaStatue.position.set(-34, 0, -165);
  group.add(mechaStatue);

  return { mechaStatue, mechaPsychoMats };
}

// メカスタチューのサイコフレーム呼吸
export function updateMechaStatue({ mechaPsychoMats }, elapsed) {
  const psychoMix = 0.5 + 0.5 * Math.sin(elapsed * 1.1);
  mechaPsychoMats[0].color.setRGB(
    (1.0 - psychoMix * 0.95) * 2.1,
    (0.3 + psychoMix * 0.7) * 2.1,
    (0.78 - psychoMix * 0.15) * 2.1
  );
}
