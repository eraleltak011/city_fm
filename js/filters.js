// ボタン・ショートカット・描画で共通のプリセット一覧。
//   grade:  色づくり（rendering/grade.js）。値は表示側（ガンマ空間）での調整量。
//     exposure 露出 / contrast 0=そのまま・正でS字・負で眠く / saturation 彩度
//     gain 白の色（ホワイトバランス） / lift 黒を持ち上げる色（フィルムの浮いた黒）
//     shadows・highlights 影・ハイライトへ足す色 / vignette 周辺減光
//     grain フィルム粒子（モデルの平らな面・グラデーションの段差を目立たなくする）
//     scan 走査線の濃さ（scanPx: 1本あたりのCSSピクセル） / mask ブラウン管のRGBマスク
//     bloomTint ブルームの色（ハレーション。にじみを暖色・寒色に寄せる）
//     barrel ブラウン管の歪み / wobble テープの細かな横揺れ / tracking 流れるトラッキングノイズの帯
//     bleed 色の横にじみ / ghost アナログ放送の二重像 / weave フィルムのコマ揺れ
//     pixel ドットの大きさ（CSSピクセル） / levels 減色の段数 / dither ベイヤーディザ
//     mapMix・map グラデーションマップ（影・中間・光の3色） / halftone 網点の大きさ（CSSピクセル）
//     leak 光漏れ / flash 正面ストロボの光の落ち方 / streak・streakTint アナモルフィックの横に伸びる光
//     letterbox シネスコの黒帯（上下の割合）
//   day:    昼のムードでの上書き（無ければ黒の持ち上げ・周辺減光・走査線を自動で控えめに）
//   bloom:  ムードのブルームへの倍率 scale と、しきい値のずらし shift（負でミスト＝ソフトフォーカス）
//   className: CSSの重ね（文字・縁取りなど。色づくりはしない）
//
// 方針: 夜の街の色を壊す強い色かぶり（全面のデュオトーン・単色液晶など）は使わず、
// 色はきれいなまま、質感（テープ・印刷・ドット・フィルム）でレトロ感を足す。
// 系統（VHS 3x・Overexpo・Cinema）は基準のプリセットを `variant` で受け継ぎ、色や上掛けの効果だけを変える。

// base を受け継ぎ、表示（name・toast など）と grade の一部だけを上書きしたプリセットを作る
function variant(base, info, grade = {}) {
  return { ...base, ...info, grade: { ...base.grade, ...grade } };
}

const VHS_3X = {
  name: 'VHS 3x Worn', toast: '📼 VHS 3x Worn・3倍モードで擦り切れたテープ',
  className: 'filter-vhs', chromaOffset: [0.0036, 0.0013],
  grade: {
    exposure: 1.08, contrast: -0.15, saturation: 0.66,
    gain: [1.04, 1.0, 0.95], lift: [0.1, 0.08, 0.1], highlights: [0.04, 0.0, 0.03],
    vignette: 0.45, grain: 0.18, scan: 0.3, scanPx: 4,
    wobble: 1.8, bleed: 1.8, ghost: 0.08, bloomTint: [1.2, 0.95, 1.05]
  },
  bloom: { scale: 1.4, shift: -0.22 }
};

const OVEREXPO = {
  name: 'Flash Overexposed', toast: '📸 Flash Overexposed・至近距離のストロボで白く飛んだ一枚',
  className: 'filter-disposable', chromaOffset: [0.0022, 0.0008],
  grade: {
    exposure: 1.2, contrast: 0.45, saturation: 1.3,
    gain: [1.08, 1.02, 0.86], lift: [0.04, 0.05, 0.04],
    shadows: [-0.04, 0.04, 0.02], highlights: [0.09, 0.03, -0.04],
    vignette: 0.72, grain: 0.17, leak: 0.7, flash: 1.8, barrel: 0.14, bleed: 0.4,
    bloomTint: [1.35, 0.9, 0.65]
  },
  bloom: { scale: 1.35, shift: -0.2 }
};

const CINEMA = {
  name: "Cinema '89", toast: "🎬 Cinema '89・シネスコの黒帯、横に伸びる青い光、フィルムの揺れ",
  className: 'filter-cinema', chromaOffset: [0.0008, 0.0003],
  grade: {
    exposure: 1.0, contrast: 0.5, saturation: 1.12,
    gain: [1.05, 1.0, 0.93], lift: [0.0, 0.03, 0.045],
    shadows: [-0.07, 0.025, 0.08], highlights: [0.1, 0.035, -0.07],
    vignette: 0.5, grain: 0.09, letterbox: 0.13, weave: 1,
    streak: 1.4, streakTint: [0.3, 0.55, 1.5], bloomTint: [1.25, 0.95, 0.75]
  },
  bloom: { scale: 1.2, shift: -0.1 }
};

export const FILTER_CONFIG = {
  tokyo_static: {
    name: "Tokyo '89 Static",
    toast: '🎞️📺 フィルター: Tokyo 1989 + Static TV・哀愁フィルムとテープの質感',
    className: 'filter-tokyo-static',
    chromaOffset: [0.0022, 0.0011],
    grade: {
      exposure: 1.04, contrast: 0.34, saturation: 1.2,
      gain: [1.05, 1.0, 0.93], lift: [0.05, 0.02, 0.065],
      shadows: [-0.01, 0.0, 0.045], highlights: [0.055, 0.028, -0.025],
      vignette: 0.5, grain: 0.1, scan: 0.24, scanPx: 3,
      bleed: 0.7, wobble: 0.35, barrel: 0.06,
      bloomTint: [1.18, 0.88, 0.95]
    },
    day: {
      contrast: 0.14, saturation: 1.16, gain: [1.0, 1.0, 1.02], lift: [0.02, 0.025, 0.04],
      shadows: [-0.012, 0.01, 0.035], highlights: [0.02, 0.02, 0.0],
      vignette: 0.25, grain: 0.06, scan: 0.1, bloomTint: [1, 1, 1]
    },
    bloom: { scale: 0.95, shift: -0.05 }
  },
  citypop: {
    name: 'Airbrush Sleeve', toast: '🌴 Airbrush Sleeve・LPジャケットの印刷、澄んだ色と柔らかなにじみ',
    className: 'filter-citypop', chromaOffset: [0.0005, 0.0002],
    grade: {
      exposure: 1.06, contrast: 0.08, saturation: 1.38,
      gain: [0.98, 1.0, 1.04], lift: [0.045, 0.035, 0.11],
      shadows: [-0.03, 0.0, 0.065], highlights: [0.045, 0.022, 0.0],
      vignette: 0.28, grain: 0.085, bleed: 0.35,
      levels: 20, dither: 1.0,
      bloomTint: [1.0, 0.92, 1.1]
    },
    day: {
      saturation: 1.32, lift: [0.03, 0.05, 0.1], shadows: [-0.035, 0.012, 0.07],
      highlights: [0.03, 0.03, 0.01], vignette: 0.15, grain: 0.06, bloomTint: [1, 1, 1]
    },
    bloom: { scale: 1.25, shift: -0.22 }
  },
  bit16: {
    name: '16-Bit Night', toast: '🎮 16-Bit Night・細かなドットと多色ディザのスーパー16ビット風',
    className: 'filter-bit16', chromaOffset: [0, 0],
    grade: {
      exposure: 1.08, contrast: 0.28, saturation: 1.3,
      lift: [0.02, 0.0, 0.05], vignette: 0.15,
      pixel: 3, levels: 9, dither: 0.8, bloomTint: [1.1, 0.92, 1.1]
    },
    bloom: { scale: 0.85, shift: 0.0 }
  },
  pc98: {
    name: 'PC-98 Blue', toast: '💾 PC-98 Blue・高解像度ドットと青い網目ディザのパソコンCG',
    className: 'filter-pc98', chromaOffset: [0, 0],
    grade: {
      exposure: 1.06, contrast: 0.36, saturation: 1.1,
      gain: [0.9, 0.98, 1.1], lift: [0.0, 0.015, 0.07],
      shadows: [-0.03, 0.0, 0.07], highlights: [-0.01, 0.02, 0.04],
      pixel: 2, levels: 6, dither: 1.0, vignette: 0.18,
      mapMix: 0.3, map: [[0.02, 0.03, 0.16], [0.2, 0.42, 0.85], [0.8, 0.95, 1.0]],
      bloomTint: [0.8, 0.95, 1.25]
    },
    bloom: { scale: 0.8, shift: 0.05 }
  },
  vhs_2x: variant(VHS_3X, {
    name: 'VHS 2x', toast: '📼 VHS 2x・2倍モードの柔らかな揺れとにじみ', chromaOffset: [0.0031, 0.0011],
    bloom: { scale: 1.32, shift: -0.18 }
  }, {
    contrast: -0.1, saturation: 0.74, lift: [0.085, 0.068, 0.09],
    grain: 0.145, scan: 0.26, wobble: 1.4, bleed: 1.4, ghost: 0.04
  }),
  vhs_worn: VHS_3X,
  vhs_rose: variant(VHS_3X, { name: 'VHS 3x Rose', toast: '📼 VHS 3x Rose・擦り切れたテープに桃色のにじみ' }, {
    gain: [1.1, 0.94, 1.04], lift: [0.12, 0.06, 0.11], shadows: [0.02, -0.02, 0.03],
    highlights: [0.06, 0.0, 0.05], bloomTint: [1.35, 0.8, 1.1]
  }),
  vhs_teal: variant(VHS_3X, { name: 'VHS 3x Teal', toast: '📼 VHS 3x Teal・擦り切れたテープに青緑の夜' }, {
    gain: [0.92, 1.02, 1.06], lift: [0.05, 0.1, 0.11], shadows: [-0.03, 0.03, 0.04],
    highlights: [-0.01, 0.03, 0.04], bloomTint: [0.8, 1.1, 1.25]
  }),
  vhs_amber: variant(VHS_3X, { name: 'VHS 3x Amber', toast: '📼 VHS 3x Amber・古いテープの琥珀色の褪せ' }, {
    saturation: 0.6, gain: [1.1, 1.0, 0.82], lift: [0.12, 0.09, 0.06],
    highlights: [0.06, 0.03, -0.03], bloomTint: [1.35, 1.0, 0.65]
  }),
  flash_hard: OVEREXPO,
  flash_cool: variant(OVEREXPO, { name: 'Overexpo Cool', toast: '📸 Overexpo Cool・青白いストロボで冷たく飛んだ一枚' }, {
    gain: [0.9, 1.0, 1.1], shadows: [-0.04, 0.02, 0.07], highlights: [0.0, 0.04, 0.08],
    leak: 0.35, bloomTint: [0.8, 1.0, 1.3]
  }),
  flash_green: variant(OVEREXPO, { name: 'Overexpo Green', toast: '📸 Overexpo Green・街の写真屋のプリントらしい緑かぶり' }, {
    gain: [0.98, 1.06, 0.9], shadows: [-0.03, 0.06, 0.0], highlights: [0.06, 0.06, -0.04],
    bloomTint: [1.1, 1.15, 0.7]
  }),
  flash_pink: variant(OVEREXPO, { name: 'Overexpo Pink', toast: '📸 Overexpo Pink・パーティーの夜の桃色に飛んだ一枚' }, {
    gain: [1.1, 0.94, 1.04], shadows: [0.03, -0.02, 0.05], highlights: [0.1, 0.02, 0.06],
    bloomTint: [1.4, 0.8, 1.1]
  }),
  cinema: CINEMA,
  cinema_vhs: variant(CINEMA, { name: 'Cinema × VHS', toast: '🎬📼 Cinema × VHS・映画の光をビデオテープに録画して', chromaOffset: [0.0022, 0.0008] }, {
    saturation: 1.0, lift: [0.04, 0.05, 0.07], grain: 0.14, scan: 0.2, scanPx: 4, wobble: 1, bleed: 1.2
  }),
  cinema_crt: variant(CINEMA, { name: 'Cinema × CRT', toast: '🎬🕹️ Cinema × CRT・深夜映画をブラウン管で' }, {
    vignette: 0.62, scan: 0.32, scanPx: 3, mask: 0.3, barrel: 0.14
  }),
  cinema_film: variant(CINEMA, { name: 'Cinema × Film', toast: '🎬🎞️ Cinema × Film・粗い粒子と赤いハレーションの上映プリント' }, {
    lift: [0.03, 0.035, 0.04], grain: 0.17, weave: 2, leak: 0.35, bloomTint: [1.5, 0.75, 0.55]
  }),
  cinema_bit: variant(CINEMA, { name: 'Cinema × 16-Bit', toast: '🎬🎮 Cinema × 16-Bit・映画の光をドットとディザで' }, {
    pixel: 3, levels: 9, dither: 0.8, grain: 0.03, weave: 0
  }),
  crt_night: {
    name: 'CRT Night', toast: '🕹️ CRT Night・RGBマスクとブラウン管の陰影',
    className: '', chromaOffset: [0.001, 0.0003],
    grade: {
      exposure: 1.06, contrast: 0.3, saturation: 1.3,
      gain: [1.0, 1.02, 1.03], lift: [0.01, 0.015, 0.03],
      vignette: 0.58, grain: 0.03, scan: 0.34, scanPx: 3, mask: 0.32
    },
    bloom: { scale: 1.2, shift: -0.05 }
  },
  none: {
    name: 'OFF', toast: '✨ フィルター: OFF (通常表示)',
    className: '', chromaOffset: [0, 0],
    grade: {},
    bloom: { scale: 1, shift: 0 }
  },
};

export const FILTER_ORDER = Object.keys(FILTER_CONFIG);
