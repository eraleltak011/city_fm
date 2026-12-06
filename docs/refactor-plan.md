# リファクタ計画：エリア／建物単位で増やせる構成へ（挙動不変）

> 対象: `main` @ 3f7a742（js 合計 約13,000行・43ファイル）
> 目的: ① 建物・街並み・エリアを「ファイルを1つ足して登録するだけ」で増やせる粒度に分割する
> ② ついでにパフォーマンスを上げる
> 絶対条件: **見た目・挙動・タイミングを一切変えない**（ピクセル単位で一致することを検証して進める）

---

## 0. 現状の診断

### 0-1. 実測（Chromium + SwiftShader, 1280×720, 各エリア切替後2.5秒）

| エリア | 1フレームの描画コール | 三角形 | エリアGroup内メッシュ | うち可視 | 共通（交通車ほか）可視 |
|---|---:|---:|---:|---:|---:|
| お台場 | 974 | 132k | 541 | 373 | 595 |
| 新宿 | 1,631 | 213k | 1,629 | 1,172 | 594 |
| 熱海 | 1,034 | 224k | 633 | 465 | 594 |
| 札幌 | 996 | 184k | 1,423 | 352 | 595 |

- シーン全体のオブジェクト数 **5,846**。非表示の3エリアも毎フレーム `updateMatrixWorld` で走査されている（0.6〜1.2ms/フレーム、全エリア分）。
- **どのエリアでも約600コールは交通車**（18台 × 約33メッシュ）。うちホイールが 4輪 × 材質数 ≒ 16コール/台。
- 新宿は交差点1基76メッシュ・ビル1棟32メッシュ前後が大量に並ぶ。
- 起動〜スタート可能まで約10.6秒（SwiftShader環境、相対比較用）。

### 0-2. 構造上の問題（＝エリア・建物を増やすたびに触る場所）

| 問題 | 該当箇所 | 影響 |
|---|---|---|
| エリア分岐が4か所に散在 | `main.js`（update／区間ラベル／曲率除外）, `curvature.js`, `controls.js`（Group表示・雰囲気・ムード連動）, `config.js`（周回距離） | エリア追加で5ファイル以上を編集 |
| エリア本体が巨大な単一ファイル | `bayshore.js` 1,173行, `shinjuku.js` 1,034行, `atami.js` 983行, `sapporoLandmarks.js` 884行 | 建物1つ追加でも巨大ファイルを編集、衝突しやすい |
| `materials.js` に全エリアの建物マテリアルが同居 | `createOnsenHotelMaterial`, `shinjukuShopMats`, `bayshoreBuildMats` など 873行 | エリア固有の素材がどこにあるか分からない |
| 同一ロジックのコピー | `wrapZ` が bayshore/atami/sapporo に3重複、`bayshoreSections.js` が `makeCourse` と同じ計算を独自実装 | 修正漏れの温床 |
| `controls.js` がUI・入力・エリア切替・ムード・ラジオUIを全部担当 | 682行 | ムードに連動する処理（`setAtamiWet`、新宿の傘、歩道の濡れ）がエリアを直接 import |
| `main.js` のループに HUD・ビート解析・カメラ・全域演出が直書き | 321行 | ループの見通しが悪い |

---

## 1. 挙動を変えないための原則（全フェーズ共通）

このコードには「並べ替えただけで結果が変わる」箇所がある。分割時は以下を守る。

1. **モジュール評価順を固定する**
   建物生成のトップレベルで `Math.random()` を約60か所呼んでいる。ファイル分割で評価順が変わると、乱数の消費順が変わってビルの窓・高さ・配置が別物になる。
   → 旧ファイルを **バレル（index.js）** として残し、新しいサブモジュールを **元のコード順で import** する。サブモジュールの依存関係もトップレベルの順序と矛盾しないようにする。
2. **オブジェクト／マテリアルの生成順を変えない**
   Three.js のレンダーリストは、同じ条件のものを `material.id` と `object.id`（＝生成順）で並べ替える。透明物の重なり順に効くので、生成順を変えない。
3. **曲率シェーダーのパッチは「全エリア生成後に scene を1回 traverse」で行う**
   `applyWorldCurvature` の実行時点でシーンに入っていないものはパッチされない。この前提は崩さない（遅延生成を入れる場合も同様）。
4. **似ているが違う処理は統合しない**
   - 新宿の `wrapZ` は `streetZ` と距離から位置を復元する方式で、他エリアの加算方式とは別物。
   - `placeInShinjuku` は非表示でも `position.z` を更新するが、`placeOnCourse` は更新しない。
   - 新宿の曲率は 120m ブレンド・定数カーブで、`makeCourse` とは別。
   これらは名前を分けて共通化する（例: `wrapLoopZ` / `wrapStreetZ`）。
5. **モジュールに持たせた状態の寿命を保つ**
   各エリアの `currentSectionIndex`（区間進入トースト用）、`lastVisionTime` などはエリアを切り替えても保持されている。分割後もモジュールスコープに置き、生存期間を変えない。
6. **更新するのは表示中のエリアだけ**（現状どおり）。非表示エリアの `wrapZ` は進めない。
7. **既知の不具合も直さない**（別タスクに回す）。例: FPSバッジの `CALLS` はポストプロセス最終パスのコール数しか出ていない。

---

## 2. Phase 0：安全網（検証ハーネス）— 最初に必ずやる

アプリのコードには手を入れず、開発専用の `tools/verify/` を追加する。

- `package.json`（devDependencies: `three@0.170.0`, `postprocessing@6.36.4`, `playwright`）を追加し、CDN（esm.sh / tailwind）へのリクエストを Playwright の `page.route` でローカルの node_modules に差し替える（オフライン・CI でも動く）。
- **決定論モード**（`addInitScript` で注入）:
  - `Math.random` をシード付き PRNG に置き換える
  - `performance.now` / `Date` / `requestAnimationFrame` を固定ステップの手動クロックにする（`THREE.Clock` も追従する）
- **取得するもの**:
  1. **シーングラフのスナップショット**（JSON）: 全オブジェクトについて型・親子関係・位置/回転/スケール（丸め）・visible・ジオメトリの頂点数とハッシュ・マテリアルの主要パラメータと生成順
  2. **スクリーンショット**: 4エリア × 4ムード × 視点3種（highway / aerial / cockpit）× 周回上の数点（区間境界・トンネル内・ランドマーク前）
  3. **性能指標**: 1フレームの描画コール（`info.autoReset=false` で全パスを合算）、三角形、エリア update と `updateMatrixWorld` の所要時間、起動時間
- `npm run verify:baseline` で現 `main` の結果を保存し、`npm run verify` で比較する。リファクタ系の PR は **スナップショット完全一致・スクショのピクセル差0** を合格条件にする。
  パフォーマンス系（Phase 6）は「スクショ差0、スナップショットはメッシュ構成の差分のみ」を合格条件にする。

---

## 3. 目標ディレクトリ構成

```
js/
  main.js                 … エントリー（初期化順の記述のみ）
  bootstrap.js
  core/
    config.js  state.js  graphics.js  curvature.js
    course.js             … makeCourse + 新宿型のアダプタ
    loop.js               … wrapLoopZ / wrapStreetZ / placeOnCourse 系の共通関数
  app/
    loop.js               … animate()（各システムを順に呼ぶだけ）
    cameraRig.js          … highway / aerial / side / cockpit の追従
    hud.js                … 速度・走行モード・LAP・FPS表示
    beat.js               … ラジオ解析 → beatEnergy・EQバー・色収差
    globalFx.js           … 航空障害灯の同調点滅・屋上看板のチェイス
  shared/                 … エリアをまたいで使う部品
    geometry/  merge.js（mergeGeos, addBox…）, vehicle.js, vegetation.js, details.js（旧modelDetails）
    materials/ index.js（バレル）, neon.js（sharedMat, makeHDRNeonMat, beacon, signal, chase）,
               facade.js（paintLitWindow, createFacadeSpecMap）, signs.js, rooftopBillboard.js
    pedestrian.js  tunnelBuilder.js
  systems/
    environment.js  traffic/（index, models, ai）  events.js  radio.js  tunnelFx.js  filters.js
    cockpit/（index, rig, meters, audioVfd, mirror）
  ui/
    controls.js           … initControls（イベント登録だけ）
    location.js           … applyLocation / commitLocation（レジストリ駆動）
    mood.js               … applyMood / applyLocationAtmosphere
    filter.js  camera.js  radioPanel.js  input.js（ドラッグ・キーボード）
  locations/
    registry.js           … LOCATIONS = [bayshore, shinjuku, atami, sapporo]
    bayshore/
      index.js            … エリア定義を export（下記インターフェース）・各部品を元の順で import
      sections.js         … 区間表・ランドマーク位置（makeCourse 化）
      materials.js        … お台場専用の素材（旧 materials.js から移動）
      road/               … viaduct.js, gantries.js, ground.js, loopWall.js（旧 bayshoreRoad）
      fillers/hotels.js   … 沿道ホテル（ループ配置）
      landmarks/          … rainbowBridge.js, tokyoTower.js, fujiTv.js, liberty.js, mecha.js,
                            ferrisWheel.js, monorail.js, boats.js, portTunnel.js,
                            warehouseDisco.js, conventionHall.js, containerTerminal.js
      skyline.js
    shinjuku/   index, sections, materials, street/（sidewalk, intersections, signals, kabukiArch）,
                buildings/（zakkyo.js, officeTower.js）, pedestrians.js, landmarks/（tocho, cocoon,
                vision, godzilla, isetan, hanazono, omoide …）
    atami/      index, sections, materials, terrain/, roadside/（lamps, palms, shops）,
                buildings/（hotels, ryokan, houses）, landmarks/（omiyaPine, castle, ropeway,
                breakwater, hatsushima, newAkao, moonTerrace, bayResort, nishikigauraTunnel）, sea/（yachts, isaribi, moonRoad, steam）
    sapporo/    index, sections, materials, street/（ground, lamps, snowbanks）,
                slots/（office.js, susukino.js, houses.js, park.js …）,
                odori/（illumination, ginkgo）, landmarks/（tvTower, clockTower, snowFestival,
                whiskyNeon, toyohiraBridge, moiwa, akarenga, chimney）
```

`index.html` は `js/bootstrap.js` だけを読むので変更不要。

### 3-1. エリア定義インターフェース（`locations/<key>/index.js`）

```js
export default {
  key: 'atami',
  meta: { icon, short, title, sub, toast, btnClasses },   // 旧 LOCATION_META
  atmosphere: { fog, fogMix, … } | null,                  // 旧 LOCATION_ATMOSPHERE
  lap: 3000,                                              // CONFIG.LAP_DISTANCE_BY_LOCATION から参照
  group,                                                  // ルート Group
  hasWater: true,                                         // commitLocation の waterPlane.visible
  noCurve: [atamiMoonRoad],                               // 曲率シェーダーから除外する物
  computeCurvature(lapDistance),                          // curvature.js の分岐を置き換え
  sectionLabel(),                                         // HUD 用
  update(ctx),                                            // ctx = { dt, elapsed, dz, beatEnergy, now, tunnelP }
  onMood(mood),          // 任意: setAtamiWet, 新宿の傘・歩道の濡れ など
  onEnter(), applyCelestial(mood)  // 任意: 新宿Vision初期化, 熱海の月位置 など
};
```

`main.js` / `controls.js` / `curvature.js` は `LOCATIONS` をループするだけになり、**エリア追加は「フォルダを作って registry に1行足す」＋ `index.html` のボタン**だけで済む。
呼び出し順・引数は現状と完全に同じにする（例: 新宿だけ `beatEnergy, now` を使う → ctx から取り出す。お台場の `waterPlane.visible` トンネル処理は `update` 内に移す）。

### 3-2. 建物／ランドマーク部品の規約

```js
// locations/atami/landmarks/castle.js
export const castleHill = new THREE.Group();   // 生成はトップレベル（評価順を保つため）
export const COURSE_POS = ATAMI_LANDMARK_POS.castle;
export function update(ctx, lapD) { … }         // 動きがあるものだけ
```

- 区間表（`sections.js`）に「この区間ではどの建物スロットを出すか」を持たせる方式（札幌の `sapporoSlots` 方式）を、**各エリアで同じ計算になる場合に限り**共通ヘルパー化する。
- 新しい建物を足す手順を各エリアの `README.md` に5行程度で書く（ファイル作成 → index で import → sections に位置を追加）。

---

## 4. フェーズ計画

各フェーズは独立した PR にし、Phase 0 のハーネスで一致を確認してからマージする。

| # | 内容 | 主な対象 | 規模 | 検証 |
|---|---|---|---|---|
| **0** | 検証ハーネス・ベースライン | `tools/verify/`, `package.json` | 中 | — |
| **1** | **ファイル移動だけ**（中身は変えず import パスのみ更新）: `core/` `shared/` `systems/` `ui/` `locations/<key>/` へ再配置。旧 `bayshoreSections.js` → `locations/bayshore/sections.js` など | 全体 | 小〜中 | 完全一致 |
| **2** | 重複の解消: `wrapZ` ×3 → `core/loop.js` の `wrapLoopZ`（新宿は `wrapStreetZ`）。`bayshore/sections.js` を `makeCourse` に置き換え（blend 90 / minSlope −0.000035 / ahead 720 で同一計算、`wrapLap` などの既存 export は別名で残す）。新宿は `makeCourse` 互換のアダプタで包むだけで、計算式はそのまま | sections, 各エリア | 小 | 完全一致＋曲率を全周1m刻みで数値比較 |
| **3** | **エリアレジストリ導入**: `LOCATION_META` / `LOCATION_ATMOSPHERE` / `LAP_DISTANCE_BY_LOCATION` / 曲率分岐 / update分岐 / ラベル分岐 / ムード連動を各エリアの `index.js` へ。`main.js`・`controls.js`・`curvature.js` の if 連鎖を撤去 | main, controls, curvature, config | 中 | 完全一致（エリア切替・ムード切替を含むシナリオ） |
| **4a** | `main.js` を `app/`（loop, cameraRig, hud, beat, globalFx）に分割 | main.js | 小 | 完全一致 |
| **4b** | `controls.js` を `ui/`（location, mood, filter, camera, radioPanel, input）に分割 | controls.js | 中 | 完全一致＋入力シナリオ（キー L/C/F・ドラッグ・スタート） |
| **4c** | `materials.js` を `shared/materials/*` とエリア別 `materials.js` に分割。**`shared/materials/index.js` が元の順序で全部 import するバレル**として評価順を保つ | materials.js | 中 | 完全一致（乱数順・material.id 順） |
| **5a** | **熱海**を部品単位に分割（地形・沿道・建物・海・ランドマーク）＋README | atami*.js | 中 | 完全一致 |
| **5b** | **札幌**を部品単位に分割（slots の街並み種別ごと・大通・ランドマーク） | sapporo*.js | 大 | 完全一致 |
| **5c** | **新宿**を部品単位に分割（街路・信号・ビル種別・歩行者・ランドマーク） | shinjuku*.js | 大 | 完全一致 |
| **5d** | **お台場**を部品単位に分割（道路形式・フィラー・ランドマーク12種・スカイライン） | bayshore*.js | 大 | 完全一致 |
| **5e** | `traffic.js`（車種モデル / AI / 路面ライトプール）・`cockpit.js`（リグ / メーター / VFD / ミラー）を分割 | traffic, cockpit | 中 | 完全一致 |
| **6** | パフォーマンス（下記、1項目1PR） | — | — | スクショ差0＋性能指標 |
| **7** | `GEMINI.md` のモジュール構成を新構成に合わせて書き直す・エリア／建物追加ガイドを書く | docs | 小 | — |

エリアの分割順は、小さくて構造が素直な熱海から始めて型を固め、最大の新宿・お台場を最後にする。今後手を入れる予定のエリアがあれば、その分割を先にする。

---

## 5. Phase 6：パフォーマンス改善候補（見た目不変のもの）

効果が大きい順。どれも「画面に出るピクセルは同じ」で、変わるのはメッシュの持ち方だけ。

| # | 施策 | 見込み | リスク・注意点 |
|---|---|---|---|
| **P1** | **交通車ホイールの InstancedMesh 化**: 全車のホイールを、ホイールの種類×材質ごとの InstancedMesh にまとめ、毎フレーム車体の行列 × 回転から instanceMatrix を書く | **約200〜290コール削減（全エリア共通、2〜3割）** | 曲率パッチは `USE_INSTANCING` に対応済み。`frustumCulled=false` にする。非表示の車はスケール0にする。ホイールに透明材質がないことを事前に確認する（あれば描画順が変わりうる） |
| **P2** | **新宿の交差点・ビルの静的子メッシュを材質別にマージ**（`batchStaticModelParts` を適用）。信号灯など材質を差し替える部品は `modelArticulated` 扱いで残す | 新宿で数百コール削減（交差点76メッシュ/基・ビル32メッシュ/棟が対象） | 子ごとに表示を切り替えている部品は除外する。部品ごとに確認する |
| **P3** | **非表示エリアの Group をシーンから外す**（`visible=false` に加えて `scene.remove` / `add`）。曲率パッチ・初回コンパイルの後に外す | `updateMatrixWorld` と traverse の対象が 5,846 → 約1,300〜2,800（表示中エリアによる） | `compileAsync` は現状でも表示中のものしかコンパイルしないので、条件は変わらない。並び順は id で決まるので影響しない |
| **P4** | **ホットループの小さな割り当てを除去**: `animate()` 内で毎フレーム作っている `chaseColors` 配列を外へ出し、RGB を事前計算する。新宿の信号は `for…of` を添字ループにし、マテリアル代入はフェーズが変わったときだけ行う | GC スパイクの低減（小） | 結果は同じ値 |
| **P5** | 札幌の建物スロットなど「同じ木・街灯を大量に並べている」ものの InstancedMesh 化（ヤシ・イチョウ・電飾ツリー・街灯） | エリアごとに数十〜百コール | 個体ごとの visible 切替はスケール0で代用。対象ごとに見た目を確認 |
| **P6**（任意） | 起動後のアイドル時間に、他エリアのシェーダーを裏で先行コンパイルする（`compileAsync` に一時的に全エリアを可視化したシーンを渡す） | 初回エリア切替時のカクつき解消 | 見た目は同じだがタイミングが変わる。やるかどうかは要相談 |
| **P7**（任意・要相談） | エリアの遅延生成（初回切替時に構築） | 起動時間の大幅短縮 | 初回切替の待ち時間・乱数の消費順・曲率パッチの時点が変わる。**「挙動不変」の範囲外なので、今回はやらない前提** |

計測はすべて Phase 0 のハーネスで行い、PR に before/after（描画コール・update 時間・起動時間）を載せる。

---

## 6. 作業上の注意

- 1つの PR で「移動」と「中身の変更」を混ぜない（Phase 1 は git の rename 検出が効く形にする）。
- 循環 import に注意する: 現状 `graphics.js` ← 各エリア、`state.js` ← ほぼ全部。`locations/*` から `ui/*` を import しない（ムード連動はエリア側の `onMood` を ui から呼ぶ向きにする）。
- `export let`（`ropewayGondola`, `godzillaBeam` など、後から代入される live binding）は、分割後も定義したモジュールで代入する（再 export しても live binding は保たれる）。
- 分割中に見つけた不具合は直さず、メモして別 PR にする。
