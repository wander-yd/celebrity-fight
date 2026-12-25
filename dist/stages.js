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

  // Chapter four: a military base on the ice.
  function iceBase(view) {
    const { g, size, x0, y0, x1, y1, cx, cy, box, oval } = view;
    // Frozen sea around the pad: floes with dark leads between them.
    box('#0f1f33', 0, 0, size, size);
    for (let y = 4, row = 0; y < size + 10; y += 15, row++) for (let x = row * 23 % 41 - 20, i = 0; x < size + 20; x += 41, i++) {
      const n = mod(i * 37 + row * 53, 11), w = 11 + n % 5 * 2, h = 4 + n % 3, at = y + n % 4;
      if (n === 4) { oval('#1c3550', x, at, 6, 2); continue; }
      oval('#1a314a', x, at + 2, w, h); oval('#264663', x, at, w, h); oval('#2f5472', x - 2, at - 1, w - 4, h - 2);
      box('#4a7090', x - Math.floor(w / 2), at - h, w, 1);
    }
    plates(view, 24, ['#3b4a66', '#364460', '#465776', '#41516f', '#2b3750', '#51637f', '#2d3a54']);
    // Runway paint and the landing circle.
    const loop = (r, c, dash) => { for (let i = 0; i < r * 9; i++) if (!dash || Math.floor(i / dash) % 2) { const a = i / (r * 9) * TAU; box(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    for (const r of [92, 91, 90]) loop(r, '#8297b3');
    for (const r of [80, 79]) loop(r, '#5d7391', 30);
    for (const side of [-1, 1]) { box('#6f86a4', cx + side * 18 - 3, cy - 20, 6, 40); box('#8297b3', cx + side * 18 - 3, cy - 20, 1, 40); }
    box('#6f86a4', cx - 15, cy - 3, 30, 6); box('#8297b3', cx - 15, cy - 3, 30, 1);
    // Snow blown across the plates, thickest at the edges.
    scatter(15, view, (x, y, i) => {
      const w = 8 + i % 4 * 4;
      oval('#4f6280', x, y, w, 3); oval('#63779a', x - 1, y - 1, w - 4, 1);
    });
    for (let x = x0; x < x1; x += 9) { const h = 3 + mod(x * 5, 4); oval('#5f7595', x + 4, y0 + 1, 7, h); oval('#5f7595', x + 4, y1 - 2, 7, h - 1); }
    for (let y = y0; y < y1; y += 9) { const w = 3 + mod(y * 5, 4); oval('#5f7595', x0 + 1, y + 4, w, 6); oval('#5f7595', x1 - 2, y + 4, w, 6); }
    // Cracks in the ice under the pad.
    for (const [a, b, turn] of [[-124, -60, 1], [104, 74, -1], [-70, 122, 1]]) for (let i = 0; i < 26; i++) {
      const x = cx + a + i * turn, y = cy + b + Math.round(3 * Math.sin(i / 3) + i / 3);
      box('#22304a', x, y, 1, 2); if (i % 7 === 3) for (let j = 1; j < 6; j++) box('#22304a', x + j * turn, y - j);
    }
    g.globalAlpha = .07; oval('#bfe6ff', cx, cy, 126, 86); g.globalAlpha = 1;
    for (let i = 0; i < 120; i++) box(['#7d92b0', '#2b3750', '#a9bdd6'][i % 3], x0 + 4 + (i * 97 + 13) % (x1 - x0 - 8), y0 + 8 + (i * 61 + 7) % (y1 - y0 - 12), i % 3 ? 1 : 2, 1);
    // Ice wall edge with icicles.
    for (const x of [x0 - 6, x1]) { box('#6f8bab', x, y0, 6, y1 - y0 + 4); box('#b9d3e8', x === x1 ? x : x + 5, y0, 1, y1 - y0); box('#4b6687', x === x1 ? x + 4 : x, y0, 2, y1 - y0); box(INK, x === x1 ? x + 6 : x - 1, y0, 1, y1 - y0 + 14); }
    box('#dcecf7', x0 - 6, y1, x1 - x0 + 12, 2); box('#8fadc8', x0 - 6, y1 + 2, x1 - x0 + 12, 3); box('#5d7b9c', x0 - 6, y1 + 5, x1 - x0 + 12, 7); box(INK, x0 - 7, y1 + 12, x1 - x0 + 14, 2);
    for (let x = x0 - 4; x < x1 + 4; x += 6) { const h = 3 + mod(x * 7, 5); box('#b9d3e8', x, y1 + 5, 2, h); box('#dcecf7', x, y1 + 5, 1, h - 2); }
    // Polar night with northern lights, radar domes and a snowy fence.
    const t = y0 - 53, sky = ['#0d1530', '#142345', '#1b335a', '#274a70', '#3b6684', '#5a8799'];
    box(sky[0], 0, 0, size, t + 12);
    for (let i = 1; i < sky.length; i++) box(sky[i], 0, t - 16 + i * 8, size, 9);
    for (let i = 0; i < 60; i++) box(i % 4 ? '#5d7398' : '#e6f2fb', i * 83 % size, i * 37 % Math.max(1, t + 6), 1, 1);
    for (const [base, color, tall] of [[t - 4, '#5fe0b0', 17], [t + 4, '#7ab8f0', 12]]) for (let x = 0; x < size; x++) {
      const y = base + Math.round(6 * Math.sin(x / 26 + base) + 3 * Math.sin(x / 11)), h = tall + Math.round(4 * Math.sin(x / 5));
      g.globalAlpha = .16; box(color, x, y - h, 1, h); g.globalAlpha = .3; box(color, x, y - 5, 1, 5);
    }
    g.globalAlpha = 1;
    for (let x = 0; x < size; x++) {
      const far = Math.round(8 + 6 * Math.sin(x / 19) + 4 * Math.sin(x / 7)), near = Math.round(3 + 3 * Math.sin(x / 27 + 1));
      box('#7796b0', x, t + 30 - far, 1, 3); box('#33506f', x, t + 33 - far, 1, 18 + far); box('#c7dbea', x, t + 38 - near, 1, 14 + near);
    }
    for (let i = 0, x = 6; x < size; i++, x += 23) if (i % 4 !== 1) {
      const y = t + 38 - i * 7 % 5;
      for (let j = 0; j < 4; j++) { box('#173247', x - 3 - j, y - 14 + j * 4, 7 + j * 2, 4); box('#d5e6f2', x - 2 - j, y - 14 + j * 4, 5 + j, 1); }
      box('#2a2230', x, y + 2, 2, 3);
    }
    for (const at of [-126, 0, 126]) {
      const x = cx + at;
      oval(INK, x, t + 24, 17, 15); oval('#d8e4ee', x, t + 24, 16, 14); oval('#a9bfd2', x + 4, t + 27, 11, 10); oval('#d8e4ee', x - 2, t + 22, 12, 10); oval('#fff', x - 5, t + 17, 5, 3);
      for (let i = -12; i <= 12; i += 6) box('#8da5bb', x + i, t + 14 + Math.abs(i) / 3, 1, 18);
      box(INK, x - 18, t + 32, 37, 14); box('#5b6b82', x - 17, t + 33, 35, 12); box('#7f91a9', x - 17, t + 33, 35, 2); box('#dcecf7', x - 17, t + 32, 35, 1); box('#ffcf6b', x - 12, t + 37, 5, 4); box('#ffcf6b', x + 8, t + 37, 5, 4); box('#33425a', x - 3, t + 37, 7, 8);
    }
    for (const at of [-64, 64]) {
      const x = cx + at;
      box(INK, x - 4, t + 2, 9, 42); for (let i = 0; i < 9; i++) { box('#8393ab', x - 3, t + 6 + i * 4, 7, 1); box('#8393ab', x - 3 + i % 2 * 5, t + 7 + i * 4, 2, 3); }
      box('#e8433f', x - 1, t, 3, 3); box(INK, x - 9, t + 8, 19, 5); box('#c33443', x - 8, t + 9, 17, 3); box('#fff', x - 8, t + 9, 17, 1);
    }
    box('#dcecf7', 0, t + 42, size, 5); box('#a9c4da', 0, t + 47, size, 5); box(INK, 0, t + 52, size, 1);
    for (let x = 3; x < size; x += 14) { box('#47566e', x, t + 34, 2, 13); box('#dcecf7', x, t + 33, 2, 1); }
    box('#6b7c94', 0, t + 37, size, 1); box('#6b7c94', 0, t + 42, size, 1);
  }

  // Chapter five: a parade square on a national day.
  function paradeSquare(view) {
    const { g, size, x0, y0, x1, y1, cx, cy, box, oval } = view;
    // Rows of standing troops, dark enough never to read as enemies.
    box('#101c22', 0, 0, size, size);
    for (let y = y0 + 2, row = 0; y < size; y += 17, row++) for (let x = 2; x < size; x += 13) {
      if (x > x0 - 14 && x < x1 + 4 && y < y1 + 18 || Math.floor(x / 13) % 7 === 6) continue;
      box('#1d3130', x, y + 6, 9, 9); box('#263e3a', x + 1, y + 6, 2, 8); box('#3a3032', x + 2, y + 2, 5, 4); box('#22383a', x + 1, y, 7, 2); box('#5c2a30', x + 4, y + 1);
    }
    plates(view, 28, ['#34504d', '#2f4946', '#3f5d59', '#3a5652', '#233835', '#4a6a65', '#263c39']);
    // Red carpet lanes and a star in the middle.
    for (const side of [-1, 1]) { const x = cx + side * 112 - 9; box('#5b2a34', x, y0, 18, y1 - y0); box('#6d3540', x, y0, 18, 1); box('#927a48', x + 1, y0, 1, y1 - y0); box('#927a48', x + 16, y0, 1, y1 - y0); for (let y = y0 + 12; y < y1; y += 24) box('#4e232c', x + 3, y, 12, 1); }
    const loop = (r, c) => { for (let i = 0; i < r * 9; i++) { const a = i / (r * 9) * TAU; box(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .72)); } };
    for (const [r, c] of [[92, '#a48a4c'], [91, '#a48a4c'], [87, '#4d6d68'], [70, '#4d6d68'], [69, '#4d6d68']]) loop(r, c);
    for (let j = -44; j <= 44; j++) for (let i = -62; i <= 62; i++) {
      const y = j / .72, a = Math.atan2(y, i) + Math.PI / 2, r = Math.hypot(i, y), part = Math.abs(mod(a + Math.PI / 5, TAU / 5) - Math.PI / 5);
      // Straight edges of a five-pointed star, by angle.
      const edge = 22 * Math.sin(Math.PI / 5) * 58 / (58 * Math.sin(part) + (22 * Math.sin(Math.PI / 5) * Math.cos(part) - 22 * Math.cos(Math.PI / 5) * Math.sin(part)));
      if (r <= edge) box(r > edge - 3 ? '#8a5a48' : '#5e3239', cx + i, cy + j);
    }
    // Position marks for marching rows.
    for (let y = y0 + 20; y < y1 - 8; y += 28) for (let x = x0 + 14; x < x1 - 8; x += 28) if (Math.hypot(x - cx, (y - cy) / .72) > 98 && Math.abs(Math.abs(x - cx) - 112) > 14) { box('#8f8a66', x - 1, y, 3, 1); box('#8f8a66', x, y - 1, 1, 3); }
    g.globalAlpha = .07; oval('#ffe9a8', cx, cy, 126, 86); g.globalAlpha = 1;
    for (let i = 0; i < 130; i++) box(['#a83445', '#b99750', '#8f9f98'][i % 3], x0 + 4 + (i * 97 + 13) % (x1 - x0 - 8), y0 + 8 + (i * 61 + 7) % (y1 - y0 - 12), i % 3 ? 1 : 2, 1);
    // Stone kerb with a chain of gold studs.
    for (const x of [x0 - 5, x1]) { box('#8d8872', x, y0, 5, y1 - y0 + 4); box('#bdb698', x === x1 ? x : x + 4, y0, 1, y1 - y0); box(INK, x === x1 ? x + 5 : x - 1, y0, 1, y1 - y0 + 14); }
    box('#cfc8a8', x0 - 5, y1, x1 - x0 + 10, 2); box('#8d8872', x0 - 5, y1 + 2, x1 - x0 + 10, 4); box('#5f5c4e', x0 - 5, y1 + 6, x1 - x0 + 10, 7); box(INK, x0 - 6, y1 + 13, x1 - x0 + 12, 2);
    for (let x = x0 + 3; x < x1; x += 14) { box('#c79a45', x, y1 + 8, 3, 3); box('#f2d080', x, y1 + 8); }
    // Morning sky, a columned hall, red banners and parade missiles.
    const t = y0 - 53, sky = ['#3a6c86', '#4f8596', '#6b9da3', '#8fb5ab', '#b9cbaa', '#e2d9a5'];
    box(sky[0], 0, 0, size, t + 12);
    for (let i = 1; i < sky.length; i++) box(sky[i], 0, t - 26 + i * 7, size, 8);
    for (let i = 0; i < 9; i++) { const x = i * 71 % size, y = t - 22 + i * 13 % 20; oval('#cfe0d6', x, y, 11, 2); oval('#e9f0e2', x - 2, y - 1, 6, 1); }
    box(INK, 0, t + 5, size, 40); box('#cdbf98', 0, t + 6, size, 38); box('#e8dcb6', 0, t + 6, size, 3); box('#a3946f', 0, t + 11, size, 1);
    for (let x = 4; x < size; x += 15) { box('#75684f', x + 6, t + 13, 9, 27); box('#4a4236', x + 8, t + 17, 5, 8); box('#4a4236', x + 8, t + 29, 5, 8); box('#e8dcb6', x, t + 12, 5, 30); box('#fff4d2', x, t + 12, 1, 30); box('#a3946f', x + 4, t + 12, 1, 30); box('#e8dcb6', x - 1, t + 11, 7, 2); box('#e8dcb6', x - 1, t + 41, 7, 2); }
    for (let i = 0; i < 16; i++) { box(INK, cx - 34 + i * 2, t + 5 - i, 69 - i * 4, 1); box('#b8453f', cx - 33 + i * 2, t + 6 - i, 67 - i * 4, 1); }
    const star = (x, y) => [[0, 1], [0, 1], [3, 7], [2, 5], [1, 3], [2, 5]].forEach(([reach, wide], row) => { box('#ffd15c', x - reach, y - 3 + row, wide, 1); if (row === 5) { box('#c33443', x, y + 2); box('#ffd15c', x - 3, y + 3, 2, 1); box('#ffd15c', x + 2, y + 3, 2, 1); } });
    star(cx, t);
    for (const at of [-150, -75, 0, 75, 150]) {
      const x = cx + at;
      box(INK, x - 10, t + 9, 21, 31); box('#c33443', x - 9, t + 10, 19, 28); box('#e05a55', x - 9, t + 10, 2, 28); box('#8d2036', x + 7, t + 10, 3, 28); box('#ffd15c', x - 9, t + 36, 19, 2); star(x, t + 21);
    }
    for (const at of [-112, -37, 37, 112]) {
      const x = cx + at;
      box(INK, x - 18, t + 35, 37, 10); box('#4c6147', x - 17, t + 36, 35, 7); box('#6c8463', x - 17, t + 36, 35, 1); box('#344433', x + 9, t + 33, 8, 9); box('#9fd0d6', x + 12, t + 34, 4, 3);
      for (const w of [-15, -7, 1, 11]) { box(INK, x + w, t + 41, 5, 5); box('#7b8078', x + w + 2, t + 43); }
      box(INK, x - 19, t + 27, 29, 8); box('#e9ecf3', x - 18, t + 28, 24, 6); box('#fff', x - 18, t + 28, 24, 1); box('#aab2c8', x - 18, t + 33, 24, 1); box('#d93a3f', x + 6, t + 29, 4, 4); box('#d93a3f', x - 8, t + 28, 2, 6);
    }
    box('#8d8872', 0, t + 45, size, 2); box('#6f6b59', 0, t + 47, size, 5); box(INK, 0, t + 52, size, 1);
    for (let x = 0; x < size; x += 18) box('#55523f', x, t + 47, 1, 5);
  }

  const painters = [debate, port, launchSite, iceBase, paradeSquare];
  return Object.freeze({ paint: (chapter, view) => painters[chapter - 1](view) });
})();
