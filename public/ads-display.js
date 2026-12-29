/* ぺったん！・やさいドロップ・やさいホールのディスプレイ広告（Google AdSense、固定 300×250）
   - サーバー（server/worker.js）が、広告ユニットID を設定したゲームにだけ <meta name="ads-client"> <meta name="ads-slot"> とこのファイルを入れる。空なら何もしない
   - 置き場所はゲームの HTML の <div class="adbox"></div>（タイトル・結果の画面の下だけ。遊んでいる最中の画面には置かない）
   - 枠が画面に見えたときに1回だけ広告を差し込む（隠れている枠に入れると大きさが決まらず出ないため）。画面を出し直しても読み直さない
   - ごほうびとは結びつけない（AdSense の規約で「見たらごほうび」は禁止） */
(function () {
  const meta = n => (document.querySelector('meta[name="' + n + '"]') || {}).content || '';
  const client = meta('ads-client'), slot = meta('ads-slot');
  if (!/^ca-pub-\d+$/.test(client) || !/^\d+$/.test(slot)) return;
  const test = /[?&]adtest=1(&|$)/.test(location.search);
  const label = /^ja/i.test(navigator.language || 'ja') ? 'スポンサーリンク' : 'Sponsored';
  const st = document.createElement('style');
  st.textContent = '.adbox{display:none;width:300px;max-width:100%;margin:10px auto 0;text-align:center;flex:0 0 auto}.adbox.on{display:block}.adbox small{display:block;font-size:11px;opacity:.65;margin-bottom:3px}';
  document.head.appendChild(st);
  function fill() {
    for (const b of document.querySelectorAll('.adbox:not(.on)')) {
      if (!b.parentElement || !b.parentElement.getClientRects().length) continue;
      b.classList.add('on');
      b.innerHTML = '<small>' + label + '</small><ins class="adsbygoogle" style="display:inline-block;width:300px;height:250px" data-ad-client="' + client + '" data-ad-slot="' + slot + '"' + (test ? ' data-adtest="on"' : '') + '></ins>';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { }
    }
  }
  setInterval(fill, 700);
  if (document.readyState !== 'loading') fill(); else addEventListener('DOMContentLoaded', fill);
})();
