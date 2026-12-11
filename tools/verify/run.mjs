#!/usr/bin/env node
// 挙動不変チェック：基準コミットと作業ツリーを同じ条件で動かして比較する
//
//   node tools/verify/run.mjs                 … HEAD と作業ツリーを比較
//   node tools/verify/run.mjs --base main     … main と作業ツリーを比較
//   node tools/verify/run.mjs --locations shinjuku,atami
//   node tools/verify/run.mjs --run-only      … 作業ツリーを動かして結果を保存するだけ
//   node tools/verify/run.mjs --fresh         … 基準の結果キャッシュを使わない
//   node tools/verify/run.mjs --lenient       … 緩い比較（CI 用）。画像の微差と、作る順番だけのずれを許す
//   node tools/verify/run.mjs --expect-change … 見た目を変える変更（CI では PR の visual-change ラベル）。
//                                               画像・状態の差は「意図した変更」として報告だけにし、
//                                               画像・スナップショットの欠けと、基準に無いページのエラーだけ失敗にする
//
// 結果: tools/verify/out/report/report.md（差分画像は out/report/diffs/）
// 終了コード: 一致 0 / 不一致 1 / 実行エラー 2
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runApp } from './lib/browser.mjs';
import { buildScenario } from './lib/scenario.mjs';
import { compareRuns } from './lib/compare.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const OUT = path.join(HERE, 'out');

function parseArgs(argv) {
  const opts = { base: 'HEAD', locations: null, runOnly: false, fresh: false, lenient: false, expectChange: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') opts.base = argv[++i];
    else if (a === '--locations') opts.locations = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--run-only') opts.runOnly = true;
    else if (a === '--fresh') opts.fresh = true;
    else if (a === '--lenient') opts.lenient = true;
    else if (a === '--expect-change') opts.expectChange = true;
    else if (a === '-h' || a === '--help') { opts.help = true; }
    else throw new Error(`不明な引数: ${a}`);
  }
  return opts;
}

const git = (...args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim();

// ハーネス自体（シナリオ・計測）が変わったら基準キャッシュも取り直す
function harnessHash(locations) {
  const h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(path.join(HERE, 'lib')).sort()) h.update(fs.readFileSync(path.join(HERE, 'lib', f)));
  h.update(JSON.stringify(locations || 'all'));
  return h.digest('hex').slice(0, 10);
}

// 基準コミットのアプリ部分（index.html / cruise.html / js / css / assets）だけを取り出す
function extractCommit(sha) {
  const dir = path.join(OUT, 'src', sha);
  if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  fs.mkdirSync(dir, { recursive: true });
  // 走行画面は cruise.html（index.html はタイトル画面）。古いコミットには無いので、あるときだけ含める
  const files = ['index.html', 'js', 'css'];
  try { execFileSync('git', ['cat-file', '-e', `${sha}:cruise.html`], { cwd: REPO, stdio: 'ignore' }); files.push('cruise.html'); } catch { /* 古いコミット */ }
  // 実写テクスチャ・夜景HDRI（assets/）も含める。無いと基準側だけ手描きのままになり、全場面が不一致になる
  try { execFileSync('git', ['cat-file', '-e', `${sha}:assets`], { cwd: REPO, stdio: 'ignore' }); files.push('assets'); } catch { /* 古いコミット */ }
  // 出力が大きいので直接 tar にパイプする（execFileSync の既定バッファ 1MB を超える）
  const tarPath = path.join(OUT, 'src', `${sha}.tar`);
  execFileSync('git', ['archive', '-o', tarPath, sha, ...files], { cwd: REPO });
  execFileSync('tar', ['-x', '-f', tarPath, '-C', dir]);
  fs.rmSync(tarPath);
  return dir;
}

async function runInto(label, root, dir, steps) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  console.log(`[verify] ${label} を実行中…`);
  const meta = await runApp({ root, outDir: dir, steps });
  fs.writeFileSync(path.join(dir, 'label.txt'), label);
  console.log(`[verify] ${label}: ${meta.frames} フレーム / ${(meta.scenarioMs / 1000).toFixed(1)}s`);
  if (meta.errors.length) console.log(`[verify] ページのエラー ${meta.errors.length} 件（レポート参照）`);
  return meta;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).join('\n'));
    return 0;
  }
  const steps = buildScenario({ locations: opts.locations });
  const hh = harnessHash(opts.locations);
  const currentDir = path.join(OUT, 'runs', 'working');
  const dirty = git('status', '--porcelain', '--', 'index.html', 'cruise.html', 'js', 'css', 'assets') !== '';
  const headSha = git('rev-parse', '--short=12', 'HEAD');
  const currentLabel = `作業ツリー（HEAD ${headSha}${dirty ? ' ＋未コミットの変更' : ''}）`;

  if (opts.runOnly) {
    await runInto(currentLabel, REPO, currentDir, steps);
    console.log(`[verify] 保存先: ${path.relative(REPO, currentDir)}`);
    return 0;
  }

  const baseSha = git('rev-parse', '--short=12', `${opts.base}^{commit}`);
  const baseDir = path.join(OUT, 'runs', `${baseSha}-${hh}`);
  const baseLabel = `${opts.base}（${baseSha}）`;
  if (!opts.fresh && fs.existsSync(path.join(baseDir, 'meta.json'))) {
    console.log(`[verify] 基準 ${baseLabel} はキャッシュを使います（--fresh で取り直し）`);
  } else {
    await runInto(baseLabel, extractCommit(baseSha), baseDir, steps);
  }

  await runInto(currentLabel, REPO, currentDir, steps);

  const reportDir = path.join(OUT, 'report');
  const { failed, changed } = compareRuns({ baseDir, currentDir, reportDir, baseLabel, currentLabel,
    lenient: opts.lenient, expectChange: opts.expectChange });
  console.log(`[verify] レポート: ${path.relative(REPO, path.join(reportDir, 'report.md'))}`);
  const okText = opts.expectChange ? `見た目の変更として報告：差 ${changed} 件` : opts.lenient ? '緩い比較' : '画像・シーンの状態とも差なし';
  console.log(failed === 0 ? `[verify] ✅ 合格（${okText}）` : `[verify] ❌ 不一致 ${failed} 件`);
  return failed === 0 ? 0 : 1;
}

main().then(code => process.exit(code), err => {
  console.error(`[verify] 実行エラー: ${err.stack || err.message}`);
  process.exit(2);
});
