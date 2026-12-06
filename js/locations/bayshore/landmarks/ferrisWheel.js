// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat } from '../../../materials.js';

// お台場遠景：大観覧車（左オープン海上にそびえる・Instancedスポーク＆ゴンドラ）
// 観覧車イルミネーション（虹の回転 → チェイス → 全体パルス を周期的に切替）
export function buildFerrisWheel({ group }) {
  const ferrisRimOuterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const ferrisRimInnerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  let ferrisGondolas = null;
  const _fwColor = new THREE.Color();
  const ferrisWheel = new THREE.Group();
  const ferrisRotor = new THREE.Group();
  const legMat = sharedMat.silverMetal;
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg1.position.set(-9, 18, 0); leg1.rotation.z = -0.24;
  const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 46, 8), legMat);
  leg2.position.set(9, 18, 0); leg2.rotation.z = 0.24;
  ferrisWheel.add(leg1, leg2);

  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(28, 0.55, 10, 48), ferrisRimOuterMat);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(22, 0.35, 8, 40), ferrisRimInnerMat);
  ferrisRotor.add(rimOuter, rimInner);

  const spokeCount = 24;
  const spokeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 56, 0.24), sharedMat.neonWhite, spokeCount / 2);
  const gondolaInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 2.3, 2.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    spokeCount
  );
  ferrisGondolas = gondolaInst;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    if (i < spokeCount / 2) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, ang);
      dummy.updateMatrix();
      spokeInst.setMatrixAt(i, dummy.matrix);
    }
    dummy.position.set(Math.cos(ang) * 28.6, Math.sin(ang) * 28.6, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    gondolaInst.setMatrixAt(i, dummy.matrix);
    gondolaInst.setColorAt(i, _fwColor.setRGB(1, 1, 1));
  }
  ferrisRotor.add(spokeInst, gondolaInst);
  ferrisRotor.position.y = 40;
  ferrisWheel.add(ferrisRotor);
  ferrisWheel.rotation.y = 0.38;
  ferrisWheel.position.set(-68, -2, -255);
  group.add(ferrisWheel);

  return { ferrisWheel, ferrisRotor, ferrisRimOuterMat, ferrisRimInnerMat, ferrisGondolas, _fwColor };
}

export function updateFerrisLights(parts, elapsed) {
  const { ferrisRimOuterMat, ferrisRimInnerMat, ferrisGondolas, _fwColor } = parts;
  const cycle = elapsed % 24;
  const mode = cycle < 9 ? 0 : cycle < 16 ? 1 : 2;
  const hueBase = (elapsed * 0.05) % 1;
  ferrisRimOuterMat.color.setHSL(hueBase, 0.9, 0.6).multiplyScalar(2.0);
  ferrisRimInnerMat.color.setHSL((hueBase + 0.33) % 1, 0.9, 0.6).multiplyScalar(2.0);
  if (!ferrisGondolas) return;
  const n = ferrisGondolas.count;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (mode === 0) {
      // 虹が回転
      _fwColor.setHSL((u + elapsed * 0.08) % 1, 1.0, 0.6).multiplyScalar(2.0);
    } else if (mode === 1) {
      // 光の粒が周回（チェイス）
      const head = (elapsed * 0.45) % 1;
      const dist = Math.min(Math.abs(u - head), 1 - Math.abs(u - head));
      const k = Math.max(0, 1 - dist * 7);
      _fwColor.setRGB(0.25 + k * 1.9, 0.12 + k * 1.2, 0.5 + k * 1.6);
    } else {
      // 全体が同色でゆっくり呼吸
      const k = 0.55 + 0.45 * Math.sin(elapsed * 3.0);
      _fwColor.setHSL(hueBase, 0.95, 0.55).multiplyScalar(0.6 + k * 1.6);
    }
    ferrisGondolas.setColorAt(i, _fwColor);
  }
  ferrisGondolas.instanceColor.needsUpdate = true;
}

// 観覧車の回転
export function spinFerrisWheel({ ferrisRotor }, dt) {
  ferrisRotor.rotation.z += dt * 0.14;
}
