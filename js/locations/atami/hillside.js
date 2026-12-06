// 生成はbuild呼び出し時のみ。既存の生成順・共有参照を維持する。
import * as THREE from 'three';

export function buildHillsideProfile(ctx) {
  const HILL_PROFILE = [
    [13, -0.1], [24, 0.2], [46, 2.4], [60, 11.5], [98, 17], [126, 29],
    [172, 41], [214, 47], [262, 78], [330, 70], [420, 44]
  ];
  function hillY(x) {
    if (x <= HILL_PROFILE[0][0]) return HILL_PROFILE[0][1];
    for (let i = 1; i < HILL_PROFILE.length; i++) {
      const [x1, y1] = HILL_PROFILE[i];
      const [x0, y0] = HILL_PROFILE[i - 1];
      if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }
    return HILL_PROFILE[HILL_PROFILE.length - 1][1];
  }

  return { HILL_PROFILE, hillY };
}
