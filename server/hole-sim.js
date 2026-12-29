// やさいホール 共通シミュレーション（ブラウザとサーバー(Durable Object)で同じものを使う）
const HoleSim = (() => {
  const HALF = 46;            // 畑は -46..46 の正方形
  const R0 = 0.9;             // 最初の穴の半径
  const GROW = 0.36;           // 飲みこんだ物の面積のうち穴が広がる割合
  const ROUND = 90;           // 1試合の秒数
  const MAXP = 6;             // 1試合の最大人数
  const CELL = 4;
  const LATE = 50;            // やさい便が届く時刻（開始からの秒）
  const BOOST = 1.6;         // ダッシュの速さ
  const BOOST_MIN = 1.0;      // これより小さいとダッシュできない
  const FEVER = 15;           // 最後の何秒が点2倍か

  // 物の種類: n=名前, r=半径, p=点
  const TYPES = [
    { k: 'edamame', n: 'えだまめ', r: .24, p: 1 },
    { k: 'tomato', n: 'ミニトマト', r: .28, p: 1 },
    { k: 'carrot', n: 'にんじん', r: .36, p: 2 },
    { k: 'pepper', n: 'ピーマン', r: .4, p: 2 },
    { k: 'eggplant', n: 'なす', r: .46, p: 3 },
    { k: 'onion', n: 'たまねぎ', r: .5, p: 3 },
    { k: 'daikon', n: 'だいこん', r: .62, p: 5 },
    { k: 'cabbage', n: 'キャベツ', r: .72, p: 6 },
    { k: 'pumpkin', n: 'かぼちゃ', r: .95, p: 9 },
    { k: 'watermelon', n: 'スイカ', r: 1.05, p: 11 },
    { k: 'crate', n: 'やさいの木箱', r: 1.25, p: 15 },
    { k: 'scarecrow', n: 'かかし', r: 1.5, p: 22 },
    { k: 'barrow', n: '一輪車', r: 1.75, p: 28 },
    { k: 'jumbo', n: 'ジャンボかぼちゃ', r: 2.2, p: 45 },
    { k: 'tractor', n: 'トラクター', r: 2.6, p: 60 },
    { k: 'truck', n: '軽トラ', r: 3.0, p: 80 },
    { k: 'greenhouse', n: 'ビニールハウス', r: 4.1, p: 130 },
    { k: 'barn', n: '納屋', r: 5.0, p: 200 },
    { k: 'tower', n: '給水塔', r: 5.8, p: 300 },
  ];
  const BOT_NAMES = ['ねりまだいこん', 'なすび丸', 'かぼちゃ大王', 'ピーマン嫌い', '畑のおじさん', 'ミニトマ子', 'キャベツ太郎', 'たまねぎ部長', 'えだまめ番長', 'にんじん坊'];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // 畑をつくる。種から毎回同じ並びになる
  function makeField(seed) {
    const R = rng(seed);
    const objs = [];
    const big = []; // 重なり判定用 {x,z,r}
    const free = (x, z, r) => {
      if (Math.abs(x) > HALF - r - .5 || Math.abs(z) > HALF - r - .5) return false;
      for (const b of big) { const dx = b.x - x, dz = b.z - z, m = b.r + r + .4; if (dx * dx + dz * dz < m * m) return false; }
      return true;
    };
    const add = (t, x, z, rot) => { const o = { id: objs.length, t, x, z, rot: rot == null ? R() * 6.283 : rot }; objs.push(o); return o; };
    const place = (t, tries, near) => {
      const r = TYPES[t].r;
      for (let i = 0; i < tries; i++) {
        const x = near ? near.x + (R() - .5) * near.s : (R() * 2 - 1) * (HALF - 2);
        const z = near ? near.z + (R() - .5) * near.s : (R() * 2 - 1) * (HALF - 2);
        if (free(x, z, r)) { big.push({ x, z, r }); return add(t, x, z); }
      }
      return null;
    };
    // 大きい物から置く
    const farmCenters = [];
    for (let i = 0; i < 3; i++) { const o = place(18, 200); if (o) farmCenters.push(o); }
    for (let i = 0; i < 6; i++) { const near = farmCenters.length && R() < .6 ? { x: farmCenters[i % farmCenters.length].x, z: farmCenters[i % farmCenters.length].z, s: 26 } : null; const o = place(17, 200, near); if (o) farmCenters.push(o); }
    for (let i = 0; i < 8; i++) place(16, 200);
    // 小さい作物の畝（うね）
    let plots = 0;
    for (let tries = 0; tries < 600 && plots < 46; tries++) {
      const w = 5 + R() * 6, d = 4 + R() * 5;
      const x0 = (R() * 2 - 1) * (HALF - w / 2 - 2), z0 = (R() * 2 - 1) * (HALF - d / 2 - 2);
      if (!free(x0, z0, Math.hypot(w, d) / 2 + .3)) continue;
      big.push({ x: x0, z: z0, r: Math.hypot(w, d) / 2 });
      const t = Math.floor(R() * 8);
      const sp = TYPES[t].r * 2 + .25;
      for (let z = z0 - d / 2 + sp / 2; z <= z0 + d / 2; z += sp * 1.3) for (let x = x0 - w / 2 + sp / 2; x <= x0 + w / 2; x += sp) add(t, x + (R() - .5) * .08, z + (R() - .5) * .08);
      if (R() < .35) { const o = place(11, 1, { x: x0, z: z0, s: 0.01 }); if (!o) { /* 畝の真ん中にかかし */ add(11, x0, z0); } }
      plots++;
    }
    for (const c of farmCenters) { for (let i = 0; i < 2; i++) place(15, 60, { x: c.x, z: c.z, s: 22 }); place(14, 60, { x: c.x, z: c.z, s: 22 }); }
    for (let i = 0; i < 4; i++) place(14, 100);
    for (let i = 0; i < 6; i++) place(13, 100);
    for (let i = 0; i < 16; i++) place(12, 100);
    for (let i = 0; i < 18; i++) place(11, 100);
    // 木箱の山
    for (let i = 0; i < 12; i++) { const c = { x: (R() * 2 - 1) * (HALF - 6), z: (R() * 2 - 1) * (HALF - 6), s: 5 }; for (let j = 0; j < 4; j++) place(10, 20, c); }
    // かぼちゃ・スイカ畑
    for (let i = 0; i < 12; i++) { const t = R() < .5 ? 8 : 9; const c = { x: (R() * 2 - 1) * (HALF - 6), z: (R() * 2 - 1) * (HALF - 6), s: 7 }; for (let j = 0; j < 9; j++) place(t, 20, c); }
    // 道ばたのちらばり
    for (let i = 0; i < 500; i++) { const t = Math.floor(R() * 8); const r = TYPES[t].r; const x = (R() * 2 - 1) * (HALF - 1), z = (R() * 2 - 1) * (HALF - 1); if (free(x, z, r)) add(t, x, z); }
    // 50秒目に届く「やさい便」（最初は見えない）
    for (let i = 0; i < 9; i++) {
      const c = { x: (R() * 2 - 1) * (HALF - 8), z: (R() * 2 - 1) * (HALF - 8) };
      const pal = [Math.floor(R() * 8), Math.floor(R() * 8), 8 + Math.floor(R() * 2)];
      for (let j = 0; j < 34; j++) {
        const t = j < 4 ? pal[2] : pal[j % 2]; const r = TYPES[t].r;
        const a = R() * 6.283, d = Math.sqrt(R()) * 4.5;
        const x = Math.max(-HALF + 1, Math.min(HALF - 1, c.x + Math.cos(a) * d)), z = Math.max(-HALF + 1, Math.min(HALF - 1, c.z + Math.sin(a) * d));
        const o = add(t, x, z); o.at = LATE;
      }
      if (R() < .7) { const o = add(15, Math.max(-HALF + 4, Math.min(HALF - 4, c.x + 6)), c.z); o.at = LATE; }
    }
    return objs;
  }

  function grid(objs) {
    const g = new Map();
    for (const o of objs) { const k = ((Math.floor(o.x / CELL) + 64) << 8) | (Math.floor(o.z / CELL) + 64); let a = g.get(k); if (!a) g.set(k, a = []); a.push(o); }
    return g;
  }
  function gridAdd(g, o) { const k = ((Math.floor(o.x / CELL) + 64) << 8) | (Math.floor(o.z / CELL) + 64); let a = g.get(k); if (!a) g.set(k, a = []); a.push(o); }
  // 試合中に増える物（ばらまき・ダッシュのこぼれ）。id は送る側と受ける側で同じになる
  function addObj(S, t, x, z, no, id) {
    const lim = HALF - .6; x = Math.max(-lim, Math.min(lim, x)); z = Math.max(-lim, Math.min(lim, z));
    const o = { id: id == null ? S.objs.length : id, t, x: +x.toFixed(2), z: +z.toFixed(2), rot: S.R() * 6.283, dyn: 1 };
    if (no != null && no >= 0) { o.no = no; o.nt = S.time + .9; }
    S.objs[o.id] = o; gridAdd(S.g, o); S.remaining++;
    S.spawned.push([o.id, t, o.x, o.z, no == null ? -1 : no]);
    return o;
  }
  function nearby(g, x, z, rad, cb) {
    const x0 = Math.floor((x - rad) / CELL), x1 = Math.floor((x + rad) / CELL), z0 = Math.floor((z - rad) / CELL), z1 = Math.floor((z + rad) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = g.get(((i + 64) << 8) | (j + 64)); if (a) for (const o of a) cb(o); }
  }

  const speed = r => 6.6 + .45 * Math.min(r, 7);   // 大きくなるほど速く（もっさりさせない）。上限あり
  const canEatObj = (h, o, time) => { if (o.at && time < o.at) return false; if (o.no === h.id && time < o.nt) return false; const r = TYPES[o.t].r; if (r > h.r * .92) return false; const dx = o.x - h.x, dz = o.z - h.z; const m = h.r - r * .35; return dx * dx + dz * dz < m * m; };
  const canEatHole = (a, b, time) => { if (!a.alive || !b.alive || a.r < b.r * 1.25 || time < b.safe) return false; const dx = a.x - b.x, dz = a.z - b.z, m = a.r - b.r * .4; return dx * dx + dz * dz < m * m; };

  // ゲーム全体
  function create(seed, players, opts) {
    opts = opts || {};
    const R = rng(seed ^ 0x5bd1e995);
    const objs = makeField(seed);
    const g = grid(objs);
    const holes = [];
    const spawnSpots = [];
    for (let i = 0; i < MAXP; i++) { const a = i / MAXP * 6.283 + .4; spawnSpots.push({ x: Math.cos(a) * HALF * .55, z: Math.sin(a) * HALF * .55 }); }
    const used = new Set(BOT_NAMES.length ? [] : []);
    players.forEach((p, i) => {
      const s = spawnSpots[i % MAXP];
      holes.push({ id: i, name: p.name, pref: p.pref || 0, bot: !!p.bot, lv: p.lv || 1, x: s.x, z: s.z, r: R0, pts: 0, alive: true, dead: 0, eaten: 0, big: -1, kills: 0, deaths: 0, inx: 0, inz: 0, boost: false, drop: 0, safe: 0, ai: { t: 0, tx: s.x, tz: s.z, wob: R() * 6 } });
      used.add(p.name);
    });
    return { seed, objs, g, holes, time: 0, left: ROUND, over: false, R, events: [], kills: [], spawned: [], remaining: objs.length, opts };
  }

  function respawn(S, h) {
    let best = null, bd = -1;
    for (let i = 0; i < 24; i++) {
      const x = (S.R() * 2 - 1) * (HALF - 6), z = (S.R() * 2 - 1) * (HALF - 6);
      let d = 1e9; for (const o of S.holes) if (o !== h && o.alive) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - o.r);
      if (d > bd) { bd = d; best = { x, z }; }
    }
    h.x = best.x; h.z = best.z; h.alive = true; h.safe = S.time + 3;   // よみがえってから3秒は飲みこまれない
  }

  // CPU の考え
  function think(S, h, dt) {
    const ai = h.ai;
    ai.t -= dt;
    const lv = h.lv; // 1やさしい 2ふつう 3つよい
    if (ai.t <= 0) {
      ai.t = [0, .55, .35, .22][lv] + S.R() * .15;
      // 逃げる
      let fx = 0, fz = 0, danger = false, prey = null, pd = 1e9;
      for (const o of S.holes) {
        if (o === h || !o.alive) continue;
        const d = Math.hypot(o.x - h.x, o.z - h.z);
        if (o.r > h.r * 1.22 && d < o.r + 5 + lv) { danger = true; fx += (h.x - o.x) / (d + .1); fz += (h.z - o.z) / (d + .1); }
        if (lv >= 2 && h.r > o.r * 1.3 && !(S.time < o.safe) && d < 8 + lv * 2 && d < pd) { prey = o; pd = d; }
      }
      ai.boost = false;
      if (danger && S.R() < [0, .5, .8, .95][lv]) { ai.tx = h.x + fx * 10; ai.tz = h.z + fz * 10; ai.boost = lv >= 2 && S.R() < .7; }
      else if (prey && S.R() < [0, 0, .4, .6][lv]) { ai.tx = prey.x; ai.tz = prey.z; ai.boost = lv === 3 && pd < 7; }
      else {
        // いちばん得な物をさがす
        let best = null, bs = 0; const rad = 7 + h.r * 2;
        nearby(S.g, h.x, h.z, rad, o => {
          if (o.gone || (o.at && S.time < o.at)) return; const r = TYPES[o.t].r; if (r > h.r * .9) return;
          const d = Math.hypot(o.x - h.x, o.z - h.z) + 1;
          const s = (TYPES[o.t].p + 1) / (d * (lv === 1 ? 1 : d * .15 + 1)) * (lv === 3 ? 1 : (.6 + S.R() * .8));
          if (s > bs) { bs = s; best = o; }
        });
        if (best) { ai.tx = best.x; ai.tz = best.z; }
        else if (Math.hypot(ai.tx - h.x, ai.tz - h.z) < 2 || S.R() < .15) { ai.tx = (S.R() * 2 - 1) * (HALF - 5); ai.tz = (S.R() * 2 - 1) * (HALF - 5); }
      }
    }
    const dx = ai.tx - h.x, dz = ai.tz - h.z, d = Math.hypot(dx, dz);
    ai.wob += dt * 2;
    const mag = d < .15 ? 0 : Math.min(1, .55 + d / 2) * [0, .7, .85, 1][lv];
    const wob = Math.sin(ai.wob) * [0, .5, .3, .1][lv];
    const c = Math.cos(wob), s = Math.sin(wob);
    const ux = d ? dx / d : 0, uz = d ? dz / d : 0;
    h.inx = (ux * c - uz * s) * mag; h.inz = (ux * s + uz * c) * mag; h.boost = !!ai.boost;
  }

  const canBoost = h => h.boost && h.r > BOOST_MIN;
  function move(h, dt) {
    const v = speed(h.r) * (canBoost(h) ? BOOST : 1);
    let ix = h.inx, iz = h.inz; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
    h.x += ix * v * dt; h.z += iz * v * dt;
    const lim = HALF - h.r * .5;
    h.x = Math.max(-lim, Math.min(lim, h.x)); h.z = Math.max(-lim, Math.min(lim, h.z));
  }

  function eat(S, h, o) {
    o.gone = true; o.by = h.id; S.remaining--;
    const T = TYPES[o.t];
    h.r = Math.sqrt(h.r * h.r + GROW * T.r * T.r / (1 + h.r * .09));
    h.pts += T.p * (S.left <= FEVER ? 2 : 1); h.eaten++;
    if (o.t > h.big) h.big = o.t;
    S.events.push([o.id, h.id]);
  }

  // 1こま進める。moveSelf=false の穴は外から位置を入れる（ネット対戦で人の穴）
  function step(S, dt, external) {
    if (S.over) return;
    S.time += dt; S.left = Math.max(0, ROUND - S.time);
    for (const h of S.holes) {
      if (!h.alive) { h.dead -= dt; if (h.dead <= 0) respawn(S, h); continue; }
      if (h.bot) { think(S, h, dt); move(h, dt); }
      else if (!external) move(h, dt);
    }
    // ダッシュ中は体がけずれて、うしろに野菜がこぼれる
    for (const h of S.holes) {
      if (!h.alive || !canBoost(h)) continue;
      const loss = dt * (.3 + .07 * h.r * h.r);
      h.r = Math.sqrt(Math.max(BOOST_MIN * BOOST_MIN, h.r * h.r - loss)); h.drop += loss;
      const t = h.r < 2 ? 1 : h.r < 4 ? 5 : 8, a = GROW * TYPES[t].r * TYPES[t].r;
      if (h.drop >= a) {
        h.drop -= a; const m = Math.hypot(h.inx, h.inz) || 1, back = h.r + TYPES[t].r + .2;
        addObj(S, t, h.x - h.inx / m * back + (S.R() - .5) * h.r * .6, h.z - h.inz / m * back + (S.R() - .5) * h.r * .6, h.id);
      }
    }
    // 物を飲みこむ（大きい穴から先に）
    const order = S.holes.filter(h => h.alive).sort((a, b) => b.r - a.r);
    for (const h of order) nearby(S.g, h.x, h.z, h.r, o => { if (!o.gone && canEatObj(h, o, S.time)) eat(S, h, o); });
    // 穴が穴を飲みこむ
    for (const a of order) for (const b of order) {
      if (a !== b && canEatHole(a, b, S.time)) {
        const steal = Math.floor(b.pts * .2) * (S.left <= FEVER ? 2 : 1);
        a.r = Math.sqrt(a.r * a.r + .25 * b.r * b.r / (1 + a.r * .09)); a.pts += steal + 20; a.kills++;
        b.pts = Math.max(0, b.pts - steal); b.alive = false; b.dead = 2.5; b.deaths++;
        // 飲みこまれた穴は、中身を野菜にしてまわりにばらまく（スリザリオのように取り合いになる）
        const n = Math.max(8, Math.min(70, Math.round(b.r * b.r * 3.2))), rad = b.r * 1.3 + 3;
        for (let i = 0; i < n; i++) {
          const ang = S.R() * 6.283, d = Math.sqrt(S.R()) * rad;
          const t = b.r > 3.5 && S.R() < .25 ? 8 + Math.floor(S.R() * 2) : Math.floor(S.R() * 8);
          addObj(S, t, b.x + Math.cos(ang) * d, b.z + Math.sin(ang) * d, a.id);
        }
        b.r = Math.max(R0, b.r * .5); b.drop = 0;
        S.kills.push([a.id, b.id, steal + 20]);
      }
    }
    if (S.left <= 0) S.over = true;
  }

  function ranking(S) { return S.holes.slice().sort((a, b) => b.pts - a.pts || b.r - a.r); }

  return { LATE, BOOST, BOOST_MIN, FEVER, addObj, gridAdd, TYPES, HALF, R0, ROUND, MAXP, BOT_NAMES, rng, makeField, create, step, speed, canEatObj, ranking, nearby };
})();

export default HoleSim;
