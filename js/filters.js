// ボタン・ショートカット・描画で共通のプリセット一覧（swatch は設定シートの色見本）。
// film: [粒子の強さ, 走査線の暗さ]（js/filmGrain.js）。CSS で走査線を描くフィルターは走査線0。
// grade: 色調（CSS の filter 関数と同じ並び）。css/style.css の backdrop-filter と同じ値にする。
//   PC は CSS が掛け、スマホは出力シェーダーが掛ける（js/rendering/grade.js）。Tokyo '89 のスマホ用の色は mobile.js の uFilm。
export const FILTER_CONFIG = {
  tokyo_static: {
    name: "Tokyo '89 Static",
    toast: '🎞️📺 フィルター: Tokyo 1989 + Static TV・哀愁フィルム砂嵐',
    swatch: 'linear-gradient(135deg,#3b2a5c,#c98a6b 55%,#2b2440)',
    className: 'filter-tokyo-static',
    chromaOffset: [0.0022, 0.0011], film: [0.03, 0]
  },
  midnight_blue: {
    name: 'Midnight Blue', toast: '🌌 Midnight Blue・深い青とクールな街灯',
    swatch: 'linear-gradient(135deg,#071a3d,#1f5fa8 60%,#9fd6ff)',
    className: 'filter-midnight-blue', chromaOffset: [0.00035, 0.00015], film: [0.035, 0.03],
    grade: [['contrast', 1.13], ['saturate', 0.9], ['brightness', 1.04], ['hue-rotate', 8]]
  },
  amber_film: {
    name: 'Amber Film', toast: '🌇 Amber Film・琥珀のハイライトと柔らかなフィルム',
    swatch: 'linear-gradient(135deg,#3a1f0a,#d98b2b 60%,#ffe0a3)',
    className: 'filter-amber-film', chromaOffset: [0.0006, 0.0002], film: [0.045, 0.025],
    grade: [['sepia', 0.28], ['saturate', 1.12], ['contrast', 0.94], ['brightness', 1.09]]
  },
  rose_quartz: {
    name: 'Rose Quartz', toast: '🌸 Rose Quartz・淡いローズとラベンダーの夜',
    swatch: 'linear-gradient(135deg,#3a2342,#e39ab8 60%,#c9b8f0)',
    className: 'filter-rose-quartz', chromaOffset: [0.0005, 0.0002], film: [0.03, 0.025],
    grade: [['saturate', 0.82], ['contrast', 0.92], ['brightness', 1.14]]
  },
  lagoon: {
    name: 'Lagoon Drive', toast: '🌊 Lagoon Drive・エメラルドの海とピーチの光',
    swatch: 'linear-gradient(135deg,#06302f,#1fb3a0 55%,#ffb38a)',
    className: 'filter-lagoon', chromaOffset: [0.0004, 0.0002], film: [0.035, 0.03],
    grade: [['hue-rotate', 325], ['saturate', 1.13], ['contrast', 1.07], ['brightness', 1.09]]
  },
  silver: {
    name: 'Silver Screen', toast: '🎬 Silver Screen・銀色のモノクロナイト',
    swatch: 'linear-gradient(135deg,#111,#8a8a8a 55%,#eee)',
    className: 'filter-silver', chromaOffset: [0, 0], film: [0.06, 0.03],
    grade: [['grayscale', 1], ['contrast', 1.24], ['brightness', 1.1]]
  },
  violet: {
    name: 'Violet Hour', toast: '🔮 Violet Hour・インディゴの影と鮮やかなネオン',
    swatch: 'linear-gradient(135deg,#1a0838,#7b3fe4 55%,#ff5fd2)',
    className: 'filter-violet', chromaOffset: [0.0011, 0.0004], film: [0.035, 0.03],
    grade: [['hue-rotate', 342], ['saturate', 1.43], ['contrast', 1.18], ['brightness', 1.05]]
  },
  vhs_soft: {
    name: 'VHS Soft', toast: '📼 VHS Soft・柔らかな色にじみと薄いテープノイズ',
    swatch: 'repeating-linear-gradient(0deg,rgba(255,255,255,.08) 0 2px,transparent 2px 4px),linear-gradient(135deg,#2a2346,#d16fa6 50%,#5ad1d8)',
    className: 'filter-vhs-soft', chromaOffset: [0.0018, 0.00065], film: [0.04, 0],
    grade: [['saturate', 0.85], ['contrast', 0.94], ['brightness', 1.11]]
  },
  crt_night: {
    name: 'CRT Night', toast: '🕹️ CRT Night・RGBマスクとブラウン管の陰影',
    swatch: 'repeating-linear-gradient(90deg,rgba(255,0,80,.35) 0 2px,rgba(0,255,140,.3) 2px 4px,rgba(60,120,255,.35) 4px 6px),#141024',
    className: 'filter-crt-night', chromaOffset: [0.001, 0.0003], film: [0.03, 0],
    grade: [['saturate', 1.26], ['contrast', 1.17], ['brightness', 1.11]]
  },
  none: {
    name: 'OFF', toast: '✨ フィルター: OFF (通常表示)',
    swatch: 'linear-gradient(135deg,#1a1830,#2c2a48)',
    className: '', chromaOffset: [0, 0], film: [0, 0]
  }
};

export const FILTER_ORDER = Object.keys(FILTER_CONFIG);
