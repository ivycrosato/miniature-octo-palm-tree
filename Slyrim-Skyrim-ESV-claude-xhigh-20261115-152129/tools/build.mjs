// Slyrim build: bundles src/main.js (bun), merges the lines, and writes the single HTML file (Part P.2 of plan.md).
//   node tools/build.mjs            build the page into the working root and PACKAGE/games/
//   node tools/build.mjs --no-copy  build only build/slyrim.html (tests use the root file)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { lintLines } from './lint-lines.mjs';

const DEV = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(DEV, '..');
export const FILE = 'Slyrim-Skyrim-ESV-claude-xhigh-20261115-152129.html';
export const SLUG = 'slyrim-skyrim-esv-claude-xhigh-20261115-152129';
const ID = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;
const esc = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
/** what a line of one or two words is (languages.md: "Fire" alone can be a verb or a noun): the first pattern matching
 *  its id gives the note; a function gets the match and the lines */
const NOTES = [
  [/^items\.(right|left)$/, 'A tag on an item in the list: the player holds it in the right (or left) hand.'],
  [/^engine\.shell\.(app|not_here)$/, "The Full screen setting's state when it cannot change: App means the game was opened from the home screen; Not here means this browser does not allow full screen."],
  [/^menu\.title$/, 'A button that leaves the game and goes back to the title screen.'],
  [/^game\.title$/, "The game's title, as written."], [/^title\./, 'A label on the title screen.'], [/^tip\./, 'A loading tip on the boot screen.'], [/^boot\./, 'A status line on the loading screen.'],
  [/^hud\.[nesw]$/, 'A compass point on the compass bar: the first letter of north, east, south or west.'], [/^hud\.dev$/, 'A tag on the screen while the developer tools are on.'],
  [/^engine\.shell\.(on|off)$/, "A setting's state: switched on or off."], [/^engine\.shell\.distance$/, 'A distance on the screen: {m} is the number of metres.'],
  [/^engine\.shell\.paused$/, 'The heading of the pause menu: the game is paused.'], [/^(menu|engine\.shell|engine\.corner|engine\.need)\./, 'A button in the title menu, the pause menu or the settings.'],
  [/^ui\./, 'A button, or a command in the prompt bar at the bottom of a menu.'],
  [/^engine\.key\./, 'A key or mouse button, named as on the keyboard or mouse: in prompts and on the controls screen.'],
  [/^engine\.pad\./, "Part of a controller button's name (the D-pad, a stick, a face button by its place): in prompts."],
  [/^(engine\.action|control)\./, 'What a key or button does: an action on the controls screen.'], [/^engine\.view\./, 'The name of a camera view.'],
  [/^engine\.boot\./, 'A short status line on the loading screen.'], [/^engine\.controls\./, 'A label on the controls screen.'], [/^engine\.calibrate\./, 'A button on the controller calibration screen: an order to tap.'],
  [/^engine\.note\./, 'A short notice at the top of the screen.'], [/^engine\.touch\./, 'The label of an on-screen touch button.'], [/^engine\.saves\./, 'A label or button on the save and load screen.'],
  [/^(engine\.setting|set)\./, 'A setting, or one of its choices, in the settings.'], [/^engine\.group\./, 'A heading over a group of settings.'], [/^engine\./, "A label in the engine's menus."],
  [/^create\.hair\./, 'A hair style on the character creation screen.'], [/^create\.body\./, 'A body type on the character creation screen, shown as a letter.'],
  [/^create\.n$/, 'A number on the character creation screen: which look of several.'], [/^create\./, 'A heading, row or button on the character creation screen.'],
  [/^bg\.[a-z]+$/, 'A background the player picks for the character: the kind of fighter they start as.'], [/^group\./, 'A tab in the skills menu: a group of skills.'],
  [/^join\.kit\.[a-z]+$/, 'A kit a player picks before a round together: the kind of fighter they start as.'], [/^join\./, 'A label on the screen where two to four players join a game on one device.'],
  [/^round\.stat\./, "A column in a round's results: what the number counts."], [/^round\.award\./, "An award's title in a round's results, given to one player."],
  [/^round\.medal\./, 'A medal for the Dragon Hunt time.'], [/^round\./, 'A label or button in a Dragon Hunt round or its results.'],
  [/^note\./, 'A short message at the top left of the screen.'], [/^thing\./, 'A thing in the world, named in the prompt when the player looks at it.'],
  [/^place\./, "A place's name: on the map, and in the banner when the player finds it."], [/^skill\.[a-z]+$/, "A skill's name: a thing the player gets better at."],
  [/^perk\..*\.name$/, "A perk's name: a power the player takes in the skills menu."], [/^effect\./, 'An effect of a potion, a poison or an ingredient.'],
  [/^spell\..*\.name$/, "A spell's name in the magic menu."], [/^shout\..*\.name$/, "A shout's name: a power the player uses with the voice."],
  [/^word\.[a-z]+$/, 'A word of the invented dragon language: keep it as written.'], [/^word\..*\.mean$/, 'What a word of the dragon language means, in one word.'],
  [/^enemy\./, "A creature's or a person's name, over the enemy bar when the player fights it."], [/^item\..*\.name$/, "An item's name, in the item lists."],
  [/^item\.tier\./, "An improved item's name: {item} is its name, the word in brackets how good the work is."], [/^item\..*\.desc$/, "An item's description, in its details."],
  [/^cat\./, 'A tab in the items menu: a kind of item.'], [/^hub\./, 'A tile or label in the main menu: a tile names the menu it opens.'],
  [/^items\./, 'A label or button in the items menu.'], [/^stat\./, "A number's label in an item's details."], [/^magic\./, 'A label or button in the magic menu.'],
  [/^skills\./, 'A button in the skills menu.'], [/^levelup\./, 'The heading of the level up screen.'], [/^attr\./, 'One of the three main bars: health, magicka (the power for spells) or stamina.'],
  [/^map\./, 'A heading or button on the map.'], [/^quests\./, 'A tab or label in the quests menu.'], [/^char\./, 'A label on the character page of the menu.'], [/^quick\./, 'The heading of the favourites menu.'],
  [/^container\./, 'A label or button on the screen of a container: a chest, a body or a pack.'], [/^barter\./, 'A label or button on the trade screen.'], [/^pickpocket\./, 'A label on the pickpocket screen.'],
  [/^book\.(prev|next)$/, 'A button that turns the pages of a book.'], [/^wait\./, 'A label or button on the wait and sleep screen.'], [/^death\./, 'The message on the screen when the player dies.'],
  [/^station\./, 'A crafting station in the world: a thing the player uses to make items.'], [/^forge\./, 'A tab at the forge: the metal of the items it makes.'],
  [/^craft\./, 'A label or button at a crafting station.'], [/^chop\./, 'A label or button at the chopping block.'], [/^alchemy\./, 'A label or button at the alchemy table.'],
  [/^lock\.(easy|average|hard|very_hard)$/, 'How hard a lock is to pick.'], [/^lock\./, 'A label or button on the lock picking screen.'],
  [/^prompt\./, 'An order in the prompt over a thing: what the use button does to it.'], [/^weather\./, 'The weather now, on the map.'],
  [/^npc\..*\.name$/, "A person's name, or their title and name, shown when they speak."], [/^dlg\.(next|leave)$/, 'A button in a dialogue.'],
  [/^dlg\.c\.|^dlg\.[a-z_]+\.c_/, "The player's reply, picked from a list in a dialogue."],
  [/^dlg\.([a-z_]+)\./, (m, L) => { const n = L['npc.' + m[1] + '.name']; return 'Said by ' + (typeof n !== 'string' ? 'a person' : n === 'Guard' ? 'a guard' : n) + ' to the player.'; }],
  [/^quest\..*\.title$/, "A quest's name, in the quests menu."], [/^quest\./, "A quest's objective: an order to the player, under the compass."],
  [/^tut\..*\.title$/, 'The title of a tutorial card.'], [/^demo\./, 'A label on the screen at the end of the main quest.'], [/^help\..*\.title$/, 'The title of a page of the Help screen.'],
  [/^challenge\./, 'A challenge in the Challenges menu.'], [/^attract\./, 'A tag on the demo that plays by itself when nobody touches the controls.']
];
const WORDS = v => String(typeof v === 'string' ? v : v.other || Object.values(v)[0]).replace(/\{[^{}]*\}/g, ' x ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

/** every line: the engine's own (its menus, settings, key names), then the game's parts in lines/parts/ */
export async function mergeLines() {
  const { engineLines } = await import(join(DEV, 'engine/tools/lines.mjs'));
  const out = { version: 1, language: 'en', lines: {}, notes: {}, max: {}, names: [], brief: '' };
  const parts = readdirSync(join(DEV, 'lines/parts')).filter(f => f.endsWith('.json')).sort();
  const own = {};
  for (const f of parts) {
    const L = JSON.parse(readFileSync(join(DEV, 'lines/parts', f), 'utf8'));
    for (const [id, v] of Object.entries(L.lines || {})) {
      if (!ID.test(id)) throw new Error(f + ': bad line id ' + id);
      if (id in own) throw new Error(f + ': line ' + id + ' is in another part too');
      own[id] = v;
    }
    Object.assign(out.notes, L.notes || {}); Object.assign(out.max, L.max || {});
    for (const n of L.names || []) if (!out.names.includes(n)) out.names.push(n);
    if (L.brief) out.brief = (out.brief ? out.brief + '\n\n' : '') + L.brief;
  }
  out.lines = Object.assign({}, engineLines({ threeD: true }), own);
  for (const [id, v] of Object.entries(out.lines)) {   // (a note a part gives stays)
    if (id in out.notes || /^dev\./.test(id) || WORDS(v) > 2) continue;
    for (const [re, n] of NOTES) { const m = id.match(re); if (m) { out.notes[id] = typeof n === 'function' ? n(m, out.lines) : n; break; } }
  }
  out.brief += '\n\nLines with ids starting engine. are the engine\'s own words: its pause menu, settings, controls screen, save slots, notices and key names. Keep them short: they sit on buttons and in narrow rows. Lines with ids starting dev. are developer text and are not translated.';
  return { all: out, own };
}

export async function build({ copy = true, quiet = false } = {}) {
  mkdirSync(join(DEV, 'build'), { recursive: true });
  // 1. the game bundle
  const b = spawnSync('bun', ['build', join(DEV, 'src/main.js'), '--format', 'esm', '--target', 'browser', '--outfile', join(DEV, 'build/game.js')], { encoding: 'utf8' });
  if (b.status !== 0) throw new Error('bun build failed:\n' + b.stdout + b.stderr);
  const game = readFileSync(join(DEV, 'build/game.js'), 'utf8').replace(/__BUILD_DATE__/g, new Date().toISOString().slice(0, 10));
  if (/^\s*import\s|\bimport\(/m.test(game)) throw new Error('the game bundle imports something: it must use E.THREE, E.TSL and E.RAPIER');
  // 2. the engines, patched (engine/PATCHES.md)
  const e2 = readFileSync(join(DEV, 'engine/my-3d2dge.js'), 'utf8'), e3 = readFileSync(join(DEV, 'engine/my-3d2dge-3d.js'), 'utf8');
  // 3. the session client, unmodified
  const session = readFileSync(join(DEV, 'hub/session.js'), 'utf8');
  if (!session.startsWith('/*! aihub-session')) throw new Error('hub/session.js is not the 52in1 session client');
  if (/<\/script/i.test(session)) throw new Error('the session client holds a closing script tag: it cannot be pasted unmodified');
  // 4. the lines
  const { all, own } = await mergeLines();
  const problems = lintLines(own);
  if (problems.length) throw new Error('line linter:\n' + problems.slice(0, 40).join('\n'));
  writeFileSync(join(DEV, 'lines/en.json'), JSON.stringify(all, null, 1));
  const linesJson = JSON.stringify(all).replace(/</g, '\\u003c');
  // 5. the page
  const icon = Buffer.from(readFileSync(join(DEV, 'src/icon.svg'), 'utf8').trim()).toString('base64');
  const body = readFileSync(join(DEV, 'src/body.html'), 'utf8').trim();
  const head = readFileSync(join(DEV, 'src/head.html'), 'utf8');
  const parts = { SESSION: session, ICON: icon, LINES: linesJson, BODY: body, ENGINE2D: esc(e2), ENGINE3D: esc(e3), GAME: esc(game) };
  const page = head.replace(/@@([A-Z0-9]+)@@/g, (m, k) => { if (!(k in parts)) throw new Error('head.html: no part ' + k); return parts[k]; });
  writeFileSync(join(DEV, 'build/slyrim.html'), page);
  if (copy) {
    writeFileSync(join(ROOT, FILE), page);
    mkdirSync(join(ROOT, 'PACKAGE/games'), { recursive: true });
    copyFileSync(join(ROOT, FILE), join(ROOT, 'PACKAGE/games', FILE));
  }
  const size = Buffer.byteLength(page);
  if (size > 25 * 1024 * 1024) throw new Error('the page is over 25 MiB: ' + size);
  if (!quiet) console.log('built ' + FILE + ': ' + (size / 1048576).toFixed(2) + ' MB, ' + Object.keys(own).length + ' game lines');
  return { page, size };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  build({ copy: !process.argv.includes('--no-copy') }).catch(e => { console.error(e.message || e); process.exit(1); });
}
