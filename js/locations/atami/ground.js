// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildGround(ctx) {
  const {
    atamiTerrainGroup,
    atamiLandmarkGroup,
    atamiMat,
    HILL_PROFILE,
    atamiGroup,
  } = ctx;
  const LONG = 580;
  const LONG_Z = -240;

  const embankment = new THREE.Mesh(new THREE.BoxGeometry(20.4, 3.6, LONG, 1, 1, 72), atamiMat.embankment);
  embankment.position.set(0, -1.82, LONG_Z);
  atamiGroup.add(embankment);

  // 右歩道（温泉街側）
  const rightWalk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, LONG, 1, 1, 72), atamiMat.sidewalk);
  rightWalk.position.set(11.6, 0.02, LONG_Z);
  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, LONG, 1, 1, 72), atamiMat.rail);
  rightCurb.position.set(9.85, 0.05, LONG_Z);
  atamiGroup.add(rightWalk, rightCurb);

  // 山肌（押し出し断面をZ72分割して曲率に追従）
  (() => {
    const shape = new THREE.Shape();
    shape.moveTo(HILL_PROFILE[0][0], -3.0);
    HILL_PROFILE.forEach(([x, y]) => shape.lineTo(x, y));
    shape.lineTo(HILL_PROFILE[HILL_PROFILE.length - 1][0], -3.0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: LONG, steps: 72, bevelEnabled: false });
    geo.translate(0, 0, LONG_Z - LONG / 2);
    const hill = new THREE.Mesh(geo, atamiMat.hill);
    atamiGroup.add(hill);
  })();

  // 道路と歩道の境のガードレール（2段レール）
  [0.55, 0.95].forEach(y => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, LONG, 1, 1, 72), atamiMat.rail);
    rail.position.set(-10.15, y, LONG_Z);
    atamiGroup.add(rail);
  });

  // 海側の地形（プロムナード・砂浜・断崖・消波ブロック）は区間ごとに atamiTerrain.js で周回位置固定
  atamiGroup.add(atamiTerrainGroup);
  atamiGroup.add(atamiLandmarkGroup);

  return {  };
}
