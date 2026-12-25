'use strict';

// Moves and resizes the touch buttons on the real game screen, over the paused fight.
// Positions go through touchLayout, so the game and the Guide editor share them.
const buttonEditor = (() => {
  const el = id => document.getElementById(id);
  let opened = false, picked = 'jump', drag = null;
  const active = () => opened && game.mode === 'paused';
  const orientation = () => camera.width > camera.height ? 'landscape' : 'portrait';
  const chosen = () => {
    const profile = touchLayout.get()[orientation()];
    return picked === 'attack' ? profile.attack : profile;
  };
  function refresh() {
    if (!opened) return;
    for (const id of ['jump', 'attack']) el(id).classList.toggle('picked', picked === id);
    el('button-editor-name').textContent = picked === 'attack' ? 'ATTACK SIZE' : 'JUMP SIZE';
    el('button-editor-size').value = chosen().size;
  }
  function change(patch) {
    const saved = touchLayout.update(orientation(), patch, picked);
    applyTouchLayout();
    el('button-editor-help').textContent = saved ? 'Drag a button to move it. Saved on this device.' : 'Drag a button to move it. This browser cannot save it.';
  }
  function open() {
    opened = true;
    drag = null;
    el('button-editor-help').textContent = 'Drag a button to move it.';
    refresh();
  }
  function close() {
    opened = false;
    drag = null;
    for (const id of ['jump', 'attack']) el(id).classList.remove('picked');
  }
  // Called on every overlay sync: resuming or leaving the fight also ends editing.
  function sync() {
    if (opened && game.mode !== 'paused') close();
    el('button-editor').hidden = !active();
  }
  function down(e) {
    if (drag || !active()) return;
    const p = screenCoords(e);
    let best = null;
    for (const id of ['jump', 'attack']) {
      const style = el(id).style, x = parseFloat(style.left), y = parseFloat(style.top), away = Math.hypot(p.x - x, p.y - y);
      if (away <= parseFloat(style.width) / 2 + 14 && (!best || away < best.away)) best = { id, away, dx: p.x - x, dy: p.y - y };
    }
    if (!best) return;
    e.preventDefault();
    picked = best.id;
    drag = { pointer: e.pointerId, dx: best.dx, dy: best.dy };
    el('button-editor').setPointerCapture(e.pointerId);
    refresh();
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    e.preventDefault();
    const p = screenCoords(e), safe = controlSafeBounds() || { left: 0, top: 0, width: camera.width, height: camera.height };
    change({ x: (p.x - drag.dx - safe.left) / safe.width, y: (p.y - drag.dy - safe.top) / safe.height });
  }
  function end(e) {
    if (e.pointerId === drag?.pointer) drag = null;
  }
  function bind() {
    const surface = el('button-editor');
    surface.onpointerdown = down;
    surface.onpointermove = move;
    surface.onpointerup = surface.onpointercancel = surface.onlostpointercapture = end;
    // The panel's own controls must not start a drag behind it.
    el('button-editor-panel').onpointerdown = e => e.stopPropagation();
    el('button-editor-size').oninput = e => change({ size: Number(e.target.value) });
    el('button-editor-reset').onclick = () => {
      touchLayout.reset(orientation());
      applyTouchLayout();
      refresh();
      el('button-editor-help').textContent = 'Back to the usual places.';
    };
    el('button-editor-done').onclick = () => {
      close();
      syncOverlay();
    };
    window.addEventListener('resize', () => { drag = null; refresh(); });
  }
  return Object.freeze({ open, close, sync, bind, get active() { return active(); } });
})();
