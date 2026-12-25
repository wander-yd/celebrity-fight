'use strict';

// Online one-on-one transport. The Boss host runs Arena; the Hunter sends
// commands and receives authoritative snapshots over a PeerJS data channel.
const VoidNetwork = (() => {
  const VERSION = 3;
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function snapshot(game) {
    const room = copy({ ...game.room, melee: [], swings: [] });
    const swingOrigin = value => value === game.player ? 'player' : value === game.boss ? 'boss' : null;
    room.melee = game.room.melee.map(({ origin, ...s }) => ({ ...s, originKey: swingOrigin(origin) }));
    room.swings = game.room.swings.map(({ origin, ...s }) => origin ? { ...s, originKey: swingOrigin(origin) } : { ...s });
    return {
      v: VERSION, mode: game.mode, chapter: game.chapter, score: game.score,
      time: game.time, player: copy(game.player), boss: copy(game.boss), arena: room,
      waveTotal: game.waveTotal, spawned: game.spawned, spawnTimer: game.spawnTimer,
      duel: copy(game.duel), bossSlam: copy(game.bossSlam), practiceCooldowns: copy(game.practiceCooldowns), practiceHunterRespawn: game.practiceHunterRespawn,
      practiceHunterAttackQueued: game.practiceHunterAttackQueued,
      practiceResetTimer: game.practiceResetTimer, message: game.message, messageTime: game.messageTime, uid: game.uid
    };
  }
  function applySnapshot(game, state) {
    if (!state || state.v !== VERSION || state.mode !== 'bossPractice' || !state.player || !state.boss || !state.arena) return false;
    const { v, arena, ...rest } = state;
    Object.assign(game, copy(rest));
    // Keep the same arena object: a new one reads as a room change, which resets
    // the camera and drops held keys and fingers.
    Object.assign(game.arena, copy(state.arena));
    const actors = { player: game.player, boss: game.boss };
    for (const key of ['melee', 'swings']) for (const value of game.arena[key] || []) {
      if (value.originKey) value.origin = actors[value.originKey] || game.player;
      delete value.originKey;
    }
    game.landingContacts = new Map();
    return true;
  }
  // Short codes avoid look-alikes (no 0/O, 1/I/L). The prefix keeps rooms apart
  // from other PeerJS apps and from builds with a different packet format.
  const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE_LENGTH = 5, ROOM_PREFIX = 'void-arena-v' + VERSION + '-';
  const JOIN_TIMEOUT = 15000, QUIET_AFTER = 2000;
  function roomCode(random = Math.random) {
    return Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');
  }
  function normalizeCode(value) {
    const code = String(value || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    return code.length === CODE_LENGTH && [...code].every(c => ALPHABET.includes(c)) ? code : null;
  }
  function create({ game, onStatus = () => {}, onConnected = () => {}, onExit = () => {} }) {
    let peer = null, connection = null, role = null, code = '', connected = false, quiet = false, joinTimer = null,
      latestInput = null, attackWaiting = false, jumpWaiting = false,
      pendingAttack = false, pendingJump = false, attackWasHeld = false,
      lastPacketAt = 0, lastInputSentAt = 0, snapshotElapsed = 0,
      inputSeq = 0, snapshotSeq = 0, receivedInputSeq = -1, receivedSeq = -1,
      // Host: how many steps have used the newest input, and sounds to pass on.
      usedInputSeq = -1, inputAge = 0, outgoingEvents = [],
      // Hunter: recent steps, so its own movement can be replayed on host state.
      stepCount = 0, history = [], sentSteps = new Map(), lastSent = null, bossTarget = null, sinceSnapshot = 0;
    const status = text => onStatus({ text, code, role, active: !!role, connected });
    function send(value) {
      if (!connection || !connection.open) return false;
      connection.send(value);
      return true;
    }
    function reset() {
      const oldPeer = peer;
      clearTimeout(joinTimer);
      peer = null; connection = null; role = null; code = ''; connected = false; quiet = false;
      latestInput = null; attackWaiting = jumpWaiting = pendingAttack = pendingJump = attackWasHeld = false;
      lastInputSentAt = snapshotElapsed = inputSeq = snapshotSeq = 0;
      receivedInputSeq = receivedSeq = usedInputSeq = -1;
      inputAge = stepCount = sinceSnapshot = 0;
      outgoingEvents = []; history = []; sentSteps = new Map(); lastSent = null; bossTarget = null;
      try { oldPeer?.destroy(); } catch (_) {}
    }
    function shutdown(message = '') {
      if (!role) return;
      reset();
      status('');
      onExit(message);
    }
    function receiveInput(packet) {
      if (packet.t !== 'input' || !Number.isInteger(packet.seq) || packet.seq <= receivedInputSeq) return;
      receivedInputSeq = packet.seq;
      latestInput = VoidInput.command(packet.input);
      // Packets can arrive faster than the simulation reads them; never lose a tap.
      attackWaiting ||= latestInput.attackPressed;
      jumpWaiting ||= latestInput.jumpPressed;
      lastPacketAt = performance.now();
    }
    function receiveSnapshot(packet) {
      if (packet.t !== 'snapshot' || !Number.isFinite(packet.seq) || packet.seq <= receivedSeq) return;
      const shown = { player: { x: game.player.x, y: game.player.y }, boss: game.boss && { x: game.boss.x, y: game.boss.y } };
      if (!applySnapshot(game, packet.state)) return;
      receivedSeq = packet.seq;
      lastPacketAt = performance.now();
      sinceSnapshot = 0;
      if (Array.isArray(packet.events)) game.events.push(...packet.events.filter(e => typeof e === 'string'));
      if (predicting()) replay(packet);
      // Blend small corrections; jump straight to large ones such as a new match.
      settle(game.player, shown.player, .3);
      bossTarget = { x: game.boss.x, y: game.boss.y };
      if (shown.boss) settle(game.boss, shown.boss, 0);
    }
    const predicting = () => !!game.duel && game.duel.countdown <= 0 && !game.duel.winner && game.player.hp > 0;
    function settle(actor, from, share) {
      if (Math.hypot(actor.x - from.x, actor.y - from.y) > 80) return;
      actor.x = from.x + (actor.x - from.x) * share;
      actor.y = from.y + (actor.y - from.y) * share;
    }
    // The host state is already old. Repeat the steps it has not used yet.
    function replay(packet) {
      const sent = sentSteps.get(packet.ack);
      if (sent === undefined) return;
      const from = sent + (Number.isInteger(packet.age) ? packet.age : 0), sounds = game.events.length;
      history = history.filter(entry => entry.step >= from);
      for (const seq of sentSteps.keys()) if (seq < packet.ack) sentSteps.delete(seq);
      for (const entry of history) game.moveOnlineHunter(entry.dt, entry.input);
      game.events.length = sounds;
    }
    function predict(dt) {
      if (!predicting()) { history = []; return; }
      const input = { mx: lastSent.moveX, my: lastSent.moveY, aimAngle: lastSent.aimAngle, jumpPressed: lastSent.jumpPressed };
      lastSent = { ...lastSent, jumpPressed: false };
      history.push({ step: stepCount, dt, input });
      if (history.length > 120) history.shift();
      game.moveOnlineHunter(dt, input);
      // Between snapshots, keep the rest of the arena moving for a moment.
      if (++sinceSnapshot > 6) return;
      if (bossTarget) settle(game.boss, { x: bossTarget.x, y: bossTarget.y }, .6);
      for (const b of game.room.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    }
    function attach(conn, owner) {
      conn.on('open', () => {
        if (peer !== owner || connected) { conn.close(); return; }
        clearTimeout(joinTimer);
        connection = conn;
        connected = true;
        lastPacketAt = performance.now();
        status('');
        onConnected(role);
      });
      conn.on('data', packet => {
        if (conn !== connection || !packet || typeof packet !== 'object' || packet.v !== VERSION) return;
        if (role === 'boss') receiveInput(packet); else receiveSnapshot(packet);
      });
      const lost = () => {
        if (conn === connection) shutdown('The other player disconnected.');
        else if (peer === owner && role === 'hunter') shutdown('That room is full or closed.');
      };
      conn.on('close', lost);
      conn.on('error', lost);
    }
    function openPeer(id, onOpen, onError) {
      const current = id ? new Peer(id) : new Peer();
      peer = current;
      current.on('open', () => { if (peer === current) onOpen(current); });
      current.on('error', error => { if (peer === current && !connected) onError(error?.type); });
      // Phones drop the room service when the browser is in the background, for
      // example while sending the code. A running match does not need it.
      current.on('disconnected', () => setTimeout(() => {
        if (peer === current && !connected && !current.destroyed) current.reconnect();
      }, 1000));
      return current;
    }
    function available() {
      if (role) return false;
      if (typeof Peer === 'function') return true;
      onExit('Online play could not load. Check your internet connection and reload.');
      return false;
    }
    function host(attempts = 5) {
      if (!available()) return false;
      role = 'boss';
      const wanted = roomCode();
      status('Opening a room…');
      let opened = false;
      const current = openPeer(ROOM_PREFIX + wanted, () => {
        opened = true;
        code = wanted;
        status('Waiting for your friend to join…');
      }, type => {
        if (type === 'unavailable-id' && !opened && attempts > 1) { reset(); host(attempts - 1); }
        else if (!opened || !['network', 'server-error', 'socket-error', 'socket-closed'].includes(type)) shutdown('Could not open a room. Try again.');
      });
      current.on('connection', conn => attach(conn, current));
      return true;
    }
    function join(value) {
      const wanted = normalizeCode(value);
      if (!wanted) { status('Enter the 5-character room code.'); return false; }
      if (!available()) return false;
      role = 'hunter';
      status('Connecting…');
      joinTimer = setTimeout(() => shutdown('Could not connect. Try again, or put both devices on the same Wi-Fi.'), JOIN_TIMEOUT);
      let asked = false;
      openPeer(null, current => {
        if (asked) return;
        asked = true;
        attach(current.connect(ROOM_PREFIX + wanted, { reliable: true }), current);
      }, type => shutdown(type === 'peer-unavailable' ? 'No room with that code. Check it and try again.' : 'Could not connect. Try again.'));
      return true;
    }
    // Called once per fixed step on both devices.
    function tick(dt) {
      if (!connected) return;
      const silent = performance.now() - lastPacketAt > QUIET_AFTER;
      if (silent !== quiet) {
        quiet = silent;
        status(quiet ? 'Waiting for the other player…' : '');
      }
      if (role !== 'boss') {
        if (lastSent) predict(dt);
        stepCount++;
        return;
      }
      snapshotElapsed += dt;
      if (snapshotElapsed + 1e-9 < 1 / 30) return;
      snapshotElapsed = 0;
      send({ t: 'snapshot', v: VERSION, seq: ++snapshotSeq, ack: usedInputSeq, age: inputAge, events: outgoingEvents, state: snapshot(game) });
      outgoingEvents = [];
    }
    // Sounds the Hunter should hear too. Its own jump already played there.
    function relay(events) {
      if (connected && role === 'boss') outgoingEvents.push(...events.filter(e => e !== 'jump'));
    }
    function requestJump() {
      if (!connected || role !== 'hunter') return false;
      pendingJump = true;
      return true;
    }
    function sendHunterInput(command) {
      if (!connected || role !== 'hunter') return;
      if (command.attackPressed || command.attackHeld && !attackWasHeld) pendingAttack = true;
      attackWasHeld = command.attackHeld;
      const now = performance.now();
      if (now - lastInputSentAt < 1000 / 30 && !pendingJump) return;
      lastInputSentAt = now;
      const aimAngle = command.aimAngle ?? Math.atan2(command.aim.y - game.player.y, command.aim.x - game.player.x);
      const input = { moveX: command.moveX, moveY: command.moveY, aimAngle,
        attackHeld: command.attackHeld, attackPressed: pendingAttack, jumpPressed: pendingJump };
      if (!send({ t: 'input', v: VERSION, seq: ++inputSeq, input })) return;
      sentSteps.set(inputSeq, stepCount);
      lastSent = input;
      pendingAttack = pendingJump = false;
    }
    function hunterInput() {
      if (!connected || role !== 'boss') return null;
      const attackPressed = attackWaiting, jumpPressed = jumpWaiting;
      attackWaiting = jumpWaiting = false;
      if (usedInputSeq === receivedInputSeq) inputAge++;
      else { usedInputSeq = receivedInputSeq; inputAge = 1; }
      if (!latestInput || performance.now() - lastPacketAt > 350) return { mx: 0, my: 0, attack: false, attackPressed, jumpPressed };
      return { mx: latestInput.moveX, my: latestInput.moveY, aimAngle: latestInput.aimAngle, attack: latestInput.attackHeld, attackPressed, jumpPressed };
    }
    return Object.freeze({ host, join, tick, relay, requestJump, sendHunterInput, hunterInput, leave: () => shutdown(''),
      get role() { return role; }, get connected() { return connected; }, get isClient() { return role === 'hunter'; }, get isActive() { return !!role; } });
  }
  return Object.freeze({ create, snapshot, applySnapshot, roomCode, normalizeCode });
})();
