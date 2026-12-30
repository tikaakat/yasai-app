/* ゲームサイト GameDistribution に出す版を、4本それぞれ dist/gamedistribution/<名前>/ と <名前>.zip に作る。
   - AdSense のコード・広告ID は入れない（そのサイトでは GD の SDK の広告だけ）
   - GD の HTML5 SDK を public/portal-gd.js から読む。Game ID は gamedistribution.json（空なら広告は出ない）
   - 広告は「始める・もう一回・次へ」などのボタンを押したときだけ（各ゲームの brk()/battle()）。広告の間は portal-gd.js が音を止める
   - zip の一番上に index.html。読み込み先（/vendor/... など）は相対パスに直す
   - 外へのリンク（Xでシェア・運営・プライバシー）と、そのサイトでは動かない機能は CSS で隠す
   使い方：npm run build:gd */
import {cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const root = new URL('../', import.meta.url).pathname;
const pub = root + 'public/';
const base = root + 'dist/gamedistribution/';
const ids = JSON.parse(readFileSync(root + 'gamedistribution.json', 'utf8'));

/* 各ゲームに入れるもの・隠すもの */
const GAMES = {
  /* 野菜相撲：CrazyGames 版と同じ「ゲームサイト版」の作り（端末だけに保存・すぐ取組・押すボタン・回数の上限なし） */
  dosukoi: {dir: '', files: ['index.html', 'daikon.js', 'icon.png'], vendor: ['three/three.module.min.js', 'three/LICENSE.txt'], mark: '<!--ADS_HEAD-->', hide: ''},
  /* ぺったん！：Xでシェアと運営表記（外へのリンク）を隠す */
  pettan: {dir: 'pettan/', vendor: ['three/three.module.min.js', 'three/LICENSE.txt'], mark: '<!--ADS_DISPLAY-->', hide: '#share,#foot'},
  /* やさいドロップ：ネット対戦（ランダム）は本番のサーバー（yasaidrop.spia-net.com）につなぐ。
     友だち対戦は合言葉のリンクが配信先の外を指すので隠す */
  yasaidrop: {dir: 'yasaidrop/', vendor: ['matter'], mark: '<!--ADS_DISPLAY-->', hide: '#bRoom,#share,#foot',
    head: '<meta name="net-host" content="yasaidrop.spia-net.com">'},
  /* やさいホール：CPU 戦だけ（ネット対戦の部屋決め /api/hole/join とランキングは、よそのサイトからは呼べない）。
     都道府県・ランキング・シェア・運営表記も隠す */
  yasaihole: {dir: 'yasaihole/', vendor: ['three/three.module.min.js', 'three/LICENSE.txt', 'three/addons'], mark: '<!--ADS_DISPLAY-->',
    hide: '#bRand,#bFriend,#title .row:has(#pref),#rank,#credit,#bShare'},
};

rmSync(base, {recursive: true, force: true});
for (const [name, g] of Object.entries(GAMES)) {
  const out = base + name + '/';
  mkdirSync(out, {recursive: true});
  if (g.files) for (const f of g.files) cpSync(pub + f, out + f);
  else cpSync(pub + g.dir, out, {recursive: true});
  for (const v of g.vendor) if (existsSync(pub + 'vendor/' + v)) cpSync(pub + 'vendor/' + v, out + 'vendor/' + v, {recursive: true});
  cpSync(pub + 'portal-gd.js', out + 'portal-gd.js');
  /* SNS 向けの画像（og）は使わないので入れない */
  for (const f of ['og.png', 'og.jpg']) rmSync(out + f, {force: true});

  const id = String(ids[name] || '');
  if (id && !/^[0-9a-f]{32}$/i.test(id)) throw new Error(name + ' の Game ID の形がちがいます（32文字の英数字）：' + id);
  let html = readFileSync(out + 'index.html', 'utf8');
  if (!html.includes(g.mark)) throw new Error(name + '：index.html に ' + g.mark + ' がありません');
  const head = `<meta name="portal" content="gamedistribution">\n<meta name="gd-game-id" content="${id}">\n${g.head || ''}`
    + (g.hide ? `\n<style>${g.hide}{display:none!important}</style>` : '') + '\n<script src="portal-gd.js"></script>';
  html = html.replace(g.mark, head).replace('<!--ADS_DISPLAY-->', '').replace('<!--ADS_HEAD-->', '')
    .replaceAll('%ADSENSE_CLIENT%', '').replaceAll('%ADSENSE_SLOT_MENU%', '').replaceAll('%H5_REWARD%', 'off')
    .replaceAll('%ORIGIN%', '')
    /* 野菜相撲の中にある AdSense の読み込み（広告ID が無いと動かない）も、配信先の審査で誤解されないよう URL ごと消す */
    .replaceAll('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=', '')
    /* 絶対パスを相対パスに（配信先では https://html5.gamedistribution.com/<ID>/ の下に置かれる） */
    .replaceAll('"/vendor/', '"./vendor/')
    .replaceAll(`"/${g.dir}icon.png"`, '"icon.png"');
  /* SNS 向けの meta（og:・twitter:）は外す */
  html = html.replace(/^<meta (property="og:|name="twitter:)[^\n]*\n/gm, '');
  if (/ca-pub-\d|%[A-Z_]+%|googlesyndication|src="[^"]*adsbygoogle|ads-display\.js/.test(html)) throw new Error(name + '：広告ID・AdSense・置き換え用の文字が残っています');
  if (/(src|href)=["']\/[^/]|["']\/vendor\//.test(html.replace(/<a [^>]*>/g, ''))) throw new Error(name + '：絶対パスの読み込みが残っています');
  writeFileSync(out + 'index.html', html);
  if (!id) console.warn(`  ${name}：Game ID が空です（gamedistribution.json）。このままでは広告が出ません`);
  execFileSync('zip', ['-qr', `../${name}.zip`, '.'], {cwd: out});
  console.log(`作りました：dist/gamedistribution/${name}/ と ${name}.zip`);
}
