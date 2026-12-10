// =========================================================================
// 性能計測：実機の GPU で走行画面を動かし、街ごとのフレームレートと、エリア切替でのメモリの増え方を測る
//   npm run perf                       # 4つの街を2周（各街 8 秒）、視点は後ろから
//   npm run perf -- --cycles 3 --seconds 12 --view cockpit
//   npm run perf -- --headless         # GPU なし（SwiftShader）。数字は遅く出るので比べるだけに使う
//   npm run perf -- --root <dir>       # 別のチェックアウト（git worktree など）を測って比べる
// 結果: tools/perf/out/<日時>.json と、画面の表
// 検証ハーネス（tools/verify）と違って時刻・乱数は固定しない（実時間で測る）。
// =========================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveDir } from '../verify/lib/server.mjs';
import { installRoutes, loadPlaywright } from '../verify/lib/browser.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const AREAS = ['bayshore', 'shinjuku', 'atami', 'sapporo'];

function parseArgs(argv) {
  const opt = { cycles: 2, seconds: 8, settle: 3, view: 'highway', headless: false, width: 1280, height: 720, dpr: 2, start: 'bayshore' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = argv[i + 1];
    if (a === '--cycles') { opt.cycles = Number(v); i++; }
    else if (a === '--seconds') { opt.seconds = Number(v); i++; }
    else if (a === '--settle') { opt.settle = Number(v); i++; }
    else if (a === '--view') { opt.view = v; i++; }
    else if (a === '--start') { opt.start = v; i++; }
    else if (a === '--size') { [opt.width, opt.height] = v.split('x').map(Number); i++; }
    else if (a === '--dpr') { opt.dpr = Number(v); i++; }
    else if (a === '--root') { opt.root = path.resolve(v); i++; }
    else if (a === '--headless') opt.headless = true;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 7).join('\n')); process.exit(0); }
  }
  if (!AREAS.includes(opt.start)) throw new Error(`--start は ${AREAS.join(' / ')} のどれか`);
  return opt;
}

// ページ内の計測係（rAF の間隔・長いタスク）
const PAGE_PROBE = `
(() => {
  const p = window.__perf = { on: false, t: [], longTasks: 0, longTaskMs: 0 };
  let last = 0;
  const loop = (now) => {
    if (p.on && last) p.t.push(now - last);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  try {
    new PerformanceObserver(list => {
      if (!p.on) return;
      for (const e of list.getEntries()) { p.longTasks++; p.longTaskMs += e.duration; }
    }).observe({ type: 'longtask', buffered: false });
  } catch {}
  p.begin = () => { p.t = []; p.longTasks = 0; p.longTaskMs = 0; p.on = true; };
  p.end = () => {
    p.on = false;
    const t = p.t.slice().sort((a, b) => a - b);
    const n = t.length, sum = t.reduce((s, x) => s + x, 0);
    const q = (f) => n ? t[Math.min(n - 1, Math.floor(n * f))] : 0;
    return {
      frames: n,
      fps: n ? n * 1000 / sum : 0,
      avgMs: n ? sum / n : 0,
      p95Ms: q(0.95), p99Ms: q(0.99), maxMs: n ? t[n - 1] : 0,
      hitches: t.filter(x => x > 33.4).length,
      longTasks: p.longTasks, longTaskMs: p.longTaskMs
    };
  };
})();
`;

async function appModules(page) {
  return page.evaluate(async () => {
    const [{ renderer }, { state }] = await Promise.all([import('/js/graphics.js'), import('/js/state.js')]);
    window.__app = { renderer, state };
    return true;
  });
}

async function memory(page) {
  return page.evaluate(async () => {
    if (window.gc) { window.gc(); await new Promise(r => setTimeout(r, 50)); window.gc(); }
    const { renderer, state } = window.__app;
    const m = performance.memory;
    return {
      location: state.location,
      heapMB: m ? m.usedJSHeapSize / 1048576 : null,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs ? renderer.info.programs.length : null
    };
  });
}

async function measure(page, seconds) {
  await page.evaluate(() => window.__perf.begin());
  await page.waitForTimeout(seconds * 1000);
  return page.evaluate(() => window.__perf.end());
}

async function switchTo(page, area) {
  const t0 = Date.now();
  await page.evaluate((a) => document.querySelector(`.loc-btn[data-location="${a}"]`).click(), area);
  await page.waitForFunction((a) => window.__app.state.location === a && !window.__app.state.isSwitchingLocation, area, { timeout: 60000, polling: 50 });
  return Date.now() - t0;
}

const f1 = (x) => (x == null ? '-' : x.toFixed(1));
const f0 = (x) => (x == null ? '-' : x.toFixed(0));

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const server = await serveDir(opt.root ?? REPO);
  const args = ['--enable-precise-memory-info', '--js-flags=--expose-gc', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
  if (opt.headless) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  let browser;
  try {
    // 実機の GPU を使うため、入っていれば Google Chrome を画面ありで起動する
    browser = await chromium.launch({ channel: opt.headless ? undefined : 'chrome', headless: opt.headless, args });
  } catch {
    browser = await chromium.launch({ headless: opt.headless, args });
  }
  const errors = [];
  const result = { date: new Date().toISOString(), options: opt, gpu: null, bootMs: 0, rows: [], memory: [], errors };
  try {
    const page = await browser.newPage({ viewport: { width: opt.width, height: opt.height }, deviceScaleFactor: opt.dpr });
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    await installRoutes(page, { deterministic: false });
    await page.addInitScript({ content: PAGE_PROBE });

    const t0 = Date.now();
    await page.goto(`${server.url}cruise.html?area=${opt.start}`, { waitUntil: 'load' });
    await appModules(page);
    await page.waitForFunction(() => window.__app.state.isStarted, null, { timeout: 180000, polling: 100 });
    result.bootMs = Date.now() - t0;
    result.gpu = await page.evaluate(() => {
      const gl = window.__app.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    await page.evaluate((v) => document.querySelector(`[data-cam="${v}"]`)?.click(), opt.view);
    console.log(`[perf] GPU: ${result.gpu}`);
    console.log(`[perf] 起動 ${(result.bootMs / 1000).toFixed(1)}s  ${opt.width}x${opt.height} DPR${opt.dpr}  視点 ${opt.view}`);

    const record = async (area, cycle, switchMs) => {
      const after = await measure(page, opt.settle);
      const steady = await measure(page, opt.seconds);
      const mem = await memory(page);
      result.rows.push({ area, cycle, switchMs, after, steady });
      result.memory.push({ area, cycle, ...mem });
      console.log(`[perf] ${String(cycle).padStart(2)} ${area.padEnd(9)} 切替 ${switchMs == null ? '   -  ' : (switchMs / 1000).toFixed(2) + 's'}` +
        `  直後: 最悪 ${f1(after.maxMs)}ms 引っかかり ${after.hitches}` +
        `  | 走行: ${f1(steady.fps)}FPS 平均 ${f1(steady.avgMs)}ms p99 ${f1(steady.p99Ms)}ms 最悪 ${f1(steady.maxMs)}ms 引っかかり ${steady.hitches}` +
        `  | JS ${f0(mem.heapMB)}MB GEO ${mem.geometries} TEX ${mem.textures} PRG ${mem.programs}`);
    };

    await page.waitForTimeout(1000);
    await record(opt.start, 0, null);
    const order = [...AREAS.slice(AREAS.indexOf(opt.start) + 1), ...AREAS.slice(0, AREAS.indexOf(opt.start) + 1)];
    for (let c = 1; c <= opt.cycles; c++) {
      for (const area of order) {
        const ms = await switchTo(page, area);
        await record(area, c, ms);
      }
    }

    // 同じ街に戻ったときのメモリの差（1周目→最後の周）：増え続けていなければ街は解放できている
    const first = new Map(), last = new Map();
    for (const m of result.memory) { if (m.cycle >= 1 && !first.has(m.area)) first.set(m.area, m); last.set(m.area, m); }
    console.log('\n[perf] 周回ごとのメモリの差（1周目 → 最後）');
    for (const [area, a] of first) {
      const b = last.get(area);
      console.log(`  ${area.padEnd(9)} JS ${f0(a.heapMB)}→${f0(b.heapMB)}MB  GEO ${a.geometries}→${b.geometries}  TEX ${a.textures}→${b.textures}`);
    }
    if (errors.length) { console.log(`\n[perf] エラー ${errors.length}件`); for (const e of errors.slice(0, 10)) console.log('  ' + e); }
  } finally {
    await browser.close();
    await server.close();
  }
  const outDir = path.join(HERE, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `${result.date.replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(result, null, 2));
  console.log(`\n[perf] 保存: ${path.relative(REPO, file)}`);
  process.exitCode = errors.length ? 1 : 0;
}

main().catch(e => { console.error(e); process.exitCode = 2; });
