// 生成は build…() の呼び出し時だけ（読み込み時には何も作らない）。元の bayshore.js から行範囲ごとに移した。
import * as THREE from 'three';
import { makeHDRNeonMat, aviationBeaconMat } from '../../../materials.js';
import { BAYSHORE_LAP, LANDMARK_COURSE_POS, wrapLap } from '../../../bayshoreSections.js';

// お台場超遠景：東京タワー（レトロサン右脇の純粋な夜空に抜ける）
export function buildTokyoTower({ group }) {
  const tokyoTower = new THREE.Group();
  const tower = tokyoTower;
  const redSteel = makeHDRNeonMat(0xff422a, 1.55);
  const whiteBand = makeHDRNeonMat(0xffe9dc, 1.55);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 14, 0, sz * 14),
      new THREE.Vector3(sx * 6.5, 42, sz * 6.5),
      new THREE.Vector3(sx * 2.2, 85, sz * 2.2),
      new THREE.Vector3(0, 128, 0)
    ]);
    tower.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.75, 6, false), redSteel));
  });
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), whiteBand); deck1.position.y = 52;
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.5, 7.5), whiteBand); deck2.position.y = 88;
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.1, 24, 8), whiteBand); antenna.position.y = 136;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), aviationBeaconMat);
  beacon.position.set(0, 148.5, 0);
  tower.add(deck1, deck2, antenna, beacon);
  tower.position.set(90, -4, -365);
  group.add(tower);

  return { tokyoTower };
}

// 東京タワー：芝浦〜レインボーブリッジでは遠景としてゆっくり近づき（視差1/4）、
// 台場に降りると右手後方へ流れ去る
const TOWER_PARALLAX_FROM = -300;
export function placeTokyoTower(tokyoTower, lapD) {
  let d = wrapLap(lapD);
  if (d > BAYSHORE_LAP + TOWER_PARALLAX_FROM) d -= BAYSHORE_LAP;
  const pass = LANDMARK_COURSE_POS.tokyoTowerPass;
  let z;
  if (d < TOWER_PARALLAX_FROM) z = -1000;
  else if (d < pass) z = -700 + (d - TOWER_PARALLAX_FROM) * 0.25;
  else z = -700 + (pass - TOWER_PARALLAX_FROM) * 0.25 + (d - pass);
  tokyoTower.visible = z > -900 && z < 120;
  tokyoTower.position.z = z;
}
