// Runs before the game and gives it what a plain web page lacks:
// a saved run, sound after a break, a correct size after turning the phone, no zoom, offline play.
(() => {
  // --- Saved run ---------------------------------------------------------
  // The game hands over its run through window.claude.hot (snapshot = "what to keep", data = "what was kept").
  // Here it is kept in this browser, because iPhones close home screen apps in the background.
  const KEY = 'spellbound.run', BOOTING = 'spellbound.booting';
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } };

  // A run the game can't open (after an update, say) is dropped, so it can't block the game forever.
  if (get(BOOTING)) put(KEY, null);
  put(BOOTING, null);
  let data = {};
  try { data = JSON.parse(get(KEY)) || {}; } catch { }
  let starting = !!data.run;
  if (starting) put(BOOTING, '1');
  addEventListener('error', e => { if (starting && e instanceof ErrorEvent) location.reload(); });

  let take = null, last;
  const save = () => {
    if (!take) return;
    const kept = take();
    if (kept?.run === last) return;
    last = kept?.run;
    put(KEY, last ? JSON.stringify(kept) : null);
  };
  window.claude = { hot: { data, snapshot: fn => { take = fn; } } };
  // Module scripts have run by the time "load" fires; only start saving once the game is up.
  addEventListener('load', () => {
    if (!window.__spellbound) return;
    setTimeout(() => { starting = false; put(BOOTING, null); }, 500);
    setInterval(save, 1000);
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
  });

  // --- Sound: iOS stops it when the app goes to the background -------------
  const AC = window.AudioContext || window.webkitAudioContext, contexts = [];
  if (AC) {
    window.AudioContext = class extends AC { constructor(...a) { super(...a); contexts.push(this); } };
    const wake = () => { for (const c of contexts) if (c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => { }); };
    addEventListener('touchend', wake, { passive: true, capture: true });
  }

  // --- A Chrome tab on iPhone (see app.css); the home screen app is not affected
  if (/CriOS\//.test(navigator.userAgent) && !navigator.standalone) document.documentElement.classList.add('chrome-ios');

  // --- Turning the phone: iOS can report the old size first ----------------
  const settle = () => { for (const t of [100, 400, 900]) setTimeout(() => dispatchEvent(new Event('resize')), t); };
  addEventListener('orientationchange', settle);

  // --- No pinch or double-tap zoom -----------------------------------------
  for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
