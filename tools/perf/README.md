# 性能計測（`npm run perf`）

実機の GPU で走行画面を動かし、次のことを測る開発用ツール。

- 街ごとのフレームレート（平均・p99・最悪のフレーム時間、33ms を超えた引っかかりの回数、長いタスク）
- エリア切替の時間と、切替の直後（既定3秒）の引っかかり
- 切替を何周も繰り返したときのメモリ（JS のヒープ、GPU に載っている形状・テクスチャの数、シェーダーの数）
- **漏れのチェック**: 2周目以降に同じ街へ戻ったとき、GPU の形状・テクスチャの数が増えていたら ❌ を出し、終了コード 1 にする（3周以上で働く）。1周目→2周目は、共有の部品を初めて使ったときに作る分があるので比べない。街の部品が街を作り終えた後（最初の更新など）に作った物は、街を捨てるときの解放の対象（`id` の範囲）から漏れるので、ここで見つかる

検証ハーネス（`tools/verify/`）と違い、時刻・乱数は固定しない（実時間で測る）ので、合否ではなく目安に使う。
three.js / postprocessing は `node_modules` の固定版を使い、Tailwind・Webフォントは本物を読む。

## 使い方

```sh
npm run perf                                  # 4つの街を3周（各街 8 秒）、視点は後ろから、1280×720 DPR2
npm run perf -- --cycles 4 --seconds 5        # 周の数・各街で測る秒数
npm run perf -- --view cockpit                # 視点（cockpit / highway / aerial / bayside）
npm run perf -- --start shinjuku              # 最初の街
npm run perf -- --size 1920x1080 --dpr 1      # 画面の大きさ
npm run perf -- --root ../city_fm-base        # 別のチェックアウト（git worktree add ../city_fm-base main など）を測る
npm run perf -- --headless                    # GPU なし（SwiftShader）。遅く出るので比べるだけに使う
```

- Google Chrome が入っていれば画面ありで起動する（実機の GPU を使うため）。無ければ Playwright の Chromium。計測中はウィンドウを隠したり最小化したりしない（rAF が止まる）。
- 結果は画面の表と `tools/perf/out/<日時>.json`。終了コード: 問題なし `0` / 漏れ・ページのエラーあり `1` / 実行エラー `2`。
- ほかの重い処理（検証ハーネスなど）と同時に回すと数字が下がる。

## アプリ内の性能表示

走行画面でも同じ種類の数字を見られる：設定シートのドライブ「性能表示」、P キー、または URL に `?fps`（`cruise.html?area=shinjuku&fps`）。実装は `js/perfMeter.js`。
