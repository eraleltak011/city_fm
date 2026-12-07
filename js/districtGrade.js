// =========================================================================
// 区間の演出：区間に入ったときの大きなタイトルと、区間ごとの空気の色（色温度）
//   - タイトル：英字の区間名を大きく、下に日本語名。3秒ほどで消える（DOM は初回だけ作る）。
//   - 空気の色：ムードとエリアで決まった霧・キーライトの色（captureGradeBase で記録）に、
//     区間ごとの色を少しだけ混ぜる。区間が変わると数秒かけてゆっくり移る。昼は弱める。
//   毎フレームの生成はない（色の書き換えだけ）。
// =========================================================================
import * as THREE from 'three';
import { scene, keyLight } from './graphics.js';

// 区間ごとの色：fog = 霧へ混ぜる色、key = キーライトへ混ぜる色、mix = 混ぜる量（夜）
const GRADES = {
  shinjuku: {
    west: { fog: 0x0e2a48, key: 0xdcecff, mix: 0.35 },        // 高層ビル街：白く冷たい
    westStation: { fog: 0x1a2240, key: 0xe8ecff, mix: 0.2 },
    south: { fog: 0x1c1838, key: 0xfff0dc, mix: 0.2 },
    east: { fog: 0x2a1a34, key: 0xffe2c0, mix: 0.25 },        // 東口：百貨店の暖かい灯り
    kabuki: { fog: 0x3a0c3c, key: 0xff9ad0, mix: 0.4 },       // 歌舞伎町：赤紫のネオン
    guard: { fog: 0x2c1a10, key: 0xffc890, mix: 0.3 }         // 大ガード・横丁：提灯の橙
  },
  bayshore: {
    shibaura: { fog: 0x1a1640, key: 0xe0e6ff, mix: 0.15 },
    loop: { fog: 0x14204a, key: 0xd8e8ff, mix: 0.2 },
    rainbow: { fog: 0x0c2a4c, key: 0xd0f4ff, mix: 0.3 },      // 橋の上：青く澄んだ海風
    daiba: { fog: 0x34103e, key: 0xffb8e6, mix: 0.3 },        // 台場：ピンクのネオン
    aomi: { fog: 0x281a4a, key: 0xf0d8ff, mix: 0.25 },
    ariake: { fog: 0x201a30, key: 0xffe0b8, mix: 0.2 },       // 倉庫街：ナトリウム灯
    tunnel: { fog: 0x2a1a08, key: 0xffc070, mix: 0.0 },
    wangan: { fog: 0x0a1c38, key: 0xc8e0ff, mix: 0.3 }        // 湾岸線：港の青
  }
};

const ACCENT = { shinjuku: '#ff4fc6', bayshore: '#01cdfe', atami: '#ffb070', sapporo: '#bfe6ff' };

const baseFog = new THREE.Color(), baseKey = new THREE.Color();
const curFog = new THREE.Color(), curKey = new THREE.Color();
const targetFog = new THREE.Color(), targetKey = new THREE.Color();
let curMix = 0, hasBase = false, dayScale = 1, lastLocation = null;

// applyLocationAtmosphere の最後に呼ぶ：ムード＋エリアの色を基準として記録
export function captureGradeBase(daylight) {
  baseFog.copy(scene.fog.color);
  baseKey.copy(keyLight.color);
  dayScale = daylight ? 0.35 : 1;
  if (!hasBase) { curFog.copy(baseFog); curKey.copy(baseKey); }
  hasBase = true;
  apply();
}

function apply() {
  scene.fog.color.copy(baseFog).lerp(curFog, curMix);
  keyLight.color.copy(baseKey).lerp(curKey, curMix * 0.6);
}

// 毎フレーム：今いる区間の色へゆっくり寄せる
export function updateDistrictGrade(dt, location, sectionKey) {
  if (!hasBase) return;
  const grade = GRADES[location] && GRADES[location][sectionKey];
  const mix = grade ? grade.mix * dayScale : 0;
  if (grade) { targetFog.setHex(grade.fog); targetKey.setHex(grade.key); }
  // エリアを切り替えた直後はすぐ合わせる
  const k = location !== lastLocation ? 1 : Math.min(1, dt * 0.45);
  lastLocation = location;
  if (grade) {
    curFog.lerp(targetFog, k);
    curKey.lerp(targetKey, k);
  }
  curMix += (mix - curMix) * k;
  apply();
}

// 区間に入ったときのタイトル
let titleEl = null, titleTimer = 0;
export function showDistrictTitle(location, label, name) {
  if (typeof document === 'undefined') return;
  if (!titleEl) {
    titleEl = document.createElement('div');
    titleEl.id = 'district-title';
    titleEl.innerHTML = '<div class="dt-label"></div><div class="dt-rule"></div><div class="dt-name"></div>';
    document.body.appendChild(titleEl);
  }
  titleEl.querySelector('.dt-label').textContent = label;
  titleEl.querySelector('.dt-name').textContent = name;
  titleEl.style.setProperty('--dt-accent', ACCENT[location] || '#ffffff');
  titleEl.classList.remove('show');
  void titleEl.offsetWidth; // アニメーションを最初から
  titleEl.classList.add('show');
  clearTimeout(titleTimer);
  titleTimer = setTimeout(() => titleEl.classList.remove('show'), 3400);
}
