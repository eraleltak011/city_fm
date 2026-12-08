// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { sharedMat, createSignTexture } from '../../materials.js';
import { BAYSHORE_SECTIONS, LANDMARK_COURSE_POS, sectionIndexAt, wrapLap } from '../../bayshoreSections.js';
import { TUNNEL_START, TUNNEL_END } from './landmarks/tunnel.js';
import { wrapZ } from './common.js';
import { nearBayshoreStreet } from './streets/layout.js';
import { addRoadLight } from '../../roadGlow.js';

// セクションごとの案内標識（ガントリーの周回位置に応じて差し替え）
const SECTION_SIGN_TEXTS = {
  shibaura: ['芝浦  SHIBAURA', 'RAINBOW BRIDGE ↗ C1'],
  loop: ['RAINBOW BRIDGE ↗ C1', 'TOKYO BAY // FM 89.4'],
  rainbow: ['レインボーブリッジ', 'RAINBOW BRIDGE'],
  daiba: ['台場  DAIBA  EXIT', 'お台場海浜公園 ←'],
  aomi: ['青海  AOMI', '有明  ARIAKE →'],
  ariake: ['有明  ARIAKE', '東京港トンネル ↓'],
  tunnel: ['東京港トンネル ↓', '東京港トンネル ↓'],
  wangan: ['湾岸線 B  芝浦・羽田', 'TOKYO BAY // FM 89.4']
};

// 首都高ガントリー＆街灯（スクロール配列）
export function buildGantries({ group }) {
  const bayshoreGantries = [];
  const gantrySignTexs = [
    createSignTexture('湾岸線 B  お台場・羽田', '#07482b', '#ffffff', '#ffffff', false),
    createSignTexture('RAINBOW BRIDGE ↗ C1', '#07482b', '#ffffff', '#ffffff', false),
    createSignTexture('TOKYO BAY // FM 89.4', '#160a38', '#01cdfe', '#ff4fc6', false)
  ];
  const sectionSignTexs = BAYSHORE_SECTIONS.map(sec =>
    SECTION_SIGN_TEXTS[sec.key].map(t =>
      t.includes('FM 89.4')
        ? createSignTexture(t, '#160a38', '#01cdfe', '#ff4fc6', false)
        : createSignTexture(t, '#07482b', '#ffffff', '#ffffff', false)
    )
  );
  const gantrySigns = [];
  for (let i = 0; i < CONFIG.ARCH_COUNT; i++) {
    const g = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.45, 9.2, 0.45);
    const pL = new THREE.Mesh(postGeo, sharedMat.steel); pL.position.set(-10.2, 4.6, 0);
    const pR = new THREE.Mesh(postGeo, sharedMat.steel); pR.position.set(10.2, 4.6, 0);
    g.add(pL, pR);

    // 街灯アーム
    [-1, 1].forEach(s => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.35), s === -1 ? sharedMat.neonAmber : sharedMat.neonCyan);
      lamp.position.set(s * 8.6, 8.9, 0);
      g.add(lamp);
      addRoadLight(g, s * 8.6, 8.9, 0, s === -1 ? 0xffb830 : 0x00d9ff, { pool: true });
    });

    // ガントリーの間の街灯柱（光だまりを連ねる）
    [-1, 1].forEach(s => {
      const lz = -CONFIG.ARCH_SPACING / 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 8.8, 8), sharedMat.steel);
      pole.position.set(s * 10.2, 4.4, lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), sharedMat.steel);
      arm.position.set(s * 9.4, 8.75, lz);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.35), sharedMat.neonAmber);
      lamp.position.set(s * 8.7, 8.68, lz);
      g.add(pole, arm, lamp);
      addRoadLight(g, s * 8.7, 8.68, lz, 0xffc070, { pool: true, strength: 0.8 });
    });

    if (i % 3 === 0) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.55, 0.45), sharedMat.steel);
      beam.position.set(0, 8.9, 0);
      const signBack = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.36, 0.12), sharedMat.steel);
      signBack.position.set(0, 8.85, 0.22);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 2.3),
        new THREE.MeshBasicMaterial({ map: gantrySignTexs[(i / 3) % gantrySignTexs.length], side: THREE.DoubleSide, toneMapped: false })
      );
      sign.position.set(0, 8.85, 0.29);
      const signPanel = new THREE.Group();
      signPanel.add(beam, signBack, sign);
      g.add(signPanel);
      g.userData.signPanel = signPanel;
      g.userData.sign = sign;
      g.userData.signSlot = (i / 3) % 2;
      g.userData.signSection = -1;
    }
    g.position.z = -i * CONFIG.ARCH_SPACING;
    group.add(g);
    bayshoreGantries.push(g);
  }

  return { bayshoreGantries, sectionSignTexs };
}

// ガントリーのループ配置・トンネル内の非表示・区間ごとの標識差し替え
export function updateGantries({ bayshoreGantries, sectionSignTexs }, dz, lapDistance) {
  for (let i = 0; i < bayshoreGantries.length; i++) {
    const gt = bayshoreGantries[i];
    wrapZ(gt, dz, CONFIG.ARCH_COUNT * CONFIG.ARCH_SPACING, 42);
    const gd = wrapLap(lapDistance - gt.position.z);
    // トンネル内は天井を突き抜けるので出さない
    // 地上区間の交差点・ペデストリアンデッキでは柱が横断歩道・デッキと重なるので出さない
    const bridgeOffset = wrapLap(gd - LANDMARK_COURSE_POS.bridge + CONFIG.LAP_DISTANCE_BY_LOCATION.bayshore / 2)
      - CONFIG.LAP_DISTANCE_BY_LOCATION.bayshore / 2;
    // 吊り橋の主塔・ケーブル区間では柱も外し、それ以外の橋上では重複する案内板だけ消す。
    gt.visible = (gd < TUNNEL_START - 6 || gd > TUNNEL_END + 6)
      && !nearBayshoreStreet(gd, 6) && Math.abs(bridgeOffset) > 82;
    if (gt.userData.signPanel) gt.userData.signPanel.visible = BAYSHORE_SECTIONS[sectionIndexAt(gd)].road !== 'bridge';
    if (gt.userData.sign) {
      const si = sectionIndexAt(gd);
      if (si !== gt.userData.signSection) {
        gt.userData.signSection = si;
        gt.userData.sign.material.map = sectionSignTexs[si][gt.userData.signSlot];
      }
    }
  }
}
