// =========================================================================
// ムード・画面フィルター・エリアの切替（ボタン・ショートカット・起動時で共通）
//   ムードは空・霧・ライト・路面の材質を、エリアは表示する街と空気感を切り替える。
//   DOMイベントの登録は js/controls.js。
// =========================================================================

import * as THREE from 'three';
import { FILTER_CONFIG } from './filters.js';
import { MOODS } from './config.js';
import { state, showToast } from './state.js';
import { setMassShadeMood } from './materials/massShade.js';
import { scene, renderer, camera, hemiLight, keyLight, rimLight, rebuildEnvironment, chromaEffect, prewarmObjects } from './graphics.js';
import { updateSkyTexture, updateCelestial, waterPlane, roadMat, retroSun } from './environment.js';
import { cities, ensureCity, disposeCity, cityRoots } from './cities.js';
import { captureGradeBase } from './districtGrade.js';
import { radioState, updateRadioHUD } from './radio.js';
import { rainSystem, snowSystem } from './events.js';

// エリアごとの空気感（ムードの色に上書きで重ねる）
//   熱海：外洋の相模湾らしい深い藍緑の海と、潮の香りがする青みの霧／月（夕焼けは太陽）を海の上へ
//   お台場：街明かりで赤紫に霞む空気と、ネオンを映すマゼンタ寄りの海
const _tint = new THREE.Color();
const LOCATION_ATMOSPHERE = {
  // お台場：街明かりを映すマゼンタ寄りの海と、光害で赤紫に霞む空気・シアンのネオンの縁取り
  bayshore: {
    fog: 0x2c0c4a, fogMix: 0.3, fogDensityMul: 1.0, water: 0x18063a, waterMix: 0.4,
    rim: 0x00e5ff, rimMix: 0.35
  },
  atami: {
    fog: 0x05202c, fogMix: 0.5, fogDensityMul: 0.82, water: 0x021a24, waterMix: 0.75,
    key: 0xffa860, keyMix: 0.6,     // 国道135号のナトリウム灯の橙
    rim: 0x8fd0ff, rimMix: 0.55     // 海から差す月明かりの青
  }
};
const ATAMI_SUNSET_ATMOSPHERE = {
  fog: 0xd2a095, fogMix: 0.85, fogDensityMul: 0.5,
  water: 0x526e79, waterMix: 0.85,
  key: 0xffc496, keyMix: 0.8, rim: 0xb5cbd6, rimMix: 0.8
};
const LOCATION_DAY_ATMOSPHERE = {
  atami: {
    fog: 0xa0daec, fogMix: 0.3, fogDensityMul: 0.7,
    water: 0x00a4b7, waterMix: 0.8,
    key: 0xfffbed, keyMix: 0.2, rim: 0xc4f0ff, rimMix: 0.3
  }
};
function applyLocationAtmosphere() {
  const m = MOODS[state.mood];
  const atamiSunset = state.location === 'atami' && state.mood === 'sunset';
  const a = atamiSunset ? ATAMI_SUNSET_ATMOSPHERE : (m.daylight ? LOCATION_DAY_ATMOSPHERE : LOCATION_ATMOSPHERE)[state.location];
  scene.fog.color.setHex(m.fogColor);
  scene.fog.density = m.fogDensity;
  waterPlane.material.color.setHex(m.waterColor);
  waterPlane.material.roughness = m.daylight ? 0.24 : 0.14;
  waterPlane.material.metalness = m.daylight ? 0.22 : 0.82;
  waterPlane.material.envMapIntensity = m.daylight ? 1.2 : (atamiSunset ? 1.0 : 1.8);
  if (atamiSunset) { waterPlane.material.roughness = 0.3; waterPlane.material.metalness = 0.35; }
  keyLight.color.setHex(m.keyColor);
  rimLight.color.setHex(m.rimColor);
  if (a) {
    if (a.key !== undefined) keyLight.color.lerp(_tint.setHex(a.key), a.keyMix);
    if (a.rim !== undefined) rimLight.color.lerp(_tint.setHex(a.rim), a.rimMix);
    scene.fog.color.lerp(_tint.setHex(a.fog), a.fogMix);
    scene.fog.density = m.fogDensity * a.fogDensityMul;
    waterPlane.material.color.lerp(_tint.setHex(a.water), a.waterMix);
  }
  // 月・太陽の位置（熱海は左手の海の上に大きく浮かべる）
  updateCelestial(state.mood);
  const atami = state.location === 'atami';
  const atamiCity = cities.atami; // 熱海はまだ作っていないこともある
  const atamiMoonRoad = atamiCity?.moonRoad;
  if (atami && atamiMoonRoad) {
    state.celestialBaseX = state.mood === 'sunset' ? -105 : -118;
    state.celestialBaseY = m.daylight ? 185 : (state.mood === 'sunset' ? 36 : 66);
    retroSun.scale.multiplyScalar(m.daylight || state.mood === 'sunset' ? 1 : 1.7);
    atamiMoonRoad.material.color.setHex(m.daylight ? 0xe6fff5 :
      (state.mood === 'sunset' ? 0xffc18e : (state.mood === 'snow' ? 0xcfe2ff : 0xffd98a))).multiplyScalar(m.daylight || atamiSunset ? 1 : 1.5);
  }
  if (atamiCity) {
    atamiCity.setDaylight(!!m.daylight);
    atamiMoonRoad.visible = atami;
  }
  // 区間ごとの空気の色は、ここで決まった色を基準に重ねる
  captureGradeBase(!!m.daylight);
}

function setUmbrellas(city, m) {
  const people = city.pedestrians;
  if (!people) return;
  const umbrella = m.showRain || !!m.showSnow;
  for (let i = 0; i < people.length; i++) people[i].userData.umbrella.visible = umbrella;
}

// 街を（まだなら）作り、今のムードに合わせる。作った直後はシェーダーの準備が要る（prepareCity）
function enterCity(locKey) {
  const fresh = !cities[locKey];
  const city = ensureCity(locKey);
  if (fresh) {
    const m = MOODS[state.mood];
    city.applyMood?.(m);
    setUmbrellas(city, m);
  }
  return fresh;
}

export function applyMood(moodKey) {
  if (!MOODS[moodKey]) return;
  state.mood = moodKey;
  const m = MOODS[moodKey];
  updateSkyTexture(moodKey, cities[state.location]?.skyGlow ?? 1);
  rebuildEnvironment(moodKey, state.location);
  setMassShadeMood(moodKey);
  hemiLight.color.setHex(m.hemiSky);
  hemiLight.groundColor.setHex(m.hemiGround);
  hemiLight.intensity = m.hemiIntensity ?? 1;
  keyLight.color.setHex(m.keyColor);
  keyLight.intensity = m.keyIntensity;
  keyLight.position.set(m.daylight ? -70 : -40, m.daylight ? 150 : 65, m.daylight ? -120 : -80);
  rimLight.color.setHex(m.rimColor);
  rimLight.intensity = m.rimIntensity;
  roadMat.roughness = m.roadRoughness;
  roadMat.metalness = m.roadMetalness;
  // 街ごとの材質（新宿の歩道・熱海のプロムナードの濡れ具合）。表示中でない街も合わせておく
  for (const key in cities) cities[key].applyMood?.(m);
  applyLocationAtmosphere();
  rainSystem.visible = m.showRain;
  snowSystem.visible = !!m.showSnow;
  document.body.classList.toggle('daylight', !!m.daylight);

  // 歩行者（新宿・お台場の地上区間）は雨・雪で傘を開く
  for (const key in cities) setUmbrellas(cities[key], m);

  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.mood === moodKey);
    btn.setAttribute('aria-pressed', String(btn.dataset.mood === moodKey));
  });
}


export function applyFilter(filterKey) {
  const key = Object.hasOwn(FILTER_CONFIG, filterKey) ? filterKey : 'none';
  state.screenFilter = key;
  const cfg = FILTER_CONFIG[key];
  const layer = document.getElementById('screen-filter-layer');
  if (layer) {
    layer.className = cfg.className;
  }
  document.querySelectorAll('.filter-name-readout').forEach(el => {
    el.textContent = cfg.name;
  });
  if (chromaEffect && chromaEffect.offset) {
    chromaEffect.offset.set(cfg.chromaOffset[0], cfg.chromaOffset[1]);
  }
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.filter === key);
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === key));
  });
}

// エリア定義（切替順：お台場 → 新宿 → 熱海 → 札幌 → お台場）
const LOCATION_META = {
  bayshore: {
    icon: '🌉', short: 'お台場',
    title: 'BAYSIDE ODAIBA 1989', sub: '湾岸線・レインボーブリッジ＆お台場へ移動中...',
    toast: '🌉 湾岸お台場ルートに到着'
  },
  shinjuku: {
    icon: '🏙️', short: '新宿',
    title: 'SHINJUKU MIDNIGHT', sub: '新宿4.8km・西新宿〜中央公園〜歌舞伎町へ移動中...',
    toast: '🏙️ 新宿ナイトクルーズに到着'
  },
  atami: {
    icon: '♨️', short: '熱海',
    title: 'ATAMI RESORT 1989', sub: '国道135号・熱海サンビーチ＆温泉街へ移動中...',
    toast: '♨️ 熱海オーシャンクルーズに到着'
  },
  sapporo: {
    icon: '❄️', short: '札幌',
    title: 'SAPPORO WINTER 1989', sub: '札幌駅前通・大通公園＆すすきのへ移動中...',
    toast: '❄️ 札幌スノーナイトクルーズに到着'
  }
};
const LOCATION_ORDER = Object.keys(LOCATION_META);
export function nextLocation(current) {
  const idx = LOCATION_ORDER.indexOf(current);
  return LOCATION_ORDER[(idx + 1) % LOCATION_ORDER.length];
}

export function commitLocation(locKey) {
  const meta = LOCATION_META[locKey];
  if (!meta) return;
  const oldLocation = state.location;
  const enteringSapporo = locKey === 'sapporo' && oldLocation !== 'sapporo';
  const enteringAtami = locKey === 'atami' && oldLocation !== 'atami';
  if (oldLocation !== locKey) {
    cities[oldLocation]?.leave?.();
    disposeCity(oldLocation); // 前の街は捨てる（次に来たときに作り直す）
  }
  const fresh = enterCity(locKey);
  state.location = locKey;
  for (const key in cities) cities[key].group.visible = key === locKey;
  waterPlane.visible = locKey === 'bayshore' || locKey === 'atami';
  state.lapDistance = 0;
  if (enteringSapporo) applyMood('snow');
  else if (enteringAtami) applyMood('sunset');
  else {
    // 街明かりの強さは街ごとに違うので、空は毎回塗り直す
    updateSkyTexture(state.mood, cities[locKey].skyGlow ?? 1);
    if ((oldLocation === 'atami') !== (locKey === 'atami')) rebuildEnvironment(state.mood, locKey);
    applyLocationAtmosphere();
  }

  // ドックのエリアボタンの表示同期
  const qLocIcon = document.getElementById('quick-loc-icon');
  const qLocName = document.getElementById('quick-loc-name');
  const qLocBtn = document.getElementById('quick-location-btn');
  if (qLocIcon) qLocIcon.textContent = meta.icon;
  if (qLocName) qLocName.textContent = meta.short;
  if (qLocBtn) qLocBtn.dataset.loc = locKey;

  document.querySelectorAll('.loc-btn').forEach(btn => {
    btn.classList.toggle('pill-active', btn.dataset.location === locKey);
  });
  updateRadioHUD(radioState.stations[radioState.index], state.isRadioPlaying ? 'ON AIR' : 'STANDBY');
  if (locKey === 'shinjuku') cities.shinjuku.redrawVision();
  return fresh;
}

// 作ったばかりの街のシェーダーを、ロード画面の間に用意する（表示した最初のフレームで固まらないように）
// 隠れている部品も一度描いて（prewarmObjects）、走行中に初めて見えた瞬間の引っかかりをなくす
async function prepareCity(locKey) {
  scene.updateMatrixWorld(true);
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
  } catch { /* 描画時に作られる */ }
  const city = cities[locKey];
  if (city && state.location === locKey) prewarmObjects(cityRoots(city), city.warmMaterials, city.warmTextures);
}

export function applyLocation(locKey, withTransition = false) {
  const meta = LOCATION_META[locKey];
  if (!meta) return;
  if (!withTransition) {
    commitLocation(locKey);
    return;
  }
  if (state.isSwitchingLocation) return;

  state.isSwitchingLocation = true;
  const loader = document.getElementById('location-loader');
  const bar = document.getElementById('loader-bar-fill');
  const title = document.getElementById('loader-title');
  const sub = document.getElementById('loader-sub');

  if (title) title.textContent = meta.title;
  if (sub) sub.textContent = meta.sub;
  if (bar) bar.style.width = '18%';
  if (loader) { loader.classList.remove('opacity-0', 'pointer-events-none'); loader.classList.add('opacity-100'); }

  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  setTimeout(async () => {
    if (bar) bar.style.width = '68%';
    // 初めて行く街はここで作り、シェーダーの用意が済むまでロード画面を出しておく
    const fresh = commitLocation(locKey);
    await Promise.all([fresh ? prepareCity(locKey) : null, wait(200)]);
    if (bar) bar.style.width = '100%';
    await wait(230);
    if (loader) { loader.classList.remove('opacity-100'); loader.classList.add('opacity-0', 'pointer-events-none'); }
    if (bar) bar.style.width = '0%';
    state.isSwitchingLocation = false;
    showToast(meta.toast);
  }, 220);
}

