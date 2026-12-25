'use strict';

// Campaign upgrades that came with the three-wave levels, and the rule for what
// is offered. The six original upgrades live in core.js. This file has no state.
const VoidUpgrades = (() => {
  // An upgrade can be taken twice; the second copy adds what `SECOND` says.
  const MAX_LEVEL = 2;
  const RULES = Object.freeze({
    waves: 3, waveBreak: 1.1,
    pullRadius: 140, pullForce: 2,
    settleRadius: 120, settlePower: 2,
    burnEvery: .6, burnDamage: 2,
    markBonus: 1.5,
    rushSpeed: 1.45, rushTime: 1.5, rushTimeMore: 3,
    vetoReach: 100, vetoDamage: 3, vetoSpeed: 330,
    pardonHearts: 2, pardonHeartsMore: 4,
    donorEvery: 14, donorEveryMore: 8,
    spinReach: 1.15,
    towerRadius: 115, towerDamage: 7,
    nukeEvery: 5, nukeDamage: 9,
    termCooldown: .5,
    backlashRadius: 170, backlashDamage: 14,
    guardSpeed: 250
  });
  const r = RULES;
  const EXTRA = [{
    id: 'rush', name: 'Golden Parachute', en: 'Golden Parachute', icon: '⇗', general: true, action: 'Land → run faster',
    desc: `You run ${Math.round((r.rushSpeed - 1) * 100)}% faster for ${r.rushTime} seconds after every landing.`
  }, {
    id: 'veto', name: 'Veto', en: 'Veto', icon: '⊘', general: true, action: 'Attack → destroy shots',
    desc: 'Your swing wipes out enemy shots right in front of you.'
  }, {
    id: 'pardon', name: 'Presidential Pardon', en: 'Presidential Pardon', icon: '♥', general: true, action: 'Go down → get back up',
    desc: `Once a level, you stand up again with ${r.pardonHearts} hearts.`
  }, {
    id: 'donor', name: 'Campaign Donors', en: 'Campaign Donors', icon: '✚', general: true, action: 'Beat enemies → win hearts back',
    desc: `Every ${r.donorEvery} enemies you beat give back 1 heart.`
  }];
  const SECOND = {
    pull: { action: 'Land → pull from much further', desc: 'The pull reaches half as far again and drags twice as hard.' },
    settle: { action: 'Land → bigger, double explosion', desc: 'The circle is larger and its blast does double damage.' },
    bounce: { action: 'Swing → echo hits two enemies', desc: 'Every echo flies on to one more enemy.' },
    clone: { action: 'Jump and land → two clones', desc: 'Landing leaves a second fighting clone.' },
    landing: { action: 'Land → the zone burns', desc: `The slowing zone also burns: ${r.burnDamage} damage every ${r.burnEvery} seconds.` },
    chain: { action: 'Marked → takes 50% more damage', desc: 'Everything you do to a marked enemy or Boss hurts 50% more.' },
    rush: { action: 'Land → run for twice as long', desc: `The run lasts ${r.rushTimeMore} seconds, so you hardly ever slow down.` },
    veto: { action: 'Attack → send shots back', desc: `Shots you swing at fly back for ${r.vetoDamage} damage.` },
    pardon: { action: 'Go down → come back stronger', desc: `You stand up with ${r.pardonHeartsMore} hearts and clear every shot around you.` },
    donor: { action: 'Hearts come back sooner', desc: `Every ${r.donorEveryMore} enemies you beat give back 1 heart.` }
  };
  // Dropped only by a Boss. Each one changes how the rest of the run is played.
  const SUPERS = [{
    id: 'landslide', name: 'Landslide', icon: '↻', action: 'Swing → hit all around you',
    desc: 'Your swing becomes a full circle with a little more reach. No need to aim.'
  }, {
    id: 'tower', name: 'Golden Tower', icon: '▲', action: 'Land → huge impact',
    desc: `Your landing hits almost twice as wide for ${r.towerDamage} damage. Jump into the crowd.`
  }, {
    id: 'term', name: 'Second Term', icon: '⇈', action: 'Jump → ready twice as fast',
    desc: 'Your jump comes back in half the time, and so does everything that happens when you land.'
  }, {
    id: 'nuke', name: 'Nuclear Option', icon: '☢', action: `Every ${r.nukeEvery}th landing → hit everyone`,
    desc: `Every ${r.nukeEvery}th landing hits every enemy in the arena for ${r.nukeDamage} damage and clears all shots.`
  }, {
    id: 'detail', name: 'Bodyguard', icon: '♟', action: 'A second you, all the time',
    desc: 'A clone follows you for the rest of the run and swings at the nearest enemy.'
  }, {
    id: 'backlash', name: 'Retaliatory Tariffs', icon: '✸', action: 'Get hit → explode',
    desc: `Losing a heart blasts everything near you for ${r.backlashDamage} damage and clears the shots around you.`
  }];
  const level = (owned, id) => owned.filter(x => x === id).length;
  const find = (list, id) => list.find(u => u.id === id) || SUPERS.find(u => u.id === id);
  // What a card says for the copy this player would get, or has.
  const text = (u, copy) => copy > 1 && SECOND[u.id] ? SECOND[u.id] : u;
  // Three different choices: one that fits the build, one useful to any build and
  // one surprise. A slot with nothing left falls back to whatever remains.
  function offer(list, owned, synergy, random) {
    const left = list.filter(u => level(owned, u.id) < MAX_LEVEL);
    const out = [];
    const pick = (why, test) => {
      const pool = left.filter(u => !out.some(o => o.u === u)), fit = pool.filter(test), from = fit.length ? fit : pool;
      if (from.length) out.push({ u: from[Math.floor(random() * from.length)], why: fit.length ? why : '' });
    };
    pick('FITS YOUR BUILD', u => owned.length > 0 && (level(owned, u.id) > 0 || owned.some(id => synergy(id, u.id))));
    pick('GOOD WITH ANYTHING', u => !!u.general);
    pick('SOMETHING NEW', u => !level(owned, u.id));
    return out;
  }
  function superOffer(owned, random) {
    const left = SUPERS.filter(u => !level(owned, u.id)), out = [];
    while (left.length && out.length < 3) out.push(left.splice(Math.floor(random() * left.length), 1)[0]);
    return out;
  }
  return Object.freeze({ RULES, MAX_LEVEL, EXTRA, SECOND, SUPERS, level, find, text, offer, superOffer });
})();
