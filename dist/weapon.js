'use strict';

// Primary weapon behavior. Controllers only request an attack; this module
// owns the shared melee swing timing and hit resolution for any actor.
const VoidWeapon = (() => {
  function create({ rules: base, dist, angleDiff }) {
    // A chosen politician swings by its own rules; everyone else by the campaign's.
    const rulesOf = origin => VoidCast.find(origin.who)?.hunter.attack || base;
    function beginSwing(arena, origin, target, clone = false) {
      if (arena.room.melee.some(s => s.origin === origin && s.elapsed < rulesOf(origin).cycle)) return false;
      arena.room.melee.push({
        origin,
        face: Math.atan2(target.y - origin.y, target.x - origin.x),
        clone,
        elapsed: 0,
        hit: false
      });
      return true;
    }
    // `aim` is a point, or a function giving each swinging actor its own point.
    function update(arena, dt, aim) {
      for (const swing of arena.room.melee) {
        const rules = rulesOf(swing.origin);
        if (!swing.clone && aim) {
          const at = typeof aim === 'function' ? aim(swing.origin) : aim;
          swing.origin.face = Math.atan2(at.y - swing.origin.y, at.x - swing.origin.x);
          if (swing.elapsed < rules.windup) swing.face = swing.origin.face;
        }
        swing.elapsed += dt;
        if (swing.clone && swing.origin.life <= 0) {
          swing.elapsed = 1;
          continue;
        }
        if (!swing.hit && swing.elapsed >= rules.impact) {
          swing.hit = true;
          const origin = swing.origin, facing = origin.face;
          attack(arena, origin, {
            x: origin.x + Math.cos(swing.face) * 100,
            y: origin.y + Math.sin(swing.face) * 100
          }, swing.clone);
          if (!swing.clone && aim) origin.face = facing;
        }
      }
      arena.room.melee = arena.room.melee.filter(s => s.elapsed < rulesOf(s.origin).cycle);
    }
    function attack(arena, origin, target, clone = false) {
      const face = Math.atan2(target.y - origin.y, target.x - origin.x), room = arena.room, kit = VoidCast.find(origin.who)?.hunter;
      let rules = rulesOf(origin);
      origin.face = face;
      const third = !!kit && (origin.combo = (origin.combo || 0) + 1) % 3 === 0;
      if (kit) arena.special(origin, kit, third, clone);
      if (rules.kind === 'throw') {
        if (!clone && arena.owns(origin, 'bounce')) arena.throwCheck(origin);
        if (!clone) arena.events.push('swing');
        return;
      }
      if (!clone && arena.has('veto')) arena.vetoShots(origin);
      const landslide = arena.has('landslide');
      if (landslide) rules = { ...rules, range: rules.range * VoidUpgrades.RULES.spinReach, arc: Math.PI * 2 };
      if (third && kit.third.kind === 'spin') rules = { ...rules, range: kit.third.range, arc: Math.PI * 2 };
      const ego = !clone && arena.isTrump(origin) && (origin.hat > 0 || origin.size > 0);
      if (ego) rules = { ...rules, range: rules.range * arena.egoReach(origin), damage: rules.damage * arena.hatPower(origin) };
      room.swings.push({
        x: origin.x, y: origin.y, face, r: rules.range,
        life: base.trailDuration, max: base.trailDuration, clone, ...kit || landslide ? { arc: rules.arc } : {}
      });
      let echoUsed = false, struck = 0;
      const inCone = p => dist(origin, p) < rules.range + (p.r || 0) &&
        Math.abs(angleDiff(Math.atan2(p.y - origin.y, p.x - origin.x), face)) <= rules.arc / 2;
      const candidates = arena.targets().filter(e => inCone(e)).sort((a, b) => dist(origin, a) - dist(origin, b));
      for (const enemy of candidates) {
        if (arena.shieldBlocks(enemy, origin)) {
          arena.label(enemy.x, enemy.y - 32, 'BLOCK', '#a3e9f0');
        } else {
          arena.record(enemy, clone ? 'clone' : 'melee');
          arena.damage(enemy, rules.damage, clone ? 'clone' : 'melee');
          struck++;
          if (rules.knock) arena.knock(enemy, origin, rules.knock);
        }
        if (arena.has('bounce') && !echoUsed) {
          arena.echo(enemy, [enemy.id]);
          echoUsed = true;
        }
      }
      VoidObjects.swing(arena, inCone, rules.damage);
      if (struck && !clone) arena.feedEgo(origin, struck);
      if (third && !clone && kit.third.kind === 'toss') arena.toss(origin, kit);
      if (!clone && arena.owns(origin, 'bounce')) arena.throwCheck(origin);
      if (!clone) arena.events.push('swing');
    }
    return Object.freeze({ beginSwing, update, attack });
  }
  return Object.freeze({ create });
})();
