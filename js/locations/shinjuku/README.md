# 新宿（Shinjuku）

1周4,800m。西新宿 → 新宿駅西口 → 南口 → 東口 → 歌舞伎町 → 大ガード（区間は `js/shinjukuSections.js`）。

## ファイル

| ファイル | 中身 |
| --- | --- |
| `index.js` | 街の組み立て `buildShinjuku()`（呼び出し順＝生成順）と毎フレーム更新 `updateShinjuku()` |
| `materials.js` | 新宿固有の材質（区間景観の灯り・伊勢丹/神社/横丁の材質・交差点の材質） |
| `streets.js` | 歩道テクスチャ・地盤・街区歩道・交差点（信号・郵便ポスト・電話ボックス・青看板）、ループ配置 `wrapStreetZ` |
| `pedestrians.js` | 歩道の歩行者（傘は `sceneSettings.js` の `applyMood` が開閉） |
| `buildings/index.js` | 沿道ビルのスロット配置と表示の出し分け（区間・駅・高架・ランドマークの退避） |
| `buildings/commercial.js` | 手前の雑居ビル。5つの形（標準・セットバック・袖看板タワー・低層＋屋上看板・ペンシル）をスロット番号で回し、屋上ネオンも7色から選ぶ |
| `buildings/office.js` | 中景のオフィスビル。4種の頂部（屋上設備・尖塔・段差・光る枠）と寸法・帯色を変える |
| `buildings/quietBuildings.js` | 低層店舗・バルコニーのある住居・小さな駐車場。落ち着いた外壁・材質を共有 |
| `sideStreets.js` | 交差点の横道の谷間（奥へ続く雑居ビル・本線を向く袖看板・頭上の電球の列・突き当たりの大看板）。交差点と同じ streetZ でループし、区間・ランドマークで片側ずつ出し分ける |
| `footbridges.js` | 本線をまたぐ歩道橋（行き先の青看板・階段・桁下の照明）。周回距離の固定配置 |
| `mobileLod.js` | スマホ向けの詳細度。遠いビル・交差点は本体と灯りだけを描き、遠い横道は省く（PCは常に全部描く） |
| `buildings/signCatalog.js` | 袖看板の文言と配色（データのみ） |
| `landmarks/index.js` | 周回距離に固定配置する区間景観の組み立てと配置更新 |
| `landmarks/eastShops.js` | 東口の紀伊國屋書店・新宿高野・新宿中村屋をモチーフにした沿道店舗 |
| `landmarks/stationExits.js` | 新宿駅東口の駅舎と、東口・西口の地下入口（地面を切り抜かない階段風の景観） |
| `landmarks/goldenGai.js` | ゴールデン街風の低層バー・3本の路地・袖看板 |
| `landmarks/westOffices.js` `westStation.js` `station.js` `railway.js` `isetan.js` `hanazono.js` `omoide.js` | 区間景観（西新宿オフィス群・西口駅舎とバス乗り場・南口駅舎・大ガードと電車・伊勢丹・花園神社・思い出横丁）。横丁は3本の路地・2階建ての店・提灯・焼き鳥の煙 |
| `landmarks/signAtlas.js` | 看板の文字アトラス（横丁・横道で共有する仕組み。材質1つで何十枚も描く） |
| `landmarks/kabukicho.js` `godzilla.js` `vision.js` `towers.js` | 歌舞伎町アーチ（電球チェイス）・映画館とゴジラ（運転席へ斜めに振り向く向き、10秒周期で顎を開いて熱線、リムライト付きの肌）・角を回り込む3D猫ビジョン（描画も）・都庁・白い斜め格子のコクーン・時計と尖塔を持つドコモタワー |

`js/cities.js` がその街を初めて表示するときに `createShinjuku()` を1回だけ呼ぶ（起動時は最初の街だけ作る）。`main.js`・`sceneSettings.js` は `cities.shinjuku` の共通の窓口（`group`・`update`・`applyMood` など）だけを使う。

中央公園は新宿駅西口の駅舎とバス乗り場（1480m・左）に置き換えた。
駅東口（2460m・右）、西口地下入口（2310m・左）、東口地下入口（2350m・右）、
ゴールデン街（3690m・左）、東口の老舗3店（2755〜2935m・右）は運転中の見え方を優先した配置。地下入口は地上からの見た目を
表す景観で、実際に車や人が地下へ入る通路ではない。ランドマーク周辺は沿道ビル・横道を退避する。

## 建物・ランドマークを足す手順

1. **ファイルを作る**: `landmarks/` か `buildings/` に、`build…(ctx)` と（動きがあれば）`update…(parts, …)` を書く。
   - ファイルの読み込み時には何も生成しない（`new THREE.…`・`Math.random()` は関数の中だけ）。
   - 親 Group は `ctx.group`、区間景観の共有材質は `ctx.mats`（`warm`・`green`・`foliage`・`stoneMat` など）から受け取る。材質を新しく作るなら `materials.js` に関数を足し、呼ぶ位置で生成順が決まることに注意する。
2. **配置する**:
   - 区間景観なら `landmarks/helpers.js` の `fixture(ctx, group, 周回距離, behind)` で登録する（配置更新は自動）。
   - 主役ランドマークなら `index.js` の `PLACE` に `[周回距離, behind]` を足す。
   - 沿道ビルを退避させるなら、`shinjukuSections.js` の `SHINJUKU_STREET_LANDMARKS` か、`buildings/index.js` の退避条件に足す。
3. **更新へ登録する**:
   - 区間景観は `landmarks/index.js` の `buildStreetLandmarks()` の**最後**で `build…` を呼び、動きがあれば `updateStreetLandmarks()` に足す。
   - それ以外は `index.js` の `buildShinjuku()` の**最後**で呼び、`updateShinjuku()` に配置・更新を足す。
   - 既存の呼び出しの間に挟むと、それ以降の生成順（id）が全部ずれて検証が不一致になる。新規追加で見た目が変わるのは当然なので、その変更は「挙動不変」の検証とは別のコミットにする。

## 新宿だけの決まり（他の街と違う点）

- **ループ配置は `wrapStreetZ`**: 加算ではなく、`userData.streetZ` と周回距離から位置を復元する。エリアを出入りしても街区と交差点がずれない。他の街の `wrapZ` とは混ぜない。
- **周回配置は `placeInShinjuku`**: 非表示の間も `position.z` を書き換える（`makeCourse` の `placeOnCourse` は表示中だけ）。
- **曲率**は `shinjukuSections.js` の独自実装（120mブレンド・区間ごとの定数）。`makeCourse` とは別。
- 沿道32スロットは雑居14・低層店舗4・住居4・駐車場4・空き6。中景オフィスは8棟。
  駐車場・空き地の奥は開け、交差点とランドマークの退避条件・周回同期は既存のまま。
  雑居ビルの一部は屋上の縁を非発光の金属にする。追加材質は建物間で共有し、スマホの詳細度切替にも対応する。
- ゴジラとビジョンの位置も `SHINJUKU_STREET_LANDMARKS` に登録してあり、沿道ビルはそこを空ける（固定の空きスロットは使わない）。
- 3Dビジョンは65msごとに描き直す。間隔の計測（`lastVisionTime`）は街を切り替えても保持される。

## スマホ最適化

スマホでは見えにくい距離の描画を減らす（モバイル判定は `config.js` の `isMobileDevice`）。

- 描画コールの大半は沿道ビル1棟ごとの看板・屋上設備・手すり（材質が棟ごとに違い、結合しきれない）。
- `markDetail(group, 本体の材質, 残すメッシュ)` で結合後の子メッシュに「細部」の印を付け、`updateDetail(group, 前方距離)` が
  `MOBILE_DETAIL_DIST`（180m）より先で細部を隠す。状態が変わったときだけ `visible` を書き換える。
  - 雑居ビル：窓の材質と屋上の縁のネオンを残す。オフィスビル：窓の材質を残す。
  - 交差点：路面・横断歩道・歩道・信号の灯りを残す（信号機の柱・電話ボックスなどを隠す）。
- 横道の谷間は `MOBILE_SIDE_STREET_DIST`（200m）より近いときだけ描く。
- 3Dビジョンの描き直しはスマホで100ms間隔（PCは65ms）。
- 縦長の運転席カメラ（390×844）で、東口の描画コールは約740 → 約540、ゴジラ手前は約740 → 約490。

## 沿道ビルの繰り返し崩し・遠景・頭上の構造物

- 沿道ビルは区画（スロット×左右）ごとに外観を2通り（look 0 / 1）作り、`updateRoadsideBuildings` が輪のパス（`passIndex`）と区間から見せる方を選ぶ（`chooseLook`）。中景の塔は `officeShown` で区間・街区ごとに出し分ける（高さのリズム）。各ビルの `userData` に `slotId`・`look`・`block`・`role` を持つ。
- 抜け地の種類（`quietBuildings.js`）：`construction`（工事現場とクレーン）・`pocket-park`・`gas-station`・`convenience`（架空のコンビニ「ツキマート」：平屋と手前の駐車場、光る店内と三色の帯、柱看板）・`family-restaurant`（架空のファミレス「ローズマリー」：ピロティの駐車場の上に暖色の客席、腰折れ屋根、高い柱看板）。どれも look 1 の並びに入り、奥のオフィスは立てない。西新宿でも小公園と工事現場は出す。
- 都庁（＋西新宿の高層ビル群）・コクーン・通信塔は `placeSkylineTower` で手前 3,000m から遠景に出す。材質は塔ごとの複製で、`userData.fogScale` の霧の効きを距離で変える。航空障害灯の複製の色は毎フレーム共有材質から写す。
- 都市高速（`landmarks/expressway.js`）と南口の鉄道橋（`buildRailBridge`）は `SHINJUKU_STREET_LANDMARKS` に左右の空き地を登録している。都市高速の手前の S字の勾配は `computeShinjukuCurvature`。

## 検証

```sh
npm run verify -- --base main --locations shinjuku   # 速い確認（約3分）
npm run verify -- --base main                        # マージ前の確認（約12分）
```
