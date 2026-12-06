# TOKYO // MIDNIGHT CITYPOP 1989

80年代東京（湾岸・新宿）を舞台にしたThree.js (r170 ESM) レトロドライビングWebアプリ。

## コア設計規約
- **Zero-Allocation ループ**: `requestAnimationFrame` 内で `new` 禁止。`position.set` や `setRGB` でインプレース更新。
- **Draw Call 圧縮**: 同一マテリアルの静的パーツは初期化時に `BufferGeometryUtils.mergeGeometries` で結合。
- **Tone Mapping**: 発光マテリアル（ネオン等）は `toneMapped: false`。
- **モバイル最適化**: DPR上限1.25、モバイル時は重いポストプロセス(SMAA等)をスキップし60FPS維持。
- **交通・視点規約**: 日本規格左側通行（レーン0: 走行車線, 1: 追越, 2-3: 対向）。PC基準画角56°厳格維持。

## モジュール構成
- `index.html`: UIレイアウト・HUD・スタート画面
- `js/config.js`: コース定数・レーン座標・モバイル判定
- `js/state.js`: 走行速度(120km/h)・カメラ・天候・オーディオ状態
- `js/graphics.js`: レンダラー・シーン・カメラ・PostProcessing
- `js/materials.js`: 共有マテリアルプール・ジオメトリ結合・プロシージャルテクスチャ
- `js/curvature.js`: 道路カーブ(X)・起伏勾配(Y)・頂点シェーダー変形
- `js/environment.js`: スカイドーム・星空・太陽/月・水面・路面
- `js/bayshore.js`: 湾岸お台場（レインボーブリッジ・海上橋脚・東京タワー・船・ガンダム・自由の女神）
- `js/shinjuku.js`: 新宿（街区歩道・交差点・雑居ビル・オフィス・都庁・ゴジラ）
- `js/traffic.js`: 他車トラフィックAI（6車種・自律追越）
- `js/events.js`: パトロールヘリ・旅客機・雨パーティクル
- `js/radio.js`: Web Audio API・FMストリーミング・イコライザー連動
- `js/controls.js`: 操作イベント・カメラドラッグ・UIトグル
- `js/main.js`: エントリーポイント・アニメーションループ・自車追越制御
