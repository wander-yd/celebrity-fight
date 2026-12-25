'use strict';

const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
const { harness } = require('./harness.cjs');
const env = {};
vm.createContext(env);
for (const file of ['weapon.js', 'pickup.js', 'actor-state.js', 'projectile.js', 'arena-objects.js', 'effects.js', 'characters.js', 'boss-skills.js', 'upgrades.js', 'match.js', 'core.js', 'controller.js', 'ai.js']) {
  vm.runInContext(fs.readFileSync('dist/' + file, 'utf8'), env, { filename: file });
}
const { Arena } = env.VoidArena, Match = vm.runInContext('VoidMatch', env), AI = vm.runInContext('VoidAI', env);
const STEP = 1 / 60, idle = { mx: 0, my: 0 };
const plain = value => JSON.parse(JSON.stringify(value));
function test(name, fn) { fn(); console.log('PASS ' + name); }
function seeded(seed) { return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296; }
function fight(hunters = 2, items = [], bossItems = []) {
  const game = new Arena(seeded(7));
  game.startDuel(hunters);
  game.beginRound({ ...game.duel, bossItems, hunters: Array.from({ length: hunters }, (_, i) => ({ items: i ? [] : items, gone: false })) });
  game.duel.countdown = 0;
  game.hunters().forEach(h => h.inv = 0);
  return game;
}
const run = (game, seconds, input = {}, hunters = [idle, idle]) => { for (let i = 0; i < seconds * 60; i++) game.step(STEP, input, hunters); };
const put = (game, who, dx, dy = 0) => Object.assign(who, { x: game.boss.x + dx, y: game.boss.y + dy });

test('first side to three rounds wins; picks stay secret, then count', () => {
  const game = new Arena(seeded(3));
  game.startDuel(2);
  for (let round = 1; round <= 3; round++) {
    assert.equal(game.duel.round, round);
    game.duel.countdown = 0;
    game.damage(game.boss, 9999);
    run(game, STEP);
    assert.equal(game.duel.wins.hunter, round);
    if (round === 3) break;
    run(game, 2.6);
    assert.equal(game.duel.phase, 'draft');
    const offers = plain(game.draft.offers);
    assert.deepEqual(Object.keys(offers).sort(), ['0', '1', 'boss']);
    assert.ok(Object.values(offers).every(o => new Set(o).size === 3));
    assert.equal(game.choose('boss', 9), false, 'only an offered choice counts');
    assert.equal(game.choose('boss', 0), true);
    assert.equal(game.choose('boss', 1), false, 'one pick each');
    assert.ok(!JSON.stringify(game.duel).includes(offers.boss[0]), 'shared state does not leak the pick');
    game.choose(0, 1);
    assert.equal(game.duel.phase, 'draft', 'waits for everyone');
    game.choose(1, 2);
    assert.equal(game.duel.phase, 'reveal');
    assert.equal(game.duel.reveal.length, 3);
    run(game, 4.1);
    assert.ok(game.duel.bossItems.includes(offers.boss[0]) && game.player.items.includes(offers[0][1]) && game.partner.items.includes(offers[1][2]));
    assert.equal(game.player.hp, game.player.maxhp, 'a new round starts fresh');
    assert.equal(game.duel.winner, null);
  }
  assert.equal(game.duel.champion, 'hunter');
  run(game, 20);
  assert.equal(game.duel.phase, 'over', 'the match stays finished');
  game.startDuel(1);
  assert.deepEqual(plain([game.duel.wins, game.duel.bossItems, game.player.items]), [{ boss: 0, hunter: 0 }, [], []]);
});
test('a slow player gets a random pick; a player who left is not waited for', () => {
  const game = fight(2);
  game.damage(game.boss, 9999);
  run(game, 3);
  assert.equal(game.duel.phase, 'draft');
  run(game, 31);
  assert.notEqual(game.duel.phase, 'draft');
  const other = fight(2);
  other.damage(other.boss, 9999);
  run(other, 3);
  other.choose('boss', 0);
  other.choose(0, 0);
  const together = other.boss.maxhp;
  other.dropHunter(1);
  assert.equal(other.duel.phase, 'reveal');
  run(other, 4.1);
  assert.equal(other.partner.hp, 0);
  assert.ok(other.boss.maxhp < together * .6, 'Boss health follows the Hunters who are left');
});
test('offers never repeat owned upgrades and lead with a counter', () => {
  const random = seeded(5);
  for (let i = 0; i < 200; i++) {
    const offer = Match.offer('hunter', ['bounce', 'pull'], ['haste'], random);
    assert.ok(!offer.includes('bounce') && !offer.includes('pull') && offer.length === 3);
    assert.equal(offer[0], 'landing', 'the one left that answers Motorcade');
  }
  const ids = [...Match.HUNTER, ...Match.BOSS].map(u => u.id);
  assert.equal(new Set(ids).size, 20);
  assert.ok(Array.from({ length: 200 }, () => Match.offer('hunter', [], [], random)).every(o => !o.includes('sweep')), 'no guard upgrade without guards');
  for (const u of [...Match.HUNTER, ...Match.BOSS]) assert.ok(u.counters.every(id => ids.includes(id)));
});
test('every Hunter upgrade changes the fight for its owner only', () => {
  let game = fight(2, ['bounce']);
  put(game, game.player, -200); put(game, game.partner, 0, 200);
  let hp = game.boss.hp;
  run(game, 1, {}, [{ ...idle, aimAngle: 0, attack: true }, { ...idle, aimAngle: -Math.PI / 2, attack: true }]);
  assert.ok(game.boss.hp < hp && hp - game.boss.hp <= 3, 'thrown checks reach the Boss for 1 each');

  game = fight(2, ['clone']);
  put(game, game.player, -60); put(game, game.partner, 0, 250);
  game.step(STEP, {}, [{ ...idle, aimAngle: 0, jumpPressed: true }, { ...idle, jumpPressed: true }]);
  assert.equal(game.room.clones.length, 1);
  hp = game.boss.hp;
  run(game, .5, {}, [{ ...idle, my: -1, aimAngle: 0 }, idle]);
  assert.ok(game.boss.hp < hp, 'the clone hits');

  for (const [id, check] of [
    ['settle', g => assert.equal(g.room.fields[0]?.kind, 'settle')],
    ['landing', g => assert.ok(g.boss.slow > 0)],
    ['chain', g => { const before = g.boss.hp; g.damage(g.boss, 4); assert.equal(before - g.boss.hp, 6); }],
    ['pull', g => assert.ok(g.boss.x < g.startX - 20)]
  ]) {
    game = fight(2, [id]);
    put(game, game.player, -80); put(game, game.partner, 0, 250);
    game.startX = game.boss.x;
    game.step(STEP, {}, [{ ...idle, jumpPressed: true }, idle]);
    run(game, .75);
    check(game);
  }
});
test('every Boss upgrade changes the fight', () => {
  let game = fight(2, [], ['spray']);
  game.practiceBossVolley();
  assert.equal(game.room.bullets.length, 13);
  game = fight(2, [], ['barrage']);
  game.practiceBossStrike();
  assert.equal(game.room.hazards.length, 3);
  game = fight(2, [], ['haste']);
  assert.equal(game.boss.speed, 225);
  game = fight(2, [], ['drain']);
  game.boss.hp = 100;
  game.hurt(game.partner);
  assert.equal(game.boss.hp, 108);
  game = fight(1, [], ['armor']);
  put(game, game.player, -50);
  game.practiceBossSlam();
  Object.assign(game.player, { jump: STEP / 2 });
  run(game, .1);
  assert.equal(game.boss.stun, 0);
  assert.ok(game.bossSlam, 'a stomp no longer cancels the shockwave');
  game = fight(1, [], ['quake']);
  put(game, game.player, -110);
  const hp = game.player.hp;
  game.practiceBossSlam();
  for (let i = 0; i < 120; i++) game.step(STEP, {}, [{ ...idle, jumpPressed: i === 10 }]);
  assert.equal(game.player.hp, hp - 1, 'the second wave catches an early jump that clears the first');
});
test('strikes reach the whole floor in a match', () => {
  const game = fight(1);
  game.player.y = 680;
  game.practiceBossStrike();
  assert.equal(game.room.hazards[0].y, 680);
});
test('computer players finish matches on both sides', () => {
  const wins = { boss: 0, hunter: 0 };
  for (let seed = 1; seed <= 12; seed++) {
    const random = seeded(seed), game = new Arena(random), ai = AI.create(random);
    game.startDuel(2);
    for (let i = 0; i < 60 * 600 && !game.duel.champion; i++) {
      if (game.duel.phase === 'draft') for (const who of ['boss', 0, 1]) if (game.draft && !game.draft.picks[who]) game.choose(who, ai.pick(game.draft.offers[who], game.opposing(who)));
      const boss = ai.boss(game, STEP);
      if (boss.slam) game.practiceBossSlam();
      game.step(STEP, boss, [ai.hunter(game, 0, STEP), ai.hunter(game, 1, STEP)]);
    }
    assert.ok(game.duel.champion, 'the match ends');
    wins[game.duel.champion]++;
  }
  assert.ok(wins.boss && wins.hunter, 'both sides can win: ' + JSON.stringify(wins));
});
test('one person can play a whole match on either side from the menu', () => {
  for (const side of ['boss', 'hunter']) {
    const h = harness();
    h.click('versus-ai');
    h.click('ai-' + side);
    assert.match(h.el('overlay').innerHTML, /cast-kim/);
    h.click('cast-putin');
    h.click('versus-hunters');
    h.click('seat-0');
    h.click('versus-start');
    assert.equal(h.run('game.hunters().length'), 3);
    assert.equal(h.run('playsHunter()?game.player.who:game.boss.who'), 'putin');
    assert.equal(h.run('playsHunter()?game.boss.who:game.player.who'), 'trump', 'the computer plays who you asked for');
    assert.equal(h.run('game.duel.side'), side);
    assert.equal(h.run('playsHunter()'), side === 'hunter');
    h.run('game.duel.countdown=0');
    const command = "VoidInput.command({moveX:0,moveY:0,aim:{x:0,y:0}})";
    h.run(`for(let i=0;i<600;i++)aiMatch.step(1/60,${command})`);
    assert.ok(h.run('game.boss.hp<game.boss.maxhp||game.hunters().some(p=>p.hp<p.maxhp)||game.duel.winner!==null'), 'the computer fights');
    h.run("game.duel.winner=null;game.duel.phase='fight';game.damage(game.boss,9999);game.boss.dead=true;game.step(1/60,{},[{},{}])");
    h.run(`for(let i=0;i<160&&game.duel.phase!=='draft';i++)aiMatch.step(1/60,${command});syncOverlay()`);
    assert.match(h.el('overlay').innerHTML, /in secret/);
    h.run(`for(let i=0;i<4000;i++)aiMatch.step(1/60,${command})`);
    assert.equal(h.run('game.duel.phase'), 'draft', 'offline there is no time limit');
    h.click('pick0');
    assert.equal(h.run('game.duel.phase'), 'reveal');
    assert.match(h.el('overlay').innerHTML, /The picks/);
    assert.match(h.el('overlay').innerHTML, /\(YOU\)/);
    h.run(`for(let i=0;i<250;i++)aiMatch.step(1/60,${command});syncOverlay();hud()`);
    assert.equal(h.run('game.duel.round'), 2);
    assert.equal(h.el('chapter-label').textContent, 'ROUND 2');
    h.run("game.pause();syncOverlay()");
    assert.match(h.el('overlay').innerHTML, /Round 2/);
    h.click('restart');
    assert.equal(h.run('game.duel.round'), 1);
    assert.equal(h.run('game.duel.side'), side);
    h.run("game.duel.winner=game.duel.champion='boss';syncOverlay()");
    h.click('switch-side');
    h.click('versus-start');
    assert.notEqual(h.run('game.duel.side'), side);
  }
});
test('campaign upgrades never reach a match', () => {
  const game = new Arena(seeded(5));
  game.newRun();
  game.items = ['term', 'tower', 'rush', 'detail', 'pardon', 'backlash'];
  game.startDuel(1);
  assert.equal(game.items.length, 0);
  game.duel.countdown = 0;
  run(game, 1, {}, [{ jumpPressed: true }]);
  assert.equal(game.room.clones.length, 0);
  assert.equal(game.boss.maxhp, 231, 'Boss health in a match ignores the campaign growth');
});
