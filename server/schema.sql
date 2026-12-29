-- 野菜相撲 大根の陣：D1 のテーブル定義
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  hiryo INTEGER NOT NULL DEFAULT 0,      -- 肥料
  active TEXT,                           -- 戦う大根の uid
  team TEXT NOT NULL DEFAULT '[]',       -- 団体戦の5人（uid の配列）
  dex TEXT NOT NULL DEFAULT '{}',        -- 図鑑 {品種id: {n, d}}
  bz TEXT NOT NULL DEFAULT '{"best":-1,"clears":0}', -- 番付チャレンジ
  daily TEXT NOT NULL DEFAULT '{}',      -- 今日の横綱に勝った日
  pending TEXT                           -- 手持ち満杯のときに抜いた大根（入れ替え待ち）
);
CREATE TABLE IF NOT EXISTS gacha (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  used INTEGER NOT NULL DEFAULT 0,
  bonus INTEGER NOT NULL DEFAULT 0,
  ads INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,     -- シェアのボーナスを受けた回数
  PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS box (
  uid TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,                    -- 大根の形と数値（JSON）
  w INTEGER NOT NULL DEFAULT 0,
  l INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS box_user ON box(user_id);
CREATE TABLE IF NOT EXISTS transfer (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires INTEGER NOT NULL
);
-- ぺったん！の遊ばれ方の数（日ごと・種類ごと）
CREATE TABLE IF NOT EXISTS pettan_stats (
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  ev TEXT NOT NULL,                      -- open/new/ret/same/play/mochi/kine/daily/round/share/image
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev)
);
-- やさいドロップの遊ばれ方の数（日ごと・種類ごと）
CREATE TABLE IF NOT EXISTS yasaidrop_stats (
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  ev TEXT NOT NULL,                      -- open/new/ret/same/start_cpu/start_net/win/lose/draw/share
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev)
);
-- やさいホールの遊ばれ方の数（日ごと・種類ごと）
CREATE TABLE IF NOT EXISTS yasaihole_stats (
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  ev TEXT NOT NULL,                      -- open/new/ret/same/start_rand/start_friend/start_cpu/end_net/end_cpu/place1〜6/share/image
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev)
);
