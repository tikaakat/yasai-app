# GameDistribution に出す準備（2026-12-29）

GameDistribution（以下 GD）に4本を出すための版・説明文・表紙画像。**登録・アップロードはまだしていない**（アカウントの作成と規約への同意は本人が行う）。

## 作り方
1. GD の管理画面でゲームを登録すると、ゲームごとに Game ID（32文字の英数字）が出る
2. `gamedistribution.json` の該当する欄に Game ID を入れる
3. `npm run build:gd` → `dist/gamedistribution/<名前>.zip`（4本）ができる。zip の一番上に `index.html`
4. GD の管理画面に zip をアップロードし、そこで開いた画面で広告（テスト広告）を最後まで1回見る（SDK の動作確認。GD の説明どおり）

Game ID が空でも zip は作れるが、広告は出ない（ビルドで注意が出る）。

## 版の中身
| | 野菜相撲 | ぺったん！ | やさいドロップ | やさいホール |
|---|---|---|---|---|
| zip | dosukoi.zip | pettan.zip | yasaidrop.zip | yasaihole.zip |
| 最初の表示 | 英語（右上で日本語にできる） | 英語のみ | 英語のみ | 英語のみ |
| 広告を出すボタン | 取組を始める・もう一回・次の相手 | Play・相手を選ぶ・Daily・Again | CPU の強さ・Play online・Again | PLAY・Again |
| リワード広告 | 番付チャレンジで負けたときの再挑戦（1回） | なし | なし | なし |
| ネット対戦 | なし | なし | **あり**（本番のサーバー yasaidrop.spia-net.com につなぐ。つながらなければ CPU） | **なし**（CPU 戦だけ） |
| 隠したもの | （CrazyGames 版と同じ。規約・プライバシーのリンクなし） | Xでシェア・運営表記 | 友だち対戦・Xでシェア・運営表記 | ネット対戦・友だち・都道府県・ランキング・シェア・運営表記 |
| 保存 | 端末（localStorage） | 端末 | 端末 | 端末 |

- 広告は GD の SDK（`https://html5.api.gamedistribution.com/main.min.js`）だけ。AdSense のコードと広告ID は入れない（ビルドで残っていないか調べている）。
- 広告は**ボタンを押したときだけ**、遊んでいる最中は出さない。押すたびに出るのではなく、間隔は SDK が決める。
- 広告の間（`SDK_GAME_PAUSE`〜`SDK_GAME_START`）は `public/portal-gd.js` がページの音をすべて止める。ゲームは広告が終わってから始まるので、遊んでいる途中で止まることはない。
- SDK が読めない（広告ブロックなど）ときは、広告なしでそのまま始まる。
- 野菜相撲は CrazyGames 版と同じ「ゲームサイト版」の作り（すぐ取組・押すボタン・抜く回数の上限なし）。
- やさいホールのネット対戦を GD 版で使うには、`/api/hole/join` と `/api/hole/rank` が別のサイトから呼べるようにする（CORS）必要がある。今回はサーバーを変えていない。
- やさいドロップのネット対戦は、dosukoi・yasaidrop.spia-net.com で遊んでいる人とも組まれる（同じ部屋決め）。

## 表紙画像
`docs/gamedistribution/<名前>/cover-<幅>x<高さ>.jpg`：512×512・512×384・512×340・1280×720・1280×550。
GD が求める大きさは公式の資料で確かめられなかった（第三者が作ったテンプレートに載っていた大きさで作った）。登録画面で求められる大きさが違えば作り直す。

## 説明文（英語）

### Veggie Sumo: Daikon Showdown（野菜相撲）
- **Short:** Pull a daikon from the field and send it into the sumo ring!
- **Description:**
  Pull radishes from the field and turn them into sumo wrestlers! Every daikon is different: heavy ones push hard, light ones are fast, and rare ones have special moves. Drag back to aim your charge, then tap PUSH when your opponent wobbles to shove them out of the ring. Climb the ranks from Jonokuchi to Yokozuna, collect 43 varieties, and win team battles with five of your best.
- **Controls:** Drag your wrestler back and release to charge at the start of the bout. Tap PUSH (or press Space) when the button glows to shove your opponent. Everything else is automatic.
- **Genre / tags:** Sports, Casual / sumo, fighting, collection, vegetables, 3D, Japan

### Pettan! Mochi vs Mallet（ぺったん！）
- **Short:** A New Year mochi-pounding battle. Be the mochi or swing the mallet!
- **Description:**
  It is mochi-pounding time! Play as the mochi and stretch, dodge and slip away from the mallet for 30 seconds, or grab the mallet and pound the mochi while your partner turns it. Face 8 CPU opponents with their own tricks, try the daily bout, and fill your mochi book with 29 results.
- **Controls:** Mochi: hold to stretch, release at the last moment to dodge. Mallet: tap the right side to pound, the left side to fake.
- **Genre / tags:** Casual, Arcade / timing, reflex, food, Japan, New Year, 3D

### Veggie Drop: Merge & Battle（やさいドロップ）
- **Short:** Drop veggies, merge them, and bury your rival in dirt!
- **Description:**
  A 2-minute versus puzzle. Drop vegetables into your box; two of the same kind merge into a bigger one. Big merges and chains send dirt clods to your opponent's box. Overflow the line and you lose; when time is up, the higher score wins. Play online against real players or against three levels of CPU.
- **Controls:** Slide to aim, release to drop. (Mouse: move and click.)
- **Genre / tags:** Puzzle, Multiplayer / merge, versus, physics, vegetables

### Veggie Hole: Swallow the Whole Farm（やさいホール）
- **Short:** You are a hole. Swallow veggies, tractors, barns and other holes!
- **Description:**
  Move your hole around the farm and swallow everything smaller than you: edamame, tomatoes, pumpkins, tractors, greenhouses, even the water tower. Grow bigger, swallow the other holes, and finish first in a 90-second match against 5 CPU players. Watch for the veggie delivery truck and the double-point harvest festival at the end!
- **Controls:** Drag to move your hole. Double-tap and hold to dash (you shrink a little).
- **Genre / tags:** Casual, .io / hole, grow, eat, farm, 3D

## 出すのに向くか（審査の見込み・未確認）
- **野菜相撲・ぺったん！**：題材も遊び方も独自。似た人気作は思い当たらない。
- **やさいドロップ**：「同じものをくっつけて大きくする」落ち物パズル（スイカゲームの系統）。GD にはこの系統のゲームが多い。絵・名前は独自で、相手に土を送る対戦が違いだが、数が多いぶん目立ちにくい。
- **やさいホール**：「穴になって飲みこむ」（Hole.io の系統）。こちらも GD に似たゲームが多い。
- ドロップとホールは、遊び方が人気作と同じ系統なので、審査で「よくあるゲーム」とみなされる心配はある。ただ、ほかの作品の名前・絵・音は使っていない。出す順番は、独自の野菜相撲とぺったん！を先にするのがよい。
