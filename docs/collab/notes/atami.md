# 熱海：分割前の生成順・更新順メモ

調査: 2026-12-07 Codex。ソース基準 `main @ 3f7a742`。計画書は `claude/atami-map-addition-tf6fpb @ 984da65` の `docs/city-refactor-plan.md`。

状態: 事前調査完了。担当はCodex（仮）、札幌の後。ハーネス完成・共通基準への取り込み前なので、分割には未着手。行番号は基準コミットのもの。静的なコード読解による記録で、ブラウザによる同一性検証は未実施。

## 担当と変更範囲

- 予定ブランチ `codex/refactor-atami` はハーネス入りの `main` から作る。札幌のマージ後は最新mainを基準に比較し直す。
- 対象は `js/atami.js`・`js/atamiTerrain.js`・`js/atamiLandmarks.js`・`js/atamiSections.js` と `js/locations/atami/`。各街のREADMEは後者に置く。
- 共有ファイル、`main.js`、`controls.js` は変更しない。`setAtamiWet`・`atamiMoonRoad` を含む既存exportは互換窓口で維持する。

## モジュール間の順序

```text
既存の依存モジュールの評価（modelDetails・材質・graphics・environment・sections等）
  → atamiTerrain.js の全生成
  → atamiLandmarks.js の全生成・トンネル登録
  → atami.js のルートGroup・街並み生成
```

これは熱海内の順序。全アプリの依存評価順はハーネスで比較する。`atamiLandmarks.js` は共有の `tunnelBuilder.js` と `tunnelFx.js` に依存し、後者に登録の副作用がある。依存評価・登録を遅らせない。

地形GroupとランドマークGroupは街本体より先に生成されるが、親への追加は `atami.js:136–137`。生成順と親への追加順を区別する。

## `atamiTerrain.js` の生成順

| 順 | 行 | 生成するもの・順序 |
| --- | --- | --- |
| 1 | 13 | `atamiTerrainGroup` |
| 2 | 25–31 | `seawallMat → railMat → seawallNeonMat → embankMat → rockMat → tetraMat → surfFoamMat` |
| 3 | 62–81 | 砂浜Canvas/Texture → `sandMat` |
| 4 | 83–111 | 法枠Canvas/Texture（乱数あり）→ `latticeMat` |
| 5 | 308–316 | promenade/beach区間を連結し、護岸run `[0,1550)` を生成。舗装Texture（乱数あり）/専用材質 → 上面 → 躯体 → 手すり → 護岸ネオンの順 |
| 6 | 317 | beach run `[1000,1550)`。砂 → 裾 → 白波 → 両端の岩場 |
| 7 | 318 | cliff run `[1550,2450)`。左断崖 → 白波 → 沖の岩礁InstancedMesh → 右法枠壁 → 上部の木InstancedMesh |
| 8 | 319 | coast run `[2450,3000)`。護岸 → パラペット → ネオン → テトラInstancedMesh → 白波 |

親への追加と `runs` の格納順も上記順。cliff内部で作る木の専用材質や一時Object3Dも、初期材質の一括生成へ移動しない。既存InstancedMeshのinstance行列と `frustumCulled=false` を維持する。

`promenadeMats` は生成済み舗装材質の参照を保持し、`setAtamiWet` がroughnessを雨0.12/通常0.55へ変更する。分割後も同じ配列・インスタンスを使う。海側地形の配置behindは各run長+60、順は `runs` 順。

## `atamiLandmarks.js` の生成順

| 順 | 行 | 生成するもの・順序 |
| --- | --- | --- |
| 1 | 24 | `atamiLandmarkGroup` |
| 2 | 37–42 | `rockMat → whiteMat → darkConcrete → warmGlass → moonGold → uplightBlue` |
| 3 | 47–171 | アカオ用ファサード2種 → `akaoRed` → `newAkao` Groupと構造・窓・装飾・看板等。最後に親へ追加 |
| 4 | 174–232 | `moonTerrace` Group。海上デッキ・アーチ・三日月・鐘（`moonBellPivot`）・案内等。最後に親へ追加 |
| 5 | 235–285 | `bayResort` Group。ツインタワー・スカイブリッジ・王冠（`resortCrown`）等。最後に親へ追加 |
| 6 | 290–304 | `createTunnel` で錦ヶ浦トンネル生成 → `registerTunnel('atami',1700,1860,5)` → `atamiTunnelGroup` を親へ追加 |
| 7 | 309 | 王冠の更新用 `_c` Color |

トンネル本体を新規実装しない。既存 `createTunnel` の引数・登録時点・update呼び出しを維持する。部品ファイルでは `build…(ctx)` 内でのみ生成し、材質生成を先頭へまとめ直さない。

## `atami.js` の生成順

| 順 | 行 | 生成するもの・順序 |
| --- | --- | --- |
| 1 | 31–33 | `atamiGroup`、`visible=false`、sceneへ追加 |
| 2 | 43–81 | `atamiMat` のプロパティ順に18材質 → 各発光材質等 → ホテル外壁3種（乱数あり） |
| 3 | 104–137 | 盛土 → 右歩道 → 右縁石 → 山肌 → 海側ガードレール下段/上段 → 既存地形Group → 既存ランドマークGroupの順で街Groupへ追加 |
| 4 | 143–188 | 区間順×2枚の標識Texture（12枚）→ 街灯13基をi昇順。各基の左右灯 → 条件付き標識 → 結合steel |
| 5 | 224–231 | ヤシ20本をi昇順。各木は幹 → 羽状葉9枚を結合した葉 → 青いアップライト |
| 6 | 234–264 | お宮の松Group。幹 → 葉塊 → 石碑/銘板/アップライト。最後に親へ追加 |
| 7 | 269–277 | 土産物屋の横看板Texture 6枚 → 縦看板Texture 6枚 → `latticeWoodMat → kawaraMat`。ここではまだ店本体を生成しない |
| 8 | 358–370 | ホテルの横看板Texture 8枚 → 縦看板Texture 8枚 → `canopyGlowMat` |
| 9 | 494–515 | 沿道16棟をi昇順。`i%3===1` は土産物屋（5棟）、他はホテル（11棟）。種類ごとにまとめない。`kind='town'` |
| 10 | 518–530 | 斜面中腹ホテル9棟をi昇順。`kind='hillside'` |
| 11 | 533–553 | 民家・旅館クラスター24個。各クラスターの暗い躯体 → 灯りの結合順。`kind='houses'` |
| 12 | 558–595 | 湯けむりCanvas/Texture → 共有PlaneGeometry → 噴気口Group10個。各Groupは個別材質のpuff4枚 → 噴気口メッシュ |
| 13 | 600–679 | 城Group → ロープウェイ始点/終点Vector3 → 城の石垣/壁/屋根/窓/鯱 → ケーブル2本 → 駅舎 → ゴンドラ。`ropewayGondola` に代入してから親へ追加 |
| 14 | 684–703 | 防波堤Group。護岸 → 灯台2基（赤、緑の順）。各基の躯体材質はここで生成。最後に親へ追加 |
| 15 | 705–726 | ヨット6隻。船体 → 舳先 → 船室窓 → マスト → マスト灯 |
| 16 | 729–750 | 初島Group。島 → 集落灯 → 灯台躯体 → 灯（`hatsushimaBeacon`） |
| 17 | 755–789 | `isaribiMat` → グローCanvas/Texture → SpriteMaterial → 漁船12隻。各船は船体 → 電球列/支柱 → グローSprite |
| 18 | 795–846 | 月の反射Canvas/Texture（乱数あり）→ 台形BufferGeometry → 専用材質 → `atamiMoonRoad` メッシュ。**街Groupではなくscene直下へ追加**、初期visible=false、renderOrder=2 |

`atamiMat` の順: embankment, seawall, hill, sidewalk, rail, palmTrunk, palmFrond, pineFoliage, stone, castleWall, castleRoof, hotelBase, shopWood, shopRoof, houseDark, hullWhite, cable, gondola。

続く材質の順: lanternMat, norenMat, shopWindowMat, lobbyGlassMat, sodiumLampMat, beachUplightMat, houseLightMat, castleGoldMat, mastLightMat, lighthouseRedMat, lighthouseGreenMat, islandBeaconMat。その後 `atamiHotelMats[0..2]`。

`createHotel` は沿道と斜面で同じ材質プールを使う。分割先ごとに作り直さない。`roundedBox` など共有ヘルパーのキャッシュにも影響するため、生成関数の呼び出し順を維持する。

## 乱数・状態・外部からの参照

- `atamiTerrain.js` の法枠Texture（260回のループ、各5回の明示的な乱数呼び出し）→ 護岸舗装Texture（runごとに32回）の順を維持する。
- `atamiLandmarks.js` のアカオ外壁2種 → `atami.js` のホテル外壁3種 → 月の反射Texture（2600粒、各7回の明示的な乱数呼び出し）の相対順を維持する。これは明示的な乱数の箇所であり、Three.js内部のUUID等の消費も別途ある。
- `currentSectionIndex=-1`、標識の `signSection`、ループ物のZ、ヨットのvisible、城の始点/終点Vector、鐘と王冠の参照、`_c` は再入場で初期化しない。
- `ropewayGondola` と `hatsushimaBeacon` は生成時に代入され、既存export名と参照を維持する。
- `atamiMoonRoad` は `main.js` の曲率除外と `controls.js` の表示切り替えで参照される。同じメッシュを返し、scene直下・fog=false・renderOrder=2を保つ。街Groupへ入れ直さない。
- `setAtamiWet` は `atamiTerrain.js` から `atami.js` が再exportする。互換窓口を経由しても同じ対象のroughnessを変更する。
- `wrapZ` はZ加算後にspanを1回だけ引く。距離復元方式へ変更しない。

## 更新順

`updateAtami` (`856–983`) の呼び出し列をそのまま残す。

1. `updateAtamiTerrain(lapD)`。
2. `updateAtamiLandmarks(dt,elapsed,lapD)`。アカオ → ムーンテラス → リゾート → トンネルの配置 → トンネル灯update → 鐘 → 王冠色 → アカオ看板色。
3. 街灯Z更新（span=494、上限42）→ トンネル前後6mの可視判定 → 標識差し替え。
4. ヤシZ更新（span=480、上限46）→ 区間palmsとお宮の松±9/ムーンテラス±18の退避判定。
5. 建物Z更新（span=480、上限60）。`houses` はここでcontinue。残りは区間town/hillsideとリゾート±48で可視判定。
6. お宮の松 → 城 → 防波堤の周回配置。
7. 区間進入通知（初回抑止、開始済みかつ熱海のときだけ表示）。
8. 湯けむりZ更新（span=480、上限55）→ 区間steam判定 → visibleのGroupだけpuff4枚の位置/scale/カメラ正対/opacity更新。
9. ロープウェイ位置/揺れ。両端停車を含む計算式・Vector再利用を維持する。
10. ヨット移動・wrap・揺れ。退避用visibleの再判定は**再出現したフレームだけ**。
11. 漁船移動・wrap・揺れ。
12. 月の反射の位置/回転/scale/Texture offset/opacity。カメラ・retroSunを読むタイミングを変えない。
13. 共有 `surfFoamMat.opacity` 更新。
14. 防波堤の赤灯 → 緑灯 → 初島灯台の材質色更新。

| 対象 | 周回位置 | behind |
| --- | ---: | ---: |
| ニューアカオ | 2150 | 110 |
| ムーンテラス | 760 | 60 |
| ツインリゾート | 1330 | 70 |
| 錦ヶ浦トンネル | 1700 | 220（長さ160+60） |
| お宮の松 | 1180 | 50 |
| 城 | 1460 | 120 |
| 防波堤 | 900 | 80 |

コース長3000、通常の表示前方720。`placeOnCourse` は非表示中のZを更新しない。初島は周回固定配置ではなく初期Z=-300のまま。ヨットと漁船はそれぞれ走行速度係数0.85/0.9と実時間の移動を合わせる。

## 維持するexport

- `atami.js`: `setAtamiWet`, `atamiGroup`, `atamiLamps`, `atamiPalms`, `omiyaPine`, `atamiBuildings`, `atamiSteams`, `castleHill`, `ropewayGondola`, `breakwater`, `atamiYachts`, `hatsushima`, `hatsushimaBeacon`, `atamiIsaribi`, `atamiMoonRoad`, `getAtamiSectionLabel`, `updateAtami`。
- `atamiTerrain.js`: `atamiTerrainGroup`, `surfFoamMat`, `setAtamiWet`, `updateAtamiTerrain`。
- `atamiLandmarks.js`: `atamiLandmarkGroup`, `newAkao`, `moonTerrace`, `bayResort`, `atamiTunnelGroup`, `updateAtamiLandmarks`。
- `atamiSections.js`: `ATAMI_LAP`, `ATAMI_SECTIONS`, `ATAMI_LANDMARK_POS`, `atamiCourse`, `computeAtamiCurvature`。curvature側のimportが街生成を誘発しない構造にする。

## 不具合候補・仕様確認（今回修正しない）

- 現時点で新規に不具合と断定するものはなし。
- `houses` のvisibleを区間に合わせて切り替えないこと、ヨットの退避判定がwrap時だけであること、初島が固定Zであることは既存挙動として保つ。再入場時のリセット追加や退避判定の毎フレーム化はしない。

## ハーネスへの引き継ぎ

初期状態、6区間境界、トンネル1700/1860と街灯の±6、リゾート±48、ヨット再出現、雨の往復（舗装roughness）、ゴンドラの両端停止、月の反射の全視点/ムード、他街との往復を比較したい。月の反射はscene直下なので、街Groupだけでなくscene全体を取得する。画像比較ではフォントも固定し、性能測定は固定時計から分離する。
