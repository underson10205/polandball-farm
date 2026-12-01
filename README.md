# ポーランドボールファーム (Polandball Farm)

モンスターファーム2風の育成・リアルタイムバトルと、ドラクエモンスターズ風の「併合（配合）」を組み合わせた、ポーランドボール育成＆ローカル通信対戦ゲームです。

詳細な設計・実装計画は [DESIGN.md](./DESIGN.md) を参照してください。

## 進捗
- [x] Phase 1: データ(48体/36レシピ/技)・レンダラー・図鑑・がっぺいシミュレーター
- [x] Phase 2: 育成パート (トレ/休養/エサ/ショップ/修行/探検/引退) / [x] Phase 3: バトル・大会(G〜S級カップ) / [x] Phase 4: 併合・殿堂入り / [x] Phase 5: 通信対戦 (PeerJS + QRコード + 同一ブラウザ対応)

## 開発
- テスト: `node tests/data.test.js && node tests/farm.test.js && node tests/battle.test.js && node tests/merge.test.js`、ブラウザE2E: `node tests/e2e.js` `node tests/e2e_battle.js` `node tests/e2e_merge.js` `node tests/e2e_versus.js`
- 起動: `python3 -m http.server` → `index.html`（`#dex` `#merge` で画面直指定）
