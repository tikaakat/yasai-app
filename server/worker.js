import {HoleRoom, HoleHub} from './hole.js';
export {HoleRoom, HoleHub};
/* 野菜相撲 大根の陣：Cloudflare Workers のサーバー
   - /api/* は JSON API。それ以外は public/ のファイル（ゲーム本体。build-static.mjs で組み込み）を返す
   - 抜く（ガチャ）はサーバーで抽選し、回数もサーバーで数える
   - ログインはなし。最初に端末ごとの合言葉（トークン）を発行し、機種変更は引き継ぎコードで移す */
import {roll, vOf} from '../public/daikon.js';
import STATIC from './static.gen.js';

export const RULES = {BOX_MAX: 30, PULLS_PER_DAY: 5, AD_BONUS: 3, ADS_PER_DAY: 5, SHARE_BONUS: 3, SHARES_PER_DAY: 1, HIRYO_PULL: 10,
  HIRYO: {B: 1, N: 1, R: 3, SR: 8, SSR: 20}};
const {BOX_MAX, PULLS_PER_DAY, AD_BONUS, ADS_PER_DAY, SHARE_BONUS, SHARES_PER_DAY, HIRYO_PULL, HIRYO} = RULES;
/* 端末に返す「今日の回数」 */
const gachaOut = (g, used = g.used, extra = {}) => ({left: PULLS_PER_DAY + g.bonus - used, ads: g.ads, adsMax: ADS_PER_DAY, shares: g.shares || 0, sharesMax: SHARES_PER_DAY, day: g.day, ...extra});

/* 日本時間の日付（毎日0時に抜く回数が回復する） */
const jstDay = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
/* 予測されにくい乱数 */
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
const fail = (status, error) => json({error}, status);
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');

async function auth(req, db) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) return null;
  return db.prepare('SELECT * FROM users WHERE token_hash=?').bind(await sha256(token)).first();
}
async function gachaRow(db, uid) {
  const day = jstDay();
  const [, r] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO gacha(user_id,day) VALUES(?,?)').bind(uid, day),
    db.prepare('SELECT * FROM gacha WHERE user_id=? AND day=?').bind(uid, day)]);
  return r.results[0];
}
const left = g => PULLS_PER_DAY + g.bonus - g.used;

async function state(db, u) {
  const [{results: rows}, g] = await Promise.all([
    db.prepare('SELECT uid,data,w,l,at FROM box WHERE user_id=? ORDER BY at').bind(u.id).all(),
    gachaRow(db, u.id)]);
  const box = rows.map(r => ({...JSON.parse(r.data), uid: r.uid, w: r.w, l: r.l, at: r.at}));
  return {box, active: u.active, team: JSON.parse(u.team), hiryo: u.hiryo, dex: JSON.parse(u.dex), bz: JSON.parse(u.bz),
    daily: JSON.parse(u.daily), pending: u.pending ? JSON.parse(u.pending) : null,
    gacha: gachaOut(g), rules: RULES};
}
async function addToBox(db, u, d) {
  const uid = crypto.randomUUID(), at = Date.now();
  await db.prepare('INSERT INTO box(uid,user_id,data,at) VALUES(?,?,?,?)').bind(uid, u.id, JSON.stringify(d), at).run();
  if (!u.active) await db.prepare('UPDATE users SET active=? WHERE id=?').bind(uid, u.id).run();
  return {...d, uid, w: 0, l: 0, at};
}
const boxCount = async (db, u) => (await db.prepare('SELECT COUNT(*) n FROM box WHERE user_id=?').bind(u.id).first()).n;

const routes = {
  /* 新しい端末：アカウントと合言葉を作る。同じ接続元からの連打は断る（無料枠の書き込みを守る） */
  async 'POST /api/register'(req, db, u, body, env) {
    if (env.REG_LIMIT) {
      const ip = req.headers.get('cf-connecting-ip') || 'unknown';
      const {success} = await env.REG_LIMIT.limit({key: ip});
      if (!success) return fail(429, 'too_many');
    }
    const id = crypto.randomUUID(), token = newToken();
    await db.prepare('INSERT INTO users(id,token_hash,created_at) VALUES(?,?,?)').bind(id, await sha256(token), Date.now()).run();
    return json({token});
  },
  async 'GET /api/state'(req, db, u) { return json(await state(db, u)) },

  /* 抜く：回数（または肥料）を使ってサーバーで抽選する */
  async 'POST /api/pull'(req, db, u, body) {
    if (u.pending) return fail(409, 'pending');
    /* 往復を減らすため、読むのも書くのもまとめて1回ずつ（db.batch） */
    const day = jstDay();
    const [, gr, cr] = await db.batch([
      db.prepare('INSERT OR IGNORE INTO gacha(user_id,day) VALUES(?,?)').bind(u.id, day),
      db.prepare('SELECT * FROM gacha WHERE user_id=? AND day=?').bind(u.id, day),
      db.prepare('SELECT COUNT(*) n FROM box WHERE user_id=?').bind(u.id)]);
    const g = gr.results[0], n = cr.results[0].n, w = [];
    let hiryo = u.hiryo, used = g.used;
    if (body.hiryo) {
      if (u.hiryo < HIRYO_PULL) return fail(403, 'no_hiryo');
      w.push(db.prepare('UPDATE users SET hiryo=hiryo-? WHERE id=?').bind(HIRYO_PULL, u.id)); hiryo -= HIRYO_PULL;
    } else if (n > 0) {
      /* 最初の1本は無料 */
      if (left(g) <= 0) return fail(403, 'no_pulls');
      w.push(db.prepare('UPDATE gacha SET used=used+1 WHERE user_id=? AND day=?').bind(u.id, day)); used++;
    }
    const d = roll(null, n === 0, rnd);
    const dex = JSON.parse(u.dex), id = vOf(d).id, e = dex[id] || {n: 0}, isNew = e.n === 0;
    e.n++; if (!e.d || d.kg > e.d.kg) e.d = d; dex[id] = e;
    w.push(db.prepare('UPDATE users SET dex=? WHERE id=?').bind(JSON.stringify(dex), u.id));
    let daikon = d, added = false, pending = false, active = u.active;
    if (!d.leafOnly) {
      if (n < BOX_MAX) {
        const uid = crypto.randomUUID(), at = Date.now();
        w.push(db.prepare('INSERT INTO box(uid,user_id,data,at) VALUES(?,?,?,?)').bind(uid, u.id, JSON.stringify(d), at));
        if (!u.active) { w.push(db.prepare('UPDATE users SET active=? WHERE id=?').bind(uid, u.id)); active = uid }
        daikon = {...d, uid, w: 0, l: 0, at}; added = true;
      } else { w.push(db.prepare('UPDATE users SET pending=? WHERE id=?').bind(JSON.stringify(d), u.id)); pending = true }
    }
    await db.batch(w);
    /* 手持ち全部は返さない（端末側で足す） */
    return json({daikon, added, pending, isNew, active, hiryo, gacha: gachaOut(g, used)});
  },
  /* 手持ち満杯で抜いた子：肥料にする／誰かと入れ替える */
  async 'POST /api/pending'(req, db, u, body) {
    if (!u.pending) return fail(409, 'no_pending');
    const d = JSON.parse(u.pending);
    if (body.action === 'swap') {
      if (!body.release || body.release === u.active) return fail(400, 'bad_release');
      const r = await db.prepare('SELECT data FROM box WHERE uid=? AND user_id=?').bind(body.release, u.id).first();
      if (!r) return fail(404, 'not_found');
      await db.prepare('DELETE FROM box WHERE uid=?').bind(body.release).run();
      await db.prepare('UPDATE users SET hiryo=hiryo+?, pending=NULL, team=? WHERE id=?')
        .bind(HIRYO[vOf(JSON.parse(r.data)).t], JSON.stringify(JSON.parse(u.team).map(x => x === body.release ? null : x)), u.id).run();
      const added = await addToBox(db, u, d);
      return json({daikon: added, state: await state(db, await db.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first())});
    }
    await db.prepare('UPDATE users SET hiryo=hiryo+?, pending=NULL WHERE id=?').bind(HIRYO[vOf(d).t], u.id).run();
    return json({state: await state(db, await db.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first())});
  },
  async 'POST /api/active'(req, db, u, body) {
    const r = await db.prepare('SELECT uid FROM box WHERE uid=? AND user_id=?').bind(body.uid, u.id).first();
    if (!r) return fail(404, 'not_found');
    await db.prepare('UPDATE users SET active=? WHERE id=?').bind(body.uid, u.id).run();
    return json({ok: true});
  },
  /* 肥料にする（戦っている子は不可） */
  async 'POST /api/release'(req, db, u, body) {
    const uids = (body.uids || []).filter(x => x !== u.active).slice(0, BOX_MAX);
    let got = 0;
    for (const uid of uids) {
      const r = await db.prepare('SELECT data FROM box WHERE uid=? AND user_id=?').bind(uid, u.id).first();
      if (!r) continue;
      got += HIRYO[vOf(JSON.parse(r.data)).t];
      await db.prepare('DELETE FROM box WHERE uid=?').bind(uid).run();
    }
    const team = JSON.parse(u.team).map(x => uids.includes(x) ? null : x);
    await db.prepare('UPDATE users SET hiryo=hiryo+?, team=? WHERE id=?').bind(got, JSON.stringify(team), u.id).run();
    return json({hiryo: u.hiryo + got});
  },
  async 'POST /api/team'(req, db, u, body) {
    const team = (body.uids || []).slice(0, 5).map(x => typeof x === 'string' ? x : null);
    await db.prepare('UPDATE users SET team=? WHERE id=?').bind(JSON.stringify(team), u.id).run();
    return json({ok: true});
  },
  /* 取組の結果：勝敗・番付・今日の横綱 */
  async 'POST /api/result'(req, db, u, body) {
    if (body.uid) await db.prepare(`UPDATE box SET ${body.win ? 'w=w+1' : 'l=l+1'} WHERE uid=? AND user_id=?`).bind(body.uid, u.id).run();
    if (body.mode === 'banzuke' && Number.isInteger(body.rank) && body.rank >= 0 && body.rank <= 9 && body.win) {
      const bz = JSON.parse(u.bz); bz.best = Math.max(bz.best, body.rank); if (body.rank === 9) bz.clears = (bz.clears || 0) + 1;
      await db.prepare('UPDATE users SET bz=? WHERE id=?').bind(JSON.stringify(bz), u.id).run();
    }
    if (body.mode === 'daily' && body.win && typeof body.day === 'string' && body.day.length <= 12) {
      const dl = JSON.parse(u.daily); dl[body.day] = true;
      await db.prepare('UPDATE users SET daily=? WHERE id=?').bind(JSON.stringify(dl), u.id).run();
    }
    return json({ok: true});
  },
  /* 広告を見た：抜く回数＋3（1日の上限あり）。
     本番では広告サービスの「見終わった」証明をここで確かめる（H5 Games Ads は証明がないので回数上限で守る） */
  async 'POST /api/ad'(req, db, u) {
    const g = await gachaRow(db, u.id);
    if (g.ads >= ADS_PER_DAY) return fail(403, 'ad_limit');
    await db.prepare('UPDATE gacha SET ads=ads+1, bonus=bonus+? WHERE user_id=? AND day=?').bind(AD_BONUS, u.id, g.day).run();
    return json({gacha: gachaOut({...g, ads: g.ads + 1, bonus: g.bonus + AD_BONUS})});
  },
  /* シェアした：抜く回数＋3回（1日1回）。シェアしたかは確かめられないので、端末の申告を信じる */
  async 'POST /api/share'(req, db, u) {
    const g = await gachaRow(db, u.id);
    if ((g.shares || 0) >= SHARES_PER_DAY) return fail(403, 'share_limit');
    await db.prepare('UPDATE gacha SET shares=shares+1, bonus=bonus+? WHERE user_id=? AND day=?').bind(SHARE_BONUS, u.id, g.day).run();
    return json({gacha: gachaOut({...g, shares: (g.shares || 0) + 1, bonus: g.bonus + SHARE_BONUS})});
  },
  /* 機種変更：引き継ぎコードを発行（24時間有効）→ 新しい端末で入力 */
  async 'POST /api/transfer/issue'(req, db, u) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = [...crypto.getRandomValues(new Uint8Array(8))].map(x => abc[x % abc.length]).join('');
    await db.prepare('DELETE FROM transfer WHERE user_id=? OR expires<?').bind(u.id, Date.now()).run();
    await db.prepare('INSERT INTO transfer(code,user_id,expires) VALUES(?,?,?)').bind(code, u.id, Date.now() + 864e5).run();
    return json({code});
  },
  async 'POST /api/transfer/redeem'(req, db, u, body) {
    const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const t = await db.prepare('SELECT * FROM transfer WHERE code=? AND expires>?').bind(code, Date.now()).first();
    if (!t) return fail(404, 'bad_code');
    /* 古い端末の合言葉は使えなくなる */
    const token = newToken();
    await db.prepare('UPDATE users SET token_hash=? WHERE id=?').bind(await sha256(token), t.user_id).run();
    await db.prepare('DELETE FROM transfer WHERE code=?').bind(code).run();
    return json({token});
  },
};
/* ぺったん！の遊ばれ方の数（日本時間の日ごと・種類ごとの回数だけ。端末や人は記録しない） */
const PETTAN_EV = new Set(['open', 'new', 'ret', 'same', 'play', 'mochi', 'kine', 'daily', 'round', 'share', 'image']);
routes['POST /api/pettan'] = async (req, db, u, body) => {
  if (!PETTAN_EV.has(body.e)) return fail(400, 'bad_event');
  await db.prepare('INSERT INTO pettan_stats (day, ev, n) VALUES (?, ?, 1) ON CONFLICT(day, ev) DO UPDATE SET n = n + 1').bind(jstDay(), body.e).run();
  return json({ok: true});
};

/* やさいドロップの遊ばれ方の数（ぺったん！と同じ形。端末や人は記録しない） */
const DROP_EV = new Set(['open', 'new', 'ret', 'same', 'start_cpu', 'start_net', 'win', 'lose', 'draw', 'share']);
routes['POST /api/vs/ev'] = async (req, db, u, body) => {
  if (!DROP_EV.has(body.e)) return fail(400, 'bad_event');
  await db.prepare('INSERT INTO yasaidrop_stats (day, ev, n) VALUES (?, ?, 1) ON CONFLICT(day, ev) DO UPDATE SET n = n + 1').bind(jstDay(), body.e).run();
  return json({ok: true});
};

/* やさいホールの遊ばれ方の数（ぺったん！と同じ形。端末や人は記録しない） */
const HOLE_EV = new Set(['open', 'new', 'ret', 'same', 'start_rand', 'start_friend', 'start_cpu', 'end_net', 'end_cpu', 'place1', 'place2', 'place3', 'place4', 'place5', 'place6', 'share', 'image']);
routes['POST /api/hole/ev'] = async (req, db, u, body) => {
  if (!HOLE_EV.has(body.e)) return fail(400, 'bad_event');
  await db.prepare('INSERT INTO yasaihole_stats (day, ev, n) VALUES (?, ?, 1) ON CONFLICT(day, ev) DO UPDATE SET n = n + 1').bind(jstDay(), body.e).run();
  return json({ok: true});
};

const OPEN = new Set(['POST /api/register', 'POST /api/transfer/redeem', 'POST /api/pettan', 'POST /api/vs/ev', 'POST /api/hole/ev']);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    /* 広告サービスが読む ads.txt（広告ID を設定したときだけ） */
    if (url.pathname === '/ads.txt') {
      const c = env.ADSENSE_CLIENT || '';
      if (!/^ca-pub-\d+$/.test(c)) return new Response('not found', {status: 404});
      return new Response(`google.com, ${c.slice(3)}, DIRECT, f08c47fec0942fa0\n`, {headers: {'content-type': 'text/plain'}});
    }
    if (!url.pathname.startsWith('/api/')) {
      /* ゲーム本体（public/ を組み込んだもの）を返す */
      /* ぺったん！（餅つき）：pettan.spia-net.com の / と、どのホストでも /pettan/ で出す */
      let path = url.pathname;
      if (url.hostname.startsWith('pettan.') && (path === '/' || path === '/index.html')) path = '/pettan/index.html';
      if (path === '/pettan' || path === '/pettan/') path = '/pettan/index.html';
      /* やさいドロップ：yasaidrop.spia-net.com の / と、どのホストでも /yasaidrop/ で出す */
      if (url.hostname.startsWith('yasaidrop.') && (path === '/' || path === '/index.html')) path = '/yasaidrop/index.html';
      if (path === '/yasaidrop' || path === '/yasaidrop/') path = '/yasaidrop/index.html';
      /* やさいホール：yasaihole.spia-net.com の / と、どのホストでも /yasaihole/ で出す */
      if (url.hostname.startsWith('yasaihole.') && (path === '/' || path === '/index.html')) path = '/yasaihole/index.html';
      if (path === '/yasaihole' || path === '/yasaihole/') path = '/yasaihole/index.html';
      const f = STATIC[path === '/' ? '/index.html' : path];
      if (!f) return new Response('not found', {status: 404});
      /* 画像は base64 で組み込んであるので戻す。HTML の %ORIGIN% は公開先のURLに置き換える（シェア用の画像URL） */
      const client = /^ca-pub-\d+$/.test(env.ADSENSE_CLIENT || '') ? env.ADSENSE_CLIENT : '';
      /* 広告のコードは Google のヘルプどおり <head> に直接書く。?adtest=1 ならテストモード */
      const adsHead = client ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"${url.searchParams.get('adtest') === '1' ? ' data-adbreak-test="on"' : ''}></script>\n<script>window.adsbygoogle = window.adsbygoogle || []; var adBreak = adConfig = function(o) {adsbygoogle.push(o);}</script>` : '';
      /* H5_REWARD：H5 ゲーム広告（リワード）を使うか。承認されるまでは off。ADSENSE_SLOT_MENU：準備画面のディスプレイ広告 */
      const h5 = env.H5_REWARD === 'on' ? 'on' : 'off', slot = /^\d+$/.test(env.ADSENSE_SLOT_MENU || '') ? env.ADSENSE_SLOT_MENU : '';
      /* ぺったん！・やさいドロップ・やさいホールのディスプレイ広告：ゲームごとの広告ユニットID（空なら広告を出さない）。public/ads-display.js が差し込む */
      const gameSlot = {pettan: env.ADSENSE_SLOT_PETTAN, yasaidrop: env.ADSENSE_SLOT_YASAIDROP, yasaihole: env.ADSENSE_SLOT_YASAIHOLE}[path.split('/')[1]] || '';
      const adsDisplay = client && /^\d+$/.test(gameSlot) ? `<meta name="ads-client" content="${client}">\n<meta name="ads-slot" content="${gameSlot}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>\n<script src="/ads-display.js" defer></script>` : '';
      const body = f.b64 ? Uint8Array.from(atob(f.b64), c => c.charCodeAt(0)) : f.body.replaceAll('%ORIGIN%', url.origin).replaceAll('%ADSENSE_CLIENT%', client).replace('<!--ADS_HEAD-->', adsHead).replace('<!--ADS_DISPLAY-->', adsDisplay).replaceAll('%H5_REWARD%', h5).replaceAll('%ADSENSE_SLOT_MENU%', client ? slot : '');
      return new Response(body, {headers: {'content-type': f.type, 'cache-control': f.b64 ? 'public, max-age=86400' : 'public, max-age=60'}});
    }
    /* やさいドロップのネット対戦（WebSocket）。?room=合言葉 で友だち対戦。組むのは Durable Object（VsHub） */
    if (url.pathname === '/api/vs/ws') {
      const room = (url.searchParams.get('room') || '').toLowerCase();
      if (room && !/^[a-z0-9]{3,12}$/.test(room)) return new Response('bad room', {status: 400});
      return env.VS_HUB.get(env.VS_HUB.idFromName(room ? 'room-' + room : 'lobby')).fetch(req);
    }
    /* やさいホールのネット対戦（部屋は HoleRoom、部屋決めとランキングは HoleHub） */
    if (url.pathname === '/api/hole/ws') {
      const room = (url.searchParams.get('room') || '').toLowerCase();
      if (!/^(r-[a-z0-9]{6,12}|f-[a-z0-9]{3,12})$/.test(room)) return new Response('bad room', {status: 400});
      const u = new URL(req.url); u.searchParams.set('room', room);
      return env.HOLE_ROOM.get(env.HOLE_ROOM.idFromName(room)).fetch(new Request(u, req));
    }
    if (url.pathname === '/api/hole/join' && req.method === 'POST') return env.HOLE_HUB.get(env.HOLE_HUB.idFromName('hub')).fetch(new Request('https://hub/join', {method: 'POST', headers: req.headers}));
    if (url.pathname === '/api/hole/rank' && req.method === 'GET') return env.HOLE_HUB.get(env.HOLE_HUB.idFromName('hub')).fetch('https://hub/rank');
    if (url.pathname === '/api/health') return json({ok: true});
    const key = `${req.method} ${url.pathname}`, h = routes[key];
    if (!h) return fail(404, 'not_found');
    let body = {};
    if (req.method === 'POST') { try { body = await req.json() } catch { body = {} } }
    let u = null;
    if (!OPEN.has(key)) { u = await auth(req, env.DB); if (!u) return fail(401, 'unauthorized') }
    try { return await h(req, env.DB, u, body, env) } catch (e) { console.error(e); return fail(500, 'server_error') }
  },
};

/* やさいドロップの対戦の組み合わせ（Durable Object）。2人ずつ組んで、盤面(s)・土だま(a)・終わり(over)だけを相手に中継する */
const VS_ALLOWED = new Set(['s', 'a', 'over']);
const VS_NAMES = ['トマト農家', 'なす農家', 'きゅうり農家', 'かぼちゃ農家', 'ピーマン農家', 'たまねぎ農家', 'キャベツ農家', 'だいこん農家'];
export class VsHub {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', {status: 426});
    const {0: client, 1: server} = new WebSocketPair();
    const id = crypto.randomUUID().slice(0, 8);
    const name = VS_NAMES[Math.floor(Math.random() * VS_NAMES.length)] + (Math.floor(Math.random() * 900) + 100);
    this.ctx.acceptWebSocket(server, [id]);
    /* 待っている人がいれば組む */
    const waiting = this.ctx.getWebSockets().filter(w => {
      if (w === server) return false;
      const a = w.deserializeAttachment();
      return a && !a.peer && a.id !== id;
    });
    if (waiting.length) {
      const w = waiting[0], a = w.deserializeAttachment(), seed = (Math.random() * 2 ** 31) | 0;
      a.peer = id; w.serializeAttachment(a);
      server.serializeAttachment({id, name, peer: a.id});
      try { w.send(JSON.stringify({t: 'match', seed, you: 0, opp: name})) } catch {}
      server.send(JSON.stringify({t: 'match', seed, you: 1, opp: a.name}));
    } else server.serializeAttachment({id, name, peer: null});
    return new Response(null, {status: 101, webSocket: client});
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 4000) return;
    const a = ws.deserializeAttachment();
    if (!a || !a.peer) return;
    let m; try { m = JSON.parse(msg) } catch { return }
    if (!m || !VS_ALLOWED.has(m.t)) return;
    for (const p of this.ctx.getWebSockets(a.peer)) { try { p.send(msg) } catch {} }
  }
  webSocketClose(ws) { this.bye(ws) }
  webSocketError(ws) { this.bye(ws) }
  bye(ws) {
    const a = ws.deserializeAttachment();
    if (a && a.peer) for (const p of this.ctx.getWebSockets(a.peer)) { try { p.send('{"t":"bye"}') } catch {} }
    try { ws.close(1000, 'bye') } catch {}
  }
}
