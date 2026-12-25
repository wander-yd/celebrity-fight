'use strict';

// Boss attack patterns. Arena owns cooldowns, movement, hit resolution and damage.
const VoidBossSkills = Object.freeze({
  SLAM: Object.freeze({ windup: .55, cooldown: 4.5, reach: 190, speed: 300, thickness: 8 }),
  // Player-controlled Boss only; no campaign Boss uses it.
  tickSlam(arena, dt, distance) {
    const slam = arena.bossSlam, boss = arena.boss, rules = this.SLAM;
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
      slam.r = boss.r;
      arena.events.push('slam');
      return;
    }
    slam.r += rules.speed * dt;
    // Once per Hunter.
    arena.hunters().forEach((hunter, slot) => {
      if (slam.hits.includes(slot) || hunter.hp <= 0 || hunter.jump > 0 || Math.abs(distance(slam, hunter) - slam.r) >= hunter.r + rules.thickness) return;
      slam.hits.push(slot);
      arena.hurt(hunter);
    });
    if (slam.r < rules.reach) return;
    if (!slam.again) { arena.bossSlam = null; return; }
    Object.assign(slam, { again: false, r: boss.r, hits: [] });
    arena.events.push('slam');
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
    } else {
      this.practiceVolley(arena, boss);
      this.practiceStrike(arena, boss, arena.player);
      boss.cd = enraged ? 1 : 1.5;
    }
  }
});
