// =========================================================================
// 遠くの車の光の流れ（夜の幹線道路の赤いテールと白いヘッドライトの列）
//   車体は作らず、灯火の光の点だけを流す（lightSprites の描画1回）。
//   - 本線の遠く：実際の他車（traffic.js、手前〜700m）より先に、同じ車線で続く
//   - 並走する別の道路：街ごとの `farTraffic.roads`（cities.js の各街）。建物の奥に見え隠れする
//   街を切り替えたら並べ直す。乱数は自前の固定シードで、Math.random は使わない。
// =========================================================================
import { CONFIG, MOODS } from './config.js';
import { state } from './state.js';
import { createLightSprites } from './lightSprites.js';

const MAX_CARS = 170;
const sprites = createLightSprites(MAX_CARS * 2, { falloff: 0.0011, grow: 0.01 });

// 車ごと：x, y, z, 速さ, 向き（+1 = こちらへ来る＝ヘッドライト、-1 = 先へ行く＝テール）, 範囲の前端・奥端, 近距離フェード
const cx = new Float32Array(MAX_CARS), cy = new Float32Array(MAX_CARS), cz = new Float32Array(MAX_CARS);
const cv = new Float32Array(MAX_CARS), cd = new Float32Array(MAX_CARS);
const cNear = new Float32Array(MAX_CARS), cFar = new Float32Array(MAX_CARS), cFade = new Float32Array(MAX_CARS);
let carCount = 0;
let builtFor = null;

const SAME_ROAD = { near: -330, far: -1150, fade: 330, perLane: 13 };

function addLane(x, y, dir, near, far, fade, count, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const span = near - far;
  for (let i = 0; i < count && carCount < MAX_CARS; i++) {
    const k = carCount++;
    cx[k] = x; cy[k] = y;
    cz[k] = near - (i + rnd() * 0.7) * span / count;
    cv[k] = 19 + rnd() * 12;
    cd[k] = dir;
    cNear[k] = near; cFar[k] = far; cFade[k] = fade;
  }
}

function build(city) {
  carCount = 0;
  const L = CONFIG.LANE_X;
  const S = SAME_ROAD;
  addLane(L[0], 0.72, -1, S.near, S.far, S.fade, S.perLane, 11);
  addLane(L[1], 0.72, -1, S.near, S.far, S.fade, S.perLane - 4, 23);
  addLane(L[2], 0.72, 1, S.near, S.far, S.fade, S.perLane - 2, 37);
  addLane(L[3], 0.72, 1, S.near, S.far, S.fade, S.perLane, 41);
  const roads = city?.farTraffic?.roads || [];
  roads.forEach((r, i) => {
    const near = r.near ?? 80, far = r.far ?? -1000, n = r.cars ?? 16;
    addLane(r.x - 2.0, r.y ?? 0.7, -1, near, far, 0, n, 101 + i * 13);
    addLane(r.x + 2.0, r.y ?? 0.7, 1, near, far, 0, n, 211 + i * 17);
  });
}

export function updateFarTraffic(dt, dz, city) {
  if (builtFor !== state.location) { build(city); builtFor = state.location; }
  const daylight = !!MOODS[state.mood].daylight;
  sprites.uniforms.uIntensity.value = daylight ? 0 : 1;
  if (daylight) { sprites.commit(0); return; }
  let n = 0;
  for (let k = 0; k < carCount; k++) {
    let z = cz[k] + dz + cd[k] * cv[k] * dt;
    const span = cNear[k] - cFar[k];
    if (z > cNear[k]) z -= span; else if (z < cFar[k]) z += span;
    cz[k] = z;
    const head = cd[k] > 0;
    const r = head ? 1.5 : 1.25, g = head ? 1.4 : 0.1, b = head ? 1.2 : 0.07;
    const sz = head ? 0.95 : 0.7;
    sprites.set(n++, cx[k] - 0.72, cy[k], z, r, g, b, sz, cFade[k]);
    sprites.set(n++, cx[k] + 0.72, cy[k], z, r, g, b, sz, cFade[k]);
  }
  sprites.commit(n);
}
