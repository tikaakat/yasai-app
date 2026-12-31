# 野菜相撲 大根の陣（yasai-app）

## 返答のしかた
- 日本語で。結論を先に、要点を簡潔に。
- 確かめていないことは言い切らない（「未確認」と書く）。

## これは何か
- 畑から大根を抜いて（ガチャ）、土俵でぶつけ合うブラウザの3D相撲ゲーム。スマホ向け。
- 公開先：https://dosukoi.spia-net.com （予備：https://yasai-sumo.tg728-de.workers.dev ）。spia-net.com のゲーム一覧（別リポジトリ tikaakat/spia-net-site の `src/data/games.ts`）からもリンクしている。
- 運営者：あーるでぃ（spia-net）。問い合わせ：https://spia-net.com/contact/ （contact@spia-net.com）

## 構成
| 場所 | 役割 |
|---|---|
| `public/index.html` | ゲーム本体（three.js、1ファイル） |
| `public/daikon.js` | 品種データ（43種）と抽選。ゲームとサーバーで共通 |
| `public/vendor/three/` | three.js r170（自前で配信。CDN は使わない） |
| `public/privacy.html` `public/terms.html` | プライバシーポリシー・利用規約（出現率表は daikon.js から自動計算） |
| `public/og.png` `public/icon.png` | シェア用画像（1200×630）とアイコン |
| `server/worker.js` | Cloudflare Workers：API と `public/` の配信 |
| `server/schema.sql` | D1 のテーブル |
| `server/build-static.mjs` | `public/` を Worker に組み込む（公開・dev のたびに自動実行） |
| `wrangler.toml` | Cloudflare の設定（独自ドメイン・D1・広告ID・連打制限・ログ） |
| `docs/DEPLOY.md` | 公開手順 |
| `server/build-portal.mjs` | ゲームサイト（CrazyGames）向けの版を `dist/` に作る（`npm run build:portal`） |
| `public/pettan/` `public/yasaidrop/` `public/yasaihole/` | 別のゲーム（ぺったん！・やさいドロップ・やさいホール。下の節） |
| `server/build-gd.mjs` | GameDistribution 向けの版を4本ぶん `dist/gamedistribution/` に作る（`npm run build:gd`。Game ID は `gamedistribution.json`） |
| `docs/PROMOTION.md` | 広く知ってもらうための手順（ゲームサイト・SNS・広告の別の道） |

- 公開：`npm run deploy`（`wrangler deploy`）。GitHub への push では公開されない。
- この作業環境（Claude Code のクラウド）からは、静的ファイルの別アップロード（Workers の assets）が通らない。そのため `public/` を Worker に組み込んで配信している。
- 手元確認：`npm run db:init:local` → `npm run dev`。127.0.0.1 で開いたときだけ `window.G` から内部の変数に触れる（自動テスト用）。
- サーバーにつながらない環境（試遊ページ・ファイル直開き）では、端末だけに保存して遊べる。

## サーバー（D1：yasai-sumo、アジア太平洋）
- ログインなし。端末ごとの合言葉（トークン）を発行。機種変更は引き継ぎコード（24時間有効、使うと古い端末は無効）。
- 抜く（ガチャ）の抽選と回数はサーバーで管理：1日5回（日本時間0時に回復）、最初の1本は無料で必ず戦える大根、シェアで＋3回（1日1回）、広告で＋3回（1日5回まで、H5 ゲーム広告が使えるときだけ）、肥料10で1回。
- 手持ちは30体。満杯で抜いたら「入れ替え待ち」になり、入れ替えるか肥料にする。
- 広告を見た申告・勝敗・番付・今日の横綱は、端末の申告を信じている（ランキングなど競う機能を入れるときは見直す）。
- `/api/register` は同じ接続元から1分5回まで（無料枠の書き込みを守る）。
- テーブルを変えたら `server/schema.sql` を直し、既存のデータベース用に `server/migrations/` に変更の SQL を置いて `wrangler d1 execute yasai-sumo --remote --file=...` で当てる（0001：gacha.shares）。

## 広告（Google AdSense）
- 広告ID：`ca-pub-1675960433520636`（spia-net.com で審査済みのアカウント）。`wrangler.toml` の `ADSENSE_CLIENT` → ページの `<meta name="ads-client">` と `/ads.txt` に自動で入る。spia-net.com 側にも `ads.txt` がある。
- H5 ゲーム広告（Ad Placement API）のリワード広告：抜く回数＋3回、番付チャレンジで負けたときの再挑戦（1回）。**2026-12-12 時点で承認が下りないので `H5_REWARD = "off"`**。off の間は広告ボタンを出さず、代わりに「シェアで＋3回（1日1回）」「シェアして再挑戦」を出す。承認されたら `wrangler.toml` の `H5_REWARD` を `"on"` にして公開し直す。
- シェアしたかは確かめられない（Web Share が完了した、または「Xにポスト」「文をコピー」を押した時点で、端末の申告として `/api/share` に送る）。2026-12-13：実機でシェアの＋3回が動くことを確認済み。
- 準備画面の下にディスプレイ広告（AdSense の広告ユニット）を置ける：`wrangler.toml` の `ADSENSE_SLOT_MENU` に広告ユニットID（data-ad-slot の数字）を書く。空なら出さない。2026-12-13：広告ユニット「dosukoi-menu」（固定 300×250、`6902621432`）を設定済み。2026-12-13：実機で表示を確認済み。**ごほうびとは結びつけない**（AdSense の規約で、普通の広告を「見たらごほうび」にするのは禁止。許されるのは H5 ゲーム広告などの専用の仕組みだけ）。準備画面を描き直しても広告は読み直さないよう、`#menu` の中の `#menuBody`（描き直す所）と `#menuAd`（広告）を分けている。
- AdSense の自動広告はオフにした（勝手に帯や全画面の広告が出てボタンを隠すため）。2026-12-02 時点で H5 ゲーム広告の利用申請中。
- 2026-12-02：実機で `?adtest=1` のテスト広告（デモ表示）を最後まで見ると、抜く回数が＋3回されることを確認済み。
- 広告のコード（adsbygoogle.js と adBreak/adConfig の初期化）は、Google のヘルプどおりサーバーが `<head>` に直接書く（`public/index.html` の `<!--ADS_HEAD-->` を置き換え）。
- 動作確認は `?adtest=1` を付けるとテスト広告（サーバーが `data-adbreak-test="on"` を付ける）。
- 広告ID が無い本番では広告ボタンを出さない。サーバーなしでは仮の広告（5秒）で確認できる。

## ゲームサイト（CrazyGames）版（2026-12-12）
- `npm run build:portal` で作る。AdSense のコード・広告ID を外し、CrazyGames の SDK を入れる（`<meta name="portal" content="crazygames">`）。そのサイトでは CrazyGames の広告しか出せず、AdSense もよそのページの枠の中に出すのは規約違反のため。
- ゲームサイト版はサーバーを使わず端末だけに保存。リワード広告は `portalAd()`（広告の間は音を止める。出せないときはごほうびなし）。`gameplayStart`/`gameplayStop` を取り組みの始まりと終わりに送る。シェア文にURLは入れない。
- Poki は Web で独占になるので使わない。
- 投稿には英語版が必須 → 対応済み（下の「英語版」）。詳しくは `docs/PROMOTION.md`。
- 2026-12-19：CrazyGames 版が「品質が基準に届かない」で却下（再提出は 2027-01-10 以降）。CrazyGames 版だけ（`PORTAL` のとき）次を入れた。dosukoi の版は変えていない
  - はじめての起動は畑を飛ばして、すぐ取組（`firstBout()`：戦える大根を持たせ、相手は少し弱め・CPU「弱」）。立ち合いの引っぱり方を指（`#finger`）で見せる（最初の3番）。畑で抜くのは最初の取組のあとの「ごほうび」として案内
  - 取組中の操作「押す！」（`playerPush()`）：ボタン・画面タップ・スペースキー。組んでいるときに相手を突き放す。続けて押せない（1.3秒）・体力を使う。相手がぐらついている・土俵際・ばてているときはボタンが光り、そのとき押すと強い（いい押し）。離れていると空振りでつんのめる。値は自動対戦1000試合で決めた：オート任せ約50%、連打43〜47%、でたらめ46〜50%、光ったときに押す62〜64%
  - 準備画面は大きな「PLAY」が主役。今日の横綱・番付・団体戦・図鑑・自慢・CPUの強さ・土俵は「More modes & settings」に折りたたむ
  - 規約・プライバシーのリンクと「端末だけに保存」の文言を出さない（zip にも privacy.html・terms.html を入れない）。英語表示の言語ボタンは「🌐 JA」
  - SDK：init の直後に `loadingStart`、最初の画面ができたら `loadingStop`
  - 確認（自動テスト、英語）：起動から操作できるまで 800×450 で約2.9秒・縦長スマホで約2.7秒、そこまでのクリック 0 回（最初の操作は立ち合いのドラッグ）。実機・CrazyGames の QA ツールでは未確認
- CrazyGames 版は1日に抜ける回数の上限なし（`pullsLeft()` が `PORTAL` のとき Infinity）。dosukoi は1日5回のまま
- CrazyGames 版の保存は SDK のデータモジュール（`useCgData()`。ログイン中はアカウント、ゲストは端末）。投稿画面の「Does your game save progress?」は「Yes, using the Data Module」を選ぶ（選ばないと使えず、端末保存に戻る）。最初の表示は必ず英語
- **英語版**（`public/index.html`）：言語は `?lang=en|ja` → 保存した設定（`yasai.lang`）→ ブラウザの言語（日本語以外は英語）の順で決まる。右上のボタンで切り替え。
  - 文言は `L('日本語','English')`。決まり手・必殺技・擬音は `TX` の対応表（`tx()`）。品種の英語名は `daikon.js` の `e`
  - 名前（例：練馬丸）・番付つきの名前はサーバーに日本語のまま保存し、表示のときに `nm()` でローマ字にする（Nerimamaru）
  - 利用規約・プライバシーポリシーは日本語のまま（英語表示ではリンクに「(Japanese)」と出す）
  - 2026-12-13：本番に公開し、実機（スマホ）で英語版の表示を確認済み。

## ゲームサイト（GameDistribution）版（2026-12-29 作業ブランチ。未登録・未投稿）
- 4本（野菜相撲・ぺったん！・やさいドロップ・やさいホール）を `npm run build:gd` で `dist/gamedistribution/<名前>.zip` に作る。Game ID は `gamedistribution.json`（GD の管理画面で登録すると出る。空なら広告なし）。
- `public/portal-gd.js`（GD 版にだけ入る）：GD の SDK を読み、`window.GDP.mid(fn)`（ボタンで広告→終わったら fn）・`GDP.reward()`（リワード）。広告の間はページの音（AudioContext）をすべて止める。SDK が読めなければ広告なしで進む。
- 各ゲームは `window.GDP` があるとき：英語で始める・始める/もう一回のボタンで `brk()`（野菜相撲は `battle()`）を通して広告。ふだんの版では何もしない。
- サーバー：やさいドロップのネット対戦は `<meta name="net-host">` で yasaidrop.spia-net.com につなぐ。やさいホールは CPU 戦だけ（`/api/hole/join`・`rank` が別サイトから呼べないため）。外へのリンク（シェア・運営表記）は CSS で隠す。
- 説明文・操作・表紙画像・審査の見込み：`docs/gamedistribution/README.md`。
- やさいホールに英語表示を足した（`?lang=` → GD 版 → ブラウザの言語。ふだんの版にも効く）。

## アクセス解析
- Cloudflare Web Analytics（Cookie なし）。spia-net.com のゾーンの自動計測がゲームのページにも入る。管理画面でホスト名 `dosukoi.spia-net.com` で絞り込む。
- エラーなどの記録は Workers のログ（`observability`）。

## ぺったん！（餅つき・2026-12-27 追加）
- 別のゲーム。`public/pettan/index.html`（three.js、1ファイル。three は `/vendor/three/` を共用）、`public/pettan/og.jpg`（シェア用 1200×630）、`public/pettan/icon.png`。
- 公開先：https://pettan.spia-net.com （同じ Worker の独自ドメイン。`wrangler.toml` の routes）。どのホストでも `/pettan/` で同じものが出る（例：dosukoi.spia-net.com/pettan/）。
- 中身：餅になって杵から逃げる側／杵で餅をつかまえる側を選ぶ30秒の対戦（CPU 8人）。保存は端末だけ（localStorage の `pettan.*`）。ログインなし。広告は下の「ぺったん！・やさいドロップ・やさいホールの広告」。
- シェア文と結果画像に、開いているサイトのURLを入れる（spia-net.com・workers.dev・127.0.0.1 のときだけ）。
- 遊ばれ方の数：`POST /api/pettan`（`{e}`）。日本時間の日ごと・種類ごとの回数だけを D1 の `pettan_stats` に数える（端末や人は記録しない）。種類：open（開いた）/new（初めて）/ret（別の日にまた来た）/same（同じ日にまた開いた）/play（その回で1回以上遊んだ）/mochi・kine・daily（選んだ遊び方）/round（1回戦が終わった）/share（Xシェア・文をコピー）/image（画像にした）。
  - 見方：`npx wrangler d1 execute yasai-sumo --remote --command "SELECT * FROM pettan_stats ORDER BY day DESC, ev"`
  - 続けて遊ぶ人の目安：ret ÷ new、round ÷ play（1回の訪問で何回戦遊んだか）
- テーブル追加：`server/migrations/0002_pettan_stats.sql`
- 元の試作の作業ファイルは、チャンネルの共有フォルダ（pettan/src）にある。こちらを直接直してよい。

## やさいドロップ（対戦パズル・2026-12-28 追加）
- 別のゲーム。落として同じ野菜をくっつけ、大きく育てて相手に土だまを送る2分の対戦。`public/yasaidrop/index.html`（1ファイル）、`og.png`（1200×630）、`icon.png`。物理は matter.js 0.19.0（`public/vendor/matter/`、自前配信）。
- 公開先：https://yasaidrop.spia-net.com （同じ Worker の独自ドメイン）。どのホストでも `/yasaidrop/` で同じものが出る。
- ネット対戦：WebSocket で `/api/vs/ws`（ランダム）・`/api/vs/ws?room=合言葉`（友だち、英小文字と数字3〜12字）。組むのは Durable Object `VsHub`（`server/worker.js` の最後、`wrangler.toml` の `VS_HUB`）。サーバーは2人を組んで盤面(s)・土だま(a)・終わり(over)を相手に中継するだけ（勝敗は端末の申告）。つながらなければ自動で CPU 戦。
- 保存は端末だけ（localStorage の `yasaidrop1`・`yasaidrop.day`）。ログインなし。広告は下の「ぺったん！・やさいドロップ・やさいホールの広告」。
- 遊ばれ方の数：`POST /api/vs/ev`（`{e}`）を D1 の `yasaidrop_stats` に日ごと・種類ごとに数える（*.spia-net.com のときだけ送る）。種類：open/new/ret/same/start_cpu/start_net（合言葉も含む）/win/lose/draw/share。テーブル追加：`server/migrations/0003_yasaidrop_stats.sql`
  - 見方：`npx wrangler d1 execute yasai-sumo --remote --command "SELECT * FROM yasaidrop_stats ORDER BY day DESC, ev"`
- 元のファイルは claude.ai のアーティファクト「やさいドロップ」（slug 43d93247-a118-4ecf-b7bc-a9db092b196a）。こちらに取り込むとき、matter.js の読み先・og:image・アイコン・計測（open など）を足した。

## やさいホール（穴になって畑を飲みこむネット対戦・2026-12-29 追加）
- 別のゲーム。最大6人（足りない分は CPU）の90秒対戦。`public/yasaihole/index.html`（three.js、1ファイル。three と `three/addons/utils/BufferGeometryUtils.js` は `/vendor/three/` を共用）、`og.jpg`（1200×630）、`icon.png`。
- 公開先：https://yasaihole.spia-net.com （同じ Worker の独自ドメイン）。どのホストでも `/yasaihole/` で同じものが出る。
- 対戦サーバー：`server/hole.js`（Durable Object `HoleRoom`＝1試合の部屋、`HoleHub`＝ランダム対戦の部屋決めと今週の都道府県対抗ランキング（HoleHub 内の SQLite、D1 ではない））、`server/hole-sim.js`（対戦の計算。ブラウザ側も同じものを中に持つ）。`wrangler.toml` の `HOLE_ROOM`・`HOLE_HUB`（migration v2）。
  - `POST /api/hole/join`（部屋名。IP ごと30回/分）・`GET /api/hole/ws?room=r-xxxx|f-合言葉&pref=0..47`・`GET /api/hole/rank`。飲みこみ・点・勝敗・ランキングへの加点はサーバーで計算（端末からは自分の穴の位置だけ。速さの上限で切り詰め）。都道府県を選んでいない人の点はランキングに入らない。
- 保存は端末だけ（localStorage）。ログインなし。広告は下の「ぺったん！・やさいドロップ・やさいホールの広告」。
- 遊ばれ方の数：`POST /api/hole/ev` を D1 の `yasaihole_stats` に日ごと・種類ごとに数える（*.spia-net.com のときだけ送る）。種類：open/new/ret/same/start_rand/start_friend/start_cpu/end_net/end_cpu/place1〜6/share/image。テーブル追加：`server/migrations/0004_yasaihole_stats.sql`
- 元のファイルは claude.ai のアーティファクト「やさいホール」（slug 77313851-d52c-4dcc-b6a1-09b51f6717b2）。取り込むとき、three の読み先（jsdelivr → /vendor）・og:image とアイコンの場所・計測（new/ret/same）を変えた。

## ぺったん！・やさいドロップ・やさいホールの広告（2026-12-29 公開）
- AdSense のディスプレイ広告（固定 300×250）を、タイトル画面と結果画面の下に1枠ずつ。遊んでいる最中の画面には出さない。ボタンの下に置き、隠さない。**ごほうびとは結びつけない**。
- 広告ユニットID は `wrangler.toml` の `ADSENSE_SLOT_PETTAN`・`ADSENSE_SLOT_YASAIDROP`・`ADSENSE_SLOT_YASAIHOLE`（ゲームごと）。空ならそのゲームに広告のコードを一切入れない。
- 仕組み：各ゲームの `<head>` の `<!--ADS_DISPLAY-->` を、サーバーが広告ID・ユニットID の meta、adsbygoogle.js、`/ads-display.js` に置き換える。`public/ads-display.js` は、`.adbox` の枠が画面に見えたときに1回だけ広告を差し込む（隠れた枠には入れない。画面を出し直しても読み直さない）。`?adtest=1` で `data-adtest="on"`。
- 2026-12-29：広告ユニット pettan-300x250（`5830932511`）・yasaidrop-300x250（`5064645752`）・yasaihole-300x250（`2730338487`）を設定して公開。yasaihole のユニットは AdSense のコードでは 350×250 になっていたが、スマホ縦（幅375）のカードに入らないので枠は 300×250 のまま。
- プライバシーポリシー：3本共通の `public/games-privacy.html`（各ゲームの運営表記の横にリンク）。
- ads.txt：どのホストでも Worker が `/ads.txt` を返す（dosukoi と同じ）。自動広告は AdSense の画面でオフにしてある前提（サイトごとの設定。サブドメインに効いているかは未確認）。
- CrazyGames 版の zip には `ads-display.js`・`games-privacy.html` を入れない。

## ゲームの決まりごと
- ボタンは `touch-action:manipulation`（上からでもスクロールできる）。「長押しで抜く」だけ `none`（`button.hold`）。
- 準備画面（`#menu`）を開いている間は、右上の帯（`#top`：音・言語）を手前に出し、準備画面はその下（top:54px）から始める（CSS の `body:has(#menu:not([hidden]))`）。
- 操作：立ち合いだけ引っぱって狙う（離すと立ち合い）。あとは完全オート。顔は常に表示。
- 体力：組み合い・突撃・当たりで減り、離れている間だけ回復。重いほど減りが速い。0で「へたり込み」負け。
- 押し合い（寄り）・張り手・必殺技（共通3種＋品種ごとの専用技）・会心の一撃・空振りでつんのめる・いなし。土俵は30秒後から縮む（保険）。
- モード：VS CPU（相手は土俵に上がるまで秘密。呼び出し演出で発表）、番付チャレンジ（序ノ口〜横綱の全員共通の10人。負けたら序ノ口から）、団体戦（手持ち5体で解放。先に3勝）、今日の横綱（日付で決まる共通の相手）。
- 品種は43種（ざんねん・ふつう・レア・超レア・激レア）。レアほど抜くのに時間がかかる。ちぎれ大根・葉っぱだけ（戦えない）もある。
- 今日の横綱は、その日の星取り（`dailyTry`、端末だけに保存）をシェア文に並べる（例：●●○ 3番目で勝利！）
- 演出：擬音文字（3D位置に追従）、火花、土煙、観客と座布団、吹っ飛び、中継カメラ（初期値）、リプレイ動画（縦長・擬音とカットイン入り）。
- 遅い端末では自動で画質を下げる（40fps未満が続いたら）。
- バランスは自動対戦（数百〜1500試合）で確かめて調整してきた。重さの差が大きくても軽い側が約4割勝てるくらいを目安にしている。

## これからやること
- H5 ゲーム広告の承認が出たら、`H5_REWARD = "on"` にして公開し、本物の広告が出るかを実機で確認する（テスト広告での動作は確認済み）
- 利用者が1日数千人を超えそうなら、Workers の有料プラン（月5ドル）に切り替える
- CrazyGames：開発者アカウントは本人が作り、`npm run build:portal` の zip を投稿する（英語版は対応済み）
- 候補：倒した相手の対戦図鑑、大根以外の野菜（〇〇の陣）、回数パックの課金、品種の追加
