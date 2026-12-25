'use strict';

// Stage-one pixel artwork: hand-placed sprites, scenery and presentation-only motion.
// Everything moves on one shared pixel grid. Reads combat state, never changes it.
const VoidArt = (() => {
  const INK = '#141226', CREAM = '#fff6d8', TAU = Math.PI * 2;
  const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const supported = typeof document.createElement === 'function';

  // --- Pixel grid -----------------------------------------------------------
  // One art pixel covers a whole number of screen pixels, so every pixel is the
  // same size on any screen. `cell` is that size in world units (about 1.8).
  let cell = 1.8, layer = null, g = null, left = 0, top = 0;
  const cache = new Map();
  function surface(width, height) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(width));
    c.height = Math.max(1, Math.ceil(height));
    return c;
  }
  function measure() {
    const density = camera.scale * viewDpr, next = Math.max(1, Math.round(density * 1.8)) / density;
    if (next === cell) return;
    cell = next;
    scenery = null;
  }
  const X = x => Math.round(x / cell) - left, Y = y => Math.round(y / cell) - top;
  const box = (c, x, y, w = 1, h = 1) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  function oval(c, x, y, a, b) {
    g.fillStyle = c;
    for (let j = -b; j <= b; j++) {
      const w = Math.round(a * Math.sqrt(1 - (j / (b + .5)) ** 2));
      g.fillRect(x - w, y + j, w * 2, 1);
    }
  }
  function ring(c, x, y, radius, thick = 1, dash = 0, from = 0, to = TAU) {
    const steps = Math.max(8, Math.ceil(radius * (to - from)));
    g.fillStyle = c;
    for (let i = 0; i < steps; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      const a = from + i / steps * (to - from);
      g.fillRect(Math.round(x + Math.cos(a) * radius), Math.round(y + Math.sin(a) * radius), thick, thick);
    }
  }

  // --- Sprites --------------------------------------------------------------
  // `art` places pixels around the feet at 0,0. A one-pixel ink outline is added.
  const SIZE = 96, CX = 48, CY = 72;
  function bake(art, flash) {
    const grid = new Array(SIZE * SIZE);
    const r = (c, x, y, w = 1, h = 1) => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[(j + CY) * SIZE + i + CX] = c;
    };
    const e = (c, x, y, a, b) => {
      for (let j = -b; j <= b; j++) for (let i = -a; i <= a; i++) if (i * i / (a + .35) ** 2 + j * j / (b + .35) ** 2 <= 1) r(c, x + i, y + j);
    };
    art(r, e);
    const image = surface(SIZE, SIZE), paint = image.getContext('2d');
    for (let j = 1; j < SIZE - 1; j++) for (let i = 1; i < SIZE - 1; i++) {
      const at = j * SIZE + i, edge = !grid[at] && (grid[at - 1] || grid[at + 1] || grid[at - SIZE] || grid[at + SIZE]);
      if (!grid[at] && !edge) continue;
      paint.fillStyle = edge ? INK : flash && grid[at] !== INK ? CREAM : grid[at];
      paint.fillRect(i, j, 1, 1);
    }
    return image;
  }
  function stamp(key, art, x, y, flip = false, flash = false, sx = 1, sy = 1) {
    const id = key + (flash ? '*' : '');
    if (!cache.has(id)) cache.set(id, bake(art, flash));
    g.save();
    g.translate(x, y);
    if (flip || sx !== 1 || sy !== 1) g.scale(flip ? -sx : sx, sy);
    g.drawImage(cache.get(id), -CX, -CY);
    g.restore();
  }
  const shadow = (x, y, w) => oval('#0b0d2290', x, y, w, 3);

  function heroArt(frame, away) {
    return (r0, e0) => {
      const lift = frame === 1 || frame === 3 ? -1 : 0, r = (c, x, y, w, h) => r0(c, x, y + lift, w, h);
      if (frame === 'air') {
        r0('#1a2440', -7, -7, 5, 4); r0('#0f1426', -9, -4, 6, 1); r0('#1a2440', 3, -7, 5, 4); r0('#0f1426', 3, -4, 7, 1);
      } else {
        const a = frame === 1 ? -3 : frame === 3 ? 3 : 0, l = frame === 2 ? 1 : 0, m = frame === 4 ? 1 : 0;
        r0('#1a2440', -6 + a, -6, 5, 5 - l); r0('#1a2440', 2 - a, -6, 5, 5 - m);
        r0('#0f1426', -7 + a, -1 - l, 6, 1); r0('#0f1426', 2 - a, -1 - m, 7, 1);
      }
      r('#2f4a80', -8, -16, 16, 11); r('#4365a8', -8, -16, 2, 10); r('#20345e', 5, -16, 3, 11);
      r('#2f4a80', -11, -15, 3, 7); r('#ffa45f', -11, -8, 3, 2);
      if (away) {
        r('#20345e', 0, -14, 1, 9);
        r('#ffa45f', -8, -24, 16, 8); r('#e0793f', -6, -17, 13, 1); r('#ffa45f', -10, -24, 2, 4); r('#ffa45f', 8, -24, 2, 4);
        r('#ffd15c', -10, -34, 18, 14); r('#ffd15c', -11, -32, 21, 9); r('#ffd15c', -7, -20, 13, 1);
        r('#fff0ac', -7, -34, 11, 1); r('#fff0ac', -10, -32, 4, 2);
        r('#d79a2b', -8, -28, 1, 7); r('#d79a2b', -3, -30, 1, 9); r('#d79a2b', 2, -29, 1, 9); r('#d79a2b', 7, -30, 1, 8); r('#d79a2b', -10, -21, 5, 1);
        return;
      }
      r('#f4f1e6', -2, -16, 6, 7); r('#d93a3f', 0, -16, 3, 11); r('#9e2430', 2, -14, 1, 9);
      r('#ffa45f', -8, -29, 16, 13); r('#ffbf82', -8, -26, 3, 6); r('#e0793f', 6, -28, 2, 11); r('#e0793f', -6, -17, 13, 1);
      r('#ffa45f', -10, -24, 2, 4); r('#e0793f', -10, -22, 1, 1);
      r('#ffe0bd', -4, -24, 4, 2); r('#ffe0bd', 3, -24, 4, 2); r('#273b6b', -2, -24, 2, 2); r('#273b6b', 5, -24, 2, 2);
      r('#d79a2b', -5, -26, 5, 1); r('#d79a2b', 3, -26, 4, 1); r('#e0793f', 1, -22, 2, 2); r('#7c2f2b', 0, -19, 6, 2); r('#fff', 1, -19, 4, 1);
      r('#ffd15c', -10, -34, 17, 5); r('#ffd15c', -11, -32, 6, 6); r('#ffd15c', 5, -33, 5, 6);
      r('#fff0ac', -7, -34, 11, 1); r('#fff0ac', -9, -33, 5, 1); r('#d79a2b', -10, -29, 9, 1); r('#d79a2b', -10, -27, 4, 1);
      r('#ffd15c', -3, -29, 11, 1); r('#d79a2b', 7, -28, 3, 1); r('#d79a2b', 0, -32, 7, 1);
    };
  }
  function bossArt(step, arm) {
    return (r, e) => {
      const a = step === 1 ? 1 : 0, b = step === 2 ? 1 : 0;
      r('#ecc7aa', -8, -10, 6, 9 - a); r('#d19d80', -4, -10, 2, 9 - a); r('#ecc7aa', 3, -10, 6, 9 - b); r('#d19d80', 7, -10, 2, 9 - b);
      r('#1c1a2c', -9, -2 - a, 8, 2); r('#1c1a2c', 3, -2 - b, 8, 2);
      r('#33507f', -11, -28, 22, 12); r('#466aa3', -11, -28, 3, 11); r('#243a61', 7, -28, 4, 12); r('#f4f1e6', -4, -28, 8, 10); r('#74a9ea', -1, -28, 3, 11); r('#4b7fc4', 1, -26, 1, 9);
      e('#f7f9f4', 0, -13, 11, 5); r('#cfe0e6', -10, -11, 20, 2); r('#a9c5d2', -6, -9, 13, 1); r('#d6e8ef', -11, -17, 22, 2); r('#6fb0d0', -11, -16, 4, 3); r('#6fb0d0', 7, -16, 4, 3);
      if (arm === 'up') {
        r('#33507f', -16, -31, 6, 6); r('#466aa3', -16, -31, 6, 1); r('#33507f', -17, -38, 5, 8); r('#ecc7aa', -18, -43, 5, 5); r('#f7c93d', -19, -48, 6, 5); r('#fff3b0', -18, -47, 2, 2);
      } else if (arm === 'out') {
        r('#33507f', -17, -28, 6, 5); r('#466aa3', -17, -28, 6, 1); r('#ecc7aa', -21, -29, 4, 5);
      } else {
        r('#33507f', -15, -27, 4, 9); r('#466aa3', -15, -27, 1, 9); r('#ecc7aa', -15, -18, 4, 3);
      }
      r('#243a61', 11, -27, 4, 9); r('#ecc7aa', 11, -18, 4, 3);
      r('#ecc7aa', -9, -46, 18, 18); r('#f8dcc4', -9, -44, 3, 10); r('#d19d80', 6, -45, 3, 16); r('#d19d80', -7, -29, 14, 1); r('#ecc7aa', -11, -39, 2, 4);
      r('#f5f6f4', -10, -51, 20, 6); r('#fff', -8, -52, 14, 2); r('#c5ced6', -10, -46, 9, 1); r('#c5ced6', 8, -50, 3, 9); r('#f5f6f4', -11, -49, 3, 8);
      r('#20293c', -8, -42, 7, 5); r('#20293c', 1, -42, 7, 5); r('#20293c', -1, -41, 2, 1); r('#7fa8d8', -7, -41, 2, 1); r('#7fa8d8', 2, -41, 2, 1); r('#7fa8d8', -6, -40); r('#7fa8d8', 3, -40);
      r('#d19d80', -1, -37, 2, 3); r('#fff', -4, -33, 8, 2); r('#8d4a42', -4, -34, 8, 1); r('#d19d80', -6, -36, 1, 3);
    };
  }
  const IMP = {
    chaser: ['#d6f08a', '#9ccb55', '#6a9a3f', '#3c6331'],
    shooter: ['#ffc4e4', '#e98fc4', '#b65a9a', '#743570'],
    charger: ['#ffd0a0', '#ee8a4c', '#b9552f', '#73301f'],
    shield: ['#bdf0f2', '#66b9c9', '#3f8399', '#27526b']
  };
  function impArt(type, step) {
    const [l, m, d, k] = IMP[type], a = step === 1 ? 1 : 0, b = step === 2 ? 1 : 0;
    return (r, e) => {
      if (type === 'charger') {
        // Broader, with bull horns and a snout.
        r(k, -7, -2 - a, 5, 2); r(k, 3, -2 - b, 5, 2);
        r('#fff0c8', -14, -21, 3, 6); r('#fff0c8', -13, -16, 5, 3); r('#fff0c8', 12, -21, 3, 6); r('#fff0c8', 9, -16, 5, 3); r('#d3b98a', -11, -14, 3, 1); r('#d3b98a', 9, -14, 3, 1);
        e(m, 0, -10, 11, 8); e(d, 2, -6, 9, 4); e(m, -1, -10, 9, 6); r(l, -7, -16, 8, 1); r(l, -10, -13, 2, 4); r(k, -3, -19, 7, 2);
        r('#fff', -6, -14, 4, 4); r('#fff', 3, -14, 4, 4); r(INK, -4, -13, 2, 3); r(INK, 5, -13, 2, 3); r(k, -7, -15, 3, 1); r(k, -5, -14, 3, 1); r(k, 6, -15, 3, 1); r(k, 4, -14, 2, 1);
        r(l, -4, -9, 10, 5); r(k, -2, -7, 2, 2); r(k, 3, -7, 2, 2); r('#f2c14e', 0, -5, 3, 2);
        return;
      }
      if (type === 'shield') {
        // Helmeted guard; the riot plate is a separate sprite on the guarded side.
        r(k, -6, -2 - a, 5, 2); r(k, 2, -2 - b, 5, 2);
        e(m, 0, -10, 10, 8); e(d, 2, -6, 8, 4); e(m, -1, -10, 8, 6); r(l, -9, -12, 2, 4);
        r('#c9d3e3', -9, -21, 19, 7); r('#c9d3e3', -7, -23, 15, 2); r('#f4f7fb', -7, -22, 8, 2); r('#8c9ab5', -10, -15, 21, 2); r('#2f4a8c', -9, -18, 19, 2); r('#fff', 0, -20, 2, 3);
        r('#fff', -6, -13, 4, 4); r('#fff', 3, -13, 4, 4); r(INK, -4, -12, 2, 3); r(INK, 5, -12, 2, 3); r(INK, -3, -6, 7, 1);
        return;
      }
      r(k, -5, -2 - a, 4, 2); r(k, 2, -2 - b, 4, 2); r(m, -8, -19, 3, 6); r(m, 6, -19, 3, 6); r(l, -8, -19, 1, 5); r(l, 6, -19, 1, 4);
      e(m, 0, -9, 8, 7); e(d, 2, -6, 6, 4); e(m, -1, -9, 7, 5); r(l, -5, -14, 5, 1); r(l, -7, -12, 2, 3);
      r('#fff', -5, -12, 4, 4); r('#fff', 2, -12, 4, 4); r(INK, -3, -11, 2, 3); r(INK, 4, -11, 2, 3);
      r(k, -6, -13, 2, 1); r(k, -4, -12, 2, 1); r(k, 5, -13, 2, 1); r(k, 3, -12, 2, 1);
      if (type === 'shooter') {
        // Megaphone: the pink ones shout their shots.
        r('#e6e9f2', 3, -7, 4, 3); r('#e6e9f2', 7, -8, 3, 5); r('#aab2c8', 3, -5, 7, 1); r('#d93a3f', 10, -10, 2, 9);
        return;
      }
      r(INK, -3, -6, 7, 2); r('#fff', -2, -6); r('#fff', 1, -6); r('#fff', 3, -6);
    };
  }
  const fallenArt = (r, e) => {
    e(CREAM, 0, -6, 11, 5); r(CREAM, -10, -14, 3, 5); r(CREAM, 8, -14, 3, 5);
    r(INK, -5, -8, 3, 1); r(INK, -4, -9, 1, 3); r(INK, 3, -8, 3, 1); r(INK, 4, -9, 1, 3); r('#e58a5a', -3, -4, 6, 1);
  };
  const plateSide = r => { r('#9fdcea', -2, -15, 5, 15); r('#e4fbff', -2, -15, 1, 15); r('#5f9fb8', 2, -14, 1, 14); r('#fff', 0, -9, 1, 4); };
  const plateFront = r => { r('#9fdcea', -8, -13, 16, 12); r('#9fdcea', -6, -1, 12, 2); r('#e4fbff', -8, -13, 16, 1); r('#e4fbff', -8, -13, 1, 11); r('#5f9fb8', 7, -12, 1, 11); r('#fff', -1, -10, 2, 6); r('#fff', -3, -8, 6, 2); };
  const poopArt = (r, e) => {
    e('#8d5836', 0, -2, 6, 2); r('#a96f44', -5, -4, 9, 2); r('#a96f44', -4, -7, 7, 3); r('#c08a58', -3, -7, 3, 1); r('#a96f44', -2, -9, 4, 2); r('#c08a58', -1, -11, 2, 2); r('#6b3f26', -4, -5, 8, 1); r('#6b3f26', -2, -8, 5, 1);
  };
  const orbArt = (r, e) => { e('#e8557c', 0, 0, 3, 3); r('#ff9db4', -2, -2, 3, 2); r('#fff', -1, -2); };
  const coinArt = r => { r('#f7c93d', -3, -3, 6, 6); r('#fff3b0', -2, -2, 2, 2); r('#c98d1f', -2, 2, 4, 1); };
  const kitArt = r => {
    r('#6d86b8', -4, -17, 8, 2); r('#6d86b8', -4, -16, 2, 3); r('#6d86b8', 2, -16, 2, 3);
    r('#f4f1e6', -10, -14, 20, 13); r('#fff', -10, -14, 20, 1); r('#c9c2b0', -10, -3, 20, 2); r('#c9c2b0', 8, -13, 2, 11); r('#d93a3f', -2, -12, 4, 9); r('#d93a3f', -4, -10, 8, 4);
  };
  // The bundle follows the aim, so it is re-plotted for each angle instead of being
  // rotated as an image: pixels stay square and the outline stays one pixel wide.
  const BUNDLE_W = 22, BUNDLE_H = 11;
  function bundleColor(u, v) {
    if (u >= 9 && u <= 12) return u === 12 ? '#cdb97e' : '#f2e6b8';
    if ((v === 1 || v === BUNDLE_H - 2) && u > 0 && u < BUNDLE_W - 1 || (u === 1 || u === BUNDLE_W - 2) && v > 0 && v < BUNDLE_H - 1) return '#4c7a4c';
    if ((u - 16.5) ** 2 + (v - 5) ** 2 <= 5.5) return '#8db76d';
    if (['4,3', '5,3', '6,3', '4,4', '4,5', '5,5', '6,5', '6,6', '4,7', '5,7', '6,7'].includes(u + ',' + v)) return '#2f5c3c';
    return v === 0 ? '#dcefb4' : '#c7e09b';
  }
  function bundle(x, y, angle) {
    const turns = 32, step = (Math.round(angle / TAU * turns) + turns) % turns, a = step / turns * TAU, c = Math.cos(a), s = Math.sin(a);
    stamp('bundle' + step, r => {
      for (const [drop, side] of [[3, '#56804b'], [2, '#7fa862'], [1, '#7fa862'], [0, null]]) for (let j = -26; j <= 26; j++) for (let i = -26; i <= 26; i++) {
        const u = Math.floor(i * c + j * s + .5), v = Math.floor(-i * s + j * c + BUNDLE_H / 2);
        // Upside-down when aiming left; mirror so the dollar sign stays readable.
        if (u >= 0 && u < BUNDLE_W && v >= 0 && v < BUNDLE_H) r(side || (c < -.01 ? bundleColor(BUNDLE_W - 1 - u, BUNDLE_H - 1 - v) : bundleColor(u, v)), i, j + drop);
      }
    }, x, y);
  }

  // --- Presentation motion --------------------------------------------------
  let room = null, clock = 0, actors = new Map(), bits = [], trauma = 0;
  function reset(game) {
    room = game.room;
    clock = game.time;
    actors = new Map();
    bits = [];
    trauma = 0;
  }
  function addBit(kind, x, y, z, vx, vy, vz, life, size, spin = 0) {
    if (bits.length < 90) bits.push({ kind, x, y, z, vx, vy, vz, age: 0, life, size, spin });
  }
  function impact(x, y, z, big) {
    addBit('star', x, y, z, 0, 0, 0, .15, big ? 25 : 18);
    const count = big ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + x;
      addBit('bill', x, y, z, Math.cos(a) * 85, Math.sin(a) * 60, 95 + i % 3 * 26, .7, 1, a);
    }
    trauma = Math.min(1, Math.max(trauma, big ? .75 : .5));
  }
  function dust(x, y, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + x;
      addBit('dust', x + Math.cos(a) * 6, y + Math.sin(a) * 3, 1, Math.cos(a) * speed, Math.sin(a) * speed * .7, 12, .36, 5.5);
    }
  }
  function track(key, actor, dt) {
    let m = actors.get(key);
    if (!m) actors.set(key, m = { x: actor.x, y: actor.y, stride: 0, go: 0, flash: 0, hp: actor.hp, side: 1, squash: 0, cd: actor.cd, thrown: 0 });
    const moved = Math.hypot(actor.x - m.x, actor.y - m.y), jumped = moved > 60;
    if (dt > 0) {
      const moving = !jumped && moved / dt > 14 ? 1 : 0;
      m.go += (moving - m.go) * Math.min(1, dt * 14);
      if (!jumped) m.stride += moved;
      m.squash = Math.max(0, m.squash - dt / .16);
      m.thrown = Math.max(0, m.thrown - dt);
    }
    // A wide dead zone stops figures flickering when aiming straight up or down.
    const c = Math.cos(actor.face || 0);
    if (Math.abs(c) > .18) m.side = c < 0 ? -1 : 1;
    m.x = actor.x;
    m.y = actor.y;
    m.seen = true;
    return m;
  }
  function update(game) {
    if (room !== game.room || game.time < clock) reset(game);
    const dt = clamp(game.time - clock, 0, .1), p = game.player, b = game.boss;
    clock = game.time;
    trauma = Math.max(0, trauma - dt * 2.6);
    for (const m of actors.values()) m.seen = false;
    const hero = track('hero', p, dt), step = Math.floor(hero.stride / 26);
    if (hero.air && p.jump <= 0) {
      hero.squash = 1;
      dust(p.x, p.y + 10, 9, 75);
      trauma = Math.max(trauma, .45);
    }
    if (hero.step !== undefined && step !== hero.step && p.jump <= 0 && hero.go > .5) dust(p.x, p.y + 12, 2, 18);
    if (p.hp < hero.hp) trauma = Math.max(trauma, .7);
    hero.step = step;
    hero.air = p.jump > 0;
    hero.hp = p.hp;
    for (const e of game.room.mobs) {
      if (e.hp <= 0) continue;
      const m = track(e.id, e, dt);
      m.type = e.type;
      if (e.flash > m.flash) {
        impact(e.x, e.y, 18, false);
        m.squash = 1;
      }
      m.flash = e.flash;
    }
    if (b && !b.dead) {
      const m = track('boss', b, dt);
      if (b.flash > m.flash) {
        impact(b.x + (p.x - b.x) * .25, b.y + 6, 40, true);
        m.squash = 1;
      }
      if (b.cd > m.cd + .2) m.thrown = .22;
      m.flash = b.flash;
      m.cd = b.cd;
    }
    for (const [key, m] of actors) if (!m.seen) {
      actors.delete(key);
      if (key === 'hero') continue;
      const a = Math.atan2(m.y - p.y, m.x - p.x), big = key === 'boss';
      if (!big && !IMP[m.type]) continue;
      impact(m.x, m.y, big ? 40 : 18, big);
      if (big) for (let i = 0; i < 16; i++) addBit('bill', m.x, m.y, 30, Math.cos(i) * 150, Math.sin(i) * 110, 150 + i % 4 * 30, 1.2, 1.3, i);
      else addBit('fallen', m.x, m.y + 12, 2, Math.cos(a) * 150, Math.sin(a) * 150, 90, .5, 1, m.side);
    }
    for (const q of bits) {
      q.age += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z = Math.max(0, q.z + q.vz * dt);
      if (q.kind !== 'dust') q.vz -= 340 * dt;
    }
    bits = bits.filter(q => q.age < q.life);
  }
  function shake() {
    if (calm || trauma <= 0) return { x: 0, y: 0 };
    const force = trauma * trauma * 7;
    return { x: Math.sin(clock * 91) * force, y: Math.cos(clock * 77) * force };
  }

  // --- Figures --------------------------------------------------------------
  function arm(x0, y0, x1, y1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), at = i => [Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)];
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box(INK, x - 2, y - 3, 4, 6); box(INK, x - 3, y - 2, 6, 4); }
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box('#2f4a80', x - 2, y - 2, 4, 4); }
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box('#4365a8', x - 2, y - 2, 3, 1); }
    const [x, y] = at(n);
    box('#f4f1e6', x - 2, y - 2, 4, 4);
  }
  function weapon(origin, height) {
    const pose = weaponPose(origin), angle = Math.atan2(pose.ty - pose.hy, pose.tx - pose.hx), reach = Math.hypot(pose.tx - pose.hx, pose.ty - pose.hy) - 30,
      side = Math.cos(origin.face || 0) < 0 ? -1 : 1,
      x = X(pose.hx + Math.cos(angle) * reach), y = Y(pose.hy - height + Math.sin(angle) * reach + 4),
      sx = X(origin.x) + side * 7, sy = Y(origin.y - height + 13) - 13;
    if (Math.hypot(x - sx, y - sy) > 5) arm(sx, sy, x - Math.round(Math.cos(angle) * 3), y - Math.round(Math.sin(angle) * 3));
    bundle(x, y, angle);
    box(INK, x - 3, y - 2, 6, 5);
    box(INK, x - 2, y - 3, 4, 7);
    box('#ffa45f', x - 2, y - 2, 4, 5);
    box('#ffbf82', x - 2, y - 2, 3, 1);
  }
  function hero(p, height = 0) {
    const m = actors.get('hero') || { stride: 0, go: 0, side: 1, squash: 0 }, away = Math.sin(p.face || 0) < -.72,
      frame = height > 0 ? 'air' : m.go > .4 ? 1 + Math.floor(m.stride / 14) % 4 : 0, x = X(p.x), foot = Y(p.y + 13);
    shadow(x, foot, 10 - Math.round(height / 12));
    if (away) weapon(p, height);
    stamp('hero' + frame + away, heroArt(frame, away), x, foot - Math.round(height / cell), m.side < 0, false, 1 + m.squash * .18, 1 - m.squash * .22);
    if (!away) weapon(p, height);
  }
  function boss(b) {
    const m = actors.get('boss') || { stride: 0, go: 0, side: 1, squash: 0, thrown: 0 },
      step = m.go > .4 ? 1 + Math.floor(m.stride / 9) % 2 : 0, pose = m.thrown > 0 ? 'out' : b.grace <= 0 && b.stun <= 0 && b.cd < .3 ? 'up' : 'rest',
      x = X(b.x), foot = Y(b.y + 20);
    shadow(x, foot, 15);
    // The sprite faces left, toward its throwing arm.
    stamp('boss' + step + pose, bossArt(step, pose), x - m.side * Math.round(Math.sin(m.squash * Math.PI) * 3), foot - (step ? 1 : Math.sin(clock * 5) > .3 ? 1 : 0), m.side > 0, b.flash > .04);
  }
  function mob(e) {
    const m = actors.get(e.id) || { stride: 0, go: 0, side: 1, squash: 0 }, step = m.go > .4 ? 1 + Math.floor(m.stride / 10) % 2 : 0,
      wind = e.type === 'charger' && e.charge <= 0 && e.t < .5 && e.stun <= 0, x = X(e.x) + (wind ? Math.floor(clock * 30) % 2 : 0), foot = Y(e.y + e.r * .7),
      guard = e.type === 'shield' && e.broken <= 0, c = Math.cos(e.face), s = Math.sin(e.face), front = Math.abs(s) > .8;
    const plate = () => stamp(front ? 'plateFront' : 'plateSide', front ? plateFront : plateSide, x + Math.round(c * 12), foot + Math.round(s * 6), c < 0);
    shadow(x, foot, e.r > 18 ? 11 : 9);
    if (guard && s < -.2) plate();
    stamp(e.type + step, impArt(e.type, step), x, foot - (step === 1 ? 2 : 0), m.side < 0, e.flash > .02, 1 + m.squash * .24, 1 - m.squash * .3);
    if (guard && s >= -.2) plate();
  }

  // --- Effects --------------------------------------------------------------
  function slash(s) {
    const k = 1 - s.life / s.max, reach = s.r / cell - 1, half = PLAYER_ABILITIES.melee.arc / 2, turn = Math.cos(s.face) < 0 ? -1 : 1, cx = X(s.x), cy = Y(s.y - 4), steps = 46;
    // The arc covers the real reach and angle of the swing.
    for (let i = Math.floor(steps * k * .8); i < steps; i++) {
      const a = s.face + turn * (i / steps * 2 - 1) * half, wide = i / steps * 8;
      for (let n = 0; n < wide; n += 2) box((s.clone ? ['#ffffff', '#e4cbff', '#b28be6'] : ['#ffffff', '#fff3b8', '#ffe38a'])[Math.min(2, Math.floor(n / 3))] + (i < steps * .35 ? '88' : 'ee'), Math.round(cx + Math.cos(a) * (reach - n)), Math.round(cy + Math.sin(a) * (reach - n)), 2, 2);
    }
  }
  function spark(x, y, n, c) {
    box(c, x - n, y, n * 2 + 1, 1);
    box(c, x, y - n, 1, n * 2 + 1);
    for (let i = 1; i < n * .6; i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(c, x + i * a, y + i * b);
  }
  function particles() {
    for (const q of bits) {
      const k = q.age / q.life, x = X(q.x), y = Y(q.y - q.z);
      if (q.kind === 'star') {
        spark(x, y, Math.round(q.size * .55 * (.7 + k * .5)), '#ffffff');
        spark(x, y, Math.round(q.size * .34), '#ffe38a');
      } else if (q.kind === 'bill') {
        if (k > .8 && Math.floor(q.age * 40) % 2) continue;
        const w = Math.abs(Math.sin(q.age * 11 + q.spin)) > .5 ? 7 : 4;
        box(INK, x - 1, y - 1, w + 2, 6);
        box('#c7e09b', x, y, w, 4);
        box('#4c7a4c', x + (w >> 1), y + 1, 1, 2);
      } else if (q.kind === 'dust') {
        const w = k < .45 ? 3 : k < .75 ? 2 : 1;
        box('#cfd4ea', x, y - w, w, w);
        box('#8b93b8', x, y, w, 1);
      } else if (k < .6 || Math.floor(q.age * 30) % 2) {
        shadow(X(q.x), Y(q.y), 9);
        stamp('fallen', fallenArt, x, y, q.spin < 0);
      }
    }
  }
  function bullet(b) {
    const x = X(b.x), y = Y(b.y);
    oval('#0b0d2270', x + 1, y + 6, 4, 1);
    if (b.kind === 'homingPoop') stamp('poop', poopArt, x, y + 5 + (Math.floor(b.life * 6) % 2), Math.floor(b.life * 3) % 2 > 0);
    else {
      const gold = b.kind === 'urine', d = Math.hypot(b.vx, b.vy) || 1;
      box(gold ? '#f7c93d80' : '#ff9db480', x - Math.round(b.vx / d * 8) - 1, y - Math.round(b.vy / d * 8) - 1, 3, 2);
      stamp(gold ? 'coin' : 'orb', gold ? coinArt : orbArt, x, y);
    }
  }

  // --- Scenery: painted once on the same grid ---------------------------------
  const EDGE = 130;
  let scenery = null, sceneLeft = 0, sceneTop = 0;
  function paintScenery() {
    const keep = [g, left, top];
    sceneLeft = Math.floor((ARENA.left - EDGE) / cell);
    sceneTop = Math.floor((ARENA.top - EDGE) / cell);
    const size = Math.ceil((ARENA.size + EDGE * 2) / cell);
    scenery = surface(size, size);
    g = scenery.getContext('2d');
    left = sceneLeft;
    top = sceneTop;
    const x0 = X(ARENA.left), y0 = Y(ARENA.top), x1 = X(ARENA.right), y1 = Y(ARENA.bottom), cx = X(ARENA.centerX), cy = Y(ARENA.centerY);
    box('#0d1024', 0, 0, size, size);
    // Audience in the dark, kept close to black so it never reads as an enemy.
    for (let y = y0 + 4, row = 0; y < size; y += 22, row++) for (let x = (row % 2) * 9 - 4, n = row * 5; x < size; x += 19, n++) {
      if (x > x0 - 16 && x < x1 + 8 && y < y1 + 18) continue;
      const tone = ['#1e2447', '#252a50', '#1b203f'][n % 3], face = ['#3d3350', '#2f2943', '#463a54'][n * 7 % 3], hat = n * 11 % 5;
      box(tone, x, y + 9, 13, 9); box(tone, x + 2, y + 8, 9, 1);
      box(face, x + 3, y, 7, 8); box(face, x + 2, y + 1, 9, 5);
      if (hat < 3) { box(['#5a2338', '#2b4076', '#2a2440'][hat], x + 2, y - 2, 9, 4); box(['#5a2338', '#2b4076', '#2a2440'][hat], x + 3, y - 3, 7, 1); }
    }
    // Tiled floor.
    for (let y = y0, j = 0; y < y1; y += 16, j++) for (let x = x0, i = 0; x < x1; x += 16, i++) {
      const w = Math.min(16, x1 - x), h = Math.min(16, y1 - y), odd = i + j & 1, n = (i * 73 + j * 151) % 97;
      box(odd ? '#2b3a63' : '#27345a', x, y, w, h);
      box(odd ? '#334471' : '#2e3d68', x, y, w, 1);
      if (h === 16) box('#1f2a4b', x, y + 15, w, 1);
      if (n < 30 && w > 14) box('#354777', x + n % 13, y + n % 11 + 2, 2, 1);
      if (n > 80 && w > 14) box('#202b4d', x + n % 12, y + n % 9 + 3, 1, 2);
    }
    const loop = (r, c) => { for (let i = 0; i < r * 9; i++) { const a = i / (r * 9) * TAU; box(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    for (const [r, c] of [[92, '#c79a45'], [91, '#c79a45'], [88, '#3c5088'], [74, '#3c5088']]) loop(r, c);
    const cross = (x, y) => { box('#d8b25e', x - 1, y, 3, 1); box('#d8b25e', x, y - 1, 1, 3); };
    for (let i = 0; i < 32; i++) cross(Math.round(cx + Math.cos(i / 32 * TAU) * 81), Math.round(cy + Math.sin(i / 32 * TAU) * 58));
    g.globalAlpha = .1;
    oval('#ffe9a8', cx, cy, 128, 88);
    for (const [x, y] of [[-118, -112], [116, -104], [-108, 126], [122, 118]]) oval('#ffe9a8', cx + x, cy + y, 44, 28);
    g.globalAlpha = 1;
    for (let i = 0; i < 18; i++) {
      const x = x0 + 14 + i * 97 % (x1 - x0 - 30), y = y0 + 16 + i * 71 % (y1 - y0 - 30);
      box('#0b0d2260', x + 1, y + 1, 7, 5); box('#cfc7b4', x, y, 7, 5); box('#958d7c', x + 1, y + 1, 4, 1); box('#a83445', x + 1, y + 3, 2, 1);
    }
    for (let i = 0; i < 170; i++) box(['#a83445', '#b99750', '#aaa89f', '#4d74b4'][i % 4], x0 + 4 + (i * 97 + 13) % (x1 - x0 - 8), y0 + 8 + (i * 61 + 7) % (y1 - y0 - 12), i % 3 ? 1 : 2, 1);
    // Stage edge.
    for (const x of [x0 - 4, x1]) { box('#53321f', x, y0, 4, y1 - y0 + 4); box('#d8a548', x === x1 ? x : x + 3, y0, 1, y1 - y0); box(INK, x === x1 ? x + 4 : x - 1, y0, 1, y1 - y0 + 12); }
    box('#d8a548', x0 - 4, y1, x1 - x0 + 8, 1); box('#7a4c2c', x0 - 4, y1 + 1, x1 - x0 + 8, 4); box('#53321f', x0 - 4, y1 + 5, x1 - x0 + 8, 7); box(INK, x0 - 5, y1 + 12, x1 - x0 + 10, 2);
    for (let x = x0; x < x1; x += 32) box('#2c1a16', x, y1 + 5, 1, 7);
    // Curtain, wooden sill and the red step below it: 53 pixels above the floor.
    const t = y0 - 53;
    for (let x = 0; x < size; x++) box(['#5b1329', '#711830', '#8d2036', '#a92b3c', '#bd3a45', '#a92b3c', '#8d2036'][Math.min(6, Math.floor(x % 20 / 3))], x, 0, 1, t + 40);
    box('#8d6428', 0, 0, size, Math.max(0, t));
    box('#d8a548', 0, t, size, 3);
    for (let x = 0; x < size; x++) { const d = Math.round(5 * Math.sin(x % 20 / 20 * Math.PI)); box('#d8a548', x, t + 3, 1, d); box('#8d6428', x, t + 3 + d); }
    box('#7a4c2c', 0, t + 38, size, 2); box('#53321f', 0, t + 40, size, 3); box('#2c1a16', 0, t + 43, size, 1);
    for (let x = 0; x < size; x += 32) box('#2c1a16', x, t + 39, 1, 4);
    box('#a92b3c', 0, t + 44, size, 4); box('#7d1f33', 0, t + 48, size, 3); box('#16152c', 0, t + 51, size, 2);
    for (let x = 2; x < size; x += 12) { box('#e3b85c', x, t + 47, 3, 1); box('#e3b85c', x + 1, t + 46, 1, 3); }
    for (const at of [-150, -54, 38, 134]) {
      const x = cx + at;
      box('#d8a548', x, t + 8, 2, 34); box('#f2d080', x, t + 6, 2, 2);
      for (let i = 0; i < 8; i++) box(i % 2 ? '#f1ead8' : '#c33443', x + 2, t + 10 + i * 2, 18 - (i > 5 ? i - 5 : 0), 2);
      box('#2f4a8c', x + 2, t + 10, 8, 7);
      for (let i = 0; i < 6; i++) box('#fff', x + 3 + i % 3 * 2 + (i > 2 ? 1 : 0), t + 11 + Math.floor(i / 3) * 3);
    }
    for (const at of [-98, 98]) {
      const x = cx + at;
      box(INK, x - 11, t + 20, 22, 27); box('#8a5832', x - 10, t + 21, 20, 25); box('#a86f40', x - 10, t + 21, 20, 4); box('#6d4427', x + 6, t + 25, 4, 21);
      box('#e6c878', x - 4, t + 30, 8, 8); box('#2f4a8c', x - 3, t + 31, 6, 6); box('#fff', x - 1, t + 33, 2, 2); box('#222', x - 1, t + 13, 1, 8); box('#444', x - 2, t + 12, 3, 3);
    }
    [g, left, top] = keep;
  }
  function blit(image, x, y) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x * cell, y * cell, image.width * cell, image.height * cell);
    ctx.restore();
  }
  function floor() {
    measure();
    if (!scenery) paintScenery();
    blit(scenery, sceneLeft, sceneTop);
  }
  // Everything that stands on the floor, drawn small and enlarged as one picture.
  function figures(game, jumpHeight, heroVisible) {
    const p = game.player, room = game.room, width = Math.ceil(camera.viewWidth / cell) + 14, height = Math.ceil(camera.viewHeight / cell) + 14;
    if (!layer || layer.width !== width || layer.height !== height) layer = surface(width, height);
    g = layer.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, width, height);
    left = Math.floor((camera.x - camera.viewWidth / 2) / cell) - 7;
    top = Math.floor((camera.y - camera.viewHeight / 2) / cell) - 7;
    if (room.pickup && !room.pickup.used) {
      const kit = room.pickup;
      shadow(X(kit.x), Y(kit.y + 12), 10);
      stamp('kit', kitArt, X(kit.x), Y(kit.y + 12) - (Math.sin(clock * 4) > 0 ? 2 : 1));
    }
    if (p.jump > 0) {
      ring('#d9fb76', X(p.x), Y(p.y), PLAYER_ABILITIES.landing.radius / cell, 1, 4);
      oval('#0b0d22b0', X(p.x), Y(p.y + 13), 7, 2);
    }
    const list = room.mobs.filter(e => e.hp > 0 && IMP[e.type]).map(e => [e.y, () => mob(e)]);
    for (const c of room.clones) list.push([c.y, () => { g.globalAlpha = .45; hero(c); g.globalAlpha = 1; }]);
    if (game.boss && !game.boss.dead) list.push([game.boss.y + 8, () => boss(game.boss)]);
    if (heroVisible) list.push([p.y, () => hero(p, jumpHeight)]);
    for (const [, show] of list.sort((a, b) => a[0] - b[0])) show();
    for (const s of room.swings) slash(s);
    particles();
    for (const e of room.effects) {
      const k = 1 - e.life / e.max;
      g.globalAlpha = k < .6 ? .9 : .45;
      ring(e.color, X(e.x), Y(e.y), e.r / cell * Math.max(.15, k), 2, k > .5 ? 3 : 0);
      g.globalAlpha = 1;
    }
    for (const b of room.bullets) bullet(b);
    blit(layer, left, top);
  }
  // Keeps the hearts and Boss bar readable over the curtain, in screen pixels.
  function veil() {
    const height = Math.min(130, camera.height * .2), fade = ctx.createLinearGradient(0, 0, 0, height);
    fade.addColorStop(0, '#0a0e2468');
    fade.addColorStop(.75, '#0a0e2448');
    fade.addColorStop(1, '#0a0e2400');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, camera.width, height);
  }
  // Boss entrance strip: the same sprite on another canvas.
  function portrait(paint, width, height) {
    const keep = g, k = Math.max(1, Math.floor(height / 56));
    g = paint;
    paint.save();
    paint.imageSmoothingEnabled = false;
    paint.translate(Math.round(width / 2), height);
    paint.scale(k, k);
    stamp('boss0rest', bossArt(0, 'rest'), 0, 3, true);
    paint.restore();
    g = keep;
  }
  return Object.freeze({
    // Stage one only for now; the other arenas keep their current look.
    active: game => supported && game.chapter === 1 && game.mode !== 'bossPractice',
    drawsMob: type => type in IMP,
    supported, update, shake, veil, floor, figures, portrait
  });
})();
