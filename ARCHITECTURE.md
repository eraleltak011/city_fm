# citypop1989 最低限メモ

## 起動
- `node server.mjs`（PORT 既定 8080、静的配信・`Cache-Control: no-cache`）。ビルド/package.json なし。
- Three.js r170 ESM は index.html の importmap（CDN）から読み込み。エントリは `js/main.js`。

## 依存の流れ
`config.js`（定数・BAND_CONFIG・RADIO_MIRRORS）→ `state.js`（共有 state）→ 各モジュール → `main.js`（rAF ループ）。
`controls.js` が UI イベント、`radio.js` が音声、`cockpit.js` が運転席 3D を担当。

## ラジオ
- `radio.js`: `radioState`（stations / index / audioEl）、`fetchBandStations`（radio-browser API・失敗時 fallback）、`tuneStation`、`turnRadioOn/Off`、`updateRadioHUD`（DOM の HUD 更新）。
- フラグは `state.isRadioOn`（ON/OFF）、`state.isRadioPlaying`（再生成功）、`state.radioBand`。

## コックピット（cockpit.js）
- VFD メーターは 1024x512 の Canvas → `CanvasTexture` → 平面 `vfdScreenMesh`（`clusterGroup` 内、0.54x0.15）。
- `updateVfdMeter(speed, beat, elapsed, rpm)` が約15FPSで再描画。主なブロック: 1 速度 / 1b ラジオ表示(速度直下) / 2 タコ / 5 水温等 / 6 ギア / 7 FM情報 / 8 フッター。
- CRT ナビは `updateCrtMultivision`（約8FPS）。
- レイアウトは `updateCockpitLayout(aspect)`：各パーツを画面座標(NDC)で指定し画角から逆算。HUDヘッダー下端・下部メニューバー上端を実測(`measureHudBand`)して、その間にミラー・計器を収める。トーストは `--cockpit-toast-top`（ルームミラー直下）へ退避、PCはコックピット時にメニューバーを下部ドック（`body.cockpit-mode`）。
- 計器・コンソールはダッシュ前面(z≈-0.73)より手前に置く（奥だとダッシュに埋もれる）。
- 注意: メーター面はフード(BoxGeometry 0.66x0.19x0.32、前面 z≈0.16)より手前(z=0.175)に置くこと。奥だと隠れる。

## 規約（GEMINI.md 抜粋）
rAF 内 `new` 禁止 / 静的パーツは mergeGeometries / 発光は `toneMapped:false` / DPR 上限1.25 / 左側通行 / 画角56°。

## ブランチ
作業中: `feature/cockpit-view`（`cockpit.js` は未追跡）。
