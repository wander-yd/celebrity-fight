'use strict';

// Things that stand on the arena floor: walls, pillars, crates, barrels and springboards.
// They are plain records in `room.objects`, so they reach every device with the room.
const VoidObjects = (() => {
  const RULES = Object.freeze({
    crateHealth: 10, barrelHealth: 3, bulletDamage: 1, blastToCrate: 8,
    fuse: .85, blastRadius: 88, blastDamage: 10,
    leap: .95, padWait: 2.5, crashStun: .7,
    barrierHealth: 14, barrierRise: .8, barrierLife: 7, barrierLength: 150, barrierLimit: 2
  });
  const wall = (x, y, w, h) => ({ kind: 'wall', x, y, w, h }),
    pillar = (x, y) => ({ kind: 'pillar', x, y, r: 22 }),
    crate = (x, y, w = 40, h = 36) => ({ kind: 'crate', x, y, w, h, hp: RULES.crateHealth, flash: 0 }),
    barrel = (x, y) => ({ kind: 'barrel', x, y, r: 15, hp: RULES.barrelHealth, flash: 0 }),
    pad = (x, y) => ({ kind: 'pad', x, y, r: 26, wait: 0 });
  // Each match layout is fair to both sides and keeps the starting places clear.
  const MATCHES = [
    () => [pillar(364, 224), pillar(364, 504), crate(150, 150), crate(578, 150), crate(150, 578), crate(578, 578), barrel(364, 100), barrel(364, 628), pad(110, 364), pad(618, 364)],
    () => [wall(364, 200, 28, 110), wall(364, 528, 28, 110), crate(236, 130), crate(492, 598), barrel(608, 130), barrel(120, 598), pad(120, 120), pad(608, 608)],
    () => [pillar(364, 164), pillar(364, 564), crate(200, 160, 76, 36), crate(528, 160, 76, 36), crate(200, 568, 76, 36), crate(528, 568, 76, 36), barrel(110, 364), barrel(618, 364), pad(364, 80), pad(364, 648)],
    () => [wall(240, 190, 120, 28), wall(488, 538, 120, 28), pillar(528, 170), pillar(200, 558), crate(110, 330), crate(618, 398), barrel(364, 120), barrel(364, 608), pad(608, 608), pad(120, 120)]
  ];
  // Campaign levels. The belts of level two and the player's and Boss's entrances stay clear.
  const LEVELS = [
    () => [pillar(190, 250), pillar(538, 250), crate(130, 490), crate(598, 490), barrel(240, 590), barrel(488, 590), pad(364, 600)],
    () => [wall(540, 270, 120, 34), wall(188, 460, 120, 34), crate(180, 290, 76, 36), crate(548, 440, 76, 36), barrel(364, 262), pad(364, 515)],
    () => [pillar(200, 340), pillar(528, 340), crate(150, 540), crate(578, 540), barrel(140, 200), barrel(588, 200), barrel(364, 570), pad(364, 645)],
    () => [pillar(150, 364), pillar(578, 364), crate(190, 190, 76, 36), crate(538, 190, 76, 36), crate(190, 548, 76, 36), crate(538, 548, 76, 36), barrel(364, 255), pad(364, 570)],
    () => [pillar(190, 200), pillar(538, 200), pillar(190, 528), pillar(538, 528), wall(364, 560, 120, 28), crate(364, 250), barrel(100, 364), barrel(628, 364), pad(364, 640)]
  ];
  // A Boss's barrier is only a warning on the floor until it has risen.
  const solid = o => o.kind !== 'pad' && !(o.rise > 0), breakable = o => ['crate', 'barrel', 'barrier'].includes(o.kind) && !(o.rise > 0);
  // An airborne Hunter clears everything except a pillar.
  const stops = (o, air) => solid(o) && (!air || o.kind === 'pillar');
  // The nearest point of an object, and how far it is. Negative means inside.
  function gap(o, x, y) {
    if (o.r) {
      const d = Math.hypot(x - o.x, y - o.y);
      return { d: d - o.r, nx: d ? (x - o.x) / d : 1, ny: d ? (y - o.y) / d : 0 };
    }
    const dx = x - o.x, dy = y - o.y, ox = Math.abs(dx) - o.w / 2, oy = Math.abs(dy) - o.h / 2, sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    if (ox <= 0 && oy <= 0) return ox > oy ? { d: ox, nx: sx, ny: 0 } : { d: oy, nx: 0, ny: sy };
    const px = Math.max(0, ox), py = Math.max(0, oy), d = Math.hypot(px, py);
    return { d, nx: px / d * sx, ny: py / d * sy };
  }
  const inside = (room, x, y, r, air = false) => (room.objects || []).find(o => stops(o, air) && gap(o, x, y).d < r);
  // Moves a body out of whatever it overlaps, along the shortest way, so bodies slide along edges.
  function pushOut(room, body, air = false) {
    for (const o of room.objects || []) {
      if (!stops(o, air)) continue;
      const near = gap(o, body.x, body.y);
      if (near.d >= body.r) continue;
      body.x += near.nx * (body.r - near.d);
      body.y += near.ny * (body.r - near.d);
    }
  }
  // Where to walk now to reach `target`: the target itself, or a corner of what is in the way.
  function way(room, body, target) {
    if (!room.objects?.some(solid)) return target;
    const first = (from, to) => {
      const far = Math.hypot(to.x - from.x, to.y - from.y), steps = Math.floor(Math.min(far, 230) / 8);
      for (let i = 1; i <= steps; i++) {
        const k = i * 8 / far, o = inside(room, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, body.r - 1);
        if (o) return o;
      }
      return null;
    };
    const o = first(body, target);
    // Something standing at the target itself cannot be walked around.
    if (!o || gap(o, target.x, target.y).d < body.r) return target;
    const w = (o.r || o.w / 2) + body.r + 4, h = (o.r || o.h / 2) + body.r + 4, { ARENA } = VoidArena;
    const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({ x: o.x + sx * w, y: o.y + sy * h })), open = corners.map(c =>
      c.x >= ARENA.left + body.r && c.x <= ARENA.right - body.r && c.y >= ARENA.top + body.r && c.y <= ARENA.bottom - body.r && !inside(room, c.x, c.y, body.r - 1));
    // From a corner: straight on, or past one more corner of the same object.
    const rest = corners.map((c, i) => first(c, target) !== o ? far(c, target)
      : Math.min(...[(i + 1) % 4, (i + 3) % 4].map(j => open[j] ? far(c, corners[j]) + far(corners[j], target) : Infinity)));
    let best = target, cost = Infinity;
    corners.forEach((c, i) => {
      const near = far(c, body);
      if (!open[i] || near <= 5 || near + rest[i] >= cost || first(body, c) === o) return;
      best = c;
      cost = near + rest[i];
    });
    return best;
  }
  function hit(arena, o, damage) {
    if (!breakable(o) || o.hp <= 0) return;
    o.hp -= damage;
    o.flash = .12;
    if (o.hp > 0) { arena.events.push('block'); return; }
    arena.room.objects = arena.room.objects.filter(other => other !== o);
    if (o.kind !== 'barrel') {
      arena.effect(o.x, o.y, 34, '#d8a868');
      arena.events.push('kill');
      return;
    }
    // A broken barrel burns down in view, then hurts everyone in its circle.
    arena.room.hazards.push(VoidProjectile.hazard(o.x, o.y, RULES.blastRadius, RULES.fuse, 'barrel', { ally: RULES.blastDamage, both: true }));
  }
  function blast(arena, x, y, r) {
    for (const o of [...arena.room.objects || []]) if (breakable(o) && gap(o, x, y).d < r) hit(arena, o, RULES.blastToCrate);
  }
  // A swing reaches breakable things in its cone.
  function swing(arena, inCone, damage) {
    for (const o of [...arena.room.objects || []]) if (breakable(o) && inCone({ x: o.x, y: o.y, r: o.r || Math.min(o.w, o.h) / 2 })) hit(arena, o, damage);
  }
  // A Boss raises a wall for a while. `across` runs it left to right instead of up and down.
  function raise(arena, x, y, across) {
    const { ARENA, clamp } = VoidArena, w = across ? RULES.barrierLength : 26, h = across ? 26 : RULES.barrierLength;
    const old = arena.room.objects.filter(o => o.kind === 'barrier');
    if (old.length >= RULES.barrierLimit) arena.room.objects = arena.room.objects.filter(o => o !== old[0]);
    arena.room.objects.push({ kind: 'barrier', x: clamp(x, ARENA.left + w / 2, ARENA.right - w / 2), y: clamp(y, ARENA.top + h / 2, ARENA.bottom - h / 2), w, h,
      hp: RULES.barrierHealth, flash: 0, rise: RULES.barrierRise, life: RULES.barrierLife });
  }
  // Whether a flying shot ends here. `over` is true for shots that fly above low things.
  function struck(arena, shot, damage, over = false) {
    const o = inside(arena.room, shot.x, shot.y, shot.r * .6, over);
    if (o) hit(arena, o, damage);
    return !!o;
  }
  // A charging Boss breaks what it can and is dazed by what it cannot.
  function ram(arena, boss) {
    for (const o of [...arena.room.objects || []]) if (breakable(o) && gap(o, boss.x, boss.y).d < boss.r + 8) hit(arena, o, 99);
  }
  function crash(arena, boss, face) {
    const ahead = { x: boss.x + Math.cos(face) * 8, y: boss.y + Math.sin(face) * 8 };
    if (!inside(arena.room, ahead.x, ahead.y, boss.r)) return;
    boss.stun = Math.max(boss.stun, RULES.crashStun);
    arena.label(boss.x, boss.y - boss.r - 48, 'CRASHED', '#ffd15c');
  }
  // Stepping on a ready springboard is a free, longer jump. A Hunter's device repeats this while predicting.
  function spring(room, hunter) {
    if (hunter.jump > 0) return false;
    const o = (room.objects || []).find(o => o.kind === 'pad' && o.wait <= 0 && Math.hypot(o.x - hunter.x, o.y - hunter.y) < o.r);
    if (!o) return false;
    o.wait = RULES.padWait;
    hunter.jump = hunter.leap = RULES.leap;
    hunter.jumpOrigin = { x: hunter.x, y: hunter.y };
    return true;
  }
  function tick(room, dt) {
    for (const o of room.objects || []) {
      if (o.wait > 0) o.wait = Math.max(0, o.wait - dt);
      if (o.flash > 0) o.flash = Math.max(0, o.flash - dt);
      if (o.rise > 0) o.rise = Math.max(0, o.rise - dt);
      else if (o.life > 0) o.life = Math.max(0, o.life - dt);
    }
    if (room.objects?.some(o => o.life === 0)) room.objects = room.objects.filter(o => o.life !== 0);
  }
  return Object.freeze({
    RULES, LAYOUTS: MATCHES.length,
    match: number => MATCHES[(number % MATCHES.length + MATCHES.length) % MATCHES.length](),
    level: chapter => LEVELS[chapter - 1]?.() || [],
    solid, inside, pushOut, way, blast, swing, struck, raise, ram, crash, spring, tick
  });
})();
