'use strict';

// Bootstrap and fixed-step scheduling only.
const frameClock = VoidTiming.createClock();
function showNetworkStatus(state) {
  const playing = state.active && state.connected;
  document.getElementById('network-status').hidden = !playing;
  document.getElementById('network-status-text').textContent = state.text;
  document.getElementById('pause').hidden = playing;
  document.getElementById('debug-open').hidden = playing;
  updateLobby(state);
}
const networkTest = VoidNetwork.create({
  game,
  onStatus: showNetworkStatus,
  onConnected(role, hunters) {
    game.startDuel(hunters);
    updateSoundButton('network-sound');
    release();
    syncOverlay();
    hud();
  },
  onExit(message) {
    if (game.mode !== 'menu') game.newRun();
    game.mode = 'menu';
    openMenu('multiplayer', message);
    hud();
  }
});
const aiMatch = VoidAI.createMatch(game);
document.getElementById('network-leave').onclick = () => networkTest.leave();
document.getElementById('network-sound').onclick = () => {
  sound = !sound;
  updateSoundButton('network-sound');
  tone(500);
  canvas.focus();
};
document.getElementById('slam').onpointerdown = e => {
  e.preventDefault();
  playerController.slam();
};
// A downed online Hunter watches the teammate who is still fighting.
function watchedHunter() {
  return game.player.hp <= 0 && game.partner?.hp > 0 ? game.partner : game.player;
}
function loop(t) {
  syncCameraRoom();
  keyboardController.refreshAim();
  const cameraDt = cameraStamp === null ? 0 : Math.max(0, Math.min(.25, (t - cameraStamp) / 1000));
  cameraStamp = t;
  frameClock.advance(t, game.room, !document.hidden && ['play', 'bossPractice', 'tutorial', 'tutorialSuccess', 'reward'].includes(game.mode), dt => {
    const mode = game.mode,
      room = game.room;
    const command = playerController.read(), previousSwing = game.room.melee.find(swing => swing.origin === game.player);
    if (networkTest.isActive && !networkTest.connected) return false;
    if (networkTest.isClient) {
      networkTest.sendHunterInput(command);
      touchController.acceptAttack();
    }
    else if (aiMatch.active) {
      aiMatch.step(dt, command);
      if (playsHunter()) touchController.acceptAttack();
    }
    else game.step(dt, VoidInput.simulation(command), networkTest.role === 'boss' ? networkTest.hunterInput() : null);
    networkTest.tick(dt);
    playerController.afterStep(command, previousSwing);
    if (game.player.hp < lastHp) heartFlash = .35;
    if (lastJumpCd > 0 && game.player.jumpCd <= 0) jumpFlash = .2;
    lastHp = game.player.hp;
    lastJumpCd = game.player.jumpCd;
    heartFlash = Math.max(0, heartFlash - dt);
    jumpFlash = Math.max(0, jumpFlash - dt);
    return game.mode === mode && game.room === room;
  });
  syncCameraRoom();
  if (!document.hidden && ['play', 'bossPractice', 'tutorial', 'tutorialSuccess', 'reward'].includes(game.mode)) camera.follow(game.mode === 'bossPractice' && !playsHunter() ? game.boss : watchedHunter(), cameraDt);
  keyboardController.refreshAim();
  syncOverlay();
  hud();
  touchController.drawAim();
  draw();
  const events = game.events.splice(0);
  networkTest.relay(events);
  for (const e of events) {
    if (e === 'swing') tone(160, .065, 'triangle', .018);
    if (e === 'hurt') tone(90, .2, 'sawtooth');
    if (e === 'jump') tone(400, .12, 'sine');
    if (e === 'bossdead') tone(600, .45);
    if (e === 'phase') tone(310, .2);
    if (e === 'slam') tone(70, .3, 'square');
  }
  requestAnimationFrame(loop);
}
const debugPanel = createDebugCodex({
  game,
  releaseInput() {
    release();
  },
  syncOverlay,
  hud,
  drawEnemy: (e, c) => VoidArt.supported ? VoidArt.card(c, 140, 120, e.type) : drawMob(e, c, 3),
  drawPerson: (kind, c) => VoidArt.supported ? VoidArt.card(c, 140, 120, kind) : person(70, 86, kind, 1.25, c)
});
bindInput();
syncOverlay();
hud();
fitArena();
draw();
requestAnimationFrame(loop);
