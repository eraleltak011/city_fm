# 熱海の景観を編集する

## 配置と役割

| ファイル | 内容 |
| --- | --- |
| `index.js` | 街の組み立て順・更新順・区間別の表示/退避判定 |
| `materials.js` | 既存の熱海本体にあった専用材質。共有の `js/materials.js` は変更しない |
| `daylight.js` | 昼の自然色・ホテル外壁の調整と、夜の材質値の復元 |
| `hillside.js` | 山側の断面と高さ補間 |
| `ground.js` | 盛土・右歩道・山肌・ガードレール・既存の地形/ランドマークGroupの追加 |
| `streets.js` | ナトリウム街灯・区間別の案内標識 |
| `palms.js` | ヤシ並木と足元のアップライト |
| `buildings/shops.js` | 土産物屋・暖簾・提灯・格子・瓦屋根 |
| `buildings/hotels.js` | 温泉ホテル・バルコニー・車寄せ・一部の瓦屋根 |
| `buildings/ryokan.js` | 軒・格子・車寄せを持つ沿道旅館 |
| `mobileLod.js` | スマホの遠景で沿道建物の看板などを省略 |
| `buildings/slots.js` | 沿道の店舗/ホテル → 斜面ホテル → 民家クラスターの生成 |
| `shoreLife.js` | 港の釣り小屋・桟橋・小舟と、湯屋・木桶の看板 |
| `steam.js` | 湯けむりTexture・個別材質のpuff・噴気口 |
| `landmarks/index.js` | 区間ランドマークの組み立て・配置・アニメーション |
| `landmarks/common.js` | 区間ランドマークGroup・専用材質・看板/結合の補助 |
| `landmarks/newAkao.js` | ニューアカオ風ホテルと道路側の駐車場 |
| `landmarks/moonTerrace.js` | 親水公園・三日月・愛の鐘 |
| `landmarks/bayResort.js` | ツインリゾート・スカイブリッジ・屋上装飾 |
| `landmarks/nishikigauraTunnel.js` | 既存のトンネル生成器の呼び出しと登録 |
| `landmarks/omiyaPine.js`, `castle.js`, `breakwater.js` | お宮の松、城とロープウェイ、防波堤と灯台 |
| `sea/yachts.js`, `hatsushima.js`, `isaribi.js` | ヨット、初島、漁火 |
| `sea/moonRoad.js` | 海面の月の反射。scene直下・曲率除外対象 |
| `terrain/index.js` | 海側地形の組み立て・周回配置 |
| `terrain/common.js` | 海側地形Group・専用材質・舗装生成・雨の濡れ制御・断面生成補助 |
| `terrain/surfaces.js` | 砂浜と法枠のTexture/材質 |
| `terrain/promenade.js`, `beach.js`, `cliff.js`, `coast.js` | 護岸、砂浜、断崖、消波ブロックのrun生成 |

`js/cities.js` がその街を初めて表示するときに `createAtami()` を1回だけ呼ぶ（起動時は最初の街だけ作る）。`index.js` の `buildAtami()` は 海側の地形（`terrain/`）→ 区間ランドマーク（`landmarks/`）→ 街本体 の順に組み立てる（地形・区間ランドマークは街本体のGroupより先に生成する）。

コース区間と周回位置は引き続き `js/atamiSections.js` に置く。`curvature.js` からも参照されるため、区間定義から街の生成処理をimportしない。

## 建物・ランドマークを追加する手順

1. 適切なフォルダに `build…(ctx)` を定義する。トップレベルではThree.jsのオブジェクト・材質・テクスチャを生成せず、乱数も呼ばない。共有の材質・関数（`js/materials.js`・`js/modelDetails.js`・`js/atamiSections.js` など）は直接 import し、熱海の中で作った材質やGroupはctxで受け取る。
2. 配置位置を `js/atamiSections.js` へ定義し、該当するindexで周回配置と退避範囲を登録する。沿道の繰り返し配置は `buildings/slots.js` を編集する。
3. 該当するindexの組み立て列にbuild呼び出しを追加し、結果を保持する。アニメーションを登録するときも既存の更新順を並べ替えない。
4. 新機能や形状変更と、ファイル分割は別変更にする。分割中は既存の材質共有・生成順・計算式を維持する。
5. 最新の統合先を取り込み、`npm run verify -- --base origin/refactor/integration` で全街を比較する。画像・状態・IDの完全一致を確認してから、共同作業手順に従って統合する。

## 維持する性質

昼の専用色は各材質の `userData.daylight = { color, emissiveIntensity? }` に定義する。街の生成完了時に `buildAtamiDaylight` が対象を集め、ムード切り替え時だけ更新する。夜の元値を保存しているので、昼夜の往復で色を累積させない。月の反射は昼に弱い日光のきらめきとして使う。

昼はコバルトブルーの空、シアンからターコイズの海、クリームホワイトの建築と砂浜、濃い緑のヤシを基調とする。青みのある陰影と白い日差しを組み合わせ、霧と周辺減光を抑えて夏のシティポップらしい明快な色面を出す。

- 沿道16棟は店・旅館・ホテルを混ぜて生成する。種類別にまとめない。その後に斜面ホテル9棟、民家クラスター24個を生成する。
- 地形の生成順は護岸 → 砂浜 → 断崖 → 消波ブロック。内部の材質・一時オブジェクト・インスタンス行列の生成順も保つ。
- `setAtamiWet` は地形の舗装材質を変更する。`createAtami()` の `applyMood` から呼ばれる。
- `atamiMoonRoad` は街Groupへ入れずscene直下に置く。`main.js` が `cities.atami.moonRoad` を曲率適用から除外し、`sceneSettings.js` がvisibleを制御する。
- トンネルは既存 `createTunnel` を使い、`registerTunnel` を元と同じタイミングで1回呼ぶ。共有の生成器や演出は変更しない。
- ループ物はZ加算方式。再入場でZ・標識・前回区間・船のvisibleをリセットしない。
- ヨットの退避判定は再出現時だけ行う。初島は周回配置へ変更しない。湯けむりの非表示中の更新分岐も維持する。
- 分割中の不具合候補は `collab/refactor-board` の `docs/collab/notes/atami.md` に記録し、その場では修正しない。

熱海への入場時はサンセットを初期選択する（入場後の手動変更は可能）。夕景は熱海専用の空、太陽、海と環境反射を使い、他エリアへの移動時に復元する。
