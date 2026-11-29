// hub: the 52in1 session harness matrix (plan Part L.8) on one 127.0.0.1:0 server, the poor network on every run; the
// boot time to ready() for 1 and 4 copies (Part L.4); a seeded round's start and its end (no Math.random draws of the
// game's own before play begins; the sound stopped after end, and still 4 s later); and outside a session, the title.
import { runHarness } from './harness.mjs';
import { open, until } from '../helpers/browser.mjs';
const MATRIX = [
  ['parallel', 1], ['parallel', 2], ['parallel', 2, null, 'host-leave'],
  ['ghost', 2], ['ghost', 3], ['ghost', 4], ['ghost', 2, null, 'host-leave'],
  ['shared-world', 2, 'co-op'], ['shared-world', 3, 'co-op'], ['shared-world', 4, 'co-op'], ['shared-world', 2, 'co-op', 'host-leave'], ['shared-world', 2, 'co-op', 'server'],
  ['shared-world', 2, 'versus'], ['shared-world', 3, 'versus'], ['shared-world', 4, 'versus'], ['shared-world', 2, 'versus', 'host-leave'], ['shared-world', 2, 'versus', 'server']
];
/** in each game frame, counts Math.random draws from ready() (__slyrimReadyAt) until AIHub.time() reaches 0: the game's,
 *  and three.js's apart. An accessor on Math.random keeps the session client's seeded generator inside */
const COUNT_RANDOM = () => {
  if (!/\/slyrim\.html$/.test(location.pathname)) return;
  let inner = Math.random; const c = window.__rnd = { game: 0, lib: 0, where: {} };
  const counted = () => {
    const hub = window.AIHub;
    if (window.__slyrimReadyAt && hub && !(hub.time() >= 0)) {
      const L = Error.stackTraceLimit; Error.stackTraceLimit = 3; const at = (new Error().stack || '').split('\n')[2] || ''; Error.stackTraceLimit = L;
      if (/\/three@/.test(at)) c.lib++; else { c.game++; const k = at.trim().slice(0, 120); c.where[k] = (c.where[k] || 0) + 1; }
    }
    return inner();
  };
  Object.defineProperty(Math, 'random', { configurable: true, get: () => counted, set: f => { inner = f; } });
};
export async function run(t) {
  const boot = {};
  for (const [mode, players, how, scenario] of MATRIX) {
    const name = mode + (how ? ' ' + how : '') + ' ' + players + (scenario ? ' ' + scenario : '');
    await t.step('harness ' + name, async () => {
      const r = await runHarness({ mode, how: how || undefined, players, scenario: scenario || undefined, query: 'backend=webgl' });
      t.ok(r.pass === true, 'harness passes: ' + name, JSON.stringify(r.checks).slice(0, 800));
      if (!scenario && (players === 1 || players === 4) && !boot[players]) boot[players] = r.ready.filter(Boolean);
    });
  }
  // the boot budget: each copy's ready() well inside the harness's 20 s, four copies on one thread
  if (boot[1]) t.ok(boot[1].length === 1 && boot[1][0] < 20000, 'one copy is ready inside the budget', JSON.stringify(boot[1]));
  if (boot[4]) t.ok(boot[4].length === 4 && Math.max(...boot[4]) < 20000, 'four copies are ready inside the budget', JSON.stringify(boot[4]));
  // the same start and a silent end (README: In parallel and ghost; Time-up and the end), on parallel 2 and ghost 2 (a ghost
  // can arrive before the start)
  for (const mode of ['parallel', 'ghost']) await t.step('harness ' + mode + ' 2: the start and the end', async () => {
    const r = await runHarness({ mode, players: 2, query: 'backend=webgl', init: COUNT_RANDOM, probe: async (page, frames) => {
      const sound = () => Promise.all(frames.map(f => f.evaluate(() => { const A = window.__game.audio; return { master: A.ctx ? A._master.gain.value : null, song: !!A.song }; })));
      const at0 = await sound(); await page.waitForTimeout(4000); const at4 = await sound();
      return { at0, at4, rnd: await Promise.all(frames.map(f => f.evaluate(() => Object.assign({ ready: !!window.__slyrimReadyAt }, window.__rnd)))) };
    } });
    t.ok(r.pass === true, 'harness passes: ' + mode + ' 2, counted', JSON.stringify(r.checks).slice(0, 800));
    const p = r.probe || {}, two = a => Array.isArray(a) && a.length === 2;
    t.ok(two(p.at0) && p.at0.every(s => s.master === 0), mode + ': just after end, the master gain is 0 on every copy', JSON.stringify(p.at0));
    t.ok(two(p.at4) && p.at4.every(s => s.master === 0 && !s.song), mode + ': 4 s after end, the master gain is still 0 and no music started again', JSON.stringify(p.at4));
    // three.js's own UUIDs (its node graph, built at the first frames) draw too; they are not the game's to change
    t.ok(two(p.rnd) && p.rnd.every(c => c.ready && c.game === 0), mode + ": from ready() to the start, the game's own code draws nothing from Math.random", JSON.stringify(p.rnd));
    // and three.js's draws are the same on every copy, so the seeded stream is still the same at the start
    t.ok(two(p.rnd) && p.rnd[0].lib === p.rnd[1].lib, mode + ': three.js draws the same number of times on every copy before the start', JSON.stringify(p.rnd.map(c => c.lib)));
  });
  // outside a session: the title, no errors
  await t.step('outside a session', async () => {
    const P = await open('?backend=webgl');
    try { await until(P.page, () => !!document.querySelector('.title-menu .row'), null, 90000, 'the title'); t.eq(P.errors, [], 'outside a session: the title and no console errors'); } finally { await P.done(); }
  });
}
