'use strict';

// Menus and HUD text; no simulation rules live here.
// Display spelling only; the simulation keeps its original identifiers.
const bossName = theme => theme.name === 'xijinping' ? 'XI JINPING' : theme.name;
function uiIcon(name) {
  const paths = {
    "play": "<path d=\"M8 5v14l11-7z\" fill=\"currentColor\" stroke=\"none\"/>",
    "pause": "<path d=\"M8 5v14M16 5v14\" stroke-width=\"4\"/>",
    "volume": "<path d=\"M11 5 6 9H3v6h3l5 4z\"/><path d=\"M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14\"/>",
    "mute": "<path d=\"M11 5 6 9H3v6h3l5 4z\"/><path d=\"m16 9 6 6m0-6-6 6\"/>",
    "close": "<path d=\"m6 6 12 12M18 6 6 18\"/>",
    "restart": "<path d=\"M3 10a9 9 0 1 1 1 8M3 4v6h6\"/>"
  };
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
}
function updateSoundButton(id = 'sound') {
  const control = document.getElementById(id);
  control.innerHTML = uiIcon(sound ? 'volume' : 'mute') + (id === 'network-sound' ? '' : sound ? ' SOUND ON' : ' SOUND OFF');
  control.setAttribute('aria-label', sound ? 'Mute sound' : 'Unmute sound');
  control.setAttribute('title', sound ? 'Mute sound' : 'Unmute sound');
  control.setAttribute('aria-pressed', String(sound));
}
function show(html) {
  overlay.dataset.mode = game.mode;
  // Codex pauses the game, which an online room cannot do.
  const codex = !networkTest.isActive && !game.duel && !(game.mode === 'menu' && menuPage === 'lobby');
  const menu = game.mode === 'menu' && menuPage === 'main';
  overlay.innerHTML = html + (codex ? '<div class="overlay-tools">' + (menu ? '<button type="button" class="small icon-button" id="menu-sound"></button>' : '') + '<button type="button" class="small" id="menu-codex">Debug and guide</button></div>' : '');
  if (codex) document.getElementById('menu-codex').onclick = () => debugPanel.open();
  if (menu) {
    updateSoundButton('menu-sound');
    document.getElementById('menu-sound').onclick = () => {
      VoidSound.toggle();
      updateSoundButton('menu-sound');
    };
  }
  overlay.classList.remove('hidden');
  updateControlHints();
}
function button(id, fn) {
  document.getElementById(id).onclick = () => {
    release();
    fn();
    canvas.focus();
    syncOverlay();
  };
}
// Menu pages: main, multiplayer, join (enter a code) and lobby (waiting for the link).
function openMenu(page, notice = '') {
  menuPage = page;
  menuNotice = notice;
  lastView = '';
  syncOverlay();
}
function menuButton(id, fn) {
  document.getElementById(id).onclick = () => { release(); fn(); };
}
let lobbyState = { text: '', code: '' };
// --- Choosing a politician ---
// Six cards and the chosen one's three skills. `side` is the seat being chosen for.
function castPicker(side) {
  return '<div class="cast"><div class="cast-cards" role="group" aria-label="Choose your politician">' + VoidCast.CAST.map(c =>
    '<button type="button" class="cast-card" id="cast-' + c.id + '" aria-pressed="false"><canvas id="cast-art-' + c.id + '" width="124" height="124" aria-hidden="true"></canvas><b>' + c.short + '</b></button>').join('') + '</div><div class="cast-info" id="cast-info" aria-live="polite"></div></div>';
}
function bindCastPicker(side, onPick = () => {}) {
  const refresh = () => {
    for (const c of VoidCast.CAST) document.getElementById('cast-' + c.id).setAttribute('aria-pressed', String(chosen[side] === c.id));
    const c = VoidCast.find(chosen[side]), kit = c[side];
    document.getElementById('cast-info').innerHTML = '<h3>' + c.name + '</h3><p>' + kit.role + ' · ' + (side === 'boss' ? 'speed ' + kit.speed : kit.hearts + ' hearts · speed ' + kit.speed) + '</p><ul>' + kit.skills.map(([name, text]) => '<li><b>' + name + '</b> ' + text + '</li>').join('') + '</ul>';
  };
  for (const c of VoidCast.CAST) {
    const art = document.getElementById('cast-art-' + c.id);
    if (VoidArt.supported) VoidArt.politician(art.getContext('2d'), art.width, art.height, c.id, side);
    document.getElementById('cast-' + c.id).onclick = () => {
      chosen[side] = c.id;
      try { window.localStorage.setItem('void-arena-cast', JSON.stringify(chosen)); } catch (_) {}
      refresh();
      onPick();
    };
  }
  refresh();
}
const seatName = id => id === 'random' ? 'RANDOM' : VoidCast.find(id).short;
// The computer's seats: every Hunter but the person, and the Boss when the person hunts.
function versusSeats() {
  const names = versus.side === 'boss' ? ['HUNTER 1', 'HUNTER 2', 'HUNTER 3'].slice(0, versus.hunters) : ['BOSS', versus.hunters > 2 ? 'TEAMMATE 1' : 'TEAMMATE', 'TEAMMATE 2'].slice(0, versus.hunters);
  return names.map((name, i) => ({ id: 'seat-' + i, i, text: name + ': ' + seatName(versus.others[i]) }));
}
function startVersus() {
  const { side, hunters, others } = versus;
  aiMatch.start(side, { hunters, cast: side === 'boss' ? { boss: chosen.boss, hunters: others.slice(0, hunters) } : { boss: others[0], hunters: [chosen.hunter, ...others.slice(1, hunters)] } });
}
function showVersus() {
  const side = versus.side;
  show('<h2>' + (side === 'boss' ? 'Choose your Boss' : 'Choose your Hunter') + '</h2>' + castPicker(side) + '<div class="cast-seats"><button type="button" class="small" id="versus-hunters"></button>' + [0, 1, 2].map(i => '<button type="button" class="small" id="seat-' + i + '"></button>').join('') + '</div><div class="cast-actions"><button class="primary" id="versus-start">START</button><button class="small" id="menu-back">BACK</button></div>');
  bindCastPicker(side);
  const refresh = () => {
    setHudText('versus-hunters', 'MATCH: 1 VS ' + versus.hunters);
    const seats = versusSeats();
    for (let i = 0; i < 3; i++) {
      document.getElementById('seat-' + i).hidden = !seats[i];
      if (seats[i]) setHudText('seat-' + i, seats[i].text);
    }
  };
  document.getElementById('versus-hunters').onclick = () => { versus.hunters = versus.hunters % 3 + 1; refresh(); };
  const cycle = ['random', ...VoidCast.CAST.map(c => c.id)];
  for (let i = 0; i < 3; i++) document.getElementById('seat-' + i).onclick = () => { versus.others[i] = cycle[(cycle.indexOf(versus.others[i]) + 1) % cycle.length]; refresh(); };
  refresh();
  button('versus-start', startVersus);
  menuButton('menu-back', () => openMenu('ai'));
}
function openVersus(side) {
  if (game.mode !== 'menu') { game.newRun(); game.mode = 'menu'; }
  versus.side = side;
  openMenu('cast');
}
function updateLobby(state) {
  lobbyState = state;
  const text = document.getElementById('lobby-status'),
    code = document.getElementById('lobby-code'),
    copy = document.getElementById('lobby-copy'),
    begin = document.getElementById('lobby-start');
  if (text) text.textContent = state.text;
  if (code) code.textContent = state.code || '·····';
  if (copy) copy.hidden = !state.code;
  if (begin) begin.hidden = !state.hunters;
  const seats = document.getElementById('lobby-seats'), computers = state.seats - state.hunters;
  if (seats && state.seats) seats.textContent = 'MATCH: 1 VS ' + state.seats + (computers > 0 ? ' (' + computers + ' COMPUTER)' : '');
}
function showMenu() {
  if (menuPage === 'multiplayer') {
    show('<h2>Multiplayer</h2><p>Each player uses their own device. The host plays the Boss. Up to three friends join as Hunters, and the computer can fill empty places. First to 3 rounds wins.</p><p id="menu-notice" class="menu-notice" role="alert"></p><div class="menu-list"><button class="primary" id="host-room">HOST A ROOM</button><button class="small" id="join-room">JOIN A ROOM</button><button class="small" id="menu-back">BACK</button></div>');
    document.getElementById('menu-notice').textContent = menuNotice;
    menuButton('host-room', () => { openMenu('lobby'); networkTest.host(); });
    menuButton('join-room', () => openMenu('join'));
    menuButton('menu-back', () => openMenu('main'));
  } else if (menuPage === 'ai') {
    show('<h2>Boss vs Hunters</h2><p>You pick a side and the computer plays everyone else. First to 3 rounds wins.</p><div class="menu-list"><button class="primary" id="ai-boss">PLAY THE BOSS</button><button class="primary" id="ai-hunter">PLAY A HUNTER</button><button class="small" id="menu-back">BACK</button></div>');
    menuButton('ai-boss', () => openVersus('boss'));
    menuButton('ai-hunter', () => openVersus('hunter'));
    menuButton('menu-back', () => openMenu('main'));
  } else if (menuPage === 'cast') {
    showVersus();
  } else if (menuPage === 'join') {
    show('<h2>Join a room</h2><p>You play a Hunter.</p><form id="join-form" class="join-form"><label for="join-code">Room code</label><input id="join-code" class="room-code" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE"><p id="lobby-status" class="menu-notice" role="alert"></p><button type="submit" class="primary">JOIN</button></form><button class="small menu-single" id="menu-back">BACK</button>');
    document.getElementById('join-form').onsubmit = e => {
      e.preventDefault();
      if (networkTest.join(document.getElementById('join-code').value)) openMenu('lobby');
    };
    menuButton('menu-back', () => openMenu('multiplayer'));
    document.getElementById('join-code').focus();
  } else if (menuPage === 'lobby') {
    const joining = networkTest.isClient;
    show(joining ? '<h2>Choose your Hunter</h2><p id="lobby-status" role="status"></p>' + castPicker('hunter') + '<button class="small menu-single" id="lobby-cancel">CANCEL</button>' : '<h2>Your room</h2><p>Friends open the game, then choose Multiplayer → Join a room.</p><output id="lobby-code" class="room-code"></output><p id="lobby-status" role="status"></p><div class="cast-actions"><button class="primary" id="lobby-start" hidden>START</button><button class="small" id="lobby-copy" hidden>COPY CODE</button><button class="small" id="lobby-seats"></button><button class="small" id="lobby-cancel">CANCEL</button></div><p>Your Boss:</p>' + castPicker('boss'));
    bindCastPicker(joining ? 'hunter' : 'boss', () => networkTest.sendWho());
    if (!joining) document.getElementById('lobby-seats').onclick = () => networkTest.setSeats(lobbyState.seats % networkTest.MAX_HUNTERS + 1);
    updateLobby(lobbyState);
    menuButton('lobby-cancel', () => networkTest.leave());
    if (!joining) document.getElementById('lobby-start').onclick = () => networkTest.start();
    if (!joining) document.getElementById('lobby-copy').onclick = async () => {
      let done = false;
      try { await window.navigator.clipboard.writeText(lobbyState.code); done = true; } catch (_) {}
      const status = document.getElementById('lobby-status');
      if (status) status.textContent = done ? 'Code copied. Send it to your friends.' : 'Could not copy. Read the code out instead.';
    };
  } else {
    show('<h2 class="menu-title"><span>The</span>Donald</h2><div class="menu-list"><button class="small" id="tutorial">TUTORIAL</button><button class="primary" id="start">SINGLE PLAYER</button><button class="small" id="versus-ai">BOSS VS HUNTERS · AI</button><button class="small" id="multiplayer">MULTIPLAYER</button></div><ul class="key-hints" id="control-hint">' + keyHints() + '</ul>');
    button('tutorial', () => {
      game.taught = false;
      game.start();
    });
    button('start', () => game.skipLesson());
    menuButton('multiplayer', () => openMenu('multiplayer'));
    menuButton('versus-ai', () => openMenu('ai'));
  }
}
// --- Match screens ---
const mySide = () => playsHunter() ? 'hunter' : 'boss';
// A Hunter's name on screen, numbered when two play the same politician.
const seatLabel = h => (VoidCast.find(h.who)?.short || 'HUNTER') + (game.hunters().some(o => o !== h && o.who === h.who) ? ' ' + (h.slot + 1) : '');
const upgradeIcons = ids => (ids || []).map(id => VoidMatch.find(id)?.icon || '').join(' ');
// This player's own secret choices; another player's are never shown before the reveal.
function myDraft() {
  if (game.duel?.phase !== 'draft') return null;
  if (networkTest.isClient) return networkTest.draft;
  const who = playsHunter() ? game.player.slot : 'boss', offer = game.draft?.offers[who];
  return offer ? { offer, mine: game.draft.picks[who] || null } : null;
}
function scoreLine() {
  const { wins } = game.duel, mine = wins[mySide()], theirs = wins[playsHunter() ? 'boss' : 'hunter'];
  return 'YOU ' + mine + ' : ' + theirs + (playsHunter() ? ' BOSS' : game.partner ? ' HUNTERS' : ' HUNTER');
}
function showDraft({ offer, mine }) {
  if (mine) {
    show('<h2>Locked in.</h2><p id="draft-timer" class="menu-notice"></p><p>You picked <b>' + VoidMatch.find(mine).name + '</b>. Waiting for the others…</p>');
    return;
  }
  const opposing = game.opposing(mySide() === 'boss' ? 'boss' : game.player.slot);
  show('<h2>Pick one <em>in secret.</em></h2><p>' + scoreLine() + ' · Everyone sees the picks once all players have chosen.</p><p id="draft-timer" class="menu-notice"></p><div class="choices">' + offer.map((id, i) => {
    const u = VoidMatch.find(id), counter = u.counters.filter(c => opposing.includes(c)).map(c => VoidMatch.find(c).name);
    return '<button class="choice" id="pick' + i + '"><span>' + u.icon + '</span><b>' + u.name + '</b><small class="choice-action">' + u.action + '</small><small class="choice-detail">' + u.desc + '</small>' + (counter.length ? '<small class="synergy">COUNTERS ' + counter.join(', ') + '</small>' : '') + '</button>';
  }).join('') + '</div>');
  offer.forEach((_, i) => button('pick' + i, () => networkTest.isClient ? networkTest.choose(i) : game.choose(playsHunter() ? game.player.slot : 'boss', i)));
}
function showReveal() {
  const name = who => who === 'boss' ? game.boss.name + (playsHunter() ? '' : ' (YOU)') : seatLabel(game.hunters().find(h => h.slot === who)) + (playsHunter() && who === game.player.slot ? ' (YOU)' : '');
  show('<h2>The picks</h2><div class="reveal">' + game.duel.reveal.map(({ who, id }) => {
    const u = VoidMatch.find(id);
    return '<div class="reveal-pick' + (who === 'boss' ? ' reveal-boss' : '') + '"><small>' + name(who) + '</small><b>' + u.icon + ' ' + u.name + '</b><span>' + u.action + '</span></div>';
  }).join('') + '</div><p>Round ' + (game.duel.round + 1) + ' starts in a moment.</p>');
}
function showDuelResult() {
  const { champion, wins, side } = game.duel, won = champion === mySide(), host = networkTest.role === 'boss';
  show('<h2>' + (won ? 'You win.' : 'You lose.') + '</h2><p>' + (champion === 'boss' ? 'The Boss wins the match' : game.partner ? 'The Hunters win the match' : 'The Hunter wins the match') + ', ' + Math.max(wins.boss, wins.hunter) + ' rounds to ' + Math.min(wins.boss, wins.hunter) + '.</p>' + (host || side ? '' : '<p>Waiting for the host to start another match.</p>') + '<div class="menu-list">' + (host || side ? '<button class="primary" id="rematch">PLAY AGAIN</button>' : '') + (side ? '<button class="small" id="change-cast">CHANGE POLITICIANS</button><button class="small" id="switch-side">PLAY ' + (side === 'boss' ? 'A HUNTER' : 'THE BOSS') + '</button>' : '') + '<button class="small" id="duel-leave">' + (side ? 'MENU' : 'LEAVE') + '</button></div>' + (side ? '' : '<p>For the next match:</p>' + castPicker(mySide())));
  if (!side) bindCastPicker(mySide(), () => networkTest.sendWho());
  if (side) {
    button('rematch', () => aiMatch.again());
    menuButton('change-cast', () => openVersus(side));
    menuButton('switch-side', () => openVersus(side === 'boss' ? 'hunter' : 'boss'));
    menuButton('duel-leave', returnToMenu);
    return;
  }
  if (host) button('rematch', () => networkTest.start());
  menuButton('duel-leave', () => networkTest.leave());
}
// The match screen to show now, or null while fighting or paused.
function matchView() {
  const duel = game.duel;
  if (!duel || game.mode !== 'bossPractice') return null;
  if (duel.champion) return 'duel:' + duel.champion;
  if (duel.phase === 'reveal') return 'reveal:' + duel.round;
  const draft = myDraft();
  return draft ? 'draft:' + duel.round + ':' + (draft.mine || '') : null;
}
function syncOverlay() {
  buttonEditor.sync();
  const view = buttonEditor.active ? 'buttons' : game.mode === 'menu' ? 'menu:' + menuPage : matchView() || game.mode;
  if (lastView === view) return;
  lastView = view;
  document.getElementById('game-stage').dataset.screen = game.mode === 'menu' ? 'menu' : 'arena';
  frameClock.reset();
  updateTutorialInstruction();
  fitArena();
  release();
  syncTouchControls();
  if (buttonEditor.active) {
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
    return;
  }
  if (matchView()) {
    if (view.startsWith('duel:')) showDuelResult();
    else if (view.startsWith('reveal:')) showReveal();
    else showDraft(myDraft());
    return;
  }
  if (['play', 'bossPractice', 'tutorial', 'tutorialSuccess', 'reward', 'debug'].includes(game.mode)) {
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
    return;
  }
  if (game.mode === 'menu') {
    showMenu();
  } else if (game.mode === 'tutorialIntro') {
    show('<h2>Jump. Land. Swing.</h2><p>Jump near the shield → land → swing.</p><div class="menu-list"><button class="primary" id="practice">PRACTICE</button><button class="small" id="skip">SKIP</button></div>');
    button('practice', () => game.practice());
    button('skip', () => game.skipLesson());
  } else if (game.mode === 'tutorialDone') {
    show('<h2>Practice complete</h2><button class="primary icon-button" id="lessonDone" aria-label="Play" title="Play">' + uiIcon('play') + ' PLAY</button>');
    button('lessonDone', () => game.newRun());
  } else if (game.mode === 'paused') {
    const canTouch = inputMode === 'touch' || window.navigator.maxTouchPoints > 0;
    const mine = game.duel && (playsHunter() ? game.player.items : game.duel.bossItems);
    show('<div class="pause-primary"><h2>Paused</h2><button class="primary" id="resume" aria-label="Resume" title="Resume">RESUME</button></div><p class="pause-summary">' + (game.duel ? 'Round ' + game.duel.round + ' · ' + scoreLine() : 'Level ' + game.chapter + ' / ' + THEMES.length + ' · Wave ' + game.wave + ' / ' + VoidUpgrades.RULES.waves + ' · Score ' + game.score + ' · ' + Math.floor(game.time) + ' seconds') + '</p><details class="pause-section" id="pause-controls"><summary>Controls &amp; help</summary><p id="controls-help-text"></p></details><details class="pause-section" id="pause-build"><summary>Your build · ' + (mine || game.items).length + ' upgrades</summary><div class="pause-build">' + (mine ? mine.map(id => VoidMatch.find(id)).map(u => '<div class="pause-item"><b>' + u.icon + ' ' + u.name + '</b><p>' + u.action + '. ' + u.desc + '</p></div>').join('') || '<p>No upgrades selected yet.</p>' : buildDetails()) + '</div></details><div class="pause-settings"><button class="small icon-button" id="sound" aria-label="Mute sound" title="Mute sound"></button><button class="small restart-button" id="restart" aria-label="Restart run" title="Restart run">' + uiIcon('restart') + ' RESTART</button><button class="small" id="to-menu">MENU</button>' + (canTouch ? '<button class="small pause-wide" id="edit-buttons">MOVE TOUCH BUTTONS</button>' : '') + '</div>');
    if (canTouch) button('edit-buttons', () => buttonEditor.open());
    menuButton('to-menu', returnToMenu);
    button('resume', () => game.pause());
    button('restart', () => game.duel?.side ? aiMatch.again() : game.newRun());
    document.getElementById('resume').focus();
    updateSoundButton();
    document.getElementById('sound').onclick = () => {
      VoidSound.toggle();
      updateSoundButton();
    };
  } else if (game.mode === 'upgrade') {
    const dropped = game.offerKind === 'super', last = game.wave >= VoidUpgrades.RULES.waves;
    const head = dropped ? '<h2>' + bossName(game.theme) + ' dropped a <em>super upgrade.</em></h2>' : '<h2>Build a <em>better bad idea.</em></h2>',
      next = dropped ? 'Next: level ' + (game.chapter + 1) + ', ' + bossName(THEMES[game.chapter]) + '.' : last ? 'Next: ' + bossName(game.theme) + ', the Boss.' : 'Next: wave ' + (game.wave + 1) + ' of ' + VoidUpgrades.RULES.waves + '.';
    if (game.offer.length === 0) {
      show('<h2>Build complete.</h2><p>You own every upgrade. ' + next + '</p><button class="primary" id="buildContinue">CONTINUE ↗</button>');
      button('buildContinue', () => game.takeOffer(0));
    } else {
      show(head + '<p>' + (dropped ? 'Pick one. It lasts for the whole run. ' : 'Wave ' + game.wave + ' cleared. Pick one upgrade. ') + next + '</p><div class="choices' + (dropped ? ' super' : '') + '">' + game.offer.map((u, i) => {
        const copy = game.level(u.id) + 1, card = VoidUpgrades.text(u, copy), partner = game.items.find(id => synergy(id, u.id));
        return '<button class="choice" id="pick' + i + '"><span>' + u.icon + '</span>' + (game.offerWhy[i] ? '<i class="choice-why">' + game.offerWhy[i] + '</i>' : '') + '<b>' + u.name + (copy > 1 ? ' II' : '') + '</b><small class="choice-action">' + itemAction(u, copy) + '</small><small class="choice-detail">' + card.desc + '</small>' + (partner ? '<small class="synergy">SYNERGY WITH ' + UPGRADES.find(x => x.id === partner).name + ': ' + synergy(partner, u.id) + '</small>' : '') + '</button>';
      }).join('') + '</div>');
      game.offer.forEach((_, i) => button('pick' + i, () => game.takeOffer(i)));
    }
  } else if (['dead', 'win'].includes(game.mode)) {
    const win = game.mode === 'win';
    const { best, beaten } = recordBest(),
      stats = [['Score', game.score], ['Time', Math.floor(game.time) + 's'], ['Level', game.chapter + ' / ' + THEMES.length], [beaten ? 'New best!' : 'Best', best]];
    show('<h2>' + (win ? 'Victory. <em>At what cost?</em>' : 'Dropped <em>the cash.</em>') + '</h2>' + (win ? '<p>All five Bosses are defeated.</p>' : '') + '<dl class="result-stats">' + stats.map(([name, value], i) => '<div' + (i === 3 && beaten ? ' class="result-best"' : '') + '><dt>' + name + '</dt><dd>' + value + '</dd></div>').join('') + '</dl><div class="menu-list"><button class="primary restart-button" id="again" aria-label="Restart run" title="Restart run">' + uiIcon('restart') + ' RESTART</button><button class="small" id="to-menu">MENU</button></div>');
    menuButton('to-menu', returnToMenu);
    button('again', () => game.newRun());
  }
}
// Every upgrade in the campaign build once, with how many copies it has.
function buildList() {
  return [...new Set(game.items)].map(id => {
    const u = VoidUpgrades.find(UPGRADES, id), copy = game.level(id);
    return { ...u, copy, isSuper: VoidUpgrades.SUPERS.includes(u), title: u.name + (copy > 1 ? ' II' : ''), desc: u.desc + (copy > 1 ? ' ' + VoidUpgrades.SECOND[id].desc : '') };
  });
}
function buildDetails() {
  return buildList().map(u => '<div class="pause-item"><b>' + u.icon + ' ' + u.title + '</b>' + (u.isSuper ? ' <i class="super-tag">SUPER</i>' : '') + '<p>' + u.desc + '</p></div>').join('') + (game.items.length === 2 && synergy(...game.items) ? '<p class="buildsynergy">SYNERGY: ' + synergy(...game.items) + '</p>' : '') + (game.items.length ? '' : '<p>No upgrades selected yet.</p>');
}
function setHudText(id, value) {
  const el = document.getElementById(id);
  if (el.textContent !== value) el.textContent = value;
}
const SKILL_CONTROLS = { volley: 'attack', strike: 'jump', slam: 'slam' };
const skillWaits = {};
// Marks one control as cooling (with seconds left) or ready. CSS draws both states.
function showWait(el, wait, cooldown) {
  const left = wait > 0 ? (Math.ceil(wait * 10) / 10).toFixed(1) : '';
  if (el.dataset.wait !== left) el.dataset.wait = left;
  el.style.setProperty('--charge', Math.round((1 - clamp(wait / cooldown, 0, 1)) * 100) + '%');
}
function updateSkills() {
  const asBoss = game.mode === 'bossPractice' && !playsHunter(),
    skills = game.bossSkills();
  document.getElementById('skill-bar').hidden = !asBoss || inputMode === 'touch';
  if (!asBoss) {
    const jump = document.getElementById('jump'), attack = document.getElementById('attack'), wait = game.player.jumpCd;
    setHudText('jump', 'JUMP');
    showWait(jump, wait, PLAYER_ABILITIES.jump.cooldown);
    jump.style.opacity = wait > 0 ? '.65' : '1';
    jump.setAttribute('aria-label', wait > 0 ? 'Jump ready in ' + wait.toFixed(1) + ' seconds' : 'Jump ready');
    setHudText('attack', 'ATTACK');
    showWait(attack, 0, 1);
    attack.style.opacity = '1';
    attack.setAttribute('aria-label', 'Hold Attack; drag to aim');
    return;
  }
  for (const { slot, name, short, cooldown } of skills) {
    const wait = game.practiceCooldowns?.[slot] || 0, control = document.getElementById(SKILL_CONTROLS[slot]), cell = document.getElementById('skill-' + slot),
      blocked = !game.bossCanAct() || slot === 'slam' && game.boss.stun > 0;
    setHudText(control.id, short || name);
    setHudText('skill-' + slot + '-name', name);
    for (const el of [control, cell]) {
      showWait(el, wait, cooldown);
      el.style.opacity = blocked ? '.5' : '1';
    }
    control.setAttribute('aria-label', name + (wait > 0 ? ' ready in ' + wait.toFixed(1) + ' seconds' : ' ready'));
    // The volley comes back too often for a sound of its own.
    if (wait <= 0 && skillWaits[slot] > 0 && cooldown > 2) VoidSound.play('ready');
    skillWaits[slot] = wait;
  }
}
function hud() {
  const p = game.player,
    boss = game.boss;
  const tutorial = ['tutorialIntro', 'tutorial', 'tutorialSuccess', 'tutorialDone'].includes(game.mode);
  document.getElementById('debug-status').hidden = !game.debugInvincible;
  document.getElementById('health').style.color = heartFlash > 0 ? '#fff3dd' : '#ff6a61';
  const equipped = buildList();
  setHudText('equipped', game.duel ? (seatLabel(p) + ' ' + upgradeIcons(p.items)).trim() : equipped.length ? equipped.map(u => u.icon + (u.copy > 1 ? '²' : '')).join('  ') : '');
  document.getElementById('equipped').title = equipped.map(u => u.title).join(', ');
  setHudText('health', game.debugInvincible ? '∞ HEARTS' : '♥ '.repeat(Math.max(0, p.hp)) + '♡ '.repeat(Math.max(0, p.maxhp - p.hp)));
  const mate = document.getElementById('partner-health');
  mate.hidden = !game.partner;
  mate.dataset.count = game.partners.length;
  if (game.partner) {
    const view = game.partners.map(h => {
      const hearts = Math.max(0, h.hp);
      return '<div>' + '♥ '.repeat(hearts) + (hearts ? '♡ '.repeat(h.maxhp - hearts) : '') + '<b>' + seatLabel(h) + ' ' + upgradeIcons(h.items) + (hearts ? '' : ' DOWN') + '</b></div>';
    }).join('');
    if (mate.dataset.view !== view) mate.innerHTML = mate.dataset.view = view;
  }
  setHudText('chapter-label', tutorial ? '' : game.duel ? 'ROUND ' + game.duel.round : game.mode === 'bossPractice' ? 'BOSS PRACTICE' : 'LEVEL ' + game.chapter + ' / ' + THEMES.length);
  setHudText('wave-label', tutorial ? '' : game.duel ? scoreLine() : game.mode === 'bossPractice' ? 'TRAINING HUNTER' : game.mode === 'reward' ? '' : boss ? 'MINIONS ' + game.remaining() : 'WAVE ' + game.wave + ' / ' + VoidUpgrades.RULES.waves + ' · ENEMIES ' + game.spawned + ' / ' + game.waveTotal);
  setHudText('boss-label', game.duel ? (boss.name + ' ' + upgradeIcons(game.duel.bossItems)).trim() : game.mode === 'bossPractice' ? boss.name : game.mode === 'reward' ? 'ARENA CLEAR' : boss ? boss.dead ? 'BOSS DOWN · ENEMIES LEFT: ' + game.remaining() : bossName(game.theme) + (boss.hp < boss.maxhp * .5 ? ' / ENRAGED' : '') : tutorial ? 'PRACTICE' : 'NEXT: ' + bossName(game.theme));
  const meter = document.getElementById('boss-meter'),
    // Before the Boss arrives, the same bar fills as the wave spawns.
    percent = boss ? Math.max(0, boss.hp / boss.maxhp * 100) : game.spawned / game.waveTotal * 100;
  meter.hidden = boss ? boss.dead : tutorial || game.mode === 'reward';
  meter.setAttribute('aria-label', boss ? 'Boss health' : 'Wave progress');
  meter.setAttribute('aria-valuenow', String(Math.round(percent)));
  document.getElementById('boss-fill').style.width = percent + '%';
  document.getElementById('boss-fill').style.background = boss ? '#d93a3f' : '#ffd15c';
  updateBossIntro();
  setHudText('jumptext', p.jumpCd > 0 ? 'Jump ready in ' + p.jumpCd.toFixed(1) + ' seconds' : 'Jump ready');
  updateSkills();
  updateTutorialInstruction();
  const message = document.getElementById('arena-message');
  const countdown = game.duel && !game.duel.winner ? Math.ceil(game.duel.countdown) : 0;
  const timer = document.getElementById('draft-timer');
  if (timer) setHudText('draft-timer', game.duel?.phase === 'draft' && !game.duel.side ? Math.ceil(game.duel.timer) + ' seconds left' : '');
  const down = playsHunter() && !!game.partner && !game.duel?.winner && p.hp <= 0 && game.partners.some(h => h.hp > 0);
  message.hidden = !(countdown || down || game.messageTime > 0 && (game.mode === 'play' || game.duel && game.mode === 'bossPractice') && !introShown());
  if (!message.hidden) setHudText('arena-message', countdown ? 'ROUND ' + game.duel.round + ' IN ' + countdown : down ? 'YOU ARE DOWN · YOUR TEAM FIGHTS ON' : game.message);
  const prompt = document.getElementById('arena-prompt');
  prompt.hidden = game.mode !== 'reward';
  if (!prompt.hidden) setHudText('arena-prompt', game.prompt());
}
// A new campaign Boss gets a short entrance strip during its opening grace. It never pauses play.
let introBoss = null,
  introUntil = 0;
function introShown() {
  return !document.getElementById('boss-intro').hidden;
}
function updateBossIntro() {
  const el = document.getElementById('boss-intro'),
    boss = game.mode === 'play' && !game.duel ? game.boss : null;
  if (boss && boss.id !== introBoss && !boss.dead) {
    introBoss = boss.id;
    introUntil = game.time + 2.4;
    setHudText('boss-intro-name', bossName(game.theme));
    setHudText('boss-intro-title', game.theme.subtitle);
    VoidScene.drawPortrait(document.getElementById('boss-intro-art'), game.chapter);
  }
  el.hidden = !boss || boss.dead || boss.id !== introBoss || game.time >= introUntil;
}
// Best score stays in this browser. Infinite-heart test runs do not count.
function recordBest() {
  let best = 0;
  try { best = Number(window.localStorage.getItem('void-arena-best')) || 0; } catch (_) {}
  const beaten = !game.debugInvincible && game.score > best;
  if (beaten) {
    best = game.score;
    try { window.localStorage.setItem('void-arena-best', String(best)); } catch (_) {}
  }
  return { best, beaten };
}
function returnToMenu() {
  game.newRun();
  game.mode = 'menu';
  openMenu('main');
  hud();
}
function keyHints() {
  const keys = inputMode === 'touch'
    ? [['LEFT SIDE', 'move'], ['ATTACK', 'hold or drag'], ['JUMP', 'dodge and stomp']]
    : [['WASD', 'move'], ['CLICK', 'attack'], ['SPACE', 'jump'], ['P', 'pause']];
  return keys.map(([key, use]) => '<li><kbd>' + key + '</kbd>' + use + '</li>').join('');
}
function itemAction(u, copy = 1) {
  return VoidUpgrades.text(u, copy).action || {
    pull: 'Land → pull enemies together',
    settle: 'Land → hit inside → explosion',
    bounce: 'Swing → echo into another enemy',
    clone: 'Jump → leave a fighting clone',
    landing: 'Land → leave a slowing zone',
    chain: 'Land → mark enemies → death shards'
  }[u.id];
}
function arenaStageSize(viewWidth, viewHeight) {
  return {
    width: Math.max(1, viewWidth),
    height: Math.max(1, viewHeight)
  };
}
function syncCameraRoom() {
  if (cameraRoom === game.room) return;
  cameraRoom = game.room;
  camera.snap(game.player);
  cameraStamp = null;
  release();
  keyboardController.refreshAim();
}
function fitArena() {
  const size = arenaStageSize(window.visualViewport?.width || window.innerWidth || W, window.visualViewport?.height || window.innerHeight || H);
  const stage = document.getElementById('game-stage');
  stage.style.width = size.width + 'px';
  stage.style.height = size.height + 'px';
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const changed = camera.width !== size.width || camera.height !== size.height || viewDpr !== dpr;
  if (!changed) {
    applyTouchLayout();
    return;
  }
  viewDpr = dpr;
  camera.resize(size.width, size.height);
  camera.keepVisible(game.player);
  applyTouchLayout();
  canvas.width = Math.round(size.width * dpr);
  canvas.height = Math.round(size.height * dpr);
  release();
  frameClock.reset();
  cameraStamp = null;
  keyboardController.refreshAim();
}
function updateTutorialInstruction() {
  const el = document.getElementById('arena-instruction'),
    tutorial = ['tutorial', 'tutorialSuccess'].includes(game.mode),
    // Online, show the controls only while nobody can act; they cover the arena.
    practice = game.mode === 'bossPractice' && !(game.duel && game.duel.countdown <= 0),
    visible = tutorial || practice;
  const changed = el.hidden === visible;
  el.hidden = !visible;
  if (practice) setHudText('arena-instruction', controlDescription());
  else if (tutorial) setHudText('arena-instruction', game.mode === 'tutorialSuccess' ? 'HIT! Jump → break shield → swing.' : game.lessonStage === 'attack' ? inputMode === 'touch' ? 'Shield broken! Hold ATTACK near the dummy.' : 'Shield broken! Aim at the dummy and hold left click.' : inputMode === 'touch' ? 'Tap JUMP and land close to the shield dummy.' : 'Press SPACE and land close to the shield dummy.');
  if (changed) fitArena();
}

function controlDescription() {
  if (game.mode === 'bossPractice' && playsHunter()) return inputMode === 'touch' ? 'Left stick: move · Hold ATTACK: auto aim · Drag ATTACK: manual aim · JUMP: dodge and stomp' : 'WASD / arrows: move · Mouse: aim + hold click to attack · SPACE: dodge and stomp';
  if (game.mode === 'bossPractice' && game.duel) {
    const [first, second, third] = game.bossSkills().map(skill => skill.name);
    return inputMode === 'touch' ? 'Left stick: move · Buttons: ' + [first, second, third].join(', ') : 'WASD / arrows: move · Hold click: ' + first + ' · SPACE: ' + second + ' · E: ' + third + (networkTest.isActive ? '' : ' · P / ESC: pause');
  }
  if (game.mode === 'bossPractice') return inputMode === 'touch' ? 'Left stick: move Boss · VOLLEY: radial shots · STRIKE: warned missile · SLAM: close shockwave' : 'WASD / arrows: move Boss · Hold click: radial volley · SPACE: warned missile strike · E: close shockwave · P / ESC: pause';
  return inputMode === 'touch' ? 'Left stick: move · Hold ATTACK: auto aim · Drag ATTACK: manual aim · JUMP: jump' : 'WASD / arrows: move · Mouse: aim + hold click to attack · SPACE: jump · P / ESC: pause';
}
function updateControlHints() {
  const help = document.getElementById('controls-help-text'),
    hint = document.getElementById('control-hint');
  if (help) help.textContent = controlDescription() + '. After a Boss, walk into the golden case to heal and choose a super upgrade.';
  if (hint) hint.innerHTML = keyHints();
  canvas.setAttribute('aria-label', controlDescription());
  updateTutorialInstruction();
}
