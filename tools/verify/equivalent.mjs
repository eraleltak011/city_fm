// =========================================================================
// 生成順を無視した比較（npm run verify で「生成順のずれ」だけが出たときの確認用）
//   id・走査順を除き、オブジェクトを「親の連鎖＋設定値＋ジオメトリ・材質・テクスチャの中身」で数え合わせる。
//   使い方: node tools/verify/equivalent.mjs [基準の snapshots] [比較の snapshots]
//   省略時は tools/verify/out/runs の基準（working 以外で最新）と working を比べる。
// =========================================================================
import fs from 'fs';
import zlib from 'zlib';
import path from 'path';
import crypto from 'crypto';
const RUNS = path.join(path.dirname(new URL(import.meta.url).pathname), 'out', 'runs');
function latestBase() {
  const dirs = fs.readdirSync(RUNS).filter(d => d !== 'working').map(d => path.join(RUNS, d));
  dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return path.join(dirs[0], 'snapshots');
}
const A = process.argv[2] || latestBase();
const B = process.argv[3] || path.join(RUNS, 'working', 'snapshots');
const load = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
function canon(s) {
  const byId = (arr) => Object.fromEntries((arr || []).map(x => [x.id, x]));
  const tex = byId(s.textures), mat = byId(s.materials), geo = byId(s.geometries), obj = byId(s.objects);
  const strip = (o, rep) => JSON.stringify(o, (k, v) => k === 'id' ? undefined : rep ? rep(k, v) : v);
  const texC = id => tex[id] ? strip(tex[id]) : 'X';
  const matC = id => mat[id] ? strip(mat[id], (k, v) => (Array.isArray(v) && v[0] === 'tex') ? texC(v[1]) : v) : 'X';
  const geoC = id => geo[id] ? strip(geo[id]) : 'X';
  const memo = {};
  const objC = id => {
    if (id == null || !obj[id]) return 'root';
    if (memo[id]) return memo[id];
    const o = obj[id];
    const s2 = strip(o, (k, v) => {
      if (k === 'parent') return undefined;
      if (k === 'geometry') return geoC(v);
      if (k === 'material') return Array.isArray(v) && v[0] === 'mat' ? matC(v[1]) : Array.isArray(v) ? v.map(m => Array.isArray(m) ? matC(m[1]) : m) : v;
      return v;
    });
    return memo[id] = crypto.createHash('sha1').update(objC(o.parent) + '|' + s2).digest('hex');
  };
  const counts = {};
  for (const o of s.objects) { const c = objC(o.id); counts[c] = (counts[c] || 0) + 1; }
  return { counts, rest: strip({ fog: s.fog, background: s.background, environment: s.environment, camera: s.camera, state: s.state }) };
}
let bad = 0;
for (const f of fs.readdirSync(A).filter(f => f.endsWith('.json.gz'))) {
  const a = canon(load(path.join(A, f))), b = canon(load(path.join(B, f)));
  let diff = 0;
  for (const k of new Set([...Object.keys(a.counts), ...Object.keys(b.counts)])) if (a.counts[k] !== b.counts[k]) diff++;
  const restOk = a.rest === b.rest;
  if (diff || !restOk) { bad++; console.log(f, 'objects差', diff, restOk ? '' : 'state/fog/camera差'); }
}
console.log(bad ? `❌ 不一致 ${bad} 件` : '✅ 生成順・id を除いて一致');
process.exit(bad ? 1 : 0);
