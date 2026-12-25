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
test('every stage, Boss Practice and the main menu use the pixel artwork', () => {
  const h = start();
  // The floor and the enlarged figure layer.
  for (const chapter of [1, 2, 3, 4, 5]) {
    h.run(`game.debugJump(${chapter},true)`);
    assert.equal(redraw(h), 2, 'chapter ' + chapter);
  }
  h.run('game.startBossPractice()');
  assert.equal(redraw(h), 2);
  h.run("game.mode='menu'");
  assert.equal(redraw(h), 1);
});
test('each minion, Boss and Donald has a Guide picture', () => {
  const h = start();
  h.run(`var pictures=0;var paper=new Proxy({},{get:(t,k)=>k==='drawImage'?()=>pictures++:()=>{},set:()=>true})`);
  const kinds = [...h.run('Object.keys(VoidArena.TYPES).join()').split(','), 'trump', 'biden', 'pooh', 'mojtaba'];
  for (const kind of kinds) h.run(`VoidArt.card(paper,140,120,'${kind}')`);
  assert.equal(h.run('pictures'), kinds.length);
});
test('a browser that cannot create canvases still draws the fight', () => {
  const h = harness();
  h.click('start');
  h.drawCalls.length = 0;
  h.run('draw()');
  assert.equal(images(h), 0);
  assert.ok(h.drawCalls.some(call => call[0] === 'fill'));
});
test('drawing fights, hits, jumps, strikes and deaths never changes combat state', () => {
  const state = 'JSON.stringify([game.player,game.boss,game.room,game.time,game.score])';
  for (const chapter of [1, 2, 3, 4, 5]) {
    const h = start();
    h.run(`game.debugJump(${chapter},true);game.spawnTimer=999;game.random=()=>.5;game.player.inv=0;for(const [type,x] of [['chaser',430],['shooter',250],['charger',300],['shield',450],['splitter',500],['turret',200]])game.spawnMob(type,game.room,{x,y:360});game.boss.grace=0;game.boss.cd=.2;game.hazard(400,300,60,1,'missile',{});game.room.fields.push({x:300,y:300,r:90,life:2,max:2,kind:'pull'});game.room.shots.push({x:300,y:300,vx:50,vy:0,life:1,r:6,damage:2,pierce:1,visited:[],kind:'shard'},{x:320,y:300,vx:50,vy:0,life:1,r:6,damage:2,pierce:1,visited:[],kind:'echo'});`);
    h.run('draw()');
    for (let i = 0; i < 180; i++) {
      h.run(`game.step(1/60,{mx:${i % 40 < 20 ? 1 : -1},my:0,attack:true,jump:${i % 100 === 50},aim:{x:game.player.x+100,y:game.player.y}})`);
      const before = h.run(state);
      h.run('draw()');
      assert.equal(h.run(state), before);
    }
    assert.ok(h.run('game.score') > 0, 'the fight killed at least one minion');
  }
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
test('every playable figure draws each Hunter frame and Boss pose inside its sprite sheet', () => {
  const h = harness();
  h.run(`var drawn=[];for(const [who,{hunter,boss}] of Object.entries(VoidSprites.figures)){
    const measure=(art,tall)=>{let top=0,wide=0,count=0;const add=(c,x,y,w=1,h=1)=>{count++;assert.match(c,/^#[0-9a-f]{3,6}$/);top=Math.min(top,y);wide=Math.max(wide,Math.abs(x),Math.abs(x+w))};art(add,(c,x,y,a,b)=>add(c,x-a,y-b,a*2+1,b*2+1));assert.ok(count>10&&wide<48&&-top<72&&-top>=tall,who+' '+-top)};
    for(const frame of [0,1,2,3,4,'air'])for(const away of [false,true])measure(hunter(frame,away),32);
    for(const step of [0,1,2])for(const pose of ['rest','up','out'])measure(boss(step,pose),50);
    drawn.push(who)}`);
  assert.equal(h.run('drawn.join()'), 'trump,biden,xi,khamenei,putin,kim');
});
test('Donald grows, loses an ear and wears the cap from optional fields, without touching the run', () => {
  const h = start();
  h.run('game.debugJump(1,false);game.spawnTimer=999;draw()');
  h.run(`var before=JSON.stringify(game.room);for(const size of [undefined,0,1,2,3,9])for(const ear of [undefined,0,1,2])for(const hat of [undefined,0,.5,6])for(const face of [0,Math.PI,-Math.PI/2])for(const jump of [0,.3]){Object.assign(game.player,{size,ear,hat,face,jump});game.time+=1/60;draw();}`);
  assert.equal(h.run('JSON.stringify(game.room)===before'), true);
  h.run(`var same=(a,b)=>{const run=art=>{const out=[];art((...x)=>out.push(x),(...x)=>out.push(x));return JSON.stringify(out)};return run(a)===run(b)};`);
  assert.equal(h.run("same(VoidSprites.heroArt(0,false),VoidSprites.heroArt(0,false,{size:0,ear:2,cap:false}))"), true);
  for (const look of ['{size:1}', '{size:3}', '{ear:0}', '{ear:1}', '{cap:true}']) assert.equal(h.run('same(VoidSprites.heroArt(0,false),VoidSprites.heroArt(0,false,' + look + '))'), false, look);
  assert.equal(h.run('same(VoidSprites.figures.trump.boss(0,"fired"),VoidSprites.figures.trump.boss(0,"rest"))'), false);
});
console.log(passed + ' artwork tests passed');
