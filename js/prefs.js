// 走行画面の設定を端末に残す（画面フィルター・巡航速度・ラジオの音量とバンド・走行音）
//   時間帯・天気は残さない：熱海は夕暮れ、札幌は雪と、街ごとの見せ方が決まっているため。
//   保存できない環境（プライベートブラウズなど）では、その場だけ有効になる。

import { FILTER_CONFIG } from './filters.js';
import { BAND_CONFIG } from './config.js';

const KEY = 'cityfm.cruise.prefs';
const CHECKS = {
  filter: (v) => typeof v === 'string' && Object.hasOwn(FILTER_CONFIG, v),
  speed: (v) => Number.isInteger(v) && v >= 30 && v <= 240,
  volume: (v) => Number.isFinite(v) && v >= 0 && v <= 1,
  band: (v) => typeof v === 'string' && Object.hasOwn(BAND_CONFIG, v),
  sound: (v) => v === 'off' || v === 'soft' || v === 'normal'
};

export const prefs = { sound: 'normal' };

export function loadPrefs() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* 壊れた記録は使わない */ }
  if (saved && typeof saved === 'object') {
    for (const k in CHECKS) if (CHECKS[k](saved[k])) prefs[k] = saved[k];
  }
  return prefs;
}

export function savePref(key, value) {
  if (!CHECKS[key]?.(value) || prefs[key] === value) return;
  prefs[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* 保存できなくても設定は有効 */ }
}
