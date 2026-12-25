'use strict';

// Projectile and telegraph lifecycle. Arena callbacks remain authoritative for hits.
const VoidProjectile = Object.freeze({
  bullet(origin, angle, speed = 175, radius = 6, kind = 'bullet') {
    return { x: origin.x, y: origin.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: radius, kind, life: 6 };
  },
  hazard(x, y, radius, delay, kind, extra) {
    return { x, y, r: radius, t: delay, max: delay, kind, done: false, life: .4, ...extra };
  },
  tickBullets(arena, dt, distance, bounds) {
    for (const bullet of arena.room.bullets) {
      if (bullet.kind === 'homingPoop' || bullet.seek) {
        const speed = Math.hypot(bullet.vx, bullet.vy),
          prey = arena.nearestHunter(bullet),
          angle = Math.atan2(prey.y - bullet.y, prey.x - bullet.x),
          blend = dt * (bullet.seek ? 1.6 : .7);
        bullet.vx = bullet.vx * (1 - blend) + Math.cos(angle) * speed * blend;
        bullet.vy = bullet.vy * (1 - blend) + Math.sin(angle) * speed * blend;
      }
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (VoidObjects.struck(arena, bullet, VoidObjects.RULES.bulletDamage)) bullet.life = 0;
      const struck = bullet.life > 0 && arena.bodies().find(hunter => distance(bullet, hunter) < bullet.r + hunter.r && hunter.jump <= 0);
      if (struck) {
        arena.hurt(struck);
        if (bullet.kind === 'urine') arena.room.effects.push(VoidEffects.create(bullet.x, bullet.y, 18, '#ffe66b', true));
        bullet.life = 0;
      }
      if (bullet.kind === 'poop' && bullet.life <= 0 && bullet.x > 40 && bullet.x < 920 && bullet.y > 100 && bullet.y < 560)
        arena.room.puddles.push({ x: bullet.x, y: bullet.y, r: 36, life: 3 });
    }
    arena.room.bullets = arena.room.bullets.filter(b => b.life > 0 && b.x > bounds.left && b.x < bounds.right && b.y > bounds.top && b.y < bounds.bottom);
  },
  tickHazards(arena, dt, distance) {
    for (const hazard of arena.room.hazards) {
      // A mine waits, then behaves like any other warned blast.
      if (hazard.mine) {
        const mine = hazard.mine;
        mine.arm -= dt;
        mine.life -= dt;
        if (mine.life <= 0) { hazard.done = true; hazard.life = 0; }
        else if (mine.arm <= 0 && arena.bodies().some(h => h.jump <= 0 && distance(hazard, h) < mine.trigger + h.r)) hazard.mine = null;
        continue;
      }
      hazard.t -= dt;
      if (hazard.t <= 0 && !hazard.done) {
        hazard.done = true;
        arena.effect(hazard.x, hazard.y, hazard.r, hazard.kind === 'poop' ? '#af8c65' : '#ffb17e');
        VoidObjects.blast(arena, hazard.x, hazard.y, hazard.r);
        if (!hazard.ally || hazard.both) for (const hunter of arena.bodies()) if (distance(hazard, hunter) < hazard.r + 14) arena.hurt(hunter);
        for (const target of arena.targets()) if (target.id !== hazard.ownerId && distance(hazard, target) < hazard.r + target.r && (!arena.duel || hazard.ally))
          arena.damage(target, hazard.ally || (target.type === 'boss' ? 5 : 9), 'hazard');
        if (hazard.kind === 'poop') arena.room.puddles.push({ x: hazard.x, y: hazard.y, r: hazard.r, life: 3.5 });
      }
      if (hazard.done) hazard.life -= dt;
    }
    arena.room.hazards = arena.room.hazards.filter(hazard => !hazard.done || hazard.life > 0);
    arena.room.puddles.forEach(puddle => puddle.life -= dt);
    arena.room.puddles = arena.room.puddles.filter(puddle => puddle.life > 0);
  }
});
