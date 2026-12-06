// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat } from '../../materials.js';

// 高架床版＆ガードレール＆ネオン帯＆コンクリート橋脚（Z72分割）
export function buildViaduct({ group }) {
  const viaductUnderDeck = new THREE.Mesh(new THREE.BoxGeometry(21.2, 1.4, 580, 1, 1, 72), sharedMat.concrete);
  viaductUnderDeck.position.set(0, -0.78, -240);
  group.add(viaductUnderDeck);

  // 海上高架橋脚（44mおきに海中へ打ち込まれた強固なコンクリート橋脚）
  for (let pz = 12; pz >= -520; pz -= 44) {
    const pierL = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 7.5, 8), sharedMat.concrete);
    pierL.position.set(-6.5, -4.5, pz);
    const pierR = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 7.5, 8), sharedMat.concrete);
    pierR.position.set(6.5, -4.5, pz);
    const pierBeam = new THREE.Mesh(new THREE.BoxGeometry(19.4, 1.3, 2.4), sharedMat.concrete);
    pierBeam.position.set(0, -1.2, pz);
    group.add(pierL, pierR, pierBeam);
  }

  [-1, 1].forEach(side => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 580, 1, 1, 72), sharedMat.concrete);
    wall.position.set(side * 10.25, 0.45, -240);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 580, 1, 1, 72), sharedMat.steel);
    beam.position.set(side * 9.7, 0.78, -240);
    const neon = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 580, 1, 1, 72),
      side === -1 ? sharedMat.neonPink : sharedMat.neonCyan
    );
    neon.position.set(side * 9.76, 1.28, -240);
    group.add(wall, beam, neon);
  });

  return { viaductUnderDeck };
}
