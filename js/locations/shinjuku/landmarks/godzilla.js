// 新宿主役①：ゴジラ専用広場（シネマビル＋巨大ネオン怪獣＋前足爪＋鋭い牙列＋背びれチャージ＆放射熱線！）
import * as THREE from 'three';
import {
  sharedMat,
  createSignTexture,
  shinjukuShopMats,
  makeHDRNeonMat,
  mergeGeos,
  addBoxToGeoList,
  addCylinderToGeoList
} from '../../../materials.js';

export function buildGodzilla(ctx) {
  const godzillaPlaza = new THREE.Group();
  const godzillaSpines = [];
  // 1. シネマビル本体＆テラス構造
  const cinema = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), shinjukuShopMats[0]);
  cinema.position.set(0, 12, 0);

  const marqueeTex = createSignTexture('CINEMA 89 // SHINJUKU', '#1c0726', '#ffd166', '#ff3596', false);
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.6), new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false }));
  marquee.position.set(12.2, 21.5, 0);
  marquee.rotation.y = Math.PI / 2;

  // テラスコンクリート＆スチール手すりジオメトリ
  const terraceConcGeos = [];
  const terraceSteelGeos = [];
  // 屋上パラペット壁（道路側・X=12）
  addBoxToGeoList(terraceConcGeos, 0.6, 1.4, 24, 12.1, 24.7, 0);
  addBoxToGeoList(terraceConcGeos, 24, 1.4, 0.6, 0, 24.7, -11.8);
  addBoxToGeoList(terraceConcGeos, 24, 1.4, 0.6, 0, 24.7, 11.8);
  // 黒いスチール手すりパイプ
  addBoxToGeoList(terraceSteelGeos, 0.08, 0.08, 23.6, 12.1, 25.7, 0);
  [-10, -5, 0, 5, 10].forEach(pz => {
    addBoxToGeoList(terraceSteelGeos, 0.08, 0.8, 0.08, 12.1, 25.3, pz);
  });

  const mergedTerraceConc = mergeGeos(terraceConcGeos);
  if (mergedTerraceConc) godzillaPlaza.add(new THREE.Mesh(mergedTerraceConc, sharedMat.concrete));
  const mergedTerraceSteel = mergeGeos(terraceSteelGeos);
  if (mergedTerraceSteel) godzillaPlaza.add(new THREE.Mesh(mergedTerraceSteel, sharedMat.silverMetal));

  // 2. ゴジラヘッド本体（迫力の怪獣骨格・皮膚・筋肉ジオメトリ）
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x222a3e,
    roughness: 0.58,
    metalness: 0.32,
    emissive: 0x091428,
    emissiveIntensity: 0.75
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.35,
    metalness: 0.85
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xf5f7ec,
    roughness: 0.3,
    metalness: 0.1,
    emissive: 0x282c20,
    emissiveIntensity: 0.3
  });

  const skinGeos = [];
  const teethGeos = [];
  const clawGeos = [];

  // 首筋＆喉元プレート（前傾してビルから身を乗り出す迫力のシルエット）
  addCylinderToGeoList(skinGeos, 4.6, 6.8, 16, 10, 0, 31, 0);
  addBoxToGeoList(skinGeos, 4.4, 9.0, 3.6, 2.6, 30.5, 0); // 喉仏・前面甲殻
  addBoxToGeoList(skinGeos, 4.0, 11.0, 4.2, -3.0, 32.2, 0); // 首背面隆起

  // 頭蓋骨本体（角ばった重厚な頭頂・後頭部）
  addBoxToGeoList(skinGeos, 8.0, 5.8, 9.8, 2.0, 40.0, 0);
  addBoxToGeoList(skinGeos, 4.8, 4.5, 8.4, -2.5, 39.6, 0); // 後頭部プレート

  // 突出した眉丘（獰猛な眼窩のひさし）
  [-1, 1].forEach(side => {
    addBoxToGeoList(skinGeos, 3.8, 1.5, 3.6, 4.4, 42.1, side * 2.8);
    // 側頭部エラ・甲殻突起
    addBoxToGeoList(skinGeos, 2.4, 2.2, 1.2, 0.8, 38.6, side * 5.2);
  });

  // マズル（上顎・先端に向かってシェイプされた鼻先＆鼻孔）
  addBoxToGeoList(skinGeos, 6.0, 3.4, 7.0, 6.4, 39.8, 0);
  addBoxToGeoList(skinGeos, 1.8, 1.3, 3.4, 9.2, 40.6, 0); // 鼻先・鼻孔ブロック

  // 下顎（大きく開口した迫力の下顎枝＆オトガイ）
  addBoxToGeoList(skinGeos, 6.4, 2.2, 6.6, 5.5, 34.6, 0);
  addBoxToGeoList(skinGeos, 2.2, 2.4, 4.8, 8.6, 35.1, 0); // オトガイ顎先
  [-1, 1].forEach(side => {
    addBoxToGeoList(skinGeos, 3.6, 4.0, 1.8, 2.0, 36.4, side * 3.8); // 顎関節
  });

  // 3. 鋭利な牙列（上下の顎にずらりと並ぶ白い牙！）
  // 上顎の牙（下向き・左右各6本）
  for (let t = 0; t < 6; t++) {
    const tx = 4.2 + t * 0.95;
    [-1, 1].forEach(side => {
      const tz = side * (3.1 - t * 0.28);
      const tooth = new THREE.ConeGeometry(0.2, 0.9, 5);
      tooth.rotateZ(Math.PI);
      tooth.translate(tx, 38.2, tz);
      teethGeos.push(tooth);
    });
  }
  // 下顎の牙（上向き・左右各5本）
  for (let t = 0; t < 5; t++) {
    const tx = 4.6 + t * 0.95;
    [-1, 1].forEach(side => {
      const tz = side * (2.8 - t * 0.26);
      const tooth = new THREE.ConeGeometry(0.2, 0.85, 5);
      tooth.translate(tx, 35.7, tz);
      teethGeos.push(tooth);
    });
  }

  // 4. 新宿東宝ビルの象徴：ビルテラスの壁をガシッと掴む巨大な前足＆鋭利な黒爪！
  [-1, 1].forEach(side => {
    const armZ = side * 6.8;
    // 前腕筋肉
    addBoxToGeoList(skinGeos, 3.8, 2.8, 3.4, 10.4, 25.6, armZ);
    // パラペットを乗り越える手首
    addBoxToGeoList(skinGeos, 2.6, 2.0, 3.8, 12.1, 25.2, armZ);
    // 3本の太い指（壁面に垂れ下がる）
    [-1.2, 0, 1.2].forEach(fz => {
      addBoxToGeoList(skinGeos, 1.2, 3.4, 0.9, 12.7, 23.4, armZ + fz);
      // 指先の鋭利な黒光りする鉤爪
      const claw = new THREE.ConeGeometry(0.38, 1.4, 5);
      claw.rotateZ(-Math.PI * 0.65);
      claw.translate(13.2, 21.6, armZ + fz);
      clawGeos.push(claw);
    });
  });

  // 結合してメッシュ生成
  const mergedSkin = mergeGeos(skinGeos);
  if (mergedSkin) godzillaPlaza.add(new THREE.Mesh(mergedSkin, skinMat));
  const mergedTeeth = mergeGeos(teethGeos);
  if (mergedTeeth) godzillaPlaza.add(new THREE.Mesh(mergedTeeth, teethMat));
  const mergedClaws = mergeGeos(clawGeos);
  if (mergedClaws) godzillaPlaza.add(new THREE.Mesh(mergedClaws, clawMat));

  // 5. 獰猛なネオンアンバーの瞳
  [-1, 1].forEach(ez => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), sharedMat.neonAmber);
    eye.position.set(6.4, 41.2, ez * 2.6);
    godzillaPlaza.add(eye);
  });

  // 口内発光球
  const godzillaMouthGlow = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 10), makeHDRNeonMat(0x00e5ff, 0.2));
  godzillaMouthGlow.position.set(5.8, 37.2, 0);

  // 6. 三叉状のギザギザ背びれ列（中央メイン6枚＋左右サブ8枚、合計14枚で順次チャージ！）
  // 中央メイン背びれ
  for (let s = 0; s < 6; s++) {
    const spMat = makeHDRNeonMat(0x00d9ff, 0.45);
    const spGroup = new THREE.Group();
    // メイン突起
    const mainFin = new THREE.Mesh(new THREE.ConeGeometry(1.8 - s * 0.12, 5.8 - s * 0.45, 4), spMat);
    mainFin.rotation.z = 0.72;
    spGroup.add(mainFin);
    // 枝角状サブ突起（ゴジラ独特の炎のようなギザギザ結晶フィン）
    const subFin = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.6, 4), spMat);
    subFin.position.set(-0.8, -1.0, 0);
    subFin.rotation.z = 1.05;
    spGroup.add(subFin);

    spGroup.position.set(-4.6 - s * 0.45, 24 + s * 3.6, 0);
    godzillaPlaza.add(spGroup);
    godzillaSpines.push({ mesh: spGroup, mat: spMat });
  }
  // 左右サブ背びれ列（各4枚）
  for (let s = 0; s < 4; s++) {
    [-1, 1].forEach(side => {
      const spMat = makeHDRNeonMat(0x00bfff, 0.4);
      const subSp = new THREE.Mesh(new THREE.ConeGeometry(1.0 - s * 0.1, 3.6 - s * 0.35, 4), spMat);
      subSp.position.set(-4.0 - s * 0.4, 25 + s * 3.4, side * 2.5);
      subSp.rotation.z = 0.75;
      subSp.rotation.x = side * 0.28;
      godzillaPlaza.add(subSp);
      godzillaSpines.push({ mesh: subSp, mat: spMat });
    });
  }

  // 7. 放射熱線ビーム
  const godzillaBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.8, 125, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f0ff).multiplyScalar(2.6),
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  godzillaBeam.position.set(58, 62, 0);
  godzillaBeam.rotation.z = -1.16;

  // 専用広場アップライト光柱×3本
  for (let b = -1; b <= 1; b++) {
    const pillar = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 58, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38b6ff,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    pillar.position.set(b * 6, 29, b * 4);
    godzillaPlaza.add(pillar);
  }

  godzillaPlaza.add(cinema, marquee, godzillaMouthGlow, godzillaBeam);
  godzillaPlaza.position.set(-30, 0, -210);
  ctx.group.add(godzillaPlaza);
  return { godzillaPlaza, godzillaSpines, godzillaBeam, godzillaMouthGlow };
}

// 背びれチャージ＆放射熱線サイクル（10秒周期）
export function updateGodzilla(parts, elapsed) {
  const { godzillaSpines, godzillaMouthGlow, godzillaBeam } = parts;
  const gCycle = elapsed % 10.0;
  const charge = gCycle > 4.2 && gCycle < 6.4 ? (gCycle - 4.2) / 2.2 : (gCycle >= 6.4 && gCycle < 8.4 ? 1.0 : 0.0);
  const firing = gCycle >= 6.4 && gCycle < 8.4;
  for (let s = 0; s < godzillaSpines.length; s++) {
    const thresh = s / godzillaSpines.length;
    const glow = charge > thresh ? 2.4 : 0.42;
    godzillaSpines[s].mat.color.setHex(0x00e5ff).multiplyScalar(glow);
  }
  if (godzillaMouthGlow) godzillaMouthGlow.material.color.setHex(0x00f0ff).multiplyScalar(firing ? 2.8 : charge * 1.4);
  if (godzillaBeam) {
    godzillaBeam.material.opacity = firing ? (0.55 + Math.sin(elapsed * 40) * 0.18) : 0.0;
    godzillaBeam.scale.set(firing ? 1.0 + Math.sin(elapsed * 30) * 0.15 : 0.1, 1, 1);
  }
}
