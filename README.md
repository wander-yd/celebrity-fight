# The Donald — Void Arena

A buildless browser game. The intended rules and change boundaries live in `SPEC.md`; the current handoff is `planning/current-state.json`.

## Source map

| File | Responsibility |
| --- | --- |
| `dist/core.js` | Pure combat simulation, shared ability/item definitions and generated item descriptions |
| `dist/timing.js` | Fixed 60 Hz simulation clock, bounded stall recovery |
| `dist/arena-objects.js` | Walls, pillars, crates, barrels, springboards, and the layouts of every level and match |
| `dist/characters.js` | The six politicians: attack, landing, Boss skills, health and speed on each side |
| `dist/upgrades.js` | Campaign upgrades, second copies, super upgrades and the choice rule |
| `dist/boss-skills.js`, `dist/weapon.js`, `dist/projectile.js` | What each kind of skill, attack and shot does |
| `dist/match.js`, `dist/ai.js` | Match upgrades and computer players |
| `dist/camera.js` | Pure fixed-area camera, soft edge target and world/screen projection |
| `dist/state.js` | Shared browser state and canvas/overlay references |
| `dist/render.js` | Ordered canvas drawing passes and plain fallback figures |
| `dist/art.js`, `dist/sprites.js`, `dist/stages.js` | Pixel artwork: motion and effects, characters, backdrops |
| `dist/ui.js` | Menus and HUD text |
| `dist/sound.js` | Synthesised sound effects and the saved sound switch |
| `dist/button-editor.js` | Moving the touch buttons on the real game screen |
| `dist/debug.js` | Pausing Debug & Codex dialog |
| `dist/controller.js` | Pure device-independent command format and simulation mapping |
| `dist/input-keyboard.js` | Keyboard/mouse adapter |
| `dist/input-touch.js` | Touch gestures, soft/manual aim and feedback adapter |
| `dist/input.js` | Adapter coordination, command dispatch and interruption clearing |
| `dist/game.js` | Clock integration and startup |
| `dist/styles.css` | Page, arena, menus and Codex styling |
| `dist/index.html` | Page structure and explicit classic-script load order |

No framework, bundler, install step or runtime dependency is required. Keep the script order in `index.html`; `game.js` creates the clock and Debug dialog, then binds input and starts the application after the other scripts load. Formatting tools are not required to run or publish the game.

## Play locally

Open `dist/index.html` in a browser. Nothing needs installing. Only Multiplayer needs an internet connection.

## Verification

Run from the repository root:

```sh
node tests/run.cjs
```

The suites cover simulation rules, HTML-backed DOM fixtures, frame-rate timing, historical combat/world-render parity, CSS structure and UI/UX geometry/flows. Historical comparisons use the v22 commit already in Git history and require no network.

The DOM/canvas fixture is deliberately limited: it catches missing or unmounted element IDs and loads the actual shipped scripts, but cannot verify browser layout, native input behavior or game feel. Those require a browser/device playtest.

When editing rendering, preserve the threat layers: ground → actors/effects → jump indicator → hostile projectiles; readable HUD text and the touch Jump control live in DOM bars outside the world. Keep gameplay numbers in `PLAYER_ABILITIES` and read those definitions in descriptions instead of copying numeric text.

## Game layout

The full visual viewport is the game screen. Hearts/menu controls and the Boss/Jump HUD float above the world with no reserved header/footer bars. HUD text stays at readable CSS sizes; only controls accept pointer events. The square arena interior is668×668 in728×728 world units (area within0.1% of the old904×494 arena). Spawns, movement, projectiles, health kits and two opposite conveyors share the same exported arena geometry.

`camera.js` is presentation-only: visible area270400 world units², exponential ground-follow10/s, soft edge overscan96. Portrait and landscape change the view shape, not its area or simulation. Near an edge, following gradually weakens; outside the arena is black. Rotation preserves the view center when possible and minimally corrects it if Donald would leave the new view. It never repositions entities or advances combat. New rooms snap the camera. Jump height affects art only.

Mouse aim is recomputed through the inverse of the same camera used for drawing, including a stationary cursor while the camera moves. Touch dragging uses CSS-screen deltas, independent of world scale. Resize releases stale touch/held-pointer input and discards clock catch-up. The backing canvas uses capped DPR2; CSS viewport and physical buffer size remain separate.

Tests include camera corner/inverse/equal-area/rotation cases and controlled interior combat parity vs Build35. Full-arena trajectories/render traces intentionally differ; the parity test excludes relocated conveyors, boundary contacts and long projectile travel while dedicated scenarios test their new geometry. Combat constants and character/enemy/weapon art remain compared. Preview used a desktop browser and390×844/844×390 game frames; this does not establish physical phone touch comfort or offscreen-attack fairness.

## Release history

`dist/releases.js` is the single human-maintained source for the Updates tab. Add one newest-first entry per published release, bump currentVersion (Sites Build), displayVersion and HTML asset queries together, and keep notes to one or two player-visible changes. Dates use Asia/Kuala_Lumpur. Record actual verification limits. No background fetch, local history or automatic code-change tracking is used.

For each historical entry, copy savedVersionId and commitSha from Sites list_site_versions/get_site_version. The current release cannot embed its own resulting Git SHA or saved ID: it resolves through projectId + currentVersion using Sites version discovery; fill its exact references when preparing the next release. Never guess references. Rollback is a separate, explicitly requested Sites action; this tab is read-only. Older versions may lack later bug fixes (notably v30 reward visibility).

From Build33 onward, displayVersion uses 0.feature.patch: small fixes/UI cleanup increment patch, meaningful new features increment feature and reset patch. Reserve1.0.0 for an explicitly approved release milestone; no Alpha/Beta labels. Historical v22–v32 entries keep their original numbers.

## GitHub backup workflow

Sites remains the publishing source. GitHub is a one-way private source backup, not a second deployment. The connector mirrors the source tree into GitHub commits, so its commit SHA differs from the exact Site source SHA. See [backup and restore](docs/backup-and-restore.md); Site rollback IDs and source tags are recorded in `planning/published-versions.json`.

Private repository `wander-yd/celebrity-fight` is verified through Build48. GitHub `main` and `release/v0.4.0-build48` contain the Build48 source tree; the exact published source commit and Site rollback version remain in `planning/published-versions.json`.
# Mobile controls (0.2.1 / Build37)

Touch uses a visible left floating stick and an inset 84px Jump button. Hold/drag on the left to move with the existing auto aim/attack; use the other thumb to jump. A small neutral zone filters finger jitter; maximum movement speed is unchanged. Controls follow touch versus mouse/keyboard input, not screen width. Mouse/keyboard keeps WASD/arrows, mouse aiming/hold attack and Space to jump. Rotate or open Pause/Debug to safely release held touch.

`tests/touch.cjs` covers input switching, radial movement, independent fingers, capture cancellation and transitions. Browser frame layouts were inspected; physical-device touch comfort still needs playtest. See `planning/touch-controls.md`.

## Local touch tuning (0.2.2 / Build38)

The movement stick now fades at its release point instead of returning to a home corner. Debug → Controls lets you drag/resize Jump or use the labelled sliders, independently for Portrait and Landscape. Changes autosave on the current browser; Reset restores the selected profile; Copy config copies or exposes selectable JSON to share for default tuning. This does not change other players' defaults. Relative positions are constrained to the current safe area; opposite-orientation preview is approximate until rotation. Storage failure falls back to session-only settings with a visible message.

`touch-layout.js` owns versioned layout validation/storage and safe positioning; `debug.js` owns the paused editor. See `planning/touch-layout-tuning.md` for limits and verification.

## Landing contact fix (0.2.3 / Build39)

Landing no longer relocates overlapping bodies. A per-target contact-only exit window waits for stun recovery, then expires after 0.3 seconds or immediately on separation. It never extends projectile/explosion immunity. Jump damage, shield breaking and item interactions remain unchanged. `tests/landing-contact.cjs` covers recovery, re-entry, unrelated enemies, resistant Bosses, projectile/blast damage, pause and resets. Historical combat parity disables only the baseline's former landing relocation; dedicated scenarios verify the intentional difference.

## Independent mobile attack (0.3.0 / Build40)

Left touch movement no longer attacks. Tap ATTACK requests one swing at the next available normal cooldown; hold repeats. Drag12 CSS pixels to switch the current press to manual aim; release ends repeat, while an initiated swing completes. A single pending tap cannot accumulate repeated clicks. Soft aim selects visible targets, prioritizes melee reach, retains nearby targets to reduce flicker and keeps facing if none are visible. It never changes reach/damage/cadence. Input adapters feed the existing simulation aim/attack interface.

ATTACK defaults to96px and Jump84px above-left, with safe-area and non-overlap placement. Debug Controls edits both buttons independently in portrait/landscape; Reset resets the selected orientation. Version2 local storage migrates version1 Jump settings without overwriting the old storage key. Layout can shrink on tiny viewports to keep buttons separate. Help follows actual touch/keyboard mode. Keyboard/mouse and landing behavior remain unchanged.

`tests/attack.cjs` covers independent fingers, tap/hold cadence, manual direction, target stability/visibility/reach, interruptions and desktop inputs. Layout tests cover migration, both buttons and extreme placement. Browser editor checks complement fixtures; physical-phone ergonomics and fast Attack→Jump thumb switching remain playtest evidence.

## Swing aiming (0.3.1 / Build41)

Player swings track live aim during0.12s windup, commit direction for the downswing/0.20s impact, and visually turn back toward live aim during recovery to0.42s via the shortest angle. Impact never overwrites the player's live aim or hits twice. Clone rules and melee stats are unchanged. `tests/swing-aim.cjs` covers boundary locking, damage, recovery, clones and combat/tutorial/touch integration. Historical parity explicitly excludes the new steering behavior. Physical-device feel remains pending.

## Controller extraction (0.3.2 / Build42)

Device adapters emit moveX/moveY, world aim, attackHeld, attackPressed and jumpPressed. `controller.js` snapshots those commands without DOM dependencies and maps them onto the retained simulation interface. `input.js` selects the adapter, clears both on interruption, and acknowledges pending taps only after a swing starts. Immediate Jump requests pass through `Arena.applyInputActions`; normal fixed steps never replay the request. Existing shared browser state remains in state.js; Actor/Ability/state encapsulation and networking are deferred.

`tests/controllers.cjs` verifies identical device commands, immediate one-shot Jump, pending taps, clearing without deleting swings, and representative keyboard/touch replay against Build41. Existing full regression remains required. Stop for desktop/phone smoke playtest before extracting an Ability.

## Frozen touch aim (0.3.3 / Build43)

Normal ATTACK release captures the last direction, including a single pending tap. Idle and released reads never query targets; a new press restores assisted aim. Touch manual/frozen commands carry an optional aimAngle so movement cannot shift facing through stale world coordinates. Mouse aim, damage, cadence and swing locking remain unchanged. Cancellation clears the pending attack without selecting a target.

Five regression groups cover idle combat/tutorial movement, queued release, enemy motion after release, manual movement and cancellation. Full regression passes; physical-phone feel remains pending.

## Modularization first slice (0.3.4 / Build44)

Dollar Stack is the primary weapon, extracted to `dist/weapon.js`; it owns swing timing and hit resolution while Arena remains the authority for targets, damage, effects and build synergies. Arena supply collection lives in `dist/pickup.js`. The former `ITEMS` catalog is named `UPGRADES`; the health kit remains a ground pickup and reward choices remain upgrades. No new gameplay content or combat tuning was added.

Full regression and historical parity pass. Actor-state and boss special-skill/projectile/effect extraction are still subsequent stages; this is the first bounded migration, not the completed modular refactor.

## Actor state and Boss skill slice (0.3.5 / Build45)

`actor-state.js` creates Player, minion and Boss records; the Arena simulation remains their sole owner. `boss-skills.js` contains Xi's existing radial volley and aimed follow-up. `projectile.js` constructs bullet and hazard records; Arena continues to tick them and decide collisions/damage. No new behavior is introduced. Other Boss attack patterns, projectile ticking and visual-effect lifecycle remain queued.

The full test suite and deterministic historical frame-by-frame parity pass.

## Boss skills, projectiles and effects (0.3.6 / Build46)

All three unchanged Boss attack patterns are selected in `boss-skills.js`. `projectile.js` owns bullet/hazard construction and ticking; `effects.js` owns visual effect creation and expiry. `actor-state.js` creates player, minion and Boss records, while Arena remains authoritative for simulation state, collision and damage. Weapon, pickup and Upgrade boundaries from Build44 are retained. No new attacks or tuning.

Full regression and historical frame-by-frame parity pass. The small modularization sequence is complete; future role-specific weapons and additional skills remain content/design decisions.

## Debug Boss Practice (0.3.7 / Build47)

The Bosses page of the password-locked Debug & Codex window can start Boss Practice, a standalone Khamenei test room. The player controls the Boss with WASD/arrow keys or the mobile movement stick; hold/click Attack for the radial volley and press Space/Strike for a delayed missile warning. A Hunter opponent moves around the Boss, attacks with the existing melee weapon, and attempts to leave missile warning circles. Defeated Hunters respawn, and a defeated practice Boss resets so the session continues. The skill bar (keyboard) and the touch buttons show the seconds left on each skill. Pause/resume preserves the practice mode; starting a normal run clears practice state.

The two practice attacks call helpers in `boss-skills.js`, and the normal chapter-three AI composes those same helpers in its original order and cooldown. Practice suppresses only the campaign threshold bombardment; normal-level Boss behavior remains parity-tested. Tests cover attack cooldowns, telegraph dodging, opponent attacks, resets, pause/resume, Debug entry and isolation from normal runs. Physical mobile control feel remains untested.

## Online match (0.5.0 / Build49, two Hunters since 0.5.1 / Build50)

Main menu → Multiplayer. The host plays the Boss and shares a 5-character room code; one or two friends choose Join a room and play the Hunters. With one Hunter in the room the host can start 1 against 1; a second Hunter starts 1 against 2 at once. A 3-second countdown starts the match and the host can start a rematch. The Hunters move, aim, jump and stomp by the single-player rules. The match lives in `Arena.duel` on top of Boss Practice; `network.js` still leaves every hit decision to the host.

A downed Hunter stays out and watches the teammate; the Boss wins when both are down. A Hunter who disconnects counts as down, and the rematch uses whoever is left. The second Hunter is `Arena.partner` and exists only in this match. On each Hunter's device `player` is always the Hunter it controls.

`transport.js` is the only file that knows about PeerJS. Replace it to change how devices connect.

The Hunter sends input and the host sends snapshots, both at up to 30Hz. A snapshot updates the existing arena object: replacing it reads as a room change and drops held keys and fingers, which stopped phone Hunters from moving in Build48. Connections still use the free PeerJS service. Some networks block direct links; joining then stops after 15 seconds with a message. An online match does not pause. If the host's browser goes to the background, the match waits.

The Hunter's device shows its own movement and jump at once, then repeats its recent steps on top of each host snapshot (`moveOnlineHunter`, shared by both sides). Small differences blend; large ones snap. Hits, health and stomps are still decided only by the host. Snapshots also carry the sounds of the match, and the online status bar has a sound button because an online match has no pause menu. Packets are protocol version 5, so all players need the same build.

This replaces the Debug network test described below.

## Match rules and computer players (0.6.0 / Build51)

A match is first to 3 round wins (`VoidMatch.TARGET`). After a round everyone picks 1 of 3 upgrades; the picks stay hidden until all are in, then show for 4 seconds before the next round. Upgrades last for the match. `match.js` holds the 10 Hunter and 10 Boss upgrades and what each one counters. The first card answers something the other side already owns when one is left. Online there are 30 seconds to pick, then one is chosen at random.

Open choices live in `Arena.draft`, never in `Arena.duel`, because `duel` goes to every device. The host sends each Hunter only its own offer.

Main menu, BOSS VS HUNTERS · AI: one person plays the Boss or a Hunter, and the computer plays everyone else. `ai.js` gives the bots the same commands a person has, with reaction delay and mistakes. This mode can be paused and has no time limit on picks.

Boss health and skill speed follow the number of Hunters, and health grows each round. These numbers (`MATCH` in `core.js`) come from computer-against-computer matches, not from people.

## Boss shockwave

E on a keyboard, SLAM on touch, for the player-controlled Boss only (online and Boss Practice). The Boss stands still for a 0.55 s warning, then a ring runs out to 190 px. It hits once. A jump clears it, distance avoids it, and a stomp that staggers the Boss during the warning cancels it. Cooldown 4.5 s. Numbers are in `VoidBossSkills.SLAM`.

## Two-device network test (0.4.0 / Build48)

Debug → Network Test offers `Host as Boss` and `Join as Hunter`. Open the same game on two devices; the Boss device copies its displayed room code for the Hunter device. On desktop, Boss uses WASD/arrows, click/hold for radial volley and Space for the warned missile; Hunter uses WASD/arrows and click/hold to melee. On touch, both use the movement stick and ATTACK; the Hunter's Jump control is hidden in this first validation slice. `LEAVE TEST` exits and closes the connection on either device.

The Boss host is the only device that advances combat, resolves hits and changes health. It sends state snapshots at15Hz; the Hunter sends movement/attack commands at30Hz and renders those host snapshots. The Hunter attack tap is queued until it can swing. This prototype has no account, database, matchmaking, persistent results or anti-cheat. It uses the free PeerJS Cloud only for WebRTC signaling; game state travels directly between browsers when their networks allow it. Some restrictive NAT/firewall combinations may need a TURN relay, which is not included. This is a connectivity/combat validation, not production multiplayer. `tests/network.cjs` checks host damage authority and snapshot actor references; automated tests cannot replace a real two-device session.

## Interface redesign (0.5.1 / Build50)

`theme.css` holds the visual identity and loads after `styles.css`: navy, red, gold and paper colours taken from the Donald character, with self-hosted fonts in `dist/fonts` (SIL Open Font License). `scene.js` draws the main-menu artwork and Boss portraits with the in-game characters. One centre bar shows wave progress, then Boss health. Each campaign Boss has a 2.4-second entrance strip that never pauses play. Pause and results can return to the main menu. The best score is stored in this browser under `void-arena-best`; runs with infinite hearts do not count. The in-combat Guide button is hidden; open it from Pause or the main menu.

No combat rules or tuning changed.

### Pixel artwork

- `sprites.js`: hand-placed pixels for every politician, every minion, projectiles and the health kit. The one-pixel outline is added automatically.
- `stages.js`: one painted backdrop per chapter (debate stage, container port, desert launch site, ice base, parade square), painted once and kept.
- `art.js`: the shared pixel grid, motion, effects, main menu, Boss strip portraits and Guide pictures.

Figures and effects are drawn on a small canvas and enlarged, with each art pixel covering a whole number of screen pixels so all pixels stay square and equal. Motion is derived from combat state while drawing and never writes back to it; reduced-motion settings turn off screen shake. Warned missile strikes show their exact blast radius, and belt arrows move at the speed the belt carries fighters. Browsers that cannot create canvases fall back to the plain figures in `render.js`.

## Hit feel, sound and movable buttons (0.7.0 / Build52)

`art.js` already compares each frame with the last to draw hits. It now also lists what was struck (`takeCues`), and `game.js` turns that list into sound and a short hold of the picture (`HIT_STOPS`, 0.035 to 0.15 s). The hold only delays the next combat step. It never changes a step, never runs in online matches, and is limited so fast hits do not become slow motion. Recoil is drawn only; positions stay the same. Reduced-motion settings turn off the hold and screen shake.

`sound.js` builds every effect with Web Audio, without files. Sound starts off and the choice is stored under `void-arena-sound`.

On a touch screen, Pause → MOVE TOUCH BUTTONS edits ATTACK and JUMP over the paused fight. It uses the same saved layout as the Guide's Controls page, separately for portrait and landscape. The Boss's SLAM button still finds its own place beside them.

## Levels four and five (0.9.0 / Build55)

Each level has three waves in `WAVES` (`core.js`): `counts` is the size of each wave, `packs` how many enemies arrive together and `bossHealth` the Boss's health multiplier in a run. A cleared wave opens an upgrade choice (`makeOffer`); a beaten Boss opens a super upgrade choice (`makeSuperOffer`). `upgrades.js` holds the added upgrades, what the second copy of each one does, the super upgrades, their numbers and the rule for the three choices. None of this reaches matches or Boss Practice.

The campaign ends after the last entry of `THEMES`. Levels four (Putin) and five (Kim) use the match skill kinds in `boss-skills.js` with their own numbers in `VoidBossSkills.CAMPAIGN`, so match balance never changes the campaign. `escalate` is their one-time attack at 68% and 35% health. Levels one to three stay under the historical parity test.

## Playable politicians and three Hunters (0.8.0 / Build54)

`characters.js` lists Trump, Biden, Xi, Khamenei, Putin and Kim. Each entry has a `hunter` kit (attack, special third attack, landing) and a `boss` kit (the three slots `volley`, `strike` and `slam`). A slot names a `kind` that `boss-skills.js` or `weapon.js` carries out, so a new politician can reuse existing kinds. Skill names, cooldowns and the character page all read the same entry. The campaign keeps its own Boss attacks and Donald.

A match has one Boss and one to three Hunters. `Arena.partners` holds every Hunter after the first. Online, the host chooses the size with the MATCH button and presses START; `ai.js` plays the empty places and takes over for a Hunter who leaves. Network protocol 6 added each player's chosen politician, so all devices need the same build.

Balance was tuned with computer players only, choosing politicians at random. Expect people to find stronger and weaker ones.

## Arena objects and Trump's ego (0.11.0 / Build57)

`arena-objects.js` holds the rules (`RULES`), one layout per campaign level and four for matches. The objects are plain records in `room.objects`, so snapshots carry them (network protocol 7). `moveBody` slides bodies along them, `steer` and the computer players use `VoidObjects.way` to walk around them, and shots stop at them. A jumping Hunter clears everything except pillars. Keep starting places and the centre clear; `tests/objects.cjs` checks that and that a Boss can walk between all corners.

`VoidCast.EGO` holds Trump's numbers. Set `hat.effect` to `'invincible'` to make the MAGA hat protect him instead of doubling his damage. `size`, `hat` and `ear` on the Hunter record are also what `art.js` draws.

`MATCH.minions` in `core.js` lists the three kinds of minion a Boss can call.
