'use strict';

const assert = require('node:assert/strict');
const { harness } = require('./harness.cjs');
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + name);
}
// The base fixture cannot create canvases, which is the plain-drawing fallback.
// Add that browser piece before art.js loads.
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
  h.run('game.spawnTimer=999');
  return h;
}
const images = h => h.drawCalls.filter(call => call[0] === 'drawImage').length;
const redraw = h => {
  h.drawCalls.length = 0;
  h.run('draw()');
  return images(h);
};
test('stage one uses the pixel artwork; other arenas and Boss Practice keep the plain drawing', () => {
  const h = start();
  // The floor and the enlarged figure layer.
  assert.equal(redraw(h), 2);
  for (const chapter of [2, 3]) {
    h.run(`game.chapter=${chapter};game.setupChapter()`);
    assert.equal(redraw(h), 0);
  }
  h.run("game.chapter=1;game.setupChapter();game.mode='bossPractice';game.createBoss()");
  assert.equal(redraw(h), 0);
});
test('a browser that cannot create canvases still draws stage one', () => {
  const h = harness();
  h.click('start');
  h.drawCalls.length = 0;
  h.run('draw()');
  assert.equal(images(h), 0);
  assert.ok(h.drawCalls.some(call => call[0] === 'fill'));
});
test('drawing fights, hits, jumps and deaths never changes combat state', () => {
  const h = start();
  h.run(`game.random=()=>.5;game.player.inv=0;for(const [type,x] of [['chaser',430],['shooter',250],['charger',300],['shield',450],['splitter',500],['turret',200]])game.spawnMob(type,game.room,{x,y:360});game.createBoss();game.boss.grace=0;game.boss.cd=.2;`);
  for (let i = 0; i < 180; i++) {
    h.run(`game.step(1/60,{mx:${i % 40 < 20 ? 1 : -1},my:0,attack:true,jump:${i % 100 === 50},aim:{x:game.player.x+100,y:game.player.y}})`);
    const before = h.run('JSON.stringify([game.player,game.boss,game.room,game.time,game.score])');
    h.run('draw()');
    assert.equal(h.run('JSON.stringify([game.player,game.boss,game.room,game.time,game.score])'), before);
  }
  assert.ok(h.run('game.room.mobs.filter(e=>e.hp>0).length') < 6, 'the fight killed at least one minion');
});
test('a paused fight holds still', () => {
  const h = start();
  h.run('draw()');
  h.drawCalls.length = 0;
  h.run('draw()');
  const first = JSON.stringify(h.drawCalls.map(call => call.filter(value => typeof value !== 'object')));
  h.drawCalls.length = 0;
  h.run('draw()');
  assert.equal(JSON.stringify(h.drawCalls.map(call => call.filter(value => typeof value !== 'object'))), first);
});
test('every art pixel covers a whole number of screen pixels', () => {
  for (const [width, height] of [[390, 844], [844, 390], [1280, 720], [1920, 1080], [320, 568]]) {
    const h = start({ width, height });
    h.drawCalls.length = 0;
    h.run('draw()');
    const [, image, , , drawn] = h.drawCalls.find(call => call[0] === 'drawImage'), k = drawn / image.width * h.run('camera.scale*viewDpr');
    assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && k >= 1, width + 'x' + height + ' ' + k);
  }
});
console.log(passed + ' artwork tests passed');
