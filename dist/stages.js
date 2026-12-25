'use strict';

// Painted backdrops, one per chapter, on the pixel grid VoidArt provides. Each is
// painted once and kept. Low contrast on the floor keeps fighters and attacks readable.
const VoidStages = (() => {
  const { INK } = VoidSprites, TAU = Math.PI * 2;
  const mod = (a, n) => (a % n + n) % n;

  // Scattered marks that look random but land in the same place every time.
  function scatter(count, { x0, y0, x1, y1 }, place) {
    for (let i = 0; i < count; i++) place(x0 + 14 + i * 97 % (x1 - x0 - 30), y0 + 16 + i * 71 % (y1 - y0 - 30), i);
  }
  function plates({ box, x0, y0, x1, y1 }, step, [odd, even, oddLit, evenLit, seam, chip, crack]) {
    for (let y = y0, j = 0; y < y1; y += step, j++) for (let x = x0, i = 0; x < x1; x += step, i++) {
      const w = Math.min(step, x1 - x), h = Math.min(step, y1 - y), light = i + j & 1, n = (i * 73 + j * 151) % 97;
      box(light ? odd : even, x, y, w, h);
      box(light ? oddLit : evenLit, x, y, w, 1);
      if (h === step) box(seam, x, y + step - 1, w, 1);
      if (n < 30 && w > step - 2) box(chip, x + n % (step - 3), y + n % (step - 5) + 2, 2, 1);
      if (n > 80 && w > step - 2) box(crack, x + n % (step - 4), y + n % (step - 7) + 3, 1, 2);
    }
  }

  // Chapter one: the debate stage.
  function debate(view) {
    const { g, size, x0, y0, x1, y1, cx, cy, box, oval } = view;
    box('#0d1024', 0, 0, size, size);
    // Audience in the dark, kept close to black so it never reads as an enemy.
    for (let y = y0 + 4, row = 0; y < size; y += 22, row++) for (let x = (row % 2) * 9 - 4, n = row * 5; x < size; x += 19, n++) {
      if (x > x0 - 16 && x < x1 + 8 && y < y1 + 18) continue;
      const tone = ['#1e2447', '#252a50', '#1b203f'][n % 3], face = ['#3d3350', '#2f2943', '#463a54'][n * 7 % 3], hat = n * 11 % 5;
      box(tone, x, y + 9, 13, 9); box(tone, x + 2, y + 8, 9, 1);
      box(face, x + 3, y, 7, 8); box(face, x + 2, y + 1, 9, 5);
      if (hat < 3) { box(['#5a2338', '#2b4076', '#2a2440'][hat], x + 2, y - 2, 9, 4); box(['#5a2338', '#2b4076', '#2a2440'][hat], x + 3, y - 3, 7, 1); }
    }
    // Tiled floor.
    for (let y = y0, j = 0; y < y1; y += 16, j++) for (let x = x0, i = 0; x < x1; x += 16, i++) {
      const w = Math.min(16, x1 - x), h = Math.min(16, y1 - y), odd = i + j & 1, n = (i * 73 + j * 151) % 97;
      box(odd ? '#2b3a63' : '#27345a', x, y, w, h);
      box(odd ? '#334471' : '#2e3d68', x, y, w, 1);
      if (h === 16) box('#1f2a4b', x, y + 15, w, 1);
      if (n < 30 && w > 14) box('#354777', x + n % 13, y + n % 11 + 2, 2, 1);
      if (n > 80 && w > 14) box('#202b4d', x + n % 12, y + n % 9 + 3, 1, 2);
    }
    const loop = (r, c) => { for (let i = 0; i < r * 9; i++) { const a = i / (r * 9) * TAU; box(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    for (const [r, c] of [[92, '#c79a45'], [91, '#c79a45'], [88, '#3c5088'], [74, '#3c5088']]) loop(r, c);
    const cross = (x, y) => { box('#d8b25e', x - 1, y, 3, 1); box('#d8b25e', x, y - 1, 1, 3); };
    for (let i = 0; i < 32; i++) cross(Math.round(cx + Math.cos(i / 32 * TAU) * 81), Math.round(cy + Math.sin(i / 32 * TAU) * 58));
    g.globalAlpha = .1;
    oval('#ffe9a8', cx, cy, 128, 88);
    for (const [x, y] of [[-118, -112], [116, -104], [-108, 126], [122, 118]]) oval('#ffe9a8', cx + x, cy + y, 44, 28);
    g.globalAlpha = 1;
    for (let i = 0; i < 18; i++) {
      const x = x0 + 14 + i * 97 % (x1 - x0 - 30), y = y0 + 16 + i * 71 % (y1 - y0 - 30);
      box('#0b0d2260', x + 1, y + 1, 7, 5); box('#cfc7b4', x, y, 7, 5); box('#958d7c', x + 1, y + 1, 4, 1); box('#a83445', x + 1, y + 3, 2, 1);
    }
    for (let i = 0; i < 170; i++) box(['#a83445', '#b99750', '#aaa89f', '#4d74b4'][i % 4], x0 + 4 + (i * 97 + 13) % (x1 - x0 - 8), y0 + 8 + (i * 61 + 7) % (y1 - y0 - 12), i % 3 ? 1 : 2, 1);
    // Stage edge.
    for (const x of [x0 - 4, x1]) { box('#53321f', x, y0, 4, y1 - y0 + 4); box('#d8a548', x === x1 ? x : x + 3, y0, 1, y1 - y0); box(INK, x === x1 ? x + 4 : x - 1, y0, 1, y1 - y0 + 12); }
    box('#d8a548', x0 - 4, y1, x1 - x0 + 8, 1); box('#7a4c2c', x0 - 4, y1 + 1, x1 - x0 + 8, 4); box('#53321f', x0 - 4, y1 + 5, x1 - x0 + 8, 7); box(INK, x0 - 5, y1 + 12, x1 - x0 + 10, 2);
    for (let x = x0; x < x1; x += 32) box('#2c1a16', x, y1 + 5, 1, 7);
    // Curtain, wooden sill and the red step below it: 53 pixels above the floor.
    const t = y0 - 53;
    for (let x = 0; x < size; x++) box(['#5b1329', '#711830', '#8d2036', '#a92b3c', '#bd3a45', '#a92b3c', '#8d2036'][Math.min(6, Math.floor(x % 20 / 3))], x, 0, 1, t + 40);
    box('#8d6428', 0, 0, size, Math.max(0, t));
    box('#d8a548', 0, t, size, 3);
    for (let x = 0; x < size; x++) { const d = Math.round(5 * Math.sin(x % 20 / 20 * Math.PI)); box('#d8a548', x, t + 3, 1, d); box('#8d6428', x, t + 3 + d); }
    box('#7a4c2c', 0, t + 38, size, 2); box('#53321f', 0, t + 40, size, 3); box('#2c1a16', 0, t + 43, size, 1);
    for (let x = 0; x < size; x += 32) box('#2c1a16', x, t + 39, 1, 4);
    box('#a92b3c', 0, t + 44, size, 4); box('#7d1f33', 0, t + 48, size, 3); box('#16152c', 0, t + 51, size, 2);
    for (let x = 2; x < size; x += 12) { box('#e3b85c', x, t + 47, 3, 1); box('#e3b85c', x + 1, t + 46, 1, 3); }
    for (const at of [-150, -54, 38, 134]) {
      const x = cx + at;
      box('#d8a548', x, t + 8, 2, 34); box('#f2d080', x, t + 6, 2, 2);
      for (let i = 0; i < 8; i++) box(i % 2 ? '#f1ead8' : '#c33443', x + 2, t + 10 + i * 2, 18 - (i > 5 ? i - 5 : 0), 2);
      box('#2f4a8c', x + 2, t + 10, 8, 7);
      for (let i = 0; i < 6; i++) box('#fff', x + 3 + i % 3 * 2 + (i > 2 ? 1 : 0), t + 11 + Math.floor(i / 3) * 3);
    }
    for (const at of [-98, 98]) {
      const x = cx + at;
      box(INK, x - 11, t + 20, 22, 27); box('#8a5832', x - 10, t + 21, 20, 25); box('#a86f40', x - 10, t + 21, 20, 4); box('#6d4427', x + 6, t + 25, 4, 21);
      box('#e6c878', x - 4, t + 30, 8, 8); box('#2f4a8c', x - 3, t + 31, 6, 6); box('#fff', x - 1, t + 33, 2, 2); box('#222', x - 1, t + 13, 1, 8); box('#444', x - 2, t + 12, 3, 3);
    }
  }

  // Chapter two: a container port at dusk. The two belts carry cargo and fighters.
  function port(view) {
    const { g, Y, X, size, x0, y0, x1, y1, cx, cy, box, oval } = view;
    // Harbour water around the quay.
    box('#14262f', 0, 0, size, size);
    for (let y = 3, row = 0; y < size; y += 7, row++) for (let x = row * 13 % 29; x < size; x += 29) {
      box('#1c3540', x, y, 9, 1); box('#24444f', x + 3, y + 1, 5, 1);
      if ((x + row) % 5 === 0) box('#3a6068', x + 4, y, 2, 1);
    }
    plates(view, 24, ['#43463f', '#3d403a', '#4d5148', '#474a42', '#31342f', '#565a50', '#33362f']);
    // Painted loading circle and bay markings.
    const loop = (r, c, dash) => { for (let i = 0; i < r * 9; i++) if (!dash || Math.floor(i / dash) % 2) { const a = i / (r * 9) * TAU; box(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    for (const r of [92, 91, 90]) loop(r, '#b0903e');
    for (const r of [82, 81]) loop(r, '#8a7a47', 34);
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { box('#8a7a47', cx + side * (22 + i) - 2, cy - i, 5, 1); box('#8a7a47', cx + side * (22 + i) - 2, cy + i, 5, 1); }
    for (const side of [-1, 1]) for (const at of [-122, 86]) {
      const x = side < 0 ? x0 + 8 : x1 - 46, y = cy + at;
      box('#7a6c40', x, y, 38, 1); box('#7a6c40', x, y + 36, 38, 1); box('#7a6c40', side < 0 ? x : x + 37, y, 1, 37);
    }
    // Conveyor beds; the moving arrows are drawn every frame.
    for (const belt of CONVEYORS) {
      const top = Y(belt.y), bottom = Y(belt.y + belt.height), from = X(ARENA.left + 17), to = X(ARENA.right - 17);
      box('#0b0d2260', from, bottom, to - from, 2);
      box(INK, from - 1, top - 1, to - from + 2, bottom - top + 2);
      box('#23282a', from, top, to - from, bottom - top);
      for (let x = from; x < to; x += 6) box('#1b2022', x, top, 1, bottom - top);
      for (const y of [top, bottom - 3]) { box('#737c80', from, y, to - from, 3); box('#a5aeb0', from, y, to - from, 1); for (let x = from + 4; x < to; x += 12) box('#3f474b', x, y + 1, 2, 1); }
      for (const x of [from, to - 7]) { box('#59626a', x, top, 7, bottom - top); box('#868f96', x, top, 2, bottom - top); box('#c79a45', x + 2, top + 4, 3, 3); box('#c79a45', x + 2, bottom - 7, 3, 3); }
    }
    g.globalAlpha = .07;
    oval('#ffe0a0', cx, cy, 126, 86);
    g.globalAlpha = 1;
    scatter(13, view, (x, y, i) => {
      if (CONVEYORS.some(b => y + 8 > Y(b.y) && y - 4 < Y(b.y + b.height))) return;
      if (i % 3 === 0) { oval('#2c2f2c', x, y, 9, 3); oval('#3a4146', x - 2, y - 1, 4, 1); }
      else { box('#0b0d2250', x + 1, y + 1, 8, 6); box('#a07b4c', x, y, 8, 6); box('#bd9660', x, y, 8, 1); box('#7d5c37', x + 3, y, 2, 6); }
    });
    // Quay edge: yellow kerb, concrete face and rubber fenders.
    for (const x of [x0 - 5, x1]) { box('#5c5f57', x, y0, 5, y1 - y0 + 4); box('#c79a45', x === x1 ? x : x + 4, y0, 1, y1 - y0); box(INK, x === x1 ? x + 5 : x - 1, y0, 1, y1 - y0 + 16); }
    box('#c79a45', x0 - 5, y1, x1 - x0 + 10, 2); box('#6c6f66', x0 - 5, y1 + 2, x1 - x0 + 10, 3); box('#4a4d47', x0 - 5, y1 + 5, x1 - x0 + 10, 11); box(INK, x0 - 6, y1 + 16, x1 - x0 + 12, 2);
    for (let x = x0 + 12; x < x1 - 10; x += 44) { oval(INK, x + 5, y1 + 11, 7, 6); oval('#2c2d3a', x + 5, y1 + 11, 6, 5); oval('#4a4d47', x + 5, y1 + 11, 2, 2); }
    // Dusk sky, cranes and two rows of stacked containers.
    const t = y0 - 53, sky = ['#2b2348', '#46305a', '#6d3f5f', '#9a5359', '#c9714f', '#e29a57'];
    box(sky[0], 0, 0, size, t + 12);
    for (let i = 1; i < sky.length; i++) box(sky[i], 0, t - 26 + i * 7, size, 8);
    for (let x = 0; x < size; x += 92) {
      box('#241d3b', x + 20, 0, 3, t + 14); box('#241d3b', x + 38, 0, 3, t + 14); box('#241d3b', x + 4, t - 22, 74, 3);
      for (let i = 0; i < 9; i++) box('#241d3b', x + 22 + i * 2, t - 16 + i * 3, 2, 2);
      box('#241d3b', x + 62, t - 19, 1, 14); box('#241d3b', x + 58, t - 5, 9, 4);
    }
    const paint = [['#a83a3c', '#c9524c', '#7a2733'], ['#2f7378', '#469199', '#205058'], ['#c27c38', '#dd9a4e', '#8d5427'], ['#3c5a92', '#5577b3', '#293f6b'], ['#7c8071', '#9a9e8c', '#565a50']];
    const container = (x, y, n) => {
      const [m, l, d] = paint[mod(n, paint.length)];
      box(INK, x - 1, y - 1, 48, 21); box(m, x, y, 46, 19); box(l, x, y, 46, 2); box(d, x, y + 17, 46, 2);
      for (let i = 3; i < 34; i += 4) { box(d, x + i, y + 3, 1, 13); box(l, x + i + 1, y + 3, 1, 13); }
      box(d, x + 35, y + 2, 1, 15); box(d, x + 40, y + 2, 1, 15); box('#cfd3c8', x + 38, y + 4, 1, 11); box('#cfd3c8', x + 43, y + 4, 1, 11);
      if (mod(n, 3) === 0) { box('#e9e3cf', x + 8, y + 6, 12, 6); box(m, x + 10, y + 8, 8, 1); box(m, x + 10, y + 10, 5, 1); }
    };
    for (let i = -1, x = -20; x < size; i++, x += 47) { if (mod(i, 5) !== 2) container(x + 18, t + 4, i * 3 + 1); }
    for (let i = 0, x = -30; x < size; i++, x += 47) container(x, t + 24, i * 2);
    box(INK, 0, t + 43, size, 1); box('#5c5f57', 0, t + 44, size, 8); box('#c79a45', 0, t + 46, size, 4);
    for (let x = 0; x < size; x += 8) for (let i = 0; i < 4; i++) box('#26262e', x + i, t + 46 + i, 4, 1);
    box(INK, 0, t + 52, size, 1);
  }

  // Chapter three: a desert launch site at night.
  function launchSite(view) {
    const { g, size, x0, y0, x1, y1, cx, cy, box, oval } = view;
    // Dunes in the dark.
    box('#231828', 0, 0, size, size);
    for (let y = 0; y < size; y += 9) for (let x = 0; x < size; x++) {
      const at = y + Math.round(3 * Math.sin((x + y * 3) / 17) + 2 * Math.sin(x / 7 + y));
      box('#2f2032', x, at, 1, 2); if ((x + y) % 11 < 4) box('#3d2a3c', x, at, 1, 1);
    }
    plates(view, 20, ['#514153', '#4a3b4d', '#5e4d5f', '#564658', '#3c2f40', '#6a586a', '#3a2d3e']);
    // Sand blown over the plates.
    scatter(16, view, (x, y, i) => {
      const w = 9 + i % 4 * 4;
      oval('#5d4a52', x, y, w, 3); oval('#6b5555', x - 2, y - 1, w - 4, 1);
    });
    const loop = (r, c) => { for (let i = 0; i < r * 9; i++) { const a = i / (r * 9) * TAU; box(typeof c === 'string' ? c : c[Math.floor(i / (r * 9) * 32) % 2], Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    // Launch pad: warning ring, blast scorch and a crosshair.
    for (let r = 88; r <= 92; r++) loop(r, ['#a5484a', '#b7a99c']);
    loop(93, '#382a3a'); loop(87, '#382a3a'); loop(62, '#7b6470'); loop(61, '#7b6470');
    for (const side of [-1, 1]) { box('#7b6470', side < 0 ? cx - 74 : cx + 46, cy, 28, 2); box('#7b6470', cx, side < 0 ? cy - 54 : cy + 34, 2, 20); }
    g.globalAlpha = .16; oval('#120c18', cx, cy, 34, 23); oval('#120c18', cx + 3, cy + 1, 24, 15);
    g.globalAlpha = .07; oval('#ffb27a', cx, cy, 126, 86);
    g.globalAlpha = 1;
    // Closed silo hatches near the corners.
    for (const [a, b] of [[-122, -112], [122, -112], [-122, 118], [122, 118]]) {
      const x = cx + a, y = cy + b;
      oval('#33273a', x, y, 25, 16); oval('#66566a', x, y, 23, 14); oval('#574859', x, y + 1, 22, 13); box('#33273a', x, y - 14, 1, 29);
      for (let i = 0; i < 8; i++) box('#8f7d8c', Math.round(x + Math.cos(i / 8 * TAU + .4) * 19), Math.round(y + Math.sin(i / 8 * TAU + .4) * 11), 2, 1);
      box('#b78945', x - 9, y + 5, 7, 2); box('#b78945', x + 4, y + 5, 7, 2);
    }
    for (let i = 0; i < 120; i++) box(['#7b6470', '#3a2d3e', '#8a6f63'][i % 3], x0 + 4 + (i * 97 + 13) % (x1 - x0 - 8), y0 + 8 + (i * 61 + 7) % (y1 - y0 - 12), i % 3 ? 1 : 2, 1);
    // Sandbag edge.
    const bag = (x, y) => { box(INK, x - 1, y - 1, 12, 8); box('#8b7259', x, y, 10, 6); box('#a98d6e', x + 1, y, 8, 1); box('#6a5545', x, y + 5, 10, 1); box('#6a5545', x + 8, y + 1, 1, 3); };
    for (let y = y0; y < y1; y += 7) { bag(x0 - 11 + y % 2, y); bag(x1 + 1 - y % 2, y); }
    for (let row = 0; row < 2; row++) for (let x = x0 - 11 + row * 5; x < x1 + 6; x += 11) bag(x, y1 + row * 6);
    // Night sky, ridge line, launchers and radar behind a sandbag wall.
    const t = y0 - 53, sky = ['#1d1836', '#33204a', '#562b53', '#863d50', '#b9584a', '#dd8350'];
    box(sky[0], 0, 0, size, t + 12);
    for (let i = 1; i < sky.length; i++) box(sky[i], 0, t - 16 + i * 8, size, 9);
    for (let i = 0; i < 60; i++) box(i % 4 ? '#6b5c86' : '#e9dcc6', i * 83 % size, i * 37 % Math.max(1, t + 6), 1, 1);
    for (let x = 0; x < size; x++) {
      const far = Math.round(7 + 6 * Math.sin(x / 23) + 3 * Math.sin(x / 9)), near = Math.round(3 + 3 * Math.sin(x / 31 + 2) + 2 * Math.sin(x / 13));
      box('#4d2743', x, t + 28 - far, 1, 20 + far); box('#352036', x, t + 37 - near, 1, 12 + near);
    }
    for (const at of [-152, -60, 60, 152]) {
      const x = cx + at;
      box(INK, x - 15, t + 30, 31, 14); box('#6b6f55', x - 14, t + 31, 29, 9); box('#878c6b', x - 14, t + 31, 29, 2); box('#4c4f3e', x + 7, t + 33, 8, 7); box('#9fd0d6', x + 9, t + 34, 4, 3);
      for (const w of [-11, -3, 9]) { box(INK, x + w, t + 38, 6, 6); box('#6d6675', x + w + 2, t + 40, 2, 2); }
      box(INK, x - 9, t + 1, 9, 31); box('#dfe2ea', x - 8, t + 8, 7, 23); box('#fff', x - 8, t + 8, 2, 23); box('#a8afc2', x - 3, t + 8, 2, 23); box('#d93a3f', x - 8, t + 5, 7, 3); box('#d93a3f', x - 7, t + 2, 5, 3); box('#d93a3f', x - 8, t + 18, 7, 2);
    }
    for (const at of [-106, 106]) {
      const x = cx + at;
      box(INK, x - 2, t + 20, 5, 24); box('#7d8496', x - 1, t + 21, 3, 23);
      for (let i = 0; i < 9; i++) { box(INK, x - 11 + i, t + 8 + i, 14 - i, 3); box('#b9c0d0', x - 10 + i, t + 9 + i, 12 - i, 1); }
      box('#e8433f', x + 1, t + 7, 2, 2);
    }
    for (let x = -4; x < size; x += 11) { bag(x + 5, t + 42); }
    for (let x = -4; x < size; x += 11) { bag(x, t + 47); }
  }

  const painters = [debate, port, launchSite];
  return Object.freeze({ paint: (chapter, view) => painters[chapter - 1](view) });
})();
