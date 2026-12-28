-- やさいドロップの遊ばれ方の数（日ごと・種類ごと）
CREATE TABLE IF NOT EXISTS yasaidrop_stats (
  day TEXT NOT NULL,                     -- 日本時間の日付 YYYY-MM-DD
  ev TEXT NOT NULL,                      -- open/new/ret/same/start_cpu/start_net/win/lose/draw/share
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev)
);
