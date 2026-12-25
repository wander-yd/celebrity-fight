'use strict';

// Pure simulation: no DOM, network, timers or browser-specific dependencies.
(() => {
  const W = 728,
    H = 728,
    TAU = Math.PI * 2;
  // Square playable area: within 0.1% of the previous 904×494 interior.
  const ARENA = Object.freeze({
    left: 30,
    top: 30,
    right: 698,
    bottom: 698,
    size: 668,
    centerX: 364,
    centerY: 364
  });
  const CONVEYORS = Object.freeze([Object.freeze({
    y: 130,
    height: 48,
    direction: 1
  }), Object.freeze({
    y: 550,
    height: 48,
    direction: -1
  })]);
  // Shared numeric player rules: the simulation, renderer and Player Codex all read these.
  const PLAYER_ABILITIES = Object.freeze({
    health: Object.freeze({
      max: 6,
      damagePerHit: 1,
      hurtProtection: 1.3,
      spawnProtection: 1.5,
      bossEntryProtection: 2,
      supplyHeal: 2
    }),
    movement: Object.freeze({
      speed: 220,
      radius: 14
    }),
    melee: Object.freeze({
      damage: 4,
      range: 94,
      arc: Math.PI * 2 / 3,
      cycle: .42,
      windup: .12,
      impact: .20,
      trailDuration: .18
    }),
    jump: Object.freeze({
      duration: .58,
      cooldown: 1.5,
      speedMultiplier: 1.65
    }),
    landing: Object.freeze({
      damage: 4,
      radius: 65,
      stun: 1.5,
      shieldBreak: 3,
      protection: .3,
      bossStagger: .45,
      bossResistance: 2
    }),
    landingZone: Object.freeze({
      radius: 90,
      duration: 2,
      normalMoveMultiplier: .6,
      normalAttackIntervalMultiplier: 1.3,
      bossMoveMultiplier: .8,
      linger: 1
    }),
    items: Object.freeze({
      cloneDuration: 3,
      pullRadius: 90,
      pullDuration: .6,
      pullSpeed: 80,
      bossPullSpeed: 40,
      settleRadius: 90,
      settleDuration: 2,
      settleBase: 2,
      settlePerHit: .5,
      settleBonusCap: 8,
      markDuration: 2
    })
  });
  // Numbers that apply only in a match against a player-controlled Boss.
  const MATCH = Object.freeze({
    // Boss health by Hunter count, and what each finished draft adds to it: two
    // Hunters gain two upgrades a round and the Boss only one. Set from computer-only matches.
    bossHealth: Object.freeze([0, .7, 1.6]), bossGrowth: Object.freeze([0, .08, .45]),
    roundEnd: 2.4, reveal: 4, draftTime: 30,
    checkDamage: 1, markDuration: 3, markBonus: 1.5, slowMove: .6, pullSpeed: 220,
    hasteSpeed: 1.25, drain: 8
  });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const THEMES = [{
    name: 'BIDEN',
    boss: 'BIDEN',
    subtitle: 'THE DIRTY CAMPAIGN',
    floor: '#26303d',
    grid: '#354152',
    accent: '#96c9ff',
    hp: 105
  }, {
    name: 'xijinping',
    boss: 'xijinping',
    subtitle: 'THE TRADE WAR',
    floor: '#303227',
    grid: '#444735',
    accent: '#f2cf76',
    hp: 155
  }, {
    name: 'MOJTABA KHAMENEI',
    boss: 'MOJTABA KHAMENEI',
    subtitle: 'THE ESCALATION MACHINE',
    floor: '#352b34',
    grid: '#493946',
    accent: '#f4a487',
    hp: 190
  }];
  const WAVES = [{
    count: 15,
    interval: 1.15 - .12,
    roster: ['chaser', 'shooter', 'charger', 'shield']
  }, {
    count: 21,
    interval: 1.15 - .24,
    roster: ['charger', 'turret', 'shield', 'shooter', 'splitter', 'chaser']
  }, {
    count: 24,
    interval: 1.15 - .36,
    roster: ['shooter', 'turret', 'charger', 'splitter', 'shield', 'chaser']
  }];
  const TYPES = {
    chaser: {
      hp: 3,
      r: 16,
      speed: 90,
      color: '#bedc75'
    },
    charger: {
      hp: 6,
      r: 20,
      speed: 48,
      color: '#f29e76'
    },
    shooter: {
      hp: 4,
      r: 17,
      speed: 65,
      color: '#df9bce'
    },
    turret: {
      hp: 5,
      r: 19,
      speed: 0,
      color: '#c6b2f7'
    },
    shield: {
      hp: 7,
      r: 21,
      speed: 67,
      color: '#83cbd3'
    },
    splitter: {
      hp: 5,
      r: 21,
      speed: 72,
      color: '#efa9aa'
    },
    mini: {
      hp: 1,
      r: 10,
      speed: 145,
      color: '#f7c6b9'
    }
  };
  const UPGRADES = [{
    id: 'pull',
    name: 'Seizure Order',
    en: 'Seizure Order',
    icon: '◎',
    desc: 'Landing briefly pulls nearby enemies toward the impact point. Works on its own.'
  }, {
    id: 'settle',
    name: 'Final Settlement',
    en: 'Final Settlement',
    icon: '◷',
    get desc() {
      const a = PLAYER_ABILITIES.items;
      return `Landing leaves a ${a.settleDuration}-second settlement circle. Melee, echo and clone hits inside build its expiry blast: ${a.settleBase} to ${a.settleBase + a.settleBonusCap} damage.`;
    }
  }, {
    id: 'bounce',
    name: 'Bouncing Checks',
    en: 'Bouncing Checks',
    icon: '↝',
    desc: 'Melee hits and shield blocks launch an echo toward another nearby enemy.'
  }, {
    id: 'clone',
    name: 'Crossfire',
    en: 'Crossfire',
    icon: '♊',
    get desc() {
      return `Jumping leaves a clone for ${PLAYER_ABILITIES.items.cloneDuration} seconds. It swings toward your aim.`;
    }
  }, {
    id: 'landing',
    name: 'Landing Clause',
    en: 'Landing Clause',
    icon: '↓',
    get desc() {
      return `Landing leaves a ${PLAYER_ABILITIES.landingZone.duration}-second slowing zone. With Default Cascade, enemies entering it also get marked.`;
    }
  }, {
    id: 'chain',
    name: 'Default Cascade',
    en: 'Default Cascade',
    icon: '✴',
    get desc() {
      return `Landing marks enemies hit for ${PLAYER_ABILITIES.items.markDuration} seconds. Marked deaths release shards, including landing kills. Shard kills never trigger more shards.`;
    }
  }];
  const PAIRS = {
    pull: {
      settle: 'Group enemies, swing, then collect the settlement.',
      bounce: 'Pull enemies into echo range.',
      landing: 'Pull enemies into your lingering slow zone.',
      chain: 'Grouped enemies catch more death shards.'
    },
    settle: {
      bounce: 'Echoes build settlement damage on more targets.',
      clone: 'Clone hits also build settlement damage.'
    },
    bounce: {
      clone: 'Clone swings also launch echoes.',
      chain: 'Echoes soften the crowd; shards finish it.'
    },
    clone: {
      chain: 'Clone kills on marked enemies trigger shards.'
    },
    landing: {
      chain: 'Your slowing zone marks enemies that enter it.'
    }
  };
  const synergy = (a, b) => PAIRS[a]?.[b] || PAIRS[b]?.[a] || '';
  function free(room, x, y, r = 14) {
    return x >= ARENA.left + r && x <= ARENA.right - r && y >= ARENA.top + r && y <= ARENA.bottom - r;
  }
  function moveBody(room, p, dx, dy) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 5));
    for (let i = 0; i < n; i++) {
      const x = clamp(p.x + dx / n, ARENA.left + p.r, ARENA.right - p.r),
        y = clamp(p.y + dy / n, ARENA.top + p.r, ARENA.bottom - p.r);
      if (free(room, x, p.y, p.r)) p.x = x;
      if (free(room, p.x, y, p.r)) p.y = y;
    }
  }
  function nearestFree(room, x, y, r = 14) {
    return {
      x: clamp(x, ARENA.left + r, ARENA.right - r),
      y: clamp(y, ARENA.top + r, ARENA.bottom - r)
    };
  }
  function steer(room, p, target, speed, dt) {
    const d = dist(p, target);
    if (d < 2) return;
    moveBody(room, p, (target.x - p.x) / d * Math.min(d, speed * dt), (target.y - p.y) / d * Math.min(d, speed * dt));
  }
  class Arena {
    constructor(random = Math.random) {
      this.random = random;
      this.weapon = VoidWeapon.create({ rules: PLAYER_ABILITIES.melee, dist, angleDiff });
      this.uid = 0;
      this.taught = false;
      this.newRun();
      this.mode = 'menu';
    }
    rand(a, b) {
      return a + this.random() * (b - a);
    }
    has(id) {
      return this.items.includes(id);
    }
    get room() {
      return this.arena;
    }
    get theme() {
      return THEMES[this.chapter - 1];
    }
    // The second Hunter exists only in a 1-against-2 match.
    hunters() {
      return this.partner ? [this.player, this.partner] : [this.player];
    }
    // Hunters that attacks can reach.
    bodies() {
      return this.partner ? this.hunters().filter(h => h.hp > 0) : [this.player];
    }
    nearestHunter(from) {
      return this.bodies().sort((a, b) => dist(a, from) - dist(b, from))[0] || this.player;
    }
    // The Hunter rules act on `player`. Run them for the second Hunter by trading places.
    asPartner(run) {
      const trade = () => {
        [this.player, this.partner] = [this.partner, this.player];
        [this.practiceHunterAttackQueued, this.partnerAttackQueued] = [this.partnerAttackQueued, this.practiceHunterAttackQueued];
      };
      trade();
      try { return run(); } finally { trade(); }
    }
    owns(actor, id) {
      return !!actor?.items?.includes(id);
    }
    bossOwns(id) {
      return !!this.duel?.bossItems.includes(id);
    }
    targets() {
      return this.room.mobs.filter(e => e.hp > 0).concat(this.boss && !this.boss.dead ? [this.boss] : []);
    }
    zones() {
      return this.room.fields;
    }
    say(text, seconds = 3) {
      this.message = text;
      this.messageTime = seconds;
    }
    effect(x, y, r, color = '#d9fb76') {
      this.room.effects.push(VoidEffects.create(x, y, r, color));
    }
    label(x, y, text, color = '#d9fb76') {
      this.room.labels.push({
        x,
        y,
        text,
        color,
        life: 1.2
      });
    }
    newRun() {
      this.mode = 'play';
      this.chapter = 1;
      this.score = 0;
      this.time = 0;
      this.items = [];
      this.debugInvincible = false;
      this.practiceCooldowns = null;
      this.practiceHunterRespawn = 0;
      this.practiceHunterAttackQueued = false;
      this.practiceResetTimer = 0;
      this.duel = null;
      this.partner = null;
      this.partnerAttackQueued = false;
      this.draft = null;
      this.bossSlam = null;
      this.player = ActorState.player(PLAYER_ABILITIES, { x: 80, y: 336 });
      this.offer = [];
      this.events = [];
      this.setupChapter();
    }
    makeArena() {
      const room = {
        name: 'ARENA',
        mobs: [],
        shots: [],
        bullets: [],
        hazards: [],
        puddles: [],
        fields: [],
        clones: [],
        effects: [],
        labels: [],
        swings: [],
        melee: [],
        pickup: null
      };
      return room;
    }
    setupChapter() {
      this.pausedFrom = null;
      this.landingContacts = new Map();
      this.arena = this.makeArena();
      this.boss = null;
      this.waveTotal = WAVES[this.chapter - 1].count;
      this.spawned = 0;
      this.spawnTimer = 1;
      const p = nearestFree(this.room, ARENA.centerX, ARENA.centerY + 55, this.player.r);
      Object.assign(this.player, p);
      this.player.jump = 0;
      this.player.jumpOrigin = null;
      this.player.jumpCd = 0;
      this.player.attackCd = 0;
      this.player.inv = PLAYER_ABILITIES.health.spawnProtection;
      this.say(`ARENA ${this.chapter} / ${this.theme.name}`, 3);
    }
    spawnMob(type, room = this.room, position) {
      const cfg = TYPES[type];
      let point = position;
      for (let tries = 0; !point && tries < 80; tries++) {
        const edge = Math.floor(this.rand(0, 4)),
          raw = {
            x: edge === 0 ? ARENA.left + 20 : edge === 1 ? ARENA.right - 20 : this.rand(ARENA.left + 32, ARENA.right - 32),
            y: edge === 2 ? ARENA.top + 20 : edge === 3 ? ARENA.bottom - 20 : this.rand(ARENA.top + 32, ARENA.bottom - 32)
          },
          p = nearestFree(room, clamp(raw.x, ARENA.left + 1 + cfg.r, ARENA.right - 1 - cfg.r), clamp(raw.y, ARENA.top + 1 + cfg.r, ARENA.bottom - 1 - cfg.r), cfg.r + 1);
        if (free(room, p.x, p.y, cfg.r) && dist(p, this.player) > 170) point = p;
      }
      point = nearestFree(room, point?.x ?? ARENA.right - 60, point?.y ?? ARENA.centerY, cfg.r + 1);
      const e = ActorState.mob(cfg, point, this.uid++, (min, max) => this.rand(min, max), type);
      room.mobs.push(e);
      return e;
    }
    createBoss() {
      this.boss = ActorState.boss(this.theme, { x: ARENA.centerX, y: ARENA.top + 110 }, this.uid++);
      this.room.bullets = [];
      this.room.hazards = [];
      this.room.puddles = [];
      this.player.inv = Math.max(this.player.inv, PLAYER_ABILITIES.health.bossEntryProtection);
      this.say(`${this.theme.boss} / THE CHASE BEGINS`, 3);
    }
    remaining() {
      return this.room.mobs.filter(e => e.hp > 0).length;
    }
    beginReward() {
      this.landingContacts.clear();
      const pos = nearestFree(this.room, clamp(this.boss.x, ARENA.left + 70, ARENA.right - 70), clamp(this.boss.y, ARENA.top + 70, ARENA.bottom - 70), 22);
      this.room.pickup = {
        ...pos,
        r: 22,
        used: false
      };
      for (const key of ['bullets', 'shots', 'hazards', 'puddles', 'fields', 'clones', 'melee', 'swings']) this.room[key] = [];
      this.player.jump = 0;
      this.mode = 'reward';
      this.say('ARENA CLEAR / WALK INTO THE HEALTH KIT', 4);
    }
    collectSupply() {
      if (this.mode !== 'reward') return false;
      return VoidPickup.collect(this, {
        distance: dist,
        heal: PLAYER_ABILITIES.health.supplyHeal,
        onCollect: () => {
          this.mode = 'upgrade';
          this.makeOffer();
        }
      });
    }
    prompt() {
      return this.mode === 'reward' ? `Walk into the health kit: +${PLAYER_ABILITIES.health.supplyHeal} hearts, then choose an upgrade.` : '';
    }
    updateReward(dt, input) {
      this.time += dt;
      this.messageTime = Math.max(0, this.messageTime - dt);
      const mx = input.mx || 0,
        my = input.my || 0,
        n = Math.max(1, Math.hypot(mx, my));
      moveBody(this.room, this.player, mx / n * this.player.speed * dt, my / n * this.player.speed * dt);
      this.applyConveyor(this.player, dt);
      this.animate(dt);
      this.collectSupply();
    }
    jump() {
      if (!['play', 'tutorial', 'bossPractice'].includes(this.mode) || this.player.jumpCd > 0) return false;
      if (this.mode === 'play' && this.has('clone')) this.room.clones.push({
        x: this.player.x,
        y: this.player.y,
        r: PLAYER_ABILITIES.movement.radius,
        life: PLAYER_ABILITIES.items.cloneDuration,
        t: 0,
        face: this.player.face
      });
      this.player.jumpOrigin = {
        x: this.player.x,
        y: this.player.y
      };
      this.player.jump = PLAYER_ABILITIES.jump.duration;
      this.player.jumpCd = PLAYER_ABILITIES.jump.cooldown;
      this.events.push('jump');
      return true;
    }
    hurt(hunter = this.player) {
      if (this.debugInvincible || !['play', 'bossPractice'].includes(this.mode) || hunter.inv > 0 || hunter.jump > 0) return;
      hunter.hp -= PLAYER_ABILITIES.health.damagePerHit;
      hunter.inv = PLAYER_ABILITIES.health.hurtProtection;
      this.effect(hunter.x, hunter.y, 40, '#ff876f');
      this.events.push('hurt');
      if (this.bossOwns('drain') && !this.boss.dead) {
        this.boss.hp = Math.min(this.boss.maxhp, this.boss.hp + MATCH.drain);
        this.label(this.boss.x, this.boss.y - 70, '+' + MATCH.drain, '#ff9db4');
      }
      if (hunter.hp <= 0) {
        if (this.mode === 'bossPractice') {
          this.practiceHunterRespawn = 1.1;
          return;
        }
        this.landingContacts.clear();
        this.mode = 'dead';
      }
    }
    damage(e, n, source = 'hit') {
      if (e.hp <= 0) return;
      if (e.type === 'boss') {
        if (e.grace > 0) return;
        if (this.duel && e.mark > 0) n *= MATCH.markBonus;
        e.hp -= n;
        e.flash = .12;
        const phase = e.hp < e.maxhp * .35 ? 2 : e.hp < e.maxhp * .68 ? 1 : 0;
        if (e.hp > 0 && phase > e.phase) {
          e.phase = phase;
          if (this.chapter === 3 && this.mode !== 'bossPractice') {
            this.say('MISSION ACCOMPLISHED… AGAIN.', 3);
            for (let i = 0; i < 3 + phase; i++) this.hazard(this.rand(90, 870), this.rand(130, 520), 70, 2.2, 'missile', {
              ownerId: e.id
            });
          }
          this.events.push('phase');
        }
        if (e.hp <= 0) {
          e.hp = 0;
          e.dead = true;
          this.landingContacts.delete(e.id);
          this.score += 1000;
          if (!this.duel) this.say(`BOSS DOWN / ENEMIES LEFT: ${this.remaining()}`, 4);
          this.effect(e.x, e.y, 120, '#ffde9e');
          if (this.has('chain') && e.mark > 0 && source !== 'shard') this.fragments(e);
          this.events.push('bossdead');
        }
        return;
      }
      if (this.mode === 'tutorial' && e.training) {
        if (source === 'landing') n = Math.min(n, Math.max(0, e.hp - 1));else if (e.broken <= 0) return;
      }
      e.hp -= n;
      e.flash = .1;
      if (this.mode === 'tutorial' && e.training && e.broken > 0 && source === 'melee') {
        this.taught = true;
        this.lessonTimer = 1.1;
        this.mode = 'tutorialSuccess';
      }
      if (e.hp <= 0) e.noChain = source === 'shard';
    }
    shieldBlocks(e, origin) {
      return e.type === 'shield' && e.broken <= 0 && e.stun <= 0 && Math.cos(Math.atan2(origin.y - e.y, origin.x - e.x) - e.face) > .25;
    }
    record(e, kind) {
      if (kind === 'shard') return;
      for (const z of this.zones()) if (z.kind === 'settle' && dist(z, e) < z.r + e.r) z.hits[e.id] = (z.hits[e.id] || 0) + 1;
    }
    land() {
      const p = this.player,
        a = PLAYER_ABILITIES,
        has = id => this.mode === 'play' ? this.has(id) : this.owns(p, id);
      p.inv = Math.max(p.inv, a.landing.protection);
      if (this.mode === 'play' || this.duel) {
        for (const [item, kind, r, duration] of [['pull', 'pull', a.items.pullRadius, a.items.pullDuration], ['settle', 'settle', a.items.settleRadius, a.items.settleDuration], ['landing', 'slow', a.landingZone.radius, a.landingZone.duration]]) if (has(item)) this.zones().push({
          id: this.uid++,
          kind,
          x: p.x,
          y: p.y,
          r,
          life: duration,
          max: duration,
          hits: {}
        });
      }
      this.effect(p.x, p.y, a.landing.radius);
      let hit = false;
      for (const e of this.targets()) if (dist(e, p) < a.landing.radius + e.r) {
        hit = true;
        if (['play', 'bossPractice'].includes(this.mode) && has('chain')) e.mark = this.duel ? MATCH.markDuration : a.items.markDuration;
        if (e.type === 'boss') {
          if (e.staggerCd <= 0 && !this.bossOwns('armor')) {
            e.stun = a.landing.bossStagger;
            e.staggerCd = a.landing.bossResistance;
          }
        } else {
          e.stun = a.landing.stun;
          e.broken = a.landing.shieldBreak;
        }
        this.damage(e, a.landing.damage, 'landing');
        // Only bodies overlapping this impact get an exit window. Never refresh
        // an existing window just because another landing happens nearby.
        if (e.hp > 0 && dist(e, p) < p.r + e.r && !this.landingContacts.has(e.id)) {
          this.landingContacts.set(e.id, { remaining: .3 });
        }
        this.label(e.x, e.y - e.r - 30, e.type === 'shield' ? `SHIELD BROKEN: ${a.landing.shieldBreak}s` : e.type === 'boss' ? this.bossOwns('armor') ? 'IMMUNE' : 'BOSS STAGGERED' : 'STUNNED');
      }
      if (!hit) this.label(p.x, p.y - 35, 'LANDING PULSE');
      p.jumpOrigin = null;
      return hit;
    }
    updateLandingContacts(dt) {
      if (!this.landingContacts.size) return;
      const targets = new Map(this.targets().map(e => [e.id, e]));
      for (const [id, contact] of this.landingContacts) {
        const e = targets.get(id);
        if (!e || dist(this.player, e) >= this.player.r + e.r) {
          this.landingContacts.delete(id);
          continue;
        }
        // Called before stun timers tick: charge only the portion after recovery.
        contact.remaining -= Math.max(0, dt - Math.max(0, e.stun));
        if (contact.remaining <= 0) this.landingContacts.delete(id);
      }
    }
    hurtByContact(e) {
      if (dist(e, this.player) >= e.r + this.player.r) {
        this.landingContacts.delete(e.id);
        return;
      }
      if (e.hp <= 0 || e.dead || e.stun > 0 || this.landingContacts.has(e.id)) return;
      this.hurt();
    }
    echo(source, visited, kind = 'echo') {
      const candidates = this.targets().filter(e => !visited.includes(e.id) && dist(source, e) < 260).sort((a, b) => dist(source, a) - dist(source, b));
      if (!candidates.length) return;
      const target = candidates[0],
        a = Math.atan2(target.y - source.y, target.x - source.x);
      this.room.shots.push({
        x: source.x + Math.cos(a) * (source.r + 7),
        y: source.y + Math.sin(a) * (source.r + 7),
        vx: Math.cos(a) * 470,
        vy: Math.sin(a) * 470,
        r: 6,
        life: .65,
        damage: 2,
        kind,
        bounce: 0,
        pierce: 1,
        visited: [...visited]
      });
    }
    beginSwing(origin, target, clone = false) {
      return this.weapon.beginSwing(this, origin, target, clone);
    }
    updateMelee(dt, aim) {
      return this.weapon.update(this, dt, aim);
    }
    // Bouncing Checks in a match: a swing that also reaches further out.
    throwCheck(origin) {
      this.room.shots.push({
        x: origin.x + Math.cos(origin.face) * 30, y: origin.y + Math.sin(origin.face) * 30,
        vx: Math.cos(origin.face) * 470, vy: Math.sin(origin.face) * 470,
        r: 6, life: .6, damage: MATCH.checkDamage, kind: 'echo', bounce: 0, pierce: 1, visited: []
      });
    }
    attack(origin, target, clone = false) {
      return this.weapon.attack(this, origin, target, clone);
    }
    hazard(x, y, r, delay, kind = 'blast', extra = {}) {
      // A player's strikes reach the whole floor; the campaign keeps its old limits.
      const [left, right, top, bottom] = this.mode === 'bossPractice' ? [ARENA.left, ARENA.right, ARENA.top, ARENA.bottom] : [70, 890, 125, 525];
      this.room.hazards.push(VoidProjectile.hazard(
        clamp(x, left, right), clamp(y, top, bottom), r, delay, kind, extra
      ));
    }
    bullet(origin, a, speed = 175, r = 6, kind = 'bullet') {
      this.room.bullets.push(VoidProjectile.bullet(origin, a, speed, r, kind));
    }
    settle(z) {
      if (z.kind !== 'settle') return;
      const a = PLAYER_ABILITIES.items;
      this.effect(z.x, z.y, z.r, '#ffe094');
      for (const e of this.targets()) if (dist(z, e) < z.r + e.r) {
        this.damage(e, a.settleBase + Math.min(a.settleBonusCap, (z.hits[e.id] || 0) * a.settlePerHit), 'settlement');
        this.label(e.x, e.y - 35, 'SETTLED', '#ffdf85');
      }
    }
    updateFields(dt) {
      for (const z of this.zones()) z.life -= dt;
      const expired = this.zones().filter(z => z.life <= 0);
      this.room.fields = this.zones().filter(z => z.life > 0);
      for (const z of expired) this.settle(z);
    }
    updateStatus(e, dt) {
      const zones = this.zones().filter(z => z.life > 0 && dist(z, e) < z.r + e.r),
        slow = zones.some(z => z.kind === 'slow'),
        pull = zones.filter(z => z.kind === 'pull').sort((a, b) => dist(a, e) - dist(b, e))[0];
      e.slow = slow ? PLAYER_ABILITIES.landingZone.linger : Math.max(0, e.slow - dt);
      e.mark = slow && this.has('chain') ? PLAYER_ABILITIES.items.markDuration : Math.max(0, (e.mark || 0) - dt);
      if (pull) {
        const d = dist(pull, e);
        if (d > 0) {
          const a = PLAYER_ABILITIES.items,
            step = Math.min(d, (this.duel ? MATCH.pullSpeed : e.type === 'boss' ? a.bossPullSpeed : a.pullSpeed) * dt);
          moveBody(this.room, e, (pull.x - e.x) / d * step, (pull.y - e.y) / d * step);
        }
      }
      return e.slow > 0;
    }
    updateMobs(dt) {
      for (const e of this.room.mobs) {
        if (e.hp <= 0) continue;
        e.age += dt;
        e.flash = Math.max(0, e.flash - dt);
        e.stun = Math.max(0, e.stun - dt);
        e.broken = Math.max(0, e.broken - dt);
        const slowed = this.updateStatus(e, dt),
          scale = slowed ? PLAYER_ABILITIES.landingZone.normalMoveMultiplier : 1;
        e.t -= dt * (slowed ? 1 / PLAYER_ABILITIES.landingZone.normalAttackIntervalMultiplier : 1);
        if (e.stun > 0) continue;
        const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        e.face = a;
        if (e.type === 'charger') {
          if (e.charge > 0) {
            e.charge -= dt;
            moveBody(this.room, e, e.vx * scale * dt, e.vy * scale * dt);
          } else if (e.t <= 0) {
            e.charge = .45;
            e.vx = Math.cos(a) * 420;
            e.vy = Math.sin(a) * 420;
            e.t = 2.1;
          } else steer(this.room, e, this.player, e.speed * scale, dt);
        } else if (e.type === 'turret') {
          if (e.t <= 0) {
            for (let i = -2; i <= 2; i++) this.bullet(e, a + i * .23, 165);
            e.t = 2.1;
          }
        } else if (e.type === 'shooter') {
          if (dist(e, this.player) > 245) steer(this.room, e, this.player, e.speed * scale, dt);
          if (e.t <= 0) {
            this.bullet(e, a, 185);
            e.t = 1.65;
          }
        } else steer(this.room, e, this.player, e.speed * scale, dt);
        this.applyConveyor(e, dt);
        this.hurtByContact(e);
      }
    }
    applyConveyor(e, dt) {
      if (this.chapter !== 2 || e === this.player && e.jump > 0) return;
      const belt = CONVEYORS.find(b => e.y > b.y && e.y < b.y + b.height);
      if (belt) moveBody(this.room, e, belt.direction * 70 * dt, 0);
    }
    tickBoss(dt) {
      const b = this.boss;
      if (!b || b.dead) return;
      b.age += dt;
      b.grace = Math.max(0, (b.grace || 0) - dt);
      b.flash = Math.max(0, b.flash - dt);
      b.stun = Math.max(0, b.stun - dt);
      b.staggerCd = Math.max(0, b.staggerCd - dt);
    }
    updateBoss(dt) {
      const b = this.boss;
      if (!b || b.dead || b.grace > 0) return;
      const slowed = this.updateStatus(b, dt);
      b.face = Math.atan2(this.player.y - b.y, this.player.x - b.x);
      if (b.stun > 0) return;
      steer(this.room, b, this.player, b.speed * (slowed ? PLAYER_ABILITIES.landingZone.bossMoveMultiplier : 1), dt);
      this.applyConveyor(b, dt);
      b.cd -= dt;
      if (b.cd <= 0) this.fireOriginalBoss(b, b.face);
      if (this.chapter === 3) {
        b.hazardCd = (b.hazardCd ?? 3.8) - dt;
        if (b.hazardCd <= 0) {
          b.hazardCd = 3.8;
          this.hazard(this.player.x + this.rand(-55, 55), this.player.y + this.rand(-55, 55), 65, 1.6, 'missile', {
            ownerId: b.id
          });
          this.hazard(this.rand(80, 880), this.rand(120, 520), 65, 1.6, 'missile', {
            ownerId: b.id
          });
        }
      }
      this.hurtByContact(b);
    }
    fireOriginalBoss(b, a) {
      VoidBossSkills.fire(this, b, this.chapter, a, b.hp < b.maxhp * .5);
    }
    updateProjectiles(dt) {
      for (const s of this.room.shots) {
        if (s.life <= 0) continue;
        const before = {
          x: s.x,
          y: s.y
        };
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        for (const e of this.targets()) {
          if (e.hp > 0 && !s.visited.includes(e.id) && dist(s, e) < s.r + e.r) {
            s.visited.push(e.id);
            const blocked = this.shieldBlocks(e, before);
            if (!blocked) {
              this.record(e, s.kind);
              this.damage(e, s.damage, s.kind);
            }
            if (s.bounce > 0) {
              this.echo(e, s.visited, s.kind === 'clone' ? 'clone' : 'echo');
              s.bounce = 0;
              s.life = 0;
            } else if (blocked || --s.pierce <= 0) s.life = 0;
            break;
          }
        }
      }
      this.room.shots = this.room.shots.filter(s => s.life > 0 && s.x > ARENA.left && s.x < ARENA.right && s.y > ARENA.top && s.y < ARENA.bottom);
      VoidProjectile.tickBullets(this, dt, dist, ARENA);
    }
    updateHazards(dt) {
      VoidProjectile.tickHazards(this, dt, dist);
    }
    fragments(e) {
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        this.room.shots.push({
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 380,
          vy: Math.sin(a) * 380,
          r: 5,
          life: .5,
          damage: 2,
          kind: 'shard',
          bounce: 0,
          pierce: 1,
          visited: [e.id]
        });
      }
      this.label(e.x, e.y - 35, 'CASCADE', '#ffb9ca');
    }
    reap() {
      const dead = this.room.mobs.filter(e => e.hp <= 0);
      this.room.mobs = this.room.mobs.filter(e => e.hp > 0);
      for (const e of dead) {
        this.landingContacts.delete(e.id);
        this.score += e.type === 'mini' ? 15 : 50;
        this.effect(e.x, e.y, 25, e.color);
        if (this.has('chain') && e.mark > 0 && !e.noChain) this.fragments(e);
        if (e.type === 'splitter') for (const dx of [-18, 18]) this.spawnMob('mini', this.room, nearestFree(this.room, e.x + dx, e.y, 11));
      }
    }
    updateClones(dt, aim) {
      for (const c of this.room.clones) {
        c.life -= dt;
        c.t -= dt;
        if (c.life > 0 && c.t <= 0) {
          this.beginSwing(c, typeof aim === 'function' ? aim(c) : aim, true);
          c.t = PLAYER_ABILITIES.melee.cycle;
        }
      }
      this.room.clones = this.room.clones.filter(c => c.life > 0);
    }
    aimFor(input, origin = this.player) {
      if (Number.isFinite(input.aimAngle)) return {
        x: origin.x + Math.cos(input.aimAngle) * 100,
        y: origin.y + Math.sin(input.aimAngle) * 100
      };
      if (input.autoAim) {
        const e = this.targets().sort((a, b) => dist(a, origin) - dist(b, origin))[0];
        if (e) return e;
        return {
          x: origin.x + Math.cos(origin.face || 0) * 100,
          y: origin.y + Math.sin(origin.face || 0) * 100
        };
      }
      return input.aim || {
        x: origin.x + 100,
        y: origin.y
      };
    }
    animate(dt) {
      VoidEffects.tick(this.room, dt);
      for (const l of this.room.labels) {
        l.life -= dt;
        l.y -= dt * 18;
      }
      this.room.labels = this.room.labels.filter(l => l.life > 0);
      for (const s of this.room.swings) s.life -= dt;
      this.room.swings = this.room.swings.filter(s => s.life > 0);
    }
    applyInputActions(input) {
      if (this.mode === 'bossPractice' && input.jumpPressed) return this.practiceBossStrike();
      return input.jumpPressed ? this.jump() : false;
    }
    // A match: first side to win three rounds. Each round starts with a short
    // countdown and ends when the Boss or every Hunter is down. Between rounds each
    // player secretly drafts one upgrade, then all picks are shown together.
    startDuel(hunters = 1) {
      this.beginRound({ wins: { boss: 0, hunter: 0 }, round: 1, bossItems: [], hunters: Array.from({ length: hunters }, () => ({ items: [], gone: false })), side: null });
      return true;
    }
    beginRound({ wins, round, bossItems, hunters, side }) {
      this.newRun();
      this.startBossPractice();
      this.duel = { countdown: 3, winner: null, champion: null, phase: 'fight', timer: 0, wins, round, target: VoidMatch.TARGET, bossItems, reveal: [], picked: [], side };
      if (hunters.length === 2) {
        this.partner = ActorState.player(PLAYER_ABILITIES, { x: this.player.x, y: ARENA.centerY + 70 });
        this.player.y = ARENA.centerY - 70;
        this.partner.inv = 0;
      }
      this.hunters().forEach((hunter, slot) => {
        Object.assign(hunter, { slot, ...hunters[slot] });
        if (hunter.gone) hunter.hp = 0;
      });
      const active = this.bodies().length || 1;
      this.boss.hp = this.boss.maxhp = Math.round(this.boss.maxhp * (MATCH.bossHealth[active] + MATCH.bossGrowth[active] * (round - 1)));
      if (this.bossOwns('haste')) this.boss.speed *= MATCH.hasteSpeed;
      this.messageTime = 0;
    }
    // A Hunter who disconnects counts as down; the other one fights on.
    dropHunter(slot) {
      const hunter = this.hunters()[slot];
      if (!hunter) return;
      hunter.hp = 0;
      hunter.gone = true;
      if (this.draft) {
        delete this.draft.offers[slot];
        this.finishDraft();
      }
    }
    // Everything the other side has shown so far.
    opposing(who) {
      return who === 'boss' ? this.hunters().flatMap(h => h.items) : this.duel.bossItems;
    }
    beginDraft() {
      const offers = {}, random = () => this.random();
      offers.boss = VoidMatch.offer('boss', this.duel.bossItems, this.opposing('boss'), random);
      for (const hunter of this.hunters()) if (!hunter.gone) offers[hunter.slot] = VoidMatch.offer('hunter', hunter.items, this.opposing(hunter.slot), random);
      // Kept outside `duel` because that is sent to every device.
      this.draft = { offers, picks: {} };
      Object.assign(this.duel, { phase: 'draft', timer: MATCH.draftTime, picked: [] });
    }
    // `who` is 'boss' or a Hunter's slot.
    choose(who, index) {
      const id = this.duel?.phase === 'draft' && this.draft?.offers[who]?.[index];
      if (!id || this.draft.picks[who]) return false;
      this.draft.picks[who] = id;
      this.duel.picked.push(who);
      this.finishDraft();
      return true;
    }
    finishDraft() {
      const { offers, picks } = this.draft, players = Object.keys(offers);
      if (this.duel.phase !== 'draft' || players.some(who => !picks[who])) return;
      this.duel.reveal = players.map(who => ({ who: who === 'boss' ? who : Number(who), id: picks[who] }));
      for (const { who, id } of this.duel.reveal) (who === 'boss' ? this.duel.bossItems : this.hunters()[who].items).push(id);
      Object.assign(this.duel, { phase: 'reveal', timer: MATCH.reveal });
      this.draft = null;
    }
    stepBetweenRounds(dt) {
      const duel = this.duel;
      if (duel.champion) return;
      // Offline there is nobody to keep waiting.
      if (!(duel.phase === 'draft' && duel.side)) duel.timer = Math.max(0, duel.timer - dt);
      if (duel.timer > 0) return;
      if (duel.phase === 'over') this.beginDraft();
      else if (duel.phase === 'draft') {
        for (const who of Object.keys(this.draft.offers)) if (duel.phase === 'draft') this.choose(who === 'boss' ? who : Number(who), Math.floor(this.random() * 3));
      } else if (duel.phase === 'reveal') this.beginRound({
        wins: duel.wins, round: duel.round + 1, bossItems: duel.bossItems, side: duel.side,
        hunters: this.hunters().map(({ items, gone }) => ({ items, gone }))
      });
    }
    stepDuel(dt, input, hunterInput) {
      const duel = this.duel;
      if (duel.winner) {
        this.animate(dt);
        this.stepBetweenRounds(dt);
        return;
      }
      if (duel.countdown > 0) {
        duel.countdown = Math.max(0, duel.countdown - dt);
        return;
      }
      this.messageTime = Math.max(0, this.messageTime - dt);
      this.stepBossPractice(dt, input, hunterInput);
      if (this.boss.dead) duel.winner = 'hunter';
      else if (this.hunters().every(h => h.hp <= 0)) duel.winner = 'boss';
      if (!duel.winner) return;
      duel.wins[duel.winner]++;
      if (duel.wins[duel.winner] >= duel.target) duel.champion = duel.winner;
      Object.assign(duel, { phase: 'over', timer: MATCH.roundEnd });
      this.say((duel.winner === 'boss' ? 'THE BOSS WINS ROUND ' : this.partner ? 'THE HUNTERS WIN ROUND ' : 'THE HUNTER WINS ROUND ') + duel.round, 4);
    }
    startBossPractice() {
      this.chapter = 3;
      this.taught = true;
      this.offer = [];
      this.events = [];
      this.setupChapter();
      this.room.mobs = [];
      this.player.x = ARENA.centerX - 135;
      this.player.y = ARENA.centerY;
      this.player.hp = this.player.maxhp;
      this.player.inv = 0;
      this.player.attackCd = 0;
      this.practiceHunterRespawn = 0;
      this.practiceHunterAttackQueued = false;
      this.practiceResetTimer = 0;
      this.practiceCooldowns = { volley: 0, strike: 0, slam: 0 };
      this.bossSlam = null;
      this.createBoss();
      this.boss.x = ARENA.centerX + 135;
      this.boss.y = ARENA.centerY;
      this.boss.grace = 0;
      this.boss.hp = this.boss.maxhp;
      this.boss.speed = 180;
      this.player.inv = 0;
      this.mode = 'bossPractice';
      this.say('BOSS PRACTICE / MOVE · VOLLEY · MISSILE STRIKE', 4);
      return true;
    }
    bossCanAct() {
      return this.mode === 'bossPractice' && !!this.boss && !this.boss.dead && this.bossSlam?.phase !== 'windup' &&
        !(this.duel && (this.duel.countdown > 0 || this.duel.winner));
    }
    // Close-range answer to melee. The Hunter jumps the ring, or stomps the Boss
    // during the windup to cancel it.
    practiceBossSlam() {
      if (!this.bossCanAct() || this.boss.stun > 0 || this.practiceCooldowns.slam > 0) return false;
      this.bossSlam = { phase: 'windup', x: this.boss.x, y: this.boss.y, t: VoidBossSkills.SLAM.windup, r: 0, hits: [], again: this.bossOwns('quake') };
      this.practiceCooldowns.slam = VoidBossSkills.SLAM.cooldown;
      return true;
    }
    practiceBossVolley() {
      if (!this.bossCanAct() || this.practiceCooldowns.volley > 0) return false;
      VoidBossSkills.practiceVolley(this, this.boss);
      this.practiceCooldowns.volley = 1.5;
      return true;
    }
    practiceBossStrike() {
      if (!this.bossCanAct() || this.practiceCooldowns.strike > 0) return false;
      const nearest = this.nearestHunter(this.boss);
      if (!this.bossOwns('barrage')) VoidBossSkills.practiceStrike(this, this.boss, nearest);
      else {
        const marks = this.bodies().map(h => ({ x: h.x, y: h.y }));
        while (marks.length < 3) {
          const a = this.rand(0, TAU);
          marks.push({ x: nearest.x + Math.cos(a) * 100, y: nearest.y + Math.sin(a) * 100 });
        }
        for (const mark of marks) VoidBossSkills.practiceStrike(this, this.boss, mark);
      }
      this.practiceCooldowns.strike = 3.8;
      return true;
    }
    // Movement and jump only. The host runs this for the online Hunter, and the
    // Hunter's own device repeats it to show input at once. Returns true on landing.
    moveOnlineHunter(dt, input) {
      const hunter = this.player, wasJump = hunter.jump > 0;
      hunter.jumpCd = Math.max(0, hunter.jumpCd - dt);
      hunter.jump = Math.max(0, hunter.jump - dt);
      if (input.jumpPressed) this.jump();
      const mx = input.mx || 0, my = input.my || 0, n = Math.max(1, Math.hypot(mx, my)),
        speed = hunter.speed * (hunter.jump > 0 ? PLAYER_ABILITIES.jump.speedMultiplier : 1);
      moveBody(this.room, hunter, mx / n * speed * dt, my / n * speed * dt);
      if (Number.isFinite(input.aimAngle)) hunter.face = input.aimAngle;
      return wasJump && hunter.jump === 0;
    }
    updatePracticeHunter(dt, input = null) {
      const hunter = this.player,
        boss = this.boss;
      hunter.inv = Math.max(0, hunter.inv - dt);
      hunter.attackCd = Math.max(0, hunter.attackCd - dt);
      if (hunter.hp <= 0) {
        this.practiceHunterAttackQueued = false;
        if (this.duel) return;
        this.practiceHunterRespawn -= dt;
        if (this.practiceHunterRespawn <= 0) {
          hunter.hp = hunter.maxhp;
          hunter.x = ARENA.centerX - 135;
          hunter.y = ARENA.centerY;
          hunter.inv = 1.1;
        }
        return;
      }
      if (input) {
        // Same movement, jump and landing rules as the single-player Hunter.
        const grounded = hunter.jump <= 0;
        if (this.moveOnlineHunter(dt, input)) this.land();
        // Here and not in jump(), which a Hunter's device repeats while predicting.
        if (grounded && hunter.jump > 0 && this.owns(hunter, 'clone')) this.room.clones.push({
          x: hunter.x, y: hunter.y, r: hunter.r, life: PLAYER_ABILITIES.items.cloneDuration, t: 0, face: hunter.face, slot: hunter.slot
        });
        if (input.attackPressed) this.practiceHunterAttackQueued = true;
        if ((input.attack || this.practiceHunterAttackQueued) && hunter.attackCd <= 0) {
          this.beginSwing(hunter, this.aimFor({ aimAngle: hunter.face }));
          hunter.attackCd = PLAYER_ABILITIES.melee.cycle;
          this.practiceHunterAttackQueued = false;
        }
        return;
      }
      // The training Hunter jumps only to clear a shockwave.
      const airborne = hunter.jump > 0, wave = this.bossSlam;
      hunter.jumpCd = Math.max(0, hunter.jumpCd - dt);
      hunter.jump = Math.max(0, hunter.jump - dt);
      if (airborne && hunter.jump === 0) this.land();
      if (wave?.phase === 'wave' && !wave.hits.length && dist(wave, hunter) > wave.r && dist(wave, hunter) - wave.r < 60) this.jump();
      let dx = 0, dy = 0;
      const danger = this.room.hazards.filter(h => !h.done && h.t < 1.2 && dist(h, hunter) < h.r + 115)
        .sort((a, b) => dist(a, hunter) - dist(b, hunter))[0];
      if (danger) {
        const d = Math.max(1, dist(danger, hunter));
        if (dist(danger, hunter) < 2) {
          const away = Math.max(1, dist(boss, hunter));
          dx = (hunter.x - boss.x) / away;
          dy = (hunter.y - boss.y) / away;
        } else {
          dx = (hunter.x - danger.x) / d;
          dy = (hunter.y - danger.y) / d;
        }
      } else {
        const d = Math.max(1, dist(hunter, boss));
        if (d > 112) {
          dx = (boss.x - hunter.x) / d;
          dy = (boss.y - hunter.y) / d;
        } else {
          dx = -(boss.y - hunter.y) / d;
          dy = (boss.x - hunter.x) / d;
        }
      }
      const bullet = this.room.bullets.filter(b => b.life > 0 && dist(b, hunter) < 74)
        .sort((a, b) => dist(a, hunter) - dist(b, hunter))[0];
      if (bullet) {
        const d = Math.max(1, dist(bullet, hunter));
        dx += (hunter.x - bullet.x) / d * 1.5;
        dy += (hunter.y - bullet.y) / d * 1.5;
      }
      const n = Math.max(1, Math.hypot(dx, dy));
      moveBody(this.room, hunter, dx / n * 125 * dt, dy / n * 125 * dt);
      hunter.face = Math.atan2(boss.y - hunter.y, boss.x - hunter.x);
      if (dist(hunter, boss) <= PLAYER_ABILITIES.melee.range + boss.r && hunter.attackCd <= 0) {
        this.beginSwing(hunter, boss);
        hunter.attackCd = 1.15;
      }
    }
    // `hunterInput` is null for the trainer, or one input per online Hunter.
    stepBossPractice(dt, input, hunterInput = null) {
      const inputs = Array.isArray(hunterInput) ? hunterInput : [hunterInput];
      this.time += dt;
      this.practiceCooldowns.volley = Math.max(0, this.practiceCooldowns.volley - dt);
      this.practiceCooldowns.strike = Math.max(0, this.practiceCooldowns.strike - dt);
      this.practiceCooldowns.slam = Math.max(0, this.practiceCooldowns.slam - dt);
      const boss = this.boss;
      if (boss.dead) {
        if (this.practiceResetTimer <= 0) this.practiceResetTimer = 1.1;
        else this.practiceResetTimer -= dt;
        if (this.practiceResetTimer <= 0) {
          this.practiceResetTimer = 0;
          this.createBoss();
          this.boss.x = ARENA.centerX + 135;
          this.boss.y = ARENA.centerY;
          this.boss.grace = 0;
          this.boss.hp = this.boss.maxhp;
          this.boss.speed = 180;
          this.player.inv = 1.1;
          this.room.bullets = [];
          this.room.hazards = [];
          this.room.melee = [];
          this.room.swings = [];
        }
      } else {
        boss.age += dt;
        boss.flash = Math.max(0, boss.flash - dt);
        boss.stun = Math.max(0, boss.stun - dt);
        boss.staggerCd = Math.max(0, boss.staggerCd - dt);
        if (this.duel) this.updateStatus(boss, dt);
        const facing = this.nearestHunter(boss);
        boss.face = Math.atan2(facing.y - boss.y, facing.x - boss.x);
        if (boss.stun <= 0 && this.bossSlam?.phase !== 'windup') {
          const mx = input.mx || 0, my = input.my || 0, n = Math.max(1, Math.hypot(mx, my));
          const speed = boss.speed * (this.duel && boss.slow > 0 ? MATCH.slowMove : 1);
          moveBody(this.room, boss, mx / n * speed * dt, my / n * speed * dt);
          if (input.attack && this.practiceCooldowns.volley <= 0) this.practiceBossVolley();
        }
      }
      this.updatePracticeHunter(dt, inputs[0]);
      if (this.partner) this.asPartner(() => this.updatePracticeHunter(dt, inputs[1] || {}));
      VoidBossSkills.tickSlam(this, dt, dist);
      this.updateMelee(dt, inputs[0] ? origin => this.aimFor({ aimAngle: origin.face }, origin) : { x: this.boss.x, y: this.boss.y });
      if (this.duel) {
        this.updateFields(dt);
        this.updateClones(dt, clone => this.aimFor({ aimAngle: this.hunters()[clone.slot].face }, clone));
      }
      this.updateProjectiles(dt);
      this.updateHazards(dt);
      this.animate(dt);
    }
    step(dt, input = {}, hunterInput = null) {
      dt = clamp(dt, 0, .05);
      this.applyInputActions(input);
      if (this.mode === 'bossPractice') {
        if (this.duel) this.stepDuel(dt, input, hunterInput);
        else this.stepBossPractice(dt, input, hunterInput);
        return;
      }
      if (this.mode === 'reward') {
        this.updateReward(dt, input);
        return;
      }
      if (this.mode === 'tutorialSuccess') {
        this.lessonTimer -= dt;
        this.animate(dt);
        if (this.lessonTimer <= 0) this.mode = 'tutorialDone';
        return;
      }
      if (this.mode === 'tutorial') {
        this.updateTutorial(dt, input);
        this.animate(dt);
        return;
      }
      if (this.mode !== 'play') return;
      this.time += dt;
      if (!this.boss && this.spawned < this.waveTotal) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          const roster = WAVES[this.chapter - 1].roster;
          this.spawnMob(roster[this.spawned % roster.length]);
          this.spawned++;
          this.spawnTimer = WAVES[this.chapter - 1].interval;
        }
      }
      this.messageTime = Math.max(0, this.messageTime - dt);
      const p = this.player;
      p.inv = Math.max(0, p.inv - dt);
      p.jumpCd = Math.max(0, p.jumpCd - dt);
      p.attackCd = Math.max(0, p.attackCd - dt);
      const wasJump = p.jump > 0;
      p.jump = Math.max(0, p.jump - dt);
      let mx = input.mx || 0,
        my = input.my || 0;
      const n = Math.max(1, Math.hypot(mx, my));
      let speed = p.speed * (p.jump > 0 ? PLAYER_ABILITIES.jump.speedMultiplier : 1);
      if (p.jump <= 0 && this.room.puddles.some(pool => dist(pool, p) < pool.r)) speed *= .55;
      moveBody(this.room, p, mx / n * speed * dt, my / n * speed * dt);
      this.applyConveyor(p, dt);
      this.updateLandingContacts(0);
      if (wasJump && p.jump === 0) this.land();
      const aim = this.aimFor(input);
      p.face = Math.atan2(aim.y - p.y, aim.x - p.x);
      if (input.attack && p.attackCd <= 0) {
        this.beginSwing(p, aim);
        p.attackCd = PLAYER_ABILITIES.melee.cycle;
      }
      this.updateMelee(dt, aim);
      this.updateFields(dt);
      this.updateLandingContacts(dt);
      this.tickBoss(dt);
      this.updateMobs(dt);
      this.updateBoss(dt);
      this.updateClones(dt, aim);
      this.updateProjectiles(dt);
      this.updateHazards(dt);
      this.reap();
      this.animate(dt);
      this.finishIfClear();
    }
    finishIfClear() {
      if (this.mode !== 'play') return;
      if (!this.boss && this.spawned >= this.waveTotal && this.remaining() === 0) {
        this.createBoss();
        return;
      }
      if (this.boss?.dead && this.remaining() === 0) {
        if (this.chapter === 3) this.mode = 'win';else this.beginReward();
      }
    }
    makeOffer() {
      let available = UPGRADES.filter(u => !this.has(u.id));
      for (let i = available.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand(0, i + 1));
        [available[i], available[j]] = [available[j], available[i]];
      }
      this.offer = available.slice(0, 3);
      if (this.items.length && !this.offer.some(u => this.items.some(id => synergy(id, u.id)))) {
        const partner = available.find(u => this.items.some(id => synergy(id, u.id)));
        if (partner) this.offer[2] = partner;
      }
      return this.offer;
    }
    takeOffer(i) {
      if (this.mode !== 'upgrade') return false;
      const complete = this.offer.length === 0 && UPGRADES.every(item => this.has(item.id));
      if (complete && i !== 0 || !complete && !this.offer[i]) return false;
      if (!complete) this.items.push(this.offer[i].id);
      this.chapter++;
      this.setupChapter();
      this.mode = 'play';
      return true;
    }
    setDebugInvincible(enabled) {
      this.debugInvincible = !!enabled;
      return this.debugInvincible;
    }
    debugJump(chapter, bossFight = false) {
      if (!Number.isInteger(chapter) || chapter < 1 || chapter > THEMES.length) return false;
      this.chapter = chapter;
      this.taught = true;
      this.offer = [];
      this.events = [];
      this.setupChapter();
      this.player.hp = this.player.maxhp;
      this.player.face = 0;
      this.mode = 'play';
      if (bossFight) {
        this.spawned = this.waveTotal;
        this.createBoss();
      }
      this.say(`DEBUG / LEVEL ${chapter} / ${bossFight ? 'BOSS FIGHT' : 'FULL WAVE'}`, 3);
      return true;
    }
    pause() {
      if (['play', 'reward', 'bossPractice'].includes(this.mode)) {
        this.pausedFrom = this.mode;
        this.mode = 'paused';
        return true;
      }
      if (this.mode === 'paused') {
        this.mode = this.pausedFrom || 'play';
        this.pausedFrom = null;
        return true;
      }
      return false;
    }
    start() {
      if (this.taught) this.newRun();else {
        this.newRun();
        this.mode = 'tutorialIntro';
      }
    }
    practice() {
      this.landingContacts = new Map();
      this.arena = this.makeArena();
      this.room.mobs = [];
      this.player.x = ARENA.centerX;
      this.player.y = ARENA.centerY + 80;
      this.player.jump = 0;
      this.player.jumpOrigin = null;
      this.player.jumpCd = 0;
      this.player.attackCd = 0;
      this.player.inv = 999;
      this.boss = null;
      const dummy = this.spawnMob('shield', this.room, {
        x: ARENA.centerX,
        y: ARENA.centerY + 30
      });
      dummy.training = true;
      dummy.face = Math.PI / 2;
      this.lessonStage = 'jump';
      this.mode = 'tutorial';
    }
    skipLesson() {
      this.taught = true;
      this.newRun();
    }
    updateTutorial(dt, input) {
      const p = this.player;
      p.jumpCd = Math.max(0, p.jumpCd - dt);
      p.attackCd = Math.max(0, p.attackCd - dt);
      const was = p.jump > 0;
      p.jump = Math.max(0, p.jump - dt);
      const n = Math.max(1, Math.hypot(input.mx || 0, input.my || 0));
      moveBody(this.room, p, (input.mx || 0) / n * PLAYER_ABILITIES.movement.speed * dt, (input.my || 0) / n * PLAYER_ABILITIES.movement.speed * dt);
      p.face = Number.isFinite(input.aimAngle) ? input.aimAngle : Math.atan2((input.aim?.y ?? ARENA.centerY + 30) - p.y, (input.aim?.x ?? ARENA.centerX) - p.x);
      for (const e of this.room.mobs) if (e.hp > 0) e.face = Math.atan2(p.y - e.y, p.x - e.x);
      if (was && p.jump === 0 && this.land()) this.lessonStage = 'attack';
      if (input.attack && p.attackCd <= 0) {
        this.beginSwing(p, this.aimFor(input));
        p.attackCd = PLAYER_ABILITIES.melee.cycle;
      }
      this.updateMelee(dt, this.aimFor(input));
    }
  }
  globalThis.VoidArena = {
    Arena,
    ARENA,
    CONVEYORS,
    W,
    H,
    TYPES,
    THEMES,
    WAVES,
    UPGRADES,
    PLAYER_ABILITIES,
    synergy,
    dist,
    clamp,
    angleDiff,
    free,
    moveBody,
    nearestFree,
    steer
  };
})();
