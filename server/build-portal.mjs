/* ゲームサイト（CrazyGames）に投稿する版を dist/crazygames/ と dist/yasai-sumo-crazygames.zip に作る。
   - AdSense のコードと広告ID は入れない（そのサイトでは、そのサイトの SDK の広告しか出してはいけない。
     AdSense も「よそのページの枠の中に広告を出す」のは規約違反）
   - 自前のサーバー（D1）は使わず、端末だけに保存して遊ぶ
   - CrazyGames の SDK を読み込み、リワード広告（抜く回数＋3回など）をそのサイトの広告で出す
   使い方：npm run build:portal */
import {cpSync, rmSync, readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const pub = new URL('../public/', import.meta.url).pathname;
const dist = new URL('../dist/', import.meta.url).pathname;
const out = dist + 'crazygames/';
rmSync(dist, {recursive: true, force: true});
mkdirSync(out, {recursive: true});
cpSync(pub, out, {recursive: true});

const SDK = '<meta name="portal" content="crazygames">\n<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
let html = readFileSync(out + 'index.html', 'utf8');
for (const k of ['<!--ADS_HEAD-->']) if (!html.includes(k)) throw new Error('index.html に ' + k + ' がありません');
html = html.replace('<!--ADS_HEAD-->', SDK)
  .replaceAll('%ADSENSE_CLIENT%', '').replaceAll('%ADSENSE_SLOT_MENU%', '').replaceAll('%H5_REWARD%', 'off')
  /* シェア用の画像URL（og:image など）は、そのサイトでは使わないので空にする */
  .replaceAll('%ORIGIN%', '');
if (/ca-pub-\d|%[A-Z_]+%/.test(html)) throw new Error('広告ID か置き換え用の文字（%...%）が残っています');
writeFileSync(out + 'index.html', html);
/* 規約・プライバシーポリシーは日本語だけで、dosukoi.spia-net.com（自前のサーバーと AdSense）向けの内容なので入れない。
   この版は SDK 以外で個人データを集めない。ゲームの中からもリンクしていない */
for (const f of ['privacy.html', 'terms.html']) rmSync(out + f, {force: true});
/* ぺったん！・やさいドロップ・やさいホール（別のゲーム）は CrazyGames 版に入れない */
rmSync(out + 'pettan', {recursive: true, force: true});
rmSync(out + 'yasaidrop', {recursive: true, force: true});
rmSync(out + 'yasaihole', {recursive: true, force: true});
rmSync(out + 'ads-display.js', {force: true});
rmSync(out + 'games-privacy.html', {force: true});
rmSync(out + 'vendor/three/addons', {recursive: true, force: true});
rmSync(out + 'vendor/matter', {recursive: true, force: true});
if (/(terms|privacy)\.html/.test(html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').match(/if\(PORTAL\)\{[\s\S]*?\}else /)?.[0] || '')) throw new Error('CrazyGames 版の準備画面に規約・プライバシーへのリンクが残っています');
execFileSync('zip', ['-qr', '../yasai-sumo-crazygames.zip', '.'], {cwd: out});
console.log('作りました：dist/crazygames/ と dist/yasai-sumo-crazygames.zip');
