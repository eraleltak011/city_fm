// 読み込み時には何も生成しない（呼ばれたときだけ作る）。元の js/materials.js から行範囲ごとに移した。
import * as THREE from 'three';
import { mergeGeos, addBoxToGeoList } from './geometry.js';

// 80s巨大ルーフトップ広告看板テクスチャ生成器
export function createRooftopAdTexture(options = {}) {
  const {
    brand = 'NOCTURNE HI-FI',
    slogan = 'TECHNOLOGY & SOUND 1989',
    subText = 'TOKYO STEREO // FM 89.4',
    bgCol = '#0c142c',
    borderCol = '#00d9ff',
    textCol = '#ffffff',
    accentCol = '#ff3388'
  } = options;

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // 背景グラデーション
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgCol);
  grad.addColorStop(1, '#050714');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // 80s風グリッド/ストライプパターン背景
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 16; x < 512; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 16; y < 256; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }

  // ネオン二重外枠
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 212);

  // 四隅コーナーL字アクセント
  ctx.fillStyle = borderCol;
  [[10, 10], [482, 10], [10, 226], [482, 226]].forEach(([cx, cy]) => {
    ctx.fillRect(cx, cy, 20, 20);
  });

  // レトロレーシングストライプ（3本ライン）
  const stripeY = 162;
  ctx.fillStyle = accentCol;
  ctx.fillRect(32, stripeY, 448, 4);
  ctx.fillStyle = borderCol;
  ctx.fillRect(32, stripeY + 8, 448, 3);
  ctx.fillStyle = '#ffcc00';
  ctx.fillRect(32, stripeY + 14, 448, 2);

  // ブランドロゴ（メインテキスト）
  ctx.fillStyle = textCol;
  ctx.shadowColor = borderCol;
  ctx.shadowBlur = 18;
  ctx.font = '900 46px "Orbitron", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, 256, 92, 436); // 長い名前は枠の内側に収まるよう横に詰める

  // スローガン（サブテキスト）
  ctx.shadowBlur = 10;
  ctx.shadowColor = accentCol;
  ctx.fillStyle = accentCol;
  ctx.font = '800 22px "Orbitron", "Noto Sans JP", sans-serif';
  ctx.fillText(slogan, 256, 140, 436);

  // 下部テックリードテキスト
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a8b8db';
  ctx.font = '700 16px "Orbitron", sans-serif';
  ctx.fillText(subText, 256, 204, 436);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

// 屋上広告の文言と配色（データのみ）
export const rooftopAdPresets = [
  {
    brand: 'NOCTURNE HI-FI',
    slogan: 'STEREO CASSETTE & AUDIO',
    subText: 'HIGH DENSITY DIGITAL SOUND 1989',
    bgCol: '#0a1838',
    borderCol: '#00d9ff',
    textCol: '#ffffff',
    accentCol: '#ffcc00'
  },
  {
    brand: 'CHROMA TAPE 89',
    slogan: 'POSITION NORMAL // HIGH BIAS',
    subText: 'PURE METAL CASSETTE TAPE',
    bgCol: '#160822',
    borderCol: '#ff2a70',
    textCol: '#ffffff',
    accentCol: '#ffd166'
  },
  {
    brand: 'MERIDIAN QUARTZ',
    slogan: 'THE WATCH OF TOKYO METROPOLIS',
    subText: 'CHRONOGRAPH PRECISION 1989',
    bgCol: '#071628',
    borderCol: '#05ffa1',
    textCol: '#ffffff',
    accentCol: '#01cdfe'
  },
  {
    brand: 'TOKYO CASSETTE',
    slogan: 'CITY POP FM 89.4 // MIDNIGHT',
    subText: 'AUTOREVERSE STEREO SYSTEM',
    bgCol: '#1a0628',
    borderCol: '#ff4fc6',
    textCol: '#ffffff',
    accentCol: '#00e5ff'
  },
  {
    brand: 'AMBER HILL WHISKY',
    slogan: '琥珀色の夜風 // 80s HIGHBALL',
    subText: 'DISTILLED IN JAPAN // 1989',
    bgCol: '#140c04',
    borderCol: '#ffaa00',
    textCol: '#fff2d0',
    accentCol: '#ff4500'
  }
];

// 80s巨大ルーフトップ広告看板ビルダー（看板本体＋トラス鉄骨組み骨＋外枠チェイスランプ列・マージ最適化済み）
// 共有の材質（sharedMat・広告材質・チェイス材質）は pools から受け取る
export function buildRooftopBillboard({ sharedMat, rooftopAdMaterials, rooftopChaseMats }, width = 14, height = 7, adIndex = 0, facingAngle = 0) {
  const g = new THREE.Group();

  // 1. 看板本体（両面表示ボックス）
  const adMat = rooftopAdMaterials[adIndex % rooftopAdMaterials.length];
  const boardGeo = new THREE.BoxGeometry(width, height, 0.4);
  const boardBackMat = sharedMat.steel;
  const board = new THREE.Mesh(boardGeo, [
    boardBackMat, // right
    boardBackMat, // left
    boardBackMat, // top
    boardBackMat, // bottom
    adMat,        // front
    adMat         // back
  ]);
  board.position.y = height / 2 + 1.2;
  g.add(board);

  // 2. 背面・下部トラス鉄骨フレーム（全パーツを1つのジオメトリにマージ結合）
  const trussGeos = [];
  const colCount = 4;
  const colSpacing = (width - 1.2) / (colCount - 1);
  const legHeight = height + 1.2;

  for (let c = 0; c < colCount; c++) {
    const cx = -width / 2 + 0.6 + c * colSpacing;
    // 前面支柱
    addBoxToGeoList(trussGeos, 0.18, legHeight, 0.18, cx, legHeight / 2, 0);
    // 背面斜め支柱（バットレス構造）
    addBoxToGeoList(trussGeos, 0.18, legHeight * 1.15, 0.18, cx, legHeight / 2, -1.2, -0.22, 0, 0);
    // 水平繋ぎ梁
    addBoxToGeoList(trussGeos, 0.15, 0.15, 2.4, cx, 1.0, -0.6);
  }

  // 背面Xブレース（斜め筋交い）
  for (let c = 0; c < colCount - 1; c++) {
    const cx1 = -width / 2 + 0.6 + c * colSpacing;
    const cx2 = -width / 2 + 0.6 + (c + 1) * colSpacing;
    const midX = (cx1 + cx2) / 2;
    const braceLen = Math.sqrt(Math.pow(colSpacing, 2) + Math.pow(height * 0.7, 2));
    const braceAngle = Math.atan2(height * 0.7, colSpacing);

    addBoxToGeoList(trussGeos, braceLen, 0.12, 0.12, midX, height * 0.5 + 1.2, -0.25, 0, 0, braceAngle);
    addBoxToGeoList(trussGeos, braceLen, 0.12, 0.12, midX, height * 0.5 + 1.2, -0.25, 0, 0, -braceAngle);
  }
  const mergedTruss = mergeGeos(trussGeos);
  if (mergedTruss) g.add(new THREE.Mesh(mergedTruss, sharedMat.trussSteel));

  // 3. 外枠チェイスランプ列（4フェーズごとにジオメトリをマージして合計4メッシュに圧縮）
  const chaseGeoLists = [[], [], [], []];
  const numHoriz = Math.floor(width / 1.6);
  for (let i = 0; i < numHoriz; i++) {
    const lx = -width / 2 + 0.5 + i * ((width - 1.0) / (numHoriz - 1));
    addBoxToGeoList(chaseGeoLists[i % 4], 0.42, 0.42, 0.42, lx, height + 1.2 + 0.22, 0.25);
    addBoxToGeoList(chaseGeoLists[(i + 2) % 4], 0.42, 0.42, 0.42, lx, 1.2 - 0.22, 0.25);
  }
  const numVert = Math.max(2, Math.floor(height / 1.6));
  for (let j = 0; j < numVert; j++) {
    const ly = 1.2 + j * (height / (numVert - 1));
    addBoxToGeoList(chaseGeoLists[(j + 1) % 4], 0.42, 0.42, 0.42, -width / 2 - 0.22, ly, 0.25);
    addBoxToGeoList(chaseGeoLists[(j + 3) % 4], 0.42, 0.42, 0.42, width / 2 + 0.22, ly, 0.25);
  }

  for (let p = 0; p < 4; p++) {
    const mergedChase = mergeGeos(chaseGeoLists[p]);
    if (mergedChase) g.add(new THREE.Mesh(mergedChase, rooftopChaseMats[p]));
  }

  g.rotation.y = facingAngle;
  return g;
}
