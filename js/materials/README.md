# 共有の材質・テクスチャ・形状結合の補助

全部の街が使う共有部品。`js/materials.js` が窓口で、各街のファイルはここから import する。

## ファイル

| ファイル | 中身 |
| --- | --- |
| `pools.js` | 共有インスタンスの生成 `createMaterialPools()`。並び＝生成順（`sharedMat` → `aviationBeaconMat` → 沿道ビルの窓材質 → 信号 → 屋上広告） |
| `geometry.js` | 形状結合の補助（`mergeGeos`・`addBoxToGeoList`・`addCylinderToGeoList`） |
| `surfaces.js` | コンクリート・鋼材の表面テクスチャ（固定シードの擬似乱数） |
| `neon.js` | HDRネオン材質 `makeHDRNeonMat` |
| `signs.js` | ネオン看板・標識テクスチャ `createSignTexture` |
| `signModels.js` | 看板のモデル（`lightbox`・`neon`・`marquee`・`stacked`・`gooseneck`）。`createSignParts` → `addSignModel` → `flushSignParts`（材質ごとに結合） |
| `facadeMapping.js` | 窓テクスチャの実寸貼りと、ガラスの画素に掛ける窓の奥の部屋（インテリアマッピング）。`applyFacadeMapping(mat, { …, interior })`。作った材質は `facadeMaterials` に入り、`surfaceDetail.js` の `applyWallDetail` が壁の凹凸（実寸座標 `vFacadeDetail`、1枚3.2m）を足す |
| `surfaceDetail.js` | 壁・共有のコンクリートへ実写の法線と粗さを掛ける（`applyWallDetail`、`chainCompile`）。走行画面（`js/surfaceTextures.js`）とタイトル画面（`js/title/titleMap.js`）が読み込んだテクスチャを渡す |
| `facade.js` | ビル窓の共通補助（室内光の階調・ガラス/外壁のPBR分離・テクスチャの仕上げ）。`enableWindowLife(tex, glassRects)` で窓を登録すると、`updateWindowLife` が走行中に窓を1つずつ点け消しする（点灯率は保つ） |
| `facades/bayshoreHotel.js` `onsenHotel.js` `shinjukuCommercial.js` `officeTower.js` | お台場のホテル・熱海の温泉ホテル・新宿の雑居ビル・西新宿のオフィスの窓材質 |
| `rooftopAds.js` | 80s屋上広告のテクスチャ・文言と配色（`rooftopAdPresets`）・看板の組み立て |

## 決まり

- `pools.js` 以外は、読み込み時に何も生成しない（`new THREE.…`・`Math.random()` は関数の中だけ）。
- 共有インスタンスは `js/materials.js` の読み込み時に1回だけ作る。部品側で作り直さない。
- 窓材質のテクスチャは材質ごとの固定シード（`seededRandom`）で描き、`Math.random()` は使わない。ただし `pools.js` の並びを入れ替えると生成順（id）がずれるので、新しい共有材質は `createMaterialPools()` の**最後**に足す。
- `buildRooftopBillboard(width, height, adIndex, facingAngle)` は `js/materials.js` が共有材質を渡して呼ぶ。新しい広告は `rooftopAdPresets` の最後に足す（見た目が変わる変更は、挙動不変の検証とは別のコミットにする）。

## 検証

```sh
npm run verify -- --base main   # 全街（共有ファイルなので必ず全街で確認）
```
