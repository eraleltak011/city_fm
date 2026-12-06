// =========================================================================
// 決定論モード（ページのスクリプトより先に addInitScript で注入する）
//   - Math.random     → シード付き PRNG（mulberry32）
//   - performance.now → 手動クロック（__verify.step で進める）
//   - Date            → 固定日時＋手動クロック
//   - requestAnimationFrame → キューに積むだけ。__verify.pump / step で実行する
// 本番コードには一切手を入れない。検証用ブラウザの中だけで差し替える。
// =========================================================================
(({ seed, baseDate }) => {
  let s = seed >>> 0;
  Math.random = function random() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // three.js の UUID 生成専用の乱数列（browser.mjs が generateUUID をこれに差し替える）
  let u = (seed ^ 0x9e3779b9) >>> 0;
  window.__uuidRandom = function uuidRandom() {
    u = (u + 0x6d2b79f5) >>> 0;
    let t = u;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let now = 0;
  const realNow = performance.now.bind(performance);
  window.__realNow = realNow; // 計測（性能指標）用の実時間
  performance.now = () => now;

  const RealDate = Date;
  const base = RealDate.parse(baseDate);
  class FixedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(base + now);
      else super(...args);
    }
    static now() { return base + now; }
  }
  window.Date = FixedDate;

  let queue = [];
  let nextId = 1;
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    queue.push({ id, cb });
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    queue = queue.filter(e => e.id !== id);
  };

  function runQueue() {
    const list = queue;
    queue = [];
    for (let i = 0; i < list.length; i++) list[i].cb(now);
    return list.length;
  }

  window.__verify = {
    get now() { return now; },
    pending() { return queue.length; },
    // 時刻を進めずに、溜まっている rAF を1回分だけ実行する（起動待ち用）
    pump() { return runQueue(); },
    // フレームを実行せずに時刻だけ進める
    advance(ms) { now += ms; },
    // dtMs ずつ時刻を進めて n フレーム実行する
    step(n, dtMs) {
      let ran = 0;
      for (let i = 0; i < n; i++) {
        now += dtMs;
        ran += runQueue();
      }
      return ran;
    }
  };
})(__VERIFY_OPTIONS__);
