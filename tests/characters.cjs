'use strict';

const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
const env = {};
vm.createContext(env);
for (const file of ['weapon.js', 'pickup.js', 'actor-state.js', 'projectile.js', 'arena-objects.js', 'effects.js', 'characters.js', 'boss-skills.js', 'upgrades.js', 'match.js', 'core.js', 'controller.js', 'ai.js', 'sprites.js']) {
  vm.runInContext(fs.readFileSync('dist/' + file, 'utf8'), env, { filename: file });
}
const { Arena } = env.VoidArena, Cast = vm.runInContext('VoidCast', env), AI = vm.runInContext('VoidAI', env), Sprites = vm.runInContext('VoidSprites', env);
const STEP = 1 / 60, idle = { mx: 0, my: 0 };
const test = (name, fn) => { fn(); console.log('PASS ' + name); };
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
// One Hunter (or more) beside a Boss, ready to act.
function fight(boss, hunters = ['trump'], bossItems = [], items = []) {
  const game = new Arena(seeded(7));
  game.startDuel(hunters.length, { boss, hunters });
  game.beginRound({ ...game.duel, bossItems, hunters: hunters.map(who => ({ who, items: [...items], gone: false })) });
  game.duel.countdown = 0;
  return game;
}
const put = (game, who, dx, dy = 0) => Object.assign(who, { x: game.boss.x + dx, y: game.boss.y + dy });
const run = (game, seconds, inputs = [idle, idle, idle]) => { for (let i = 0; i < seconds * 60; i++) game.step(STEP, {}, inputs); };

test('every politician has a full kit, art and short button names on both sides', () => {
  assert.equal(Cast.CAST.length, 6);
  for (const c of Cast.CAST) {
    assert.ok(c.hunter.skills.length >= 3);
    assert.ok(c.boss.skills.length >= 3);
    assert.ok(Sprites.figures[c.id].hunter(0, false) && Sprites.figures[c.id].boss(0, 'rest'));
    const game = fight(c.id, [c.id]);
    assert.equal(game.boss.who, c.id);
    assert.equal(game.player.maxhp, c.hunter.hearts);
    assert.deepEqual([...game.bossSkills().map(s => s.slot)], ['volley', 'strike', 'slam']);
    assert.ok(game.bossSkills().every(s => s.short.length <= 9 && s.cooldown > 0));
  }
  const kinds = side => new Set(Cast.CAST.map(c => side === 'boss' ? c.boss.strike.kind : c.hunter.landing.kind));
  assert.equal(kinds('boss').size, 6);
  assert.equal(kinds('hunter').size, 6);
});
test('every Hunter hurts the Boss from its own distance, and the third attack is special', () => {
  for (const [who, away, special] of [
    ['trump', 80, g => g.room.shots.some(s => s.kind === 'echo') || g.boss.x > g.at + 15],
    ['biden', 220, g => g.boss.slow > 0 || g.room.shots.some(s => s.slow)],
    ['xi', 150, g => g.room.swings.some(s => s.arc > 6)],
    ['khamenei', 260, g => g.room.shots.filter(s => s.kind === 'drone').length >= 2],
    ['putin', 70, g => g.boss.x < g.player.x],
    ['kim', 200, g => g.room.shots.some(s => s.blast > 90)]
  ]) {
    const game = fight('khamenei', [who]), hp = game.boss.hp;
    put(game, game.player, -away);
    game.at = game.boss.x;
    let seen = false;
    for (let i = 0; i < 60 * 3.4; i++) {
      game.step(STEP, {}, [{ ...idle, attack: true, aimAngle: Math.atan2(game.boss.y - game.player.y, game.boss.x - game.player.x) }]);
      seen ||= special(game);
    }
    assert.ok(game.boss.hp < hp, who + ' hits');
    assert.ok(seen, who + ' special attack');
  }
});
test('every landing does its own thing', () => {
  const land = (who, before = () => {}, others = []) => {
    const game = fight('khamenei', [who, ...others]);
    put(game, game.player, -60);
    before(game);
    game.step(STEP, {}, [{ ...idle, jumpPressed: true }, idle, idle]);
    game.at = game.boss.x;
    run(game, .6);
    return game;
  };
  assert.ok(land('trump').boss.stun > .7 && land('xi').boss.stun < .45, 'a longer stun');
  const team = land('biden', g => put(g, g.partner, -60, 80), ['trump']);
  assert.ok(team.player.inv > .8 && team.partner.inv > .8, 'shield covers the teammate');
  const wall = land('xi', g => { g.bullet({ x: g.player.x, y: g.player.y - 100 }, 0, 1); g.bullet({ x: 60, y: 60 }, 0, 1); });
  assert.equal(wall.room.bullets.length, 1, 'firewall clears only nearby shots');
  const strike = land('khamenei'), hp = strike.boss.hp;
  assert.ok(strike.room.hazards.some(h => h.ally));
  strike.player.inv = 0;
  const hearts = strike.player.hp;
  run(strike, 1);
  assert.ok(strike.boss.hp < hp && strike.player.hp === hearts, 'the air strike hurts only the Boss side');
  assert.ok(land('putin', g => put(g, g.player, -140)).boss.hp < fight('khamenei').boss.hp, 'wide stomp');
  const parade = land('kim'), x = parade.player.x;
  run(parade, .5, [{ ...idle, mx: -1 }]);
  assert.ok(x - parade.player.x > 205 * .5 * 1.3, 'faster after landing');
});
test('every Boss skill of every politician can hit a Hunter who stands still, and be used once per cooldown', () => {
  for (const { id } of Cast.CAST) for (const [slot, use] of [['volley', 'practiceBossVolley'], ['strike', 'practiceBossStrike'], ['slam', 'practiceBossSlam']]) {
    const game = fight(id, ['trump']);
    // On the line of a shot, not in a gap of the ring.
    put(game, game.player, slot === 'slam' ? -110 : slot === 'strike' && id === 'putin' ? -260 : -170);
    const hp = game.player.hp;
    assert.equal(game[use](), true, id + ' ' + slot);
    assert.equal(game[use](), false, id + ' ' + slot + ' cools down');
    for (let i = 0; i < 60 * 6 && game.player.hp === hp; i++) {
      // Mines wait: walk over them.
      game.step(STEP, {}, [{ mx: slot === 'strike' && id === 'putin' ? 1 : 0, my: 0 }]);
    }
    assert.ok(game.player.hp < hp, id + ' ' + slot + ' hits');
  }
});
test('a charge stops at walls, can be jumped, and is cancelled by a stagger', () => {
  const game = fight('xi');
  Object.assign(game.boss, { x: 100, y: 364 });
  Object.assign(game.player, { x: 60, y: 364 });
  game.practiceBossSlam();
  run(game, 1.5);
  assert.equal(game.bossSlam, null);
  assert.ok(game.boss.x >= 30 + game.boss.r);
  const stopped = fight('xi');
  stopped.practiceBossSlam();
  stopped.boss.stun = .4;
  run(stopped, .1);
  assert.equal(stopped.bossSlam, null);
  const jumped = fight('xi');
  put(jumped, jumped.player, -200);
  const hp = jumped.player.hp;
  jumped.practiceBossSlam();
  for (let i = 0; i < 90; i++) jumped.step(STEP, {}, [{ ...idle, jumpPressed: i === 32 }]);
  assert.equal(jumped.player.hp, hp);
});
test('guards chase, hurt, take hits and stay under their limit', () => {
  const game = fight('trump');
  put(game, game.player, -200);
  for (let i = 0; i < 4; i++) { game.practiceCooldowns.strike = 0; game.practiceBossStrike(); }
  assert.equal(game.room.mobs.length, 4);
  const hp = game.player.hp;
  run(game, 3);
  assert.ok(game.player.hp < hp, 'a guard reaches the Hunter');
  const guard = game.room.mobs[0];
  game.damage(guard, 99);
  run(game, STEP);
  assert.ok(!game.room.mobs.includes(guard));
  const paid = fight('trump', ['trump'], [], ['sweep']);
  paid.practiceBossStrike();
  const boss = paid.boss.hp;
  paid.damage(paid.room.mobs[0], 4);
  run(paid, STEP);
  assert.equal(paid.boss.hp, boss - 5, 'Mass Layoffs charges the Boss');
});
test('new upgrades: speed, veto, pardon, oil, guards, blasts and faster skills', () => {
  let game = fight('khamenei', ['putin'], [], ['pardon']);
  game.player.hp = 1;
  game.hurt();
  assert.equal(game.player.hp, 2);
  Object.assign(game.player, { hp: 1, inv: 0 });
  game.hurt();
  assert.equal(game.player.hp, 0, 'once a round');
  game = fight('khamenei', ['trump'], [], ['veto', 'rush']);
  put(game, game.player, -200);
  game.bullet({ x: game.player.x + 60, y: game.player.y }, 0, 1);
  game.bullet({ x: game.player.x - 60, y: game.player.y }, 0, 1);
  run(game, .3, [{ ...idle, attack: true, aimAngle: 0 }]);
  assert.equal(game.room.bullets.length, 1, 'only shots in front');
  game.step(STEP, {}, [{ ...idle, jumpPressed: true }]);
  run(game, .7);
  assert.ok(game.player.rush > 0);
  game = fight('khamenei', ['trump'], ['oil', 'agents', 'mines', 'rage']);
  for (let i = 0; i < 120; i++) game.step(STEP, { mx: -1 }, [idle]);
  assert.ok(game.room.puddles.length > 0);
  game.practiceBossStrike();
  assert.equal(game.room.mobs.length, 1);
  assert.equal(game.skillCooldown('volley'), 1.3);
  game.boss.hp = 1;
  assert.ok(game.skillCooldown('volley') < 1);
  game.practiceBossSlam();
  run(game, 1.3);
  assert.ok(game.room.hazards.filter(h => h.kind === 'blast').length === 4);
  const dry = fight('khamenei'), wet = fight('khamenei');
  wet.room.puddles.push({ x: wet.player.x, y: wet.player.y, r: 300, life: 9 });
  for (const g of [dry, wet]) run(g, .4, [{ ...idle, mx: -1 }]);
  assert.ok(wet.player.x > dry.player.x + 20, 'puddles slow Hunters in a match');
});
test('one Boss against three Hunters: own places, more Boss health, all must fall', () => {
  const health = [1, 2, 3].map(n => fight('kim', Array(n).fill('trump')).boss.maxhp);
  assert.ok(health[0] < health[1] && health[1] < health[2]);
  const game = fight('kim', ['trump', 'trump', 'putin']);
  assert.equal(new Set(game.hunters().map(h => h.y)).size, 3);
  assert.deepEqual([...game.hunters().map(h => h.slot)], [0, 1, 2]);
  const xs = game.hunters().map(h => h.x);
  run(game, .3, [idle, idle, { ...idle, mx: -1 }]);
  assert.ok(game.partners[1].x < xs[2] - 40 && game.player.x === xs[0], 'the third Hunter moves on its own');
  game.hunters().slice(0, 2).forEach(h => h.hp = 0);
  run(game, STEP);
  assert.equal(game.duel.winner, null);
  game.partners[1].hp = 0;
  run(game, STEP);
  assert.equal(game.duel.winner, 'boss');
});
test('computer players finish matches with every politician on both sides', () => {
  Cast.CAST.forEach(({ id }, i) => {
    const random = seeded(i + 1), game = new Arena(random), ai = AI.create(random), others = Cast.CAST.map(c => c.id);
    game.startDuel(3, AI.fillCast({ boss: id, hunters: [others[(i + 1) % 6], 'random', null] }, random));
    assert.equal(new Set([game.boss.who, ...game.hunters().map(h => h.who)]).size, 4, 'random seats do not repeat a politician');
    for (let n = 0; n < 60 * 1000 && !game.duel.champion; n++) {
      if (game.duel.phase === 'draft') for (const who of ['boss', 0, 1, 2]) if (game.draft && !game.draft.picks[who]) game.choose(who, ai.pick(game.draft.offers[who], game.opposing(who)));
      const boss = ai.boss(game, STEP);
      if (boss.slam) game.practiceBossSlam();
      game.step(STEP, boss, [0, 1, 2].map(slot => ai.hunter(game, slot, STEP)));
    }
    assert.ok(game.duel.champion, id);
  });
});
test('Hunter Trump grows with hits, then wears the hat for a while', () => {
  const game = fight('khamenei'), { EGO } = Cast, p = game.player;
  game.boss.hp = game.boss.maxhp = 9999;
  const swing = () => { const before = game.boss.hp; put(game, p, -100); game.attack(p, game.boss); return before - game.boss.hp; };
  assert.equal(swing(), 4);
  assert.deepEqual([p.ego, p.size], [1, 0]);
  for (let i = 1; i < EGO.hits; i++) swing();
  assert.equal(p.size, 3);
  assert.equal(p.hat, EGO.hat.seconds);
  assert.equal(swing(), 8, 'double damage');
  const other = fight('khamenei', ['trump']);
  put(other, other.player, -130);
  assert.equal(other.targets().length, 1);
  other.attack(other.player, other.boss);
  const plain = other.boss.hp;
  assert.equal(plain, other.boss.maxhp, 'too far for his normal size');
  other.player.size = 3;
  other.attack(other.player, other.boss);
  assert.ok(other.boss.hp < plain, 'a bigger Trump reaches further');
  game.boss.stun = 99;
  for (let i = 0; i < (EGO.hat.seconds + .1) * 60; i++) { p.inv = 9; game.step(STEP, {}, [idle]); }
  assert.deepEqual([p.ego, p.size, p.hat], [0, 0, 0]);
});
test('the ear saves Trump once, then grows back over two rounds', () => {
  const game = fight('khamenei', ['trump', 'putin']), down = h => { Object.assign(h, { hp: 1, inv: 0, jump: 0 }); game.hurt(h); };
  down(game.player); down(game.partner);
  assert.deepEqual([game.player.hp, game.player.ear, game.partner.hp], [2, 0, 0], 'only Trump has a spare ear');
  down(game.player);
  assert.equal(game.player.hp, 0);
  const next = () => {
    Object.assign(game.duel, { phase: 'reveal', timer: 0, winner: 'boss', reveal: [] });
    game.stepBetweenRounds(STEP);
    game.duel.countdown = 0;
  };
  next();
  assert.equal(game.player.ear, 1);
  down(game.player);
  assert.equal(game.player.hp, 0, 'half an ear is not enough');
  next();
  assert.equal(game.player.ear, undefined);
  down(game.player);
  assert.equal(game.player.hp, 2);
});
test('Boss Trump grows with every heart he takes, and his ring throws Hunters out', () => {
  const game = fight('trump'), p = game.player;
  game.practiceBossSlam();
  const reach = game.bossSlam.reach;
  put(game, p, -90);
  const x = p.x;
  run(game, 1.2);
  assert.ok(p.hp === p.maxhp - 1 && p.x < x - 60);
  assert.equal(game.boss.swell, 1);
  for (let i = 0; i < 9; i++) { p.inv = 0; p.hp = 5; game.hurt(p); }
  assert.equal(game.boss.swell, Cast.EGO.boss.steps);
  game.bossSlam = null; game.practiceCooldowns.slam = 0;
  game.practiceBossSlam();
  assert.ok(game.bossSlam.reach > reach * 1.3);
});
