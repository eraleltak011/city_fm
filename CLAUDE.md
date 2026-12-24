# CLAUDE.md — TOKYO // MIDNIGHT CITYPOP 1989

プロジェクトの構成と規約。コードを変えたらここも合わせて直す。

## 1. コア設計ポリシー
- **ES Modules 分割**: 全ロジックを責務ごとに単一責任のモジュールへ分離。街の景観は `js/locations/<街>/` に部品単位で置き、生成順は街の入口 `index.js` の呼び出し列で決める（2.3 参照）。
- **Zero-Allocation ループ**: `requestAnimationFrame` アニメーションループ内での `new` 演算（Vector3, Color, Object等のインスタンス生成）は厳禁。全プロパティは `setRGB` / `position.set` 等でインプレース更新。
- **Draw Call 圧縮（Geometry Merging）**:
  - 同一マテリアルを使用する静的・半静的パーツ（コンクリート構造体、スチール設備、ピロティ柱、バルコニー、マリオン柱、トラス鉄骨等）は、初期化時に `BufferGeometryUtils.mergeGeometries` で結合してメッシュ数を極小化（60FPS維持）。
- **Tone Mapping 設定**: ネオンのHDR発光を活かすため、発光マテリアル（MeshBasicMaterial等）には `toneMapped: false` を指定（BloomはGPU負荷削減のため廃止）。

---

## 2. モジュール構成

### 2.1 アプリ全体
- `index.html`: タイトル（スタート）画面。中身は `js/title/`（`main.js`・`scene.js`・`titleMap.js`・`landmarks.js`・`areas.js`・`audio.js`）と `css/title.css`。エリアを選ぶと `cruise.html?area=<街>` へ移る。背景はタイトル専用のマップ（湾岸の高架と対岸の摩天楼）。右手の海には選んだエリアのランドマークが出て、エリアを替えるとフェードで入れ替わる（`landmarks.js`：お台場は電波塔・観覧車・吊り橋・球体展望台のビル、新宿は都庁・繭のビル、熱海は丘の城・ロープウェイ・灯台、札幌はデジタル時計のテレビ塔・時計台。照らされた外壁は投光器の陰影 `floodMat`。動かない部品は組ごとに材質で結合 `mergeByMaterial`。隠れている街の分も起動時に `prewarmTitleLandmarks` で1回描き、初めての切替で引っかからないようにする）。縦長画面は上下の画角を56〜78°に抑え、足りない分はカメラを右へ振ってランドマーク（正面から右へ31°以内）を入れる（`scene.js` の `onResize`）。左岸のビル街・車・映り込みは走行画面と同じ部品で作る（`titleMap.js`：窓の材質・外壁の凹凸・屋上設備と広告塔・建物の量感・車体モデル・夜景HDRI・実写の路面と壁のテクスチャ・フィルム感）。`js/graphics.js` には依存しない。UI は走行画面の HUD（`css/hud.css`）と同じ見た目（すりガラスのパネル・上縁のネオン・Orbitron・VFD のミント）。エリアのカードの絵は `assets/screens.jpg` の切り出し（`areas.js` の `shot`）。
- `cruise.html`: 走行画面。Tailwind CSS、Three.js ESM（importmap で esm.sh の three@0.170.0）、pmndrs/postprocessing、HTML UI（Safe-Area対応）。`js/bootstrap.js` の `boot()` から起動する。HUD は `css/hud.css`：上に現在地と曲・実速・HUDを隠すボタン、下にドック（エリア切替・カーステレオ・設定ボタン）、ドックから開く設定シート（ドライブ／景色／ラジオのタブ。スマホは下から、幅900px以上は右側）。
- `js/bootstrap.js`: Three.js と街の生成を始める前に、独立した初回ロード画面を一度描画する。
- `js/main.js`: エントリーポイント（`cruise.html` から `bootstrap.js` 経由で読み込む）、メインアニメーションループ、日本規格左車線巡航＆約2秒かけて緩やかにファストレーンへ車線変更・追越するインテリジェント制御（俯瞰モードでは車線変更によるカメラ揺れを排除）。
- `js/cities.js`: 4つの街（お台場・新宿・熱海・札幌）。持つのは表示中の街だけ。表示するときに `ensureCity` で組み立て、エリアを切り替えると前の街は `disposeCity` で捨てる（次に来たら作り直す）。捨てるのは、その街を作る間に作られた形状・材質・テクスチャ（three.js の `id` の範囲で見分ける）と、走行中に付け替える `warmMaterials`・`warmTextures`。共有の材質（`pools.js` など）と、three.js が最初の Sprite で作る全 Sprite 共通の形状は残す。各登録（路面の光・映り込み・窓の明かり・トンネル・曲率の除外 `setCityTeardown`）からも外す。作った直後に `main.js` が `setCitySetup` で登録した処理（建物の量感・曲率シェーダー・曲げない物の除外）を掛け、`sceneSettings.js` が今のムードを合わせ、エリア切替のロード画面の間にシェーダーの用意と下描き（`prewarmObjects`）を済ませる。`cities` には今ある街だけが入るので、ほかの街を直接 `cities.atami` のように参照しない。どの街も `group`・`update(dt, elapsed, dz, beatEnergy, now)` を持つ共通の形で返し、`main.js`・`sceneSettings.js` は `cities[state.location]` を通して扱う（街ごとの if 分岐を書かない）。
- `js/config.js`: コース定数（コース長、日本規格レーン座標：0:走行車線, 1:ファストレーン, 2:対向追越, 3:対向走行、モバイル判定 `isMobileDevice`、MAX_DPR・雨パーティクル最適化）。
- `js/state.js`: アプリケーション状態（巡航速度の初期値60km/h（速度スライダーで30〜240km/h）、初期俯瞰カメラ `aerial`、走行位置、天候、ビートエネルギー等、自車初期レーン0）。
- `js/graphics.js`: Three.js レンダラー、カメラ（PC基準画角56°厳格維持＆スマホ適正広角化）、シーン、PostProcessing 初期化。PCの EffectComposer（色収差・周辺減光・ACES・フィルム感の1パス＋FXAA の1パス）とスマホ用描画経路（`js/rendering/`）を選ぶ窓口で、サイズ変更・画質変更・毎フレーム描画もここを通す。PCも描画が間に合わないときだけ描画倍率を MAX_DPR から 1.0 まで下げる（`quality.js` の `AdaptiveResolution` をスマホと共用、`updateRenderQuality`）。`prewarmObjects` は隠れている物・画面外の物・付け替え用の材質も小さな画面へ1回描き、シェーダーとGPUへの転送をロード中に済ませる（1周目の引っかかり対策）。シーンの行列は自動更新を切り、`updateSceneMatrices` で1フレーム1回・非表示の一番上の物（他の街）を飛ばして更新する（`main.js` が描画の直前に呼ぶ）。環境マップ（`rebuildEnvironment`）：シーン全体は手描きの街。夜はもう1枚、実写の夜景HDRI（`assets/hdri/`、起動時に `loadEnvironmentAssets` で1回だけ読む）をムードの色で染めて手描きの街を加算で重ねた PMREM を作り、`js/reflections.js` に登録した光る材質だけに差す。昼と読み込み失敗時は手描きだけ。
- `js/reflections.js`: 夜景HDRIを映す材質の登録（`useCityReflections(material)`）。車の塗装・ガラス・メッキ、共有の暗いガラス・銀の金属、窓の材質（`applyFacadeMapping`）が登録する。路面・水面は登録しない（ネオンの照りの色を変えないため）。
- `js/rendering/`: スマホ用の描画経路（`mobile.js`：HDRターゲット1枚＋出力処理、`quality.js`：描画倍率の自動調整、`profile.js`：端末判定・比較用URL・画質の保存）。詳しくは `js/rendering/README.md`。
- `js/session.js`: 走行ループ（`CruiseLoop`：画面のrAFに追従し、停止・復帰中は時刻を進めない）と周回位置（`advanceCourse`）。長時間走行でも履歴を溜めない。
- `js/curvature.js`: コースのカーブ（X）と勾配・起伏（Y）の算出と頂点シェーダー曲率変形。起伏は街ごとに道路から横に離れるほど弱められる（`setSlopeFade`。お台場は |x| 30〜200m で弱め、平らな海面の上で沖のビルが浮かないようにする）。
- `js/environment.js`: スカイドーム（シェーダーの空：色の段・地平線の街明かり・下から照らされた夜の雲・ディザでバンディング防止。設定はムードの `skyGlow`・`clouds` 等と街の `skyGlow` 倍率）、星空、レトロサン、反射水面、プロシージャル道路。
- `js/lightSprites.js`: 加算合成の光点スプライト（InstancedBufferGeometry 1枚・描画1回、曲率対応）。遠景の車の光・航空障害灯・道路の反射物で共用。
- `js/surfaceTextures.js`: 実写の表面テクスチャ（`assets/textures/`、ambientCG の CC0）。路面にアスファルトの法線と粗さのむら（`scrollRoadDetail` で路面と一緒に流す）、窓のある壁（`facadeMapping.js` の `facadeMaterials`）にコンクリートの法線と粗さ（ガラスには掛けない）、共有のコンクリートに法線（壁とコンクリートの処理は `js/materials/surfaceDetail.js` の `applyWallDetail`。タイトル画面と共用）。色は手描きのまま。起動時に `loadSurfaceTextures` で1回だけ読む。
- `js/carGlow.js`: 他車の灯火のにじみ（テール・ブレーキ・ウインカー・ヘッドライトの光の玉。lightSprites の描画1回）。位置は車の `userData.glow`（`vehicles.js` が作る）、灯火がカメラを向くときだけ光る。
- `js/farTraffic.js`: 遠くの車の光の流れ（同じ道路の先のテール／ヘッド、街の `farTraffic.roads` で横の道路）。
- `js/farCity.js`: 遠景のビル群（InstancedMesh 1つ・窓はシェーダーで生成）と屋上の赤い航空障害灯の点滅。街の `farSkyline` で配置。
- `js/roadStuds.js`: 道路鋲（キャッツアイ）と街の `roadReflectors` の視線誘導標。自車ライトの届く範囲だけ光る。
- `js/course.js`: セクション制コースの汎用ヘルパー（`makeCourse`：周回距離の正規化・区間判定・区間テーブル駆動の曲率・周回位置固定配置・同種区間の連結）。熱海・札幌が使う。
- `js/tunnelBuilder.js`: 汎用トンネル生成（`createTunnel`：タイル／吹付けコンクリート、坑口、照明、ペースメーカーライト、岩山の坑門）。
- `js/tunnelFx.js`: トンネル走行演出（画面オーバーレイ、ライティング、反響音、振動）。街側が `registerTunnel` で区間を登録する。
- `js/vehicles.js`: 車のモデル（車の下の接地の影は InstancedMesh 1つで `updateSpokes` が毎フレーム更新。他車6車種：セダン、クーペ、タクシー、1BOX、80s高速バス、80s大型トラック。自車 `playerCar` はパールホワイトの80sクーペ）と、灯火・路面ライトプール・ホイールの共有材質。テール・ウインカーのレンズはシェーダーで横リブを付ける（`addLensRibs`）。読み込み時に他車と自車を1回だけ作る。他車の動かない部品は全台まとめて材質ごとに `BatchedMesh` 1つ（`batchTrafficCars`。塗装は白の共有材質＋台ごとのインスタンス色、位置は `updateSpokes` が毎フレーム書く、遠い車の細部は台ごとに隠す）。色を書き換える灯火だけ車ごとのメッシュに残す。
- `js/traffic.js`: 他車と自車の走り。日本規格左側通行、ウインカー合図＋自然な巡航＆自律追越AI。自車はロービーム、ブレーキ灯・ウインカー、加減速のピッチと横加速度のロールをサスペンションのばねで表現（運転席視点では非表示）。車線変更は自車・他車とも「ウインカー先行→平滑化したハンドル目標に臨界減衰ばねで追従」のS字（約2秒）。
- `js/driving.js`: 描画に依存しない追従・車線変更判断（速度はワールド座標のm/s）。
- `js/roadGlow.js`: 路面の光。街灯の光だまりと、濡れた路面に縦へ伸びる映り込み（街灯・信号・新宿の袖看板・他車のテール／ヘッドライト）。部品側が `addRoadLight(obj, x, y, z, color, opts)` で登録し、全光源を InstancedMesh 2つ（描画コール2回）にまとめる。強さ・長さはムードの `roadGlow`（`config.js`）。
- `js/events.js`: ランダムパトロールヘリ（サーチライト）、上空旅客機（点滅灯）、雨・雪パーティクル（花火システムは廃止）。
- `js/driveSound.js`: 走行音（エンジン・路面・風・雨・ウインカーのリレー）。録音は使わず合成。大きさと音色は `driveMix`（速度・天気・視点・トンネル・ラジオから決める純粋な関数）、音の部品は `buildDriveGraph`。最初の操作のあとに鳴り始め、ラジオの間は半分に下げ、画面を隠すと止まる。トンネルの反響は `tunnelFx.js` のまま。確かめは `npm run verify:sound`。
- `js/prefs.js`: 走行画面の設定の保存（画面フィルター・巡航速度・音量・バンド・走行音）。時間帯・天気は街ごとに決まった見せ方があるので残さない。
- `js/radio.js`: リアルFMラジオストリーミング受信、Web Audio API Analyser 連動、イコライザー同期。
- `js/perfMeter.js`: 性能表示（画面左上）。1秒ごとに FPS・平均／最悪のフレーム時間・引っかかり（33ms超）・描画コール・三角形（ルームミラー・後処理を含む1フレームの合計）・GPU の形状とテクスチャの数・JS のメモリ（Chrome のみ）。設定シートのドライブ「性能表示」・P キー・URL の `?fps` で切り替え、初期状態は ON、状態は保存する。タイトル画面（`index.html`）も P キー・`?fps` で同じ表示を出す（保存も共通）。
- `js/filters.js`: 画面フィルターのプリセット一覧（ボタン・ショートカット・描画で共通。`swatch` は設定シートの色見本、`film` はフィルム感の強さ）。
- `js/filmGrain.js`: 80年代のフィルム感（粒子のノイズ・ごく弱い走査線）。PCは後処理の EffectPass のトーンマップの後に `FilmGrainEffect`、スマホは出力シェーダーに同じ GLSL（スマホは粒子のみ）。CSS で走査線を描くフィルター（Tokyo '89・VHS・CRT）は走査線0、OFFは両方0。動きを減らす設定では粒子を止める。
- `js/cockpit.js`: 運転席視点（右ハンドル車内リグ、角丸ハウジングのルームミラー（後方レンダーターゲット）、80sデジタルメーター（棒グラフのタコ・大きな速度・ギア・時計・ODO）、ダッシュのアンビエントライン、ステアリング、カーオーディオVFD、フロントガラスのシェードバンド＆雨粒）。カメラの子としてNDCレイアウトし、PC横長・スマホ縦長の両方に対応（縦長は画面下を HUD のドックが覆うので車内オーディオを置かない）。視野角 `cockpitFov` は景色の見え方を決めるので変えない。
- `js/districtGrade.js`: 区間の演出。区間に入ったときの大きなタイトル（英字の区間名＋日本語名）と、区間ごとの空気の色（霧・キーライトへ少しだけ混ぜる。基準は `applyLocationAtmosphere` の最後に `captureGradeBase` で記録）。
- `js/locations/variety.js`: 沿道の「繰り返し崩し」の共通処理（輪の何回目か `passIndex`、乱数なしの `hash01`）。
- `js/locations/streetLife.js`: 歩道ぞいの地上の明かり（光る自販機・店先の木の立て看板・歩道の光だまり）。街が列（x・向き・`allow(lapD)`・立て看板を置く区間 `boards(lapD)`）を渡して `buildStreetLife` / `updateStreetLife` で使う。立て看板は熱海の街なかと思い出横丁の店先だけ（車道ぎわのネオンの置き看板はやめた）。
- `js/sceneSettings.js`: ムード・画面フィルター・エリアの切替（`applyMood`・`applyFilter`・`applyLocation`）。エリアごとの空気感（霧・海・ライトの色）とエリア切替のロード演出もここ。
- `js/controls.js`: UIのイベント登録。設定シートの開閉とタブ、時間帯・フィルターのボタン生成（`MOODS`・`FILTER_CONFIG` から）、Zenモード時のボタン完全不活性化、視点ドラッグ時の誤タップ防止 `dragging-camera`（`.hud-ui` 上ではドラッグを始めない）、速度スライダー、エリア切替、性能表示の切替、キーボード操作。

### 2.2 共有の材質・モデル部品
- `js/materials.js`: 共有の材質・テクスチャの窓口（読み込み時に共有インスタンスを1回だけ作る）。中身は `js/materials/`（`README.md` あり）。
  - `pools.js`: 共有インスタンス（`sharedMat`, `aviationBeaconMat`, 沿道ビルの窓材質, `signalMats`, `rooftopChaseMats`, 屋上広告材質）を元の順に1回だけ生成。窓材質のテクスチャは材質ごとの固定シード（`seededRandom`）で描き、`Math.random` は消費しない。
  - `geometry.js`: ジオメトリ結合ユーティリティ（`mergeGeos`, `addBoxToGeoList`, `addCylinderToGeoList`）。
  - `surfaces.js`・`neon.js`・`signs.js`・`facade.js`: 表面テクスチャ、HDRネオン材質、ネオン看板・標識テクスチャ、ビル窓の共通補助（窓の明かりの点け消し `enableWindowLife` / `updateWindowLife` を含む）。
  - `signModels.js`: 看板のモデル（板1枚の代わりに組み立てる立体の看板）。内照の箱＋アルミ枠と庇 `lightbox`・暗い箱に2本のネオン管 `neon`・電球で縁取った電飾 `marquee`・文字ごとの箱を背骨に積む `stacked`・上から照らすグースネックの投光器付き `gooseneck`（横長）。絵は `createSignTexture` のまま、側面は絵の縁や地の画素を UV で引く。部品は `createSignParts` に溜めて `flushSignParts` で材質ごとに1つへ結合。新宿の雑居ビル（袖看板・屋上の大看板・鉄塔の看板）とすすきの（壁の看板・袖看板）が使う。
  - `facades/`: お台場のホテル・熱海の温泉ホテル・新宿の雑居ビル・西新宿のオフィスの窓材質。
  - `facadeMapping.js`: 窓テクスチャの**実寸貼り**（`applyFacadeMapping`）。オフィス・ホテル・温泉ホテルの材質は、箱の面ごとに1枚引き伸ばすのではなく、1タイル＝8柱間×12階を実寸で繰り返す（横は物体座標、高さはワールドの y）。ガラスの画素には**窓の奥の部屋**（インテリアマッピング：1柱間×1階を奥行きのある箱とみなし、天井の照明列・奥の壁の机・横の壁・床で明るさを変える）を掛ける。ガラスは metalnessMap の B で見分け、部屋が画面で小さいときは効かせない。`interior: false` で外せる。窓の格子にそろえた凹凸は `modelDetails.js` の `facadeGrid` / `addFacadeRelief2` で置く。
  - `massShade.js`: 建物の量感（のっぺり対策）。街のグループの Standard/Physical 材質の立った面だけに、接地の暗がり・高さのグラデーション（昼は上ほど明るく、夜は上ほど暗く）・夜の低層への照り返し（ムードの色）・夜の光の扇（街灯・看板が道路側の壁に落とす扇形の光だまり。ガラス・金属には乗せない）・道路を向かない壁を夜は少し沈める・縦の汚れ筋・建物ごとの色味のずれを掛ける。`main.js` が曲率より先に `applyMassShadeTo` を呼び、ムードは `setMassShadeMood`。窓は増やさない。
  - `fogScale.js`: 霧の効きを材質ごとに弱める（`applyFogScale(material, { value })`）。遠景のランドマーク（新宿の超高層・お台場の吊り橋の遠景）用。
  - `rooftopAds.js`: 80s大型ルーフトップ広告看板（テクスチャ・文言と配色・`buildRooftopBillboard`）。
- `js/modelDetails.js`: 景観・人物・他車用の共有形状と材質（`roundedBox`, `modelMats`, `addFacadeRelief`、屋上の輪郭を崩す室外機・アンテナ `addRooftopSilhouette` 等）。初期化時に生成し、走行中には生成しない。
- `js/pedestrianModels.js`・`js/vegetationGeometry.js`: 歩行者（6つの型：スーツ・トレンチコート・OL・80sカジュアル・ボディコン・学ラン。服・髪型・持ち物を型で作り分け）・樹木の形状。
- `js/vehicleParts.js`: 乗用車4車種（セダン・クーペ・タクシー・1BOX）の車体形状。側面輪郭の押し出しボディ＋絞り込んだキャビン＋灯火類を部位ごとのジオメトリ配列で返す（材質は持たない）。他車・自車と駐車車両（`addParkedCar`）で共用。

### 2.3 街（`js/locations/<街>/`）
街ごとの景観は `js/locations/<街>/` にまとめ、各フォルダの `README.md` に構成と、建物・ランドマークの足し方を書いている。

- **街の入口（`index.js`）**: `create<街>()` を export し、`js/cities.js` がその街を初めて表示するときに1回だけ呼ぶ。中の `build<街>()` の呼び出し列がそのまま生成順（Object3D・材質・テクスチャの `id` 順、乱数の消費順）。区間ランドマーク・地形など街本体より先に作る部品も、ここで先に組み立てる。毎フレーム更新も、決まった順に部品の `update…` を呼ぶ。
- **街の窓口の形**: `group`・`update(...)` は必須。必要な街だけ `sectionKey(lapD)`（区間ごとの空気の色）・夜景の設定 `skyGlow`・`farSkyline`・`farTraffic`・`roadReflectors`・`pedestrians`（雨で傘を開く）・`applyMood(mood)`（濡れた路面など）・`leave()`（ほかの街へ切替）・`noCurveMeshes`（曲率の対象外）を持つ。一覧は `js/cities.js` の先頭。
- **部品ファイル**: 読み込み時には何も生成しない（`new THREE.…`・`Math.random()` は関数の中だけ）。`build…(ctx)` で作って戻り値で返し、`update…(parts, …)` で動かす。親 Group は `ctx.group` で受け取る。共有の材質・関数（`js/materials.js` など）は ctx 経由でなく直接 import する。
- **区間定義（`js/<街>Sections.js`）**: コース区間・曲率・ランドマークの周回位置。`curvature.js` も参照するため、ここから街の生成処理を import しない。

| 街 | フォルダ | 区間定義 | 主な中身 |
| --- | --- | --- | --- |
| 湾岸お台場（1周4,200m） | `js/locations/bayshore/` | `bayshoreSections.js` | 高架・ガントリー・モノレール・湾岸ホテル、レインボーブリッジ・フジテレビ・自由の女神・メカスタチュー・大観覧車・東京タワー、屋形船・クルーズ船、区間ランドマーク（東京港トンネル・倉庫ディスコ・コンベンションホール・コンテナターミナル）、道路形式の構造（地上区間・芝浦ループ・低空進入機）、対岸スカイライン（曲率の除外対象） |
| 新宿（1周4,800m） | `js/locations/shinjuku/` | `shinjukuSections.js` | 街区歩道・交差点（信号・郵便ポスト・電話ボックス）、歩行者、雑居ビル／オフィスビル、区間景観（西新宿・中央公園・南口・大ガード・伊勢丹・花園神社・思い出横丁）、歌舞伎町アーチ・ゴジラ広場・3Dビジョン・都庁とコクーン |
| 熱海（1周3,000m） | `js/locations/atami/` | `atamiSections.js` | 盛土・山肌・街灯・ヤシ並木、土産物屋・温泉ホテル、湯けむり、お宮の松・城とロープウェイ・防波堤灯台、ヨット・初島・漁火・月の反射、区間ランドマーク（ニューアカオ・ムーンテラス・ツインリゾート・錦ヶ浦トンネル）、海側地形（護岸・砂浜・断崖・消波ブロック） |
| 札幌（1周3,200m） | `js/locations/sapporo/` | `sapporoSections.js` | 雪の地盤・排雪の雪山・二灯式街灯、オフィス／すすきの雑居ビル／雪国住宅のスロット、ホワイトイルミネーション・イチョウ並木、ランドマーク（テレビ塔の時計・時計台・雪像・すすきの角・豊平橋・藻岩山・赤れんが庁舎・煙突） |

街ごとに周回配置・ループ方式が異なる（例: 新宿の `placeInShinjuku` は非表示中も位置を書き換え、`makeCourse`・お台場の `placeOnCourse` は表示中だけ書き換える）。似た関数でも共通実装へ置き換えない。詳しくは各街の `README.md`。

### 2.4 外部アセット（`assets/`）
- 使うのは CC0 のものだけ（クレジット表記は不要だが、出典は `assets/CREDITS.md` に書く）。
- 読み込みは起動時に1回だけ（`main.js` の `prepareRendering` で待つ）。読めなくても手続き生成のままで動くようにする。

### 2.5 開発ツール
- `tools/verify/`: 挙動不変チェック（検証ハーネス）。基準コミットと作業ツリーを同じ乱数・時刻・操作列で動かし、画像とシーンの状態（生成順の `id` を含む）を比べる。`npm run verify -- --base <基準>`（基準コミットからは index.html・cruise.html・js・css・assets を取り出す）。使い方は `tools/verify/README.md`。
- 検証ハーネスは生成順（`id`）まで比べる。構成を変えて生成順だけがずれた場合は、レポートの「生成順のずれ」と画像の差が0であることを確かめる。
- CI（`.github/workflows/`）: `checks.yml` が push・PR ごとに構文チェック・`verify:mobile`・`verify:session`、`verify.yml` が PR で街ごとに並列の検証（`--lenient`：画像の微差と、作る順番だけのずれは許す。ローカルの `npm run verify` は厳密なまま）。
- `npm run verify:mobile`（スマホ描画経路）・`npm run verify:session`（長時間走行）: 代替レンダラーで動く単体の検証。
- `npm run perf`（`tools/perf/`）: 実機の GPU（Google Chrome を画面ありで起動）で走行画面を動かし、街ごとのフレームレート（平均・p99・最悪・引っかかり）、エリア切替の時間、切替を繰り返したときのメモリ（JS・GPU の形状とテクスチャ・シェーダー数）、ロード画面が閉じた後に作られたシェーダーの数を測る。2周目以降に同じ街へ戻って GPU の形状・テクスチャが増えていたら漏れとして終了コード 1（街を足したら回す）。時刻・乱数は固定しない。使い方は `tools/perf/README.md`。
- 決めたこと・やめたことの理由は `docs/changelog.md`（要点のみ。詳しい経緯は git の履歴）。
