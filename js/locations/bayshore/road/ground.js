// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshoreRoad.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, mergeGeos, addBoxToGeoList } from '../../../materials.js';
import { modelMats, treeCrownGeometry, treeTrunkGeometry } from '../../../modelDetails.js';
import { LANDMARK_COURSE_POS } from '../../../bayshoreSections.js';
import { SEG_PER_M, WATER_Y, collectRuns } from './common.js';
import { nearBayshoreStreet } from '../streets/layout.js';

const RAMP_LEN = 46;

// -------------------------------------------------------------------------
// 地上区間（埋立地）
// -------------------------------------------------------------------------
export function buildGroundRuns({ group }) {
  const landMat = new THREE.MeshStandardMaterial({ color: 0x1a1c25, roughness: 0.92, metalness: 0.05 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x3b3e4c, roughness: 0.7, metalness: 0.1 });
  const seawallMat = sharedMat.concrete;
  const leafMat = modelMats.foliage;
  const trunkMat = modelMats.bark;
  const streetLampMat = makeHDRNeonMat(0xffe2a8, 2.2);
  const groundRuns = [];

  function buildGroundRun(run) {
    const len = run.end - run.start;
    const zSeg = Math.ceil(len * SEG_PER_M);
    const g = new THREE.Group();
    const zc = -len / 2;

    // 右：埋立地の地盤（天端 y=-0.3）
    const rightW = 100;
    const right = new THREE.Mesh(new THREE.BoxGeometry(rightW, 3.6, len, 1, 1, zSeg), landMat);
    right.position.set(10.6 + rightW / 2, -2.1, zc);
    // 左：護岸プロムナード（ボートの航路にかからない幅）
    const leftW = 11.4;
    const left = new THREE.Mesh(new THREE.BoxGeometry(leftW, 3.6, len, 1, 1, zSeg), seawallMat);
    left.position.set(-10.6 - leftW / 2, -2.1, zc);
    g.add(right, left);

    // 歩道（右）とプロムナード舗装（左）
    const walkR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, len, 1, 1, zSeg), walkMat);
    walkR.position.set(12.8, -0.15, zc);
    const walkL = new THREE.Mesh(new THREE.BoxGeometry(leftW - 0.6, 0.2, len, 1, 1, zSeg), walkMat);
    walkL.position.set(-10.6 - leftW / 2 + 0.3, -0.2, zc);
    // 護岸天端の海側ネオンライン
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, len, 1, 1, zSeg), sharedMat.neonCyan);
    edge.position.set(-10.6 - leftW + 0.15, 0.55, zc);
    // 護岸の手すり
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len, 1, 1, zSeg), sharedMat.silverMetal);
    rail.position.set(-10.6 - leftW + 0.15, 1.05, zc);
    g.add(walkR, walkL, edge, rail);

    // 入口の盛土スロープ（海面から地盤が立ち上がる）
    const rampGeos = [];
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const zLen = RAMP_LEN / steps;
      const top = -0.3 - (-0.3 - WATER_Y) * (t0 + 0.5 / steps);
      addBoxToGeoList(rampGeos, rightW, 0.8, zLen + 0.2, 10.6 + rightW / 2, top - 0.4, (i + 0.5) * zLen);
      addBoxToGeoList(rampGeos, leftW, 0.8, zLen + 0.2, -10.6 - leftW / 2, top - 0.4, (i + 0.5) * zLen);
    }
    const ramp = mergeGeos(rampGeos);
    if (ramp) g.add(new THREE.Mesh(ramp, landMat));

    // 街灯（右歩道・左プロムナード）＆街路樹（InstancedMesh）
    //   交差点・ペデストリアンデッキ（streets/layout.js）の前後は、横断歩道や階段と重ならないよう空ける
    const lampStep = 25;
    const lampZs = [];
    for (let i = 0; i < Math.floor(len / lampStep); i++) {
      const z = -i * lampStep - 6;
      if (!nearBayshoreStreet(run.start - z, 10)) lampZs.push(z);
    }
    const lampN = lampZs.length;
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), sharedMat.steel, lampN * 2);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.22, 0.5), streetLampMat, lampN * 2);
    const dm = new THREE.Object3D();
    let k = 0;
    for (let i = 0; i < lampN; i++) {
      const z = lampZs[i];
      [[14.4, -1], [-21.2, 1]].forEach(([x, dir]) => {
        dm.position.set(x, 3.4, z); dm.rotation.set(0, 0, 0); dm.updateMatrix();
        poles.setMatrixAt(k, dm.matrix);
        dm.position.set(x + dir * 0.6, 6.9, z); dm.updateMatrix();
        heads.setMatrixAt(k, dm.matrix);
        k++;
      });
    }
    const treeStep = 12.5;
    const treeIdx = [];
    for (let i = 0; i < Math.floor(len / treeStep); i++) {
      if (!nearBayshoreStreet(run.start + i * treeStep + 12, 14)) treeIdx.push(i);
    }
    const treeN = treeIdx.length;
    const trunks = new THREE.InstancedMesh(treeTrunkGeometry, trunkMat, treeN);
    const leaves = new THREE.InstancedMesh(treeCrownGeometry, leafMat, treeN);
    for (let n = 0; n < treeN; n++) {
      const i = treeIdx[n];
      const z = -i * treeStep - 12;
      const s = 0.85 + ((i * 37) % 10) * 0.04;
      dm.position.set(11.6, 1.0, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix();
      trunks.setMatrixAt(n, dm.matrix);
      dm.position.set(11.6, 2.9 * s, z); dm.rotation.set(0, i * 0.7, 0); dm.scale.set(s * 1.6, s * 1.7, s * 1.6); dm.updateMatrix();
      leaves.setMatrixAt(n, dm.matrix);
    }
    dm.scale.set(1, 1, 1);
    [poles, heads, trunks, leaves].forEach(m => { m.frustumCulled = false; g.add(m); });

    // 観覧車の足元広場（青海）
    const fz = -(LANDMARK_COURSE_POS.ferris - run.start);
    if (fz < 0 && fz > -len) {
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 3.6, 32), walkMat);
      plaza.position.set(-68, -2.1, fz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(24.2, 0.16, 6, 64), sharedMat.neonPink);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-68, -0.25, fz);
      g.add(plaza, ring);
    }

    group.add(g);
    groundRuns.push({ group: g, start: run.start, len });
  }
  collectRuns('ground').forEach(buildGroundRun);

  return { groundRuns };
}
