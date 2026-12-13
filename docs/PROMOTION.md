# 広く知ってもらうための手順（2026-12-12 作成）

## 1. ゲームサイト（CrazyGames）に出す

### AdSense との関係（調べた結果）
- **AdSense の入った版を、そのままよそのサイトに載せてはいけない**：AdSense は「よそのページの枠（iframe）の中に広告を出す」ことを規約で禁じている。
- **CrazyGames の中では、CrazyGames の SDK の広告しか出せない**。
- そこで、ゲームサイト向けには **AdSense を外し、CrazyGames の広告に差し替えた別の版** を作る（`npm run build:portal`）。dosukoi.spia-net.com の AdSense はそのまま。
- **Poki は使わない**：Web では Poki だけに置く（独占）条件があるため、dosukoi.spia-net.com と両立しない。
- CrazyGames は独占を求めていない（公式の FAQ では自分のドメインでの公開も認めている。正式な条件は開発者規約の PDF で最終確認する）。

### ゲームサイト版（`npm run build:portal`）の中身
- `dist/crazygames/`（フォルダ）と `dist/yasai-sumo-crazygames.zip`（投稿用）を作る。
- AdSense のコード・広告ID は入れない。自前のサーバー（D1）は使わず、端末だけに保存して遊ぶ。
- 抜く回数＋3回・番付の再挑戦は、CrazyGames のリワード広告で出す（広告の間は音を止める。広告が出せないときはごほうびを渡さない）。
- 取り組みの始まりと終わりに `gameplayStart` / `gameplayStop` を送る。
- シェア文には、ゲームサイトの中のURLを入れない。

### 投稿する前に必要なこと（未対応）
- **英語版**：CrazyGames は英語での表示を必須にしている → 対応済み。ブラウザの言語が日本語以外なら英語で表示し、右上のボタンで切り替えられる（`?lang=en` でも可）。
- CrazyGames の開発者アカウントを作る（本人の作業）：https://developer.crazygames.com/
- 投稿後は QA（審査）を通り、段階的に公開される。最初の段階（Basic）では広告が出ず、収益は出ない。
- ゲームの中から dosukoi.spia-net.com（遊べる Web 版）へのリンクは置けない。プライバシーポリシー・利用規約は例外。

## 2. SNS に出す

ゲームにはすでに、シェア画像（抜いた大根・取り組みの結果）と、縦長のリプレイ動画（🎬 動画）がある。

- **リプレイ動画**：吹っ飛びや会心の一撃、激レア大根の取り組みを、X・TikTok・YouTube ショートに投稿する。縦長なのでそのまま使える。
- **今日の横綱**：全員が同じ相手と戦う。シェアすると、その日の星取り（白星○・黒星●）と「何番目で勝てたか」が並ぶ（例：`●●○ 3番目で勝利！`）。毎日同じ形で投稿できるので、続けて出すと広がりやすい。
- **ハッシュタグ**：`#野菜相撲` で統一する（シェア文に自動で入る）。

投稿文の例：

```
畑から大根を抜いて、土俵でぶつけ合う相撲ゲームを作りました🥬
スマホのブラウザですぐ遊べます（登録なし）
#野菜相撲 #ブラウザゲーム
https://dosukoi.spia-net.com/
```

```
今日の横綱、3番目でやっと勝てた…
●●○ 決まり手は「寄り切り」
#野菜相撲
https://dosukoi.spia-net.com/
```

## 3. 自分のサイトのまま、リワード広告を出す別の道

- **Google アド マネージャーのリワード広告（Web）**：H5 ゲーム広告の承認を待たずに、自分のサイトでリワード広告を出せる仕組み。ただし AdSense とは別に、アド マネージャーのアカウントが要る（作れるかは未確認）。広告を見たかの判定はブラウザ側だけで、サーバーでは確かめられない。
- 実装するなら `watchAd()` に分岐を足す（`portalAd()` と同じ形）。アカウントができたら着手する。

参考：
- AdSense：https://support.google.com/adsense/answer/2768340
- CrazyGames の条件：https://docs.crazygames.com/requirements/intro/
- CrazyGames の広告の条件：https://docs.crazygames.com/requirements/ads/
- Poki：https://sdk.poki.com/
- アド マネージャーのリワード広告：https://support.google.com/admanager/answer/9116812
