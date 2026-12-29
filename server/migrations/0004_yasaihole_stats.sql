-- やさいホールの遊ばれ方の数（日ごと・種類ごと）
CREATE TABLE IF NOT EXISTS yasaihole_stats (
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  ev TEXT NOT NULL,                      -- open/new/ret/same/start_rand/start_friend/start_cpu/end_net/end_cpu/place1〜6/share/image
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev)
);
