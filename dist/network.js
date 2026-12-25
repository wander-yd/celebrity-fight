'use strict';

// Online match, one Boss against up to three Hunters. The Boss host runs Arena,
// and the computer plays any seat nobody took.
// Hunters send commands and receive authoritative snapshots over VoidTransport.
const VoidNetwork = (() => {
  const VERSION = 7;
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  function snapshot(game) {
    const room = copy({ ...game.room, melee: [], swings: [] });
    const swingOrigin = value => value === game.boss ? 'boss' : game.hunters().includes(value) ? game.hunters().indexOf(value) : null;
    room.melee = game.room.melee.map(({ origin, ...s }) => ({ ...s, originKey: swingOrigin(origin) }));
    room.swings = game.room.swings.map(({ origin, ...s }) => origin ? { ...s, originKey: swingOrigin(origin) } : { ...s });
    return {
      v: VERSION, mode: game.mode, chapter: game.chapter, score: game.score,
      time: game.time, hunters: copy(game.hunters()), boss: copy(game.boss), arena: room,
      waveTotal: game.waveTotal, spawned: game.spawned, spawnTimer: game.spawnTimer,
      duel: copy(game.duel), bossSlam: copy(game.bossSlam), practiceCooldowns: copy(game.practiceCooldowns), practiceHunterRespawn: game.practiceHunterRespawn,
      practiceHunterAttackQueued: game.practiceHunterAttackQueued,
      practiceResetTimer: game.practiceResetTimer, message: game.message, messageTime: game.messageTime, uid: game.uid
    };
  }
  // On a Hunter's device `player` is always the Hunter it controls, so the camera,
  // hearts and controls need no special case. `you` is this device's slot.
  function applySnapshot(game, state, you = 0) {
    if (!state || state.v !== VERSION || state.mode !== 'bossPractice' || !state.hunters?.[you] || !state.boss || !state.arena) return false;
    const { v, arena, hunters: sent, ...rest } = state, hunters = copy(sent);
    Object.assign(game, copy(rest), { player: hunters[you], partners: hunters.filter((_, slot) => slot !== you) });
    // Keep the same arena object: a new one reads as a room change, which resets
    // the camera and drops held keys and fingers.
    Object.assign(game.arena, copy(state.arena));
    for (const key of ['melee', 'swings']) for (const value of game.arena[key] || []) {
      if (value.originKey != null) value.origin = value.originKey === 'boss' ? game.boss : hunters[value.originKey] || game.player;
      delete value.originKey;
    }
    game.landingContacts = new Map();
    return true;
  }
  // Short codes avoid look-alikes (no 0/O, 1/I/L). The prefix keeps rooms apart
  // from other apps on the same service and from builds with a different packet format.
  const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE_LENGTH = 5, ROOM_PREFIX = 'void-arena-v' + VERSION + '-';
  const JOIN_TIMEOUT = 15000, QUIET_AFTER = 2000;
  function roomCode(random = Math.random) {
    return Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');
  }
  function normalizeCode(value) {
    const code = String(value || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    return code.length === CODE_LENGTH && [...code].every(c => ALPHABET.includes(c)) ? code : null;
  }
  const MAX_HUNTERS = 3;
  // `crew` runs the computer players; `cast` is this device's chosen politician.
  function create({ game, crew, cast = () => null, onStatus = () => {}, onConnected = () => {}, onExit = () => {} }) {
    // `connected` means the match is on. Before that, players gather in the lobby.
    let room = null, role = null, code = '', connected = false, quiet = false, joinTimer = null, lastPacketAt = 0,
      // Host: one entry per Hunter, in slot order while the match is on.
      hunters = [], seats = 2, snapshotElapsed = 0, snapshotSeq = 0, outgoingEvents = [],
      // Hunter: the link to the host, waiting taps, and recent steps so its own
      // movement can be replayed on host state.
      hostLink = null, pendingAttack = false, pendingJump = false, attackWasHeld = false, lastInputSentAt = 0, inputSeq = 0, receivedSeq = -1,
      stepCount = 0, history = [], sentSteps = new Map(), lastSent = null, bossTarget = null, sinceSnapshot = 0,
      // Hunter: this player's own secret choices. Nobody else's are sent.
      draft = null;
    const status = text => onStatus({ text, code, role, active: !!role, connected, hunters: hunters.length, seats: Math.max(seats, hunters.length) });
    function reset() {
      const oldRoom = room;
      clearTimeout(joinTimer);
      room = null; role = null; code = ''; connected = false; quiet = false; lastPacketAt = 0;
      hunters = []; snapshotElapsed = snapshotSeq = 0; outgoingEvents = [];
      hostLink = null; pendingAttack = pendingJump = attackWasHeld = false;
      lastInputSentAt = inputSeq = 0; receivedSeq = -1;
      stepCount = sinceSnapshot = 0; history = []; sentSteps = new Map(); lastSent = null; bossTarget = null; draft = null;
      oldRoom?.close();
    }
    function shutdown(message = '') {
      if (!role) return;
      reset();
      status('');
      onExit(message);
    }
    const valid = packet => !!packet && typeof packet === 'object' && packet.v === VERSION;
    function receiveInput(hunter, packet) {
      if (valid(packet) && packet.t === 'who') { hunter.who = VoidCast.valid(packet.who, null); return; }
      if (valid(packet) && packet.t === 'pick' && connected && packet.round === game.duel?.round) {
        game.choose(hunters.indexOf(hunter), packet.index);
        return;
      }
      if (!valid(packet) || packet.t !== 'input' || !Number.isInteger(packet.seq) || packet.seq <= hunter.receivedSeq) return;
      hunter.receivedSeq = packet.seq;
      hunter.input = VoidInput.command(packet.input);
      // Packets can arrive faster than the simulation reads them; never lose a tap.
      hunter.attackWaiting ||= hunter.input.attackPressed;
      hunter.jumpWaiting ||= hunter.input.jumpPressed;
      hunter.lastPacketAt = performance.now();
    }
    function receiveSnapshot(packet) {
      if (!connected || !Number.isFinite(packet.seq) || packet.seq <= receivedSeq) return;
      const shown = { player: { x: game.player.x, y: game.player.y }, boss: game.boss && { x: game.boss.x, y: game.boss.y } };
      if (!applySnapshot(game, packet.state, packet.you)) return;
      receivedSeq = packet.seq;
      lastPacketAt = performance.now();
      sinceSnapshot = 0;
      draft = Array.isArray(packet.offer) ? { offer: packet.offer.map(String), mine: packet.mine ? String(packet.mine) : null } : null;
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
    function lobbyStatus() {
      status(!hunters.length ? 'Waiting for your friends to join…' : (hunters.length === 1 ? '1 friend is here.' : hunters.length + ' friends are here.') + ' Start when everyone is ready.');
    }
    function admit(link) {
      if (connected || hunters.length >= MAX_HUNTERS) { link.close(); return; }
      const hunter = { link, input: null, attackWaiting: false, jumpWaiting: false, lastPacketAt: 0, receivedSeq: -1,
        // How many steps have used the newest input.
        usedSeq: -1, age: 0, gone: false };
      hunters.push(hunter);
      link.onData = packet => receiveInput(hunter, packet);
      link.onClose = () => depart(hunter);
      lobbyStatus();
    }
    function depart(hunter) {
      if (!hunters.includes(hunter) || hunter.gone) return;
      if (!connected) {
        hunters = hunters.filter(h => h !== hunter);
        lobbyStatus();
        return;
      }
      hunter.gone = true;
      if (hunters.every(h => h.gone)) { shutdown('The other player disconnected.'); return; }
      game.say('A Hunter left. The computer takes over.', 3);
    }
    // Host only: begins the match, or a rematch with whoever is still here.
    function start() {
      if (role !== 'boss') return false;
      hunters = hunters.filter(h => !h.gone);
      if (!hunters.length) return false;
      const first = !connected;
      connected = true;
      for (const hunter of hunters) {
        hunter.lastPacketAt = performance.now();
        if (first) hunter.link.send({ t: 'start', v: VERSION });
      }
      status('');
      crew.reset();
      onConnected(role, Math.max(seats, hunters.length), hunters.map(h => h.who));
      return true;
    }
    function available() {
      if (role) return false;
      if (VoidTransport.available()) return true;
      onExit('Online play could not load. Check your internet connection and reload.');
      return false;
    }
    function host(attempts = 5) {
      if (!available()) return false;
      role = 'boss';
      const wanted = roomCode();
      status('Opening a room…');
      room = VoidTransport.open({
        id: ROOM_PREFIX + wanted,
        onReady() { if (!code) { code = wanted; lobbyStatus(); } },
        onLink: admit,
        onError(reason) {
          if (connected || code && reason === 'service') return;
          if (reason === 'taken' && !code && attempts > 1) { reset(); host(attempts - 1); }
          else shutdown('Could not open a room. Try again.');
        }
      });
      return true;
    }
    function join(value) {
      const wanted = normalizeCode(value);
      if (!wanted) { status('Enter the 5-character room code.'); return false; }
      if (!available()) return false;
      role = 'hunter';
      status('Connecting…');
      joinTimer = setTimeout(() => shutdown('Could not connect. Try again, or put both devices on the same Wi-Fi.'), JOIN_TIMEOUT);
      room = VoidTransport.open({
        to: ROOM_PREFIX + wanted,
        onLink(link) {
          clearTimeout(joinTimer);
          hostLink = link;
          // A link left behind by an earlier room must not touch this one.
          link.onData = packet => {
            if (hostLink !== link || !valid(packet)) return;
            if (!connected && ['start', 'snapshot'].includes(packet.t)) {
              connected = true;
              lastPacketAt = performance.now();
              status('');
              onConnected(role, 1);
            }
            if (packet.t === 'snapshot') receiveSnapshot(packet);
          };
          link.onClose = () => hostLink === link && shutdown(connected ? 'The other player disconnected.' : 'That room is full or closed.');
          sendWho();
          status('You are in. Waiting for the host to start…');
        },
        onError(reason) {
          if (hostLink) return;
          shutdown(reason === 'missing' ? 'No room with that code. Check it and try again.' : reason === 'closed' ? 'That room is full or closed.' : 'Could not connect. Try again.');
        }
      });
      return true;
    }
    // Called once per fixed step on both devices.
    function tick(dt) {
      if (!connected) return;
      const heard = role === 'boss' ? Math.min(...hunters.filter(h => !h.gone).map(h => h.lastPacketAt)) : lastPacketAt,
        silent = performance.now() - heard > QUIET_AFTER;
      if (silent !== quiet) {
        quiet = silent;
        status(quiet ? hunters.filter(h => !h.gone).length > 1 ? 'Waiting for a Hunter…' : 'Waiting for the other player…' : '');
      }
      if (role !== 'boss') {
        if (lastSent) predict(dt);
        stepCount++;
        return;
      }
      crew.draft(dt, game.hunters().map((_, slot) => slot).filter(bot));
      snapshotElapsed += dt;
      if (snapshotElapsed + 1e-9 < 1 / 30) return;
      snapshotElapsed = 0;
      const state = snapshot(game);
      snapshotSeq++;
      hunters.forEach((h, you) => {
        if (!h.gone) h.link.send({ t: 'snapshot', v: VERSION, seq: snapshotSeq, you, ack: h.usedSeq, age: h.age, events: outgoingEvents, state, offer: game.draft?.offers[you], mine: game.draft?.picks[you] });
      });
      outgoingEvents = [];
    }
    // Sounds the Hunter should hear too. Its own jump already played there.
    function relay(events) {
      if (connected && role === 'boss') outgoingEvents.push(...events.filter(e => e !== 'jump'));
    }
    const bot = slot => !hunters[slot] || hunters[slot].gone;
    function sendWho() {
      return role === 'hunter' && !!hostLink?.send({ t: 'who', v: VERSION, who: cast('hunter') });
    }
    // Host: Hunters in the match, at least one per friend. The computer plays the rest.
    function setSeats(count) {
      seats = clampSeats(count);
      if (role === 'boss' && !connected && code) lobbyStatus();
    }
    const clampSeats = count => Math.max(1, Math.min(MAX_HUNTERS, count));
    function choose(index) {
      return connected && role === 'hunter' && hostLink.send({ t: 'pick', v: VERSION, round: game.duel?.round, index });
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
      if (!hostLink.send({ t: 'input', v: VERSION, seq: ++inputSeq, input })) return;
      sentSteps.set(inputSeq, stepCount);
      lastSent = input;
      pendingAttack = pendingJump = false;
    }
    // Host: one input per Hunter for this step, in slot order.
    function hunterInput(dt) {
      if (!connected || role !== 'boss') return null;
      return game.hunters().map((_, slot) => {
        if (bot(slot)) return crew.hunter(slot, dt);
        const h = hunters[slot];
        const taps = { attackPressed: h.attackWaiting, jumpPressed: h.jumpWaiting };
        h.attackWaiting = h.jumpWaiting = false;
        if (h.usedSeq === h.receivedSeq) h.age++;
        else { h.usedSeq = h.receivedSeq; h.age = 1; }
        if (!h.input || performance.now() - h.lastPacketAt > 350) return { mx: 0, my: 0, attack: false, ...taps };
        return { mx: h.input.moveX, my: h.input.moveY, aimAngle: h.input.aimAngle, attack: h.input.attackHeld, ...taps };
      });
    }
    return Object.freeze({ host, join, start, sendWho, setSeats, MAX_HUNTERS, choose, tick, relay, requestJump, sendHunterInput, hunterInput, leave: () => shutdown(''),
      get role() { return role; }, get draft() { return draft; }, get connected() { return connected; }, get isClient() { return role === 'hunter'; }, get isActive() { return !!role; } });
  }
  return Object.freeze({ create, snapshot, applySnapshot, roomCode, normalizeCode });
})();
