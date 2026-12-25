'use strict';

// Arena pickups own collection rules. Upgrade drafts remain a separate system.
const VoidPickup = Object.freeze({
  collect(arena, { distance, heal, onCollect }) {
    const pickup = arena.room.pickup;
    if (!pickup || pickup.used || distance(arena.player, pickup) > arena.player.r + pickup.r) return false;
    pickup.used = true;
    arena.player.hp = Math.min(arena.player.maxhp, arena.player.hp + heal);
    arena.effect(pickup.x, pickup.y, 80, '#f9dc8b');
    onCollect();
    return true;
  }
});
