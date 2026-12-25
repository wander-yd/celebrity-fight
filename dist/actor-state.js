'use strict';

// ActorState creates plain simulation records; Arena remains their state owner.
const ActorState = Object.freeze({
  player(rules, position) {
    return {
      x: position.x, y: position.y, r: rules.movement.radius,
      hp: rules.health.max, maxhp: rules.health.max, speed: rules.movement.speed,
      jump: 0, jumpCd: 0, inv: rules.health.spawnProtection, attackCd: 0,
      face: 0, jumpOrigin: null
    };
  },
  mob(config, position, id, random, type) {
    return {
      ...config, ...position, id, type,
      maxhp: config.hp, t: random(1, 1.8), face: 0, age: 0,
      slow: 0, mark: 0, stun: 0, broken: 0, flash: 0, charge: 0, vx: 0, vy: 0
    };
  },
  boss(theme, position, id) {
    return {
      id, type: 'boss', name: theme.boss, x: position.x, y: position.y,
      r: 27, hp: theme.hp, maxhp: theme.hp, speed: 30, phase: 0, face: 0,
      age: 0, slow: 0, mark: 0, stun: 0, broken: 0, staggerCd: 0,
      flash: 0, cd: 1.5, cycle: 0, grace: .8, dead: false
    };
  }
});
