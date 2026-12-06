// =========================================================================
// 湾岸お台場コース・セクション定義（1周 4,200m）
// 芝浦 → 芝浦ループ → レインボーブリッジ → 台場 → 青海 → 有明 → 東京港トンネル → 湾岸線
// 景観ランドマークは周回距離上の固定位置に置かれ、1周で1回だけ登場する。
// =========================================================================

import { CONFIG } from './config.js';

export const BAYSHORE_LAP = CONFIG.LAP_DISTANCE_BY_LOCATION.bayshore;

// curve / slope: 区間内進行度 t(0〜1) を受け取り目標値を返す
//   curveX > 0 で右カーブ、slopeY > 0 で上り
// hotels: 沿道ホテル群（フィラー）を出すか
// road: 道路形式（viaduct=海上高架 / bridge=吊り橋 / ground=地上 / tunnel=海底トンネル）
export const BAYSHORE_SECTIONS = [
  {
    key: 'shibaura', label: 'SHIBAURA', name: '芝浦ウォーターフロント',
    start: 0, end: 500, road: 'viaduct', hotels: true,
    curve: () => 0.00028,
    slope: () => 0.00007
  },
  {
    key: 'loop', label: 'SHIBAURA LOOP', name: '芝浦ループ',
    start: 500, end: 850, road: 'viaduct', hotels: false,
    curve: (t) => -0.00105 * Math.sin(Math.PI * Math.min(1, t * 1.15)),
    slope: () => 0.00014
  },
  {
    key: 'rainbow', label: 'RAINBOW BRIDGE', name: 'レインボーブリッジ',
    start: 850, end: 1500, road: 'bridge', hotels: false,
    curve: () => 0.00004,
    // 主塔へ向けて上り、渡り切って下る
    slope: (t) => {
      const k = Math.min(1, Math.max(0, (t - 0.35) / 0.3));
      return 0.00011 - 0.00014 * k * k * (3 - 2 * k);
    }
  },
  {
    key: 'daiba', label: 'DAIBA', name: '台場・海浜公園',
    start: 1500, end: 2100, road: 'ground', hotels: true,
    curve: () => 0.00034,
    slope: () => -0.00002
  },
  {
    key: 'aomi', label: 'AOMI', name: '青海',
    start: 2100, end: 2700, road: 'ground', hotels: true,
    curve: (t) => Math.sin(t * Math.PI * 2) * 0.00046,
    slope: () => 0.00003
  },
  {
    key: 'ariake', label: 'ARIAKE', name: '有明',
    start: 2700, end: 3100, road: 'ground', hotels: true,
    curve: () => 0.0,
    slope: () => 0.00004
  },
  {
    // 海底トンネル：下って上るV字勾配（トンネル内は水面を隠すので水面下限を解除）
    key: 'tunnel', label: 'TOKYO PORT TUNNEL', name: '東京港トンネル',
    start: 3100, end: 3600, road: 'tunnel', hotels: false, dip: true,
    curve: () => 0.00010,
    slope: (t) => -0.00012 * Math.cos(Math.PI * t)
  },
  {
    key: 'wangan', label: 'WANGAN', name: '湾岸線',
    start: 3600, end: 4200, road: 'viaduct', hotels: false,
    curve: () => 0.00062,
    slope: () => 0.00006
  }
];

// ランドマークの周回距離上の位置（コース中心からの前方距離・メートル）
export const LANDMARK_COURSE_POS = {
  // 東京タワー：視差で遠景として近づき、この周回距離から等速で後方へ流れる
  tokyoTowerPass: 1500,
  warehouse: 260,
  convention: 2900,
  terminal: 3720,
  loopWall: 510,
  bridge: 1180,
  liberty: 1640,
  decks: 1765,
  fuji: 1920,
  maritime: 410,
  lighthouse: 735,
  ferris: 2380,
  venus: 2465,
  mecha: 2580,
  telecom: 4050
};

export function wrapLap(d) {
  d %= BAYSHORE_LAP;
  return d < 0 ? d + BAYSHORE_LAP : d;
}

export function sectionIndexAt(d) {
  const x = wrapLap(d);
  for (let i = 0; i < BAYSHORE_SECTIONS.length; i++) {
    if (x < BAYSHORE_SECTIONS[i].end) return i;
  }
  return BAYSHORE_SECTIONS.length - 1;
}

// 境界をまたいで前セクションの終端値からなめらかに補間する距離
const BLEND = 90;
const _curve = { curveX: 0, slopeY: 0 };

function smoothstep(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

// lapDistance(m) から湾岸の曲率を返す（Zero-Allocation：同一オブジェクトを再利用）
export function computeBayshoreCurvature(lapDistance) {
  const d = wrapLap(lapDistance);
  const idx = sectionIndexAt(d);
  const sec = BAYSHORE_SECTIONS[idx];
  const t = (d - sec.start) / (sec.end - sec.start);
  let cx = sec.curve(t);
  let sy = sec.slope(t);
  const into = d - sec.start;
  if (into < BLEND) {
    const prev = BAYSHORE_SECTIONS[(idx + BAYSHORE_SECTIONS.length - 1) % BAYSHORE_SECTIONS.length];
    const k = smoothstep(into / BLEND);
    cx = prev.curve(1) + (cx - prev.curve(1)) * k;
    sy = prev.slope(1) + (sy - prev.slope(1)) * k;
  }
  _curve.curveX = cx;
  // 水面下に沈まない下限（従来と同じ）。トンネル区間のみ解除
  _curve.slopeY = sec.dip ? sy : Math.max(-0.000035, sy);
  return _curve;
}

// -------------------------------------------------------------------------
// 周回距離上の固定位置にオブジェクトを置く
// -------------------------------------------------------------------------
export const COURSE_AHEAD = 720; // フォグで見えなくなる距離より奥から出現させる

// coursePos(周回距離) にあるオブジェクトを、現在の lapD に対する前方距離へ配置
export function placeOnCourse(obj, coursePos, lapD, behind) {
  let rel = wrapLap(coursePos - lapD);
  if (rel > BAYSHORE_LAP - behind) rel -= BAYSHORE_LAP;
  obj.visible = rel < COURSE_AHEAD;
  if (obj.visible) obj.position.z = -rel;
}
