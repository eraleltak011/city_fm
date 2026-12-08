// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, aviationBeaconMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildMoiwa(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    snowMat,
    slopeLightMat,
  } = ctx;
  const moiwa = new THREE.Group();
  (() => {
    const g = moiwa;
    const mtn = new THREE.SphereGeometry(140, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    mtn.scale(1, 0.62, 0.9);
    const posAttr = mtn.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, posAttr.getY(i) * (1 + 0.12 * Math.sin(x * 0.05) * Math.cos(z * 0.04)));
    }
    mtn.computeVertexNormals();
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x1c2234, roughness: 0.95, metalness: 0.0, emissive: 0x0c1220, emissiveIntensity: 0.8 });
    g.add(new THREE.Mesh(mtn, hillMat));
    // スキー場のゲレンデ（雪の帯）＋ナイター照明の列
    const slopeGeos = [];
    const lightGeos = [];
    for (let k = 0; k < 3; k++) {
      const a = -0.9 + k * 0.32;
      for (let t = 0.15; t < 0.9; t += 0.05) {
        const rr = 140 * t;
        const y = 86.8 * Math.cos(Math.asin(Math.min(1, t))) - 0.5;
        const x = -Math.cos(a) * rr;
        const z = Math.sin(a) * rr * 0.9;
        addBoxToGeoList(slopeGeos, 8, 0.5, 9, x, y + 0.6, z);
        if (Math.round(t * 20) % 2 === 0) addBoxToGeoList(lightGeos, 1.2, 1.2, 1.2, x, y + 4, z + 5);
      }
    }
    addMerged(g, slopeGeos, snowMat);
    addMerged(g, lightGeos, slopeLightMat);
    // 山頂のテレビ・ラジオ塔
    const antGeos = [];
    [[-6, 0, 30], [6, 4, 24], [0, -8, 20]].forEach(([x, z, h]) => addCylinderToGeoList(antGeos, 0.4, 1.4, h, 6, x, 86 + h / 2, z));
    addMerged(g, antGeos, sharedMat.steel);
    [[-6, 0, 30], [6, 4, 24], [0, -8, 20]].forEach(([x, z, h]) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), aviationBeaconMat);
      b.position.set(x, 86 + h, z);
      g.add(b);
    });
    g.position.set(250, -10, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { moiwa };
}
