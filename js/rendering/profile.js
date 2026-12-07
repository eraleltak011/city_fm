import { isMobileDevice } from '../config.js';
import { normalizeQuality } from './quality.js';

const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
// 比較用: ?render=mobile / ?render=legacy。通常は端末に合わせて選ぶ。
export const mobileRendering = params.get('render') === 'mobile'
  || (isMobileDevice && params.get('render') !== 'legacy');
export const QUALITY_STORAGE_KEY = 'cityfm.mobile.quality';
export function readQuality() {
  const query = params.get('quality');
  if (query) return normalizeQuality(query);
  try { return normalizeQuality(localStorage.getItem(QUALITY_STORAGE_KEY)); }
  catch { return 'auto'; }
}
export function saveQuality(mode) {
  try { localStorage.setItem(QUALITY_STORAGE_KEY, normalizeQuality(mode)); }
  catch { /* 保存できなくても画質の変更は有効 */ }
}
