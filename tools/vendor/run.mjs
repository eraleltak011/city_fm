// 実行時に読むライブラリを node_modules から vendor/ へ写す（npm run vendor）。
// 版は package.json の devDependencies で固定する。版を上げたら npm install のあとにこれを回す。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NM = path.join(ROOT, 'node_modules');
const OUT = path.join(ROOT, 'vendor');

// [node_modules からの元, vendor/ の先]
const FILES = [
  ['three/build/three.module.min.js', 'three/three.module.min.js'],
  ['three/examples/jsm/utils/BufferGeometryUtils.js', 'three/addons/utils/BufferGeometryUtils.js'],
  ['three/examples/jsm/loaders/RGBELoader.js', 'three/addons/loaders/RGBELoader.js'],
  ['three/examples/jsm/geometries/RoundedBoxGeometry.js', 'three/addons/geometries/RoundedBoxGeometry.js'],
  ['three/LICENSE', 'three/LICENSE'],
  ['postprocessing/build/index.js', 'postprocessing/postprocessing.js'],
  ['postprocessing/LICENSE.md', 'postprocessing/LICENSE.md']
];

fs.rmSync(OUT, { recursive: true, force: true });
const versions = {};
for (const [from, to] of FILES) {
  const src = path.join(NM, from);
  if (!fs.existsSync(src)) throw new Error(`${from} が見つかりません。先に npm install を実行してください。`);
  const dst = path.join(OUT, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  const pkg = from.split('/')[0];
  versions[pkg] ??= JSON.parse(fs.readFileSync(path.join(NM, pkg, 'package.json'), 'utf8')).version;
}
fs.writeFileSync(path.join(OUT, 'VERSIONS.json'), JSON.stringify(versions, null, 2) + '\n');
console.log(`vendor/ に ${FILES.length} ファイルを写した:`, versions);
