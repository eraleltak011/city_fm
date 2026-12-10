# 札幌の景観を編集する

## 配置と役割

| ファイル | 内容 |
| --- | --- |
| `index.js` | 街の組み立て順・更新順・スロットの表示/退避判定 |
| `materials.js` | 既存の札幌本体にあった専用材質の生成。共有の `js/materials.js` は変更しない |
| `ground.js` | 地盤・歩道・縁石・排雪の雪山 |
| `streets.js` | 二灯式街灯・区間別の案内標識 |
| `buildings/office.js` | オフィスと公園越しの遠景用ビルの生成関数 |
| `buildings/susukino.js` | すすきの雑居ビル・横看板・縦看板 |
| `buildings/houses.js` | 雪国の住宅群 |
| `buildings/slots.js` | 左右16スロットの生成。各スロット内でoffice→neon→house→左側だけparkの順 |
| `illumination.js` | 大通公園の電飾ツリー・アーチ |
| `ginkgo.js` | 雪のイチョウ並木 |
| `landmarks/index.js` | ランドマークの組み立て順・配置・雪像の色・時計の更新 |
| `landmarks/common.js` | ランドマークGroup・専用材質・梁やアップライトの生成補助 |
| `landmarks/*.js` | テレビ塔・時計台・雪像・すすきの角・豊平川・藻岩山・庁舎・煙突 |

`js/cities.js` がその街を初めて表示するときに `createSapporo()` を1回だけ呼ぶ（起動時は最初の街だけ作る）。`index.js` の `buildSapporo()` は 区間ランドマーク（`landmarks/`。雪の材質 `snowMat` もここで作る）→ 札幌本体 の順に組み立てる。

コース区間と周回位置は引き続き `js/sapporoSections.js` に置く。`curvature.js` が参照するため、このデータ定義から街の生成処理をimportしない。

## 建物・ランドマークを追加する手順

1. `buildings/` または `landmarks/` に `build…(ctx)` を定義する。部品ファイルのトップレベルではThree.jsのオブジェクト・材質・テクスチャを生成せず、乱数も呼ばない。共有の材質・関数（`js/materials.js`・`js/sapporoSections.js` など）は直接 import し、札幌の中で作った材質やGroupはctxから受け取る。
2. 周回固定のものは `js/sapporoSections.js` に位置を定義し、該当するindexで配置・退避範囲を登録する。スロットの新しい種類は `buildings/slots.js` と区間のleft/rightを対応させる。
3. 該当するindexにbuild呼び出しを追加し、結果を保持する。専用アニメーションがあれば部品に定義し、indexから呼ぶ。既存の生成・更新呼び出しを並べ替えない。
4. 追加機能とリファクタは別変更にする。分割だけの変更では新しいモデルや追加のThree.jsインスタンスを作らない。
5. 最新の統合先を取り込み、`npm run verify -- --base origin/refactor/integration` で全体を比較する。画像・状態・IDが一致した場合だけ、共同作業手順に従って統合する。

## 維持する性質

- 札幌のループ物はZ加算方式。再入場時にZを復元したりリセットしたりしない。
- スロットは全種類を最初に作り、区間に応じてvisibleだけを切り替える。種類ごとに一括生成し直さない。
- 街本体のseed=1989のPRNGは地盤から電飾ツリーまで共有する。豊平川の流氷用seed=7とは別に保つ。
- `snowMat` はランドマーク側で先に生成し、街路・住宅・並木でも同じインスタンスを使う。
- 豊平川Groupは1700mの区間始点に置く。橋の始点1760mへ置き換えない。
- 時計のタイマー・前回表示時刻、区間通知の前回区間、標識とスロットの状態は、街を切り替えても保持する。
- 既知の不具合候補や仕様上の注意は `collab/refactor-board` の `docs/collab/notes/sapporo.md` に記録する。分割中には修正しない。
