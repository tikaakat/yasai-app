// やさいホール 対戦サーバー（Durable Object 2種。振り分けは server/worker.js）
// - POST /api/hole/join          ランダム対戦の部屋名をもらう（5秒ごとに同じ部屋へ寄せる）
// - GET  /api/hole/ws?room=NAME  部屋につなぐ（r-xxxx: ランダム, f-合言葉: 友だち）
// - GET  /api/hole/rank          今週の都道府県対抗ランキング（HoleHub の SQLite）
// 元：claude.ai のアーティファクト「やさいホール」の worker/index.js（slug 77313851-d52c-4dcc-b6a1-09b51f6717b2）
// 勝ち負けはサーバーが決める: 端末から受け取るのは自分の穴の位置だけ（速さの上限で補正）。
// 飲みこみ判定・点数・CPU・リスポーンはすべてサーバーの計算。
import H from './hole-sim.js';

const PREFS = ['', '北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川', '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山', '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];
const VEG = ['なす', 'トマト', 'きゅうり', 'ピーマン', 'だいこん', 'にんじん', 'かぼちゃ', 'キャベツ', 'たまねぎ', 'えだまめ', 'ごぼう', 'れんこん'];
const WAIT_MS = 6000;      // ランダム対戦: 最初の人が来てから始まるまで
const COUNTDOWN = 3.2;     // 端末側の「3,2,1」に合わせる
const TICK = 0.05;         // 20回/秒で計算、10回/秒で送る

const weekKey = () => { const d = new Date(Date.now() + 9 * 3600e3); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// ランキングとランダム対戦の部屋決め
export class HoleHub {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.open = null; this.ipHits = new Map();
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS pw(week TEXT, pref INTEGER, pts INTEGER, wins INTEGER, plays INTEGER, PRIMARY KEY(week, pref))');
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/join') {
      const ip = req.headers.get('cf-connecting-ip') || 'x', now = Date.now();
      let h = this.ipHits.get(ip); if (!h || now - h[1] > 60e3) { h = [0, now]; this.ipHits.set(ip, h); } h[0]++;
      if (this.ipHits.size > 5000) this.ipHits.clear();
      if (h[0] > 30) return json({ error: 'slow down' }, 429);
      if (!this.open || now - this.open.t > WAIT_MS - 1000 || this.open.n >= H.MAXP) this.open = { name: 'r-' + crypto.randomUUID().replace(/-/g, '').slice(0, 10), t: now, n: 0 };
      this.open.n++;
      return json({ room: this.open.name });
    }
    if (url.pathname === '/rank') return json({ week: weekKey(), list: this.rank() });
    if (url.pathname === '/add' && req.method === 'POST') {
      const { list } = await req.json(); const wk = weekKey();
      for (const r of list || []) {
        const p = r.pref | 0; if (p < 1 || p > 47) continue;
        const pts = Math.max(0, Math.min(20000, r.pts | 0));
        this.ctx.storage.sql.exec('INSERT INTO pw(week,pref,pts,wins,plays) VALUES(?,?,?,?,1) ON CONFLICT(week,pref) DO UPDATE SET pts=pts+excluded.pts, wins=wins+excluded.wins, plays=plays+1', wk, p, pts, r.win ? 1 : 0);
      }
      const rk = this.rank(), out = {};
      for (const r of list || []) { const i = rk.findIndex(x => x[0] === r.pref); if (i >= 0) out[r.pref] = { p: r.pref, rank: i + 1, pts: rk[i][1] }; }
      return json(out);
    }
    return new Response('not found', { status: 404 });
  }
  rank() { return this.ctx.storage.sql.exec('SELECT pref, pts, wins FROM pw WHERE week=? ORDER BY pts DESC', weekKey()).toArray().map(r => [r.pref, r.pts, r.wins]); }
}

// 1試合ぶんの部屋
export class HoleRoom {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.reset(); }
  reset() { this.players = []; this.state = 'wait'; this.S = null; this.startAt = 0; this.timer && clearInterval(this.timer); this.timer = null; this.tick = 0; }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const url = new URL(req.url), room = url.searchParams.get('room') || '', friend = room.startsWith('f-');
    const pref = Math.max(0, Math.min(47, parseInt(url.searchParams.get('pref') || '0', 10) || 0));
    const { 0: client, 1: ws } = new WebSocketPair(); ws.accept();
    if (this.state !== 'wait' || this.players.filter(p => p.on).length >= H.MAXP) { ws.send(JSON.stringify({ t: 'busy' })); ws.close(1000, 'busy'); return new Response(null, { status: 101, webSocket: client }); }
    const p = { ws, pref, on: true, name: this.makeName(pref), tok: 40, tokT: Date.now(), drops: 0, lastT: 0 };
    this.players.push(p);
    ws.addEventListener('message', e => this.onMsg(p, e.data));
    ws.addEventListener('close', () => this.onClose(p));
    ws.addEventListener('error', () => this.onClose(p));
    this.friend = friend;
    if (!this.timer) { this.timer = setInterval(() => this.loop(), TICK * 1000); }
    if (!friend && !this.startAt) this.startAt = Date.now() + WAIT_MS;
    if (this.players.filter(p => p.on).length >= H.MAXP) this.begin();
    else this.lobby();
    return new Response(null, { status: 101, webSocket: client });
  }
  makeName(pref) {
    const used = new Set(this.players.map(p => p.name));
    for (let i = 0; i < 20; i++) { const n = (PREFS[pref] || 'どこか') + 'の' + VEG[Math.floor(Math.random() * VEG.length)]; if (!used.has(n)) return n; }
    return 'はたけの' + VEG[0] + Math.floor(Math.random() * 900 + 100);
  }
  send(p, o) { if (!p.on) return; try { p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) { p.on = false; } }
  lobby() { const n = this.players.filter(p => p.on).length; const left = this.friend ? null : Math.max(0, (this.startAt - Date.now()) / 1000); for (const p of this.players) this.send(p, { t: 'lobby', humans: n, left }); }
  onMsg(p, data) {
    if (typeof data !== 'string' || data.length > 200) return;
    const now = Date.now(); p.tok = Math.min(40, p.tok + (now - p.tokT) / 1000 * 30); p.tokT = now;
    if (p.tok < 1) { if (++p.drops > 300) { try { p.ws.close(1008, 'too many'); } catch (e) { } } return; }
    p.tok--;
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'go' && this.state === 'wait' && this.friend) { this.begin(); return; }
    if (m.t === 'p' && this.state === 'play' && p.hole != null) {
      const h = this.S.holes[p.hole];
      if (!h.alive || h.bot || (m.d | 0) !== h.deaths || !Number.isFinite(m.x) || !Number.isFinite(m.z)) return;
      const dt = Math.min(.5, Math.max(.02, (now - (p.lastT || now - 50)) / 1000)); p.lastT = now;
      h.boost = m.b === 1;
      let dx = m.x - h.x, dz = m.z - h.z; const d = Math.hypot(dx, dz), max = H.speed(h.r) * (h.boost && h.r > H.BOOST_MIN ? H.BOOST : 1) * dt * 1.35 + .2;
      if (d > .01) { h.inx = dx / d; h.inz = dz / d; }
      if (d > max) { dx *= max / d; dz *= max / d; }
      const lim = H.HALF - h.r * .5;
      h.x = Math.max(-lim, Math.min(lim, h.x + dx)); h.z = Math.max(-lim, Math.min(lim, h.z + dz));
    }
  }
  onClose(p) {
    if (!p.on) return; p.on = false;
    if (this.state === 'wait') { this.players = this.players.filter(x => x !== p); if (!this.players.length) this.reset(); else this.lobby(); return; }
    if (this.S && p.hole != null) { const h = this.S.holes[p.hole]; h.bot = true; h.lv = 2; h.boost = false; }
    if (!this.players.some(x => x.on)) this.reset();
  }
  begin() {
    if (this.state !== 'wait') return;
    const humans = this.players.filter(p => p.on); if (!humans.length) return this.reset();
    const seed = (Math.random() * 2 ** 31) | 0;
    const total = this.friend ? Math.max(4, humans.length) : H.MAXP;
    const names = H.BOT_NAMES.slice().sort(() => Math.random() - .5), lv = [1, 2, 2, 1, 3, 2].sort(() => Math.random() - .5);
    const list = humans.map(p => ({ name: p.name, pref: p.pref }));
    for (let i = humans.length; i < total; i++) list.push({ name: names[i], bot: true, lv: lv[i] });
    this.S = H.create(seed, list);
    humans.forEach((p, i) => { p.hole = i; p.alive = true; p.lastT = 0; });
    this.players = humans;
    const pub = list.map(x => ({ name: x.name, pref: x.pref || 0, bot: !!x.bot }));
    for (const p of humans) this.send(p, { t: 'start', seed, you: p.hole, players: pub });
    this.state = 'count'; this.startAt = Date.now() + COUNTDOWN * 1000; this.tick = 0;
  }
  loop() {
    const now = Date.now();
    if (this.state === 'wait') { if (!this.friend && this.startAt && now >= this.startAt) this.begin(); else if (++this.tick % 20 === 0) this.lobby(); return; }
    if (this.state === 'count') { if (now >= this.startAt) { this.state = 'play'; this.tick = 0; } return; }
    if (this.state !== 'play') return;
    const S = this.S;
    H.step(S, TICK, true);
    // 人の穴がよみがえったら、その人に場所を知らせる
    for (const p of this.players) { const h = S.holes[p.hole]; if (h.alive && !p.alive) { this.send(p, { t: 'tp', x: +h.x.toFixed(2), z: +h.z.toFixed(2) }); p.lastT = 0; } p.alive = h.alive; }
    if (++this.tick % 2 === 0 || S.over) {
      const msg = JSON.stringify({ t: 's', l: +S.left.toFixed(2), h: S.holes.map(h => [+h.x.toFixed(2), +h.z.toFixed(2), +h.r.toFixed(3), h.pts, h.alive ? 1 : 0, h.deaths, h.boost && h.r > H.BOOST_MIN ? 1 : 0]), n: S.spawned, e: S.events, k: S.kills });
      S.events = []; S.kills = []; S.spawned = [];
      for (const p of this.players) this.send(p, msg);
    }
    if (S.over) this.end();
  }
  async end() {
    this.state = 'done'; clearInterval(this.timer); this.timer = null;
    const S = this.S, rk = H.ranking(S);
    const rank = rk.map(h => [h.id, h.pts, h.big, h.kills]);
    const humanHoles = S.holes.filter((h, i) => this.players.some(p => p.hole === i));
    let prefOut = {};
    try {
      const add = humanHoles.map(h => ({ pref: h.pref, pts: h.pts, win: rk[0] === h }));
      const hub = this.env.HOLE_HUB.get(this.env.HOLE_HUB.idFromName('hub'));
      const r = await hub.fetch('https://hub/add', { method: 'POST', body: JSON.stringify({ list: add }) });
      prefOut = await r.json();
    } catch (e) { }
    for (const p of this.players) { const h = S.holes[p.hole]; this.send(p, { t: 'end', rank, pref: prefOut[h.pref] || null }); }
    setTimeout(() => { for (const p of this.players) { try { p.ws.close(1000, 'end'); } catch (e) { } } this.reset(); }, 1500);
  }
}
