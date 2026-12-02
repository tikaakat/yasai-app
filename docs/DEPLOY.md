# Cloudflare への公開手順

ゲーム本体（`public/`）と API（`server/worker.js`）を、1つの Cloudflare Workers として公開します。データは D1（データベース）に保存します。

**公開済み：https://dosukoi.spia-net.com**（予備：https://yasai-sumo.tg728-de.workers.dev 、D1 はアジア太平洋リージョン）

## 構成

| 場所 | 役割 |
|---|---|
| `public/index.html` | ゲーム本体 |
| `public/daikon.js` | 品種データと抽選（ゲームとサーバーで共通） |
| `server/worker.js` | API（抜く・手持ち・勝敗・広告ボーナス・引き継ぎ） |
| `server/schema.sql` | データベースのテーブル定義 |
| `server/build-static.mjs` | `public/` のファイルを Worker に組み込む（公開・dev のたびに自動実行） |
| `wrangler.toml` | Cloudflare の設定 |

- 抜く（ガチャ）の抽選と回数は、サーバーで管理します。端末のデータを書き換えても増やせません。
- ログインはありません。最初に端末ごとの合言葉（トークン）を発行します。機種変更は、ゲーム内の「機種変更（引き継ぎ）」でコードを発行して移します。
- サーバーにつながらない環境（ファイルを直接開いた場合など）では、これまでどおり端末だけで遊べます。

## はじめての公開（済み。別アカウントに作り直すときだけ）

[Node.js](https://nodejs.org/) が入ったパソコンで、リポジトリのフォルダで実行します。

1. 必要なものを入れる

```bash
npm install
```

2. Cloudflare にログインする（ブラウザが開きます）

```bash
npx wrangler login
```

3. データベースを作る（日本から近いアジア太平洋に作る）

```bash
npx wrangler d1 create yasai-sumo --location=apac
```

表示された `database_id` を、`wrangler.toml` の `database_id = "..."` に書き換えます。

4. テーブルを作る

```bash
npm run db:init
```

5. 公開する

```bash
npm run deploy
```

最後に表示される `https://yasai-sumo.<アカウント名>.workers.dev` が、ゲームのURLです。

## 2回目以降の更新

```bash
npm run deploy
```

テーブル定義（`server/schema.sql`）を変えたときだけ、先に `npm run db:init` も実行します。

## 手元で動かす

```bash
npm run db:init:local
```

```bash
npm run dev
```

`http://localhost:8787` で遊べます（データは手元のデータベースに入ります）。

## 本番前に決めること

- **広告**：`/api/ad` は今は「広告を見た」という申告を信じて、1日5回まで回数を増やしています。本物の広告をつなぐときは、広告サービスの「最後まで見た」証明をここで確かめます（AdMob のサーバー側検証など）。
- **勝敗の記録**：対戦は端末で計算しているので、勝敗の記録は端末の申告をそのまま保存しています。ランキングなど、競い合う機能を入れるときは見直しが必要です。
- **独自ドメイン**：`workers.dev` のままでも遊べます。独自ドメインにするときは Cloudflare の管理画面から設定します。
