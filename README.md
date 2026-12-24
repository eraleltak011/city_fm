# TOKYO // MIDNIGHT CITYPOP 1989

**▶ Play / 遊ぶ: https://eraleltak011.github.io/city_fm/**

![湾岸お台場・新宿・熱海・札幌を走る](assets/screens.jpg)

> **English** — A late-night drive through bubble-era Japan, 1989. Cruise the bayshore of Odaiba, neon Shinjuku, the seaside onsen town of Atami and snowy Sapporo while internet radio plays city pop, synthwave and lo-fi. Switch views, time of day, weather and VHS-style filters. Runs in the browser with Three.js — no build step, no install. Works on desktop and mobile.
>
> Controls: drag to look around, `C` cockpit / chase view, `L` change city, `M` radio on/off, `[` `]` tune, `↑` `↓` speed, `F` filter.

80年代バブル期の夜の街（湾岸お台場・新宿・熱海・札幌）をFMラジオを聴きながら流す、Three.js 製のレトロフューチャー・ドライブ。ビルドなしの ES Modules で動く。PC でもスマホでも遊べる。

## 操作

| 操作 | キー・画面 |
| --- | --- |
| 視点を回す | ドラッグ |
| 視点の切替（運転席・後ろから・俯瞰・サイド） | 設定シート、`C`（運転席 ↔ 後ろから） |
| エリア（お台場・新宿・熱海・札幌） | 画面下の AREA、`L` |
| ラジオ ON/OFF・選局 | ▶ ボタン、`M`、`[` `]` |
| 巡航速度 | 設定シート、`↑` `↓` |
| 走行音（OFF・小さめ・ふつう） | 設定シートの「ドライブ」 |
| 時間帯・天気・画面フィルター | 設定シートの「景色」、`F`（フィルター） |
| HUD を隠す | 右上の目のボタン |
| 性能表示（FPS など） | 設定シート、`P` |

ラジオはインターネットラジオの配信（SomaFM・Nightwave Plaza・Nightride FM など。局の一覧は [radio-browser](https://www.radio-browser.info/) からも取る）をそのまま再生している。曲と配信の権利は各局にある。

## 起動

```sh
npm start          # http://localhost:8080/
```

- `index.html`: タイトル画面（エリアを選んで出発）
- `cruise.html`: 走行画面（`?area=bayshore|shinjuku|atami|sapporo`）

Three.js と postprocessing は importmap で esm.sh から読み込むので、ブラウザで開くだけなら `npm install` は不要です。ポートは `PORT` 環境変数で変えられます。

## 開発

```sh
npm install                 # 検証用（three / postprocessing / pixelmatch / pngjs）
npm run verify              # 挙動不変チェック：HEAD と作業ツリーを同条件で動かし画像とシーンを比較
npm run verify -- --base main
npm run verify:mobile       # スマホ描画経路の検証
npm run verify:session      # 長時間走行の検証
npm run perf                # 実機の GPU で FPS・切替時間・メモリの漏れを測る（Chrome が画面ありで開く）
```

`npm run verify`・`npm run perf` には Playwright が要ります。詳しくは [`tools/verify/README.md`](tools/verify/README.md)・[`tools/perf/README.md`](tools/perf/README.md)。走行画面の P キー（または URL の `?fps`）で FPS などを画面に出せます。

## ドキュメント

| ファイル | 中身 |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | 設計方針（ループ内の割り当て禁止・ジオメトリ結合など）とモジュール構成。AIエージェント向けの規約もここ |
| [`docs/changelog.md`](docs/changelog.md) | 決めたこと・やめたことと、その理由（要点のみ） |
| `js/locations/<街>/README.md` | 各街の構成と、建物・ランドマークの足し方 |
| [`js/materials/README.md`](js/materials/README.md) | 共有の材質・テクスチャ |
| [`js/rendering/README.md`](js/rendering/README.md) | スマホ用の描画経路 |

## 今後のアイデア

設定の保存、URL での状態共有、フォトモード、時間の経過、新しい街、ルームミラーで細かい部品を描かない。

## ライセンス

コードは [MIT License](LICENSE)。画像の素材（HDRI・テクスチャ）は CC0 で、出典は [`assets/CREDITS.md`](assets/CREDITS.md)。街並みは実在の場所をモチーフにした架空のもので、看板・広告の名前も架空。

