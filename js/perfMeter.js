// =========================================================================
// 性能表示（画面左上の小さな表）
//   1秒ごとに FPS・フレーム時間（平均／最悪）・引っかかり（33ms超）の回数・描画コール・三角形、
//   GPU に載っている形状・テクスチャの数、JS のメモリ（Chrome のみ）を出す。
//   切替は設定シートの「性能表示」・P キー・URL の ?fps。選んだ状態は保存する。
//   描画コール・三角形はルームミラー・後処理を含む1フレーム分の合計（表示中は renderer.info の自動リセットを止め、
//   ここで毎フレーム手で戻す）。毎フレームは数を足すだけ（文字列を作るのは1秒に1回）。
// =========================================================================
const STORAGE_KEY = 'citypop.perfMeter';

let badge = null;
let target = null; // renderer
let enabled = false;
let frames = 0, sum = 0, worst = 0, hitches = 0;
let windowStart = 0, lastNow = 0;
const listeners = [];

function readSaved() {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

export function initPerfMeter(renderer) {
  target = renderer;
  badge = document.getElementById('perf-badge');
  const params = new URLSearchParams(window.location.search);
  setPerfMeter(params.has('fps') ? params.get('fps') !== '0' : readSaved(), false);
}

export function isPerfMeterOn() { return enabled; }
export function onPerfMeterChange(fn) { listeners.push(fn); }

export function setPerfMeter(on, save = true) {
  enabled = !!on;
  if (badge) badge.hidden = !enabled;
  if (target && target.info) { target.info.autoReset = !enabled; if (enabled) target.info.reset(); }
  resetPerfMeter();
  if (save) { try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch { /* 保存できなくても表示は切り替える */ } }
  for (const fn of listeners) fn(enabled);
}

// 停止・復帰やロード画面の後は、止まっていた間を1フレームに数えない
export function resetPerfMeter() {
  frames = 0; sum = 0; worst = 0; hitches = 0;
  windowStart = 0; lastNow = 0;
}

const mb = (bytes) => Math.round(bytes / 1048576);
const fmtTri = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${Math.round(n / 1000)}K`);

// 描画の後に毎フレーム呼ぶ
export function tickPerfMeter(now) {
  if (!enabled || !badge) return;
  const info = target.info;
  const calls = info.render.calls, triangles = info.render.triangles;
  info.reset();
  if (lastNow > 0) {
    const ms = now - lastNow;
    frames++;
    sum += ms;
    if (ms > worst) worst = ms;
    if (ms > 33.4) hitches++;
  } else {
    windowStart = now;
  }
  lastNow = now;
  if (now - windowStart < 1000 || frames === 0) return;

  const fps = frames * 1000 / (now - windowStart);
  const heap = performance.memory ? ` · JS ${mb(performance.memory.usedJSHeapSize)}MB` : '';
  badge.textContent =
    `${fps.toFixed(0)} FPS  ${(sum / frames).toFixed(1)}ms / 最悪 ${worst.toFixed(1)}ms  引っかかり ${hitches}\n` +
    `CALLS ${calls} · TRI ${fmtTri(triangles)} · GEO ${info.memory.geometries} · TEX ${info.memory.textures}${heap}`;
  badge.classList.toggle('perf-bad', fps < 50 || hitches > 0);
  frames = 0; sum = 0; worst = 0; hitches = 0;
  windowStart = now;
}
