'use strict';

// Hit feel, sound and the on-screen button editor: presentation may never change combat.
const assert = require('node:assert/strict');
const { harness } = require('./harness.cjs');
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + name);
}
function memory() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function start(options) {
  const gradient = { addColorStop() {} };
  const h = harness(undefined, {
    ...options,
    afterScript(file, { env }) {
      if (file !== 'render.js') return;
      env.document.createElement = () => ({ getContext: () => new Proxy({}, {
        get: (target, key) => key in target ? target[key] : /Gradient$/.test(key) ? () => gradient : () => {},
        set: (target, key, value) => (target[key] = value, true)
      }) });
    }
  });
  h.env.gradient = gradient;
  h.run('ctx.createLinearGradient=()=>gradient');
  h.click('start');
  h.run('game.spawnTimer=999;game.player.inv=0;var cues=[];');
  return h;
}
const drawn = (h, code) => {
  h.run(code + ';draw();cues=VoidArt.takeCues()');
  return h.run('cues.join()').split(',').filter(Boolean);
};
test('each kind of contact gives its own cue, once', () => {
  const h = start();
  h.run("game.random=()=>.5;var e=game.spawnMob('charger',game.room,{x:420,y:420});var s=game.spawnMob('shield',game.room,{x:300,y:420});draw();VoidArt.takeCues()");
  assert.deepEqual(drawn(h, 'game.damage(e,2)'), ['hit']);
  assert.deepEqual(drawn(h, ''), []);
  assert.deepEqual(drawn(h, "game.label(s.x,s.y-32,'BLOCK','#a3e9f0')"), ['block']);
  assert.deepEqual(drawn(h, ''), []);
  assert.deepEqual(drawn(h, 'game.damage(e,99)'), ['kill']);
  assert.deepEqual(drawn(h, 'game.hurt()'), ['hurt']);
  h.run('game.createBoss();game.boss.grace=0;draw();VoidArt.takeCues()');
  assert.deepEqual(drawn(h, 'game.damage(game.boss,3)'), ['bossHit']);
  assert.deepEqual(drawn(h, 'game.damage(game.boss,999)'), ['bossdead']);
});
test('a hit holds the picture briefly, then the same fight goes on; it never stacks into slow motion', () => {
  const h = start();
  let t = 0;
  const frame = () => h.frame(t += 1000 / 60);
  for (let i = 0; i < 5; i++) frame();
  h.run("game.random=()=>.5;var e=game.spawnMob('charger',game.room,{x:420,y:420});e.hp=e.maxhp=999");
  frame();
  h.run('game.damage(e,1)');
  frame();
  const before = h.run('game.time');
  frame();
  assert.equal(h.run('game.time'), before, 'held');
  for (let i = 0; i < 4; i++) frame();
  assert.ok(h.run('game.time') > before, 'released');
  // A hit on every frame still leaves most of the second running.
  const from = h.run('game.time');
  for (let i = 0; i < 60; i++) { h.run('game.damage(e,1);e.flash=0;draw();e.flash=.12'); frame(); }
  assert.ok(h.run('game.time') - from > .7, String(h.run('game.time') - from));
});
test('an online match never waits for a hit', () => {
  const h = start();
  assert.ok(/hitStop <= 0 \|\| networkTest\.isActive/.test(require('fs').readFileSync('dist/game.js', 'utf8')));
  assert.equal(h.run('networkTest.isActive'), false);
});
test('sound is off by default, remembered once chosen, and every effect plays without audio support', () => {
  const storage = memory(), h = start({ storage });
  assert.equal(h.run('sound'), false);
  h.run('VoidSound.toggle()');
  assert.equal(h.run('sound'), true);
  h.run('for(const name of VoidSound.names)VoidSound.play(name)');
  const again = harness(undefined, { storage });
  assert.equal(again.run('sound'), true);
  assert.equal(again.el('menu-sound').getAttribute('aria-pressed'), 'true');
  again.click('menu-sound');
  assert.equal(harness(undefined, { storage }).run('sound'), false);
});
test('the button editor moves the real buttons over a paused fight and saves them', () => {
  const storage = memory(), h = start({ storage, width: 390, height: 844, coarse: true, rects: { game: { left: 0, top: 0, width: 390, height: 844 } } });
  h.frame(0);
  h.click('pause');
  const fight = h.run('JSON.stringify([game.player,game.room,game.time])');
  h.click('edit-buttons');
  assert.equal(h.el('button-editor').hidden, false);
  assert.ok(!h.el('jump').hidden && !h.el('attack').hidden);
  const surface = h.el('button-editor'), at = id => ({ x: parseFloat(h.el(id).style.left), y: parseFloat(h.el(id).style.top) }),
    event = (pointerId, p) => ({ pointerId, clientX: p.x, clientY: p.y, preventDefault() {} }), from = at('attack');
  surface.onpointerdown(event(1, from));
  surface.onpointermove(event(2, { x: 200, y: 400 }));
  assert.deepEqual(at('attack'), from, 'a second finger cannot steal the drag');
  surface.onpointermove(event(1, { x: from.x - 20, y: from.y - 60 }));
  surface.onpointerup(event(1, from));
  assert.ok(Math.abs(at('attack').x - from.x + 20) < 1 && Math.abs(at('attack').y - from.y + 60) < 1);
  h.el('button-editor-size').oninput({ target: { value: '110' } });
  assert.equal(h.run('touchLayout.get().portrait.attack.size'), 110);
  h.frame(500);
  h.frame(1000);
  assert.equal(h.run('JSON.stringify([game.player,game.room,game.time])'), fight);
  h.click('button-editor-done');
  assert.equal(h.el('button-editor').hidden, true);
  assert.ok(h.el('resume'), 'back to Pause');
  assert.equal(harness(undefined, { storage }).run('touchLayout.get().portrait.attack.size'), 110);
  // Resuming from the keyboard also ends editing.
  h.click('edit-buttons');
  h.run('game.pause();syncOverlay()');
  assert.equal(h.el('button-editor').hidden, true);
  assert.equal(h.run('buttonEditor.active'), false);
});
test('a computer without a touch screen is not offered the editor', () => {
  const h = start();
  h.click('pause');
  assert.equal(h.el('edit-buttons'), null);
});
test('playing the Boss shows seconds left on every skill, then marks it ready with one chime', () => {
  const h = start();
  h.run("var notes=0,node=()=>({connect(){},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},start(){notes++},stop(){}});sound=true;audio={state:'running',currentTime:1,sampleRate:100,destination:{},createDynamicsCompressor:node,createGain:node,createOscillator:node,createBuffer:()=>({getChannelData:()=>[]})};game.startBossPractice();setInputMode('keyboard');hud()");
  const wait = id => h.el(id).dataset.wait;
  assert.equal(h.el('skill-bar').hidden, false);
  for (const id of ['skill-volley', 'skill-strike', 'skill-slam']) assert.equal(wait(id), '');
  h.run('game.practiceBossStrike();hud()');
  assert.deepEqual([wait('skill-strike'), wait('jump'), wait('skill-volley')], ['3.2', '3.2', '']);
  h.run('game.practiceCooldowns.strike=.01;hud()');
  assert.equal(wait('skill-strike'), '0.1', 'never shows zero while it is still cooling');
  h.run('game.practiceCooldowns.strike=0;hud();hud()');
  assert.equal(wait('skill-strike'), '');
  assert.equal(h.run('notes'), 2, 'one two-note chime');
  h.run('game.practiceBossSlam();hud()');
  assert.equal(h.el('skill-volley').style.opacity, '.5', 'the windup holds every skill');
  h.run("setInputMode('touch');hud()");
  assert.equal(h.el('skill-bar').hidden, true, 'touch buttons carry the seconds instead');
  assert.equal(wait('slam'), '4.5');
});
test('skill names and lengths come from the match when it provides them', () => {
  const h = start();
  h.run("game.startBossPractice();game.bossSkills=()=>[{slot:'volley',name:'TARIFFS',cooldown:2},{slot:'strike',name:'BIG WALL',short:'WALL',cooldown:5},{slot:'slam',name:'RALLY',cooldown:6}];game.practiceCooldowns.strike=2.5;hud()");
  assert.equal(h.el('skill-strike-name').textContent, 'BIG WALL');
  assert.equal(h.el('jump').textContent, 'WALL');
  assert.equal(h.run("document.getElementById('jump').style.getPropertyValue('--charge')"), '50%');
});
console.log(passed + ' feel tests passed');
