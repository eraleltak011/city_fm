// お台場の共通補助（純粋関数のみ）
import { CONFIG } from '../../config.js';

// お台場のループ配置（加算方式）。新宿の wrapStreetZ・他の街の wrapZ とは別物なので混ぜない
export function wrapZ(obj, dz, span = CONFIG.LOOP_DEPTH, frontLimit = 46) {
  obj.position.z += dz;
  if (obj.position.z > frontLimit) obj.position.z -= span;
}
