# スマホ用の描画経路

PC は `graphics.js` の EffectComposer、スマホはここの経路で描く（`graphics.js` が選ぶ）。街・車・曲率は共有。`quality.js` の `AdaptiveResolution` は PC でも使う（描画が間に合わないときだけ倍率を MAX_DPR → 1.0 へ下げる）。

- `mobile.js`: HDR のターゲット1枚にシーンを描き、出力1回で輪郭補正（FXAA 式）・にじみの加算・ACES・色収差・周辺減光・フィルム粒子・フィルターの色調を掛ける。HDR のターゲットが作れなければ、標準レンダラーの ACES とネイティブ AA に戻す。
- `bloom.js`: ネオン・灯火のにじみ（ブルーム）。HDR のシーンから 1.0 付近より明るい所（光る材質の HDR 色）だけを 1/4 の画面へ取り出し、1/8・1/16 へ縮めて戻しながら足す（描画5回、合わせて本描画の画素数の約 1/6）。出力は結果を1回読むだけ。強さは `mobile.js` の `BLOOM_NIGHT`・`BLOOM_DAY`、しきい値は `bloom.js` の `BLOOM_THRESHOLD`・`BLOOM_KNEE`。軽量モードでは切る。
- `grade.js`: フィルターの色調（`js/filters.js` の `grade`＝CSS の filter 関数の並び）を行列1つにまとめる。HDR 経路では `body.shader-grade` が付き、画面全体の `backdrop-filter`（毎フレームの再合成）を止めて出力シェーダーで掛ける。値は `css/style.css` の `backdrop-filter`（PC 用）と揃える。Tokyo '89 の色は従来どおり `uFilm`。
- `quality.js`: 描画倍率と総画素数の上限、rAF の間隔からの自動調整（数秒のサンプルとクールダウン。ロード中・エリア切替・非表示・復帰直後は判定しない）。
- `profile.js`: 端末判定・比較用 URL・画質の保存。

## 画質（設定シートのドライブ「描画品質」）

| モード | 倍率上限 | 総画素数上限 | 動作 |
| --- | ---: | ---: | --- |
| 自動 | 2.5 | 240万 | 2倍で始め、負荷が続けば1.5倍まで下げ、余裕が続けば上げる。にじみあり |
| 高画質 | 3.0 | 400万 | 上限内の最大解像度で固定。にじみあり |
| 軽量 | 1.5 | 90万 | 上限内で固定。にじみなし |

端末の DPR・画面サイズ・GPU の最大寸法でも制限する。計器の描き直しは最大10回/秒、ルームミラーは軽量272×80・自動408×120・高画質544×160。

## 比べる

- `cruise.html?area=shinjuku&render=mobile&quality=auto|high|light`（PC でもスマホ経路を試せる）
- `cruise.html?area=shinjuku&render=legacy`（スマホでも従来の経路）
- URL の `quality` は保存済みの設定より優先する。今の経路・解像度・にじみの有無は `(await import('./js/graphics.js')).getRenderQuality()`。

`npm run verify:mobile` は代替レンダラーで画素数の上限・自動調整・描画経路の切替・にじみの描画回数・色調の切替を確かめる（GPU は使わない）。実機の FPS は未確認。
