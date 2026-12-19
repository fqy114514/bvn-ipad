/* BVN 3.3 手柄映射 shim
 * 标准 Gamepad 映射（Xbox 布局） → 键盘事件 → Ruffle
 * P1 键位：A/D 移动，W 上，S 防御，J 攻击/确定，K 跳，L 冲刺，U 远攻，I 必杀，O 援助
 * 映射：左摇杆/十字 → WASD
 *       A→J(攻击) B→K(跳) X→L(冲刺) Y→I(必杀) LB→U(远攻) RB→O(援助)
 *       LT→按住 W（上段组合），RT→按住 S（下段组合）
 *       Start→Esc，Back→J（菜单确定）
 */
(function () {
  const TEL = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) || location.search.indexOf('tel=1') >= 0;
  const MAP = {
    0: 'j', 1: 'k', 2: 'l', 3: 'i', 4: 'u', 5: 'o',
    6: 'w', 7: 's',
    8: 'j', 9: 'Escape',
    12: 'w', 13: 's', 14: 'a', 15: 'd',
  };
  const KEYCODE = { a: 65, d: 68, w: 87, s: 83, j: 74, k: 75, l: 76, u: 85, i: 73, o: 79, Escape: 27 };
  const held = new Set();
  let active = false;

  function target() {
    return document.getElementById('ruffle') || document.querySelector('ruffle-player') || window;
  }
  function emit(type, key) {
    const code = KEYCODE[key] ? 'Key' + key.toUpperCase() : '';
    const ev = new KeyboardEvent(type, { key: key, code: key === 'Escape' ? 'Escape' : code, bubbles: true, cancelable: true });
    try {
      const kc = KEYCODE[key];
      if (kc) Object.defineProperty(ev, 'keyCode', { get: function () { return kc; } });
      if (kc) Object.defineProperty(ev, 'which', { get: function () { return kc; } });
    } catch (e) {}
    target().dispatchEvent(ev);
  }
  function setKey(k, down) {
    if (down === held.has(k)) return;
    if (down) { held.add(k); emit('keydown', k); }
    else { held.delete(k); emit('keyup', k); }
  }
  function computeKeys(gp) {
    const want = new Set();
    for (const [idx, key] of Object.entries(MAP)) {
      const b = gp.buttons[idx];
      if (b && (b.pressed || b.value > 0.5)) want.add(key);
    }
    const ax = gp.axes || [];
    const x = ax[0] || 0, y = ax[1] || 0;
    if (x < -0.45) want.add('a');
    if (x > 0.45) want.add('d');
    if (y < -0.55) want.add('w');
    if (y > 0.55) want.add('s');
    return want;
  }

  function loop() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) { if (p && p.connected) { gp = p; break; } }
    if (gp) {
      if (!active) { active = true; console.log('[gamepad] active: ' + gp.id); }
      const want = computeKeys(gp);
      for (const k of Array.from(held)) if (!want.has(k)) setKey(k, false);
      for (const k of want) setKey(k, true);
    } else if (held.size) {
      for (const k of Array.from(held)) setKey(k, false);
    }
    requestAnimationFrame(loop);
  }

  // 用户第一次触摸/点击时把手柄激活（同时给 Ruffle 焦点）
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () {
      const t = target();
      if (t && t.focus) t.focus();
    }, { passive: true });
  });

  let __lastReport = '';
  setInterval(() => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const first = Array.from(pads).filter(Boolean)[0];
    const s = JSON.stringify({ page: 'game', pad: first ? { id: first.id, m: first.mapping } : null, held: Array.from(held).join('') });
    if (s !== __lastReport) { __lastReport = s; if (TEL) fetch('/log', { method: 'POST', body: s }).catch(() => {}); }
  }, 700);

  window.BVN_KEYMAP = MAP;
  window.__bvnHeld = held;
  requestAnimationFrame(loop);

  // 调试：页面上 ?hud=1 时显示手柄状态
  const params = new URLSearchParams(location.search);
  if (params.get('hud')) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;color:#0f0;font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;border-radius:4px;max-width:90vw;white-space:pre-wrap;';
    document.body.appendChild(d);
    setInterval(function () {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const first = Array.from(pads).filter(Boolean)[0];
      d.textContent = first
        ? 'gp#' + first.index + ' ' + first.id.slice(0, 40) + '\nheld: ' + Array.from(held).join(' ') + '\naxes: ' + (first.axes || []).map(function (a) { return a.toFixed(2); }).join(',')
        : 'no gamepad (tap screen, check Bluetooth)';
    }, 500);
  }
})();
