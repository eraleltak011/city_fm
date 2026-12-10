// 検証用ブラウザでアプリを1回動かし、画像・シーンの状態・性能指標を保存する
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { serveDir } from './server.mjs';
import { VIEWPORT, SEED, BASE_DATE, FRAME_MS } from './scenario.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const require = createRequire(path.join(REPO, 'package.json'));

// リファクタでファイルの場所が変わったら、ここだけ直す
export const APP_MODULES = {
  graphics: './js/graphics.js',
  state: './js/state.js',
  controls: './js/controls.js'
};

export function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    throw new Error('playwright が見つかりません。`npm i -D playwright && npx playwright install chromium` を実行してください。');
  }
}

function resolveDep(spec) {
  const dir = path.join(REPO, 'node_modules', spec);
  if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
  {
    throw new Error(`${spec} が見つかりません。リポジトリ直下で \`npm install\` を実行してください。`);
  }
}

// three.js・postprocessing をローカルの固定版（node_modules）に差し替える。
//   今のコードは vendor/ から、vendor 化する前の基準コミットは esm.sh から読むので、どちらも同じ中身にそろえる。
//   three は非 min 版を配り、UUID の乱数を景観とは別の乱数列にする（下の rewrite）。
// Tailwind・Google Fonts も固定する。
// deterministic: false（性能計測用）は three.js だけ差し替える（UUID の乱数・Tailwind・Webフォントはそのまま）
export async function installRoutes(page, { deterministic = true } = {}) {
  const threeDir = resolveDep('three');
  const ppDir = resolveDep('postprocessing');
  const THREE_URL = 'https://esm.sh/three@0.170.0';
  const rewrite = (body) => body
    .replace(/from\s*["']three["']/g, `from "${THREE_URL}"`)
    .replace(/from\s*["']\.\/three\.core\.js["']/g, `from "${THREE_URL}/build/three.core.js"`)
    // UUID 生成（MathUtils.generateUUID）は景観用とは別の乱数列を使う。
    // オブジェクトの数が変わる変更（結合・インスタンス化）でも、後続の景観の乱数（窓の点灯など）がずれないようにする。
    .replace(/(const d[0-3] = )Math\.random\(\)/g, deterministic ? '$1__uuidRandom()' : '$&');

  const serveJs = (route, file) => route.fulfill({
    body: rewrite(fs.readFileSync(file, 'utf8')),
    contentType: 'text/javascript; charset=utf-8',
    headers: { 'access-control-allow-origin': '*' }
  });
  if (deterministic) {
    await page.route('**/vendor/three/three.module.min.js', route => serveJs(route, path.join(threeDir, 'build/three.module.js')));
  }
  await page.route('https://esm.sh/**', route => {
    const u = new URL(route.request().url());
    let file = null;
    if (u.pathname === '/three@0.170.0') file = path.join(threeDir, 'build/three.module.js');
    else if (u.pathname.startsWith('/three@0.170.0/')) file = path.join(threeDir, u.pathname.slice('/three@0.170.0/'.length));
    else if (u.pathname.startsWith('/postprocessing@6.36.4')) file = path.join(ppDir, 'build/index.js');
    if (file && !path.extname(file)) file += '.js';
    if (!file || !fs.existsSync(file)) {
      console.error(`[verify] CDN の差し替え先がありません: ${u.href}`);
      return route.abort();
    }
    return serveJs(route, file);
  });
  if (!deterministic) return; // 性能計測は Tailwind・Webフォントも本物を読む
  // Tailwind は DOM の見た目だけなので外す（比較はキャンバスの画素だけ）。
  // 基準コミットは Play CDN、今のコードは書き出した css/tailwind.css。どちらも空にしてそろえる。
  await page.route('https://cdn.tailwindcss.com/**', route => route.fulfill({
    body: 'window.tailwind = { config: {} };', contentType: 'text/javascript'
  }));
  await page.route('**/css/tailwind.css', route => route.fulfill({ body: '', contentType: 'text/css' }));
  // Webフォントは読み込みタイミングでキャンバス文字が揺れるので、常にフォールバックに固定する
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, route => route.fulfill({ body: '', contentType: 'text/css' }));
}

function writeSnapshot(file, snap) {
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(snap), { level: 6 }));
}

export async function runApp({ root, outDir, steps, log = console.log }) {
  const { chromium } = loadPlaywright();
  const server = await serveDir(root);
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1, timezoneId: 'Asia/Tokyo', locale: 'ja-JP' });
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    await installRoutes(page);

    const det = fs.readFileSync(path.join(HERE, 'deterministic.js'), 'utf8')
      .replace('__VERIFY_OPTIONS__', JSON.stringify({ seed: SEED, baseDate: BASE_DATE }));
    const probe = fs.readFileSync(path.join(HERE, 'probe.js'), 'utf8')
      .replace('__PROBE_OPTIONS__', JSON.stringify({ modules: APP_MODULES }));
    await page.addInitScript({ content: det });
    await page.addInitScript({ content: probe });

    fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
    fs.mkdirSync(path.join(outDir, 'snapshots'), { recursive: true });

    // 起動：時刻を止めたまま rAF を1回ずつ回し、スタートボタンが押せるまで待つ
    const bootStart = Date.now();
    // 走行画面は cruise.html（index.html はタイトル画面）。無い古いコミットは index.html の旧スタート画面
    const cruise = fs.existsSync(path.join(root, 'cruise.html'));
    await page.goto(server.url + (cruise ? 'cruise.html' : ''), { waitUntil: 'load' });
    let pumps = 0;
    for (;;) {
      const ready = await page.evaluate(() => {
        const btn = document.getElementById('start-btn');
        if (btn) return !btn.disabled;
        const screen = document.getElementById('boot-screen');
        return !!screen && (screen.hidden || screen.classList.contains('boot-exiting'));
      });
      if (ready) break;
      if (Date.now() - bootStart > 600000) throw new Error('起動が10分以内に終わりませんでした');
      const pending = await page.evaluate(() => window.__verify.pending());
      if (pending > 0) {
        await page.evaluate(() => window.__verify.pump());
        pumps++;
      } else {
        await page.waitForTimeout(20);
      }
    }
    const bootMs = Date.now() - bootStart;
    log(`[verify] 起動完了 ${(bootMs / 1000).toFixed(1)}s（rAF ${pumps}回）`);

    // シナリオ
    const metrics = {};
    let frameCount = 0;
    const runStart = Date.now();
    for (const step of steps) {
      if (step.act) {
        await page.evaluate(a => window.__probe.act(a), step.act);
        continue;
      }
      const res = await page.evaluate(
        ([n, dt, cap]) => window.__probe.stepAndCapture(n, dt, cap),
        [step.frames, FRAME_MS, !!step.capture]
      );
      frameCount += step.frames;
      if (step.capture) {
        fs.writeFileSync(path.join(outDir, 'shots', `${step.capture}.png`), Buffer.from(res.png.split(',')[1], 'base64'));
        metrics[step.capture] = res.metrics;
        const lite = await page.evaluate(() => window.__probe.snapshot({ lite: true }));
        writeSnapshot(path.join(outDir, 'snapshots', `cap-${step.capture}.json.gz`), lite);
        log(`[verify]   ${step.capture}  calls=${res.metrics.calls} tris=${res.metrics.triangles}`);
      }
      if (step.snapshot) {
        const snap = await page.evaluate(() => window.__probe.snapshot());
        const matrixUpdateMs = await page.evaluate(() => window.__probe.timeMatrixUpdate(20));
        metrics[`snapshot:${step.snapshot}`] = { objects: snap.counts.objects, matrixUpdateMs };
        writeSnapshot(path.join(outDir, 'snapshots', `${step.snapshot}.json.gz`), snap);
        log(`[verify]   snapshot ${step.snapshot}  objects=${snap.counts.objects}`);
      }
    }
    const meta = {
      bootMs,
      bootPumps: pumps,
      frames: frameCount,
      scenarioMs: Date.now() - runStart,
      metrics,
      errors
    };
    fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
    return meta;
  } finally {
    await browser.close();
    await server.close();
  }
}
