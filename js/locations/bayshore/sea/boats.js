// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

// 東京湾の屋形船・クルーズ船（専用材質・引き波テクスチャも、元の順でここで作る）
export function buildBoats({ group }) {
  // 船専用マテリアルプール＆プロシージャル引き波テクスチャ
  const yakatabuneWoodMat = new THREE.MeshStandardMaterial({
    color: 0x1c140d,
    roughness: 0.78,
    metalness: 0.12
  });
  const yakatabuneRoofMat = new THREE.MeshStandardMaterial({
    color: 0x11161d,
    roughness: 0.65,
    metalness: 0.35
  });
  const cruiseHullMat = new THREE.MeshStandardMaterial({
    color: 0xe2ecf5,
    roughness: 0.3,
    metalness: 0.28,
    envMapIntensity: 1.4
  });
  const cruiseDeckMat = new THREE.MeshStandardMaterial({
    color: 0x3e2b20,
    roughness: 0.75,
    metalness: 0.1
  });

  // 水面引き波テクスチャ（V字白波）
  const boatWakeCanvas = document.createElement('canvas');
  boatWakeCanvas.width = 128; boatWakeCanvas.height = 256;
  (() => {
    const ctx = boatWakeCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    g.addColorStop(0.35, 'rgba(180, 230, 255, 0.45)');
    g.addColorStop(0.75, 'rgba(100, 180, 255, 0.18)');
    g.addColorStop(1, 'rgba(60, 140, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(64, 8);
    ctx.lineTo(124, 250);
    ctx.lineTo(4, 250);
    ctx.closePath();
    ctx.fill();
  })();
  const boatWakeTex = new THREE.CanvasTexture(boatWakeCanvas);
  boatWakeTex.colorSpace = THREE.SRGBColorSpace;

  // 東京湾ナイトクルーズ船＆屋形船（左側オープン海域を航行）
  const bayBoats = [];
  for (let i = 0; i < 4; i++) {
    const isYakatabune = i % 2 === 0;
    const isForward = i % 2 === 0;
    const boat = new THREE.Group();

    if (isYakatabune) {
      // -----------------------------------------------------------------
      // 江戸前伝統の屋形船（反り上がった舳先＋瓦屋根＋障子窓＋両舷赤提灯列！）
      // -----------------------------------------------------------------
      const hullGeos = [];
      const roofGeos = [];
      const lightGeos = [];
      const lanternGeos = [];
      const steelGeos = [];

      // 1. 木造船体（フラットボトム＋スラントした舳先＋先端みよし）
      addBoxToGeoList(hullGeos, 4.2, 1.2, 11.0, 0, 0.6, 0.5);
      addBoxToGeoList(hullGeos, 3.8, 1.1, 3.4, 0, 0.95, -5.8, 0.22, 0, 0); // 反り上がる舳先
      addBoxToGeoList(hullGeos, 0.5, 1.6, 1.2, 0, 1.3, -7.6); // 舳先（みよし）先端突起
      addBoxToGeoList(hullGeos, 4.0, 0.3, 2.2, 0, 1.1, 5.8); // 船尾デッキ

      // 2. 切妻造りの黒瓦屋根
      addBoxToGeoList(roofGeos, 4.6, 0.22, 9.6, 0, 2.5, 0.2);
      addBoxToGeoList(roofGeos, 0.3, 0.3, 9.8, 0, 2.65, 0.2); // 屋根棟木

      // 3. 障子格子窓（内側から温かい琥珀色の明かり）＆船首ライト
      addBoxToGeoList(lightGeos, 3.6, 1.1, 8.8, 0, 1.7, 0.2);
      addBoxToGeoList(lightGeos, 0.4, 0.4, 0.5, 0, 1.7, -6.8);

      // 4. 朱色喫水線トリム ＆ 両舷にずらりと並ぶ赤提灯列（左右各7個、計14個）
      addBoxToGeoList(lanternGeos, 4.3, 0.18, 11.2, 0, 0.5, 0.5);
      for (let l = 0; l < 7; l++) {
        const lz = -3.8 + l * 1.25;
        [-2.25, 2.25].forEach(lx => {
          addCylinderToGeoList(lanternGeos, 0.26, 0.26, 0.35, 8, lx, 2.2, lz);
        });
      }

      // 5. 舳先の旗竿 ＆ 船尾スチール手すり
      addCylinderToGeoList(steelGeos, 0.04, 0.06, 2.0, 6, 0, 2.1, -7.2);
      addBoxToGeoList(steelGeos, 3.8, 0.6, 0.08, 0, 1.5, 6.7);

      // マージしてパーツ追加
      const mHull = mergeGeos(hullGeos);
      if (mHull) boat.add(new THREE.Mesh(mHull, yakatabuneWoodMat));
      const mRoof = mergeGeos(roofGeos);
      if (mRoof) boat.add(new THREE.Mesh(mRoof, yakatabuneRoofMat));
      const mLight = mergeGeos(lightGeos);
      if (mLight) boat.add(new THREE.Mesh(mLight, sharedMat.neonAmber));
      const mLantern = mergeGeos(lanternGeos);
      if (mLantern) boat.add(new THREE.Mesh(mLantern, sharedMat.neonRed));
      const mSteel = mergeGeos(steelGeos);
      if (mSteel) boat.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

      // 6. 水面の扇形引き波（Wake）
      const wakeMat = new THREE.MeshBasicMaterial({
        map: boatWakeTex,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 18), wakeMat);
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.02, 6.5);
      boat.add(wake);
      boat.userData.wake = wake;

    } else {
      // -----------------------------------------------------------------
      // モダンナイトクルーズ客船（クリッパーバウ＋多層デッキ＋客室パノラマ窓＋煙突＋航海灯）
      // -----------------------------------------------------------------
      const hullGeos = [];
      const deckGeos = [];
      const winGeos = [];
      const trimGeos = [];
      const steelGeos = [];

      // 1. 流線型ホワイト船体（クリッパーバウ・前傾船首＆トランサム船尾）
      addBoxToGeoList(hullGeos, 6.4, 1.8, 18.0, 0, 0.9, 1.0);
      addBoxToGeoList(hullGeos, 5.4, 1.8, 7.2, 0, 1.1, -9.5, 0.18, 0, 0); // スラント前傾船首
      addBoxToGeoList(hullGeos, 0.6, 2.2, 2.5, 0, 1.4, -13.1); // 最先端クリッパーステム
      addBoxToGeoList(hullGeos, 6.0, 0.4, 2.2, 0, 0.5, 10.8); // 船尾スイムステップ
      addBoxToGeoList(hullGeos, 4.2, 1.4, 4.8, 0, 4.3, -2.5); // フライングブリッジ操舵室

      // 2. ウッド調オープンデッキ
      addBoxToGeoList(deckGeos, 5.2, 0.25, 14.0, 0, 3.5, 1.5);

      // 3. 客室パノラマ窓（ネオンシアン）＆操舵室フロントウインドウ
      addBoxToGeoList(winGeos, 5.6, 1.2, 16.0, 0, 2.3, 1.0);
      addBoxToGeoList(winGeos, 3.8, 0.8, 0.6, 0, 4.4, -4.8, -0.22, 0, 0);

      // 4. マリンピンク／レッドの喫水線アクセント＆スポーティ煙突
      addBoxToGeoList(trimGeos, 6.55, 0.22, 18.2, 0, 0.65, 1.0);
      addCylinderToGeoList(trimGeos, 0.8, 1.0, 2.2, 8, 0, 5.2, 2.2, 0.25, 0, 0);

      // 5. ステンレス手すり ＆ レーダーマスト
      addBoxToGeoList(steelGeos, 5.3, 0.6, 0.08, 0, 3.9, 8.4);
      addBoxToGeoList(steelGeos, 0.08, 0.6, 13.8, -2.6, 3.9, 1.5);
      addBoxToGeoList(steelGeos, 0.08, 0.6, 13.8, 2.6, 3.9, 1.5);
      addCylinderToGeoList(steelGeos, 0.08, 0.14, 3.2, 6, 0, 6.2, -1.0);
      addBoxToGeoList(steelGeos, 1.8, 0.08, 0.08, 0, 7.2, -1.0);

      // マージしてパーツ追加
      const mHull = mergeGeos(hullGeos);
      if (mHull) boat.add(new THREE.Mesh(mHull, cruiseHullMat));
      const mDeck = mergeGeos(deckGeos);
      if (mDeck) boat.add(new THREE.Mesh(mDeck, cruiseDeckMat));
      const mWin = mergeGeos(winGeos);
      if (mWin) boat.add(new THREE.Mesh(mWin, sharedMat.neonCyan));
      const mTrim = mergeGeos(trimGeos);
      if (mTrim) boat.add(new THREE.Mesh(mTrim, sharedMat.neonPink));
      const mSteel = mergeGeos(steelGeos);
      if (mSteel) boat.add(new THREE.Mesh(mSteel, sharedMat.silverMetal));

      // 6. 公式航海灯（右舷グリーン、左舷レッド、マストホワイト）
      const stLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), sharedMat.neonMint);
      stLight.position.set(3.2, 3.8, -1.0);
      const portLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), sharedMat.neonRed);
      portLight.position.set(-3.2, 3.8, -1.0);
      const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), sharedMat.neonWhite);
      mastLight.position.set(0, 7.8, -1.0);
      boat.add(stLight, portLight, mastLight);

      // 7. クルーズ船V字白波（Wake）
      const wakeMat = new THREE.MeshBasicMaterial({
        map: boatWakeTex,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(12, 28), wakeMat);
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.02, 11);
      boat.add(wake);
      boat.userData.wake = wake;
    }

    // 進行方向に合わせて船首を向ける
    boat.rotation.y = isForward ? Math.PI : 0;
    boat.position.set(-28 - i * 16, -2.5, -60 - i * 95);
    boat.userData.speed = (isYakatabune ? 3.8 : 7.2) * (isForward ? 1 : -1);
    group.add(boat);
    bayBoats.push(boat);
  }

  return { bayBoats };
}

export function updateBoats({ bayBoats }, dt, elapsed, dz) {
  for (let i = 0; i < bayBoats.length; i++) {
    const b = bayBoats[i];
    b.position.z += (dz * 0.6 + b.userData.speed * dt);
    b.position.y = -2.5 + Math.sin(elapsed * 2.2 + i * 1.3) * 0.18;
    // 波による微小なピッチングとローリング
    b.rotation.z = Math.sin(elapsed * 1.6 + i * 1.5) * 0.022;
    b.rotation.x = Math.cos(elapsed * 1.1 + i * 1.2) * 0.014;

    if (b.userData.wake) {
      b.userData.wake.material.opacity = 0.28 + Math.sin(elapsed * 3.5 + i) * 0.08;
    }

    if (b.position.z > 65) b.position.z = -410;
    if (b.position.z < -430) b.position.z = 55;
  }
}
