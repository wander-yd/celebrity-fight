'use strict';

// Synthesised sound effects, no audio files. Plays only; reads no combat state.
const VoidSound = (() => {
  const KEY = 'void-arena-sound';
  let output = null, noise = null;
  const lastPlayed = {};
  function open() {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    if (output) return;
    // The compressor keeps crowded fights from clipping.
    const limiter = audio.createDynamicsCompressor();
    output = audio.createGain();
    output.gain.value = 1.3;
    output.connect(limiter);
    limiter.connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  function fade(source, volume, delay, length) {
    const gain = audio.createGain(), at = audio.currentTime + delay;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(gain);
    gain.connect(output);
    return at;
  }
  function note(type, from, to, length, volume, delay = 0) {
    const osc = audio.createOscillator(), at = fade(osc, volume, delay, length);
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.start(at);
    osc.stop(at + length);
  }
  function burst(filter, from, to, length, volume, delay = 0) {
    const source = audio.createBufferSource(), shape = audio.createBiquadFilter(), at = audio.currentTime + delay;
    source.buffer = noise;
    source.connect(shape);
    shape.type = filter;
    shape.frequency.setValueAtTime(from, at);
    shape.frequency.exponentialRampToValueAtTime(to, at + length);
    fade(shape, volume, delay, length);
    source.start(at);
    source.stop(at + length);
  }
  const effects = {
    click() { note('square', 520, 700, .05, .3); },
    swing() { burst('bandpass', 700, 2400, .14, .8); },
    // A paper slap over a low thump.
    hit(v) { burst('highpass', 1800 * v, 900, .06, .5); note('sine', 190 * v, 55, .13, .8); },
    bossHit(v) { burst('bandpass', 1500 * v, 400, .09, .7); note('sine', 140 * v, 40, .2, 1); note('square', 90, 45, .08, .15); },
    block(v) { note('square', 1250 * v, 1100, .09, .22); note('triangle', 1870 * v, 1750, .16, .3); },
    kill(v) { burst('bandpass', 1100, 300, .12, .6); note('sine', 220 * v, 45, .18, .9); note('square', 880, 880, .05, .1, .05); note('square', 1320, 1320, .09, .1, .1); },
    hurt() { note('sawtooth', 320, 70, .26, .35); burst('lowpass', 1200, 200, .16, .6); },
    jump() { note('triangle', 260, 560, .14, .45); },
    land() { note('sine', 120, 38, .2, .95); burst('lowpass', 900, 150, .14, .55); },
    blast() { burst('lowpass', 1500, 80, .45, .95); note('sine', 90, 30, .4, .9); },
    slam() { note('square', 75, 40, .32, .22); note('sine', 95, 35, .35, .8); },
    ready() { note('triangle', 880, 880, .07, .22); note('triangle', 1320, 1320, .12, .22, .07); },
    phase() { note('sawtooth', 160, 420, .28, .2); note('sawtooth', 165, 430, .28, .2, .06); },
    bossdead() { burst('lowpass', 2000, 60, .5, .9); for (const [i, f] of [523, 659, 784, 1047].entries()) note('square', f, f, .18, .13, .16 + i * .09); }
  };
  function play(name) {
    if (!sound) return;
    try {
      open();
      // Hits in one swing share a sound instead of stacking up.
      if (audio.currentTime - (lastPlayed[name] ?? -1) < .045) return;
      lastPlayed[name] = audio.currentTime;
      effects[name]?.(.92 + Math.random() * .16);
    } catch (_) {}
  }
  function toggle() {
    sound = !sound;
    try { window.localStorage.setItem(KEY, sound ? 'on' : 'off'); } catch (_) {}
    play('click');
  }
  try { sound = window.localStorage.getItem(KEY) === 'on'; } catch (_) {}
  // Browsers keep audio silent until the first touch or key of each visit.
  function bind() {
    for (const event of ['pointerup', 'keydown']) window.addEventListener(event, () => {
      if (sound) try { open(); } catch (_) {}
    });
  }
  return Object.freeze({ play, toggle, bind, names: Object.freeze(Object.keys(effects)) });
})();
