# 札幌：分割前の生成順・更新順メモ

調査: 2026-12-07 Codex。ソース基準 `main @ 3f7a742`。計画書は `claude/atami-map-addition-tf6fpb @ 984da65` の `docs/city-refactor-plan.md`。

状態: 事前調査完了。ハーネス完成・共通基準への取り込み前なので、分割には未着手。記載の行番号は基準コミットのもの。静的なコード読解による記録で、ブラウザによる同一性検証は未実施。

## 担当と変更範囲

- Codex担当。予定ブランチ `codex/refactor-sapporo` はハーネス入りの `main` から作る。
- 対象は `js/sapporo.js`・`js/sapporoLandmarks.js`・`js/sapporoSections.js` と `js/locations/sapporo/`。各街のREADMEは後者に置く。
- 共有ファイル、`main.js`、`controls.js` は変更しない。既存3ファイルのexportは互換窓口で維持する。

## モジュール間の順序

`sapporo.js` の本体より先に、依存する `sapporoLandmarks.js` の本体が評価される。ランドマーク側は `sapporoSections.js` のコースと位置定義を使う。

```text
既存の依存モジュールの評価（共有材質・graphics・state・sections等）
  → sapporoLandmarks.js の全生成
  → sapporo.js のルートGroup・街並み生成
```

これは札幌内の順序を示す。全アプリの依存グラフ上の評価順はハーネスで比較し、共有依存を新しい場所から早期importして動かさない。

`sapporoLandmarkGroup` は街本体のルートGroupより先に作られるが、親への追加は `sapporo.js:31`。オブジェクトの生成順と親への追加順を別々に保つ。

## `sapporoLandmarks.js` の生成順

以下を将来の `build…(ctx)` の呼び出し列の基準にする。部品ファイルの読み込み時には生成しない。各ブロック内の材質・テクスチャ・一時Vector等も、元の位置で生成する。

| 順 | 行 | 生成するもの・順序 |
| --- | --- | --- |
| 1 | 24–36 | `sapporoLandmarkGroup` → 梁生成用 `_up` Vector3 |
| 2 | 61–76 | `snowMat` → `sculptMat` → `towerOrangeMat` → `towerWhiteMat` → `woodWhiteMat` → `redRoofMat` → `brickMat` → `slateMat` → `concMat` → `darkMat` → `warmWinMat` → `uplightMat` → `arcLampMat` → `slopeLightMat` → `waterMat` |
| 3 | 87–202 | 時計Canvas → `clockTex` → テレビ塔Group。主脚・ブレース → 展望台 → 展望台枠 → 雪 → アンテナ → 障害灯 → 電飾 → 時計描画 `21:00` → 時計材質・枠・2面 → 足元ライトの順。最後にランドマークGroupへ追加 |
| 4 | 208–294 | 時計台Group。本体・屋根・窓 → 雪 → 文字盤Canvas/材質/4面 → 柵 → アップライト → 銘板。最後に親へ追加 |
| 5 | 300–327 | 雪の城Groupと構造・雪像。最後に親へ追加 |
| 6 | 330–362 | だるまGroupと顔・帽子・マフラー。最後に親へ追加 |
| 7 | 365–401 | 滑り台Groupと階段・手すり・看板。最後に親へ追加 |
| 8 | 407–506 | ウイスキー看板Canvas/Texture → 看板材質 → 気温Canvas/Texture → すすきのGroup。躯体 → 看板2面 → 窓帯 → 気温描画 `-8°C  21:00` → 表示板 → ネオン → 雪。最後に親へ追加 |
| 9 | 513–641 | 豊平川Group。雪の川岸 → 盛土 → 川面 → 流氷・中州 → 床版/歩道/橋脚 → 高欄の雪 → アーチ → アーチ灯 → アーチ雪 → 銘板 → 遠方の橋の灯り（専用発光材質はこの位置で生成）。最後に親へ追加 |
| 10 | 645–685 | 藻岩山Group。山の材質/メッシュ → ゲレンデ → ナイター灯 → アンテナ → 障害灯。最後に親へ追加 |
| 11 | 691–819 | 赤れんがファサードCanvas/Texture → 専用材質 → 庁舎Groupと本館/翼/中央部/屋根/八角ドーム/装飾/前庭。最後に親へ追加 |
| 12 | 823–842 | 赤れんが煙突Group。煙突・装飾・障害灯。最後に親へ追加 |

ランドマークGroup直下の子の順は `tvTower → clockTower → snowCastle → snowDaruma → snowSlide → whiskyCorner → toyohiraRiver → moiwa → akarenga → brickChimney`。周回位置順に並べ替えない。

## `sapporo.js` の生成順

| 順 | 行 | 生成するもの・順序 |
| --- | --- | --- |
| 1 | 28–31 | `sapporoGroup`、`visible=false`、sceneへ追加、既存ランドマークGroupを最初の子にする |
| 2 | 39–76 | 札幌用PRNGのseed=1989。材質は `groundMat → walkMat → curbMat → trunkMat → houseWallMats[0..2] → darkConc → warmWinMat → lobbyGlassMat → lampMat → sodiumLampMat → illumWarmMat → illumBlueMat → illumPinkMat → officeFacades[0..3] → neonFacades[0..2]` |
| 3 | 82–142 | 地盤runを区間順に生成。現状 `[0,1700)` と `[2060,3200)` の2つ。runごとに地面 → 歩道 → 縁石 → 雪。雪は左側を全生成してから右側。PRNGをここで消費 |
| 4 | 147–199 | 区間順×2枚の案内Texture（12枚）→ 街灯13基をi昇順。各基の左右灯 → 条件付き標識 → 結合steel → 結合雪capの順 |
| 5 | 204–210 | オフィス用看板Texture 8枚 |
| 6 | 264–280 | すすきの横看板Texture 12枚 → 縦看板Texture 12枚 → 横看板材質12個 → 縦看板材質12個。共通ネオン材質は参照するだけ |
| 7 | 381–398 | スロット32個。左側i=0..15、次に右側i=0..15。各スロットGroup → office → neon → house → 左側だけpark。全variantを非表示で順に追加し、最後にスロットを街Groupへ追加 |
| 8 | 429–436 | 電飾ツリー18本をi昇順。幹/枝 → 電飾粒。各木70粒×2回の札幌用PRNG呼び出し |
| 9 | 439–461 | 電飾アーチ4基。電飾粒 → steelの順 |
| 10 | 488–498 | イチョウ40本。左側i=0..19、次に右側i=0..19。幹/枝 → 雪の順 |

スロットの種類ごとに一括生成する形へ変えない。`park` は `createOffice(i+3,-1)` を実行してからXを変えるので、オフィス生成時の看板・障害灯も作られる。スロット全体の初期 `current=null` と各variantの `visible=false` を維持する。

## 乱数・状態・共有参照

- 札幌本体のseed=1989のPRNGは、地盤の雪 → 電飾ツリーの順で同じストリームを使う。部品ごとにseedをリセットしない。
- 川の流氷は別のローカルPRNG（seed=7）。60個を作る。このPRNGと札幌本体のPRNGを統合しない。
- `officeFacades`・`neonFacades` は共有ファイルのTexture生成器を使い、内部で `Math.random()` を消費する。Three.js自身のUUID等による乱数消費も含め、ハーネスで順序を比較する。
- `snowMat` はランドマーク側で先に生成し、街路・住宅・並木へ同じ参照を渡す。雪像の `sculptMat` は3つの雪像で共有する。
- `clockCanvas/clockTex`・`tempCanvas/tempTex`・`clockTimer=0`・`lastClockText=''` は再入場で再生成・初期化しない。時計2面は同じ材質を参照する。
- `currentSectionIndex=-1`、街灯の `signSection=-1`、スロットの `current`、ループ物のZは街の切り替えでも保持する。
- `wrapZ` はZ加算後、上限を超えたらspanを1回だけ引く。距離復元方式やwhileへの変更はしない。

## 更新順と配置

`updateSapporo` (`508–589`) の順序:

1. 地盤run配置（behind=`len+60`）。
2. `updateSapporoLandmarks`。
3. 街灯Z更新（span=13×38=494、上限42）→ 標識差し替え。
4. スロットZ更新（span=480、上限60）→ 左右の街並み・退避判定 → variant切り替え。
5. 電飾ツリーZ更新・可視判定 → 電飾アーチZ更新・可視判定 → warm/blue材質の色更新。
6. イチョウZ更新・可視判定（並木類のspan=480、上限46）。
7. 区間進入通知。初回は通知せず、以降は開始済みかつ札幌のときだけ表示。

ランドマーク更新は全配置 → 雪像の共有発光色 → 時計タイマーの順。時計は1秒ごとに確認し、テレビ塔かすすきのがvisibleのとき、分が変わった場合だけ両方のCanvasを描画する。非表示のフレームでもタイマーの減算・リセットがあるので、その分岐位置を変えない。

| 対象 | 周回位置 | behind |
| --- | ---: | ---: |
| テレビ塔 | 640 | 90 |
| 時計台 | 360 | 60 |
| 雪の城 | 800 | 60 |
| だるま | 930 | 50 |
| 滑り台 | 1050 | 50 |
| すすきの | 1210 | 60 |
| 豊平川Group | **1700（区間始点）** | 420（区間長360+60） |
| 藻岩山 | 1900 | 300 |
| 赤れんが庁舎 | 2330 | 90 |
| 煙突 | 2900 | 60 |

豊平橋は川Group内の始点+60〜+300（周回1760〜2000）。川Groupを橋の始点に置き直さない。配置は既存 `sapporoCourse.placeOnCourse` をそのまま使い、非表示時のZ非更新も維持する。

退避条件:

- 建物: 右の時計台±30/庁舎±80、左のすすきの±22、スロット位置±16のどちらかが地盤なしなら非表示種別。
- 電飾ツリー: 左がparkの区間、テレビ塔から>22/城>34/だるま>22/滑り台>26。
- 電飾アーチ: 左がparkの区間、テレビ塔から>20/城>34/だるま>30/滑り台>26。
- イチョウ: 区間のginkgoがtrue、ただし右側の庁舎±40は空ける。

## 維持するexport

- `sapporo.js`: `sapporoGroup`, `sapporoLamps`, `sapporoSlots`, `sapporoIllumTrees`, `sapporoIllumArches`, `sapporoGinkgos`, `getSapporoSectionLabel`, `updateSapporo`。
- `sapporoLandmarks.js`: `sapporoLandmarkGroup`, `snowMat`, `tvTower`, `clockTower`, `snowCastle`, `snowDaruma`, `snowSlide`, `whiskyCorner`, `toyohiraRiver`, `moiwa`, `akarenga`, `brickChimney`, `updateSapporoLandmarks`。
- `sapporoSections.js`: `SAPPORO_LAP`, `SAPPORO_SECTIONS`, `SAPPORO_LANDMARK_POS`, `sapporoCourse`, `computeSapporoCurvature`。curvature側のimportが街生成を誘発しない構造にする。

## 不具合候補・仕様確認（今回修正しない）

- `sapporo.js:286`: すすきのビル高さが `15 + ((i * 5) % 5) * 4` なので、整数iでは常に15。変化を意図した式の可能性があるが、現在の形状をそのまま保つ。
- その他は静的調査時点で不具合と断定しない。既存の回転・材質・初期visibleを「ついでに」調整しない。

## ハーネスへの引き継ぎ

札幌の初期状態、6区間境界、川岸±16、ランドマークの前後可視境界、時計の初回更新/分の切替/非表示から再表示、他街との往復を比較したい。時計はタイムゾーンも同条件にする。画像比較はGoogle Fontsの固定・読込完了も必要。固定時計の同一性検証と、実時間を使う性能測定は分ける。
