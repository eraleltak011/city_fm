// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。
import * as THREE from 'three';
import { sharedMat } from '../../materials.js';

// 高架床版＆ガードレール＆ネオン管＆コンクリート橋脚（Z72分割）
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

  // ネオン帯：1本の太い帯ではなく、3.5mごとの管の並び（光る管＋暗い継ぎ目＋留め金）。
  // 管の模様はテクスチャで描き、走行に合わせて流す（壁そのものは動かないため）。
  const tubeTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 8;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.08, 'rgba(255,255,255,1)');
    grad.addColorStop(0.74, 'rgba(255,255,255,1)');
    grad.addColorStop(0.82, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 8);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(580 / 3.5, 1);
    return t;
  })();
  const tubeMats = [];
  [-1, 1].forEach(side => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 580, 1, 1, 72), sharedMat.concrete);
    wall.position.set(side * 10.25, 0.45, -240);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 580, 1, 1, 72), sharedMat.steel);
    beam.position.set(side * 9.7, 0.78, -240);
    // 暗い管の芯（継ぎ目でも途切れて見えないよう、うっすら色を残す）
    const hex = side === -1 ? 0xff71ce : 0x01cdfe;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 580, 1, 1, 72),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(0.18), toneMapped: false }));
    core.position.set(side * 9.76, 1.28, -240);
    const tubeMat = new THREE.MeshBasicMaterial({
      map: tubeTex, color: new THREE.Color(hex).multiplyScalar(1.7), transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false
    });
    tubeMats.push(tubeMat);
    const tube = new THREE.Mesh(new THREE.PlaneGeometry(580, 0.13, 72, 1).rotateY(Math.PI / 2), tubeMat);
    tube.position.set(side * 9.7, 1.28, -240);
    group.add(wall, beam, core, tube);
  });

  return { viaductUnderDeck, tubeTex };
}

// ネオン管の模様を走行に合わせて流す（1周期 3.5m）
export function updateViaduct(viaduct, dz) {
  viaduct.tubeTex.offset.x = (viaduct.tubeTex.offset.x + dz / 3.5) % 1;
}
