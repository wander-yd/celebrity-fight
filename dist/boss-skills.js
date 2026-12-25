'use strict';

// Boss attack patterns. Arena owns cooldowns, movement, hit resolution and damage.
const VoidBossSkills = Object.freeze({
  // Campaign versions of match skills. Their numbers stay apart, so match balance never changes the campaign.
  CAMPAIGN: Object.freeze({
    rings: { kind: 'double', shots: 6, slow: 105, fast: 165 }, enragedRings: { kind: 'double', shots: 8, slow: 115, fast: 175 },
    mines: { kind: 'mines', count: 2, cap: 6, radius: 58, trigger: 42, fuse: .65, life: 11 },
    seekers: { kind: 'seekers', shots: 2, speed: 145 }, enragedSeekers: { kind: 'seekers', shots: 3, speed: 150 },
    salvo: { kind: 'salvo', count: 6, gap: 84, radius: 50, delay: 1.05, step: .14 }
  }),
  SLAM: VoidCast.find('khamenei').boss.slam,
  // The three skills of a player-controlled Boss. Campaign Bosses use only `fire`.
  beginSlam(arena, boss, rules, target) {
    const face = Math.atan2(target.y - boss.y, target.x - boss.x);
    arena.bossSlam = { kind: rules.kind, phase: 'windup', x: boss.x, y: boss.y, t: rules.windup, windup: rules.windup, r: 0, reach: (rules.reach || rules.distance) * (1 + VoidCast.EGO.boss.reach * (boss.swell || 0)),
      thickness: rules.thickness || 0, face, hits: [], again: arena.bossOwns('quake') };
  },
  tickSlam(arena, dt, distance) {
    const slam = arena.bossSlam, boss = arena.boss, rules = arena.bossKit().slam;
    if (!slam) return;
    if (slam.phase === 'windup') {
      if (boss.dead || boss.stun > 0) {
        arena.bossSlam = null;
        if (!boss.dead) arena.label(boss.x, boss.y - boss.r - 48, 'INTERRUPTED');
        return;
      }
      slam.t -= dt;
      if (slam.t > 0) return;
      slam.phase = 'wave';
      slam.r = slam.kind === 'charge' ? 0 : boss.r;
      arena.events.push('slam');
      return;
    }
    if (boss.dead) { arena.bossSlam = null; return; }
    slam.r += rules.speed * dt;
    let blocked = false;
    if (slam.kind === 'charge') {
      const from = { x: boss.x, y: boss.y };
      VoidObjects.ram(arena, boss);
      arena.push(boss, slam.face, rules.speed * dt);
      blocked = distance(from, boss) < rules.speed * dt * .3;
    }
    // Once per Hunter.
    arena.hunters().forEach((hunter, slot) => {
      if (slam.hits.includes(slot) || hunter.hp <= 0 || hunter.jump > 0) return;
      const reached = slam.kind === 'charge' ? distance(boss, hunter) < boss.r + hunter.r + 4 : Math.abs(distance(slam, hunter) - slam.r) < hunter.r + rules.thickness;
      if (!reached) return;
      slam.hits.push(slot);
      const hearts = hunter.hp;
      arena.hurt(hunter);
      if (boss.who === 'trump' && hunter.hp < hearts && arena.duel) {
        arena.push(hunter, Math.atan2(hunter.y - slam.y, hunter.x - slam.x), VoidCast.EGO.boss.shove);
        arena.label(hunter.x, hunter.y - 66, "YOU'RE FIRED", '#ff8a7a');
      }
    });
    if (slam.r < slam.reach && !blocked) return;
    if (blocked) VoidObjects.crash(arena, boss, slam.face);
    if (arena.bossOwns('mines') && !slam.again) for (let i = 0; i < 4; i++) {
      const a = slam.face + Math.PI / 4 + i * Math.PI / 2;
      arena.hazard(boss.x + Math.cos(a) * 105, boss.y + Math.sin(a) * 105, 46, .9, 'blast', { ownerId: boss.id });
    }
    if (rules.puddle) arena.room.puddles.push({ x: slam.x, y: slam.y, r: rules.puddle, life: 3.5 });
    if (!slam.again) { arena.bossSlam = null; return; }
    // The second charge gets a new, shorter warning because it changes direction.
    if (slam.kind === 'charge') this.beginSlam(arena, boss, rules, arena.nearestHunter(boss));
    else Object.assign(slam, { r: boss.r, hits: [] });
    Object.assign(arena.bossSlam, { again: false, ...slam.kind === 'charge' ? { t: .35, windup: .35 } : {} });
    arena.events.push('slam');
  },
  // Aimed skills split between two Hunters, so a second one is never ignored.
  nearestTwo(arena, boss) {
    const far = h => Math.hypot(h.x - boss.x, h.y - boss.y);
    return arena.bodies().slice().sort((a, b) => far(a) - far(b)).slice(0, 2);
  },
  volley(arena, boss, rules, target) {
    const more = arena.bossOwns('spray') ? 1.3 : 1, aim = Math.atan2(target.y - boss.y, target.x - boss.x);
    if (rules.kind === 'ring') return this.practiceVolley(arena, boss);
    if (rules.kind === 'burst') {
      // A tight stream: the shots leave together at slightly different speeds.
      const count = Math.round(rules.shots * more);
      for (const prey of this.nearestTwo(arena, boss)) {
        const at = Math.atan2(prey.y - boss.y, prey.x - boss.x);
        for (let i = 0; i < count; i++) arena.bullet(boss, at + (i % 3 - 1) * .13, rules.speed - Math.floor(i / 3) * 55, 6);
      }
      return;
    }
    if (rules.kind === 'double') {
      const count = Math.round(rules.shots * more);
      for (let i = 0; i < count * 2; i++) arena.bullet(boss, aim + i * Math.PI / count, i % 2 ? rules.fast : rules.slow);
      return;
    }
    if (rules.kind === 'seekers') {
      const count = Math.round(rules.shots * more);
      for (let i = 0; i < count; i++) Object.assign(arena.bullet(boss, aim + (i - (count - 1) / 2) * .7, rules.speed, 8), { seek: true, life: 3.2 });
      return;
    }
    const count = Math.round(rules.shots * more);
    for (let i = 0; i < count; i++) arena.bullet(boss, aim + (i - (count - 1) / 2) * rules.spread, rules.speed, 8, 'urine');
    if (rules.kind === 'dirty') arena.bullet(boss, aim, 115, 11, 'homingPoop');
  },
  strike(arena, boss, rules, target) {
    const extra = arena.bossOwns('barrage'), others = arena.bodies().filter(h => h !== target), at = { ownerId: boss.id },
      near = (from, far) => { const a = arena.rand(0, Math.PI * 2); return { x: from.x + Math.cos(a) * far, y: from.y + Math.sin(a) * far }; };
    if (rules.kind === 'missile') {
      const marks = (extra ? [target, ...others] : this.nearestTwo(arena, boss)).map(h => ({ x: h.x, y: h.y }));
      while (extra && marks.length < 3) marks.push(near(target, 100));
      for (const mark of marks) this.practiceStrike(arena, boss, mark);
    } else if (rules.kind === 'mess') {
      const marks = [target, ...others].map(h => ({ x: h.x, y: h.y }));
      while (marks.length < rules.count + (extra ? 2 : 0)) marks.push(near(target, 95));
      for (const mark of marks) arena.hazard(mark.x, mark.y, rules.radius, rules.delay, 'poop', at);
    } else if (rules.kind === 'wall') {
      const line = (mark, face) => {
        for (let i = 0; i < rules.count; i++) {
          const off = (i - (rules.count - 1) / 2) * rules.gap, x = mark.x + Math.cos(face) * off, y = mark.y + Math.sin(face) * off;
          if (arena.onFloor(x, y)) arena.hazard(x, y, rules.radius, rules.delay, 'blast', at);
        }
      };
      const face = Math.atan2(target.y - boss.y, target.x - boss.x) + Math.PI / 2;
      line(target, face);
      if (extra) line(others[0] || target, face + Math.PI / 2);
    } else if (rules.kind === 'guards') {
      if (rules.wall) {
        // Splits the target from the nearest teammate, or cuts off a lone Hunter's way out.
        const mate = others.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0],
          split = mate && Math.hypot(mate.x - target.x, mate.y - target.y) > 90, a = split ? Math.atan2(mate.y - target.y, mate.x - target.x) : Math.atan2(target.y - boss.y, target.x - boss.x),
          far = split ? Math.hypot(mate.x - target.x, mate.y - target.y) / 2 : 70, across = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a));
        VoidObjects.raise(arena, target.x + Math.cos(a) * far, target.y + Math.sin(a) * far, across);
        if (extra) VoidObjects.raise(arena, target.x - Math.cos(a) * 70, target.y - Math.sin(a) * 70, across);
      }
      const room = rules.cap + (extra ? 1 : 0) - arena.room.mobs.length;
      for (let i = 0; i < Math.min(room, rules.count + (extra ? 1 : 0)); i++) arena.callGuard(near(boss, 45));
    } else if (rules.kind === 'mines') {
      const count = rules.count + (extra ? 2 : 0), laid = arena.room.hazards.filter(h => h.mine);
      for (const old of laid.slice(0, Math.max(0, laid.length + count - rules.cap))) old.life = old.mine.life = 0;
      for (let i = 0; i < count; i++) {
        const mark = i === 0 ? { x: boss.x, y: boss.y } : near(target, 90 + arena.rand(0, 70));
        arena.hazard(mark.x, mark.y, rules.radius, rules.fuse, 'mine', { ...at, mine: { arm: .7, life: rules.life, trigger: rules.trigger } });
      }
    } else if (rules.kind === 'salvo') {
      const line = face => {
        for (let i = 0; i < rules.count; i++) {
          const x = boss.x + Math.cos(face) * rules.gap * (i + 1), y = boss.y + Math.sin(face) * rules.gap * (i + 1);
          if (arena.onFloor(x, y)) arena.hazard(x, y, rules.radius, rules.delay + i * rules.step, 'missile', at);
        }
      };
      for (const prey of [target, ...extra ? others : []]) line(Math.atan2(prey.y - boss.y, prey.x - boss.x));
      if (extra && !others.length) line(Math.atan2(target.y - boss.y, target.x - boss.x) + Math.PI / 2);
    }
    if (arena.bossOwns('agents') && arena.room.mobs.length < 5) arena.callGuard(near(boss, 45));
  },
  // These two chapter-three moves are also exposed separately in Debug's
  // Boss Practice. `fire` composes them in the same order for normal AI play.
  practiceVolley(arena, boss) {
    const enraged = boss.hp < boss.maxhp * .5,
      count = Math.round((enraged ? 14 : 10) * (arena.bossOwns('spray') ? 1.3 : 1));
    for (let i = 0; i < count; i++) arena.bullet(boss, i * Math.PI * 2 / count + boss.age * .5, 155);
  },
  practiceStrike(arena, boss, target) {
    arena.hazard(target.x, target.y, 60, 1.45, 'missile', { ownerId: boss.id });
  },
  fire(arena, boss, chapter, aim, enraged) {
    if (chapter === 1) {
      for (let i = -2; i <= 2; i++) arena.bullet(boss, aim + i * .28, 135, 8, 'urine');
      arena.bullet(boss, aim, 105, 11, 'homingPoop');
      boss.cd = enraged ? 1 : 1.5;
    } else if (chapter === 2) {
      for (let i = 0; i < 12; i++) arena.bullet(boss, i * Math.PI / 6 + boss.age * .42, 150, 6);
      for (let i = -1; i <= 1; i++) arena.bullet(boss, aim + i * .12, 230);
      boss.cd = enraged ? .9 : 1.3;
    } else if (chapter === 3) {
      this.practiceVolley(arena, boss);
      this.practiceStrike(arena, boss, arena.player);
      boss.cd = enraged ? 1 : 1.5;
    } else if (chapter === 4) {
      // Two rings at two speeds; mines on every second turn.
      this.volley(arena, boss, enraged ? this.CAMPAIGN.enragedRings : this.CAMPAIGN.rings, arena.player);
      if (boss.cycle++ % 2 === 0) this.strike(arena, boss, this.CAMPAIGN.mines, arena.player);
      boss.cd = enraged ? 1.3 : 1.7;
    } else {
      // A fan and following shots; a line of missiles, then one on the player, in turns.
      for (let i = enraged ? -3 : -2; i <= (enraged ? 3 : 2); i++) arena.bullet(boss, aim + i * .3, 185);
      this.volley(arena, boss, enraged ? this.CAMPAIGN.enragedSeekers : this.CAMPAIGN.seekers, arena.player);
      if (boss.cycle++ % 2 === 0) this.strike(arena, boss, this.CAMPAIGN.salvo, arena.player);
      // The line starts away from him, so standing close needs its own answer.
      else this.practiceStrike(arena, boss, arena.player);
      boss.cd = enraged ? 1 : 1.4;
    }
  },
  // Levels four and five: what a Boss does once when it passes 68% and 35% health.
  escalate(arena, boss, chapter, phase) {
    const count = 3 + phase;
    if (chapter === 4) {
      arena.say('WINTER CAME EARLY.', 3);
      const { radius, trigger, fuse, life } = this.CAMPAIGN.mines;
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count, x = arena.player.x + Math.cos(a) * 135, y = arena.player.y + Math.sin(a) * 135;
        if (arena.onFloor(x, y)) arena.hazard(x, y, radius, fuse, 'mine', { ownerId: boss.id, mine: { arm: .7, life, trigger } });
      }
    } else {
      arena.say('THE PARADE NEVER ENDS.', 3);
      const face = Math.atan2(arena.player.y - boss.y, arena.player.x - boss.x);
      for (let i = 0; i < count; i++) {
        const a = face + i * Math.PI * 2 / count;
        this.strike(arena, boss, this.CAMPAIGN.salvo, { x: boss.x + Math.cos(a) * 100, y: boss.y + Math.sin(a) * 100 });
      }
    }
  }
});
