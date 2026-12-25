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
    bossHealth: Object.freeze([0, .84, 1.82, 2.85]), bossGrowth: Object.freeze([0, .1, .4, .8]),
    // Skills also come back sooner against more Hunters.
    bossTempo: Object.freeze([1, 1, .92, .74]),
    roundEnd: 2.4, reveal: 4, draftTime: 30,
    checkDamage: 1, markDuration: 3, markBonus: 1.5, slowMove: .6, pullSpeed: 220,
    hasteSpeed: 1.25, drain: 8, puddleSpeed: .6, rushSpeed: 1.45, rushTime: 1.5, vetoReach: 72, rageSpeed: .7, sweep: 5, oilEvery: 1.1, 
    // What each kind of minion asks of the Hunters: get past it, deal with it now, or go and find it.
    minions: Object.freeze([
      Object.freeze({ type: 'shield', name: 'GUARD', health: 8, speed: 130, stand: 62 }),
      Object.freeze({ type: 'chaser', name: 'CHASER', health: 6, speed: 135 }),
      Object.freeze({ type: 'shooter', name: 'SHOOTER', health: 5, speed: 95, range: 230, wait: 2.1, shot: 175 })
    ])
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
  }, {
    name: 'VLADIMIR PUTIN',
    boss: 'VLADIMIR PUTIN',
    subtitle: 'THE COLD FRONT',
    floor: '#3b4a66',
    grid: '#51637f',
    accent: '#b9d3e8',
    hp: 220
  }, {
    name: 'KIM JONG UN',
    boss: 'KIM JONG UN',
    subtitle: 'THE GRAND PARADE',
    floor: '#34504d',
    grid: '#4a6a65',
    accent: '#ffd15c',
    hp: 255
  }];
  // `counts` is the number of enemies in each of a level's three waves and `packs` how
  // many arrive together. `bossHealth` multiplies the Boss's health, because the player
  // reaches later Bosses with many more upgrades. Matches and Boss Practice skip it.
  const WAVES = [{
    counts: [6, 8, 10],
    packs: [1, 1, 1],
    bossHealth: 1,
    interval: 1.15 - .12,
    roster: ['chaser', 'shooter', 'charger', 'shield']
  }, {
    counts: [8, 11, 14],
    packs: [1, 1, 2],
    bossHealth: 1.5,
    interval: 1.15 - .24,
    roster: ['charger', 'turret', 'shield', 'shooter', 'splitter', 'chaser']
  }, {
    counts: [12, 18, 24],
    packs: [2, 2, 3],
    bossHealth: 2.4,
    interval: 1.15 - .36,
    roster: ['shooter', 'turret', 'charger', 'splitter', 'shield', 'chaser']
  }, {
    counts: [22, 30, 38],
    packs: [3, 3, 4],
    bossHealth: 4,
    interval: 1.15 - .48,
    roster: ['shield', 'chaser', 'shooter', 'charger', 'turret', 'splitter']
  }, {
    counts: [32, 42, 54],
    packs: [4, 5, 6],
    bossHealth: 5.5,
    interval: 1.15 - .6,
    roster: ['chaser', 'shooter', 'shield', 'splitter', 'charger', 'turret', 'shooter', 'shield']
  }];
  const campaignHealth = chapter => Math.round(THEMES[chapter - 1].hp * WAVES[chapter - 1].bossHealth);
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
  }, ...VoidUpgrades.EXTRA];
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
    return x >= ARENA.left + r && x <= ARENA.right - r && y >= ARENA.top + r && y <= ARENA.bottom - r && !VoidObjects.inside(room, x, y, r);
  }
  function moveBody(room, p, dx, dy) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 5));
    for (let i = 0; i < n; i++) {
      const x = clamp(p.x + dx / n, ARENA.left + p.r, ARENA.right - p.r),
        y = clamp(p.y + dy / n, ARENA.top + p.r, ARENA.bottom - p.r);
      p.x = x;
      p.y = y;
      VoidObjects.pushOut(room, p, p.jump > 0);
    }
  }
  function nearestFree(room, x, y, r = 14) {
    const at = { x: clamp(x, ARENA.left + r, ARENA.right - r), y: clamp(y, ARENA.top + r, ARENA.bottom - r), r };
    VoidObjects.pushOut(room, at);
    return { x: at.x, y: at.y };
  }
  function steer(room, p, goal, speed, dt) {
    const target = VoidObjects.way(room, p, goal), d = dist(p, target);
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
    // Copies of a campaign upgrade in this build: 0, 1 or 2.
    level(id) {
      return VoidUpgrades.level(this.items, id);
    }
    get room() {
      return this.arena;
    }
    get theme() {
      return THEMES[this.chapter - 1];
    }
    // More Hunters exist only in a match. `player` is always the first.
    get partner() {
      return this.partners[0] || null;
    }
    hunters() {
      return this.partners.length ? [this.player, ...this.partners] : [this.player];
    }
    // Hunters that attacks can reach.
    bodies() {
      return this.partners.length ? this.hunters().filter(h => h.hp > 0) : [this.player];
    }
    nearestHunter(from) {
      return this.bodies().sort((a, b) => dist(a, from) - dist(b, from))[0] || this.player;
    }
    // The Hunter rules act on `player`. Run them for another Hunter by trading places.
    asPartner(index, run) {
      const trade = () => {
        [this.player, this.partners[index]] = [this.partners[index], this.player];
        [this.practiceHunterAttackQueued, this.partnerAttacks[index]] = [!!this.partnerAttacks[index], this.practiceHunterAttackQueued];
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
      this.kills = 0;
      this.landings = 0;
      this.debugInvincible = false;
      this.practiceCooldowns = null;
      this.practiceHunterRespawn = 0;
      this.practiceHunterAttackQueued = false;
      this.practiceResetTimer = 0;
      this.duel = null;
      this.partners = [];
      this.partnerAttacks = [];
      this.draft = null;
      this.bossSlam = null;
      this.player = ActorState.player(PLAYER_ABILITIES, { x: 80, y: 336 });
      this.offer = [];
      this.offerWhy = [];
      this.offerKind = 'wave';
      this.events = [];
      this.setupChapter();
    }
    makeArena(objects = []) {
      const room = {
        name: 'ARENA',
        objects,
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
      this.arena = this.makeArena(VoidObjects.level(this.chapter));
      this.boss = null;
      this.pardoned = false;
      delete this.player.ear;
      this.beginWave(1);
      const p = nearestFree(this.room, ARENA.centerX, ARENA.centerY + 55, this.player.r);
      Object.assign(this.player, p);
      this.player.jump = 0;
      this.player.jumpOrigin = null;
      this.player.jumpCd = 0;
      this.player.attackCd = 0;
      this.player.inv = PLAYER_ABILITIES.health.spawnProtection;
      this.say(`ARENA ${this.chapter} / ${this.theme.name}`, 3);
    }
    // The arena, the player and the build stay as they are between waves.
    beginWave(wave) {
      this.wave = wave;
      this.waveTotal = WAVES[this.chapter - 1].counts[wave - 1];
      this.spawned = 0;
      this.spawnTimer = 1;
      this.waveBreak = null;
      if (wave > 1) this.say(`WAVE ${wave} / ${VoidUpgrades.RULES.waves}`, 2);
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
    createCampaignBoss() {
      this.createBoss();
      this.boss.hp = this.boss.maxhp = campaignHealth(this.chapter);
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
      this.say('ARENA CLEAR / TAKE THE GOLDEN CASE', 4);
    }
    collectSupply() {
      if (this.mode !== 'reward') return false;
      return VoidPickup.collect(this, {
        distance: dist,
        heal: PLAYER_ABILITIES.health.supplyHeal,
        onCollect: () => {
          this.mode = 'upgrade';
          this.makeSuperOffer();
        }
      });
    }
    prompt() {
      return this.mode === 'reward' ? `Walk into the golden case: +${PLAYER_ABILITIES.health.supplyHeal} hearts and a super upgrade.` : '';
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
      if (this.mode === 'play' && this.has('clone')) this.leaveClone();
      this.player.jumpOrigin = {
        x: this.player.x,
        y: this.player.y
      };
      this.player.jump = PLAYER_ABILITIES.jump.duration;
      if (this.player.leap) this.player.leap = 0;
      this.player.jumpCd = PLAYER_ABILITIES.jump.cooldown * (this.has('term') ? VoidUpgrades.RULES.termCooldown : 1);
      this.events.push('jump');
      return true;
    }
    leaveClone(extra = {}) {
      this.room.clones.push({
        x: this.player.x,
        y: this.player.y,
        r: PLAYER_ABILITIES.movement.radius,
        life: PLAYER_ABILITIES.items.cloneDuration,
        t: 0,
        face: this.player.face,
        ...extra
      });
    }
    clearShots(x, y, reach) {
      this.room.bullets = this.room.bullets.filter(b => dist(b, { x, y }) > reach);
    }
    // Backlash: a lost heart costs everyone nearby.
    retaliate(p) {
      const { backlashRadius: reach, backlashDamage } = VoidUpgrades.RULES;
      this.clearShots(p.x, p.y, reach);
      this.effect(p.x, p.y, reach, '#ffb17e');
      for (const e of this.targets()) if (dist(e, p) < reach + e.r) this.damage(e, backlashDamage, 'super');
    }
    // Presidential Pardon: one more chance in each level.
    pardon(p) {
      const more = this.level('pardon') > 1, { pardonHearts, pardonHeartsMore } = VoidUpgrades.RULES;
      this.pardoned = true;
      p.hp = Math.min(p.maxhp, more ? pardonHeartsMore : pardonHearts);
      p.inv = 2;
      if (more) this.room.bullets = [];
      this.label(p.x, p.y - 50, 'PARDONED', '#ffd15c');
    }
    // Every fifth landing with Nuclear Option.
    launchNuke(p) {
      this.room.bullets = [];
      this.effect(p.x, p.y, ARENA.size, '#fff0a5');
      this.effect(p.x, p.y, ARENA.size / 2, '#ff8a5c');
      for (const e of this.targets()) this.damage(e, VoidUpgrades.RULES.nukeDamage, 'super');
      this.label(p.x, p.y - 60, 'NUCLEAR OPTION', '#ffd15c');
    }
    // Veto: the swing also hits shots, and the second copy returns them.
    vetoShots(p) {
      const { vetoReach, vetoDamage, vetoSpeed } = VoidUpgrades.RULES, back = this.level('veto') > 1, around = this.has('landslide');
      this.room.bullets = this.room.bullets.filter(b => {
        const angle = Math.atan2(b.y - p.y, b.x - p.x);
        if (dist(b, p) > vetoReach + b.r || !around && Math.abs(angleDiff(angle, p.face)) > PLAYER_ABILITIES.melee.arc / 2) return true;
        if (back) this.room.shots.push({
          x: b.x, y: b.y, vx: Math.cos(angle) * vetoSpeed, vy: Math.sin(angle) * vetoSpeed,
          r: 6, life: 1.2, damage: vetoDamage, kind: 'veto', bounce: 0, pierce: 1, visited: []
        });
        return false;
      });
    }
    // Campaign Donors: splitter halves do not count.
    countKill(e) {
      if (!this.has('donor') || e.type === 'mini') return;
      const { donorEvery, donorEveryMore } = VoidUpgrades.RULES, p = this.player;
      if (++this.kills < (this.level('donor') > 1 ? donorEveryMore : donorEvery) || p.hp >= p.maxhp) return;
      this.kills = 0;
      p.hp++;
      this.label(p.x, p.y - 50, '+1 HEART', '#ff9db4');
    }
    hurt(hunter = this.player) {
      if (this.debugInvincible || !['play', 'bossPractice'].includes(this.mode) || hunter.inv > 0 || hunter.jump > 0) return;
      hunter.hp -= PLAYER_ABILITIES.health.damagePerHit;
      hunter.inv = PLAYER_ABILITIES.health.hurtProtection;
      this.effect(hunter.x, hunter.y, 40, '#ff876f');
      this.events.push('hurt');
      if (this.has('backlash')) this.retaliate(hunter);
      if (this.duel && this.boss.who === 'trump') this.boss.swell = Math.min(VoidCast.EGO.boss.steps, (this.boss.swell || 0) + 1);
      if (hunter.hp <= 0) this.loseEar(hunter);
      if (hunter.hp <= 0 && this.has('pardon') && !this.pardoned) this.pardon(hunter);
      if (hunter.hp <= 0 && this.duel && !hunter.pardoned && this.owns(hunter, 'pardon')) {
        Object.assign(hunter, { hp: 2, pardoned: true, inv: 2 });
        this.label(hunter.x, hunter.y - 50, 'PARDONED', '#ffd15c');
      }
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
        else if (e.mark > 0 && this.level('chain') > 1) n *= VoidUpgrades.RULES.markBonus;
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
          if (this.chapter > 3 && this.mode !== 'bossPractice') VoidBossSkills.escalate(this, e, this.chapter, phase);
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
      if (this.duel && this.hunters().some(h => this.owns(h, 'sweep'))) n *= 2;
      if (e.mark > 0 && this.level('chain') > 1) n *= VoidUpgrades.RULES.markBonus;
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
        up = VoidUpgrades.RULES,
        has = id => this.mode === 'play' ? this.has(id) : this.owns(p, id),
        second = id => this.level(id) > 1,
        radius = this.has('tower') ? up.towerRadius : a.landing.radius;
      p.inv = Math.max(p.inv, a.landing.protection);
      if (this.mode === 'play' || this.duel) {
        for (const [item, kind, r, duration] of [['pull', 'pull', second('pull') ? up.pullRadius : a.items.pullRadius, a.items.pullDuration], ['settle', 'settle', second('settle') ? up.settleRadius : a.items.settleRadius, a.items.settleDuration], ['landing', 'slow', a.landingZone.radius, a.landingZone.duration]]) if (has(item)) this.zones().push({
          id: this.uid++,
          kind,
          x: p.x,
          y: p.y,
          r,
          life: duration,
          max: duration,
          hits: {},
          ...second(item) ? { second: true } : {}
        });
      }
      if (second('clone')) this.leaveClone();
      this.effect(p.x, p.y, radius);
      let hit = false;
      VoidObjects.blast(this, p.x, p.y, radius * .7);
      for (const e of this.targets()) if (dist(e, p) < radius + e.r) {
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
        this.damage(e, this.has('tower') ? up.towerDamage : a.landing.damage, 'landing');
        // Only bodies overlapping this impact get an exit window. Never refresh
        // an existing window just because another landing happens nearby.
        if (e.hp > 0 && dist(e, p) < p.r + e.r && !this.landingContacts.has(e.id)) {
          this.landingContacts.set(e.id, { remaining: .3 });
        }
        this.label(e.x, e.y - e.r - 30, e.type === 'shield' ? `SHIELD BROKEN: ${a.landing.shieldBreak}s` : e.type === 'boss' ? this.bossOwns('armor') ? 'IMMUNE' : 'BOSS STAGGERED' : 'STUNNED');
      }
      if (!hit) this.label(p.x, p.y - 35, 'LANDING PULSE');
      if (this.duel && has('rush')) this.rush(p, MATCH.rushTime);
      if (this.has('rush')) this.rush(p, second('rush') ? up.rushTimeMore : up.rushTime);
      if (this.has('nuke') && ++this.landings % up.nukeEvery === 0) this.launchNuke(p);
      if (p.who) this.specialLanding(p, VoidCast.find(p.who).hunter.landing);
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
        bounce: this.level('bounce') > 1 && visited.length < 2 ? 1 : 0,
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
    // --- Playable politicians (see characters.js) ---
    // The campaign Hunter is Trump too, but has no `who`.
    isTrump(hunter) {
      return (this.mode === 'play' || !!this.duel) && (hunter.who || 'trump') === 'trump';
    }
    // `size` (0 to 3), `hat` (seconds left) and `ear` (0 gone, 1 half grown back) are also what art.js draws.
    egoReach(hunter) {
      return 1 + VoidCast.EGO.reach * (hunter.size || 0) / 3;
    }
    hatPower(hunter) {
      return hunter.hat > 0 && VoidCast.EGO.hat.effect === 'double' ? 2 : 1;
    }
    feedEgo(hunter, hits) {
      const { EGO } = VoidCast;
      if (!this.isTrump(hunter) || hunter.hat > 0) return;
      hunter.ego = Math.min(EGO.hits, (hunter.ego || 0) + hits);
      hunter.size = Math.min(3, Math.floor(hunter.ego / EGO.hits * 3.4));
      if (hunter.ego < EGO.hits) return;
      hunter.hat = EGO.hat.seconds;
      if (EGO.hat.effect === 'invincible') hunter.inv = Math.max(hunter.inv, EGO.hat.seconds);
      this.effect(hunter.x, hunter.y, 70, '#ff5a4a');
      this.label(hunter.x, hunter.y - 58, EGO.hat.effect === 'double' ? 'MAGA HAT: DOUBLE DAMAGE' : 'MAGA HAT: INVINCIBLE', '#ff8a7a');
      this.events.push('phase');
    }
    tickHat(hunter, dt) {
      if (!(hunter.hat > 0)) return;
      hunter.hat = Math.max(0, hunter.hat - dt);
      if (hunter.hat === 0) hunter.ego = hunter.size = 0;
    }
    // Going down costs the ear first.
    loseEar(hunter) {
      if ((hunter.ear ?? 2) < 2 || !this.isTrump(hunter)) return;
      Object.assign(hunter, { hp: VoidCast.EGO.earHearts, ear: 0, inv: 2 });
      this.label(hunter.x, hunter.y - 50, 'LOST AN EAR', '#ffd15c');
    }
    bossKit() {
      return (VoidCast.find(this.boss?.who) || VoidCast.find(VoidCast.DEFAULTS.boss)).boss;
    }
    // The Boss player's three skills, in button order.
    bossSkills() {
      const kit = this.bossKit();
      return ['volley', 'strike', 'slam'].map(slot => ({ slot, name: kit[slot].name, short: kit[slot].short || kit[slot].name.toUpperCase(), cooldown: this.skillCooldown(slot) }));
    }
    onFloor(x, y) {
      return x > ARENA.left && x < ARENA.right && y > ARENA.top && y < ARENA.bottom;
    }
    push(body, angle, distance) {
      moveBody(this.room, body, Math.cos(angle) * distance, Math.sin(angle) * distance);
    }
    knock(enemy, from, distance) {
      if (enemy.hp <= 0 || enemy.type === 'boss' && (this.bossOwns('armor') || this.bossSlam?.phase === 'wave')) return;
      this.push(enemy, Math.atan2(enemy.y - from.y, enemy.x - from.x), distance);
    }
    // One skill's wait after use.
    skillCooldown(slot) {
      const cooldown = this.bossKit()[slot].cooldown * (this.duel ? MATCH.bossTempo[this.hunters().filter(h => !h.gone).length] : 1);
      return this.bossOwns('rage') && this.boss.hp < this.boss.maxhp / 2 ? cooldown * MATCH.rageSpeed : cooldown;
    }
    rush(hunter, seconds) {
      hunter.rush = Math.max(hunter.rush || 0, seconds);
    }
    // Must follow the hit, because it moves the target.
    toss(origin, { attack, third: extra }) {
      const e = this.targets().filter(e => dist(e, origin) < attack.range + e.r).sort((a, b) => dist(a, origin) - dist(b, origin))[0];
      if (e) this.knock(e, { x: e.x * 2 - origin.x, y: e.y * 2 - origin.y }, extra.distance + dist(e, origin));
    }
    // What a politician's attack does beyond the swing itself.
    special(origin, { attack, third: extra }, third, clone) {
      if (!clone && this.owns(origin, 'veto')) this.room.bullets = this.room.bullets.filter(b => dist(b, origin) > MATCH.vetoReach || Math.cos(Math.atan2(b.y - origin.y, b.x - origin.x) - origin.face) < 0);
      const launch = (angle, more) => this.room.shots.push({
        x: origin.x + Math.cos(angle) * 26, y: origin.y + Math.sin(angle) * 26, vx: Math.cos(angle) * more.speed, vy: Math.sin(angle) * more.speed,
        r: 7, bounce: 0, pierce: 1, visited: [], ...more
      });
      if (attack.kind === 'throw') {
        const big = third && extra.kind === 'big' ? extra : {}, { shot: kind, damage, speed, life, turn = 0, blast = 0 } = { ...attack, ...big, kind: attack.kind };
        for (const side of third && extra.kind === 'twin' ? [-.35, .35] : [0])
          launch(origin.face + side, { kind, damage, speed, life, turn, blast, slow: third && extra.kind === 'freeze' ? extra.slow : 0 });
      } else if (third && extra.kind === 'check' && !clone) launch(origin.face, { kind: 'echo', damage: extra.damage, speed: extra.speed, life: extra.life });
    }
    // Runs after the shared landing rules.
    specialLanding(p, kit) {
      if (kit.kind === 'daze') {
        // Only when this landing staggered the Boss, not while it resists.
        const b = this.boss;
        if (b && !b.dead && b.stun === PLAYER_ABILITIES.landing.bossStagger && dist(b, p) < PLAYER_ABILITIES.landing.radius + b.r) b.stun = kit.stun;
      } else if (kit.kind === 'shield') {
        this.effect(p.x, p.y, kit.radius, '#9cc0ff');
        for (const h of this.bodies()) if (dist(h, p) < kit.radius + h.r) h.inv = Math.max(h.inv, kit.protection);
      } else if (kit.kind === 'stomp') {
        this.effect(p.x, p.y, kit.radius, '#cfe6ff');
        for (const e of this.targets()) if (dist(e, p) < kit.radius + e.r) this.damage(e, kit.damage, 'landing');
      } else if (kit.kind === 'rush') {
        this.effect(p.x, p.y, kit.radius, '#ffd15c');
        for (const h of this.bodies()) if (dist(h, p) < kit.radius + h.r) this.rush(h, kit.duration);
      } else if (kit.kind === 'firewall') {
        this.effect(p.x, p.y, kit.radius, '#ff8a5c');
        this.room.bullets = this.room.bullets.filter(b => dist(b, p) > kit.radius);
      } else if (kit.kind === 'airstrike') this.hazard(p.x, p.y, kit.radius, kit.delay, 'missile', { ally: kit.damage });
    }
    callGuard(at) {
      const kinds = MATCH.minions, next = () => this.boss.called = ((this.boss.called ?? -1) + 1) % kinds.length;
      let kind = next();
      // One shield at a time: a lone Hunter with a throwing attack could not get through more.
      if (kinds[kind].stand && this.room.mobs.some(e => e.hp > 0 && e.minion === kind)) kind = next();
      const { type, name, health, speed } = kinds[kind],
        guard = this.spawnMob(type, this.room, at);
      Object.assign(guard, { hp: health, maxhp: health, speed, minion: kind });
      this.label(guard.x, guard.y - 40, name, '#ffd15c');
      this.effect(guard.x, guard.y, 30, '#ffd15c');
    }
    // Oil Spill: a moving Boss leaves puddles behind.
    spillOil(dt) {
      const b = this.boss;
      if (!this.bossOwns('oil') || b.dead) return;
      b.oil ??= { t: MATCH.oilEvery, x: b.x, y: b.y };
      if ((b.oil.t -= dt) > 0 || dist(b, b.oil) < 50) return;
      this.room.puddles.push({ x: b.oil.x, y: b.oil.y, r: 38, life: 4.5 });
      b.oil = { t: MATCH.oilEvery, x: b.x, y: b.y };
    }
    updateGuards(dt) {
      for (const e of this.room.mobs) {
        e.age += dt;
        e.flash = Math.max(0, e.flash - dt);
        e.broken = Math.max(0, e.broken - dt);
        const slowed = this.updateStatus(e, dt);
        if (e.hp <= 0) continue;
        if (e.stun > 0) { e.stun = Math.max(0, e.stun - dt); continue; }
        const prey = this.nearestHunter(e);
        e.face = Math.atan2(prey.y - e.y, prey.x - e.x);
        const kind = MATCH.minions[e.minion] || {}, pace = e.speed * (slowed ? MATCH.slowMove : 1);
        if (kind.stand) {
          // Stays in front of the Boss. Its shield stops hits from the front until a landing breaks it.
          const b = this.boss, a = Math.atan2(prey.y - b.y, prey.x - b.x);
          steer(this.room, e, { x: b.x + Math.cos(a) * kind.stand, y: b.y + Math.sin(a) * kind.stand }, pace, dt);
        } else if (kind.range) {
          const far = dist(e, prey);
          if (far > kind.range) steer(this.room, e, prey, pace, dt);
          else if (far < kind.range * .6) this.push(e, e.face + Math.PI, pace * dt);
          if ((e.t -= dt) <= 0) { this.bullet(e, e.face, kind.shot); e.t = kind.wait; }
        } else steer(this.room, e, prey, pace, dt);
        for (const other of this.room.mobs) if (other.id > e.id && dist(e, other) < e.r + other.r) this.push(other, Math.atan2(other.y - e.y, other.x - e.x + .01), 60 * dt);
        if (dist(prey, e) < e.r + prey.r && prey.hp > 0 && prey.jump <= 0) this.hurt(prey);
      }
      this.reap();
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
      const bullet = VoidProjectile.bullet(origin, a, speed, r, kind);
      this.room.bullets.push(bullet);
      return bullet;
    }
    settle(z) {
      if (z.kind !== 'settle') return;
      const a = PLAYER_ABILITIES.items, power = z.second ? VoidUpgrades.RULES.settlePower : 1;
      this.effect(z.x, z.y, z.r, '#ffe094');
      for (const e of this.targets()) if (dist(z, e) < z.r + e.r) {
        this.damage(e, power * (a.settleBase + Math.min(a.settleBonusCap, (z.hits[e.id] || 0) * a.settlePerHit)), 'settlement');
        this.label(e.x, e.y - 35, 'SETTLED', '#ffdf85');
      }
    }
    updateFields(dt) {
      for (const z of this.zones()) z.life -= dt;
      for (const z of this.zones()) if (z.kind === 'slow' && z.second) this.burn(z, dt);
      const expired = this.zones().filter(z => z.life <= 0);
      this.room.fields = this.zones().filter(z => z.life > 0);
      for (const z of expired) this.settle(z);
    }
    burn(z, dt) {
      const { burnEvery, burnDamage } = VoidUpgrades.RULES;
      z.burn = (z.burn ?? burnEvery) - dt;
      if (z.burn > 0) return;
      z.burn += burnEvery;
      for (const e of this.targets()) if (dist(z, e) < z.r + e.r) this.damage(e, burnDamage, 'burn');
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
            step = Math.min(d, (this.duel ? MATCH.pullSpeed : (e.type === 'boss' ? a.bossPullSpeed : a.pullSpeed) * (pull.second ? VoidUpgrades.RULES.pullForce : 1)) * dt);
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
        if (s.turn) this.steerShot(s, dt);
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
              if (s.slow) { e.slow = Math.max(e.slow, s.slow); this.label(e.x, e.y - e.r - 30, 'BRAIN FREEZE', '#bfe6ff'); }
            }
            if (s.blast) {
              this.effect(s.x, s.y, s.blast, '#ffb17e');
              VoidObjects.blast(this, s.x, s.y, s.blast);
              for (const near of this.targets()) if (near !== e && dist(near, s) < s.blast + near.r) this.damage(near, s.damage, s.kind);
            }
            if (s.bounce > 0) {
              this.echo(e, s.visited, s.kind === 'clone' ? 'clone' : 'echo');
              s.bounce = 0;
              s.life = 0;
            } else if (blocked || --s.pierce <= 0) s.life = 0;
            break;
          }
        }
        if (s.life > 0 && VoidObjects.struck(this, s, s.damage, s.kind === 'drone')) {
          s.life = 0;
          if (s.blast) {
            this.effect(s.x, s.y, s.blast, '#ffb17e');
            VoidObjects.blast(this, s.x, s.y, s.blast);
            for (const near of this.targets()) if (dist(near, s) < s.blast + near.r) this.damage(near, s.damage, s.kind);
          }
        }
      }
      this.room.shots = this.room.shots.filter(s => s.life > 0 && s.x > ARENA.left && s.x < ARENA.right && s.y > ARENA.top && s.y < ARENA.bottom);
      VoidProjectile.tickBullets(this, dt, dist, ARENA);
    }
    steerShot(s, dt) {
      const e = this.targets().sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (!e) return;
      const a = Math.atan2(s.vy, s.vx), turn = clamp(angleDiff(Math.atan2(e.y - s.y, e.x - s.x), a), -s.turn * dt, s.turn * dt), speed = Math.hypot(s.vx, s.vy);
      s.vx = Math.cos(a + turn) * speed;
      s.vy = Math.sin(a + turn) * speed;
    }
    updateHazards(dt) {
      VoidObjects.tick(this.room, dt);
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
      if (dead.length && this.duel && this.boss && !this.boss.dead && this.hunters().some(h => this.owns(h, 'sweep'))) for (const e of dead) {
        this.effect(e.x, e.y, 60, '#ffb17e');
        this.damage(this.boss, MATCH.sweep, 'shard');
      }
      this.room.mobs = this.room.mobs.filter(e => e.hp > 0);
      for (const e of dead) {
        this.landingContacts.delete(e.id);
        this.score += e.type === 'mini' ? 15 : 50;
        this.countKill(e);
        this.effect(e.x, e.y, 25, e.color);
        if (this.has('chain') && e.mark > 0 && !e.noChain) this.fragments(e);
        if (e.type === 'splitter') for (const dx of [-18, 18]) this.spawnMob('mini', this.room, nearestFree(this.room, e.x + dx, e.y, 11));
      }
    }
    updateClones(dt, aim) {
      if (this.has('detail') && !this.room.clones.some(c => c.guard)) this.leaveClone({ guard: true, life: Infinity });
      for (const c of this.room.clones) {
        c.life -= dt;
        c.t -= dt;
        if (c.guard) {
          this.updateGuard(c, dt);
          continue;
        }
        if (c.life > 0 && c.t <= 0) {
          this.beginSwing(c, typeof aim === 'function' ? aim(c) : aim, true);
          c.t = (VoidCast.find(c.who)?.hunter.attack || PLAYER_ABILITIES.melee).cycle;
        }
      }
      this.room.clones = this.room.clones.filter(c => c.life > 0);
    }
    // The Bodyguard keeps close and swings only when someone is in reach.
    updateGuard(c, dt) {
      const p = this.player, prey = this.targets().sort((a, b) => dist(a, c) - dist(b, c))[0];
      if (dist(c, p) > 52) steer(this.room, c, p, Math.max(VoidUpgrades.RULES.guardSpeed, dist(c, p) * 2.2), dt);
      if (!prey) return;
      c.face = Math.atan2(prey.y - c.y, prey.x - c.x);
      if (c.t > 0 || dist(c, prey) > PLAYER_ABILITIES.melee.range + prey.r) return;
      this.beginSwing(c, prey, true);
      c.t = PLAYER_ABILITIES.melee.cycle;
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
    // `cast` names the politician in each seat: { boss, hunters: [first, second] }.
    startDuel(hunters = 1, cast = {}) {
      const { boss, hunter } = VoidCast.DEFAULTS;
      this.beginRound({ layout: Math.floor(this.random() * VoidObjects.LAYOUTS), wins: { boss: 0, hunter: 0 }, round: 1, bossItems: [], bossWho: VoidCast.valid(cast.boss, boss), hunters: Array.from({ length: hunters }, (_, i) => ({ who: VoidCast.valid(cast.hunters?.[i], hunter), items: [], gone: false })), side: null });
      return true;
    }
    beginRound({ layout = 0, wins, round, bossItems, bossWho = VoidCast.DEFAULTS.boss, hunters, side }) {
      this.newRun();
      this.startBossPractice();
      this.duel = { layout, countdown: 3, winner: null, champion: null, phase: 'fight', timer: 0, wins, round, target: VoidMatch.TARGET, bossItems, bossWho, reveal: [], picked: [], side };
      const gap = hunters.length === 2 ? 140 : 120, line = slot => ARENA.centerY + (slot - (hunters.length - 1) / 2) * gap;
      this.room.objects = VoidObjects.match(layout + round - 1);
      this.partners = hunters.slice(1).map((_, i) => ActorState.player(PLAYER_ABILITIES, { x: this.player.x, y: line(i + 1) }));
      this.partners.forEach(p => p.inv = 0);
      this.player.y = line(0);
      this.hunters().forEach((hunter, slot) => {
        Object.assign(hunter, { slot, who: VoidCast.DEFAULTS.hunter, combo: 0, rush: 0, pardoned: false, ...hunters[slot] });
        const { hearts, speed } = VoidCast.find(hunter.who).hunter;
        Object.assign(hunter, { hp: hearts, maxhp: hearts, speed });
        if (hunter.gone) hunter.hp = 0;
      });
      const active = this.bodies().length || 1, kit = VoidCast.find(bossWho);
      Object.assign(this.boss, { who: bossWho, name: kit.name.toUpperCase(), speed: kit.boss.speed });
      this.boss.hp = this.boss.maxhp = Math.round(this.boss.maxhp * kit.boss.health * (MATCH.bossHealth[active] + MATCH.bossGrowth[active] * (round - 1)));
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
      const guards = this.bossKit().strike.kind === 'guards' || this.bossOwns('agents');
      offers.boss = VoidMatch.offer('boss', this.duel.bossItems, this.opposing('boss'), random);
      for (const hunter of this.hunters()) if (!hunter.gone) offers[hunter.slot] = VoidMatch.offer('hunter', hunter.items, this.opposing(hunter.slot), random, guards);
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
        layout: duel.layout, wins: duel.wins, round: duel.round + 1, bossItems: duel.bossItems, bossWho: duel.bossWho, side: duel.side,
        // A lost ear is half grown in the next round and whole in the one after.
        hunters: this.hunters().map(({ who, items, gone, ear }) => ({ who, items, gone, ...ear === 0 ? { ear: 1 } : {} }))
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
      this.say((duel.winner === 'boss' ? 'THE BOSS WINS ROUND ' : this.partners.length ? 'THE HUNTERS WIN ROUND ' : 'THE HUNTER WINS ROUND ') + duel.round, 4);
    }
    startBossPractice() {
      this.chapter = 3;
      this.taught = true;
      this.offer = [];
      this.events = [];
      this.setupChapter();
      this.room.mobs = [];
      this.room.objects = [];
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
      const rules = this.bossKit().slam;
      VoidBossSkills.beginSlam(this, this.boss, rules, this.nearestHunter(this.boss));
      this.practiceCooldowns.slam = this.skillCooldown('slam');
      return true;
    }
    practiceBossVolley() {
      if (!this.bossCanAct() || this.practiceCooldowns.volley > 0) return false;
      const rules = this.bossKit().volley;
      VoidBossSkills.volley(this, this.boss, rules, this.nearestHunter(this.boss));
      this.practiceCooldowns.volley = this.skillCooldown('volley');
      return true;
    }
    practiceBossStrike() {
      if (!this.bossCanAct() || this.practiceCooldowns.strike > 0) return false;
      const rules = this.bossKit().strike;
      if (rules.kind === 'guards' && !rules.wall && this.room.mobs.length >= rules.cap) return false;
      VoidBossSkills.strike(this, this.boss, rules, this.nearestHunter(this.boss));
      this.practiceCooldowns.strike = this.skillCooldown('strike');
      return true;
    }
    // Movement and jump only. The host runs this for the online Hunter, and the
    // Hunter's own device repeats it to show input at once. Returns true on landing.
    moveOnlineHunter(dt, input) {
      const hunter = this.player, wasJump = hunter.jump > 0;
      hunter.jumpCd = Math.max(0, hunter.jumpCd - dt);
      hunter.jump = Math.max(0, hunter.jump - dt);
      if (hunter.rush > 0) hunter.rush = Math.max(0, hunter.rush - dt);
      if (input.jumpPressed) this.jump();
      const mx = input.mx || 0, my = input.my || 0, n = Math.max(1, Math.hypot(mx, my)),
        stuck = hunter.jump <= 0 && this.room.puddles.some(pool => dist(pool, hunter) < pool.r),
        speed = hunter.speed * (hunter.rush > 0 ? MATCH.rushSpeed : 1) * (hunter.jump > 0 ? PLAYER_ABILITIES.jump.speedMultiplier : stuck ? MATCH.puddleSpeed : 1);
      moveBody(this.room, hunter, mx / n * speed * dt, my / n * speed * dt);
      if (!wasJump && VoidObjects.spring(this.room, hunter)) this.events.push('jump');
      if (Number.isFinite(input.aimAngle)) hunter.face = input.aimAngle;
      return wasJump && hunter.jump === 0;
    }
    updatePracticeHunter(dt, input = null) {
      const hunter = this.player,
        boss = this.boss;
      hunter.inv = Math.max(0, hunter.inv - dt);
      hunter.attackCd = Math.max(0, hunter.attackCd - dt);
      this.tickHat(hunter, dt);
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
          x: hunter.x, y: hunter.y, r: hunter.r, life: PLAYER_ABILITIES.items.cloneDuration, t: 0, face: hunter.face, slot: hunter.slot, who: hunter.who
        });
        if (input.attackPressed) this.practiceHunterAttackQueued = true;
        if ((input.attack || this.practiceHunterAttackQueued) && hunter.attackCd <= 0) {
          this.beginSwing(hunter, this.aimFor({ aimAngle: hunter.face }));
          hunter.attackCd = (VoidCast.find(hunter.who)?.hunter.attack || PLAYER_ABILITIES.melee).cycle;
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
        if (boss.stun <= 0 && this.bossSlam?.phase !== 'windup' && this.bossSlam?.kind !== 'charge') {
          const mx = input.mx || 0, my = input.my || 0, n = Math.max(1, Math.hypot(mx, my));
          const speed = boss.speed * (this.duel && boss.slow > 0 ? MATCH.slowMove : 1);
          moveBody(this.room, boss, mx / n * speed * dt, my / n * speed * dt);
          if (input.attack && this.practiceCooldowns.volley <= 0) this.practiceBossVolley();
        }
      }
      this.updatePracticeHunter(dt, inputs[0]);
      this.partners.forEach((_, i) => this.asPartner(i, () => this.updatePracticeHunter(dt, inputs[i + 1] || {})));
      VoidBossSkills.tickSlam(this, dt, dist);
      this.updateMelee(dt, inputs[0] ? origin => this.aimFor({ aimAngle: origin.face }, origin) : { x: this.boss.x, y: this.boss.y });
      if (this.duel) {
        this.updateFields(dt);
        this.updateGuards(dt);
        this.spillOil(dt);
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
          const { roster, packs, interval } = WAVES[this.chapter - 1];
          for (let i = 0; i < packs[this.wave - 1] && this.spawned < this.waveTotal; i++) this.spawnMob(roster[this.spawned++ % roster.length]);
          this.spawnTimer = interval;
        }
      }
      this.messageTime = Math.max(0, this.messageTime - dt);
      const p = this.player;
      p.inv = Math.max(0, p.inv - dt);
      p.jumpCd = Math.max(0, p.jumpCd - dt);
      p.attackCd = Math.max(0, p.attackCd - dt);
      if (p.rush > 0) p.rush = Math.max(0, p.rush - dt);
      if (this.waveBreak > 0) this.waveBreak = Math.max(0, this.waveBreak - dt);
      this.tickHat(p, dt);
      const wasJump = p.jump > 0;
      p.jump = Math.max(0, p.jump - dt);
      let mx = input.mx || 0,
        my = input.my || 0;
      const n = Math.max(1, Math.hypot(mx, my));
      let speed = p.speed * (p.rush > 0 ? VoidUpgrades.RULES.rushSpeed : 1) * (p.jump > 0 ? PLAYER_ABILITIES.jump.speedMultiplier : 1);
      if (p.jump <= 0 && this.room.puddles.some(pool => dist(pool, p) < pool.r)) speed *= .55;
      moveBody(this.room, p, mx / n * speed * dt, my / n * speed * dt);
      this.applyConveyor(p, dt);
      if (!wasJump && VoidObjects.spring(this.room, p)) this.events.push('jump');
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
        // A short breath first, so the last swing is not taken for a choice.
        if (this.waveBreak === null) {
          this.waveBreak = VoidUpgrades.RULES.waveBreak;
          this.room.bullets = [];
          this.say(`WAVE ${this.wave} CLEAR`, 2);
        } else if (this.waveBreak <= 0 && this.player.jump <= 0) {
          this.mode = 'upgrade';
          this.makeOffer();
        }
        return;
      }
      if (this.boss?.dead && this.remaining() === 0) {
        if (this.chapter === THEMES.length) this.mode = 'win';else this.beginReward();
      }
    }
    // After a wave. `offer` holds the upgrades and `offerWhy` the reason for each.
    makeOffer() {
      const picks = VoidUpgrades.offer(UPGRADES, this.items, synergy, () => this.random());
      this.offerKind = 'wave';
      this.offerWhy = picks.map(p => p.why);
      return this.offer = picks.map(p => p.u);
    }
    // After a Boss.
    makeSuperOffer() {
      this.offerKind = 'super';
      this.offerWhy = [];
      return this.offer = VoidUpgrades.superOffer(this.items, () => this.random());
    }
    // With nothing left to offer, the first choice simply goes on.
    takeOffer(i) {
      if (this.mode !== 'upgrade') return false;
      if (this.offer.length ? !this.offer[i] : i !== 0) return false;
      if (this.offer.length) this.items.push(this.offer[i].id);
      this.offer = [];
      this.mode = 'play';
      if (this.offerKind === 'super') {
        this.chapter++;
        this.setupChapter();
      } else {
        this.player.inv = Math.max(this.player.inv, PLAYER_ABILITIES.health.spawnProtection);
        if (this.wave < VoidUpgrades.RULES.waves) this.beginWave(this.wave + 1);
        else this.createCampaignBoss();
      }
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
        this.beginWave(VoidUpgrades.RULES.waves);
        this.spawned = this.waveTotal;
        this.createCampaignBoss();
      }
      this.say(`DEBUG / LEVEL ${chapter} / ${bossFight ? 'BOSS FIGHT' : 'WAVE 1'}`, 3);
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
    campaignHealth,
    SUPERS: VoidUpgrades.SUPERS,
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
