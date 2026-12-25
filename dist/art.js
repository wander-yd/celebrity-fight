'use strict';

// Pixel artwork: places VoidSprites and VoidStages on one shared pixel grid and adds
// presentation-only motion. Reads combat state, never changes it.
const VoidArt = (() => {
  const TAU = Math.PI * 2, {
    INK, CREAM, IMP, heroArt, earArt, capArt, bossArts, impArt, fallenArt, plateSide, plateFront, poopArt, orbArt, coinArt, kitArt, missileArt
  } = VoidSprites;
  const FIGURES = VoidSprites.figures;
  const supported = typeof document.createElement === 'function';

  // --- Pixel grid -----------------------------------------------------------
  // One art pixel covers a whole number of screen pixels, so every pixel is the
  // same size on any screen. `cell` is that size in world units (about 1.8).
  let cell = 1.8, layer = null, g = null, left = 0, top = 0;
  const cache = new Map(), scenery = new Map();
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
    scenery.clear();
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
  // The second online Hunter wears a white suit.
  const WHITE = { '#2f4a80': '#d9dbe6', '#4365a8': '#ffffff', '#20345e': '#a3a8bd', '#1a2440': '#7d8299' };
  const suited = (art, second) => second ? (r, e) => art((c, ...at) => r(WHITE[c] || c, ...at), e) : art;
  const shadow = (x, y, w) => oval('#0b0d2290', x, y, w, 3);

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
  let room = null, clock = 0, actors = new Map(), bits = [], trauma = 0, blasts = new Set(), casts = [0, 0], slammed = false, cues = [], pain = 0, shields = new WeakSet();
  function reset(game) {
    room = game.room;
    clock = game.time;
    actors = new Map();
    bits = [];
    trauma = 0;
    pain = 0;
    blasts = new Set();
    casts = [0, 0];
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
  function blast(x, y, radius) {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU + x, far = radius * (i % 2 ? .75 : .35);
      addBit('fire', x + Math.cos(a) * far * .5, y + Math.sin(a) * far * .5, 4, Math.cos(a) * far * 1.4, Math.sin(a) * far * 1.4, 120 + i % 3 * 40, .45 + i % 3 * .1, i % 2 ? 6 : 9);
    }
    trauma = Math.max(trauma, .5);
  }
  function track(key, actor, dt) {
    let m = actors.get(key);
    if (!m) actors.set(key, m = { x: actor.x, y: actor.y, stride: 0, go: 0, flash: 0, hp: actor.hp, side: 1, squash: 0, shove: 0, sx: 0, sy: 0, cd: actor.cd, thrown: 0, raised: 0 });
    const moved = Math.hypot(actor.x - m.x, actor.y - m.y), jumped = moved > 60;
    if (dt > 0) {
      const moving = !jumped && moved / dt > 14 ? 1 : 0;
      m.go += (moving - m.go) * Math.min(1, dt * 14);
      if (!jumped) m.stride += moved;
      m.squash = Math.max(0, m.squash - dt / .16);
      m.shove = Math.max(0, m.shove - dt / .14);
      m.thrown = Math.max(0, m.thrown - dt);
      m.raised = Math.max(0, m.raised - dt);
    }
    // A wide dead zone stops figures flickering when aiming straight up or down.
    const c = Math.cos(actor.face || 0);
    if (Math.abs(c) > .18) m.side = c < 0 ? -1 : 1;
    m.x = actor.x;
    m.y = actor.y;
    m.seen = true;
    return m;
  }
  // A struck figure recoils on screen, away from the player. Its real position is unchanged.
  function shove(m, actor, from) {
    const d = Math.hypot(actor.x - from.x, actor.y - from.y) || 1;
    m.shove = 1;
    m.sx = (actor.x - from.x) / d;
    m.sy = (actor.y - from.y) / d;
  }
  // Donald's look follows three optional fields of the Hunter record: `size` 0 to 3,
  // `ear` 0 (gone), 1 (half grown) or 2, and `hat`, the seconds left in the red cap.
  const lookOf = p => (p.who || 'trump') === 'trump' ? { size: clamp(Math.round(p.size || 0), 0, 3), ear: p.ear ?? 2, cap: p.hat > 0 } : { size: 0, ear: 2, cap: false };
  const recoil = (m, axis, far) => Math.round((m.shove || 0) ** 2 * (m[axis] || 0) * far);
  function trackHero(key, p, dt) {
    const hero = track(key, p, dt), step = Math.floor(hero.stride / 26);
    if (hero.air && p.jump <= 0) {
      hero.squash = 1;
      dust(p.x, p.y + 10, 9, 75);
      cues.push('land');
      trauma = Math.max(trauma, .45);
    }
    if (hero.step !== undefined && step !== hero.step && p.jump <= 0 && hero.go > .5) dust(p.x, p.y + 12, 2, 18);
    if (p.hp < hero.hp) {
      trauma = Math.max(trauma, .7);
      cues.push('hurt');
      if (key === 'hero' && (game.mode !== 'bossPractice' || playsHunter())) pain = 1;
      if (p.hp <= 0) dust(p.x, p.y + 10, 14, 90);
    }
    const look = lookOf(p);
    if (hero.look) {
      if (look.ear < 1 && hero.look.ear > 0) addBit('ear', p.x, p.y, 34, -hero.side * 70, 20, 150, 1.3, 1);
      if (look.size > hero.look.size) { hero.squash = 1; dust(p.x, p.y + 10, 6, 50); }
      if (look.cap !== hero.look.cap) {
        for (let i = 0; i < 10; i++) addBit('bill', p.x, p.y, 30, Math.cos(i * .63) * 110, Math.sin(i * .63) * 80, 130 + i % 3 * 30, .9, 1, i);
        if (!look.cap) addBit('cap', p.x, p.y, 48, -hero.side * 60, 10, 130, 1, 1);
        hero.squash = 1;
      }
    }
    hero.look = look;
    hero.step = step;
    hero.air = p.jump > 0;
    hero.hp = p.hp;
  }
  function update(game) {
    if (room !== game.room || game.time < clock) reset(game);
    const dt = clamp(game.time - clock, 0, .1), p = game.player, b = game.boss;
    clock = game.time;
    trauma = Math.max(0, trauma - dt * 2.6);
    pain = Math.max(0, pain - dt / .45);
    for (const m of actors.values()) m.seen = false;
    trackHero('hero', p, dt);
    game.partners.forEach((mate, i) => trackHero('partner' + i, mate, dt));
    for (const e of game.room.mobs) {
      if (e.hp <= 0) continue;
      const m = track(e.id, e, dt);
      m.type = e.type;
      if (e.flash > m.flash) {
        impact(e.x, e.y, 18, false);
        m.squash = 1;
        shove(m, e, p);
        cues.push('hit');
      }
      m.flash = e.flash;
    }
    if (b && !b.dead) {
      const m = track('boss', b, dt);
      if (b.flash > m.flash) {
        impact(b.x + (p.x - b.x) * .25, b.y + 6, 40, true);
        m.squash = 1;
        shove(m, b, p);
        cues.push('bossHit');
      }
      // Boss Practice and online matches fire from their own cooldowns.
      const { volley = 0, strike = 0 } = game.mode === 'bossPractice' && game.practiceCooldowns || {};
      if (b.cd > m.cd + .2 || volley > casts[0] + .2) m.thrown = .22;
      if (strike > casts[1] + .2) m.raised = .4;
      casts = [volley, strike];
      const slam = game.bossSlam;
      if (slam?.phase === 'windup') m.raised = .1;
      if (slam?.phase === 'wave' && !slammed) {
        dust(slam.x, slam.y + 14, 12, 120);
        trauma = Math.max(trauma, .5);
      }
      slammed = slam?.phase === 'wave';
      m.flash = b.flash;
      m.cd = b.cd;
    }
    for (const [key, m] of actors) if (!m.seen) {
      actors.delete(key);
      if (key === 'hero' || String(key).startsWith('partner')) continue;
      const a = Math.atan2(m.y - p.y, m.x - p.x), big = key === 'boss';
      if (!big && !IMP[m.type]) continue;
      impact(m.x, m.y, big ? 40 : 18, big);
      cues.push(big ? 'bossdead' : 'kill');
      if (big) for (let i = 0; i < 16; i++) addBit('bill', m.x, m.y, 30, Math.cos(i) * 150, Math.sin(i) * 110, 150 + i % 4 * 30, 1.2, 1.3, i);
      else addBit('fallen', m.x, m.y + 12, 2, Math.cos(a) * 150, Math.sin(a) * 150, 90, .5, 1, m.side);
    }
    const struck = new Set();
    for (const h of game.room.hazards) if (h.done) {
      const key = h.x + '|' + h.y;
      struck.add(key);
      if (!blasts.has(key)) {
        blast(h.x, h.y, h.r);
        cues.push('blast');
      }
    }
    blasts = struck;
    for (const l of game.room.labels) if (l.text === 'BLOCK' && !shields.has(l)) {
      shields.add(l);
      addBit('star', l.x + (p.x - l.x) * .3, l.y + 28 + (p.y - l.y - 32) * .3, 14, 0, 0, 0, .13, 14);
      cues.push('block');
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
  // What was struck since the last call, for sound and hit-stop.
  function takeCues() {
    const taken = cues;
    cues = [];
    return taken;
  }
  function shake() {
    if (calmMotion || trauma <= 0) return { x: 0, y: 0 };
    const force = trauma * trauma * 7;
    return { x: Math.sin(clock * 91) * force, y: Math.cos(clock * 77) * force };
  }

  // --- Figures --------------------------------------------------------------
  // Sleeve, its lit edge, hand, and lit hand for each politician.
  const SLEEVES = {
    trump: ['#2f4a80', '#4365a8', '#ffa45f', '#ffbf82'], biden: ['#33507f', '#466aa3', '#ecc7aa', '#f8dcc4'], xi: ['#d2343a', '#ee5c55', '#f2bb45', '#ffdf86'],
    khamenei: ['#3d3a4c', '#646078', '#d9a87f', '#efc7a2'], putin: ['#e9edf2', '#ffffff', '#efc29d', '#ffdcbc'], kim: ['#34343f', '#50505e', '#f0bf97', '#ffd9b8']
  };
  // What a Hunter holds, drawn at the hand and pointing along `angle`.
  function held(who, x, y, angle, swing) {
    const c = Math.cos(angle), s = Math.sin(angle), bar = (from, to, wide, color, edge = INK) => {
      for (const [grow, paint] of [[1, edge], [0, color]]) for (let i = from - grow; i <= to + grow; i++)
        box(paint, Math.round(x + c * i - wide / 2) - grow, Math.round(y + s * i - wide / 2) - grow, wide + grow * 2, wide + grow * 2);
    };
    if (who === 'trump') bundle(x, y, angle);
    else if (who === 'xi') {
      const reach = Math.round((swing ? 112 : 58) / cell);
      bar(-8, reach, 2, '#b9762f');
      bar(reach - 5, reach, 4, '#e8b54a');
    } else if (who === 'biden') {
      box(INK, x - 4, y - 14, 9, 9); box('#ffd9e6', x - 3, y - 13, 7, 7); box('#ffffff', x - 2, y - 13, 3, 2);
      box(INK, x - 3, y - 7, 7, 7); box('#d79a4b', x - 2, y - 7, 5, 4); box('#d79a4b', x - 1, y - 3, 3, 2);
    } else if (who === 'khamenei') {
      box(INK, x - 4, y - 10, 9, 10); box('#c3cad8', x - 3, y - 9, 7, 8); box('#d93a3f', x - 1, y - 7, 3, 3); box('#8d95ab', x + 3, y - 13, 1, 4);
    } else if (who === 'kim') {
      bar(-6, 15, 5, '#6d7a52');
      bar(12, 15, 7, '#46503a');
    }
  }
  function arm(x0, y0, x1, y1, [cloth, lit], cuff) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), at = i => [Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)];
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box(INK, x - 2, y - 3, 4, 6); box(INK, x - 3, y - 2, 6, 4); }
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box(cloth, x - 2, y - 2, 4, 4); }
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); box(lit, x - 2, y - 2, 3, 1); }
    const [x, y] = at(n);
    if (cuff) box('#f4f1e6', x - 2, y - 2, 4, 4);
  }
  function weapon(origin, height) {
    const pose = weaponPose(origin), angle = Math.atan2(pose.ty - pose.hy, pose.tx - pose.hx), reach = Math.hypot(pose.tx - pose.hx, pose.ty - pose.hy) - 30,
      side = Math.cos(origin.face || 0) < 0 ? -1 : 1,
      x = X(pose.hx + Math.cos(angle) * reach), y = Y(pose.hy - height + Math.sin(angle) * reach + 4),
      look = lookOf(origin), sx = X(origin.x) + side * (7 + look.size * 2), sy = Y(origin.y - height + 13) - 13;
    const who = origin.who || 'trump', [cloth, lit, skin, glow] = SLEEVES[who], sleeve = twin(origin) && who === 'trump' ? [WHITE[cloth], WHITE[lit]] : [cloth, lit];
    if (Math.hypot(x - sx, y - sy) > 5) arm(sx, sy, x - Math.round(Math.cos(angle) * 3), y - Math.round(Math.sin(angle) * 3), sleeve, who === 'trump' || who === 'biden');
    // In the red cap he swings a double stack.
    if (look.cap) bundle(x + Math.round(Math.sin(angle) * 9), y - Math.round(Math.abs(Math.cos(angle)) * 9), angle);
    held(who, x, y, angle, game.room.melee.some(m => m.origin === origin));
    box(INK, x - 3, y - 2, 6, 5);
    box(INK, x - 2, y - 3, 4, 7);
    box(skin, x - 2, y - 2, 4, 5);
    box(glow, x - 2, y - 2, 3, 1);
  }
  // A later Hunter playing the same politician; Donald then wears white.
  const twin = p => p.slot > 0 && game.hunters().some(h => h.slot < p.slot && h.who === p.who);
  function hero(p, height = 0, key = 'hero') {
    const who = p.who || 'trump', second = twin(p) && who === 'trump', m = actors.get(key) || { stride: 0, go: 0, side: 1, squash: 0 }, away = Math.sin(p.face || 0) < -.72,
      frame = height > 0 ? 'air' : m.go > .4 ? 1 + Math.floor(m.stride / 14) % 4 : 0, x = X(p.x), foot = Y(p.y + 13);
    shadow(x, foot, 10 - Math.round(height / 12));
    if (away) weapon(p, height);
const look = { ...lookOf(p), mirror: m.side < 0 }, plain = !look.size && look.ear > 1 && !look.cap, art = FIGURES[who].hunter(frame, away, look),
      id = 'hero' + who + frame + away + (plain ? '' : look.size + '/' + look.ear + (look.cap ? 'cap' + look.mirror : '')), y = foot - Math.round(height / cell), sx = 1 + m.squash * .18, sy = 1 - m.squash * .22;
    if (look.cap) {
      // A gold outline, two pixels wide. It blinks in the last second as a warning.
      const pale = Math.floor(clock * 8) % 2;
      if (p.hat > 1 || pale) stamp(id + 'glow' + pale, (r, e) => art((c, x, y, w = 1, h = 1) => r(pale ? '#fff3b8' : '#ffd15c', x - 2, y - 2, w + 4, h + 4), (c, x, y, a, b) => e(pale ? '#fff3b8' : '#ffd15c', x, y, a + 2, b + 2)), x, y, m.side < 0, false, sx, sy);
    }
    stamp(id + (second ? 'white' : ''), suited(art, second), x, y, m.side < 0, false, sx, sy);
    if (!away) weapon(p, height);
  }
  function boss(b, chapter, practising) {
    const m = actors.get('boss') || { stride: 0, go: 0, side: 1, squash: 0, thrown: 0, raised: 0 },
      step = m.go > .4 ? 1 + Math.floor(m.stride / 9) % 2 : 0, pose = game.bossSlam?.phase === 'windup' && b.who === 'trump' ? 'fired' : m.raised > 0 ? 'up' : m.thrown > 0 ? 'out' : practising ? 'rest' : b.grace <= 0 && b.stun <= 0 && b.cd < .3 ? 'up' : 'rest',
      x = X(b.x) + recoil(m, 'sx', 3), foot = Y(b.y + 20) + recoil(m, 'sy', 2);
    const big = 1 + VoidCast.EGO.boss.size * (b.swell || 0);
    shadow(x, foot, Math.round(15 * big));
    // The sprite faces left, toward its throwing arm.
    stamp('boss' + (b.who || chapter) + step + pose, b.who ? FIGURES[b.who].boss(step, pose) : bossArts[chapter - 1](step, pose), x - m.side * Math.round(Math.sin(m.squash * Math.PI) * 3), foot - (step ? 1 : Math.sin(clock * 5) > .3 ? 1 : 0), m.side > 0, b.flash > .04, big, big);
  }
  function barrel(e, x, y) {
    const c = Math.cos(e.face), s = Math.sin(e.face);
    for (const [grow, color] of [[1, INK], [0, '#e9dcff']]) for (let i = 5; i <= 17 + grow; i++) {
      const w = (i > 13 ? 6 : 4) + grow * 2;
      box(color, Math.round(x + c * i - w / 2), Math.round(y + s * i - w / 2), w, w);
    }
    box('#4b3580', Math.round(x + c * 17) - 1, Math.round(y + s * 17) - 1, 3, 3);
  }
  function mob(e, chapter) {
    const m = actors.get(e.id) || { stride: 0, go: 0, side: 1, squash: 0 }, step = m.go > .4 ? 1 + Math.floor(m.stride / 10) % 2 : 0,
      wind = e.type === 'charger' && e.charge <= 0 && e.t < .5 && e.stun <= 0, x = X(e.x) + (wind ? Math.floor(clock * 30) % 2 : 0) + recoil(m, 'sx', 6), foot = Y(e.y + e.r * .7) + recoil(m, 'sy', 5),
      guard = e.type === 'shield' && e.broken <= 0, c = Math.cos(e.face), s = Math.sin(e.face), front = Math.abs(s) > .8;
    const plate = () => stamp(front ? 'plateFront' : 'plateSide', front ? plateFront : plateSide, x + Math.round(c * 12), foot + Math.round(s * 6), c < 0);
    if (e.type === 'turret') {
      shadow(x, foot, 14);
      if (s < 0) barrel(e, x, foot - 12);
      stamp('turret', impArt('turret', 0), x, foot, m.side < 0, e.flash > .02, 1 + m.squash * .12, 1 - m.squash * .15);
      if (s >= 0) barrel(e, x, foot - 12);
      return;
    }
    if (chapter === 3 && e.type === 'shooter') {
      shadow(x, foot + 2, 8);
      stamp('drone' + Math.floor(clock * 24) % 2, impArt('drone', Math.floor(clock * 24) % 2), x, foot - 4 - Math.round(Math.sin(e.age * 5) * 2), m.side < 0, e.flash > .02, 1 + m.squash * .24, 1 - m.squash * .3);
      return;
    }
    shadow(x, foot, e.r > 18 ? 11 : e.r < 12 ? 6 : 9);
    if (guard && s < -.2) plate();
    stamp(e.type + step, impArt(e.type, step), x, foot - (step === 1 ? 2 : 0), m.side < 0, e.flash > .02, 1 + m.squash * .24, 1 - m.squash * .3);
    if (guard && s >= -.2) plate();
  }

  // --- Effects --------------------------------------------------------------
  function slash(s) {
    const k = 1 - s.life / s.max, reach = s.r / cell - 1, half = (s.arc || PLAYER_ABILITIES.melee.arc) / 2, turn = Math.cos(s.face) < 0 ? -1 : 1, cx = X(s.x), cy = Y(s.y - 4), steps = 46;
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
      } else if (q.kind === 'fire') {
        const w = Math.max(2, Math.round(q.size * (1 - k * .6)));
        box(k < .2 ? '#fff6d8' : k < .45 ? '#ffd15c' : k < .7 ? '#ff7a3c' : '#5a4152', x - (w >> 1), y - (w >> 1), w, w);
      } else if (q.kind === 'dust') {
        const w = k < .45 ? 3 : k < .75 ? 2 : 1;
        box('#cfd4ea', x, y - w, w, w);
        box('#8b93b8', x, y, w, 1);
      } else if (q.kind === 'ear' || q.kind === 'cap') {
        shadow(X(q.x), Y(q.y), 5);
        if (k < .75 || Math.floor(q.age * 30) % 2) stamp(q.kind, q.kind === 'ear' ? earArt : capArt, x, y, q.kind === 'ear' && Math.floor(q.age * 9) % 2 > 0);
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
  let sceneLeft = 0, sceneTop = 0;
  function paintScenery(chapter) {
    const keep = [g, left, top];
    sceneLeft = Math.floor((ARENA.left - EDGE) / cell);
    sceneTop = Math.floor((ARENA.top - EDGE) / cell);
    const size = Math.ceil((ARENA.size + EDGE * 2) / cell);
    const image = surface(size, size);
    g = image.getContext('2d');
    left = sceneLeft;
    top = sceneTop;
    const x0 = X(ARENA.left), y0 = Y(ARENA.top), x1 = X(ARENA.right), y1 = Y(ARENA.bottom), cx = X(ARENA.centerX), cy = Y(ARENA.centerY);
    VoidStages.paint(chapter, { g, X, Y, size, x0, y0, x1, y1, cx, cy, box, oval });
    [g, left, top] = keep;
    return image;
  }
  function blit(image, x, y) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x * cell, y * cell, image.width * cell, image.height * cell);
    ctx.restore();
  }
  function floor(game) {
    measure();
    if (!scenery.has(game.chapter)) scenery.set(game.chapter, paintScenery(game.chapter));
    blit(scenery.get(game.chapter), sceneLeft, sceneTop);
  }
  // The arrows move at the speed the belt carries fighters.
  function belts() {
    for (const belt of CONVEYORS) {
      const y = Y(belt.y + belt.height / 2), from = X(ARENA.left + 17) + 9, to = X(ARENA.right - 17) - 9, gap = 24, turn = belt.direction,
        slide = ((clock * 70 / cell * turn) % gap + gap) % gap;
      for (let x = from - gap + Math.floor(slide); x < to; x += gap) for (let i = -5; i <= 5; i++) {
        const at = x + turn * (5 - Math.abs(i));
        if (at >= from && at + 3 <= to) box(i < 0 ? '#e0b34c' : '#b0893a', at, y + i, 3, 1);
      }
    }
  }
  // Warned strikes: the outer ring is the exact blast area, the inner ring is the countdown.
  function warning(h) {
    if (h.done) return;
    if (h.mine) return mine(h);
    if (h.ally && !h.both) return friendly(h);
    const x = X(h.x), y = Y(h.y), radius = h.r / cell, k = clamp(1 - h.t / h.max, 0, 1), hot = h.t < .5 && Math.floor(h.t * 14) % 2;
    oval(hot ? '#ff6a4a60' : '#ff5a4030', x, y, Math.round(radius), Math.round(radius));
    ring('#ff7a55', x, y, radius, 2, 6);
    ring('#ffc08a', x, y, radius * k, 1);
    box(INK, x - 2, y - 8, 5, 16); box('#ffe38a', x - 1, y - 7, 3, 9); box('#ffe38a', x - 1, y + 4, 3, 3);
  }
  // The thin ring is how close a Hunter may come.
  function mine(h) {
    const x = X(h.x), y = Y(h.y), armed = h.mine.arm <= 0;
    if (armed) ring('#ff7a5588', x, y, h.mine.trigger / cell, 1, 5);
    oval(INK, x, y, 9, 6); oval('#5c6370', x, y - 1, 8, 5); oval('#8d95a5', x - 2, y - 2, 4, 2);
    for (const dx of [-9, 7]) box(INK, x + dx, y - 3, 3, 3);
    box(INK, x - 2, y - 6, 5, 4);
    box(armed && Math.floor(clock * 4) % 2 ? '#ff5a4a' : '#7d2a2a', x - 1, y - 5, 3, 2);
  }
  // A Hunter's own air strike: safe for Hunters.
  function friendly(h) {
    const x = X(h.x), y = Y(h.y), radius = h.r / cell;
    ring('#9cc0ff', x, y, radius, 1, 5);
    ring('#e4efff', x, y, radius * clamp(1 - h.t / h.max, 0, 1), 1);
  }
  // A charge: the lane is exactly where the Boss will run.
  function lane(s) {
    if (s.phase !== 'windup') return;
    const c = Math.cos(s.face), n = Math.sin(s.face), long = s.reach / cell, half = 31 / cell, k = clamp(1 - s.t / s.windup, 0, 1), x = X(s.x), y = Y(s.y);
    for (let i = 0; i < long; i += 2) for (const side of [-1, 1]) box(i % 12 < 7 ? '#ffd27a' : '#ffd27a40', Math.round(x + c * i - n * half * side), Math.round(y + n * i + c * half * side), 2, 2);
    for (let i = 0; i < long * k; i += 4) for (let j = -half + 2; j < half - 2; j += 4) box('#ffb05048', Math.round(x + c * i - n * j), Math.round(y + n * i + c * j), 3, 3);
    for (let i = 14; i < long; i += 22) for (let j = -6; j <= 6; j++) { const at = i + 6 - Math.abs(j); box('#ffe38a', Math.round(x + c * at - n * j), Math.round(y + n * at + c * j), 2, 2); }
  }
  // Boss shockwave: the dashed ring is its exact reach, the thick ring is the wave to jump.
  function shockwave(s) {
    if (s.kind === 'charge') return lane(s);
    const rules = s, x = X(s.x), y = Y(s.y), reach = rules.reach / cell;
    if (s.phase === 'windup') {
      const k = clamp(1 - s.t / rules.windup, 0, 1), fill = Math.round(reach * k);
      oval('#ffb05018', x, y, Math.round(reach), Math.round(reach));
      oval('#ffb05030', x, y, fill, fill);
      ring('#ffd27a', x, y, reach, 2, 6);
      return;
    }
    const wide = Math.round(rules.thickness * 2 / cell);
    for (let i = 0; i < wide; i += 2) ring(i < 2 ? '#8a4b2a' : i > wide - 3 ? '#fff6d8' : '#ffd15c', x, y, s.r / cell - wide / 2 + i, 2);
  }
  function puddle(pool, game) {
    if (game.mode !== 'bossPractice' && game.pausedFrom !== 'bossPractice') return;
    const x = X(pool.x), y = Y(pool.y), a = Math.round(pool.r / cell * Math.min(1, pool.life * 2));
    oval('#1d1420c8', x, y, a, a); oval('#4b3550c0', x, y - 1, Math.max(1, a - 2), Math.max(1, a - 2)); oval('#8a6f9480', x - Math.round(a * .3), y - Math.round(a * .35), Math.round(a * .3), Math.max(1, Math.round(a * .12)));
  }
  // --- Arena objects --------------------------------------------------------
  // Walls take the material of the stage: podium wood, containers, concrete, ice, stone.
  const WALLS = [['#7a4a2c', '#a06a40', '#54301c'], ['#b5532e', '#d9794a', '#7d351d'], ['#6d6a7c', '#928fa3', '#4a4757'], ['#7fb4d6', '#c4e6f7', '#4f80a6'], ['#8a8f86', '#b9beb0', '#5f645d']];
  // A box seen slightly from above: `w` by `d` is the exact floor area, `tall` is the front face.
  function block(r, w, d, tall, [side, topColor, dark]) {
    const x = -Math.floor(w / 2);
    r(topColor, x, -d - tall, w, d);
    r(side, x, -tall, w, tall);
    r(dark, x, -2, w, 2);
    return x;
  }
  function thing(o, chapter) {
    const x = X(o.x), w = Math.round((o.w || o.r * 2) / cell), d = Math.round((o.h || o.r * 2) / cell), foot = Y(o.y + (o.h / 2 || o.r)), hit = o.flash > .04;
    if (o.kind === 'pillar') {
      shadow(x, foot - 4, Math.round(w / 2) + 3);
      const [side, light, dark] = WALLS[chapter - 1];
      stamp('pillar' + chapter + w, (r, e) => {
        const half = Math.floor(w / 2);
        e(dark, 0, -6, half, 6);
        r(side, -half + 3, -46, half * 2 - 5, 40); r(light, -half + 4, -46, 4, 40); r(dark, half - 6, -46, 4, 40);
        e(dark, 0, -7, half - 3, 3);
        e(light, 0, -47, half, 6); e(side, 0, -47, half - 3, 4);
      }, x, foot);
    } else if (o.kind === 'wall') {
      stamp('wall' + chapter + w + 'x' + d, r => {
        const colors = WALLS[chapter - 1], at = block(r, w, d, 12, colors);
        for (let i = 6; i < w; i += 9) r(colors[2], at + i, -12, 1, 10);
        r(CREAM, at, -d - 12, w, 1);
      }, x, foot);
    } else if (o.kind === 'crate') {
      stamp('crate' + w + 'x' + d + (o.hp < 6), r => {
        const at = block(r, w, d, 11, ['#a8703c', '#cf9a58', '#6e4522']);
        for (let j = 4; j < d; j += 6) r('#a8703c', at, -d - 11 + j, w, 1);
        r('#e4b877', at, -d - 11, w, 1); r('#6e4522', at + 3, -11, 2, 9); r('#6e4522', at + w - 5, -11, 2, 9); r('#6e4522', at, -6, w, 1);
        if (o.hp < 6) for (let i = 0; i < 9; i++) r(INK, at + Math.floor(w / 2) - 4 + i, -d - 6 + [0, 2, 1, 4, 3, 6, 5, 8, 7][i], 2, 2);
      }, x, foot, false, hit);
    } else if (o.kind === 'barrel') {
      shadow(x, foot - 2, 10);
      stamp('keg', keg, x, foot, false, hit);
    } else if (o.kind === 'barrier') {
      if (o.rise > 0) return;
      const fade = o.life < 1 && Math.floor(o.life * 12) % 2;
      stamp('barrier' + w + 'x' + d + (o.hp < 8), r => {
        const at = block(r, w, d, 16, ['#b8643a', '#d98a58', '#7c3d22']);
        for (let j = 0; j < 16; j += 4) { r('#7c3d22', at, -16 + j, w, 1); for (let i = j % 8 ? 3 : 7; i < w; i += 8) r('#7c3d22', at + i, -16 + j, 1, 4); }
        r('#f2b98c', at, -d - 16, w, 1);
        if (o.hp < 8) for (let i = 0; i < 8; i++) r(INK, at + Math.floor(w / 2) - 3 + i, -14 + [0, 3, 1, 5, 4, 8, 6, 10][i], 2, 2);
      }, x, foot, false, hit || fade);
    }
  }
  const keg = (r, e) => {
    e('#8e2b2b', 0, -3, 8, 3); r('#c43d38', -8, -20, 17, 17); r('#e8706a', -6, -20, 3, 17); r('#8e2b2b', 6, -20, 3, 17);
    r('#3a3d4a', -8, -17, 17, 2); r('#3a3d4a', -8, -6, 17, 2);
    e('#e8706a', 0, -20, 8, 3); e('#8e2b2b', 0, -20, 5, 1);
    r('#ffd15c', -3, -14, 7, 7); r(INK, 0, -13, 1, 3); r(INK, 0, -9, 1, 1);
  };
  // Drawn under everything that stands: springboards, and where a wall is about to rise.
  function flat(o) {
    const x = X(o.x), y = Y(o.y);
    if (o.kind === 'pad') {
      const ready = o.wait <= 0, a = Math.round(o.r / cell), beat = ready ? Math.floor(clock * 4) % 3 : 0;
      oval(INK, x, y + 1, a + 1, Math.round(a * .7) + 1); oval(ready ? '#2f6fb0' : '#4a5164', x, y, a, Math.round(a * .7)); oval(ready ? '#5fb0e8' : '#666d80', x, y - 1, a - 3, Math.round(a * .7) - 3);
      for (let n = 0; n < 2; n++) for (let i = -4; i <= 4; i++) box(ready ? '#fff6d8' : '#8b92a5', x + i, y - 3 + n * 5 + Math.abs(i) - beat, 1, 2);
    } else if (o.kind === 'barrier' && o.rise > 0) {
      const w = Math.round(o.w / cell), h = Math.round(o.h / cell), at = x - Math.floor(w / 2), up = y - Math.floor(h / 2), k = 1 - o.rise / VoidObjects.RULES.barrierRise;
      box('#ff9a5a30', at, up, w, h);
      box('#ff9a5a70', at, up + Math.round(h * (1 - k)), w, Math.round(h * k));
      for (let i = 0; i < w; i += 6) { box('#ffd27a', at + i, up, 3, 1); box('#ffd27a', at + i, up + h - 1, 3, 1); }
      for (let i = 0; i < h; i += 6) { box('#ffd27a', at, up + i, 1, 3); box('#ffd27a', at + w - 1, up + i, 1, 3); }
    }
  }
  function missile(h) {
    if (h.kind === 'barrel') { if (!h.done) stamp('keg', keg, X(h.x), Y(h.y + 15), false, Math.floor(h.t * 12) % 2 === 0); return; }
    if (h.kind === 'mine' || ['poop', 'blast'].includes(h.kind) && game.duel) return;
    if (!h.done && h.t < .42) stamp('missile', missileArt, X(h.x), Y(h.y - h.t * 900));
  }
  function field(z) {
    const x = X(z.x), y = Y(z.y), radius = z.r / cell, c = z.kind === 'slow' && z.second ? '#ff9a5c' : z.kind === 'settle' ? '#f7d782' : z.kind === 'pull' ? '#a6e5f0' : '#d9fb76';
    oval(c + '1c', x, y, Math.round(radius), Math.round(radius));
    ring(c, x, y, radius, 2, 6);
    if (z.kind === 'pull') ring(c, x, y, radius * (1 - clock * 2 % 1), 1, 3);
  }
  function shot(s) {
    const a = Math.atan2(s.vy, s.vx), x = X(s.x), y = Y(s.y);
    if (s.kind === 'scoop') {
      oval('#0b0d2270', x + 1, y + 6, 4, 1);
      oval(INK, x, y, 5, 5); oval(s.slow ? '#8fd6ff' : '#ffd9e6', x, y, 4, 4); box('#ffffff', x - 2, y - 3, 3, 2);
    } else if (s.kind === 'drone') {
      const wing = Math.floor(clock * 30) % 2 ? 4 : 2;
      oval('#0b0d2270', x + 1, y + 8, 5, 1);
      for (const dx of [-7, 7]) { box(INK, x + dx - 3, y - 5, 7, 3); box('#dfe5f2', x + dx - wing + 1, y - 4, wing * 2 - 1, 1); }
      box(INK, x - 7, y - 3, 15, 4); oval(INK, x, y, 5, 4); oval('#8d95ab', x, y, 4, 3); box('#ff5a4a', x + Math.round(Math.cos(a) * 3) - 1, y + Math.round(Math.sin(a) * 2) - 1, 2, 2);
    } else if (s.kind === 'rocket') {
      const long = s.blast > 70 ? 9 : 6, wide = s.blast > 70 ? 6 : 4;
      for (const [grow, color] of [[1, INK], [0, '#e9ecf3']]) for (let i = -long; i <= long; i++) box(grow ? color : i > long - 4 ? '#d93a3f' : color, Math.round(x + Math.cos(a) * i - wide / 2) - grow, Math.round(y + Math.sin(a) * i - wide / 2) - grow, wide + grow * 2, wide + grow * 2);
      const tail = long + 3 + Math.floor(clock * 20) % 3;
      box('#ffd15c', Math.round(x - Math.cos(a) * tail) - 2, Math.round(y - Math.sin(a) * tail) - 2, 4, 4);
    } else if (s.kind === 'shard') {
      for (let i = -4; i <= 4; i++) box(i > 1 ? '#fff' : '#ffafc5', Math.round(x + Math.cos(a) * i) - 1, Math.round(y + Math.sin(a) * i) - 1, i > 2 ? 1 : 2, i > 2 ? 1 : 2);
    } else for (const radius of [6, 10]) ring(s.kind === 'veto' ? '#ffd15c' : s.kind === 'echo' ? '#9ff7d1' : s.kind === 'clone' ? '#d4b1ff' : '#fff0a5', x - Math.round(Math.cos(a) * 3), y - Math.round(Math.sin(a) * 3), radius, 2, 0, a - .9, a + .9);
  }
  // What a beaten Boss drops: a gold briefcase in a turning shine.
  function goldCase(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = clock * .8 + i * TAU / 8;
      for (let n = 14; n < 20; n += 2) box(i % 2 ? '#ffd15c' : '#fff3b8', Math.round(x + Math.cos(a) * n), Math.round(y - 7 + Math.sin(a) * n));
    }
    box(INK, x - 4, y - 18, 8, 5); box('#ffd15c', x - 3, y - 17, 6, 1);
    box(INK, x - 11, y - 14, 22, 15); box('#e0a52e', x - 10, y - 13, 20, 13); box('#ffd15c', x - 10, y - 13, 20, 6); box('#fff3b8', x - 9, y - 12, 18, 1);
    box('#9a6a16', x - 10, y - 7, 20, 1); box(INK, x - 2, y - 9, 4, 5); box('#fff3b8', x - 1, y - 8, 2, 3);
    for (const side of [-8, 6]) box('#9a6a16', x + side, y - 13, 2, 13);
  }
  // Everything that stands on the floor, drawn small and enlarged as one picture.
  function figures(game, heroes) {
    const room = game.room, width = Math.ceil(camera.viewWidth / cell) + 14, height = Math.ceil(camera.viewHeight / cell) + 14;
    if (!layer || layer.width !== width || layer.height !== height) layer = surface(width, height);
    g = layer.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, width, height);
    left = Math.floor((camera.x - camera.viewWidth / 2) / cell) - 7;
    top = Math.floor((camera.y - camera.viewHeight / 2) / cell) - 7;
    if (game.chapter === 2) belts();
    for (const o of room.objects || []) flat(o);
    for (const z of room.fields) field(z);
    for (const pool of room.puddles) puddle(pool, game);
    for (const h of room.hazards) warning(h);
    if (game.bossSlam) shockwave(game.bossSlam);
    if (room.pickup && !room.pickup.used) {
      const kit = room.pickup;
      shadow(X(kit.x), Y(kit.y + 12), 10);
      if (game.mode === 'reward' || game.pausedFrom === 'reward') goldCase(X(kit.x), Y(kit.y + 12) - (Math.sin(clock * 4) > 0 ? 2 : 1));
      else stamp('kit', kitArt, X(kit.x), Y(kit.y + 12) - (Math.sin(clock * 4) > 0 ? 2 : 1));
    }
    for (const { hunter: p } of heroes) if (p.jump > 0) {
      ring('#d9fb76', X(p.x), Y(p.y), (game.has('tower') ? VoidUpgrades.RULES.towerRadius : PLAYER_ABILITIES.landing.radius) / cell, 1, 4);
      oval('#0b0d22b0', X(p.x), Y(p.y + 13), 7, 2);
    }
    const list = room.mobs.filter(e => e.hp > 0 && IMP[e.type]).map(e => [e.y, () => mob(e, game.chapter)]);
    for (const o of room.objects || []) if (o.kind !== 'pad') list.push([o.y + (o.h / 2 || o.r) - 13, () => thing(o, game.chapter)]);
    for (const c of room.clones) list.push([c.y, () => { g.globalAlpha = .45; hero(c); g.globalAlpha = 1; }]);
    if (game.boss && !game.boss.dead) list.push([game.boss.y + 8, () => boss(game.boss, game.chapter, game.mode === 'bossPractice' || game.pausedFrom === 'bossPractice')]);
    heroes.forEach(({ hunter, height, visible }, i) => {
      if (visible) list.push([hunter.y, () => hero(hunter, height, i ? 'partner' + (i - 1) : 'hero')]);
    });
    for (const [, show] of list.sort((a, b) => a[0] - b[0])) show();
    for (const s of room.swings) slash(s);
    for (const s of room.shots) shot(s);
    for (const h of room.hazards) missile(h);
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
    if (pain <= 0) return;
    // Taking damage: stepped red edges, on the same pixel grid.
    const step = cell * camera.scale * 3, bands = 4;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = 'rgba(232,67,63,' + (pain * .5 * (1 - i / bands)).toFixed(3) + ')';
      const at = i * step, w = camera.width - at * 2, h = camera.height - at * 2;
      ctx.fillRect(at, at, w, step);
      ctx.fillRect(at, camera.height - at - step, w, step);
      ctx.fillRect(at, at + step, step, h - step * 2);
      ctx.fillRect(camera.width - at - step, at + step, step, h - step * 2);
    }
  }
  // The same sprites on another canvas, in whole pixels: Boss strip and Guide cards.
  function figure(paint, width, height, art, tall) {
    const keep = g, k = Math.max(1, Math.floor(height / tall));
    g = paint;
    paint.save();
    paint.imageSmoothingEnabled = false;
    paint.translate(Math.round(width / 2), height);
    paint.scale(k, k);
    stamp(...art);
    paint.restore();
    g = keep;
  }
  // One politician for the select page, as Hunter or Boss.
  const politician = (paint, width, height, who, side) => figure(paint, width, height, side === 'boss' ? ['boss' + who + '0rest', FIGURES[who].boss(0, 'rest'), 0, -1, true] : ['hero' + who + '0false', FIGURES[who].hunter(0, false), 0, -1], side === 'boss' ? 62 : 38);
  const portrait = (paint, width, height, chapter) => figure(paint, width, height, ['boss' + chapter + '0rest', bossArts[chapter - 1](0, 'rest'), 0, 3, true], 58);
  const card = (paint, width, height, kind) => {
    const chapter = ['biden', 'pooh', 'mojtaba', 'putin', 'kim'].indexOf(kind) + 1;
    if (chapter) figure(paint, width, height, ['boss' + chapter + '0rest', bossArts[chapter - 1](0, 'rest'), 0, -1, true], 60);
    else if (kind === 'trump') figure(paint, width, height, ['hero0false', heroArt(0, false), 0, -2], 40);
    else figure(paint, width, height, [kind + '0', impArt(kind, 0), 0, -6], 40);
  };

  // --- Main menu --------------------------------------------------------------
  // Three rivals behind Donald on the debate stage. `at` is the stage position and
  // size that VoidScene picked for this screen, in CSS pixels.
  let backdrop = null, backdropKey = '';
  function menu(at, time) {
    const keep = [g, left, top, cell], k = Math.max(1, Math.round(at.unit * 1.5 * viewDpr)) / viewDpr,
      width = Math.ceil(camera.width / k), height = Math.ceil(camera.height / k), x = Math.round(at.x / k), floorY = Math.round(at.y / k), key = [width, height, x, floorY].join();
    if (key !== backdropKey) {
      backdropKey = key;
      backdrop = surface(width, height);
      layer = null;
      g = backdrop.getContext('2d');
      const y = floorY - 26;
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) box(Math.floor((Math.atan2(j - y, i - x) + Math.PI) / TAU * 28) % 2 ? '#1e3157' : '#16233f', i, j);
      box('#0f1a30', 0, floorY + 4, width, height);
      box('#e3b85c', 0, floorY + 3, width, 1); box('#a92b3c', 0, floorY + 4, width, 4); box('#7d1f33', 0, floorY + 8, width, 2); box(INK, 0, floorY + 10, width, 1);
      // Plain trim beside the figures on wide screens, where menu links sit on it.
      for (let i = width > height ? x - 48 : x % 12 - 12; i < width; i += 12) { box('#e3b85c', i - 1, floorY + 6, 3, 1); box('#e3b85c', i, floorY + 5, 1, 3); }
      for (let i = 0; i < 40; i++) box(['#a83445', '#b99750', '#4d74b4'][i % 3], i * 97 % width, floorY + 14 + i * 61 % Math.max(1, height - floorY), 2, 1);
    }
    const image = layer && layer.menu === key ? layer : surface(width, height);
    image.menu = key;
    layer = image;
    g = layer.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, width, height);
    g.drawImage(backdrop, 0, 0);
    cell = 1.8;
    left = -x;
    top = -floorY - 9;
    actors.clear();
    const beat = calmMotion ? 0 : time / 1000;
    [[-32, 0], [31, 2], [0, 1]].forEach(([dx, i]) => {
      const lift = !calmMotion && Math.sin(beat * 1.9 + i * 1.7) > .55 ? 1 : 0, high = i === 1 ? 7 : 0;
      shadow(x + dx, floorY + 2 - high, 15);
      stamp('boss' + (i + 1) + '0rest', bossArts[i](0, 'rest'), x + dx, floorY + 2 - high - lift, i === 0);
    });
    const p = { x: -7 * cell, y: -13, face: -.32 + Math.round(Math.sin(beat * 2.4) * 1.4) * .1 };
    hero(p);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layer, 0, 0, width * k, height * k);
    ctx.restore();
    [g, left, top, cell] = keep;
  }
  return Object.freeze({
    // Browsers that cannot create canvases keep the plain drawing in render.js.
    supported, update, takeCues, shake, veil, floor, figures, portrait, politician, card, menu
  });
})();
