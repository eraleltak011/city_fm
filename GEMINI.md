# TOKYO // MIDNIGHT CITYPOP 1989 - Project Architecture & Conventions

80年代バブル期の東京（湾岸お台場・新宿）を舞台にした、Three.js (r170 ESM) 製のレトロフューチャー・ドライビングWebアプリケーション。

## 1. コア設計ポリシー
- **ES Modules 分割**: 全ロジックを責務ごとに単一責任のモジュールへ分離。
- **Zero-Allocation ループ**: `requestAnimationFrame` アニメーションループ内での `new` 演算（Vector3, Color, Object等のインスタンス生成）は厳禁。全プロパティは `setRGB` / `position.set` 等でインプレース更新。
- **Draw Call 圧縮（Geometry Merging）**:
  - 同一マテリアルを使用する静的・半静的パーツ（コンクリート構造体、スチール設備、ピロティ柱、バルコニー、マリオン柱、トラス鉄骨等）は、初期化時に `BufferGeometryUtils.mergeGeometries` で結合してメッシュ数を極小化（60FPS維持）。
- **Tone Mapping 設定**: ネオン・ブルームのHDR発光を活かすため、発光マテリアル（MeshBasicMaterial等）には `toneMapped: false` を指定。

---

## 2. モジュール構成
- `index.html`: Tailwind CSS、Three.js ESM、pmndrs/postprocessing、HTML UIレイアウト。
- `js/config.js`: コース定数（コース長、レーンX座標、天候・ムード定義 `MOODS` 等）。
- `js/state.js`: アプリケーション状態（速度、走行位置、天候、カメラモード、ビートエネルギー等）。
- `js/graphics.js`: Three.js レンダラー、カメラ、シーン、PostProcessing（Bloom, Chromatic Aberration）初期化。
- `js/materials.js`:
  - 共有マテリアルプール（`sharedMat`, `aviationBeaconMat`, `rooftopChaseMats`, `signalMats` 等）
  - ジオメトリ結合ユーティリティ（`mergeGeos`, `addBoxToGeoList`, `addCylinderToGeoList`）
  - プロシージャルテクスチャ生成器（高精細窓テクスチャ、ネオン看板、80s大型ルーフトップ広告看板 `buildRooftopBillboard`）
- `js/curvature.js`: コースのカーブ（X）と勾配・起伏（Y）の算出と頂点シェーダー曲率変形。
- `js/environment.js`: スカイドーム、星空、レトロサン、反射水面、プロシージャル道路。
- `js/bayshore.js`: 湾岸お台場エリア（高架道路、物理バルコニー付きホテル群、フジテレビ球体メガビル、東京タワー、自由の女神、大観覧車、モノレール、夜形船・クルーズ船）。
- `js/shinjuku.js`: 新宿エリア（歩道、1F奥まりピロティ付き雑居ビル、西新宿垂直マリオンオフィスビル、都庁ツインタワー、ゴジラ広場熱線ギミック、3Dビジョン、80s歩行者手足アニメーション、信号機サイクル）。
- `js/traffic.js`: 他車トラフィック（ウインカー合図、プレイヤーの車線変更に応じた自動進路譲り、回避ロジック）。
- `js/events.js`: ランダムパトロールヘリ（サーチライト）、上空旅客機（点滅灯）、雨・花火パーティクル。
- `js/radio.js`: リアルFMラジオストリーミング受信、Web Audio API Analyser 連動、イコライザー＆ネオンブルーム同期。
- `js/controls.js`: キーボード・マウス・タッチ操作、UIトグルイベント、エリア切替。
- `js/main.js`: エントリーポイント、メインアニメーションループ、航空障害灯同調点滅（1.2秒周期）、看板チェイスネオンシフト。

---

## 3. 実装済み主要ビジュアル機能（2026-12）
1. **ビルの多層セットバック＆物理的凹凸化**:
   - **新宿雑居ビル**: 1階店舗の奥まり（1.15mインセット）＋道路沿いピロティ角柱3本＋温かいエントランス電飾光。2階以上はテナントサッシ窓。
   - **お台場ホテル**: 各フロアに0.55m張り出したコンクリートスラブ床板と手すり壁による立体バルコニー陰影。
   - **西新宿オフィス**: 窓面に等間隔で走る垂直マリオン柱（縦リブフィン）。
2. **赤色航空障害灯の同調フラッシュ**:
   - 中光度赤色航空障害灯（中高層ビル頂部、東京タワー、都庁、フジテレビ）。
   - `aviationBeaconMat.color.setRGB` による1.2秒周期の完全同調フラッシュ。
3. **80s巨大ルーフトップ広告看板＆チェイス点滅**:
   - `NATIONAL HI-FI`, `MAXELL 89`, `SEIKO QUARTZ`, `TOKYO CASSETTE`, `SUNTORY WHISKY` のレトロ広告看板。
   - 背面バットレス＆Xブレースのトラス支持鉄骨（マージ済み）。
   - 看板外枠のチェイスランプ列（4フェーズ循環点滅）。
4. **80sスタイリッシュ歩行者**:
   - パワーショルダーコート、ボリュームヘア、スラックス、靴、アタッシュケース、雨傘連動。
   - 歩行サイクルに合わせた手足の交互スイングアニメーション。
