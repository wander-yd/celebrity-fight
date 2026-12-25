'use strict';

// Shared browser state. Simulation stays in core.js.
const {
  Arena,
  ARENA,
  CONVEYORS,
  W,
  H,
  THEMES,
  UPGRADES,
  PLAYER_ABILITIES,
  synergy,
  dist,
  clamp
} = VoidArena;
const calmMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('game'),
  ctx = canvas.getContext('2d'),
  overlay = document.getElementById('overlay');
const camera = VoidCamera.create(ARENA);
const screenPointer = {
  x: 0,
  y: 0,
  active: false
};
let cameraRoom = null,
  cameraStamp = null,
  viewDpr = 1;
const game = new Arena(),
  keys = {},
  pointer = {
    x: 600,
    y: 330,
    down: false
  };
// Whether this device controls a Hunter in a match, online or against the computer.
const playsHunter = () => networkTest.isClient || game.duel?.side === 'hunter';
const attackRules = origin => VoidCast.find(origin.who)?.hunter.attack || PLAYER_ABILITIES.melee;
const kitReach = origin => attackRules(origin).reach || attackRules(origin).range;
// The politician this device plays on each side, and the seats against the computer.
const chosen = { boss: 'trump', hunter: 'trump' };
try {
  const saved = JSON.parse(window.localStorage.getItem('void-arena-cast')) || {};
  for (const side of ['boss', 'hunter']) chosen[side] = VoidCast.valid(saved[side], chosen[side]);
} catch (_) {}
const versus = { side: 'hunter', hunters: 2, others: ['random', 'random', 'random'] };
let lastView = '',
  menuPage = 'main',
  menuNotice = '',
  inputMode = 'keyboard',
  touchPointerId = null,
  jumpPointerId = null,
  attackPointerId = null,
  attackOrigin = null,
  attackDirection = null,
  attackManual = false,
  attackQueued = false,
  touchTargetId = null,
  touchOrigin = null,
  touchMove = null,
  sound = false,
  audio,
  lastHp = game.player.hp,
  lastJumpCd = 0,
  heartFlash = 0,
  jumpFlash = 0;
