'use strict';

// Match content for player-controlled Boss games: the upgrades each side drafts
// between rounds. Arena applies them; this file has no state.
const VoidMatch = (() => {
  const TARGET = 3;
  // `counters` lists the opposing upgrades this one answers.
  const HUNTER = [
    { id: 'bounce', name: 'Bouncing Checks', icon: '↝', action: 'Every swing also throws a check', desc: 'The check flies ahead of you for 1 damage, so you can help from a distance.', counters: ['quake', 'spray'] },
    { id: 'clone', name: 'Crossfire', icon: '♊\uFE0E', action: 'Jump → leave a fighting clone', desc: 'The clone stays for 3 seconds and swings where you aim.', counters: ['armor'] },
    { id: 'settle', name: 'Final Settlement', icon: '◷', action: 'Land → hit inside → explosion', desc: 'Landing leaves a 2-second circle. Hits on the Boss inside it build a blast.', counters: ['drain'] },
    { id: 'landing', name: 'Landing Clause', icon: '↓', action: 'Land → leave a slowing zone', desc: 'The Boss moves 40% slower inside it, and for 1 second after.', counters: ['haste'] },
    { id: 'pull', name: 'Seizure Order', icon: '◎', action: 'Land → drag the Boss to you', desc: 'A Boss close to your landing is pulled toward it.', counters: ['barrage', 'haste'] },
    { id: 'chain', name: 'Default Cascade', icon: '✴', action: 'Stomp → mark the Boss', desc: 'For 3 seconds the whole team deals 50% more damage to the Boss.', counters: ['drain', 'armor'] },
    { id: 'rush', name: 'Golden Parachute', icon: '⇗', action: 'Land → run faster', desc: 'You move 45% faster for 1.5 seconds after every landing.', counters: ['oil', 'mines', 'barrage'] },
    { id: 'veto', name: 'Veto', icon: '⊘', action: 'Attack → destroy shots', desc: 'Your attack wipes out Boss shots right in front of you.', counters: ['spray'] },
    { id: 'pardon', name: 'Presidential Pardon', icon: '♥', action: 'Go down → get back up', desc: 'Once a round, you stand up again with 2 hearts.', counters: ['rage', 'drain'] },
    { id: 'sweep', name: 'Mass Layoffs', icon: '✂', action: 'Beat a minion → hurt the Boss', desc: 'A defeated minion explodes and costs the Boss 5 health. Your hits on minions do double.', counters: ['agents'], needs: 'guards' }
  ];
  const BOSS = [
    { id: 'spray', name: 'Executive Order', icon: '✺', action: '1st skill → 30% more shots', desc: 'More shots and smaller gaps.', counters: ['bounce', 'clone'] },
    { id: 'barrage', name: 'Carpet Bombing', icon: '☄', action: '2nd skill → much bigger', desc: 'More missiles, mines, guards or splashes, or a second wall.', counters: ['settle', 'bounce'] },
    { id: 'quake', name: 'Aftershock', icon: '◉', action: '3rd skill → happens twice', desc: 'A second ring or charge follows and catches Hunters who jumped too early.', counters: ['pull', 'chain'] },
    { id: 'armor', name: 'Diplomatic Immunity', icon: '⛨', action: 'Stomps no longer stagger you', desc: 'Landings still hurt, but cannot stop you, push you or cancel your 3rd skill.', counters: ['landing', 'settle'] },
    { id: 'haste', name: 'Motorcade', icon: '»', action: 'Move 25% faster', desc: 'Chase one Hunter down or get away from two.', counters: ['landing', 'clone'] },
    { id: 'drain', name: 'Tax Refund', icon: '✚', action: 'Hit a Hunter → heal', desc: 'Each heart you take gives back 8 health.', counters: ['chain', 'pull'] },
    { id: 'agents', name: 'Secret Service', icon: '♟', action: '2nd skill → also calls a minion', desc: 'A guard, a chaser or a shooter joins you. Five at most.', counters: ['clone', 'rush'] },
    { id: 'oil', name: 'Oil Spill', icon: '●', action: 'Move → leave slowing puddles', desc: 'Hunters who step in them move 40% slower. Jumping over is safe.', counters: ['settle', 'rush'] },
    { id: 'mines', name: 'Red Lines', icon: '✖', action: '3rd skill → four blasts around you', desc: 'Four warned blasts go off around you when it ends.', counters: ['landing', 'pull'] },
    { id: 'rage', name: 'Martial Law', icon: '⚡', action: 'Low health → faster skills', desc: 'Below half health, every skill comes back 30% sooner.', counters: ['chain', 'veto'] }
  ];
  const pool = side => side === 'boss' ? BOSS : HUNTER;
  const find = id => [...HUNTER, ...BOSS].find(u => u.id === id);
  // Three choices this player does not own yet. The first answers something the
  // other side already has, when such an upgrade is left.
  // `guards` says whether the Boss can call any, for upgrades that need them.
  function offer(side, owned, opposing, random, guards = false) {
    const left = pool(side).filter(u => !owned.includes(u.id) && (u.needs !== 'guards' || guards));
    for (let i = left.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [left[i], left[j]] = [left[j], left[i]];
    }
    const answer = left.findIndex(u => u.counters.some(id => opposing.includes(id)));
    if (answer > 0) left.unshift(...left.splice(answer, 1));
    return left.slice(0, 3).map(u => u.id);
  }
  return Object.freeze({ TARGET, HUNTER, BOSS, pool, find, offer });
})();
