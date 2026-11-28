// page: 52in1's Music and Effects volumes (catalogue.md, Sound and vibration). AIHubSettings is stubbed before the page
// loads, as the hub's frame has it from its first script: the music bus follows music, the effects and voice buses
// effects, again on 'change' and through the game's own settings and ducking; the master volume stays the game's own.
import { open, until } from '../helpers/browser.mjs';

const HUB = () => { window.AIHubSettings = Object.assign(new EventTarget(), { music: .5, effects: .25, vibration: 1, mic: false, micLater: false, muted: false, dualsense: null }); };
/** each bus's gain beside what the engine's own volumes times the hub's give */
const gains = page => page.evaluate(() => {
  const A = window.__game.audio, h = window.AIHubSettings, duck = A._ducked || A.ducked ? .35 : 1;
  return { music: [A._musBus.gain.value, A.musicVolume * duck * h.music], effects: [A._sfxBus.gain.value, A.sfxVolume * h.effects], voice: [A._voiceBus.gain.value, A.voiceVolume * h.effects], master: [A._master.gain.value, A.muted ? 0 : A.volume] };
});
export async function volumes(t, step) {
  await step(t, 'volumes', async () => {
    const P = await open('?test=1&backend=webgl', { init: HUB }); const { page } = P;
    try {
      await until(page, () => window.__slyrim && window.__slyrim.state().screens.includes('title') && !!window.__game.audio.ctx, null, 120000, 'the title, with sound');
      const same = (g, what) => { for (const k of ['music', 'effects', 'voice', 'master']) t.near(g[k][0], g[k][1], 1e-4, what + ': the ' + k + ' gain'); };
      let g = await gains(page); same(g, 'hub music .5, effects .25');
      t.near(g.music[0], .05, 1e-4, 'the 10% music at the hub\'s half is 5%'); t.near(g.effects[0], .25, 1e-4, 'the effects at the hub\'s quarter');
      await page.evaluate(() => { const h = window.AIHubSettings; h.music = .2; h.effects = .8; h.dispatchEvent(new Event('change')); });
      g = await gains(page); same(g, "after 'change' to music .2, effects .8"); t.near(g.voice[0], .8, 1e-4, 'voices follow the effects volume');
      // the engine's own paths keep the hub's share: its Music setting, a duck, a mute and back
      await page.evaluate(() => { window.__game.settings.set('music', .3); window.__game.audio.duck(true); });
      g = await gains(page); same(g, 'the Music setting at 30% and ducked'); t.near(g.music[0], .3 * .35 * .2, 1e-4, 'the game\'s volume and the hub\'s multiply');
      await page.evaluate(() => { const A = window.__game.audio; A.duck(false); A.mute(true); A.mute(false); });
      g = await gains(page); same(g, 'after a mute and back'); t.near(g.master[0], await page.evaluate(() => window.__game.audio.volume), 1e-4, 'the master volume is never the hub\'s to apply');
      t.eq(P.errors.filter(e => !/deprecated parameters/.test(e)), [], 'volumes: no console errors');
    } finally { await P.done(); }
  });
}
