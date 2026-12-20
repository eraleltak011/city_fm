// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。
import * as THREE from 'three';
import { sharedMat, aviationBeaconMat, mergeGeos, addBoxToGeoList, addCylinderToGeoList } from '../../../materials.js';
import { addBeam } from './common.js';

// 湾岸レインボー吊り橋×2基（主塔基礎ピア・吊り下げワイヤー・アンカーブロック・航空障害灯・補剛トラス）
export function buildRainbowBridge({ group }) {
  const bridges = [];
  // 「レインボー」照明：メインケーブルの色相がゆっくり巡回し、ケーブル上のランプ列に虹が流れる
  const rainbowCableMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const rainbowTowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  let rainbowLamps = null;
  // 主塔は夜に白く照らし上げられた鋼、補剛トラスは少し暗い灰色（どちらも自発光を足して夜でも形が読める）
  const towerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe9eef5, roughness: 0.45, metalness: 0.35,
    emissive: 0x7a8aa6, emissiveIntensity: 0.55 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0xa8b2c2, roughness: 0.5, metalness: 0.5,
    emissive: 0x39445c, emissiveIntensity: 0.6 });
  const _rbColor = new THREE.Color();
  function createSuspensionBridge(zPos) {
    const lampPositions = [];
    const bg = new THREE.Group();
    // 主塔の部材（白い鋼製）を材質ごとに集めて最後に結合する
    const towerGeos = [], concreteGeos = [], ledGeos = [];
    // 上へ細くなる角柱（箱の上面の頂点だけ幅・奥行きを詰める）
    const taperedColumn = (list, wb, db, wt, dt, h, x, y, z) => {
      const geo = new THREE.BoxGeometry(wb, h, db);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0) { pos.setX(i, pos.getX(i) * wt / wb); pos.setZ(i, pos.getZ(i) * dt / db); }
      }
      geo.translate(x, y, z);
      list.push(geo);
    };

    // 主塔・基礎ケーソン・航空障害灯
    [-12.2, 12.2].forEach(x => {
      const out = Math.sign(x);
      // 海中深く打ち込まれた基礎ケーソンと、水面上の面取りした台座
      addBoxToGeoList(concreteGeos, 6.2, 14, 8.4, x, -4.5, 0);
      addBoxToGeoList(concreteGeos, 5.0, 1.2, 7.0, x, 2.9, 0);
      // 脚は2本の柱を細い溝で分けた形（溝に虹色の照明が通る）。下ほど太く、上で細い
      for (const half of [-1, 1]) {
        taperedColumn(towerGeos, 1.25, 3.1, 0.95, 2.3, 47.5, x + half * 0.78, 3.5 + 47.5 / 2, 0);
      }
      // 頂部のケーブルサドル覆い（少し張り出した冠）と小さな屋根
      addBoxToGeoList(towerGeos, 2.9, 2.2, 3.0, x, 52.2, 0);
      addBoxToGeoList(towerGeos, 3.2, 0.35, 3.3, x, 53.45, 0);
      addBoxToGeoList(towerGeos, 2.2, 0.8, 2.4, x + out * 0.1, 51.0, 0);
      // 外側の面の縦の化粧リブ
      addBoxToGeoList(towerGeos, 0.18, 44, 0.3, x + out * 1.95, 25.5, 1.1);
      addBoxToGeoList(towerGeos, 0.18, 44, 0.3, x + out * 1.95, 25.5, -1.1);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 48, 2.5), rainbowTowerMat);
      strip.position.set(x, 27.5, 0);
      // 主塔頂部・赤色航空障害灯（冠の上と、外側の角）
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), aviationBeaconMat);
      beacon.position.set(x, 54.2, 0);
      bg.add(strip, beacon);
    });

    // 主塔の水平梁：上段は下面がアーチ形の深い梁、中段・下段は箱桁。脚との取り付きにハンチ
    [[17, 1.5], [34, 1.7], [48.4, 2.6]].forEach(([y, h], bi) => {
      addBoxToGeoList(towerGeos, 22.4, h, 1.9, 0, y, 0);
      addBoxToGeoList(towerGeos, 22.6, 0.22, 2.1, 0, y + h / 2 + 0.05, 0); // 天端の水切り
      for (const s of [-1, 1]) {
        // 脚の内側のハンチ（斜めの補剛）
        addBoxToGeoList(towerGeos, 2.6, 0.9, 1.8, s * 9.6, y - h / 2 - 0.55, 0, 0, 0, s * 0.62);
      }
      if (bi === 2) {
        // 上段の梁の下面のアーチ
        for (let k = 0; k < 12; k++) {
          const a0 = Math.PI * k / 12, a1 = Math.PI * (k + 1) / 12;
          const p0 = new THREE.Vector3(Math.cos(a0) * 10.5, y - h / 2 - Math.sin(a0) * 2.6, 0);
          const p1 = new THREE.Vector3(Math.cos(a1) * 10.5, y - h / 2 - Math.sin(a1) * 2.6, 0);
          addBeam(towerGeos, p0, p1, 0.75, 4);
        }
      }
      addBoxToGeoList(ledGeos, 21.8, 0.24, 2.0, 0, y - h / 2 + 0.1, 0);
    });
    {
      const m = mergeGeos(towerGeos);
      m.computeVertexNormals();
      bg.add(new THREE.Mesh(m, towerWhiteMat), new THREE.Mesh(mergeGeos(concreteGeos), sharedMat.concrete),
        new THREE.Mesh(mergeGeos(ledGeos), sharedMat.neonPink));
    }

    // 立体メインケーブル＆アンカーブロック＆吊り下げワイヤー
    const anchorGeos = [];
    const wireGeos = [];
    [-12.2, 12.2].forEach(x => {
      const pts = [];
      for (let k = -8; k <= 8; k++) {
        const dz = k * 9; // -72m 〜 +72m
        const norm = Math.abs(dz) / 72;
        const dy = norm === 0 ? 49 : (1.2 + (1 - norm) * 47.8 * (1 - norm * 0.25));
        pts.push(new THREE.Vector3(x, Math.max(1.2, dy), dz));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.28, 6, false), rainbowCableMat);
      bg.add(cable);
      curve.getSpacedPoints(56).forEach(p => lampPositions.push(p.x, p.y + 0.42, p.z));

      // 道路両端のケーブル固定アンカーブロック
      [-72, 72].forEach(az => {
        addBoxToGeoList(anchorGeos, 3.4, 4.2, 5.2, x, 1.2, az);
      });

      // 垂直吊り下げハンガーワイヤー
      for (let hz = -64; hz <= 64; hz += 8) {
        if (Math.abs(hz) < 3) continue;
        const norm = Math.abs(hz) / 72;
        const topY = 1.2 + (1 - norm) * 47.8 * (1 - norm * 0.25);
        const wireH = topY - 1.2;
        if (wireH > 0.6) {
          addCylinderToGeoList(wireGeos, 0.06, 0.06, wireH, 6, x, 1.2 + wireH / 2, hz);
        }
      }
    });
    // アンカーブロックとハンガーワイヤーは、それぞれ1メッシュに結合する
    bg.add(new THREE.Mesh(mergeGeos(anchorGeos), sharedMat.concrete),
      new THREE.Mesh(mergeGeos(wireGeos), sharedMat.silverMetal));

    // 道路側面の補剛トラス桁：上弦材・下弦材・垂直材・斜材（ワーレントラス）と、桁下の横構
    {
      const trussGeos = [];
      const P = 4; // 格間長
      [-11.4, 11.4].forEach(tx => {
        const top = 2.6, bot = -0.4;
        addBoxToGeoList(trussGeos, 0.55, 0.5, 144, tx, top, 0);
        addBoxToGeoList(trussGeos, 0.6, 0.6, 144, tx, bot, 0);
        for (let z = -72; z < 72; z += P) {
          const up = ((z + 72) / P) % 2 === 0;
          addBeam(trussGeos, new THREE.Vector3(tx, up ? bot : top, z), new THREE.Vector3(tx, up ? top : bot, z + P), 0.13, 4);
          addBeam(trussGeos, new THREE.Vector3(tx, bot, z), new THREE.Vector3(tx, top, z), 0.1, 4);
        }
        const tNeon = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 144), sharedMat.neonCyan);
        tNeon.position.set(tx, top + 0.32, 0);
        bg.add(tNeon);
      });
      // 桁下の横桁（道路の下をくぐる横方向の梁）
      for (let z = -72; z <= 72; z += 8) addBoxToGeoList(trussGeos, 22.8, 0.45, 0.4, 0, -0.55, z);
      bg.add(new THREE.Mesh(mergeGeos(trussGeos), trussMat));
    }

    // ケーブル上のランプ列（InstancedMesh・色を毎フレーム流す）
    const lampCount = lampPositions.length / 3;
    const lamps = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.42, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      lampCount
    );
    const dm = new THREE.Object3D();
    for (let i = 0; i < lampCount; i++) {
      dm.position.set(lampPositions[i * 3], lampPositions[i * 3 + 1], lampPositions[i * 3 + 2]);
      dm.updateMatrix();
      lamps.setMatrixAt(i, dm.matrix);
      lamps.setColorAt(i, _rbColor.setRGB(1, 1, 1));
    }
    lamps.frustumCulled = false;
    bg.add(lamps);
    rainbowLamps = lamps;

    // 主塔を下から照らすアップライト光柱
    [-12.2, 12.2].forEach(x => {
      const up = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 2.6, 52, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xbfe8ff).multiplyScalar(0.35),
          transparent: true, opacity: 0.07,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        })
      );
      up.position.set(x, 26, 0);
      bg.add(up);
    });

    bg.position.z = zPos;
    group.add(bg);
    return bg;
  }
  // レインボーブリッジは1周に1基のみ（S3 セクションの主役）。位置は周回距離で決まる
  bridges.push(createSuspensionBridge(-130));

  return { bridges, rainbowCableMat, rainbowTowerMat, rainbowLamps, _rbColor };
}

export function updateRainbowLights(parts, elapsed) {
  const { rainbowCableMat, rainbowTowerMat, rainbowLamps, _rbColor } = parts;
  const base = (elapsed * 0.035) % 1;
  rainbowCableMat.color.setHSL(base, 0.85, 0.62).multiplyScalar(1.9);
  rainbowTowerMat.color.setHSL((base + 0.5) % 1, 0.9, 0.6).multiplyScalar(2.0);
  if (!rainbowLamps) return;
  const n = rainbowLamps.count;
  const half = n / 2;
  for (let i = 0; i < n; i++) {
    const t = (i % half) / half;
    const h = (t * 1.0 - elapsed * 0.12 + 10) % 1;
    _rbColor.setHSL(h, 1.0, 0.6).multiplyScalar(2.2);
    rainbowLamps.setColorAt(i, _rbColor);
  }
  rainbowLamps.instanceColor.needsUpdate = true;
}
