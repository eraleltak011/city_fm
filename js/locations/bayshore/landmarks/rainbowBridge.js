// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { sharedMat, aviationBeaconMat } from '../../../materials.js';

// 湾岸レインボー吊り橋×2基（主塔基礎ピア・吊り下げワイヤー・アンカーブロック・航空障害灯・補剛トラス）
export function buildRainbowBridge({ group }) {
  const bridges = [];
  // 「レインボー」照明：メインケーブルの色相がゆっくり巡回し、ケーブル上のランプ列に虹が流れる
  const rainbowCableMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const rainbowTowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  let rainbowLamps = null;
  const _rbColor = new THREE.Color();
  function createSuspensionBridge(zPos) {
    const lampPositions = [];
    const bg = new THREE.Group();
    const towerGeo = new THREE.BoxGeometry(2.2, 54, 2.6);

    // 主塔・基礎ケーソン・航空障害灯
    [-12.2, 12.2].forEach(x => {
      // 海中深く打ち込まれたコンクリート基礎ケーソン
      const caisson = new THREE.Mesh(new THREE.BoxGeometry(5.4, 14, 7.2), sharedMat.concrete);
      caisson.position.set(x, -3.5, 0);
      // 巨大主塔
      const tower = new THREE.Mesh(towerGeo, sharedMat.silverMetal);
      tower.position.set(x, 23, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 50, 2.7), rainbowTowerMat);
      strip.position.set(x, 23, 0);
      // 主塔頂部・赤色航空障害灯
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), aviationBeaconMat);
      beacon.position.set(x, 50.8, 0);
      bg.add(caisson, tower, strip, beacon);
    });

    // 主塔水平ブレース梁（ネオン装飾付き）
    [17, 34, 48].forEach(y => {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(25.2, 1.5, 1.6), sharedMat.silverMetal);
      cross.position.set(0, y, 0);
      const led = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.28, 1.75), sharedMat.neonPink);
      led.position.set(0, y, 0);
      bg.add(cross, led);
    });

    // 立体メインケーブル＆アンカーブロック＆吊り下げワイヤー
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
        const anc = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 5.2), sharedMat.concrete);
        anc.position.set(x, 1.2, az);
        bg.add(anc);
      });

      // 垂直吊り下げハンガーワイヤー
      for (let hz = -64; hz <= 64; hz += 8) {
        if (Math.abs(hz) < 3) continue;
        const norm = Math.abs(hz) / 72;
        const topY = 1.2 + (1 - norm) * 47.8 * (1 - norm * 0.25);
        const wireH = topY - 1.2;
        if (wireH > 0.6) {
          const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, wireH, 6), sharedMat.silverMetal);
          wire.position.set(x, 1.2 + wireH / 2, hz);
          bg.add(wire);
        }
      }
    });

    // 道路側面の補剛トラス桁
    [-11.4, 11.4].forEach(tx => {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.6, 144), sharedMat.steel);
      truss.position.set(tx, 1.2, 0);
      const tNeon = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 144), sharedMat.neonCyan);
      tNeon.position.set(tx, 2.4, 0);
      bg.add(truss, tNeon);
    });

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
