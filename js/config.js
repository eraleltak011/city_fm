// =========================================================================
// 定数・ムード定義・FM局設定
// =========================================================================

export const isMobileDevice = typeof navigator !== 'undefined' && (
  /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
  (typeof window !== 'undefined' && window.innerWidth < 768)
);

export const CONFIG = {
  // 日本規格レーン座標：
  // レーン0: -6.9 (左側走行車線・自車基本レーン)
  // レーン1: -2.3 (左側追越ファストレーン)
  // レーン2: +2.3 (対向ファストレーン)
  // レーン3: +6.9 (対向走行車線)
  LANE_X: [-6.9, -2.3, 2.3, 6.9],
  ARCH_SPACING: 38,
  ARCH_COUNT: 13,
  LOOP_DEPTH: 480,
  LAP_DISTANCE: 1680,
  // エリア別の1周距離（4エリアのセクション制コース）
  LAP_DISTANCE_BY_LOCATION: { bayshore: 4200, shinjuku: 4800, atami: 3000, sapporo: 3200 },
  TRAFFIC_COUNT: 18,
  WORLD_SPEED_PER_KMH: 0.42,
  PASS_BOOST_KMH: 25,
  RAIN_COUNT: isMobileDevice ? 520 : 900,
  SNOW_COUNT: isMobileDevice ? 700 : 1400,
  // 従来の描画経路用。スマホ専用の上限は rendering/quality.js。
  MAX_DPR: isMobileDevice ? 1.25 : 1.5
};

export const MOODS = {
  daylight: {
    name: 'Seaside Daylight', daylight: true,
    // コバルトの空・シアンの水平線・白い日差しの、夏のシティポップ配色。
    skyTop: '#0866c5', skyMid: '#289ddd', skyHorizon: '#a8dfef', skyGround: '#9bcbdc',
    fogColor: 0x9bcfe4, fogDensity: 0.00095,
    // 空の街明かり・雲（environment.js）
    skyGlow: '#ffffff', skyGlowStrength: 0.05, clouds: 0.4, cloudColor: '#f4f8ff', cloudLit: 0,
    hemiSky: 0xc3e7ff, hemiGround: 0x739da7, hemiIntensity: 1.75,
    keyColor: 0xfff9ec, keyIntensity: 3.2,
    rimColor: 0xbceaff, rimIntensity: 0.75,
    roadRoughness: 0.72, roadMetalness: 0.12, waterColor: 0x078cb4,
    roadGlow: { pool: 0, streak: 0, streakLen: 0, streakMax: 0 },
    showRain: false, showSnow: false
  },
  sunset: {
    name: 'Sunset Magic Hour',
    skyTop: '#160936', skyMid: '#7c2569', skyHorizon: '#ff7b54',
    fogColor: 0x3b1546, fogDensity: 0.0029,
    skyGlow: '#ff8a6a', skyGlowStrength: 0.18, clouds: 0.45, cloudColor: '#4a2350', cloudLit: 0.6,
    hemiSky: 0xff9ec4, hemiGround: 0x24103a,
    keyColor: 0xffa06e, keyIntensity: 1.7,
    rimColor: 0x01cdfe, rimIntensity: 1.0,
    roadRoughness: 0.28, roadMetalness: 0.34, waterColor: 0x160b2e,
    // 路面の光（roadGlow.js）：光だまり・映り込みの強さと長さ
    roadGlow: { pool: 0.22, streak: 0.14, streakLen: 0.45, streakMax: 18 },
    showRain: false
  },
  midnight: {
    name: 'Midnight Neon',
    skyTop: '#040212', skyMid: '#18093c', skyHorizon: '#56155f',
    fogColor: 0x12062a, fogDensity: 0.0031,
    skyGlow: '#d06a78', skyGlowStrength: 0.3, clouds: 0.45, cloudColor: '#0d0820', cloudLit: 0.55,
    hemiSky: 0x7d5fff, hemiGround: 0x09041c,
    keyColor: 0xff71ce, keyIntensity: 1.5,
    rimColor: 0x01cdfe, rimIntensity: 1.35,
    roadRoughness: 0.26, roadMetalness: 0.38, waterColor: 0x070a24,
    // 路面の光（roadGlow.js）：光だまり・映り込みの強さと長さ
    roadGlow: { pool: 0.45, streak: 0.34, streakLen: 0.7, streakMax: 30 },
    showRain: false
  },
  rain: {
    name: 'Bayshore Rain',
    skyTop: '#020612', skyMid: '#0b1c36', skyHorizon: '#1e3958',
    fogColor: 0x0b162c, fogDensity: 0.0040,
    skyGlow: '#5a7aa0', skyGlowStrength: 0.28, clouds: 0.85, cloudColor: '#0a1222', cloudLit: 0.7,
    hemiSky: 0x52c7ff, hemiGround: 0x040914,
    keyColor: 0x01cdfe, keyIntensity: 1.65,
    rimColor: 0xff71ce, rimIntensity: 1.35,
    roadRoughness: 0.09, roadMetalness: 0.62, waterColor: 0x051022,
    // 路面の光（roadGlow.js）：光だまり・映り込みの強さと長さ
    roadGlow: { pool: 0.55, streak: 1.0, streakLen: 1.0, streakMax: 46 },
    showRain: true
  },
  snow: {
    name: 'Silent Snow',
    skyTop: '#0a0f1e', skyMid: '#26324e', skyHorizon: '#7f8fb0',
    fogColor: 0x3a4560, fogDensity: 0.0046,
    skyGlow: '#e0956a', skyGlowStrength: 0.3, clouds: 0.75, cloudColor: '#2a3048', cloudLit: 0.85,
    hemiSky: 0xcfe2ff, hemiGround: 0x2a3048,
    keyColor: 0xe8f0ff, keyIntensity: 1.55,
    rimColor: 0xff9ed8, rimIntensity: 1.1,
    roadRoughness: 0.5, roadMetalness: 0.22, waterColor: 0x1a2236,
    // 路面の光（roadGlow.js）：光だまり・映り込みの強さと長さ
    roadGlow: { pool: 0.62, streak: 0.05, streakLen: 0.3, streakMax: 8 },
    showRain: false,
    showSnow: true
  }
};

export const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info'
];

export const BAND_CONFIG = {
  citypop: {
    label: 'JP CITYPOP',
    freqBase: 89.4,
    // 日本のシティポップを優先（JP局→タグ一致の順に集める）
    preferCountry: 'JP',
    queries: [
      '/json/stations/search?tagList=city%20pop&countrycode=JP&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tagList=citypop&countrycode=JP&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tagList=japanese,city%20pop&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tag=city%20pop&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tag=citypop&hidebroken=true&order=votes&reverse=true&limit=25'
    ],
    fallback: [
      { name: 'J-Pop Sakura Nostalgic', countrycode: 'JP', codec: 'MP3', bitrate: 128, url_resolved: 'https://cast1.torontocast.com:2170/stream' },
      { name: 'Nightwave Plaza', countrycode: 'JP', codec: 'MP3', bitrate: 128, url_resolved: 'https://radio.plaza.one/mp3' },
      { name: 'SomaFM Vaporwaves', countrycode: 'US', codec: 'MP3', bitrate: 128, url_resolved: 'https://ice2.somafm.com/vaporwaves-128-mp3' }
    ]
  },
  synthwave: {
    label: 'SYNTHWAVE',
    freqBase: 84.7,
    queries: [
      '/json/stations/search?tag=synthwave&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tag=retrowave&hidebroken=true&order=votes&reverse=true&limit=20'
    ],
    fallback: [
      { name: 'Nightride FM', countrycode: 'US', codec: 'MP3', bitrate: 192, url_resolved: 'https://stream.nightride.fm/nightride.mp3' },
      { name: 'Chillsynth FM', countrycode: 'US', codec: 'MP3', bitrate: 192, url_resolved: 'https://stream.nightride.fm/chillsynth.mp3' },
      { name: 'SomaFM Synthwave', countrycode: 'US', codec: 'MP3', bitrate: 128, url_resolved: 'https://ice2.somafm.com/defcon-128-mp3' }
    ]
  },
  lofi: {
    label: 'LO-FI CHILL',
    freqBase: 81.3,
    queries: [
      '/json/stations/search?tag=lofi&hidebroken=true&order=votes&reverse=true&limit=25',
      '/json/stations/search?tag=chillhop&hidebroken=true&order=votes&reverse=true&limit=20'
    ],
    fallback: [
      { name: 'SomaFM Lush', countrycode: 'US', codec: 'MP3', bitrate: 128, url_resolved: 'https://ice2.somafm.com/lush-128-mp3' },
      { name: 'SomaFM Beat Blender', countrycode: 'US', codec: 'MP3', bitrate: 128, url_resolved: 'https://ice2.somafm.com/beatblender-128-mp3' },
      { name: 'Nightwave Plaza Chill', countrycode: 'JP', codec: 'MP3', bitrate: 128, url_resolved: 'https://radio.plaza.one/mp3' }
    ]
  },
  japan: {
    label: 'JAPAN FM',
    freqBase: 79.5,
    queries: [
      '/json/stations/search?countrycode=JP&hidebroken=true&order=clickcount&reverse=true&limit=35'
    ],
    fallback: [
      { name: 'J-Pop Sakura Nostalgic', countrycode: 'JP', codec: 'MP3', bitrate: 128, url_resolved: 'https://cast1.torontocast.com:2170/stream' },
      { name: 'Nightwave Plaza Tokyo', countrycode: 'JP', codec: 'MP3', bitrate: 128, url_resolved: 'https://radio.plaza.one/mp3' },
      { name: 'SomaFM Groove Salad', countrycode: 'US', codec: 'MP3', bitrate: 128, url_resolved: 'https://ice2.somafm.com/groovesalad-128-mp3' }
    ]
  }
};

export function getLapDistance(locKey) {
  return CONFIG.LAP_DISTANCE_BY_LOCATION[locKey] || CONFIG.LAP_DISTANCE;
}
