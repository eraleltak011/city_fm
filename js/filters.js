// ボタン・ショートカット・描画で共通のプリセット一覧。
export const FILTER_CONFIG = {
  tokyo_static: {
    name: "Tokyo '89 Static",
    toast: '🎞️📺 フィルター: Tokyo 1989 + Static TV・哀愁フィルム砂嵐',
    className: 'filter-tokyo-static',
    chromaOffset: [0.0022, 0.0011]
  },
  midnight_blue: {
    name: 'Midnight Blue', toast: '🌌 Midnight Blue・深い青とクールな街灯',
    className: 'filter-midnight-blue', chromaOffset: [0.00035, 0.00015]
  },
  amber_film: {
    name: 'Amber Film', toast: '🌇 Amber Film・琥珀のハイライトと柔らかなフィルム',
    className: 'filter-amber-film', chromaOffset: [0.0006, 0.0002]
  },
  rose_quartz: {
    name: 'Rose Quartz', toast: '🌸 Rose Quartz・淡いローズとラベンダーの夜',
    className: 'filter-rose-quartz', chromaOffset: [0.0005, 0.0002]
  },
  lagoon: {
    name: 'Lagoon Drive', toast: '🌊 Lagoon Drive・エメラルドの海とピーチの光',
    className: 'filter-lagoon', chromaOffset: [0.0004, 0.0002]
  },
  silver: {
    name: 'Silver Screen', toast: '🎬 Silver Screen・銀色のモノクロナイト',
    className: 'filter-silver', chromaOffset: [0, 0]
  },
  violet: {
    name: 'Violet Hour', toast: '🔮 Violet Hour・インディゴの影と鮮やかなネオン',
    className: 'filter-violet', chromaOffset: [0.0011, 0.0004]
  },
  vhs_soft: {
    name: 'VHS Soft', toast: '📼 VHS Soft・柔らかな色にじみと薄いテープノイズ',
    className: 'filter-vhs-soft', chromaOffset: [0.0018, 0.00065]
  },
  crt_night: {
    name: 'CRT Night', toast: '🕹️ CRT Night・RGBマスクとブラウン管の陰影',
    className: 'filter-crt-night', chromaOffset: [0.001, 0.0003]
  },
  none: {
    name: 'OFF', toast: '✨ フィルター: OFF (通常表示)',
    className: '', chromaOffset: [0, 0]
  }
};

export const FILTER_ORDER = Object.keys(FILTER_CONFIG);
