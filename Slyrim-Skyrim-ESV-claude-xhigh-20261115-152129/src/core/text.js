// lines (AI Hub Languages v1): every word a player reads is a line, shown with T(id, values). In Node tests (no engine) the
// id comes back with its values, so rules stay testable without the page.
const G = typeof globalThis !== 'undefined' ? globalThis : {};
export const used = new Set();
export function T(id, values) {
  used.add(id);
  const E = G.My3D2dge;
  if (E && E.t) return E.t(id, values);
  return values ? id + ' ' + JSON.stringify(values) : id;
}
export function has(id) { const E = G.My3D2dge; return !!(E && E.lang && E.lang.has(id)); }
/** a number in the player's digits */
export function num(n) { const E = G.My3D2dge; return E && E.lang ? E.lang.num(Math.round(n)) : String(Math.round(n)); }
/** the classes a .sly root takes for the language's writing: ' nols' outside Latin, Greek and Cyrillic (spaced letters
 *  pull built letters apart), ' cjk' for Chinese, Japanese and Korean (small text keeps 12 px, the least they read at) */
export function langClass() {
  const E = G.My3D2dge, L = E && E.lang && E.lang._ensure(); if (!L) return '';
  if (langClass.code !== L.code) { let sc = 'Latn'; try { sc = new Intl.Locale(L.code).maximize().script || 'Latn'; } catch (e) { /* a code Intl can't place: spaced */ }
    langClass.code = L.code; langClass.cls = (/^(Latn|Grek|Cyrl)$/.test(sc) ? '' : ' nols') + (/^(Hans|Hant|Jpan|Kore)$/.test(sc) ? ' cjk' : ''); }
  return langClass.cls;
}
