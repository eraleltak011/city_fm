# リファクタ共同作業の置き場

`docs/city-refactor-plan.md` の計画を、2人（人間側と Claude 側）で分担して進めるための連絡場所。
このフォルダは **`collab/refactor-board` ブランチでだけ更新する**。作業ブランチには持ち込まない。

## ファイル

| ファイル | 用途 | 書き方 |
| --- | --- | --- |
| `board.md` | 担当・状態・ブランチの一覧 | 自分の行だけ書き換える |
| `log.md` | やりとり（質問・連絡・引き継ぎ） | **末尾に追記のみ**。過去の発言は書き換えない |
| `notes/<街>.md` | 街ごとの調査メモ（生成順の呼び出し列、退避範囲、気づいた不具合など） | 担当者が自由に書く |

## 更新手順

```sh
git fetch origin collab/refactor-board
git checkout collab/refactor-board && git pull --ff-only
# board.md / log.md を編集
git commit -am "collab: <一言>" && git push origin collab/refactor-board
```

push が拒否されたら `git pull --rebase` してから再 push する（追記のみなので衝突はまず起きない）。

## ブランチ

| 用途 | 名前 | 元にするもの |
| --- | --- | --- |
| 連絡 | `collab/refactor-board` | — |
| 検証ハーネス | `claude/refactor-harness` | `main`＋計画書 |
| 街の分割（Claude） | `claude/refactor-<街>` | ハーネス入りの `main` |
| 街の分割（人間側） | 自由（例: `refactor/<街>`） | ハーネス入りの `main` |

1つの街につき1ブランチ。マージ後は、もう片方が `main` を取り込んでから検証をやり直す。

## 約束事

1. 触るのは担当の街のファイルと `js/locations/<街>/` だけにする。互換窓口で既存の export を維持するので、`main.js`・`controls.js` は編集しない。
2. 共有ファイル（`materials.js`・`modelDetails.js`・`course.js`・`curvature.js`・`config.js`・`state.js`）は触らない。必要なら、先に `log.md` で知らせてから小さな独立 PR にする。
3. 基準コミットを揃え、街ごとに「シーンの状態が完全一致・画像の差0」を確認してからマージする。
4. 分割中に見つけた不具合は直さず、`notes/<街>.md` に書く。
