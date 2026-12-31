/* GameDistribution 版だけで読む（server/build-gd.mjs が <head> の最初のほうに入れる。dosukoi などの本番では使わない）。
   - GD の HTML5 SDK を読み込む。Game ID は <meta name="gd-game-id">（build-gd.mjs が設定値から入れる）
   - 広告の間（SDK_GAME_PAUSE〜SDK_GAME_START）は、ページの音（AudioContext・audio/video）をすべて止める。
     ゲームより先に読むので、AudioContext をここで見張れる（各ゲームに音を止めるコードを足さなくてよい）
   - window.GDP.mid(fn)：ボタンを押したとき（遊んでいる最中以外）に広告を出し、終わったら fn。出せなければすぐ fn
     （広告の間隔は SDK が決める。押すたびに出るわけではない）
   - window.GDP.reward()：リワード広告。最後まで見たら true（Promise）。dosukoi の「抜く回数＋3回」などに使う */
(function () {
  var id = (document.querySelector('meta[name=gd-game-id]') || {}).content || '';
  var ctxs = [], paused = false, waiters = [], rewarded = false;
  /* AudioContext を作ったら覚えておき、広告の間は止める */
  ['AudioContext', 'webkitAudioContext'].forEach(function (k) {
    var A = window[k]; if (!A) return;
    var W = function () { var c = new (Function.prototype.bind.apply(A, [null].concat([].slice.call(arguments))))(); ctxs.push(c); if (paused) try { c.suspend() } catch (e) {} return c };
    W.prototype = A.prototype; window[k] = W;
  });
  function setPause(on) {
    paused = on;
    ctxs.forEach(function (c) { try { on ? c.suspend() : c.resume() } catch (e) {} });
    document.querySelectorAll('audio,video').forEach(function (m) { if (on) { m.dataset.gdMuted = m.muted ? '1' : ''; m.muted = true } else if ('gdMuted' in m.dataset) { m.muted = m.dataset.gdMuted === '1'; delete m.dataset.gdMuted } });
    try { window.dispatchEvent(new CustomEvent('gdpause', {detail: on})) } catch (e) {}
    if (!on) { var w = waiters; waiters = []; w.forEach(function (f) { f() }) }
  }
  window.GD_OPTIONS = {
    gameId: id,
    advertisementSettings: {autoplay: false, locale: 'en'},
    onEvent: function (e) {
      if (e.name === 'SDK_GAME_PAUSE') setPause(true);
      else if (e.name === 'SDK_GAME_START') setPause(false);
      else if (e.name === 'SDK_REWARDED_WATCH_COMPLETE') rewarded = true;
    }
  };
  var sdk = function () { return typeof gdsdk !== 'undefined' && gdsdk && typeof gdsdk.showAd === 'function' ? gdsdk : null };
  /* 広告を出して、終わったら（または出なかったら）次へ。広告が始まったら、SDK_GAME_START まで待つ */
  function show(type) {
    return new Promise(function (res) {
      var s = sdk(); if (!s) return res(false);
      var done = false, fin = function (ok) { if (done) return; done = true; if (paused) waiters.push(function () { res(ok) }); else res(ok) };
      rewarded = false;
      try { s.showAd(type).then(function () { fin(true) }, function () { fin(false) }) } catch (e) { fin(false) }
      /* SDK が答えないとき（広告ブロックなど）の保険：5秒たっても広告が始まっていなければ先へ進む */
      setTimeout(function () { if (!paused) fin(false) }, 5000);
    });
  }
  var busy = false;
  window.GDP = {
    available: function () { return !!sdk() },
    audio: function () { return ctxs.map(function (c) { return c.state }) }, /* 動作確認用 */
    mid: function (fn) {
      if (busy) return; busy = true;
      show().then(function () { busy = false; fn() });
    },
    reward: function () {
      if (busy) return Promise.resolve(false); busy = true;
      return show('rewarded').then(function () { busy = false; var ok = rewarded; rewarded = false; return ok });
    }
  };
  if (!id) { console.warn('GameDistribution: gd-game-id が空です'); }
  var js = document.createElement('script'); js.id = 'gamedistribution-jssdk'; js.src = 'https://html5.api.gamedistribution.com/main.min.js';
  document.head.appendChild(js);
})();
