// フィルターの色調（CSS の filter 関数の並び）を、行列1つと加算1つにまとめる。
// スマホの出力シェーダーが sRGB の色へ1回掛ける（画面全体の backdrop-filter を使わない）。
// 各関数の係数は CSS Filter Effects の定義どおり。関数の間の 0〜1 の丸めは省く（最後に1回だけ丸める）。

const LR = 0.2126, LG = 0.7152, LB = 0.0722;

function saturateMatrix(s) {
  return [
    LR + (1 - LR) * s, LG - LG * s, LB - LB * s,
    LR - LR * s, LG + (1 - LG) * s, LB - LB * s,
    LR - LR * s, LG - LG * s, LB + (1 - LB) * s
  ];
}

function sepiaMatrix(amount) {
  const a = 1 - Math.max(0, Math.min(1, amount));
  return [
    0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a,
    0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a,
    0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a
  ];
}

function hueRotateMatrix(degrees) {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072
  ];
}

// [行列（行優先の9個）, 加算] を返す
function step(name, value) {
  switch (name) {
    case 'contrast': return [[value, 0, 0, 0, value, 0, 0, 0, value], 0.5 * (1 - value)];
    case 'brightness': return [[value, 0, 0, 0, value, 0, 0, 0, value], 0];
    case 'saturate': return [saturateMatrix(value), 0];
    case 'grayscale': return [saturateMatrix(1 - Math.max(0, Math.min(1, value))), 0];
    case 'sepia': return [sepiaMatrix(value), 0];
    case 'hue-rotate': return [hueRotateMatrix(value), 0];
    default: throw new Error(`Unknown grade step: ${name}`);
  }
}

// steps: [['contrast', 1.13], ['saturate', 0.9], …]（CSS と同じ順）。
// 戻り値: { matrix: 行優先の9個, offset: [r, g, b] }。色' = matrix × 色 + offset。
export function gradeTransform(steps) {
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let o = [0, 0, 0];
  for (const [name, value] of steps || []) {
    const [a, add] = step(name, value);
    const next = new Array(9);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        next[r * 3 + c] = a[r * 3] * m[c] + a[r * 3 + 1] * m[3 + c] + a[r * 3 + 2] * m[6 + c];
      }
    }
    o = [0, 1, 2].map(r => a[r * 3] * o[0] + a[r * 3 + 1] * o[1] + a[r * 3 + 2] * o[2] + add);
    m = next;
  }
  return { matrix: m, offset: o };
}
