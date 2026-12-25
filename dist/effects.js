'use strict';

// Visual effects only; collision and gameplay hazards are handled elsewhere.
const VoidEffects = Object.freeze({
  create(x, y, r, color, splash = false) {
    return { x, y, r, color, life: splash ? .35 : .5, max: splash ? .35 : .5, ...(splash ? { splash: true } : {}) };
  },
  tick(room, dt) {
    for (const effect of room.effects) effect.life -= dt;
    room.effects = room.effects.filter(effect => effect.life > 0);
  }
});
