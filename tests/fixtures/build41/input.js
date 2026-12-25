'use strict';

// Keyboard, pointer, touch and interruption handling.
function release() {
  pointer.down = false;
  jumpPointerId = null;
  attackPointerId = null;
  attackOrigin = null;
  attackDirection = null;
  attackManual = false;
  attackQueued = false;
  touchTargetId = null;
  document.getElementById('touch-aim').hidden = true;
  releaseMove();
}
function releaseMove() {
  touchPointerId = null;
  touchOrigin = null;
  touchMove = null;
  const stick = document.getElementById('move-stick');
  stick.classList.remove('active');
}
function setInputMode(mode) {
  if (inputMode === mode) return;
  release();
  inputMode = mode;
  syncTouchControls();
}
function syncTouchControls() {
  const touch = inputMode === 'touch';
  document.getElementById('game-stage').dataset.input = inputMode;
  document.getElementById('move-stick').hidden = !touch || !['play', 'tutorial', 'reward'].includes(game.mode);
  document.getElementById('jump').hidden = !touch || !['play', 'tutorial'].includes(game.mode);
  document.getElementById('attack').hidden = !touch || !['play', 'tutorial'].includes(game.mode);
  updateControlHints();
}
function moveStick(e) {
  if (e.pointerId !== touchPointerId || !touchOrigin) return;
  const p = screenCoords(e),
    dx = p.x - touchOrigin.x,
    dy = p.y - touchOrigin.y;
  const distance = Math.hypot(dx, dy),
    throwRadius = 40,
    deadzone = 6;
  const amount = clamp((distance - deadzone) / (throwRadius - deadzone), 0, 1);
  touchMove = {
    x: distance ? dx / distance * amount : 0,
    y: distance ? dy / distance * amount : 0
  };
  const visual = distance ? Math.min(distance, throwRadius) / distance : 0;
  document.getElementById('move-thumb').style.transform = `translate(${dx * visual}px, ${dy * visual}px)`;
}
function endPointer(e) {
  if (e.pointerType === 'touch') {
    if (e.pointerId === touchPointerId) releaseMove();
    if (e.pointerId === jumpPointerId) jumpPointerId = null;
    if (e.pointerId === attackPointerId) {
      attackPointerId = null;
      attackOrigin = null;
      document.getElementById('touch-aim').hidden = true;
    }
  } else pointer.down = false;
}
function cancelPointer(e) {
  if (e.pointerId === attackPointerId) {
    attackQueued = false;
    attackManual = false;
    attackDirection = null;
  }
  endPointer(e);
}
function softTouchAim() {
  const p = game.player;
  const candidates = game.targets().filter(e => {
    const at = camera.worldToScreen(e);
    return at.x >= 0 && at.x <= camera.width && at.y >= 0 && at.y <= camera.height;
  });
  const reachable = e => dist(p, e) < PLAYER_ABILITIES.melee.range + e.r;
  candidates.sort((a, b) => Number(reachable(b)) - Number(reachable(a)) || dist(p, a) - dist(p, b));
  const best = candidates[0], current = candidates.find(e => e.id === touchTargetId);
  const target = current && best && reachable(current) === reachable(best) && dist(p, current) <= dist(p, best) * 1.25 + 8 ? current : best;
  touchTargetId = target?.id ?? null;
  return target || { x: p.x + Math.cos(p.face) * 100, y: p.y + Math.sin(p.face) * 100 };
}
function combatInput() {
  const touchAttack = inputMode === 'touch' && (attackPointerId !== null || attackQueued);
  const aim = touchAttack ? attackManual && attackDirection ? {
    x: game.player.x + attackDirection.x * 100,
    y: game.player.y + attackDirection.y * 100
  } : softTouchAim() : inputMode === 'touch' ? {
    x: game.player.x + Math.cos(game.player.face) * 100,
    y: game.player.y + Math.sin(game.player.face) * 100
  } : pointer;
  return {
    mx: touchMove ? touchMove.x : (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0),
    my: touchMove ? touchMove.y : (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0),
    aim,
    attack: inputMode === 'touch' ? touchAttack : pointer.down,
    autoAim: false
  };
}
function drawTouchAim() {
  const line = document.getElementById('touch-aim');
  line.hidden = !(inputMode === 'touch' && attackPointerId !== null && attackManual && ['play', 'tutorial'].includes(game.mode));
  if (line.hidden) return;
  const p = camera.worldToScreen(game.player);
  line.style.left = p.x + 'px';
  line.style.top = p.y + 'px';
  line.style.transform = 'rotate(' + Math.atan2(attackDirection.y, attackDirection.x) + 'rad)';
}
function screenCoords(e) {
  const b = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - b.left) * camera.width / Math.max(1, b.width),
    y: (e.clientY - b.top) * camera.height / Math.max(1, b.height)
  };
}
function coords(e) {
  return camera.screenToWorld(screenCoords(e));
}
function refreshAim() {
  if (!screenPointer.active) return;
  Object.assign(pointer, camera.screenToWorld(screenPointer));
}
function trackPointer(e) {
  Object.assign(screenPointer, screenCoords(e), {
    active: true
  });
  refreshAim();
}
// Register only after bootstrap creates the clock and Debug dialog.
function bindInput() {
  inputMode = window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  syncTouchControls();
  window.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') setInputMode('touch');else if (e.pointerType === 'mouse') setInputMode('keyboard');
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && touchPointerId === null && jumpPointerId === null && attackPointerId === null && (e.movementX || e.movementY)) setInputMode('keyboard');
  });
  canvas.addEventListener('pointerdown', e => {
    setInputMode(e.pointerType === 'touch' ? 'touch' : 'keyboard');
    if (!['play', 'tutorial', 'reward'].includes(game.mode)) return;
    if (e.pointerType === 'touch') {
      const p = screenCoords(e);
      if (touchPointerId !== null || p.x > camera.width / 2) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      touchPointerId = e.pointerId;
      touchOrigin = p;
      touchMove = {
        x: 0,
        y: 0
      };
      const stick = document.getElementById('move-stick');
      stick.classList.add('active');
      stick.style.left = p.x + 'px';
      stick.style.top = p.y + 'px';
      document.getElementById('move-thumb').style.transform = '';
      moveStick(e);
    } else {
      canvas.setPointerCapture(e.pointerId);
      trackPointer(e);
      pointer.down = true;
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') moveStick(e);else trackPointer(e);
  });
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', cancelPointer);
  canvas.addEventListener('lostpointercapture', cancelPointer);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', cancelPointer);
  window.addEventListener('keydown', e => {
    setInputMode('keyboard');
    if (debugPanel.isOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        debugPanel.close();
      }
      return;
    }
    // Let focused menu controls keep their native Enter/Space activation.
    const tag = e.target?.tagName?.toLowerCase();
    if (['Space', 'Enter'].includes(e.code) && ['button', 'summary', 'input', 'select', 'textarea', 'a'].includes(tag)) return;
    if (!['play', 'tutorial', 'reward'].includes(game.mode) && e.key.toLowerCase() !== 'p' && e.key !== 'Escape') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (e.repeat) return;
    if (e.code === 'Space') game.jump();
    if (e.key.toLowerCase() === 'p' || e.key === 'Escape') {
      release();
      game.pause();
      syncOverlay();
    }
  });
  window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
  function blur() {
    frameClock.reset();
    for (const k of Object.keys(keys)) keys[k] = false;
    release();
    if (['play', 'reward'].includes(game.mode)) game.pause();
    syncOverlay();
  }
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur();else frameClock.reset();
  });
  const jump = document.getElementById('jump');
  jump.onpointerdown = e => {
    e.preventDefault();
    if (e.pointerType !== 'touch' || jumpPointerId !== null) return;
    setInputMode('touch');
    if (!['play', 'tutorial'].includes(game.mode)) return;
    jumpPointerId = e.pointerId;
    jump.setPointerCapture(e.pointerId);
    game.jump();
  };
  jump.onpointerup = endPointer;
  jump.onpointercancel = cancelPointer;
  jump.onlostpointercapture = cancelPointer;
  const attack = document.getElementById('attack');
  attack.onpointerdown = e => {
    if (e.pointerType !== 'touch' || attackPointerId !== null || !['play', 'tutorial'].includes(game.mode)) return;
    e.preventDefault();
    setInputMode('touch');
    attackPointerId = e.pointerId;
    attackOrigin = { x: e.clientX, y: e.clientY };
    attackManual = false;
    attackDirection = null;
    attackQueued = true;
    attack.setPointerCapture(e.pointerId);
  };
  attack.onpointermove = e => {
    if (e.pointerId !== attackPointerId || !attackOrigin) return;
    e.preventDefault();
    const dx = e.clientX - attackOrigin.x, dy = e.clientY - attackOrigin.y, length = Math.hypot(dx, dy);
    if (length >= 12) attackManual = true;
    if (attackManual && length >= 2) attackDirection = { x: dx / length, y: dy / length };
  };
  attack.onpointerup = endPointer;
  attack.onpointercancel = cancelPointer;
  attack.onlostpointercapture = cancelPointer;
  window.addEventListener('resize', fitArena);
  window.visualViewport?.addEventListener('resize', fitArena);
  document.getElementById('pause').onclick = () => {
    release();
    game.pause();
    syncOverlay();
  };
}
