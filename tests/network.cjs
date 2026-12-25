'use strict';

const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
const { harness } = require('./harness.cjs');
let now = 1000;
const env = { performance: { now: () => now }, setTimeout: () => 0, clearTimeout() {} };
vm.createContext(env);
for (const file of ['weapon.js', 'pickup.js', 'actor-state.js', 'projectile.js', 'effects.js', 'boss-skills.js', 'core.js', 'controller.js', 'network.js']) {
  vm.runInContext(fs.readFileSync('dist/' + file, 'utf8'), env, { filename: file });
}
const { Arena, PLAYER_ABILITIES } = env.VoidArena;
const Net = vm.runInContext('VoidNetwork', env);
const STEP = 1 / 60;
const pass = name => console.log('PASS ' + name);
function duel() {
  const game = new Arena(() => .5);
  game.startDuel();
  game.duel.countdown = 0;
  game.boss.grace = 0;
  game.player.inv = 0;
  return game;
}

// In-memory PeerJS stand-in: messages are copied, as they are on a real channel.
class Emitter {
  constructor() { this.handlers = {}; }
  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, value) { for (const fn of this.handlers[name] || []) fn(value); }
}
let lag = 0, wire = [];
const arrive = () => { while (wire.length && wire[0].at <= now) wire.shift().go(); };
class Channel extends Emitter {
  constructor() { super(); this.open = false; }
  send(value) {
    const data = JSON.parse(JSON.stringify(value)), go = () => this.other.emit('data', data);
    if (lag) wire.push({ at: now + lag, go }); else go();
  }
  close() {
    if (this.closed) return;
    this.closed = true; this.open = false;
    this.emit('close'); this.other.close();
  }
}
const peers = new Map();
class FakePeer extends Emitter {
  constructor(id) { super(); this.id = id || 'guest' + peers.size; this.channels = []; peers.set(this.id, this); }
  ready() { this.emit('open', this.id); }
  connect(id) {
    const mine = new Channel(), theirs = new Channel();
    mine.other = theirs; theirs.other = mine;
    this.channels.push(mine);
    const target = peers.get(id);
    if (!target) { this.missing = true; return mine; }
    target.channels.push(theirs);
    target.emit('connection', theirs);
    this.pending = () => { theirs.open = mine.open = true; theirs.emit('open'); mine.emit('open'); };
    return mine;
  }
  destroy() { this.destroyed = true; peers.delete(this.id); for (const c of this.channels) c.close(); }
}
env.Peer = FakePeer;
const newest = () => [...peers.values()].at(-1);
function device() {
  const d = { game: new Arena(() => .5), exits: [], status: {} };
  d.net = Net.create({ game: d.game, onStatus: s => d.status = s, onConnected: () => d.game.startDuel(), onExit: m => d.exits.push(m) });
  return d;
}
function link() {
  const boss = device(), hunter = device();
  assert.equal(boss.net.host(), true);
  newest().ready();
  assert.equal(hunter.net.join(boss.status.code.toLowerCase()), true);
  const guest = newest();
  guest.ready();
  guest.pending();
  assert.ok(boss.net.connected && hunter.net.connected);
  boss.game.duel.countdown = 0;
  return { boss, hunter };
}
const idle = { moveX: 0, moveY: 0, aim: { x: 0, y: 0 }, attackHeld: false, attackPressed: false };
function run(pair, steps, command = idle) {
  for (let i = 0; i < steps; i++) {
    now += 1000 / 60;
    arrive();
    pair.hunter.net.sendHunterInput(command);
    pair.hunter.net.tick(STEP);
    pair.boss.game.step(STEP, {}, pair.boss.net.hunterInput());
    pair.boss.net.tick(STEP);
  }
}

{
  const game = duel();
  game.player.x = game.boss.x - 60;
  game.player.y = game.boss.y;
  const hp = game.boss.hp;
  for (let i = 0; i < 24; i++) game.step(STEP, {}, { mx: 0, my: 0, attack: true, aimAngle: Math.PI });
  assert.equal(game.boss.hp, hp, 'the Hunter misses when aiming away from the Boss');
  for (let i = 0; i < 40; i++) game.step(STEP, {}, { mx: 0, my: 0, attack: true, aimAngle: 0 });
  assert.ok(game.boss.hp < hp, 'the Hunter hits when aiming at the Boss');
  const state = Net.snapshot(game);
  assert.doesNotThrow(() => JSON.stringify(state), 'melee origins are encoded without circular references');
  const replica = new Arena(() => .5), room = replica.room;
  assert.equal(Net.applySnapshot(replica, state), true);
  assert.equal(replica.boss.hp, game.boss.hp);
  assert.equal(replica.player.x, game.player.x);
  assert.equal(replica.room, room, 'a snapshot must not look like a room change, which drops held controls');
  assert.ok(replica.room.melee.every(s => s.origin === replica.player || s.origin === replica.boss), 'swing origins point to replica actors');
  assert.equal(Net.applySnapshot(replica, { v: 1 }), false, 'unknown snapshot versions are rejected');
  pass('host decides aimed Hunter hits; snapshots restore the same arena safely');
}
{
  const game = duel(), hunter = game.player;
  game.step(STEP, {}, { mx: 0, my: 0, jumpPressed: true });
  assert.ok(hunter.jump > 0);
  assert.equal(game.room.hazards.length, 0, 'the Hunter jump never fires the Boss missile');
  game.hurt();
  assert.equal(hunter.hp, hunter.maxhp, 'an airborne Hunter dodges');
  hunter.x = game.boss.x - 50;
  hunter.y = game.boss.y;
  const hp = game.boss.hp;
  for (let i = 0; i < 40; i++) game.step(STEP, {}, { mx: 0, my: 0 });
  assert.equal(hunter.jump, 0);
  assert.equal(game.boss.hp, hp - PLAYER_ABILITIES.landing.damage, 'landing on the Boss hurts it once');
  assert.ok(game.boss.staggerCd > 0);
  for (let i = 0; i < 130; i++) game.step(STEP, {}, { mx: 0, my: 0 });
  assert.equal(game.boss.staggerCd, 0, 'the Boss can be staggered again after its resistance ends');
  pass('online Hunter jumps, dodges and stomps by the single-player rules');
}
{
  const game = new Arena(() => .5);
  game.startDuel();
  const x = game.boss.x;
  game.step(STEP, { mx: 1, jumpPressed: true, attack: true }, { mx: 1, my: 0 });
  assert.equal(game.boss.x, x, 'nobody acts during the countdown');
  assert.equal(game.room.hazards.length + game.room.bullets.length, 0);
  for (let i = 0; i < 185; i++) game.step(STEP, {}, { mx: 0, my: 0 });
  game.step(STEP, { mx: 1 }, { mx: 0, my: 0 });
  assert.ok(game.boss.x > x);
  game.player.hp = 1; game.player.inv = 0;
  game.hurt();
  for (let i = 0; i < 120; i++) game.step(STEP, { attack: true }, { mx: 0, my: 0 });
  assert.equal(game.duel.winner, 'boss');
  assert.equal(game.player.hp, 0, 'no respawn in a match');
  game.startDuel();
  assert.equal(game.duel.winner, null);
  assert.equal(game.player.hp, game.player.maxhp);
  game.duel.countdown = 0; game.boss.grace = 0;
  game.damage(game.boss, 9999);
  for (let i = 0; i < 120; i++) game.step(STEP, {}, { mx: 0, my: 0 });
  assert.equal(game.duel.winner, 'hunter');
  assert.equal(game.boss.dead, true, 'the Boss stays down');
  game.newRun();
  assert.equal(game.duel, null, 'a normal run has no match state');
  pass('match has a countdown, one winner, a rematch and no respawns');
}
{
  for (let i = 0; i < 200; i++) assert.equal(Net.normalizeCode(Net.roomCode()).length, 5);
  assert.equal(Net.normalizeCode(' ab-c 23 '), 'ABC23');
  for (const bad of ['', 'ABC2', 'ABC234', 'ABC20', null]) assert.equal(Net.normalizeCode(bad), null);
  pass('room codes are five clear characters and forgive case and spacing');
}
{
  const pair = link(), start = pair.boss.game.player.x;
  run(pair, 30, { ...idle, moveX: -1 });
  assert.ok(pair.boss.game.player.x < start - 60, 'held movement keeps working across snapshots');
  assert.ok(Math.abs(pair.hunter.game.player.x - pair.boss.game.player.x) < 10);
  pair.hunter.net.requestJump();
  run(pair, 3);
  assert.ok(pair.boss.game.player.jump > 0 && pair.hunter.game.player.jump > 0, 'both devices see the jump');
  // A tap shorter than the send interval still becomes exactly one swing.
  run(pair, 60);
  pair.boss.game.player.x = 100;
  let swings = 0;
  run(pair, 1, { ...idle, attackPressed: true });
  for (let i = 0; i < 60; i++) { run(pair, 1); swings += pair.boss.game.events.splice(0).filter(e => e === 'swing').length; }
  assert.equal(swings, 1);
  pair.boss.game.damage(pair.boss.game.boss, 9999);
  run(pair, 4);
  assert.equal(pair.hunter.game.duel.winner, 'hunter', 'both devices see the result');
  pair.boss.game.startDuel();
  run(pair, 4);
  assert.equal(pair.hunter.game.duel.winner, null, 'the rematch reaches the Hunter');
  now += 3000;
  pair.hunter.net.tick(STEP);
  assert.match(pair.hunter.status.text, /waiting/i, 'silence is explained');
  pair.boss.net.leave();
  assert.deepEqual(pair.boss.exits, ['']);
  assert.match(pair.hunter.exits[0], /disconnected/);
  assert.equal(pair.hunter.net.isActive, false);
  assert.equal(pair.hunter.net.host(), true, 'either device can start again after a disconnect');
  pair.hunter.net.leave();
  pass('two linked devices share movement, jumps, taps, results, rematch and disconnect');
}
{
  const pair = link(), late = device();
  late.net.join(pair.boss.status.code || [...peers.keys()].find(k => k.startsWith('void-arena')).slice(-5));
  const guest = newest();
  guest.ready();
  guest.pending();
  assert.equal(late.net.isActive, false);
  assert.match(late.exits[0], /full/);
  assert.ok(pair.boss.net.connected && pair.hunter.net.connected, 'a third player cannot disturb the match');
  const lost = device();
  lost.net.join('ZZZZZ');
  newest().ready();
  newest().emit('error', { type: 'peer-unavailable' });
  assert.match(lost.exits[0], /No room/);
  pair.boss.net.leave();
  pass('full and unknown rooms explain themselves');
}
{
  const h = harness();
  h.click('multiplayer');
  h.click('host-room');
  assert.match(h.el('menu-notice').textContent, /could not load/i, 'missing PeerJS is explained in the menu');
  h.click('join-room');
  h.el('join-code').value = 'abc';
  h.el('join-form').onsubmit({ preventDefault() {} });
  assert.match(h.el('lobby-status').textContent, /5-character/);
  h.click('menu-back');
  h.click('menu-back');
  assert.ok(h.el('start'));
  pass('Multiplayer menu opens without Debug and explains problems');
}
{
  const pair = link();
  run(pair, 4);
  lag = 100;
  run(pair, 20);
  const hunter = pair.hunter.game.player, host = pair.boss.game;
  let x = hunter.x, biggest = 0;
  run(pair, 4, { ...idle, moveX: -1 });
  assert.ok(pair.hunter.game.player.x < x - 8, 'movement shows before the host answers');
  assert.equal(host.player.x, x, 'the host has not heard about it yet');
  for (let i = 0; i < 90; i++) {
    const before = pair.hunter.game.player.x;
    // Turn often: the correction must not pull the Hunter back.
    run(pair, 1, { ...idle, moveX: i % 40 < 20 ? 1 : -1 });
    biggest = Math.max(biggest, Math.abs(pair.hunter.game.player.x - before));
  }
  assert.ok(biggest < 6, 'no visible snap while turning at 200 ms round trip: ' + biggest);
  pair.hunter.net.requestJump();
  run(pair, 2);
  assert.ok(pair.hunter.game.player.jump > 0 && host.player.jump === 0, 'the jump shows at once');
  let wasUp = 1, starts = 0;
  for (let i = 0; i < 70; i++) {
    run(pair, 1);
    const up = pair.hunter.game.player.jump;
    if (up > 0 && wasUp === 0) starts++;
    wasUp = up;
  }
  assert.equal(starts, 0, 'an old snapshot does not replay the jump');
  run(pair, 30);
  assert.ok(Math.hypot(pair.hunter.game.player.x - host.player.x, pair.hunter.game.player.y - host.player.y) < 2, 'both devices settle on the host position');
  host.player.x = 330; host.player.y = 330;
  run(pair, 30);
  assert.ok(Math.abs(pair.hunter.game.player.x - 330) < 2, 'the host always wins');
  lag = 0; wire = [];
  pair.boss.net.leave();
  pass('Hunter movement and jump respond at once with 200 ms delay and settle on the host');
}
{
  const pair = link();
  run(pair, 4);
  pair.hunter.game.events.length = 0;
  pair.boss.net.relay(['swing', 'jump', 'hurt', 'slam']);
  run(pair, 4);
  assert.deepEqual([...pair.hunter.game.events], ['swing', 'hurt', 'slam'], 'each sound arrives once; its own jump is not doubled');
  assert.equal(pair.boss.game.practiceBossSlam(), true);
  run(pair, 4);
  assert.equal(pair.hunter.game.bossSlam.phase, 'windup', 'the Hunter sees the warning');
  pair.boss.net.leave();
  pass('match sounds and the shockwave warning reach the Hunter');
}
