// =========================================================================
// 道路の夜の反射物：車線の道路鋲（キャッツアイ）と、壁の視線誘導標
//   自車のライトを受けたものだけが光る（前方 8〜140m・自車の車線側ほど明るい）。昼は出さない。
//   道路鋲は区画線（路肩・車線境界・中央線）の上に一定間隔で並べ、走行に合わせて循環させる。
//   視線誘導標は街ごとの `roadReflectors`（cities.js の各街）にある街だけ（壁の上の x・高さ）。
//   描画は lightSprites（1回）。
// =========================================================================
import { MOODS } from './config.js';
import { state } from './state.js';
import { createLightSprites } from './lightSprites.js';

const STUD_X = [-9.2, -4.6, 4.6, 9.2];
const CENTER_X = 0;
const SPACING = 12;
const NEAR = 6;
const FAR = -276;
const SPAN = NEAR - FAR;
const ROWS = Math.round(SPAN / SPACING);
const POST_SPACING = 24;
const POST_ROWS = Math.round(SPAN / POST_SPACING);

const sprites = createLightSprites(ROWS * 5 + POST_ROWS * 2, { falloff: 0.004, grow: 0.006, soft: 6.0 });
let scroll = 0;

// 自車のライトの当たり方：前方の距離と横位置（左車線を走る前提で左ほど明るい）
function beamLevel(x, z) {
  if (z > -6 || z < -150) return 0;
  const d = -z;
  const along = Math.min(1, (d - 6) / 10) * Math.exp(-(d - 16) * 0.012);
  const across = Math.exp(-Math.abs(x - state.carX) * 0.07);
  return along * across;
}

export function updateRoadStuds(dz, city) {
  const m = MOODS[state.mood];
  if (m.daylight) { sprites.commit(0); return; }
  scroll = (scroll + dz) % SPACING;
  let n = 0;
  for (let r = 0; r < ROWS; r++) {
    const z = NEAR - r * SPACING + scroll;
    for (let i = 0; i < STUD_X.length; i++) {
      const x = STUD_X[i];
      const lv = 0.35 + 2.2 * beamLevel(x, z);
      sprites.set(n++, x, 0.06, z, lv, lv * 0.97, lv * 0.9, 0.16);
    }
    const lc = 0.35 + 2.0 * beamLevel(CENTER_X, z);
    sprites.set(n++, CENTER_X, 0.06, z, lc * 1.2, lc * 0.72, lc * 0.12, 0.17);
  }
  const posts = city?.roadReflectors;
  if (posts) {
    const ps = scroll + (SPACING * 0.5);
    for (let r = 0; r < POST_ROWS; r++) {
      const z = NEAR - r * POST_SPACING + ps;
      for (let i = 0; i < posts.x.length; i++) {
        const x = posts.x[i];
        const lv = 0.25 + 2.6 * beamLevel(x * 0.6, z);
        // 左（走行車線側）は白、右（対向側）は橙
        if (x < 0) sprites.set(n++, x, posts.y, z, lv, lv, lv * 0.95, 0.2);
        else sprites.set(n++, x, posts.y, z, lv * 1.2, lv * 0.6, lv * 0.1, 0.2);
      }
    }
  }
  sprites.commit(n);
}
