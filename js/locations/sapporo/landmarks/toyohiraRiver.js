// 生成は呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';
import { sharedMat, createSignTexture, makeHDRNeonMat, addBoxToGeoList } from '../../../materials.js';
import { SAPPORO_SECTIONS } from '../../../sapporoSections.js';

export function buildToyohiraRiver(ctx) {
  const {
    sapporoLandmarkGroup,
    P,
    addMerged,
    addBeam,
    snowMat,
    concMat,
    arcLampMat,
    waterMat,
  } = ctx;
  const riverSec = SAPPORO_SECTIONS.find(s => s.key === 'toyohira');
  const RIVER_LEN = riverSec.end - riverSec.start;
  const B0 = P.bridgeStart - riverSec.start;   // 橋の始点（区間内の距離）
  const B1 = P.bridgeEnd - riverSec.start;
  const WATER_Y = -6.5;
  const toyohiraRiver = new THREE.Group();
  (() => {
    const g = toyohiraRiver;
    // 川岸（雪の斜面）と、道路を支える盛土
    const bankGeos = [];
    const fillGeos = [];
    [[0, B0, 1], [B1, RIVER_LEN, -1]].forEach(([z0, z1, dir]) => {
      const len = z1 - z0;
      const drop = -WATER_Y - 0.15;
      const ang = Math.atan2(drop, len);
      const slope = new THREE.BoxGeometry(420, 0.6, Math.hypot(drop, len), 1, 1, 8);
      slope.rotateX(dir > 0 ? ang : -ang);
      slope.translate(0, -0.15 - drop / 2 - 0.3, -(z0 + z1) / 2);
      bankGeos.push(slope);
      const fill = new THREE.BoxGeometry(28, drop + 0.4, len, 1, 1, 8);
      fill.translate(0, -0.35 - drop / 2, -(z0 + z1) / 2);
      fillGeos.push(fill);
    });
    addMerged(g, bankGeos, snowMat);
    addMerged(g, fillGeos, concMat);

    // 川面＋河川敷の雪の中州
    const water = new THREE.Mesh(new THREE.PlaneGeometry(420, B1 - B0 + 20, 1, 30), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_Y, -(B0 + B1) / 2);
    g.add(water);
    const iceGeos = [];
    let s = 7;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let k = 0; k < 60; k++) {
      const geo = new THREE.CylinderGeometry(1.2 + r() * 3.5, 1.4 + r() * 3.5, 0.25, 6);
      geo.scale(1.6, 1, 1);
      geo.translate((r() - 0.5) * 380, WATER_Y + 0.1, -B0 - 12 - r() * (B1 - B0 - 24));
      iceGeos.push(geo);
    }
    [-1, 1].forEach(dir => {
      const bar = new THREE.BoxGeometry(420, 0.4, 14, 1, 1, 1);
      bar.translate(0, WATER_Y + 0.15, dir > 0 ? -B0 - 8 : -B1 + 8);
      iceGeos.push(bar);
    });
    addMerged(g, iceGeos, snowMat);

    // 橋の床版・歩道・高欄・橋脚
    const deckGeos = [];
    const blen = B1 - B0;
    const segs = Math.ceil(blen / 8);
    const deck = new THREE.BoxGeometry(30, 1.6, blen + 10, 1, 1, segs);
    deck.translate(0, -0.82, -(B0 + B1) / 2);
    deckGeos.push(deck);
    [-1, 1].forEach(sx => {
      const walk = new THREE.BoxGeometry(3.6, 0.36, RIVER_LEN, 1, 1, Math.ceil(RIVER_LEN / 8));
      walk.translate(sx * 11.8, 0.02, -RIVER_LEN / 2);
      deckGeos.push(walk);
      const parapet = new THREE.BoxGeometry(0.5, 1.1, RIVER_LEN, 1, 1, Math.ceil(RIVER_LEN / 8));
      parapet.translate(sx * 13.9, 0.55, -RIVER_LEN / 2);
      deckGeos.push(parapet);
    });
    for (let z = B0 + 40; z < B1 - 20; z += 40) {
      [-8, 8].forEach(x => {
        const pier = new THREE.CylinderGeometry(1.6, 1.8, -WATER_Y + 1, 10);
        pier.translate(x, WATER_Y / 2 - 0.8, -z);
        deckGeos.push(pier);
      });
    }
    addMerged(g, deckGeos, concMat);
    const parapetSnow = [];
    [-1, 1].forEach(sx => addBoxToGeoList(parapetSnow, 0.6, 0.2, RIVER_LEN, sx * 13.9, 1.2, -RIVER_LEN / 2));
    addMerged(g, parapetSnow, snowMat);

    // 3連の鋼アーチ（両側）＋吊り材＋アーチに沿った灯り
    const archGeos = [];
    const lampGeos = [];
    const spans = 3;
    const spanLen = blen / spans;
    const rise = 10;
    [-1, 1].forEach(sx => {
      const x = sx * 14.6;
      for (let sp = 0; sp < spans; sp++) {
        const za = B0 + sp * spanLen;
        const N = 16;
        for (let k = 0; k < N; k++) {
          const t0 = k / N;
          const t1 = (k + 1) / N;
          const y0 = Math.sin(Math.PI * t0) * rise + 0.8;
          const y1 = Math.sin(Math.PI * t1) * rise + 0.8;
          addBeam(archGeos, x, y0, -(za + t0 * spanLen), x, y1, -(za + t1 * spanLen), 0.45, 6);
          if (k > 0) {
            addBeam(archGeos, x, 0.8, -(za + t0 * spanLen), x, y0, -(za + t0 * spanLen), 0.08, 4);
            addBoxToGeoList(lampGeos, 0.35, 0.35, 0.35, x, y0 + 0.6, -(za + t0 * spanLen));
          }
        }
      }
    });
    addMerged(g, archGeos, sharedMat.silverMetal);
    addMerged(g, lampGeos, arcLampMat);
    const archSnow = [];
    [-1, 1].forEach(sx => {
      for (let sp = 0; sp < spans; sp++) {
        const za = B0 + sp * spanLen;
        for (let k = 4; k < 13; k++) {
          const t = k / 16;
          addBoxToGeoList(archSnow, 0.7, 0.18, spanLen / 16, sx * 14.6, Math.sin(Math.PI * t) * rise + 1.35, -(za + (t + 1 / 32) * spanLen));
        }
      }
    });
    addMerged(g, archSnow, snowMat);

    // 銘板
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 1),
      new THREE.MeshBasicMaterial({ map: createSignTexture('豊平橋', '#1b1712', '#ffe6b0', '#ffb35a', false), toneMapped: false })
    );
    plate.position.set(-14.25, 1.0, -B0 + 2);
    plate.rotation.y = Math.PI / 2;
    g.add(plate);

    // 上流・下流に架かる別の橋の灯り（川を横切る光の列）
    const farGeos = [];
    [-170, 190].forEach(x => {
      for (let z = B0 - 10; z < B1 + 10; z += 6) addBoxToGeoList(farGeos, 0.6, 0.6, 0.6, x, 3.2, -z);
      for (let z = B0 - 10; z < B1 + 10; z += 6) addBoxToGeoList(farGeos, 0.6, 0.6, 0.6, x + 12, 3.2, -z);
    });
    addMerged(g, farGeos, makeHDRNeonMat(0xffc070, 2.4));
    sapporoLandmarkGroup.add(g);
  })();

  return { toyohiraRiver, riverSec, RIVER_LEN };
}
