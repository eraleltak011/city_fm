# 湾岸お台場（Bayshore）

1周4,200m。芝浦 → 芝浦ループ → レインボーブリッジ → 台場 → 青海 → 有明 → 東京港トンネル → 湾岸線（区間は `js/bayshoreSections.js`）。

## ファイル

| ファイル | 中身 |
| --- | --- |
| `index.js` | 街の組み立て `buildBayshore()`（呼び出し順＝生成順）と毎フレーム更新 `updateBayshore()`・区間進入トースト・区間名 |
| `common.js` | お台場のループ配置 `wrapZ`（加算方式） |
| `viaduct.js` | 高架の床版・海上橋脚・壁高欄・ネオン帯 |
| `gantries.js` | 首都高ガントリーと街灯、区間ごとの案内標識の差し替え（トンネル内は非表示） |
| `monorail.js` | 右側上空のモノレール軌道と車両 |
| `buildings/hotels.js` | 沿道の湾岸ホテル群、ホテルを置いてよい周回位置の判定（`HOTEL_CLEARANCE`） |
| `buildings/rooftop.js` | ホテルの屋上設備（パラペット・機械室・給水塔・アンテナ） |
| `landmarks/rainbowBridge.js` | レインボーブリッジ（虹色に流れるケーブル照明の更新も） |
| `landmarks/fuji.js` `liberty.js` `mecha.js` | 球体展望室ビル・自由の女神（炎の揺らぎ）・オリジナルの巨大ロボット像「湾岸ガーディアン」（発光ラインの呼吸） |
| `landmarks/ferrisWheel.js` | 大観覧車（回転・イルミネーションの更新も） |
| `landmarks/tokyoTower.js` | 東京タワーと、視差つきの配置 `placeTokyoTower` |
| `sea/boats.js` | 屋形船・クルーズ船（専用材質・引き波テクスチャも） |
| `landmarks/waterfront.js` `waterfrontCommon.js` | 追加ウォーターフロントの組み立て・周回配置・専用材質・帆のプロムナード |
| `landmarks/decks.js` `maritime.js` `venus.js` `telecom.js` | 段々デッキ・船形博物館・アーケード街・門型タワー |
| `landmarks/lighthouse.js` | 芝浦ループ沖の小さな灯台 |
| `streetscape/index.js` | 運転席から見える芝浦・台場・青海・有明・湾岸線の沿道施設 |
| `streetscape/buoys.js` | 左の海に点在する航路標識（2種類のInstancedMesh） |
| `landmarks/index.js` | 区間専用ランドマークの組み立てと配置更新（旧 `bayshoreLandmarks.js`） |
| `landmarks/tunnel.js` | 東京港トンネル（`TUNNEL_START` などの定数・`tunnelFx` への登録・ペースメーカーライト） |
| `landmarks/warehouseDisco.js` `conventionHall.js` `containerTerminal.js` | 芝浦の倉庫ディスコ（レーザー）・有明のコンベンションホール・湾岸線のコンテナターミナル |
| `landmarks/common.js` | 区間ランドマークの補助（`addMerged`・`signPlane`） |
| `road/index.js` | 道路形式の区間別構造の組み立てと配置更新（旧 `bayshoreRoad.js`） |
| `road/ground.js` `loopWall.js` `approachPlane.js` | 地上区間の地盤・歩道・街路樹・街灯／芝浦ループの遮音壁と矢羽根／湾岸線の低空進入機 |
| `road/common.js` | Z分割密度・水面の高さ・同じ道路形式の区間の連結 |
| `skyline.js` | 対岸の東京スカイラインとサーチライト（旧 `bayshoreSkyline.js`） |
| `streets/index.js` | 地上区間（台場〜有明）の街路の組み立てと配置更新（新宿の街路を参考にした追加） |
| `streets/layout.js` | 交差点・デッキの周回位置、ホテルの退避幅、ガントリー・街路樹の退避判定 `nearBayshoreStreet`（データと純粋関数のみ） |
| `streets/intersections.js` | 信号交差点（右へ伸びるT字路・横断歩道・3灯と歩行者信号・青い交差点名看板・横道の店並みと突き当たりの看板ビル） |
| `streets/decks.js` | 本線をまたぐペデストリアンデッキ（ガラスの手すり・桁下照明・行き先の青看板・右の階段と左の展望テラス） |
| `streets/pedestrians.js` | 右歩道と左プロムナードの歩行者（地上区間だけ表示。傘は `controls.js` の `applyMood` が開閉） |
| `skylineBatches.js` | 対岸ビル群を2区画・材質単位に結合し、GPUオフセットと動的な描画範囲を更新 |

`js/bayshore.js`・`js/bayshoreLandmarks.js`・`js/bayshoreRoad.js`・`js/bayshoreSkyline.js` は互換窓口。既存の export 名を維持しているので、`main.js`・`controls.js` は変更不要。

### 組み立ての順

元のファイルの評価順をそのまま守る。`js/bayshore.js` が下の3つを import するので、

1. `js/bayshoreLandmarks.js` → 区間専用ランドマーク（ここで東京港トンネルを `tunnelFx` に登録する）
2. `js/bayshoreRoad.js` → 道路形式の構造
3. `js/bayshoreSkyline.js` → 遠景スカイライン
4. `js/bayshore.js` → 街のルート Group（上の3つを スカイライン → 区間ランドマーク → 道路 の順に入れる）→ 街本体

の順に組み立てる。互換窓口は、依存モジュールの評価順を変えないよう元の import を残している。

## 建物・ランドマークを足す手順

### 運転席向けの沿道風景

目線の高さは約1m。高層ランドマークの間を、進行方向を向いた看板と低い建物でつなぐ。
芝浦120mはマリーナの桟橋、台場2055mは海浜公園の案内所、青海2220mは店舗の並び、
有明2790mは交通結節点のキャノピー、湾岸線3990mは港の管制所。看板は車の接近方向から読める。
施設はすべて道路右側の外に置き、左側の海・船・対岸ビルへの眺めを確保する。
左の水面には航路の外に小さな浮標を点在させ、目線に近い距離感を加える。
既存ホテルは `STREETSCAPE_STOPS` の退避幅で避け、静的部品は施設ごとに材質別で結合する。

### 地上区間の街路（新宿を参考にした大型アップデート）

高架・吊り橋のあいだの地上区間（1,500〜3,100m）に、新宿の「交差点・歩道橋・歩行者」の密度を持ち込んだ。
左は海の眺めを塞がないよう護岸プロムナードのまま、右の埋立地側へ横道が伸びる。

| 周回距離 | 景観 | 備考 |
| --- | --- | --- |
| 1,580 / 2,140 / 2,330 / 2,690 / 3,030m | 信号交差点「台場」「青海一丁目」「青海二丁目」「有明」「有明二丁目」 | 右へT字路。横道の奥に低層の店並みと看板ビル。信号は12秒周期 |
| 1,700 / 2,260 / 2,850m | ペデストリアンデッキ（行き先の青看板） | 右は歩道への階段、左はプロムナードの展望テラス |
| 地上区間全体 | 歩行者26人（右歩道2列・左プロムナード3列） | 新宿と同じモデル。1描画コールに束ねる |

- 交差点の周囲は `HOTEL_CLEARANCE` でホテルを退避し、ガントリー・地上の街灯・街路樹は `nearBayshoreStreet` で空ける。
- 静的部品は交差点・デッキごとに材質単位で結合する。デッキのジオメトリは全基で共有。
- スマホでは新宿の `mobileLod.js`（`markDetail`/`updateDetail`）を流用し、遠い交差点は路面・横断歩道・信号灯・看板だけ、
  横道の店並みは220mより近いときだけ描く。

### 追加したウォーターフロント

実際の位置・寸法を再現する地図ではなく、お台場の建築をモチーフにした景観。
4,200mのコースを延長せず、既存のランドマークの間に違う高さ・輪郭を挿入する。

| 周回距離 | 景観 | 道路から見た位置 |
| --- | --- | --- |
| 1,765m | デックス風の木製テラス・外階段・庇 | 右 |
| 410m | 船の科学館風の船形博物館・煙突・マスト | 左海上（船の航路より奥） |
| 735m | 白と珊瑚色の灯台 | 左海上（船の航路より奥） |
| 2,465m | ヴィーナスフォート風のアーケード街・時計塔 | 右 |
| 4,050m | テレコムセンター風の門型タワー | 右・湾岸線終盤 |
| 1,710 / 2,040 / 2,300 / 2,730m | 帆のモニュメント・腰掛け | 左の既存プロムナード内 |

`HOTEL_CLEARANCE` で追加建物周辺のホテルを非表示にして重複を避ける。
海上の船の航路や車道は空け、静的な箱の部品は材質ごとに結合。
追加分に毎フレームのジオメトリ生成・乱数・PointLightはない。
材質は昼にも読めるアイボリー・珊瑚色・青緑を中心にし、夜は窓と既存の環境光で見せる。

追加建物を芝浦・台場・青海・湾岸線に分散し、前半と周回の終わりにも見どころを設ける。
対岸の左遠景は全棟・窓テクスチャ・王冠照明・航空障害灯を保持。
不透明部分を6クラスター別から材質別へまとめ、視差・カーブ追従を頂点シェーダーの
`skylineOffsets` で再現する。透明なサーチライト6本は個別のまま回転・ソートを維持する。
`skylineNoCurveMeshes` には結合後のメッシュを登録し、道路曲率の二重適用を防ぐ。
遠景の描画メッシュは48個→最大22個（不透明16個＋サーチライト6個）。三角形数は変えない。
不透明部分は3クラスターずつ2区画に分け、カーブと視差で動いた位置を囲む球を毎フレーム更新。
各カメラがその球を用いて画面外を判定するので、運転席・外部視点・ルームミラーで独立して描画できる。
範囲は余裕を持たせており、位置によっては画面外のメッシュも描かれる。
左の遠景は周回して遠方に再登場するとき、スマホでは12m、PCでは30mでフェードインする。
折り返す直前はスマホ10m・PC20mでフェードアウトする。遠景は走行距離の0.35倍で動くので、
スマホでは車が約34m進む間に表示される。モバイル判定は起動時の共通設定に従う。
奥行きの描画順を保つため、ビルは透明化せず点状の被覆率で切り替える。サーチライトも同じ進度で明暗を変える。
CPU側で変更前と頂点位置・法線・UV・窓テクスチャ・色を照合し、カーブ・視差・折り返し・
トンネルの表示切替も確認済み。これは実機FPSやGPU描画を測定した結果ではない。

### 手順

1. **ファイルを作る**: `landmarks/` か `buildings/` に、`build…(ctx)` と（動きがあれば）`update…(parts, …)` を書く。
   - ファイルの読み込み時には何も生成しない（`new THREE.…`・`Math.random()` は関数の中だけ）。
   - 親 Group は `ctx.group` から受け取る。共有材質は `js/materials.js`・`js/modelDetails.js` から import する（作り直さない）。
2. **配置する**:
   - 周回距離は `js/bayshoreSections.js` の `LANDMARK_COURSE_POS` に足し、更新で `placeOnCourse(obj, 周回距離, lapD, behind)` を呼ぶ。
   - 沿道ホテルを退避させるなら、`buildings/hotels.js` の `HOTEL_CLEARANCE` に `[周回距離, 半径]` を足す。
3. **更新へ登録する**:
   - 街本体の部品は `index.js` の `buildBayshore()` の**最後**（船の後ろ）で呼び、`updateBayshore()` に配置・更新を足す。
   - 区間専用ランドマークは `landmarks/index.js`、道路形式の構造は `road/index.js` の組み立ての**最後**に足す。
   - 既存の呼び出しの間に挟むと、それ以降の生成順（id）が全部ずれて検証が不一致になる。新規追加で見た目が変わるのは当然なので、その変更は「挙動不変」の検証とは別のコミットにする。

## お台場だけの決まり（他の街と違う点）

- **周回配置は `bayshoreSections.js` の `placeOnCourse`**: `makeCourse` と同じ計算だが独自実装。置き換えない。表示中だけ `position.z` を書き換える。
- **ループ配置は `common.js` の `wrapZ`**: 加算方式（`position.z += dz`）。ガントリーは `ARCH_COUNT × ARCH_SPACING`、ホテルは `LOOP_DEPTH` で折り返す。
- **遠景スカイラインは曲率シェーダーの対象外**: `skylineNoCurveMeshes` を `main.js` が除外対象に渡す。曲率の分はクラスターごとに横へずらして追従させる。スカイライン用の材質は近景と共有しない。
- **東京タワー**は `placeOnCourse` ではなく、芝浦〜レインボーブリッジで視差1/4で近づく専用の配置（`placeTokyoTower`）。
- **区間進入トースト**の `currentSectionIndex` は `index.js` のモジュールスコープにあり、街を切り替えても保持される。
- ガントリーの標識テクスチャの区間（`userData.signSection`）も保持される。

## 沿道ビルの出し分け・湾の上の動くもの

- `buildings/hotels.js`：30m 間隔の16区画に4通りの外観（ホテル／形違いのホテル／ガラスの塔／低層）を作り、`chooseHotelLook` が周回位置と区間（台場＝ホテル、青海＝塔、有明＝低層）で1つだけ見せる。各ビルの `userData` に `slot`・`look`。
- `bayLife.js`：旅客機・花火・吊り橋の遠景（曲率の対象外。`skylineNoCurveMeshes` に入れる）と、湾岸線のトラス橋とコンテナ船（`GATE_BRIDGE_POS`、`placeOnCourse`）。
- 区間に入ったときは `showDistrictTitle`（`js/districtGrade.js`）で大きなタイトルを出す。区間ごとの空気の色は `main.js` から `updateDistrictGrade`。

## 検証

```sh
npm run verify -- --base origin/refactor/integration --locations bayshore   # 速い確認（約3分）
npm run verify -- --base origin/refactor/integration                        # マージ前の確認（約12分）
```
