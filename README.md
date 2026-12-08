# TOKYO // MIDNIGHT CITYPOP 1989

80年代バブル期の夜の街（湾岸お台場・新宿・熱海・札幌）をFMラジオを聴きながら流す、Three.js 製のレトロフューチャー・ドライブ。ビルドなしの ES Modules で動く。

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
```

`npm run verify` には Playwright（Chromium）が要ります。詳しくは [`tools/verify/README.md`](tools/verify/README.md)。

## ドキュメント

| ファイル | 中身 |
| --- | --- |
| [`GEMINI.md`](GEMINI.md) | 設計方針（ループ内の割り当て禁止・ジオメトリ結合など）とモジュール構成。AIエージェント向けの規約もここ |
| [`docs/changelog.md`](docs/changelog.md) | これまでの作業ログ |
| [`docs/improvement-roadmap.md`](docs/improvement-roadmap.md) | 性能の実測と今後の改善 |
| [`docs/city-refactor-plan.md`](docs/city-refactor-plan.md) | 街ごとのモジュール分割の計画 |
| `js/locations/<街>/README.md` | 各街の構成と、建物・ランドマークの足し方 |
| [`js/materials/README.md`](js/materials/README.md) | 共有の材質・テクスチャ |
| [`js/rendering/README.md`](js/rendering/README.md) | スマホ用の描画経路 |
