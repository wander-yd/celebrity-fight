'use strict';

// Computer players for a match. They only produce the same commands a person
// can give, and read what is visible in the arena; Arena decides everything.
const VoidAI = (() => {
  const REACTION = .22;
  const away = (from, to) => {
    const d = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    return { x: (to.x - from.x) / d, y: (to.y - from.y) / d, d };
  };
  function create(random = Math.random) {
    let minds = new Map(), arena = null;
    // Personal memory: reaction timers and which way to circle.
    function mind(key, game) {
      if (arena !== game.room) { arena = game.room; minds = new Map(); }
      if (!minds.has(key)) minds.set(key, { turn: key % 2 === 1 ? -1 : 1, swap: 1 + random() * 2, slam: 0, wave: null, idle: 0, aim: 0, eager: random() });
      return minds.get(key);
    }
    // Steer away from walls instead of sliding along them.
    function inside(game, body, move) {
      const { ARENA } = VoidArena, margin = 85;
      if (body.x < ARENA.left + margin) move.x += (ARENA.left + margin - body.x) / 40;
      if (body.x > ARENA.right - margin) move.x -= (body.x - ARENA.right + margin) / 40;
      if (body.y < ARENA.top + margin) move.y += (ARENA.top + margin - body.y) / 40;
      if (body.y > ARENA.bottom - margin) move.y -= (body.y - ARENA.bottom + margin) / 40;
      // Walk around what stands in the way.
      const n = Math.hypot(move.x, move.y);
      if (n > .1 && !(body.jump > 0)) {
        const at = VoidObjects.way(game.room, body, { x: body.x + move.x / n * 90, y: body.y + move.y / n * 90 }), to = away(body, at);
        move.x = to.x * n;
        move.y = to.y * n;
      }
      return move;
    }
    const barrels = game => (game.room.objects || []).filter(o => o.kind === 'barrel');
    const burning = game => game.room.hazards.filter(h => h.both && !h.done);
    function hunter(game, slot, dt) {
      const me = game.hunters()[slot], boss = game.boss, m = mind(slot, game), rest = { mx: 0, my: 0 };
      if (!me || me.hp <= 0 || !boss || boss.dead) return rest;
      m.swap -= dt;
      if (m.swap <= 0) { m.turn *= -1; m.swap = 1.2 + random() * 2.4; m.eager = random(); m.aim = (random() - .5) * .5; }
      const { attack } = VoidCast.find(me.who).hunter, ranged = attack.kind === 'throw',
        // A guard that gets close comes before the Boss.
        guard = game.room.mobs.filter(e => e.hp > 0 && away(me, e).d < 125 && !game.shieldBlocks(e, me)).sort((a, b) => away(me, a).d - away(me, b).d)[0];
      const to = away(me, boss), reach = ranged ? attack.reach : attack.range + boss.r, slam = game.bossSlam, move = { x: 0, y: 0 };
      let jumpPressed = false;
      const ready = me.jumpCd <= 0 && me.jump <= 0;
      // Fight at arm's length and circle; hold back while hurt protection runs out.
      const want = (ranged ? reach * .72 : reach - 22) + (me.hp <= 2 ? 45 : 0) + (me.inv > .4 ? 30 : 0);
      const push = Math.max(-1, Math.min(1, (to.d - want) / 26));
      move.x += to.x * push - to.y * m.turn * .7;
      move.y += to.y * push + to.x * m.turn * .7;
      // Shots: slide sideways out of their path.
      for (const b of game.room.bullets) {
        const dx = me.x - b.x, dy = me.y - b.y, d = Math.hypot(dx, dy), speed = Math.hypot(b.vx, b.vy) || 1;
        if (d > 105 || dx * b.vx + dy * b.vy <= 0) continue;
        const side = (dx * b.vy - dy * b.vx) / speed, miss = Math.abs(side);
        if (miss > me.r + b.r + 12) continue;
        const sign = side >= 0 ? 1 : -1;
        move.x += b.vy / speed * sign * 1.8;
        move.y -= b.vx / speed * sign * 1.8;
        if (d < 40 && ready && m.eager > .55) jumpPressed = true;
      }
      for (const h of game.room.hazards) {
        if (h.done || h.ally && !h.both || !h.mine && h.max - h.t < REACTION) continue;
        const out = away(h, me);
        if (h.mine) { if (out.d < h.mine.trigger + 38) { move.x += out.x * 2; move.y += out.y * 2; } continue; }
        if (out.d < h.r + 34) { move.x += out.x * 3; move.y += out.y * 3; if (h.t < .16 && out.d < h.r + 12 && ready) jumpPressed = true; }
      }
      for (const pool of game.room.puddles) {
        const out = away(pool, me);
        if (out.d < pool.r + 18) { move.x += out.x * .9; move.y += out.y * .9; }
      }
      for (const e of game.room.mobs) {
        const out = away(e, me);
        if (out.d < e.r + me.r + 26) { move.x += out.x * 1.6; move.y += out.y * 1.6; if (out.d < e.r + me.r + 8 && ready && m.eager > .4) jumpPressed = true; }
      }
      // A charge: step out of its lane, or jump over the Boss.
      if (slam?.kind === 'charge') {
        m.slam += dt;
        const dx = me.x - boss.x, dy = me.y - boss.y, along = dx * Math.cos(slam.face) + dy * Math.sin(slam.face), side = dy * Math.cos(slam.face) - dx * Math.sin(slam.face);
        if (m.slam > REACTION && along > -20 && along < slam.reach + 50 && Math.abs(side) < 80) {
          const sign = side >= 0 ? 1 : -1;
          move.x -= Math.sin(slam.face) * sign * 4;
          move.y += Math.cos(slam.face) * sign * 4;
          if (slam.phase === 'wave' && ready && to.d < 105 + m.eager * 40 && Math.abs(side) < 52) jumpPressed = true;
        }
      } else if (slam) {
        // The shockwave: run if there is time, otherwise jump the ring.
        const rules = slam, from = away(slam, me);
        m.slam += dt;
        if (m.slam > REACTION && from.d < rules.reach + 26) {
          const stomp = slam.phase === 'windup' && ready && m.eager > .6 && from.d < 170 && slam.t < .5 && !game.duel.bossItems.includes('armor');
          if (stomp) { move.x = to.x * 3; move.y = to.y * 3; if (slam.t > .3) jumpPressed = true; }
          else { move.x += from.x * 3; move.y += from.y * 3; }
          if (slam.phase === 'wave' && ready && from.d > slam.r && from.d - slam.r < 34 + m.eager * 22) jumpPressed = true;
        }
      } else m.slam = 0;
      // Stomp for its own sake now and then, more often with landing upgrades.
      const landings = me.items.filter(id => ['settle', 'landing', 'pull', 'chain', 'clone', 'rush'].includes(id)).length + (ranged ? 0 : .5) + (game.room.mobs.some(e => game.shieldBlocks(e, me) && away(me, e).d < 110) ? 3 : 0);
      if (ready && !slam && to.d < 150 && to.d > 50 && random() < dt * (.25 + landings * .5)) { jumpPressed = true; m.leap = .5; }
      if ((m.leap = Math.max(0, (m.leap || 0) - dt)) > 0) { move.x = to.x * 2; move.y = to.y * 2; }
      // Keep apart from the teammate.
      for (const other of game.hunters()) if (other !== me && other.hp > 0) {
        const gap = away(other, me);
        if (gap.d < 70) { move.x += gap.x * .8; move.y += gap.y * .8; }
      }
      inside(game, me, move);
      // A barrel beside the Boss is a better target than the Boss, from a safe distance.
      const bomb = barrels(game).find(o => away(o, boss).d < 85 && away(me, o).d < reach && away(me, o).d > 60), aimed = guard || bomb || boss;
      const n = Math.max(1, Math.hypot(move.x, move.y)), throws = me.items.includes('bounce'), at = away(me, aimed);
      return { mx: move.x / n, my: move.y / n, aimAngle: Math.atan2(at.y, at.x) + m.aim * (ranged ? .25 : .4), attack: at.d < reach + 4 - (guard && !ranged ? 10 : 0) || throws && to.d < 260, jumpPressed };
    }
    function boss(game, dt) {
      const me = game.boss, m = mind('boss', game), out = { mx: 0, my: 0, attack: false, jumpPressed: false, slam: false };
      if (!me || me.dead) return out;
      m.swap -= dt;
      if (m.swap <= 0) { m.turn *= -1; m.swap = 1 + random() * 2; m.eager = random(); }
      m.idle = Math.max(0, m.idle - dt);
      const prey = game.bodies().filter(h => h.hp > 0).sort((a, b) => away(me, a).d + a.hp * 22 - away(me, b).d - b.hp * 22)[0];
      if (!prey) return out;
      const cd = game.practiceCooldowns, kit = game.bossKit(), charges = kit.slam.kind === 'charge', slamAt = charges ? kit.slam.distance * .7 : kit.slam.reach * .72, near = Math.min(...game.bodies().map(h => away(me, h).d)), to = away(me, prey);
      // Close in when the shockwave is ready; otherwise stay out of melee reach.
      const want = cd.slam <= .4 && !charges ? 95 : 205, push = Math.max(-1, Math.min(1, (to.d - want) / 40)), move = { x: to.x * push - to.y * m.turn * .6, y: to.y * push + to.x * m.turn * .6 };
      if (cd.slam > .4) for (const h of game.bodies()) {
        const gap = away(h, me);
        if (gap.d < 150) { move.x += gap.x * 1.2; move.y += gap.y * 1.2; }
      }
      for (const o of [...barrels(game), ...burning(game)]) {
        const gap = away(o, me), far = o.both ? o.r + 40 : 110;
        if (gap.d < far) { move.x += gap.x * (o.both ? 3 : .8); move.y += gap.y * (o.both ? 3 : .8); }
      }
      inside(game, me, move);
      const n = Math.max(1, Math.hypot(move.x, move.y));
      out.mx = move.x / n;
      out.my = move.y / n;
      // One skill at a time, with a short human pause between them.
      if (m.idle > 0 || me.stun > 0 || game.bossSlam) return out;
      const airborne = game.bodies().every(h => h.jump > 0);
      if (cd.slam <= 0 && near < slamAt && !airborne) out.slam = true;
      else if (cd.strike <= 0 && to.d < 420 && !(kit.strike.kind === 'guards' && !kit.strike.wall && game.room.mobs.length >= kit.strike.cap - 1)) out.jumpPressed = true;
      else if (cd.volley <= 0 && near < 330) out.attack = true;
      if (out.slam || out.jumpPressed || out.attack) m.idle = .3 + random() * .5;
      return out;
    }
    // Prefers an upgrade that answers what the other side owns.
    function pick(offer, opposing) {
      const answer = offer.findIndex(id => VoidMatch.find(id).counters.some(c => opposing.includes(c)));
      return answer >= 0 && random() < .6 ? answer : Math.floor(random() * offer.length);
    }
    return { hunter, boss, pick };
  }
  // Runs every computer player in a match. A seat is 'boss' or a Hunter's slot.
  function createCrew(game, random = Math.random) {
    const ai = create(random);
    let thinking = null;
    return {
      reset() { thinking = null; },
      // The computer players pick after a moment, so people see them deciding.
      draft(dt, seats) {
        if (game.duel?.phase !== 'draft') { thinking = null; return; }
        thinking ??= .8 + random();
        if ((thinking -= dt) > 0) return;
        for (const who of seats) if (game.draft?.offers[who] && !game.draft.picks[who]) game.choose(who, ai.pick(game.draft.offers[who], game.opposing(who)));
      },
      hunter: (slot, dt) => ai.hunter(game, slot, dt),
      boss: dt => ai.boss(game, dt)
    };
  }
  // Fills a cast: seats left on 'random' get different politicians where possible.
  function fillCast({ boss, hunters }, random = Math.random) {
    const taken = [boss, ...hunters].filter(id => VoidCast.find(id)), draw = () => {
      const free = VoidCast.CAST.map(c => c.id).filter(id => !taken.includes(id)), from = free.length ? free : VoidCast.CAST.map(c => c.id), id = from[Math.floor(random() * from.length)];
      taken.push(id);
      return id;
    };
    return { boss: VoidCast.find(boss) ? boss : draw(), hunters: hunters.map(id => VoidCast.find(id) ? id : draw()) };
  }
  // An offline match: one person, and the computer in every other place.
  // `side` is 'boss' or 'hunter'; the person is always the first Hunter.
  function createMatch(game, random = Math.random) {
    const crew = createCrew(game, random);
    let jumpWaiting = false, held = false, last = null;
    const bots = () => game.duel.side === 'boss' ? game.hunters().map((_, slot) => slot) : ['boss', ...game.hunters().map((_, slot) => slot).slice(1)];
    function start(side, setup = { hunters: 2, cast: {} }) {
      jumpWaiting = held = false;
      crew.reset();
      last = setup;
      game.startDuel(setup.hunters, fillCast({ boss: setup.cast.boss, hunters: Array.from({ length: setup.hunters }, (_, i) => setup.cast.hunters?.[i]) }, random));
      game.duel.side = side;
    }
    function step(dt, command) {
      crew.draft(dt, bots());
      if (game.duel.side === 'boss') {
        game.step(dt, VoidInput.simulation(command), game.hunters().map((_, slot) => crew.hunter(slot, dt)));
        return;
      }
      const me = game.player, boss = crew.boss(dt),
        mine = { mx: command.moveX, my: command.moveY, aimAngle: command.aimAngle ?? Math.atan2(command.aim.y - me.y, command.aim.x - me.x),
          attack: command.attackHeld, attackPressed: command.attackPressed || command.attackHeld && !held, jumpPressed: jumpWaiting };
      held = command.attackHeld;
      jumpWaiting = false;
      if (boss.slam) game.practiceBossSlam();
      game.step(dt, boss, game.hunters().map((_, slot) => slot ? crew.hunter(slot, dt) : mine));
    }
    return { start, again: () => start(game.duel.side, last || undefined), step, requestJump() { jumpWaiting = true; return true; }, get active() { return !!game.duel?.side; } };
  }
  return Object.freeze({ create, createCrew, createMatch, fillCast });
})();
