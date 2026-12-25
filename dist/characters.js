'use strict';

// Playable politicians. Each one has two separate kits: one as a Hunter, one as
// the Boss. Numbers and texts live here; weapon.js, core.js and boss-skills.js
// carry them out. Edit a character here without touching the rules.
const VoidCast = (() => {
  // Donald Trump, as Hunter and in the campaign: each hit makes him bigger, and a full
  // count puts the hat on. `effect` is 'double' (double damage) or 'invincible'.
  const EGO = Object.freeze({
    hits: 20, reach: .2, hat: Object.freeze({ seconds: 6, effect: 'double' }),
    // Going down costs the ear instead. It grows back after a Boss, or after a round without it.
    earHearts: 2,
    // As the Boss: each heart he takes makes him and his shockwave bigger, up to `steps`.
    boss: Object.freeze({ steps: 5, size: .06, reach: .07, shove: 90 })
  });
  const CAST = [
    {
      id: 'trump', name: 'Donald Trump', short: 'TRUMP',
      hunter: {
        role: 'Grows with every hit', speed: 220, hearts: 5,
        // Same swing as the campaign.
        attack: { kind: 'swing', damage: 4, range: 94, arc: Math.PI * 2 / 3, cycle: .42, windup: .12, impact: .20, knock: 9 },
        third: { kind: 'check', damage: 2, speed: 470, life: .6 },
        landing: { kind: 'daze', stun: .9 },
        skills: [
          ['Cash Slam', 'A wide swing that knocks the Boss back.'],
          ['Every 3rd attack', 'Throws a check for 2 damage, so distance does not stop you.'],
          ['Landing', 'Stuns the Boss twice as long as anyone else.'],
          ['MAGA Hat', `Every hit makes him bigger, with more reach. ${EGO.hits} hits put the hat on: double damage for ${EGO.hat.seconds} seconds.`],
          ['The Ear', `Going down costs him an ear instead, and he gets up with ${EGO.earHearts} hearts. It grows back after a round without it.`]
        ]
      },
      boss: {
        role: 'Walls, minions, and a growing ego', health: 0.87, speed: 175,
        volley: { kind: 'fan', name: 'Tariffs', cooldown: 1.6, shots: 5, spread: .3, speed: 205, art: 'urine' },
        strike: { kind: 'guards', name: 'Border Wall', short: 'WALL', cooldown: 6, count: 2, cap: 4, wall: true },
        slam: { kind: 'wave', name: 'You\'re Fired', short: 'FIRED', cooldown: 4.5, windup: .6, reach: 220, speed: 320, thickness: 8 },
        skills: [
          ['Tariffs', 'Five gold coins in a fan toward the nearest Hunter.'],
          ['Border Wall', 'A wall rises between the Hunters, and two minions come: a guard, a chaser or a shooter.'],
          ['You\'re Fired', 'A wide ring that throws Hunters out. They must jump it.'],
          ['Growing Ego', 'Every heart he takes makes him and his ring bigger.']
        ]
      }
    },
    {
      id: 'biden', name: 'Joe Biden', short: 'BIDEN',
      hunter: {
        role: 'Ranged support', speed: 210, hearts: 6,
        attack: { kind: 'throw', shot: 'scoop', damage: 2.3, speed: 400, life: .68, cycle: .5, windup: .12, impact: .2, reach: 270 },
        third: { kind: 'freeze', slow: 1 },
        landing: { kind: 'shield', radius: 120, protection: 1 },
        skills: [
          ['Ice Cream', 'Throws a scoop from a safe distance.'],
          ['Every 3rd attack', 'Brain freeze: the Boss is slowed for 1 second.'],
          ['Landing', 'Protects you and a nearby teammate for 1 second.']
        ]
      },
      boss: {
        role: 'Makes a mess of the floor', health: 0.95, speed: 170,
        volley: { kind: 'dirty', name: 'Mud Sling', short: 'SLING', cooldown: 1.7, shots: 5, spread: .28, speed: 165 },
        strike: { kind: 'mess', name: 'Dirty Drop', short: 'DROP', cooldown: 4.2, radius: 55, delay: 1.2, count: 3 },
        slam: { kind: 'wave', name: 'Leak', cooldown: 5, windup: .5, reach: 165, speed: 280, thickness: 8, puddle: 95 },
        skills: [
          ['Mud Sling', 'Five shots in a fan, and one that follows a Hunter.'],
          ['Dirty Drop', 'Three warned splashes that leave slowing puddles.'],
          ['Leak', 'A short ring that leaves a large puddle around you.']
        ]
      }
    },
    {
      id: 'xi', name: 'Xi Jinping', short: 'XI',
      hunter: {
        role: 'Long reach, heavy hits', speed: 200, hearts: 7,
        attack: { kind: 'swing', damage: 4.4, range: 132, arc: .95, cycle: .68, windup: .2, impact: .3 },
        third: { kind: 'spin', range: 112 },
        landing: { kind: 'firewall', radius: 150 },
        skills: [
          ['Long Pole', 'Slow, narrow, and reaches further than any other swing.'],
          ['Every 3rd attack', 'Spins and hits everything around you.'],
          ['Landing', 'Firewall: wipes out Boss shots near you.']
        ]
      },
      boss: {
        role: 'Charges and walls', health: 1.5, speed: 170,
        volley: { kind: 'burst', name: 'Honey Shots', short: 'HONEY', cooldown: 1.5, shots: 6, speed: 310 },
        strike: { kind: 'wall', name: 'Great Wall', short: 'WALL', cooldown: 4.6, radius: 44, delay: .95, count: 7, gap: 78 },
        slam: { kind: 'charge', name: 'Charge', cooldown: 4.2, windup: .42, distance: 360, speed: 720 },
        skills: [
          ['Honey Shots', 'Fast shots aimed at the two nearest Hunters.'],
          ['Great Wall', 'A warned line of blasts that cuts the arena in two.'],
          ['Charge', 'Run straight through Hunters. They sidestep or jump.']
        ]
      }
    },
    {
      id: 'khamenei', name: 'Mojtaba Khamenei', short: 'KHAMENEI',
      hunter: {
        role: 'Drones and air strikes', speed: 215, hearts: 5,
        attack: { kind: 'throw', shot: 'drone', damage: 2.5, speed: 235, life: 1.9, cycle: .85, windup: .15, impact: .25, turn: 3.2, reach: 330 },
        third: { kind: 'twin' },
        landing: { kind: 'airstrike', radius: 70, delay: .8, damage: 5 },
        skills: [
          ['Drone', 'Slow to launch, but steers itself toward the target.'],
          ['Every 3rd attack', 'Launches two drones.'],
          ['Landing', 'Calls a missile on the spot. It only hurts the Boss side.']
        ]
      },
      boss: {
        role: 'Bullets and missiles', health: 1.45, speed: 180,
        volley: { kind: 'ring', name: 'Volley', cooldown: 1.3 },
        strike: { kind: 'missile', name: 'Missile', cooldown: 3.2 },
        slam: { kind: 'wave', name: 'Shockwave', short: 'SLAM', cooldown: 4.5, windup: .55, reach: 190, speed: 300, thickness: 8 },
        skills: [
          ['Volley', 'A ring of shots in every direction.'],
          ['Missile', 'A warned missile on each of the two nearest Hunters.'],
          ['Shockwave', 'A ring around you. Hunters must jump it.']
        ]
      }
    },
    {
      id: 'putin', name: 'Vladimir Putin', short: 'PUTIN',
      hunter: {
        role: 'Judo: fast hands, heavy stomps', speed: 230, hearts: 6,
        attack: { kind: 'swing', damage: 3.7, range: 84, arc: 1.9, cycle: .3, windup: .07, impact: .13 },
        third: { kind: 'toss', distance: 105 },
        landing: { kind: 'stomp', radius: 125, damage: 3 },
        skills: [
          ['Jabs', 'Short and very fast.'],
          ['Every 3rd attack', 'Judo throw: tosses the Boss behind you.'],
          ['Landing', 'A wide stomp that still hits from further away.']
        ]
      },
      boss: {
        role: 'Mines and a long charge', health: 1.05, speed: 175,
        volley: { kind: 'double', name: 'Cold Front', short: 'FRONT', cooldown: 1.9, shots: 8, slow: 115, fast: 185 },
        strike: { kind: 'mines', name: 'Minefield', short: 'MINES', cooldown: 5, count: 3, cap: 7, radius: 62, trigger: 44, fuse: .55, life: 12 },
        slam: { kind: 'charge', name: 'Bear Ride', short: 'BEAR', cooldown: 5, windup: .65, distance: 430, speed: 600 },
        skills: [
          ['Cold Front', 'Two rings of shots, one slow and one fast.'],
          ['Minefield', 'Drops mines that wait for a Hunter to come close.'],
          ['Bear Ride', 'A long charge across the arena.']
        ]
      }
    },
    {
      id: 'kim', name: 'Kim Jong Un', short: 'KIM',
      hunter: {
        role: 'Slow rockets, big blasts', speed: 205, hearts: 6,
        attack: { kind: 'throw', shot: 'rocket', damage: 4.3, speed: 330, life: .95, cycle: .9, windup: .2, impact: .32, reach: 300, blast: 60 },
        third: { kind: 'big', damage: 7, blast: 95 },
        landing: { kind: 'rush', radius: 140, duration: 1.5 },
        skills: [
          ['Rocket', 'Slow to fire. The blast hits everything near it.'],
          ['Every 3rd attack', 'A bigger rocket with a bigger blast.'],
          ['Landing', 'Parade: you and nearby teammates run faster for 1.5 seconds.']
        ]
      },
      boss: {
        role: 'Rockets from every side', health: 1.3, speed: 170,
        volley: { kind: 'seekers', name: 'Seekers', cooldown: 2, shots: 4, speed: 160 },
        strike: { kind: 'salvo', name: 'Salvo', cooldown: 4.4, count: 6, gap: 82, radius: 50, delay: .9, step: .14 },
        slam: { kind: 'wave', name: 'Shockwave', short: 'SLAM', cooldown: 4.8, windup: .5, reach: 180, speed: 330, thickness: 8 },
        skills: [
          ['Seekers', 'Three slow shots that follow a Hunter.'],
          ['Salvo', 'Missiles walk in a line from you through a Hunter.'],
          ['Shockwave', 'A quick ring around you. Hunters must jump it.']
        ]
      }
    }
  ];
  const find = id => CAST.find(c => c.id === id);
  // Anything unknown, such as an odd network message, becomes the default.
  const valid = (id, fallback) => find(id) ? id : fallback;
  return Object.freeze({ CAST, EGO, find, valid, DEFAULTS: Object.freeze({ boss: 'khamenei', hunter: 'trump' }) });
})();
