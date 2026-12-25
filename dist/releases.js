'use strict';

// Human-maintained release history. Dates use Asia/Kuala_Lumpur.
// Current publication resolves by projectId + version; exact historical IDs are filled next release.
const VoidReleases = Object.freeze({
  "currentVersion": 57,
  "displayVersion": "0.11.0",
  "projectId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f",
  "entries": [
    {
      "version": 57,
      "displayVersion": "0.11.0",
      "date": "2026-12-25",
      "type": "Arena",
      "title": "Arena objects, new minions, and a Trump who keeps growing",
      "changes": [
        "Every level and match has things on the floor: walls and pillars for cover, crates to break, barrels that explode and hurt both sides, and springboards for a long free jump. Matches use a different layout each round.",
        "A Boss who charges into something solid is dazed.",
        "Hunter Trump grows with every hit and reaches further. Twenty hits put on the MAGA hat: double damage for 6 seconds.",
        "Trump's ear saves him once: he gets up with 2 hearts, and the ear grows back later. The hat and the ear work in the campaign too.",
        "Boss Trump raises a wall between the Hunters, calls three kinds of minion (guard, chaser, shooter), throws Hunters out with You're Fired, and grows with every heart he takes.",
        "Boss health was set again for one, two and three Hunters, with computer players only.",
        "Online rooms need every player on this build."
      ],
      "verification": "Automated regressions, computer against computer matches and three emulated browsers passed. Real phones and balance between people still need a check."
    },
    {
      "commitSha": "aae3fb1c21a748ca2b91e2e3b6708a1355aac3b7",
      "version": 56,
      "displayVersion": "0.10.0",
      "date": "2026-12-25",
      "type": "Campaign",
      "title": "Three waves, more upgrades and super upgrades",
      "changes": [
        "Every level now has three waves of enemies before the Boss. The later waves are bigger.",
        "You pick an upgrade after every wave. One choice fits your build, one is good with anything and one is something new.",
        "Four new upgrades: Golden Parachute, Veto, Presidential Pardon and Campaign Donors.",
        "Every upgrade can be taken a second time for a stronger version, marked II.",
        "A beaten Boss drops a golden case with a super upgrade. There are six, and each one changes how you play.",
        "The Items page in Debug can add any upgrade to the current run."
      ],
      "verification": "Automated regressions, a simple computer player and an emulated browser passed. Difficulty for people still needs a playtest."
    },
    {
      "commitSha": "16c73bac0e6285884cbda97ee8427af757999043",
      "version": 55,
      "displayVersion": "0.9.0",
      "date": "2026-12-25",
      "type": "Campaign",
      "title": "Two new levels: the ice base and the parade square",
      "changes": [
        "The campaign has five levels. Beating Khamenei now gives a health kit and an upgrade, and the run goes on.",
        "Level 4 is a military base on the ice. Putin fires two rings at two speeds and lays mines that wait for you.",
        "Level 5 is a parade square. Kim fires a fan and shots that follow you, and sends missiles in a line through you.",
        "Both Bosses show a warning attack of their own at 68% and 35% health.",
        "Levels 1 to 3 and matches are unchanged."
      ],
      "verification": "Automated regressions, a simple computer player on every level and an emulated browser passed. Difficulty for people still needs a playtest."
    },
    {
      "commitSha": "324da35ba9e57d5e8164b888137927168a9da1b2",
      "version": 54,
      "displayVersion": "0.8.0",
      "date": "2026-12-25",
      "type": "Characters",
      "title": "Choose your politician, and fight one against three",
      "changes": [
        "Six politicians can be played as Hunter or as Boss: Trump, Biden, Xi, Khamenei, Putin and Kim. Each has its own attack, third attack and landing as a Hunter, and three skills of its own as a Boss.",
        "A character page before every match against the computer, the same choice in the online room, and again on the result screen.",
        "Boss skills now call bodyguards, build walls of blasts, lay mines, spill puddles and charge across the arena.",
        "Matches can have one Boss against one, two or three Hunters. The computer plays every place that no person takes, online too, and takes over for a Hunter who leaves.",
        "Eight more upgrades, for twenty in total.",
        "Boss health and skill speed follow the number of Hunters. Numbers were tuned with computer players only.",
        "Online rooms need both players on this build. Campaign combat is unchanged."
      ],
      "verification": "Automated regressions, computer against computer matches and three emulated browsers passed. Real phones and balance between people still need a check."
    },
    {
      "commitSha": "81e01e494cbf403d33414b1756bcb861768e066e",
      "version": 53,
      "displayVersion": "0.7.1",
      "date": "2026-12-25",
      "type": "Clarity",
      "title": "Boss skill cooldowns you can read",
      "changes": [
        "Playing the Boss with a keyboard shows all three skills at the bottom of the screen with their keys and the seconds left.",
        "Touch buttons show the seconds left, fill up as the skill returns, and flash when it is ready. JUMP does the same for the Hunter.",
        "With sound on, a short chime plays when the two slower Boss skills are ready.",
        "Debug & Codex has no separate Debug page any more: infinite hearts are on Player, waves on Enemies, and Boss fights and Boss Practice on Bosses. The window uses the game's own colours and larger text.",
        "Cooldown lengths and combat rules are unchanged."
      ],
      "verification": "Automated regressions and an emulated browser passed. Real phones still need a check."
    },
    {
      "commitSha": "f1a9d92a60e6642fd5fedbdeaef5ff8011284278",
      "version": 52,
      "displayVersion": "0.7.0",
      "date": "2026-12-25",
      "type": "Feel",
      "title": "Stronger hits, new sound, and movable buttons",
      "changes": [
        "Hits hold the picture for a moment, push the target back on screen and sound different for minions, Bosses, shields and knockouts. Taking damage flashes the screen edges red.",
        "New sound effects for swings, hits, blocks, landings, explosions and Boss defeats. The sound switch is also on the main menu and is remembered.",
        "On a touch screen, Pause has MOVE TOUCH BUTTONS: drag ATTACK and JUMP on the real game screen and change their size.",
        "Combat rules are unchanged. Online matches never hold the picture."
      ],
      "verification": "Automated regressions and an emulated browser passed. Feel and loudness still need a real phone."
    },
    {
      "version": 51,
      "displayVersion": "0.6.0",
      "date": "2026-12-25",
      "type": "Match",
      "title": "First to three rounds, and computer players",
      "changes": [
        "Boss against Hunters is now first to 3 round wins, online and against the computer.",
        "Between rounds everyone secretly picks 1 of 3 upgrades, then all picks are shown. There are 6 for Hunters and 6 for the Boss, and the first card answers something the other side owns when it can.",
        "BOSS VS HUNTERS · AI in the main menu: play the Boss against 2 computer Hunters, or a Hunter with a computer teammate.",
        "Boss health depends on the number of Hunters and grows each round. Online, everyone needs this build."
      ],
      "verification": "Automated regressions passed. Numbers were tuned with computer players on both sides, not yet with people.",
      "commitSha": "b361eafaac675fd587860e354c93ac525268b77b"
    },
    {
      "version": 50,
      "displayVersion": "0.5.1",
      "date": "2026-12-25",
      "type": "Interface",
      "title": "Campaign-poster redesign",
      "changes": [
        "New look for the main menu, combat display, pause, upgrades and results. One bar shows wave progress, then Boss health, and each Boss gets an entrance strip.",
        "Pause and results can return to the main menu. Results keep a best score in this browser.",
        "All three stages, every character, the online arena and the main menu have new pixel art, with walking, swinging, throwing and landing motion, falling missiles and hit effects. Combat rules are unchanged.",
        "Online, the Hunter's own movement and jump respond at once, match sounds play on both devices, and a sound button sits in the status bar. Both players need this build.",
        "Playing the Boss, E or SLAM sends out a close shockwave. The Hunter jumps it, stays out of reach, or stomps the Boss during the warning.",
        "Up to two friends can join a room: 1 Boss against 2 Hunters. A downed Hunter watches the teammate, and the Boss wins when both are down."
      ],
      "verification": "Automated regressions passed. Layouts were checked at desktop, phone portrait and phone landscape sizes in an emulated browser. Real phones still need a playtest.",
      "commitSha": "f47433d017cedb2e23314754669b8e63dff792f3"
    },
    {
      "version": 49,
      "displayVersion": "0.5.0",
      "date": "2026-12-25",
      "type": "Multiplayer",
      "title": "Online one-on-one match",
      "changes": [
        "The main menu has Tutorial, Single Player and Multiplayer. Host a room as the Boss or join as the Hunter with a 5-character code.",
        "The online Hunter can jump, stomp and aim, and phone movement now works. While jumping, a shadow marks where you land."
      ],
      "verification": "Automated regressions passed. Two emulated devices finished a full match over a local connection. Real devices on separate networks still need a playtest.",
      "commitSha": "db04e511b117562c9f7d5efe2c2707ed4b04b42b"
    },
    {
      "version": 48,
      "displayVersion": "0.4.0",
      "date": "2026-10-25",
      "type": "Multiplayer test",
      "title": "Two-device Boss vs Hunter test",
      "changes": [
        "Debug can host as the Boss or join as the Hunter from a second device.",
        "The Boss host owns combat and health; both devices receive the same live arena state."
      ],
      "verification": "Automated regressions, host damage authority and safe snapshot serialization passed. Cross-device network behavior still needs a two-device playtest.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_6e0a0b1237fc8191a2d54ecd0e621934",
      "commitSha": "2b708bbb6cfa0116dac8bbf8c5f40eef6e6c5df8"
    },
    {
      "version": 47,
      "displayVersion": "0.3.7",
      "date": "2026-10-25",
      "type": "Gameplay",
      "title": "Debug Boss Practice",
      "changes": [
        "Added a Debug practice where you control Khamenei against a moving Hunter opponent.",
        "Separated the existing radial volley and warned missile strike into two manual attacks; normal Boss behavior is unchanged."
      ],
      "verification": "Full regression, deterministic historical parity, and Boss Practice scenarios passed. Physical-device feel remains to be tested.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_0dd2dab91d1c8191a0ec5172468ee544",
      "commitSha": "507e2735bd936fd90e5183eb63d37d0ce5da544f"
    },
    {
      "version": 46,
      "displayVersion": "0.3.6",
      "date": "2026-10-26",
      "type": "Refactor",
      "title": "Separate Boss skills, projectiles and effects",
      "changes": [
        "All three existing Boss attack patterns now live in the Boss skill module.",
        "Bullet and hazard timing, effect creation and visual-effect lifetimes are separate modules; Arena retains collision and damage authority."
      ],
      "verification": "Full regression and deterministic historical frame-by-frame combat parity passed.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_28049ba0876881919764aa991a526e87",
      "commitSha": "654397e1f086472e5528f3359ff3dfa7ffae3a83"
    },
    {
      "version": 45,
      "displayVersion": "0.3.5",
      "date": "2026-10-26",
      "type": "Refactor",
      "title": "Actor state and Boss attack modules",
      "changes": [
        "Player, minion and Boss state records now use shared factories while Arena remains authoritative.",
        "Xi radial volley is an isolated Boss skill; bullet and telegraph constructors are separate modules."
      ],
      "verification": "Full regression and historical frame-by-frame combat parity passed. Other Boss attacks and projectile/effect ticking remain in Arena for later slices.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_a55f9ff277c081919d706c9b890c8007",
      "commitSha": "c66b1ceaa0e0417c8307f1cb67cf160d0783b875"
    },
    {
      "version": 44,
      "displayVersion": "0.3.4",
      "date": "2026-10-26",
      "type": "Refactor",
      "title": "Separate weapons, pickups and upgrades",
      "changes": [
        "Dollar Stack primary-attack timing and hit resolution now live in a weapon module.",
        "Ground pickup collection is separate from the Upgrade draft catalog; Upgrade wording is explicit."
      ],
      "verification": "Full regression including combat parity and pickup/upgrade flows passed; special-skill and actor-state extraction remain queued.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_293942ac7870819193167efcd405f18e",
      "commitSha": "9606455c7099007ef4c4b540be1f55e2c9d01ec3"
    },
    {
      "version": 43,
      "displayVersion": "0.3.3",
      "date": "2026-10-26",
      "type": "Fix",
      "title": "Stable mobile aim after release",
      "changes": [
        "Releasing ATTACK freezes direction, including a tap waiting for cooldown.",
        "Moving without ATTACK or while manually aiming no longer shifts facing; press again to resume assisted aim."
      ],
      "verification": "Full regression and five frozen-aim scenario groups passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_48bf603f20bc81919fd07d84cfcf7cfc",
      "commitSha": "7c4cf99c15458cc1926d23bfaac3ec704107575d"
    },
    {
      "version": 42,
      "displayVersion": "0.3.2",
      "date": "2026-10-25",
      "type": "Refactor",
      "title": "Shared player input commands",
      "changes": [
        "Keyboard/mouse and touch now use separate adapters with shared movement, aim, attack and Jump commands.",
        "Centralized input clearing; existing controls and combat rules are preserved."
      ],
      "verification": "Automated adapter, one-shot, clearing, Build41 replay and regression checks passed; physical-device smoke playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_4f1bc686796881918f850b5a7c8595d8",
      "commitSha": "1a06ec9773f52961fbfb71bec72044b4ba4d18ba"
    },
    {
      "version": 41,
      "displayVersion": "0.3.1",
      "date": "2026-10-25",
      "type": "Fix",
      "title": "More responsive melee aiming",
      "changes": [
        "Dollar stack follows aim during windup, locks for the downswing, then turns toward live aim while recovering.",
        "Damage stays aligned with the committed swing; attack speed, reach and damage are unchanged."
      ],
      "verification": "Automated steering, damage, recovery and input regressions passed; physical-device feel pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_57be2bd99f9c8191baabdf79a8390cea",
      "commitSha": "eb9a019c20fcfa2efb0b32f6db139a836ed931a7"
    },
    {
      "version": 40,
      "displayVersion": "0.3.0",
      "date": "2026-10-22",
      "type": "Controls",
      "title": "Independent mobile attack and aim",
      "changes": [
        "Left stick moves only; tap or hold ATTACK for assisted aim, drag for manual aim.",
        "Larger paired Attack/Jump controls with local layout tuning and device-specific help."
      ],
      "verification": "Automated gesture, targeting, persistence, interruption and regression checks passed; physical-phone comfort pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_8cb085c577848191b0a04d83c7857f94",
      "commitSha": "cfb1dc73fa5a3cea33c557fd5155371918eb10a6"
    },
    {
      "version": 39,
      "displayVersion": "0.2.3",
      "date": "2026-10-22",
      "type": "Fix",
      "title": "Land without sudden shoves",
      "changes": [
        "Landing no longer relocates the player when overlapping enemies.",
        "Overlapping landing targets give a brief contact-only exit window after stun; leaving ends it immediately."
      ],
      "verification": "Automated landing/contact and regression checks passed; physical-phone combat feel pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_ddbe005d2888819186b24f7600c0275d",
      "commitSha": "0b8eef73a3e68847db4dc5e9279039f59da1cc71"
    },
    {
      "version": 38,
      "displayVersion": "0.2.2",
      "date": "2026-10-22",
      "type": "Controls",
      "title": "Local touch layout tuning",
      "changes": [
        "Movement stick fades out where released; higher Jump defaults for portrait and landscape.",
        "Debug Controls previews and saves Jump position/size per orientation on this browser, with Reset and Copy config."
      ],
      "verification": "Automated regression and control-layout checks passed; physical-phone comfort pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_1b19fee4a0948191a4a8607be121b863",
      "commitSha": "6957530a3f15667e3e4266045b03fa54abcb5c2b"
    },
    {
      "version": 37,
      "displayVersion": "0.2.1",
      "date": "2026-10-22",
      "type": "Controls",
      "title": "Thumb-friendly mobile controls",
      "changes": [
        "Visible floating movement stick with a small deadzone; larger inset Jump button in both orientations.",
        "Move and jump independently with two fingers; touch controls hide when using mouse or keyboard."
      ],
      "verification": "Automated input and regression checks passed; browser layout preview inspected. Physical-phone feel pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_7c90a8740c14819193b87928606737bf",
      "commitSha": "fc392f796c695df6445ff36286d272f9f9b35256"
    },
    {
      "version": 36,
      "displayVersion": "0.2.0",
      "date": "2026-10-21",
      "type": "Camera & UI",
      "title": "Square arena and following camera",
      "changes": [
        "Square arena with near-original area, closer smooth camera and floating HUD.",
        "Portrait/landscape keep the same visible world area; rotation preserves combat and player visibility."
      ],
      "verification": "Automated checks and desktop/portrait/landscape browser previews passed; physical phone feel pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_b391d10fc080819190eb2a356b272b82",
      "commitSha": "3dafa13495ac4c18e40063b34efff9cbffa902b5"
    },
    {
      "version": 35,
      "displayVersion": "0.1.3",
      "date": "2026-10-21",
      "type": "UI",
      "title": "Text for Start and Resume",
      "changes": [
        "Restored plain START and RESUME buttons; other menu icons remain unchanged."
      ],
      "verification": "UI and guide checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_1650e3e47c74819199c61ccc4e86b4c6",
      "commitSha": "03345c66fd408a426f715f2216c6b58c3ad21016"
    },
    {
      "version": 34,
      "displayVersion": "0.1.2",
      "date": "2026-10-21",
      "type": "UI",
      "title": "Familiar menu icons",
      "changes": [
        "Added consistent play, pause, sound and close icons; shortened restart controls and removed the death-screen tip."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_50a0a5e373fc8191b7688ea9b2cd79dc",
      "commitSha": "4aa1c65e585778ce8f9194591ac020a97b79bdb0"
    },
    {
      "version": 33,
      "displayVersion": "0.1.1",
      "date": "2026-10-21",
      "type": "UI",
      "title": "One focused game layout",
      "changes": [
        "Game layout now fits the screen from opening; removed Page view and view-switching buttons."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_8c9d60d638d88191b5ff66c1f5121995",
      "commitSha": "58a86eb26208b4c3d4d2f0af5f615a2a44b295d2"
    },
    {
      "version": 32,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Release history in Debug & Codex",
      "changes": [
        "Added a read-only Updates tab and loaded-version indicator."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_f780eed2acb081918314e27873409ace",
      "commitSha": "4c22af44e972356f6a2d7f569c764c1f6361e42c"
    },
    {
      "version": 31,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Cleaner shield and jump indicators",
      "changes": [
        "Removed shield-break countdown labels and Jump-button seconds."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_c1de7267bab48191b4b9263027c97fa6",
      "commitSha": "8e46a67696632f6e9695811a0354dce9f8a426f7"
    },
    {
      "version": 30,
      "date": "2026-10-21",
      "type": "Bug fix",
      "title": "Player stays visible after boss defeat",
      "changes": [
        "Fixed Donald disappearing during the health-supply phase."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_b762798eee1c81919a771fda5f2362c8",
      "commitSha": "2c7bed4cd9e2f45b0382eb2ae1f0058539a4824f"
    },
    {
      "version": 29,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Removed page footer",
      "changes": [
        "Removed duplicate controls and credit text below the game."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_52bb0c34b160819188169c1ff446f49b",
      "commitSha": "3e6c57fc5d4b842d97a06c37e6b9433d8e502da2"
    },
    {
      "version": 28,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Shorter start screens and Player reference",
      "changes": [
        "Simplified menus and tutorial text; kept Player stats and build details."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_40db46831ed08191b8d8ae572ff800a4",
      "commitSha": "511bdbf6d03e4aa079b5e7cf0cc7b5d70b89e430"
    },
    {
      "version": 27,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Concise Debug controls",
      "changes": [
        "Shortened Infinite hearts to ON/OFF; changed chapter labels to levels."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_b980460103788191967a91faceb3376d",
      "commitSha": "f66c805ed7748fd37b3e6b95857cfafbff44f1a8"
    },
    {
      "version": 26,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Less Codex commentary",
      "changes": [
        "Removed enemy/Boss counter advice and tab opening/closing paragraphs."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_e41c0d17786881918a4526d6670b5c8c",
      "commitSha": "19d15947c6d1a492662c80a573a75ef8e6d358ae"
    },
    {
      "version": 25,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Fewer floating countdowns",
      "changes": [
        "Removed following jump text and bomb warning numbers; kept visual rings."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_f04ed41bfa388191b226ab32026defb6",
      "commitSha": "339f9b2c7610743e3744f16d82e1607d5f48c11a"
    },
    {
      "version": 24,
      "date": "2026-10-21",
      "type": "UI",
      "title": "Play mode and readable HUD",
      "changes": [
        "Added viewport-fit Play mode, clearer Pause and mobile upgrade choices."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_ded5f7ccb7788191a5a12167185ae20e",
      "commitSha": "32b17ba8e721eb54bd6de61a47c9eca2b48b89b2"
    },
    {
      "version": 23,
      "date": "2026-10-21",
      "type": "Maintenance",
      "title": "Readable code and consistent timing",
      "changes": [
        "Split browser code by responsibility; corrected low-frame-rate slowdown."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_77c58c46c3048191bd1e6d98bb6fa1f9",
      "commitSha": "3f1b5c37e77bd4b56fe2e28626db08a6e5027721"
    },
    {
      "version": 22,
      "date": "2026-10-21",
      "type": "Gameplay",
      "title": "Landing-driven item builds",
      "changes": [
        "Removed Q; reworked landing items and moved essential HUD information into the game."
      ],
      "verification": "Automated checks passed; device playtest pending.",
      "savedVersionId": "appgprj_6ad740f9f07081918e87fce2aa1f3a9f~appgver_a4d947b363b4819182a0bf2261a32efb",
      "commitSha": "a27a9bf599f4b9401eeb0e5b0467a135e8d2258b"
    }
  ]
});
