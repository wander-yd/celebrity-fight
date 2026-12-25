'use strict';

// Stage-one poster artwork: sprites, scenery and presentation-only motion.
// Everything is lit from the upper left. Reads combat state, never changes it.
const VoidArt = (() => {
  const INK = '#15122c', TAU = Math.PI * 2;
  // Without Path2D the caller keeps the plain drawing in render.js.
  const supported = typeof Path2D === 'function' && typeof DOMMatrix === 'function';
  const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // --- Colour and shading ---------------------------------------------------
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const hex = v => '#' + v.map(n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((n, i) => n + (q[i] - n) * k)); };
  // Shadows drift toward violet instead of grey, as in printed posters.
  const shadeOf = c => { const [r, g, b] = rgb(c); return hex([r * .64, g * .54, b * .72 + 14]); };
  const oval = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`;
  const starPath = (x, y, outer, inner, points = 5) => {
    let d = '';
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points, r = i % 2 ? inner : outer;
      d += (i ? 'L' : 'M') + (x + Math.cos(a) * r).toFixed(2) + ' ' + (y + Math.sin(a) * r).toFixed(2);
    }
    return d + 'Z';
  };
  // Shapes: [path, colour, options]. Options: s = shade depth, h = highlight depth,
  // inner = no outer contour, flat = no shading, line = width of a stroke-only detail.
  function paint(g, shapes, contour = 2.7) {
    const paths = shapes.map(([d]) => new Path2D(d));
    g.lineJoin = g.lineCap = 'round';
    // One heavy contour around the whole figure, heavier on the side away from the light.
    g.save();
    g.translate(.35, .45);
    g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = contour;
    shapes.forEach(([, , o = {}], i) => { if (!o.inner && !o.line) g.stroke(paths[i]); });
    g.restore();
    shapes.forEach(([, color, o = {}], i) => {
      const path = paths[i];
      if (o.line) {
        g.strokeStyle = color;
        g.lineWidth = o.line;
        g.stroke(path);
        return;
      }
      g.fillStyle = color;
      g.fill(path);
      if (!o.flat) {
        const depth = o.s ?? 2, light = o.h ?? .8;
        const crescent = (dx, dy, fill) => {
          const area = new Path2D();
          area.rect(-400, -400, 800, 800);
          area.addPath(path, new DOMMatrix().translate(dx, dy));
          g.fillStyle = fill;
          g.fill(area, 'evenodd');
        };
        g.save();
        g.clip(path);
        crescent(-depth * 1.5, -depth * 1.25, mix(color, shadeOf(color), .5));
        crescent(-depth * .8, -depth * .8, shadeOf(color));
        // Cool light bouncing off the carpet keeps shadow edges from going flat.
        crescent(-.45, -.45, mix(shadeOf(color), '#6f8fe8', .42));
        if (light) crescent(light, light, mix(color, '#fff6d8', .55));
        g.restore();
      }
      if (o.inner !== 'bare') {
        g.strokeStyle = mix(shadeOf(color), INK, .62);
        g.lineWidth = o.w ?? .65;
        g.stroke(path);
      }
    });
  }

  // --- Sprites: [x, y, width, height] box in art units, then shapes ----------
  const SKIN = '#ffa65c', NAVY = '#33539b', HAIR = '#ffcf57', PALE = '#f4c9a6', SUIT = '#3f69ae', WHITE = '#fbf7ec';
  const inner = { inner: true }, bare = { inner: 'bare', flat: true };
  const mobFace = (y, brow, mouth) => [
    [oval(-3.9, y, 3.3, 3.8) + oval(4.6, y, 3.3, 3.8), '#ffffff', { inner: true, flat: true }],
    [oval(-2.7, y + .8, 1.5, 2) + oval(5.8, y + .8, 1.5, 2), INK, bare],
    [oval(-3.2, y, .55, .7) + oval(5.3, y, .55, .7), '#ffffff', bare],
    [`M-8.4 ${y - 5}L-1.2 ${y - 2.3}M9.3 ${y - 5}L2.2 ${y - 2.3}`, brow, { line: 1.9 }],
    ...mouth
  ];
  const fangs = y => [
    [`M-4.6 ${y}Q.6 ${y - 1.6} 6 ${y}Q3.8 ${y + 4.4} .6 ${y + 4.4}Q-3 ${y + 4.4} -4.6 ${y}Z`, '#571a36', { inner: true, flat: true }],
    [`M-3 ${y - .2}l1.2 2l1.2 -2.3ZM2 ${y - .5}l1.2 2.2l1.2 -2Z`, '#ffffff', bare]
  ];
  const ART = {
    heroLeg: [[-8, -4, 18, 17], [
      ['M-3.2 -2H3.2L3.4 6H-3.2Z', '#26386d', { s: 1.4 }],
      ['M-3.8 4.6H3Q7.4 5 7.6 8.4H-4Z', '#2a2140', { s: .9 }]
    ]],
    heroBody: [[-16, -27, 32, 26], [
      ['M-9.5 -20Q-11.8 -12 -11 -4.4Q0 -1.6 11 -4.4Q11.8 -12 9.5 -20Q0 -23 -9.5 -20Z', NAVY, { s: 2.6 }],
      ['M-3.4 -20.5H7L2.6 -8.4Z', WHITE, { s: .9, inner: true }],
      ['M-3.6 -20.8L-7 -17.6L-4.6 -15.6L-5.4 -14.2L1.8 -6.4Z', '#4468b8', { s: .8, inner: true }],
      ['M7.2 -20.8L9.6 -17.6L7.6 -15.4L8.2 -14L2.9 -6.4Z', '#294586', { s: .8, inner: true }],
      ['M.9 -19.6H4.1L3.6 -17L5.6 -6.4L2.7 -2.2L-.2 -6.4L1.4 -17Z', '#e63a40', { s: 1, inner: true }],
      [starPath(-5.6, -12.6, 1.1, .5), '#ffe08a', bare],
      ['M-8.6 -8.6h4', '#223a75', { line: .7 }], [oval(5.6, -5.4, .6), '#1c2f61', bare]
    ]],
    heroBack: [[-16, -27, 32, 26], [
      ['M-9.5 -20Q-11.8 -12 -11 -4.4Q0 -1.6 11 -4.4Q11.8 -12 9.5 -20Q0 -23 -9.5 -20Z', NAVY, { s: 2.6 }],
      ['M0 -19V-3.4M-6.5 -20Q0 -15.4 6.5 -20', '#223a75', { line: .8 }]
    ]],
    heroHead: [[-20, -28, 40, 32], [
      [oval(-11, -10.2, 2.4, 3.3), SKIN, { s: .9 }],
      ['M-10.8 -18Q-12.2 -4.6 -6.6 -1.2Q1.2 2.4 8.4 -1Q12.6 -4 11 -18Z', SKIN, { s: 2.5, h: 1 }],
      ['M-5.6 -1.4Q1.4 .4 7.6 -1.6Q4.4 .9 1 .8Q-3 .8 -5.6 -1.4Z', '#e98443', bare],
      [oval(-2.5, -10.6, 3.4, 2.5) + oval(6.3, -10.6, 3.2, 2.5), '#ffd2a0', bare],
      ['M-5.4 -10.4Q-2.6 -13 .4 -10.4Q-2.4 -8.6 -5.4 -10.4ZM3.6 -10.4Q6.6 -13 9 -10.4Q6.6 -8.6 3.6 -10.4Z', '#ffffff', { flat: true, inner: true }],
      [oval(-1.7, -10.6, 1.25, 1.35) + oval(7, -10.6, 1.25, 1.35), '#234a94', bare],
      [oval(-1.4, -10.4, .6) + oval(7.3, -10.4, .6), INK, bare],
      ['M-6.6 -14.4Q-3 -14.8 .8 -12.4M10 -14.6Q6.6 -14.8 3.6 -12.4', '#c37d1c', { line: 1.7 }],
      ['M2.4 -9.8Q5.4 -7 2.6 -6.2Q1.2 -6 .8 -6.6', '#c8602b', { line: 1 }],
      ['M-1.4 -3.8Q1 -5.2 2.8 -4.5Q5 -5.2 7.2 -3.8Q5 -2 2.8 -2Q.4 -2 -1.4 -3.8Z', '#c95349', { s: .5, h: .3, inner: true }],
      ['M-.6 -3.6Q3 -4.1 6.4 -3.7', '#6d1e2b', { line: .7 }],
      ['M-14.6 -11.4Q-18.4 -23.4 -7.4 -26Q5.6 -29.4 13.4 -22.6Q17.6 -18 13.2 -12.6Q12.6 -15.4 10.4 -16.6Q12 -14.8 9.8 -14.9Q1.6 -17.4 -7 -14.4Q-9.6 -12.4 -9.8 -7.6Q-13.6 -7.2 -14.6 -11.4Z', HAIR, { s: 2.3, h: 1.1 }],
      ['M-13.4 -14Q-13.6 -21.6 -4 -22.6Q6.4 -24 12.4 -18.6Q4 -21.4 -3.4 -19.6Q-10.6 -18.2 -13.4 -14Z', '#ffe58d', bare],
      ['M-10.6 -22.8Q0 -27 10.8 -22.4M-12.6 -12.6Q-9.4 -17.4 -1.6 -17.8Q5 -18.2 11.6 -15.6M-13.2 -10.6Q-11.6 -14 -8.6 -15.4', '#d8922a', { line: .8 }]
    ]],
    heroHeadBack: [[-20, -28, 40, 32], [
      [oval(-10.8, -9.4, 2.3, 3.1) + oval(10.8, -9.4, 2.3, 3.1), SKIN, { s: .8 }],
      ['M-9 -9Q-8.6 .6 0 .8Q8.6 .6 9 -9Z', '#ef9450', { s: 1.8 }],
      ['M-14 -12Q-16.4 -24 -4.6 -26.2Q7 -28.4 13 -21.6Q16.6 -16 12.4 -8Q9.4 -2.8 6 -4.2Q0 -1.4 -6 -4.2Q-11.8 -4 -14 -12Z', HAIR, { s: 2.6, h: 1.1 }],
      ['M-11.4 -17Q-7.6 -8 -5 -5.4M-4.6 -21Q-1.6 -11 -.4 -4M4 -21.6Q4.6 -11 5 -5.4M10.4 -18Q10 -11 8.6 -6.4', '#d8922a', { line: .8 }],
      ['M-12 -17.6Q-9 -23.6 -1 -24Q-7.4 -20.6 -9.4 -14.6Z', '#ffe58d', bare]
    ]],
    heroArm: [[-6, -4, 13, 18], [
      ['M-2.8 -1.6Q0 -3.2 2.8 -1.6L3 7.6H-3Z', NAVY, { s: 1.2 }],
      ['M-3 6.4H3V8.6H-3Z', WHITE, { s: .5, inner: true }],
      [oval(0, 10.2, 2.7, 2.5), SKIN, { s: .9 }]
    ]],
    fist: [[-5, -5, 10, 10], [[oval(0, 0, 3.2, 3), SKIN, { s: 1 }], ['M-.6 -2.4Q1 -1 .8 1', '#c8602b', { line: .7 }]]],
    // The bundle is in world pixels: 46 by 26, held at its left edge.
    cash: [[-4, -18, 56, 36], [
      ['M1 -13H45Q46 -13 46 -12V12Q46 13 45 13H1Q0 13 0 12V-12Q0 -13 1 -13Z', '#b7de84', { s: 1.6, h: 1.1 }],
      ['M3.4 -9.8H42.6V9.8H3.4Z', '#4d8652', { line: 1 }],
      [oval(35, 0, 6, 7.6), '#93c56e', { inner: true, s: 1 }],
      [starPath(35, 0, 4, 1.7), '#4d8652', bare],
      ['M14.2 -4.4Q10.8 -7 8.2 -4.6Q6.6 -1.2 10.8 -.2Q15.4 1 13.8 4.4Q11.2 7 7.4 4.6M10.9 -8.2V8.2', '#2f6540', { line: 1.9 }],
      ['M20 -13.6H28V13.6H20Z', '#ffe9ae', { s: 1.3, inner: true }],
      ['M22 -9V9', '#d9b45f', { line: .8 }]
    ], 3.4],
    bossLeg: [[-8, -4, 18, 18], [
      ['M-3.3 -2H3.3L3 7H-3Z', PALE, { s: 1.3 }],
      ['M-3.8 5.4H3Q7.6 5.8 7.8 9.4H-4Z', '#33294a', { s: .9 }]
    ]],
    bossBody: [[-18, -33, 36, 34], [
      ['M-10.4 -26Q-12.8 -18 -11.6 -11H11.6Q12.8 -18 10.4 -26Q0 -29.4 -10.4 -26Z', SUIT, { s: 2.8 }],
      ['M-5 -26.6H5.8L.8 -12.6Z', WHITE, { s: 1, inner: true }],
      ['M-5.2 -26.8L-8.8 -23L-6.4 -21L-7 -19.4L-.2 -11.4Z', '#5682c8', { s: .8, inner: true }],
      ['M6 -26.8L9.4 -23L7.2 -21L7.8 -19.4L1.6 -11.4Z', '#335896', { s: .8, inner: true }],
      ['M-1.2 -25.6H2.2L1.8 -23L3.4 -14L.6 -10.6L-2.2 -14L-.7 -23Z', '#79b2f2', { s: .8, inner: true }],
      ['M-13 -13.4Q0 -9.6 13 -13.4Q13.6 -3.4 6 -1.6Q.4 .6 -6 -1.6Q-13.6 -3.4 -13 -13.4Z', '#ffffff', { s: 2.5, h: 0 }],
      ['M-10 -8Q-7 -5 -6.4 -1.8M10 -8Q7 -5 6.4 -1.8M-3.6 -4Q0 -2.4 3.8 -4', '#a9c4d8', { line: .8 }],
      ['M-13.6 -13.6L-7 -12.2L-7.4 -7.8L-13.4 -9ZM13.6 -13.6L7 -12.2L7.4 -7.8L13.4 -9Z', '#74bfe6', { s: .8, inner: true }]
    ]],
    bossHead: [[-19, -33, 38, 37], [
      [oval(-10.6, -11.8, 2.3, 3.5), PALE, { s: .9 }],
      ['M-10.4 -21Q-11.8 -4 -6.6 -1Q.6 2.2 7.6 -1Q12 -4 10.6 -21Z', PALE, { s: 2.6, h: 1 }],
      ['M-11.8 -13Q-15.2 -26.4 -5.4 -28.6Q8 -31.6 12.6 -24Q14.6 -18.6 11.6 -12.8Q10 -15 9.8 -19Q.6 -17 -7.6 -20Q-9.8 -17.4 -9.8 -12.6Z', '#fbfbfa', { s: 2, h: 0 }],
      ['M-7.6 -24.6Q1.4 -27.4 9.6 -22.6M-9.6 -20.6Q-3 -23.6 6 -21.8', '#bcc6d8', { line: .85 }],
      ['M-8.8 -7.6Q-7 -6.2 -6.4 -4M9.8 -7.8Q8.4 -6.4 7.8 -4.4', '#d69c79', { line: .7 }],
      ['M-9.2 -15H.2Q.1 -8 -4.4 -8Q-9 -8 -9.2 -15ZM2 -15H10.8Q10.6 -8 6.4 -8Q2.2 -8 2 -15Z', '#25304f', { inner: true, s: 1, h: 0, w: 1.1 }],
      ['M-7.6 -13.8H-4L-6.4 -9.8Q-7.6 -11 -7.6 -13.8ZM3.6 -13.8H6.4L4.6 -10Q3.6 -11.4 3.6 -13.8Z', '#8fc4f7', bare],
      ['M-10.6 -15.2H11', '#e3b553', { line: 1.1 }],
      ['M1.2 -9.6Q3.8 -6.6 1.2 -6', '#c98a66', { line: 1 }],
      ['M-5.2 -4.8Q1 -3.4 7.2 -5.2Q5.6 -.4 1 -.4Q-3.6 -.4 -5.2 -4.8Z', '#ffffff', { inner: true, flat: true, w: .9 }],
      ['M-4.2 -2.8Q1 -1.8 6.2 -3M-1.6 -4.2V-.9M1 -4V-.5M3.6 -4.3V-1', '#b9c0cc', { line: .4 }]
    ]],
    bossArm: [[-6, -4, 13, 19], [
      ['M-3 -1.6Q0 -3.4 3 -1.6L3.1 8.4H-3.1Z', SUIT, { s: 1.3 }],
      ['M-3.1 7.2H3.1V9.4H-3.1Z', WHITE, { s: .5, inner: true }],
      [oval(0, 11.2, 2.9, 2.7), PALE, { s: .9 }]
    ]],
    mobFoot: [[-6, -4, 13, 8], [['M-3.6 -1Q0 -3.4 4 -1Q5.4 1.8 3.6 2H-3.4Q-5 1.4 -3.6 -1Z', '#4b3b5c', { s: .8 }]]],
    chaser: [[-20, -33, 40, 34], [
      ['M-9.6 -17Q-14.6 -23 -12.4 -29.6Q-7 -26.6 -4.6 -20.4ZM10 -17Q15 -23 12.8 -29.6Q7.4 -26.6 5 -20.4Z', '#fff0c4', { s: 1.3 }],
      ['M-13.4 -10Q-14 -21.6 0 -21.8Q14 -21.6 13.4 -10Q12.6 -.8 0 -.8Q-12.6 -.8 -13.4 -10Z', '#a5d94f', { s: 3, h: 1.2 }],
      ...mobFace(-12.4, '#3f6a26', fangs(-6.6))
    ]],
    shooter: [[-21, -35, 44, 36], [
      ['M-2 -20Q-3.6 -27 -.4 -30.6Q2.4 -27 1.6 -20Z', '#a8407c', { s: 1 }],
      [oval(-.4, -31.4, 2.2), '#ffe27a', { s: .7 }],
      ['M-13.6 -10.4Q-13.4 -22.4 0 -22.4Q13.4 -22.4 13.6 -10.4Q12.8 -.8 0 -.8Q-12.8 -.8 -13.6 -10.4Z', '#f186c2', { s: 3, h: 1.2 }],
      ...mobFace(-13.8, '#8f2f69', []),
      ['M1.6 -8.8L15.4 -12.4V.4L1.6 -3.2Z', '#e8ecf4', { s: 1.6 }],
      [oval(15.4, -6, 2.1, 6.4), '#d93a3f', { s: 1 }],
      [oval(15.6, -6, 1.1, 4.3), '#6d1b2c', bare]
    ]],
    charger: [[-26, -34, 52, 35], [
      ['M-11 -17Q-20.6 -17.4 -22.6 -28.6Q-14.6 -27.4 -7.6 -22ZM12 -17Q21.6 -17.4 23.6 -28.6Q15.6 -27.4 8.6 -22Z', '#fff0c4', { s: 1.7 }],
      ['M-16 -10Q-17.4 -23.6 0 -24Q17.4 -23.6 16 -10Q15 -.8 0 -.8Q-15 -.8 -16 -10Z', '#f2854a', { s: 3.4, h: 1.2 }],
      ['M-6 -23.4Q0 -29.4 7 -23.4Q3 -20.2 0 -21Q-3 -20.2 -6 -23.4Z', '#a44124', { s: 1 }],
      ...mobFace(-14.6, '#8b3117', []),
      ['M-7.6 -7.6Q.8 -11 9.2 -7.6Q9.4 -1.6 .8 -1.6Q-7.8 -1.6 -7.6 -7.6Z', '#ffc191', { s: 1.4, inner: true }],
      [oval(-2.4, -6, 1.2, 1.6) + oval(4, -6, 1.2, 1.6), '#7a2c18', bare],
      ['M-1.4 -4Q.8 .6 3 -4', '#ffd65c', { line: 1.3 }]
    ]],
    shield: [[-20, -36, 40, 37], [
      ['M-14 -11Q-14.6 -24.4 0 -24.6Q14.6 -24.4 14 -11Q13 -.8 0 -.8Q-13 -.8 -14 -11Z', '#5fbfd0', { s: 3.1, h: 1.2 }],
      ...mobFace(-13.2, '#1d5f74', [['M-4 -5.8Q.6 -7.4 5.2 -5.8', '#173f50', { line: 1.4 }]]),
      ['M-14.8 -18.4Q-14.6 -31.8 0 -32Q14.6 -31.8 14.8 -18.4Q8 -22.4 0 -22.4Q-8 -22.4 -14.8 -18.4Z', '#d8dfec', { s: 2.4, h: 1 }],
      [starPath(.4, -26.4, 3.3, 1.4), '#2f569f', bare]
    ]],
    // Riot plate in world pixels, drawn along the guarded side of the enemy.
    plate: [[-24, -31, 48, 40], [
      ['M-18 -24Q0 -28 18 -24V-3Q12 5 0 7Q-12 5 -18 -3Z', '#9fe0ee', { s: 2.4, h: 1.4 }],
      ['M-14 -20.4Q0 -23.6 14 -20.4V-4Q9 1.6 0 3.2Q-9 1.6 -14 -4Z', '#e8fbff', { line: 1.2 }],
      [starPath(0, -9.6, 7, 3), '#ffffff', { inner: true, s: .9 }]
    ], 3.4],
    drop: [[-12, -8, 22, 16], [['M7 0Q6.6 5.6 .6 5.6Q-4.4 5.2 -9.6 0Q-4.4 -5.2 .6 -5.6Q6.6 -5.6 7 0Z', '#ffd935', { s: 1.4, h: 1 }], [oval(2.2, -2.2, 1.6, 1), '#fffbe0', bare]], 2.4],
    poop: [[-14, -19, 28, 27], [
      ['M-10 4Q-12.4 -2 -6.6 -3Q-8.4 -8 -3 -8.8Q-3.6 -13 2.4 -15.6Q2 -12.6 4.6 -10Q6.4 -7.4 4.6 -5Q10 -4.6 8 .2Q12 2 9.4 5Q0 8 -10 4Z', '#a96f42', { s: 1.8, h: 1 }],
      ['M-5.6 -2.6Q0 -1 4 -4.6M-2.4 -8.4Q1 -7.4 3.6 -9.6', '#6d3f27', { line: 1 }]
    ], 2.4],
    orb: [[-9, -9, 18, 18], [[oval(0, 0, 6), '#ff6f93', { s: 1.7, h: 1.1 }], [oval(-1.8, -1.9, 1.7), '#fff3ea', bare]], 2.4],
    kit: [[-28, -36, 56, 46], [
      ['M-8 -26V-31Q-8 -33 -6 -33H6Q8 -33 8 -31V-26', '#3a4b78', { line: 3.4 }],
      ['M-20 -25H20Q22 -25 22 -23V2Q22 4 20 4H-20Q-22 4 -22 2V-23Q-22 -25 -20 -25Z', '#fdf4e0', { s: 3, h: 1.4 }],
      ['M-4 -20H4V-14H10V-6H4V0H-4V-6H-10V-14H-4Z', '#e2383f', { s: 1.2, inner: true }]
    ], 3.4]
  };
  const cache = new Map();
  let density = 0;
  function pixelDensity() {
    const next = Math.round(camera.scale * viewDpr * 4) / 4 || 1;
    if (next !== density) {
      density = next;
      cache.clear();
    }
    return density;
  }
  function surface(width, height) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(width));
    c.height = Math.max(1, Math.ceil(height));
    return c;
  }
  // tint: a solid overlay used for hit flashes, bundle sides and cast shadows.
  function sprite(name, tint = '') {
    const key = name + tint;
    if (cache.has(key)) return cache.get(key);
    const [box, shapes, contour] = ART[name], k = pixelDensity() * 1.9;
    const image = surface(box[2] * k, box[3] * k), g = image.getContext('2d');
    g.scale(k, k);
    g.translate(-box[0], -box[1]);
    paint(g, shapes, contour);
    if (tint) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = tint;
      g.fillRect(...box);
    }
    const made = { image, box };
    cache.set(key, made);
    return made;
  }
  function stamp(g, name, x = 0, y = 0, turn = 0, sx = 1, sy = sx, tint = '') {
    const { image, box } = sprite(name, tint);
    g.save();
    g.translate(x, y);
    if (turn) g.rotate(turn);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    g.drawImage(image, ...box);
    g.restore();
  }

  // --- Cast shadows ---------------------------------------------------------
  // The standing silhouette laid on the floor, away from the shared light.
  const POSES = {
    hero: [['heroLeg', -4, -8], ['heroLeg', 4, -8], ['heroBody', 0, -4], ['heroHead', 0, -23]],
    boss: [['bossLeg', -4.6, -9], ['bossLeg', 4.6, -9], ['bossBody', 0, -6], ['bossHead', 0, -31], ['bossArm', -11, -29], ['bossArm', 11, -29]],
    chaser: [['chaser', 0, -2]], shooter: [['shooter', 0, -2]], charger: [['charger', 0, -2]], shield: [['shield', 0, -2]]
  };
  function silhouette(name) {
    const key = 'shadow:' + name;
    if (cache.has(key)) return cache.get(key);
    const k = pixelDensity(), box = [-28, -66, 56, 72], image = surface(box[2] * k, box[3] * k), g = image.getContext('2d');
    g.scale(k, k);
    g.translate(-box[0], -box[1]);
    for (const [part, x, y] of POSES[name]) stamp(g, part, x, y);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#080a22';
    g.fillRect(...box);
    const made = { image, box };
    cache.set(key, made);
    return made;
  }
  function shadow(name, x, y, unit, flip = 1, height = 0) {
    const { image, box } = silhouette(name), near = 1 - Math.min(.35, height / 100);
    ctx.save();
    ctx.globalAlpha *= .4 * near;
    ctx.translate(x + height * .4, y + height * .32);
    ctx.transform(unit * near, 0, -.4 * unit * near, -.42 * unit * near, 0, 0);
    ctx.scale(flip, 1);
    ctx.drawImage(image, ...box);
    ctx.restore();
    ellipse(x + 1, y, 11.5 * unit * near, 4.2 * unit * near, '#080a2266');
  }

  // --- Presentation motion --------------------------------------------------
  let room = null, clock = 0, actors = new Map(), bits = [], trauma = 0;
  function reset(game) {
    room = game.room;
    clock = game.time;
    actors = new Map();
    bits = [];
    trauma = 0;
  }
  function addBit(kind, x, y, z, vx, vy, vz, life, size, spin = 0) {
    if (bits.length < 90) bits.push({ kind, x, y, z, vx, vy, vz, age: 0, life, size, spin });
  }
  function impact(x, y, z, big) {
    addBit('star', x, y, z, 0, 0, 0, .15, big ? 25 : 18);
    const count = big ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + x;
      addBit('bill', x, y, z, Math.cos(a) * 85, Math.sin(a) * 60, 95 + i % 3 * 26, .7, 1, a);
    }
    trauma = Math.min(1, Math.max(trauma, big ? .75 : .5));
  }
  function dust(x, y, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + x;
      addBit('dust', x + Math.cos(a) * 6, y + Math.sin(a) * 3, 1, Math.cos(a) * speed, Math.sin(a) * speed * .7, 12, .36, 5.5);
    }
  }
  function track(key, actor, dt) {
    let m = actors.get(key);
    if (!m) actors.set(key, m = { x: actor.x, y: actor.y, stride: 0, go: 0, flash: 0, hp: actor.hp, side: 1, squash: 0, cd: actor.cd, thrown: 0 });
    const moved = Math.hypot(actor.x - m.x, actor.y - m.y), jumped = moved > 60;
    if (dt > 0) {
      const moving = !jumped && moved / dt > 14 ? 1 : 0;
      m.go += (moving - m.go) * Math.min(1, dt * 14);
      if (!jumped) m.stride += moved;
      m.squash = Math.max(0, m.squash - dt / .16);
      m.thrown = Math.max(0, m.thrown - dt);
    }
    // A wide dead zone stops figures flickering when aiming straight up or down.
    const c = Math.cos(actor.face || 0);
    if (Math.abs(c) > .18) m.side = c < 0 ? -1 : 1;
    m.x = actor.x;
    m.y = actor.y;
    m.seen = true;
    return m;
  }
  function update(game) {
    if (room !== game.room || game.time < clock) reset(game);
    const dt = clamp(game.time - clock, 0, .1), p = game.player, b = game.boss;
    clock = game.time;
    trauma = Math.max(0, trauma - dt * 2.6);
    for (const m of actors.values()) m.seen = false;
    const hero = track('hero', p, dt), step = Math.floor(hero.stride / 26);
    if (hero.air && p.jump <= 0) {
      hero.squash = 1;
      dust(p.x, p.y + 10, 9, 75);
      trauma = Math.max(trauma, .45);
    }
    if (hero.step !== undefined && step !== hero.step && p.jump <= 0 && hero.go > .5) dust(p.x, p.y + 12, 2, 18);
    if (p.hp < hero.hp) trauma = Math.max(trauma, .7);
    hero.step = step;
    hero.air = p.jump > 0;
    hero.hp = p.hp;
    for (const e of game.room.mobs) {
      if (e.hp <= 0) continue;
      const m = track(e.id, e, dt);
      m.type = e.type;
      if (e.flash > m.flash) {
        impact(e.x, e.y, 18, false);
        m.squash = 1;
      }
      m.flash = e.flash;
    }
    if (b && !b.dead) {
      const m = track('boss', b, dt);
      if (b.flash > m.flash) {
        impact(b.x + (p.x - b.x) * .25, b.y + 6, 40, true);
        m.squash = 1;
      }
      if (b.cd > m.cd + .2) m.thrown = .22;
      m.flash = b.flash;
      m.cd = b.cd;
    }
    for (const [key, m] of actors) if (!m.seen) {
      actors.delete(key);
      if (key === 'hero') continue;
      const a = Math.atan2(m.y - p.y, m.x - p.x), big = key === 'boss';
      if (!big && !ART[m.type]) continue;
      impact(m.x, m.y, big ? 40 : 18, big);
      if (big) for (let i = 0; i < 16; i++) addBit('bill', m.x, m.y, 30, Math.cos(i) * 150, Math.sin(i) * 110, 150 + i % 4 * 30, 1.2, 1.3, i);
      else addBit(m.type, m.x, m.y, 4, Math.cos(a) * 230, Math.sin(a) * 230, 130, .42, 1, m.side);
    }
    for (const q of bits) {
      q.age += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z = Math.max(0, q.z + q.vz * dt);
      if (q.kind !== 'dust') q.vz -= 340 * dt;
    }
    bits = bits.filter(q => q.age < q.life);
  }
  function shake() {
    if (calm || trauma <= 0) return { x: 0, y: 0 };
    const force = trauma * trauma * 7;
    return { x: Math.sin(clock * 91) * force, y: Math.cos(clock * 77) * force };
  }

  // --- Figures --------------------------------------------------------------
  const HERO = 1.42, BOSS = 1.72;
  const footY = 13;
  // Sleeve and bundle follow the same swing pose that the attack uses.
  function weapon(origin, height, alpha) {
    const pose = weaponPose(origin), hx = pose.hx, hy = pose.hy - height,
      angle = Math.atan2(pose.ty - pose.hy, pose.tx - pose.hx), reach = Math.hypot(pose.tx - pose.hx, pose.ty - pose.hy) - 30,
      side = Math.cos(origin.face || 0) < 0 ? -1 : 1, sx = origin.x + side * 9, sy = origin.y - 15 - height,
      gx = hx + Math.cos(angle) * reach, gy = hy + Math.sin(angle) * reach;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [width, color, dx, dy] of [[12.5, INK, .5, .6], [9, shadeOf(NAVY), 0, 0], [6.4, NAVY, -.9, -1.1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(sx + dx, sy + dy);
      ctx.lineTo(gx - Math.cos(angle) * 4 + dx, gy - Math.sin(angle) * 4 + dy);
      ctx.stroke();
    }
    ctx.restore();
    for (const drop of [7, 4]) stamp(ctx, 'cash', gx - 3, gy + drop, angle, 1, 1, '#4b7f4c');
    for (const drop of [5.5, 2.5]) stamp(ctx, 'cash', gx - 3, gy + drop, angle, .98, .96, '#dcebb6');
    stamp(ctx, 'cash', gx - 3, gy, angle);
    stamp(ctx, 'fist', gx, gy + 1, 0, 1.5);
  }
  function hero(p, height = 0) {
    const m = actors.get('hero') || { stride: 0, go: 0, side: 1, squash: 0 }, air = height > 0,
      swing = game.room.melee.find(s => s.origin === p), away = Math.sin(p.face || 0) < -.72,
      wave = Math.sin(m.stride / 26 * Math.PI) * m.go, bob = Math.abs(wave) * 1.5 + (m.go < .3 ? Math.sin(clock * 3.6) * .35 : 0);
    const lean = swing ? (swing.elapsed < PLAYER_ABILITIES.melee.windup ? -.1 : swing.elapsed < .3 ? .13 : .04) : m.go * .05;
    shadow('hero', p.x, p.y + footY, HERO, m.side, height);
    if (away) weapon(p, height);
    ctx.save();
    ctx.translate(p.x, p.y + footY - height);
    ctx.scale(HERO * m.side * (1 + m.squash * .16), HERO * (1 - m.squash * .22));
    stamp(ctx, 'heroLeg', -4, -8.6 + (air ? -1.5 : 0), air ? .55 : wave * .5);
    stamp(ctx, 'heroLeg', 4, -8.6 + (air ? -2.5 : 0), air ? -.75 : -wave * .5);
    ctx.translate(0, -bob);
    ctx.rotate(lean);
    stamp(ctx, 'heroArm', -9.8, -21.6, air ? 1 : .2 - wave * .55);
    stamp(ctx, away ? 'heroBack' : 'heroBody', 0, -4);
    stamp(ctx, away ? 'heroHeadBack' : 'heroHead', .4, -22.6 + bob * .3, -lean * .6 + wave * .025, 1.06);
    ctx.restore();
    if (!away) weapon(p, height);
  }
  function boss(b) {
    const m = actors.get('boss') || { stride: 0, go: 0, side: 1, squash: 0, thrown: 0 }, tint = b.flash > .05 ? '#fff4cfd8' : '',
      wave = Math.sin(m.stride / 17 * Math.PI) * m.go, breath = Math.sin(clock * 3), wind = b.grace <= 0 && b.stun <= 0 && b.cd < .32 ? 1 - b.cd / .32 : 0,
      hit = Math.sin(m.squash * Math.PI);
    const throwing = m.thrown > 0 ? -1.25 : -2.7 * wind;
    shadow('boss', b.x, b.y + 20, BOSS, m.side);
    ctx.save();
    ctx.translate(b.x - m.side * hit * 4, b.y + 20);
    ctx.scale(BOSS * m.side * (1 + m.squash * .06), BOSS * (1 - m.squash * .07));
    stamp(ctx, 'bossLeg', -4.8, -9.6, wave * .42, 1, 1, tint);
    stamp(ctx, 'bossLeg', 4.8, -9.6, -wave * .42, 1, 1, tint);
    ctx.translate(0, -Math.abs(wave) * 1.1);
    ctx.rotate(wave * .05 - hit * .1 + (m.thrown > 0 ? .1 : -wind * .08));
    stamp(ctx, 'bossArm', -11.2, -29.6, .22 + breath * .05 - wave * .4, 1, 1, tint);
    stamp(ctx, 'bossBody', 0, -5.6, 0, 1, 1, tint);
    stamp(ctx, 'bossHead', .4, -30.4 + breath * .35, wave * .04 - hit * .12, 1.06, 1.06, tint);
    stamp(ctx, 'bossArm', 11.2, -29.6, throwing || -.24 - breath * .05 + wave * .4, 1, 1, tint);
    if (wind > .25) stamp(ctx, 'drop', 11.2 - Math.sin(throwing) * 13, -29.6 + Math.cos(throwing) * 13, -Math.PI / 2, .8);
    ctx.restore();
  }
  function mob(e) {
    const m = actors.get(e.id) || { stride: 0, go: 0, side: Math.cos(e.face) < 0 ? -1 : 1, squash: 0 }, unit = e.r / 13.6,
      tint = e.flash > .03 ? '#fff4cfd8' : '', wave = Math.sin(m.stride / 13 * Math.PI) * m.go,
      hop = Math.abs(wave) * 3 + (m.go < .3 ? Math.abs(Math.sin(clock * 3 + e.id)) * 1 : 0),
      wind = e.type === 'charger' && e.charge <= 0 && e.t < .5 && e.stun <= 0 ? 1 - e.t / .5 : 0, foot = e.y + e.r * .72,
      guard = e.type === 'shield' && e.broken <= 0, front = Math.sin(e.face) > -.25;
    const plate = () => stamp(ctx, 'plate', e.x + Math.cos(e.face) * (e.r + 5), e.y + Math.sin(e.face) * (e.r * .8) + 9, 0, Math.max(.42, Math.abs(Math.sin(e.face))) * (Math.cos(e.face) < 0 ? -1 : 1), 1);
    shadow(e.type, e.x, foot, unit, m.side);
    if (guard && !front) plate();
    ctx.save();
    ctx.translate(e.x + (wind ? Math.sin(clock * 70) * wind * 1.6 : 0), foot);
    ctx.scale(unit * m.side * (1 + m.squash * .24 + wind * .1), unit * (1 - m.squash * .28 - wind * .13));
    if (e.charge > 0) ctx.rotate(.3);
    stamp(ctx, 'mobFoot', -5.4, -1 - Math.max(0, wave) * 3, 0, 1, 1, tint);
    stamp(ctx, 'mobFoot', 5.6, -1 - Math.max(0, -wave) * 3, 0, 1, 1, tint);
    stamp(ctx, e.type, 0, -2 - hop, wave * .07, 1, 1, tint);
    ctx.restore();
    if (guard && front) plate();
  }

  // Boss entrance strip: the same figure on another canvas.
  function portrait(paint, width, height) {
    paint.save();
    paint.translate(width / 2, height * 1.04);
    paint.scale(height / 62, height / 62);
    for (const [name, x, y, turn] of [['bossArm', -11.2, -29.6, .22], ['bossLeg', -4.8, -9.6], ['bossLeg', 4.8, -9.6], ['bossBody', 0, -5.6], ['bossHead', .4, -30.4], ['bossArm', 11.2, -29.6, -.24]]) stamp(paint, name, x, y, turn);
    paint.restore();
  }

  // Darkens the set behind the hearts and Boss bar, in screen pixels.
  function veil() {
    const height = Math.min(130, camera.height * .2), fade = ctx.createLinearGradient(0, 0, 0, height);
    fade.addColorStop(0, '#0a0e24d0');
    fade.addColorStop(.6, '#0a0e2480');
    fade.addColorStop(1, '#0a0e2400');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, camera.width, height);
  }

  // --- Effects --------------------------------------------------------------
  function slash(s) {
    const k = 1 - s.life / s.max, x = s.x, y = s.y - 6, half = PLAYER_ABILITIES.melee.arc / 2, from = s.face - half * (1 - k * .9), to = s.face + half;
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    for (const [outer, bite, color] of [[s.r - 2, 34, s.clone ? '#bfa0ffb0' : '#ffd766b0'], [s.r - 7, 20, '#fffdf0']]) {
      const cx = x - Math.cos(s.face) * bite, cy = y - Math.sin(s.face) * bite;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, outer, from, to);
      ctx.quadraticCurveTo(cx + Math.cos(s.face) * (outer + bite * .55), cy + Math.sin(s.face) * (outer + bite * .55), x + Math.cos(from) * outer, y + Math.sin(from) * outer);
      ctx.fill();
    }
    ctx.restore();
  }
  function particles() {
    for (const q of bits) {
      const k = q.age / q.life, y = q.y - q.z;
      if (q.kind === 'star') {
        const r = q.size * (.75 + k * .55);
        ctx.save();
        ctx.translate(q.x, y);
        ctx.rotate(q.x);
        for (const [scale, color] of [[1.14, INK], [1, '#ffcb3d'], [.6, '#fffdf0']]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let i = 0; i < 18; i++) {
            const a = i / 18 * TAU, d = r * scale * (i % 2 ? .52 : 1 + i % 4 * .12);
            ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (q.kind === 'bill') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - k) * 3);
        ctx.translate(q.x, y);
        ctx.rotate(q.spin + q.age * 5);
        ctx.scale(q.size, q.size * (.35 + .65 * Math.abs(Math.sin(q.age * 11 + q.spin))));
        ctx.fillStyle = '#2f5c3c';
        ctx.fillRect(-8, -4.8, 16.6, 10.2);
        ctx.fillStyle = '#c4e693';
        ctx.fillRect(-7, -4, 14, 8);
        ctx.fillStyle = '#6ba35c';
        ctx.fillRect(-1.6, -2.2, 3.2, 4.4);
        ctx.restore();
      } else if (q.kind === 'dust') {
        ellipse(q.x, y, q.size * (1 - k * .7), q.size * .75 * (1 - k * .7), '#c7d0ee' + Math.round((1 - k) * 170).toString(16).padStart(2, '0'));
      } else {
        // Knocked-out minion.
        const size = 1.2 * (1 - Math.max(0, k - .6) / .4);
        stamp(ctx, q.kind, q.x, y, q.spin * q.age * 9, size * q.spin, size, q.age < .1 ? '#fff4cfd8' : '');
      }
    }
  }
  function bullet(b) {
    const angle = Math.atan2(b.vy, b.vx), poop = b.kind === 'homingPoop', name = poop ? 'poop' : b.kind === 'urine' ? 'drop' : 'orb', size = b.r / (poop ? 10 : 6);
    ellipse(b.x + 4, b.y + 11, b.r * 1.1, b.r * .5, '#080a2259');
    if (!poop) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(angle);
      ctx.fillStyle = b.kind === 'urine' ? '#ffd93566' : '#ff6f9355';
      ctx.beginPath();
      ctx.moveTo(-b.r * 3.6, 0);
      ctx.lineTo(0, -b.r * .75);
      ctx.lineTo(0, b.r * .75);
      ctx.fill();
      ctx.restore();
    }
    stamp(ctx, name, b.x, b.y, poop ? Math.sin(b.life * 9) * .16 : angle, size);
  }
  function pickup(kit) {
    const lift = Math.sin(clock * 3) * 2 + 2;
    ellipse(kit.x + 5, kit.y + 8, 24, 9, '#080a2266');
    stamp(ctx, 'kit', kit.x, kit.y - lift);
  }

  // --- Scenery: painted once per size, then reused as one image --------------
  const EDGE = 130;
  let scenery = null, sceneryDensity = 0;
  function seeded() {
    let s = 11;
    return () => (s = s * 16807 % 2147483647) / 2147483647;
  }
  function crowd(g, x, y, random) {
    const tone = ['#22305c', '#1d2a52', '#2a2f5e', '#262a50'][random() * 4 | 0], skin = ['#6a5570', '#4a3e5e', '#7a6074'][random() * 3 | 0], hat = random();
    g.save();
    g.translate(x, y);
    paint(g, [
      ['M-15 22Q-15 6 0 5Q15 6 15 22Z', tone, { s: 2, h: .8 }],
      [oval(0, -2, 8.4, 9), hat < .45 ? skin : ['#3a2c44', '#59465a', '#2a2238'][random() * 3 | 0], { s: 2, h: .8 }],
      ...(hat < .45 ? [['M-9 -4Q-9 -13 0 -13Q9 -13 9 -4Q0 -7 -9 -4Z', hat < .3 ? '#8c2a3e' : '#2f4f93', { s: 1.6, h: .8 }]] : [])
    ], 2.4);
    g.restore();
  }
  function paintScenery() {
    const k = Math.min(1.9, pixelDensity()), side = ARENA.size + EDGE * 2, c = surface(side * k, side * k), g = c.getContext('2d'), random = seeded(), half = ARENA.size / 2, S = (shapes, w) => paint(g, shapes, w);
    g.scale(k, k);
    g.translate(EDGE + half, EDGE + half);
    g.fillStyle = '#0c1128';
    g.fillRect(-half - EDGE, -half - EDGE, side, side);
    // Audience in the dark, facing the stage.
    for (let y = -half + 30; y < half; y += 37) for (const row of [96, 50]) for (const end of [-1, 1]) crowd(g, end * (half + row) + random() * 8 - 4, y + random() * 8, random);
    for (const row of [50, 92]) for (let x = -half - 100 + row % 37; x < half + 110; x += 39) crowd(g, x + random() * 8, half + row + random() * 6, random);
    for (const [x, color, tilt] of [[-228, '#7d2a3c', -.12], [-40, '#2f4f93', .1], [150, '#7d2a3c', -.06], [282, '#2f4f93', .14]]) {
      g.save();
      g.translate(x, half + 64);
      g.rotate(tilt);
      S([['M-1.6 0H1.6V34H-1.6Z', '#6b5146', { s: .8 }], ['M-23 -22H23V6H-23Z', '#b9ad9a', { s: 2 }], ['M-19 -18H19V2H-19Z', color, { inner: true, s: 1.6 }], [starPath(0, -8, 7, 3), '#d9cba6', bare]], 2.8);
      g.restore();
    }
    let shade = g.createLinearGradient(0, half, 0, half + EDGE);
    shade.addColorStop(0, '#0c112800');
    shade.addColorStop(1, '#0c1128d0');
    g.fillStyle = shade;
    g.fillRect(-half - EDGE, half, side, EDGE);
    // Front lip of the stage gives the platform thickness.
    g.fillStyle = '#080a1e';
    g.fillRect(-half - 14, half, ARENA.size + 28, 34);
    S([[`M${-half - 9} ${-half - 6}H${half + 9}V${half + 9}H${-half - 9}Z`, '#9a6a3c', { flat: true }], [`M${-half - 9} ${half + 7}H${half + 9}V${half + 25}H${-half - 9}Z`, '#6f4430', { s: 3, h: 1.4 }]], 5);
    // Carpet.
    g.save();
    g.beginPath();
    g.rect(-half, -half, ARENA.size, ARENA.size);
    g.clip();
    let light = g.createRadialGradient(-90, -120, 60, -20, -20, 520);
    light.addColorStop(0, '#3a4f90');
    light.addColorStop(.5, '#2a3c72');
    light.addColorStop(1, '#1b2750');
    g.fillStyle = light;
    g.fillRect(-half, -half, ARENA.size, ARENA.size);
    g.fillStyle = '#ffffff0b';
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + .1;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 520, Math.sin(a) * 520);
      g.lineTo(Math.cos(a + TAU / 32) * 520, Math.sin(a + TAU / 32) * 520);
      g.fill();
    }
    // Woven texture, fine enough to sit behind every attack marker.
    g.fillStyle = '#0d163814';
    for (let y = -half; y < half; y += 6) for (let x = -half + y / 6 % 2 * 3; x < half; x += 6) g.fillRect(x, y, 2.4, 2.4);
    g.globalAlpha = .7;
    const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
    disc(154, '#16224a');
    disc(150, '#c29a4c');
    disc(145, '#263a74');
    disc(108, '#c29a4c');
    disc(104, '#7a2b45');
    disc(96, '#8a3049');
    g.fillStyle = '#d8b566';
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * TAU;
      g.fill(new Path2D(starPath(Math.cos(a) * 126.5, Math.sin(a) * 126.5, 8, 3.4)));
    }
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, b = a + Math.PI / 5, r = i % 2 ? 34 : 82, q = i % 2 ? 82 : 34;
      g.fillStyle = Math.cos(a + .3 + Math.PI * .75) > 0 ? '#dcc07c' : '#a98a55';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(b) * q, Math.sin(b) * q);
      g.fill();
    }
    g.globalAlpha = .55;
    g.strokeStyle = '#c29a4c';
    g.lineWidth = 3;
    g.strokeRect(-half + 17, -half + 17, ARENA.size - 34, ARENA.size - 34);
    g.lineWidth = 1.2;
    g.strokeRect(-half + 23, -half + 23, ARENA.size - 46, ARENA.size - 46);
    g.fillStyle = '#d8b566';
    for (const x of [-1, 1]) for (const y of [-1, 1]) g.fill(new Path2D(starPath(x * (half - 42), y * (half - 42), 12, 5)));
    g.globalAlpha = 1;
    // Dropped ballots and confetti.
    for (let i = 0; i < 64; i++) {
      g.save();
      g.translate((random() - .5) * 640, (random() - .5) * 640);
      g.rotate(random() * TAU);
      g.fillStyle = '#0a0f2866';
      g.fillRect(-2.2, .2, 6, 3.4);
      g.fillStyle = ['#9c4a5c', '#a88c56', '#a5a3a6', '#5a76b8'][i % 4];
      g.fillRect(-3, -1.4, 6, 3);
      g.restore();
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 185 + i * 14;
      g.save();
      g.translate(Math.cos(a) * r, Math.sin(a) * r);
      g.rotate(a);
      g.globalAlpha = .75;
      g.fillStyle = '#0a0f2877';
      g.fillRect(-9, -5, 22, 16);
      S([['M-11 -7H11V7H-11Z', '#cfc6b2', { s: 1, h: 0 }], ['M-8 -3.4H3M-8 0H5', '#8a8494', { line: 1 }], ['M-8 3.6l1.8 1.8l3.6 -3.8', '#b8404a', { line: 1.5 }]], 1.4);
      g.restore();
    }
    // The set above the stage throws its shadow down the carpet.
    shade = g.createLinearGradient(0, -half, 0, -half + 62);
    shade.addColorStop(0, '#070a20a6');
    shade.addColorStop(.35, '#070a2066');
    shade.addColorStop(1, '#070a2000');
    g.fillStyle = shade;
    g.fillRect(-half, -half, ARENA.size, 62);
    shade = g.createRadialGradient(-40, -50, 250, 0, 0, 500);
    shade.addColorStop(0, '#070a2000');
    shade.addColorStop(1, '#070a20a0');
    g.fillStyle = shade;
    g.fillRect(-half, -half, ARENA.size, ARENA.size);
    for (let x = -half + 28; x < half; x += 68) {
      light = g.createRadialGradient(x, half, 2, x, half, 46);
      light.addColorStop(0, '#ffdc8c66');
      light.addColorStop(1, '#ffdc8c00');
      g.fillStyle = light;
      g.fillRect(x - 46, half - 46, 92, 46);
    }
    g.restore();
    for (let x = -half + 28; x < half; x += 68) S([[`M${x - 7} ${half + 9}Q${x - 7} ${half - 1} ${x} ${half - 1}Q${x + 7} ${half - 1} ${x + 7} ${half + 9}Z`, '#3a3152', { s: 1.4 }], [oval(x, half + 1.6, 4, 2.2), '#fff0b8', { inner: true, flat: true }]], 2.4);
    // Curtain wall, seen from the same raised angle as the figures.
    const top = -half - 6;
    g.fillStyle = '#4a1028';
    g.fillRect(-half - EDGE, top - EDGE, side, EDGE);
    for (let x = -half - EDGE; x < half + EDGE; x += 24) {
      const w = 24, fold = g.createLinearGradient(x, 0, x + w, 0);
      fold.addColorStop(0, '#5c1330');
      fold.addColorStop(.28, '#c43a48');
      fold.addColorStop(.5, '#a82c40');
      fold.addColorStop(.85, '#5c1330');
      fold.addColorStop(1, '#430d26');
      g.fillStyle = fold;
      g.beginPath();
      g.moveTo(x, top - EDGE);
      g.lineTo(x + w, top - EDGE);
      g.lineTo(x + w + 1, top - 12);
      g.quadraticCurveTo(x + w / 2, top - 6, x, top - 12);
      g.fill();
    }
    shade = g.createLinearGradient(0, top - 96, 0, top - 30);
    shade.addColorStop(0, '#12061ecc');
    shade.addColorStop(1, '#12061e00');
    g.fillStyle = shade;
    g.fillRect(-half - EDGE, top - EDGE, side, EDGE);
    for (let x = -half - 116; x < half + EDGE; x += 100) S([[`M${x} ${top - 110}H${x + 100}V${top - 82}Q${x + 50} ${top - 48} ${x} ${top - 82}Z`, '#b9303f', { s: 4, h: 1.2 }], [`M${x} ${top - 81}Q${x + 50} ${top - 47} ${x + 100} ${top - 81}`, '#7a4a1c', { line: 6 }], [`M${x} ${top - 82}Q${x + 50} ${top - 48} ${x + 100} ${top - 82}`, '#eebb52', { line: 3.6 }]], 3);
    S([[`M${-half - EDGE} ${top - 12}H${half + EDGE}V${top + 1}H${-half - EDGE}Z`, '#b27a45', { s: 2.4, h: 1.4 }], [`M${-half - EDGE} ${top - 14}H${half + EDGE}V${top - 9}H${-half - EDGE}Z`, '#e2b254', { s: 1, h: .8 }]], 3.4);
    const cast = (x, w, h) => { g.fillStyle = '#12061e88'; g.beginPath(); g.moveTo(x - w, top - 3); g.lineTo(x + w, top - 3); g.lineTo(x + w + 24, top - h + 14); g.lineTo(x - w + 24, top - h + 14); g.fill(); };
    for (const x of [-262, -96, 96, 262]) {
      cast(x, 3, 78);
      g.save();
      g.translate(x, top);
      S([['M-2 -78H2V-2H-2Z', '#e2b254', { s: 1 }], [oval(0, -81, 4), '#ffe08a', { s: 1.2 }], ['M-9 -3H9V2H-9Z', '#b98437', { s: 1.2 }], ['M2 -76Q16 -81 28 -74T52 -75V-42Q40 -36 28 -41T2 -42Z', '#efe5d0', { s: 0, h: 0 }]], 3);
      g.save();
      g.clip(new Path2D('M2 -76Q16 -81 28 -74T52 -75V-42Q40 -36 28 -41T2 -42Z'));
      for (let i = 0; i < 4; i++) S([[`M2 ${-71 + i * 9.4}Q16 ${-76 + i * 9.4} 28 ${-69 + i * 9.4}T54 ${-70 + i * 9.4}`, '#c23743', { line: 4.6 }]]);
      g.fillStyle = '#2c4a8c';
      g.fillRect(2, -82, 20, 22);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) g.fill(new Path2D(starPath(6.4 + i % 3 * 6, -72 + (i / 3 | 0) * 7, 2.3, 1)));
      const folds = g.createLinearGradient(2, 0, 52, 0);
      for (const [at, color] of [[0, '#ffffff44'], [.2, '#ffffff00'], [.42, '#1a0a3877'], [.62, '#ffffff33'], [.8, '#ffffff00'], [1, '#1a0a3888']]) folds.addColorStop(at, color);
      g.fillStyle = folds;
      g.fillRect(2, -84, 52, 50);
      g.restore();
      g.restore();
    }
    for (const x of [-182, 182]) {
      cast(x, 20, 60);
      g.save();
      g.translate(x, top + 5);
      S([
        ['M8 -50Q8 -64 16 -66', '#2b2440', { line: 2.6 }], [oval(17, -67, 3.6, 3), '#4b4468', { s: 1 }],
        ['M-24 -5H24V2H-24Z', '#7a4a30', { s: 1.4 }], ['M-22 -40H22L18 -4H-18Z', '#b87a48', { s: 4, h: 1.4 }],
        ['M-17 -36H17L14 -8H-14Z', '#c98d56', { s: 1.6, inner: true }],
        ['M-28 -50L-24 -56H24L28 -50V-40H-28Z', '#d39a60', { s: 2, h: 1.2 }], ['M-28 -50H28', '#8a5632', { line: 1 }],
        [oval(0, -22, 11, 11), '#eebb52', { s: 1.4, inner: true }], [oval(0, -22, 8.4, 8.4), '#2c4a8c', { s: 1.2, inner: true }], [starPath(0, -22, 5.6, 2.4), '#ffe08a', bare]
      ], 3.2);
      g.restore();
    }
    return c;
  }
  function floor() {
    pixelDensity();
    if (!scenery || sceneryDensity !== density) {
      scenery = paintScenery();
      sceneryDensity = density;
    }
    ctx.drawImage(scenery, ARENA.left - EDGE, ARENA.top - EDGE, ARENA.size + EDGE * 2, ARENA.size + EDGE * 2);
    if (calm) return;
    // Camera flashes in the audience.
    for (let i = 0; i < 3; i++) {
      const beat = clock * .9 + i * .37, k = beat % 1, seed = Math.floor(beat) * 7 + i * 13;
      if (k > .12) continue;
      ctx.fillStyle = '#fffdf0';
      ctx.fill(new Path2D(starPath(ARENA.left + seed * 97 % ARENA.size, ARENA.bottom + 44 + seed * 31 % 44, 13 * (1 - k * 6), 2.4, 4)));
    }
  }
  const DRAWN = new Set(['chaser', 'shooter', 'charger', 'shield']);
  return Object.freeze({
    // Stage one only for now; the other arenas keep their current look.
    active: game => supported && game.chapter === 1 && game.mode !== 'bossPractice',
    supported, portrait,
    drawsMob: type => DRAWN.has(type),
    update, shake, veil, floor, hero, boss, mob, slash, particles, bullet, pickup, weapon
  });
})();
