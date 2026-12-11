// 2回分の実行結果を比較し、レポート（Markdown＋差分画像）を作る
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(HERE, '../../../package.json'));

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith(ext)).sort();
}

// 画像：既定は1画素でも違えば不一致。minDelta を渡すと、どのチャンネルの差も minDelta 以下の画素は数えない
function compareImage(aFile, bFile, diffFile, minDelta = 0) {
  const { PNG } = require('pngjs');
  const pixelmatch = require('pixelmatch');
  const match = typeof pixelmatch === 'function' ? pixelmatch : pixelmatch.default;
  const a = PNG.sync.read(fs.readFileSync(aFile));
  const b = PNG.sync.read(fs.readFileSync(bFile));
  if (a.width !== b.width || a.height !== b.height) {
    return { diffPixels: -1, note: `サイズ違い ${a.width}x${a.height} / ${b.width}x${b.height}` };
  }
  if (Buffer.compare(a.data, b.data) === 0) return { diffPixels: 0 };
  const diff = new PNG({ width: a.width, height: a.height });
  const n = match(a.data, b.data, diff.data, a.width, a.height, { threshold: 0, includeAA: true });
  // threshold 0 でも検出されない微差（1段階の差）は、生データで数える
  let raw = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]), Math.abs(a.data[i + 3] - b.data[i + 3]));
    if (d > minDelta) raw++;
  }
  fs.writeFileSync(diffFile, PNG.sync.write(diff));
  return { diffPixels: minDelta ? raw : Math.max(n, raw), totalPixels: a.width * a.height };
}

// シーンの状態：完全一致（差分は最初の数十件を場所つきで出す）
function describeObject(o) {
  return o ? `${o.type}#${o.id}${o.name ? `"${o.name}"` : ''}` : '(なし)';
}

function deepDiff(a, b, where, out, limit) {
  if (out.length >= limit) return;
  if (a === b) return;
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) return;
  const ta = Array.isArray(a) ? 'array' : typeof a;
  const tb = Array.isArray(b) ? 'array' : typeof b;
  if (ta !== tb || a === null || b === null || ta !== 'object' && ta !== 'array') {
    out.push({ where, base: a, current: b });
    return;
  }
  if (ta === 'array') {
    if (a.length !== b.length) out.push({ where: `${where}.length`, base: a.length, current: b.length });
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n && out.length < limit; i++) deepDiff(a[i], b[i], `${where}[${i}]`, out, limit);
    return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of [...keys].sort()) {
    if (out.length >= limit) return;
    deepDiff(a[k], b[k], `${where}.${k}`, out, limit);
  }
}

function compareSnapshot(a, b, limit = 40) {
  const samples = [];
  const byField = {};
  let total = 0;
  const add = (list, prefix = '') => {
    total += list.length;
    for (const d of list) {
      const m = d.where.match(/\.([A-Za-z_]\w*)(?:\[\d+\])*(?:\.length)?$/);
      const k = m ? m[1] : d.where;
      byField[k] = (byField[k] || 0) + 1;
    }
    for (const d of list) if (samples.length < limit) samples.push({ ...d, where: prefix + d.where });
  };
  for (const key of ['counts', 'fog', 'background', 'environment', 'camera', 'state']) {
    const tmp = [];
    deepDiff(a[key], b[key], key, tmp, 1e9);
    add(tmp);
  }
  // オブジェクトは走査順に突き合わせ、どのオブジェクトかを添える
  const n = Math.max(a.objects.length, b.objects.length);
  for (let i = 0; i < n; i++) {
    const tmp = [];
    deepDiff(a.objects[i], b.objects[i], '', tmp, 1e9);
    if (tmp.length) add(tmp, `objects[${i}] ${describeObject(a.objects[i] || b.objects[i])}`);
  }
  for (const key of ['geometries', 'materials', 'textures']) {
    const tmp = [];
    deepDiff(a[key], b[key], key, tmp, 1e9);
    add(tmp);
  }
  return { samples, total, byField };
}

// 緩い比較（--lenient）で「注意」にとどめる差：作る順番がずれただけの id と参照、キャンバスの中身のハッシュ
// （キャンバスの見た目は画像の比較で見る）
const ORDER_ONLY = /(\.id|\.parent|\.geometry|\.material|\.\w*[mM]ap\[1\]|\.material\[\d+\]|\.image)$/;
const isOrderOnly = d => ORDER_ONLY.test(d.where) &&
  (typeof d.base === 'number' && typeof d.current === 'number' || /^img:/.test(d.base) && /^img:/.test(d.current));

function fmt(v) {
  const s = JSON.stringify(v);
  return s && s.length > 80 ? `${s.slice(0, 77)}...` : s;
}

// lenient: CI 用の緩い比較。画像は各チャンネル8段階以下の差を数えず、差の画素が全体の0.2%以下なら合格。
// シーンの状態は、作る順番のずれ（id・参照）とキャンバスのハッシュだけの差なら「注意」にとどめる
// expectChange: 見た目を変える変更（PR の visual-change ラベル）。画像・状態の差は「意図した変更」として数えるだけ（changed）。
// 画像・スナップショットの欠けと、基準に無いページのエラーは失敗のまま
export function compareRuns({ baseDir, currentDir, reportDir, baseLabel, currentLabel, lenient = false, expectChange = false }) {
  const minDelta = lenient ? 8 : 0;
  const tolerance = lenient ? 0.002 : 0;
  fs.rmSync(reportDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(reportDir, 'diffs'), { recursive: true });
  const lines = [];
  let failed = 0;
  let changed = 0;
  const CHANGED = '🎨';

  lines.push('# 検証レポート', '', `- 基準: \`${baseLabel}\``, `- 比較: \`${currentLabel}\``, '');

  // 画像
  const shotsA = listFiles(path.join(baseDir, 'shots'), '.png');
  const shotsB = new Set(listFiles(path.join(currentDir, 'shots'), '.png'));
  const imageRows = [];
  for (const f of shotsA) {
    if (!shotsB.has(f)) { imageRows.push(`| ${f} | 比較側に画像がない | ❌ |`); failed++; continue; }
    shotsB.delete(f);
    const r = compareImage(path.join(baseDir, 'shots', f), path.join(currentDir, 'shots', f), path.join(reportDir, 'diffs', f), minDelta);
    const ok = !r.note && r.diffPixels <= Math.floor((r.totalPixels || 0) * tolerance);
    // 画像が読めない等（note）は見た目の変更でも失敗
    const accepted = !ok && expectChange && !r.note;
    if (accepted) changed++;
    else if (!ok) failed++;
    imageRows.push(`| ${f} | ${r.note || `${r.diffPixels} px`} | ${ok ? '✅' : accepted ? CHANGED : '❌'} |`);
  }
  for (const f of shotsB) { imageRows.push(`| ${f} | 基準側に画像がない | ❌ |`); failed++; }
  lines.push(lenient ? '## 画像（各チャンネル8段階を超える差の画素が0.2%以下で合格）' : '## 画像（差0ピクセルで合格）', '', '| 画像 | 差 | 判定 |', '| --- | ---: | :---: |', ...imageRows, '');

  // シーンの状態
  lines.push(lenient ? '## シーンの状態（作る順番のずれ・キャンバスのハッシュ以外は完全一致で合格）' : '## シーンの状態（完全一致で合格）', '');
  const readSnap = file => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  const snapFiles = listFiles(path.join(baseDir, 'snapshots'), '.json.gz');
  // 全項目のスナップショットを先に、場面ごとの軽量スナップショットを後に並べる
  snapFiles.sort((x, y) => (x.startsWith('cap-') - y.startsWith('cap-')) || x.localeCompare(y));
  const liteOk = [];
  for (const f of snapFiles) {
    const bFile = path.join(currentDir, 'snapshots', f);
    if (!fs.existsSync(bFile)) { lines.push(`### ${f} ❌`, '', '比較側にスナップショットがない', ''); failed++; continue; }
    const a = readSnap(path.join(baseDir, 'snapshots', f));
    const b = readSnap(bFile);
    const { samples, total, byField } = compareSnapshot(a, b);
    if (!samples.length && f.startsWith('cap-')) { liteOk.push(f); continue; }
    if (!samples.length) {
      lines.push(`### ${f} ✅`, '', `オブジェクト ${a.counts.objects} / ジオメトリ ${a.counts.geometries} / 材質 ${a.counts.materials} / テクスチャ ${a.counts.textures} が一致`, '');
      continue;
    }
    const orderOnly = lenient && a.counts && JSON.stringify(a.counts) === JSON.stringify(b.counts) &&
      compareSnapshot(a, b, 1e9).samples.every(isOrderOnly);
    const accepted = !orderOnly && expectChange;
    if (accepted) changed++;
    else if (!orderOnly) failed++;
    const fields = Object.entries(byField).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, n]) => `\`${k}\` ${n}`).join('、');
    const idOnly = Object.keys(byField).every(k => ['id', 'parent', 'material', 'geometry'].includes(k) || /^\d+$/.test(k));
    const mark = orderOnly ? '⚠️ 注意（作る順番のずれ・キャンバスのハッシュだけ。合格扱い）'
      : accepted ? `${CHANGED} 意図した変更（visual-change）` : '❌';
    lines.push(`### ${f} ${mark}（差分 ${total} 件、先頭 ${samples.length} 件）`, '', `項目別: ${fields}`, '');
    if (idOnly) lines.push('> `id` と参照だけがずれている＝**生成順のずれ**（オブジェクト・材質の作る順番が変わった）', '');
    lines.push('| 場所 | 基準 | 比較 |', '| --- | --- | --- |');
    for (const d of samples) lines.push(`| \`${d.where}\` | \`${fmt(d.base)}\` | \`${fmt(d.current)}\` |`);
    lines.push('');
  }

  if (liteOk.length) lines.push(`場面ごとの軽量スナップショット ${liteOk.length} 件はすべて一致 ✅`, '');

  // 性能（参考値。合否には使わない）
  const ma = JSON.parse(fs.readFileSync(path.join(baseDir, 'meta.json'), 'utf8'));
  const mb = JSON.parse(fs.readFileSync(path.join(currentDir, 'meta.json'), 'utf8'));
  lines.push('## 性能（参考値・合否には使わない）', '');
  lines.push(`- 起動: ${(ma.bootMs / 1000).toFixed(1)}s → ${(mb.bootMs / 1000).toFixed(1)}s`);
  lines.push(`- シナリオ全体: ${(ma.scenarioMs / 1000).toFixed(1)}s → ${(mb.scenarioMs / 1000).toFixed(1)}s（${mb.frames} フレーム）`, '');
  lines.push('| 場面 | 描画コール | 三角形 | 行列更新ms |', '| --- | ---: | ---: | ---: |');
  for (const k of Object.keys(ma.metrics)) {
    const x = ma.metrics[k], y = mb.metrics[k] || {};
    if (k.startsWith('snapshot:')) {
      lines.push(`| ${k} | | | ${x.matrixUpdateMs?.toFixed(2)} → ${y.matrixUpdateMs?.toFixed(2)} |`);
    } else {
      lines.push(`| ${k} | ${x.calls} → ${y.calls} | ${x.triangles} → ${y.triangles} | |`);
    }
  }
  lines.push('');

  if (ma.errors.length || mb.errors.length) {
    lines.push('## ページのエラー', '');
    for (const e of ma.errors) lines.push(`- 基準: ${e}`);
    for (const e of mb.errors) lines.push(`- 比較: ${e}`);
    lines.push('');
  }
  // 見た目の変更でも、基準に無かったエラーが比較側に出たら失敗（壊れていないことだけは保証する）
  if (expectChange) {
    const known = new Set(ma.errors);
    const fresh = mb.errors.filter(e => !known.has(e));
    if (fresh.length) {
      failed += fresh.length;
      lines.push('## 基準に無いページのエラー ❌', '', ...fresh.map(e => `- ${e}`), '');
    }
  }

  const verdict = failed > 0 ? `❌ 不一致 ${failed} 件`
    : changed > 0 ? `✅ 合格（${CHANGED} 見た目の変更 ${changed} 件。差分画像で意図どおりか確かめる）` : '✅ 一致';
  lines.splice(4, 0, `- 判定: ${verdict}`, ...(expectChange ? ['- モード: 見た目の変更（visual-change）。画像・状態の差は失敗にしない'] : []));
  fs.writeFileSync(path.join(reportDir, 'report.md'), lines.join('\n'));
  return { failed, changed };
}
