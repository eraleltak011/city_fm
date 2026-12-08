// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, makeHDRNeonMat, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';

export function buildAkarenga(ctx) {
  const {
    sapporoLandmarkGroup,
    addMerged,
    makeCanvasTex,
    uplight,
    snowMat,
    brickMat,
    slateMat,
    darkMat,
    warmWinMat,
  } = ctx;
  const brickFacadeTex = makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7a2e22';
    ctx.fillRect(0, 0, w, h);
    // れんが目地
    ctx.fillStyle = 'rgba(40, 10, 6, 0.45)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 1);
      for (let x = ((y / 8) % 2) * 8; x < w; x += 16) ctx.fillRect(x, y, 1, 8);
    }
    // 2層の縦長アーチ窓（白い枠＋暖色の灯り）
    for (let floor = 0; floor < 2; floor++) {
      const y0 = 40 + floor * 110;
      for (let x = 18; x < w; x += 64) {
        ctx.fillStyle = '#e8e2d6';
        ctx.fillRect(x - 4, y0 - 4, 36, 70);
        ctx.beginPath(); ctx.arc(x + 14, y0, 18, Math.PI, 0); ctx.fill();
        const lit = (x + floor * 64) % 192 !== 82;
        ctx.fillStyle = lit ? '#ffd38a' : '#1a1820';
        ctx.fillRect(x, y0, 28, 62);
        ctx.beginPath(); ctx.arc(x + 14, y0, 14, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(80, 40, 20, 0.6)';
        ctx.fillRect(x + 13, y0 - 10, 2, 72);
        ctx.fillRect(x, y0 + 28, 28, 2);
      }
    }
    // 白い胴蛇腹
    ctx.fillStyle = '#d8d0c0';
    ctx.fillRect(0, 128, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
  });
  brickFacadeTex.wrapS = THREE.RepeatWrapping;
  const brickFacadeMat = new THREE.MeshStandardMaterial({
    map: brickFacadeTex, emissive: 0xffffff, emissiveMap: brickFacadeTex, emissiveIntensity: 0.55, roughness: 0.85, metalness: 0.02
  });

  const akarenga = new THREE.Group();
  (() => {
    const g = akarenga;
    const L = 76;
    const D = 22;
    const H = 15;
    const body = new THREE.Mesh(new THREE.BoxGeometry(D, H, L), brickMat);
    body.position.y = H / 2;
    g.add(body);
    // 道路側の正面ファサード（左右の翼＋中央の張り出し）
    const faceTex = brickFacadeTex.clone();
    faceTex.repeat.set(6, 1);
    faceTex.needsUpdate = true;
    const faceMat = brickFacadeMat.clone();
    faceMat.map = faceTex;
    faceMat.emissiveMap = faceTex;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(L, H), faceMat);
    face.position.set(-D / 2 - 0.05, H / 2, 0);
    face.rotation.y = -Math.PI / 2;
    g.add(face);
    const wingTex = brickFacadeTex.clone();
    wingTex.repeat.set(1, 1);
    wingTex.needsUpdate = true;
    const wingMat = brickFacadeMat.clone();
    wingMat.map = wingTex;
    wingMat.emissiveMap = wingTex;
    [-1, 1].forEach(s => {
      // 両端の張り出し翼
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3, H + 1.5, 10), brickMat);
      wing.position.set(-D / 2 - 1.5, (H + 1.5) / 2, s * (L / 2 - 5));
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(10, H + 1.5), wingMat);
      wf.position.set(-D / 2 - 3.05, (H + 1.5) / 2, s * (L / 2 - 5));
      wf.rotation.y = -Math.PI / 2;
      g.add(wing, wf);
    });
    // 中央玄関の張り出し＋ペディメント
    const center = new THREE.Mesh(new THREE.BoxGeometry(5, H + 2.5, 14), brickMat);
    center.position.set(-D / 2 - 2.5, (H + 2.5) / 2, 0);
    const cf = new THREE.Mesh(new THREE.PlaneGeometry(14, H + 2.5), wingMat);
    cf.position.set(-D / 2 - 5.05, (H + 2.5) / 2, 0);
    cf.rotation.y = -Math.PI / 2;
    g.add(center, cf);
    // マンサード屋根（スレート）＋雪
    const roofGeos = [];
    const snowGeos = [];
    addBoxToGeoList(roofGeos, D + 1, 3.2, L + 1, 0, H + 1.6, 0);
    addBoxToGeoList(roofGeos, D - 6, 1.6, L - 6, 0, H + 4.0, 0);
    addCylinderToGeoList(roofGeos, 0.01, 6.5, 4.5, 4, -D / 2 - 2.5, H + 4.6, 0, 0, Math.PI / 4, 0);
    addBoxToGeoList(snowGeos, D - 5.6, 0.4, L - 5.6, 0, H + 5.0, 0);
    addBoxToGeoList(snowGeos, D + 1.2, 0.3, L + 1.2, 0, H + 3.3, 0);
    // 屋根窓（ドーマー）
    for (let z = -L / 2 + 6; z <= L / 2 - 6; z += 6) {
      addBoxToGeoList(roofGeos, 1.6, 2.2, 1.8, -D / 2 - 0.2, H + 1.8, z);
      addBoxToGeoList(snowGeos, 1.8, 0.25, 2.0, -D / 2 - 0.2, H + 3.0, z);
    }
    // 八角塔＋ドーム（中央奥）
    addCylinderToGeoList(roofGeos, 3.6, 3.6, 7, 8, 0, H + 7.5, 0);
    addMerged(g, roofGeos, slateMat);
    const dome = new THREE.SphereGeometry(3.8, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.translate(0, H + 11, 0);
    const domeMesh = new THREE.Mesh(dome, slateMat);
    g.add(domeMesh);
    const domeSnow = new THREE.SphereGeometry(3.9, 8, 4, 0, Math.PI * 2, 0, Math.PI / 5);
    domeSnow.translate(0, H + 11.05, 0);
    snowGeos.push(domeSnow);
    addMerged(g, snowGeos, snowMat);
    const towerWin = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      addBoxToGeoList(towerWin, 0.1, 2.6, 1.2, Math.cos(a) * 3.55, H + 7.6, Math.sin(a) * 3.55, 0, -a, 0);
    }
    addMerged(g, towerWin, warmWinMat);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 4, 6), sharedMat.neonAmber);
    spire.position.set(0, H + 16.6, 0);
    g.add(spire);
    // 星（開拓使の赤い五稜星）
    const star = new THREE.Mesh(new THREE.CircleGeometry(1.1, 5), makeHDRNeonMat(0xff2a3a, 2.4));
    star.position.set(-D / 2 - 5.1, H + 1.4, 0);
    star.rotation.y = -Math.PI / 2;
    g.add(star);

    // 前庭：雪の庭・門柱・並ぶ街灯・ライトアップ
    const yardGeos = [];
    const lampGeos = [];
    [-7, 7].forEach(z => addBoxToGeoList(yardGeos, 1.4, 3, 1.4, -D / 2 - 26, 1.5, z));
    for (let z = -L / 2; z <= L / 2; z += 12) {
      addCylinderToGeoList(yardGeos, 0.08, 0.12, 4, 6, -D / 2 - 18, 2, z);
      addBoxToGeoList(lampGeos, 0.5, 0.6, 0.5, -D / 2 - 18, 4.2, z);
    }
    addMerged(g, yardGeos, darkMat);
    addMerged(g, lampGeos, warmWinMat);
    [-30, -15, 0, 15, 30].forEach(z => uplight(g, -D / 2 - 7, z, 0.7));
    g.position.set(40 + D / 2, 0.2, 0);
    sapporoLandmarkGroup.add(g);
  })();

  return { akarenga };
}
