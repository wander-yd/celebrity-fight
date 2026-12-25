'use strict';

// Arena objects: walls, pillars, crates, barrels, springboards and a Boss's raised wall.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const env = { Math, console };
vm.createContext(env);
for (const file of ['weapon.js', 'pickup.js', 'actor-state.js', 'projectile.js', 'arena-objects.js', 'effects.js', 'characters.js', 'boss-skills.js', 'upgrades.js', 'match.js', 'core.js', 'controller.js', 'ai.js'])
  vm.runInContext(fs.readFileSync('dist/' + file, 'utf8'), env, { filename: file });
const { Arena, ARENA, moveBody, nearestFree, steer, THEMES } = env.VoidArena, Objects = vm.runInContext('VoidObjects', env), STEP = 1 / 60, idle = { mx: 0, my: 0, aimAngle: 0, attack: false };
const test = (name, run) => { run(); console.log('PASS ' + name); };
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function fight(boss, hunters = ['trump'], objects = []) {
  const game = new Arena(seeded(3));
  game.startDuel(hunters.length, { boss, hunters });
  game.duel.countdown = 0;
  game.room.objects = objects;
  return game;
}
const run = (game, seconds, boss = {}, hunters = null) => { for (let i = 0; i < Math.round(seconds / STEP); i++) game.step(STEP, boss, hunters || game.hunters().map(() => idle)); };
const box = (kind, x, y, w, h, more) => ({ kind, x, y, w, h, flash: 0, ...more }), round = (kind, x, y, r, more) => ({ kind, x, y, r, flash: 0, ...more });
const clear = (room, body) => !Objects.inside(room, body.x, body.y, body.r - .01);

test('every layout keeps the starting places, the centre and the paths around objects open', () => {
  const layouts = [...Array.from({ length: Objects.LAYOUTS }, (_, i) => ['match ' + i, Objects.match(i), [[229, 244], [229, 294], [229, 364], [229, 434], [229, 484], [499, 364]]]),
    ...THEMES.map((_, i) => ['level ' + (i + 1), Objects.level(i + 1), [[364, 419], [364, 140]]])];
  for (const [name, objects, places] of layouts) {
    const room = { objects };
    for (const kind of ['crate', 'barrel', 'pad']) assert.ok(objects.some(o => o.kind === kind), name + ' has a ' + kind);
    assert.ok(objects.some(o => o.kind === 'wall' || o.kind === 'pillar'), name + ' has cover');
    for (const [x, y] of places) assert.ok(!Objects.inside(room, x, y, 27), name + ' start ' + x + ',' + y);
    assert.ok(!Objects.inside(room, ARENA.centerX, ARENA.centerY, 70), name + ' centre');
    // A Boss-sized body can walk from any corner to any other.
    const corners = [[60, 60], [668, 60], [668, 668], [60, 668]];
    for (const from of corners) for (const to of corners) {
      const body = { x: from[0], y: from[1], r: 27 };
      for (let i = 0; i < 60 * 12 && Math.hypot(body.x - to[0], body.y - to[1]) > 6; i++) steer(room, body, { x: to[0], y: to[1] }, 180, STEP);
      assert.ok(Math.hypot(body.x - to[0], body.y - to[1]) <= 6, name + ' path ' + from + ' to ' + to);
    }
  }
});
test('walls stop bodies, let them slide, and are cleared by a jump; pillars are not', () => {
  const room = { objects: [box('wall', 300, 300, 100, 28)] }, body = { x: 300, y: 260, r: 14 };
  moveBody(room, body, 30, 100);
  assert.ok(clear(room, body) && body.y < 300 && body.x > 320, 'blocked below, still moves sideways');
  const jumper = { x: 300, y: 260, r: 14, jump: .5 };
  moveBody(room, jumper, 0, 100);
  assert.equal(jumper.y, 360);
  const tall = { x: 300, y: 260, r: 14, jump: .5 };
  moveBody({ objects: [round('pillar', 300, 300, 22)] }, tall, 0, 20);
  assert.ok(tall.y < 265);
  const at = nearestFree(room, 300, 300, 14);
  assert.ok(clear(room, { ...at, r: 14 }), 'a spawn inside a wall moves out');
});
test('cover stops shots from both sides; crates break and barrels burn, then hurt everyone near', () => {
  const game = fight('khamenei', ['biden'], [box('wall', 364, 364, 28, 110)]);
  game.boss.x = 470;
  const [hp, health] = [game.player.hp, game.boss.hp];
  game.bullet(game.boss, Math.PI, 300);
  game.attack(game.player, game.boss);
  run(game, 1);
  assert.deepEqual([game.player.hp, game.boss.hp], [hp, health]);
  const crate = fight('khamenei', ['trump'], [box('crate', 290, 364, 40, 36, { hp: 10 })]);
  for (let i = 0; i < 3; i++) crate.attack(crate.player, { x: 400, y: 364 });
  assert.equal(crate.room.objects.length, 0);
  const keg = fight('khamenei', ['trump'], [round('barrel', 290, 364, 15, { hp: 3 }), round('barrel', 350, 364, 15, { hp: 3 })]);
  keg.boss.x = 400;
  const full = keg.boss.hp;
  keg.attack(keg.player, { x: 400, y: 364 });
  run(keg, .5);
  assert.equal(keg.player.hp, keg.player.maxhp, 'the fuse gives time to leave');
  run(keg, 1.5);
  assert.equal(keg.room.objects.length, 0, 'one barrel sets off the next');
  assert.ok(keg.player.hp < keg.player.maxhp && keg.boss.hp <= full - 20);
});
test('a springboard throws a Hunter over a wall, without using the jump, and then rests', () => {
  const game = fight('khamenei', ['trump'], [round('pad', 229, 364, 26, { wait: 0 }), box('wall', 330, 364, 28, 110)]);
  game.boss.x = 660;
  run(game, STEP);
  assert.ok(game.player.jump > .9 && game.player.jumpCd === 0);
  run(game, .9, {}, [{ ...idle, mx: 1 }]);
  assert.ok(game.player.x > 360);
  assert.ok(game.room.objects[0].wait > 0);
  game.player.x = 229;
  run(game, .3);
  assert.equal(game.player.jump, 0, 'not again until it is ready');
  assert.equal(new Arena(seeded(1)).room.objects.length > 0, true, 'campaign levels have objects too');
});
test('a charge breaks crates, and a pillar dazes the Boss', () => {
  const game = fight('xi', ['trump'], [box('crate', 420, 364, 40, 36, { hp: 10 }), round('pillar', 330, 364, 22)]);
  game.practiceBossSlam();
  run(game, .75);
  assert.deepEqual(game.room.objects.map(o => o.kind), ['pillar']);
  assert.equal(game.bossSlam, null);
  assert.ok(game.boss.stun > .4);
});
test('Trump raises a wall between two Hunters that warns first, can be broken, and goes away', () => {
  const game = fight('trump', ['trump', 'kim']);
  game.practiceBossStrike();
  const [wall] = game.room.objects;
  assert.equal(wall.kind, 'barrier');
  assert.ok(wall.w > wall.h && Math.abs(wall.y - (game.player.y + game.partner.y) / 2) < 2, 'it splits them');
  assert.ok(!Objects.inside(game.room, wall.x, wall.y, 5), 'only a warning at first');
  game.room.mobs = [];
  run(game, 1);
  assert.ok(Objects.inside(game.room, wall.x, wall.y, 5));
  run(game, 8);
  assert.equal(game.room.objects.length, 0);
  for (let i = 0; i < 5; i++) { game.practiceCooldowns.strike = 0; game.practiceBossStrike(); }
  assert.equal(game.room.objects.length, 2, 'two at most');
});
test('the three minions do three different jobs', () => {
  const game = fight('trump');
  game.player.hp = 99;
  game.practiceBossStrike(); game.practiceCooldowns.strike = 0; game.practiceBossStrike();
  game.room.objects = [];
  assert.deepEqual(Array.from(game.room.mobs, e => e.type), ['shield', 'chaser', 'shooter', 'chaser']);
  const [guard, chaser, shooter] = game.room.mobs;
  let shots = 0;
  for (let i = 0; i < 240; i++) { game.step(STEP, {}, [idle]); shots += game.room.bullets.some(b => Math.hypot(b.x - shooter.x, b.y - shooter.y) < 12); }
  const far = e => Math.hypot(e.x - game.player.x, e.y - game.player.y);
  assert.ok(Math.hypot(guard.x - game.boss.x, guard.y - game.boss.y) < 100, 'the guard stays with the Boss');
  assert.ok(far(chaser) < 60 && far(shooter) > 130 && shots > 0);
  assert.ok(game.shieldBlocks(guard, game.player));
});
