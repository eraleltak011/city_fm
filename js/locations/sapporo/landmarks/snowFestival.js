// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { createSignTexture, makeHDRNeonMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildSnowFestival(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    uplight,
    sculptMat,
    redRoofMat,
    darkMat,
  } = ctx;
  const snowCastle = new THREE.Group();
  (() => {
    const g = snowCastle;
    const geos = [];
    addBoxToGeoList(geos, 26, 4, 34, 0, 2, 0);                 // 基壇
    addBoxToGeoList(geos, 16, 12, 20, 0, 10, 0);               // 本丸
    addBoxToGeoList(geos, 10, 6, 12, 0, 19, 0);                // 上層
    // 四隅の円塔＋とんがり屋根
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      addCylinderToGeoList(geos, 2.4, 2.8, 18, 12, sx * 9, 13, sz * 12);
      addCylinderToGeoList(geos, 0.05, 3.2, 6, 12, sx * 9, 25, sz * 12);
    });
    // 中央の尖塔
    addCylinderToGeoList(geos, 2.6, 2.6, 8, 12, 0, 26, 0);
    addCylinderToGeoList(geos, 0.05, 3.4, 9, 12, 0, 34.5, 0);
    // 正面の大階段（道路側）
    for (let s = 0; s < 6; s++) addBoxToGeoList(geos, 1.2, 4 - s * 0.6, 10, 13.6 - s * 1.2, 2 - s * 0.3, 0);
    // 胸壁（クレネル）
    for (let z = -9; z <= 9; z += 2) addBoxToGeoList(geos, 1, 1.2, 1, 8, 16.6, z);
    addMerged(g, geos, sculptMat);
    // 窓穴（暗い影）
    const holeGeos = [];
    for (let z = -6; z <= 6; z += 4) addBoxToGeoList(holeGeos, 0.1, 3, 1.6, 8.06, 9, z);
    addBoxToGeoList(holeGeos, 0.1, 5, 4, 8.06, 6.5, 0);
    addMerged(g, holeGeos, darkMat);
    [[16, -10], [16, 10], [16, 0]].forEach(([x, z]) => uplight(g, x, z, 0.8));
    g.position.set(-40, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  const snowDaruma = new THREE.Group();
  (() => {
    const g = snowDaruma;
    const geos = [];
    const body = new THREE.SphereGeometry(7, 20, 14);
    body.scale(1, 0.92, 1);
    body.translate(0, 6.2, 0);
    geos.push(body);
    const head = new THREE.SphereGeometry(4.6, 18, 12);
    head.translate(0, 15.4, 0);
    geos.push(head);
    addBoxToGeoList(geos, 18, 1.4, 18, 0, 0.7, 0);
    addMerged(g, geos, sculptMat);
    // 顔（道路側を向く）
    const faceGeos = [];
    [[-1.6], [1.6]].forEach(([z]) => {
      const eye = new THREE.SphereGeometry(0.6, 10, 8);
      eye.translate(4.1, 16.4, z);
      faceGeos.push(eye);
    });
    addBoxToGeoList(faceGeos, 0.4, 0.35, 2.8, 4.25, 14.0, 0, 0, 0, 0);
    addMerged(g, faceGeos, darkMat);
    // バケツの帽子（赤）＆マフラー
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 3.2, 16), redRoofMat);
    hat.position.set(-0.4, 20.6, 0);
    hat.rotation.z = 0.18;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.7, 8, 24), makeHDRNeonMat(0xff4fc6, 1.4));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 11.6;
    g.add(hat, scarf);
    [[9, -5], [9, 5]].forEach(([x, z]) => uplight(g, x, z, 0.7));
    g.position.set(-34, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  const snowSlide = new THREE.Group();
  (() => {
    const g = snowSlide;
    const geos = [];
    addBoxToGeoList(geos, 8, 9, 8, 0, 4.5, 0);
    // 滑り台のスロープ（進行方向へ下る）
    const slopeLen = 22;
    const ang = Math.atan2(8.5, slopeLen);
    addBoxToGeoList(geos, 4.2, 1.2, Math.hypot(8.5, slopeLen), 0, 4.6, 4 + slopeLen / 2, -ang, 0, 0);
    addBoxToGeoList(geos, 0.6, 1.4, Math.hypot(8.5, slopeLen), 2.2, 5.4, 4 + slopeLen / 2, -ang, 0, 0);
    addBoxToGeoList(geos, 0.6, 1.4, Math.hypot(8.5, slopeLen), -2.2, 5.4, 4 + slopeLen / 2, -ang, 0, 0);
    // 階段
    for (let s = 0; s < 9; s++) addBoxToGeoList(geos, 3, s + 1, 1.1, 0, (s + 1) / 2, -4.5 - (8 - s) * 1.1);
    // 雪の白熊（座った姿）
    const bear = new THREE.SphereGeometry(3.2, 14, 10);
    bear.scale(1, 1.1, 0.9);
    bear.translate(-1, 2.8, -16);
    geos.push(bear);
    const bearHead = new THREE.SphereGeometry(1.8, 12, 10);
    bearHead.translate(-0.4, 6.8, -16);
    geos.push(bearHead);
    [-1, 1].forEach(s => {
      const ear = new THREE.SphereGeometry(0.55, 8, 6);
      ear.translate(-0.6, 8.3, -16 + s * 1.2);
      geos.push(ear);
    });
    addMerged(g, geos, sculptMat);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 2.25),
      new THREE.MeshBasicMaterial({ map: createSignTexture("SNOW FESTIVAL '89", '#0a1430', '#ffffff', '#7ab8ff', false), toneMapped: false, side: THREE.DoubleSide })
    );
    sign.position.set(4.2, 11, 0);
    sign.rotation.y = Math.PI / 2;
    g.add(sign);
    [[7, 6], [7, -10]].forEach(([x, z]) => uplight(g, x, z, 0.7));
    g.position.set(-30, 0, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { snowCastle, snowDaruma, snowSlide };
}
