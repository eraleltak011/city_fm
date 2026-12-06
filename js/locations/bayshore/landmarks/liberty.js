// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

// お台場主役②：自由の女神風ネオン像（多段ペデスタル台座＋緑青ローブ＋7条冠スパイク＋独立宣言書銘板＋黄金トーチ炎）
export function buildLibertyStatue({ group }) {
  const libertyStatue = new THREE.Group();
  let libertyFlame = null;
  // 1. 多段石造りペデスタル台座（コーニスモールディング＋展望テラスフェンス）
  const pedGeos = [];
  const steelGeos = [];
  addBoxToGeoList(pedGeos, 9.2, 1.2, 9.2, 0, 0.6, 0); // 基壇ステップ1
  addBoxToGeoList(pedGeos, 7.8, 1.0, 7.8, 0, 1.7, 0); // 基壇ステップ2
  addBoxToGeoList(pedGeos, 6.8, 0.6, 6.8, 0, 2.5, 0); // 台座下部モール
  addBoxToGeoList(pedGeos, 5.8, 5.2, 5.8, 0, 5.4, 0); // 台座メイン角柱
  addBoxToGeoList(pedGeos, 6.6, 0.7, 6.6, 0, 8.35, 0); // 上部キャピタルモール
  addBoxToGeoList(pedGeos, 7.2, 0.3, 7.2, 0, 8.85, 0); // 展望テラスフロア
  addCylinderToGeoList(pedGeos, 2.4, 2.6, 1.2, 12, 0, 9.6, 0); // 像直下円筒台座

  // 展望テラスの黒スチール手すり
  addBoxToGeoList(steelGeos, 7.0, 0.8, 0.08, 0, 9.4, 3.5);
  addBoxToGeoList(steelGeos, 7.0, 0.8, 0.08, 0, 9.4, -3.5);
  addBoxToGeoList(steelGeos, 0.08, 0.8, 7.0, -3.5, 9.4, 0);
  addBoxToGeoList(steelGeos, 0.08, 0.8, 7.0, 3.5, 9.4, 0);

  const mPed = mergeGeos(pedGeos);
  if (mPed) libertyStatue.add(new THREE.Mesh(mPed, sharedMat.concrete));
  const mSteel = mergeGeos(steelGeos);
  if (mSteel) libertyStatue.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

  // 2. 自由の女神像本体（クラシカルな緑青ブロンズ像）
  const statueMat = new THREE.MeshStandardMaterial({
    color: 0x2e9b88,
    roughness: 0.38,
    metalness: 0.45,
    emissive: 0x0a3328,
    emissiveIntensity: 0.5
  });
  const statueGeos = [];

  // ローブ裾・下部ドレープ（優美に広がる衣のひだ）
  addCylinderToGeoList(statueGeos, 2.0, 2.8, 6.0, 10, 0, 13.2, 0);
  // 左足の踏み出しドレープ（クラシカルなコントラポスト姿勢）
  addBoxToGeoList(statueGeos, 0.9, 2.2, 1.4, -0.5, 11.3, 1.2, 0.14, 0, 0);

  // ローブ上部・胸元・肩掛けトーガ
  addBoxToGeoList(statueGeos, 3.2, 4.4, 2.4, 0, 17.6, 0);
  addBoxToGeoList(statueGeos, 2.6, 3.6, 1.2, 0.2, 17.4, 0.8, 0, 0, 0.28);

  // 首＆頭部
  addCylinderToGeoList(statueGeos, 0.65, 0.8, 1.4, 8, 0, 20.2, 0);
  addBoxToGeoList(statueGeos, 1.4, 1.6, 1.5, 0, 21.4, 0.1); // クラシカルな顔立ち
  addBoxToGeoList(statueGeos, 1.8, 1.8, 1.0, 0, 21.2, -0.5); // 髪のウェーブ

  // 象徴的な7つのスパイク冠（頭部から放射状に伸びる7本の光条スパイク！）
  for (let k = -3; k <= 3; k++) {
    const ang = k * (Math.PI / 8.5);
    const spike = new THREE.ConeGeometry(0.12, 1.3, 5);
    spike.rotateZ(-ang);
    spike.translate(-Math.sin(ang) * 1.1, 22.2 + Math.cos(ang) * 0.35, 0.4);
    statueGeos.push(spike);
  }

  // 左腕＆独立宣言書の銘板（タブレット・胸元に抱える）
  addBoxToGeoList(statueGeos, 0.8, 2.4, 0.8, 1.8, 17.2, 0.4, 0, 0, -0.4);
  addBoxToGeoList(statueGeos, 1.4, 2.0, 0.35, 1.2, 17.4, 1.0, 0.15, -0.2, 0.3);

  // 右腕（高く空へ掲げられた腕＆トーチの柄）
  addBoxToGeoList(statueGeos, 0.8, 2.6, 0.8, -1.6, 19.4, 0.3, 0, 0, 0.55);
  addCylinderToGeoList(statueGeos, 0.36, 0.44, 3.2, 8, -2.5, 22.0, 0.4, 0, 0, 0.32);
  addCylinderToGeoList(statueGeos, 0.24, 0.32, 2.2, 8, -3.2, 24.2, 0.5, 0, 0, 0.25);
  // トーチの火皿（ゴールドカップ）
  addCylinderToGeoList(statueGeos, 0.9, 0.4, 0.7, 8, -3.5, 25.4, 0.55, 0, 0, 0.25);

  const mStatue = mergeGeos(statueGeos);
  if (mStatue) libertyStatue.add(new THREE.Mesh(mStatue, statueMat));

  // 3. トーチの黄金の炎（揺らめくアンバーネオン）
  libertyFlame = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 1), sharedMat.neonAmber);
  libertyFlame.position.set(-3.6, 26.4, 0.55);

  // 4. 台座アップライト光柱（ミントグリーン）
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(6.5, 36, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x05ffa1,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  beam.position.y = 18;

  libertyStatue.add(libertyFlame, beam);
  libertyStatue.position.set(24, -1, -96);
  group.add(libertyStatue);

  return { libertyStatue, libertyFlame };
}

// トーチの炎の揺らめき
export function updateLibertyStatue({ libertyFlame }, elapsed) {
  if (libertyFlame) libertyFlame.scale.setScalar(0.92 + Math.sin(elapsed * 9) * 0.16);
}
