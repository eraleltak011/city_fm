// 沿道の「繰り返し崩し」の共通処理
//   沿道ビルは 480m の輪で使い回している（同じ並びが1周に約10回出てくる）。
//   そこで、1つの区画に外観違いのビルを複数作っておき、輪を1回まわるごと（= パス）に
//   どれを見せるかを周回位置から決める。乱数は使わず、同じ周回位置ではいつも同じ外観になる。
//   パスが変わるのは輪の端（カメラの後ろ、または前方 400m 以上先）で回り込むときだけなので、
//   目の前で建物が入れ替わることはない。

// 輪の何回目にいるか。courseD = 周回距離（lapDistance - position.z）、baseZ = 作ったときの z
export function passIndex(courseD, baseZ, span) {
  return Math.round((courseD + baseZ) / span);
}

// 2つの整数から 0〜1 の値（同じ入力なら常に同じ）
export function hash01(a, b) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x27d4eb2f, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
