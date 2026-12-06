// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildPromenadeFactory(ctx) {
  const {
    SEG_PER_M,
    addRun,
    seawallMat,
    railMat,
    seawallNeonMat,
    promenadeMats,
    makePromenadeTexture,
  } = ctx;
  function buildPromenade(run) {
    const len = run.end - run.start;
    const zSeg = Math.ceil(len * SEG_PER_M);
    const g = new THREE.Group();
    const zc = -len / 2;
    const pMat = new THREE.MeshStandardMaterial({ map: makePromenadeTexture(len), roughness: 0.55, metalness: 0.2 });
    promenadeMats.push(pMat);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(9.0, len, 1, zSeg), pMat);
    top.rotation.x = -Math.PI / 2;
    top.position.set(-14.6, 0.22, zc);
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.9, len, 1, 1, zSeg), seawallMat);
    body.position.set(-14.6, -1.75, zc);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len, 1, 1, zSeg), railMat);
    rail.position.set(-19.0, 1.25, zc);
    const neon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len, 1, 1, zSeg), seawallNeonMat);
    neon.position.set(-19.28, -0.6, zc);
    g.add(top, body, rail, neon);
    addRun(g, run.start, len);
  }

  return { buildPromenade };
}
