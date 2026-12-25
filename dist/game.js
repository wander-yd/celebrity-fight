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
  crew: VoidAI.createCrew(game),
  cast: side => chosen[side],
  onStatus: showNetworkStatus,
  // On a Hunter's device the first snapshot brings the real cast.
  onConnected(role, hunters, cast = []) {
    game.startDuel(hunters, VoidAI.fillCast({ boss: chosen.boss, hunters: Array.from({ length: hunters }, (_, i) => cast[i]) }));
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
  VoidSound.toggle();
  updateSoundButton('network-sound');
  canvas.focus();
};
document.getElementById('slam').onpointerdown = e => {
  e.preventDefault();
  playerController.slam();
};
// A downed online Hunter watches the teammate who is still fighting.
function watchedHunter() {
  return game.player.hp > 0 ? game.player : game.partners.find(h => h.hp > 0) || game.player;
}
// Seconds each kind of hit holds the picture. Presentation timing only: no combat step changes.
const HIT_STOPS = Object.freeze({ hit: .035, bossHit: .05, kill: .055, bossdead: .15, hurt: .07 });
let hitStop = 0,
  lastStop = -1;
function feelHits() {
  for (const cue of VoidArt.takeCues()) {
    // These two also arrive as combat events, which make the sound.
    if (cue !== 'hurt' && cue !== 'bossdead') VoidSound.play(cue);
    // Several hits in a row must not turn into slow motion.
    if (HIT_STOPS[cue] && !calmMotion && (game.time - lastStop > .15 || game.time < lastStop || cue === 'bossdead')) {
      hitStop = Math.max(hitStop, HIT_STOPS[cue]);
      lastStop = game.time;
    }
  }
}
function loop(t) {
  syncCameraRoom();
  keyboardController.refreshAim();
  const cameraDt = cameraStamp === null ? 0 : Math.max(0, Math.min(.25, (t - cameraStamp) / 1000));
  cameraStamp = t;
  hitStop = Math.max(0, hitStop - cameraDt);
  // A hit holds the picture for a few frames. Online matches never wait.
  frameClock.advance(t, game.room, (hitStop <= 0 || networkTest.isActive) && !document.hidden && ['play', 'bossPractice', 'tutorial', 'tutorialSuccess', 'reward'].includes(game.mode), dt => {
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
    else game.step(dt, VoidInput.simulation(command), networkTest.role === 'boss' ? networkTest.hunterInput(dt) : null);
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
  for (const e of events) VoidSound.play(e);
  feelHits();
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
buttonEditor.bind();
VoidSound.bind();
syncOverlay();
hud();
fitArena();
draw();
requestAnimationFrame(loop);
