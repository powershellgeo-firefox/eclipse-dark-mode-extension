/*
 * Eclipse Dark Mode — Inverse operating mode.
 *
 * Applies a direct transformation using the *inverse* of the Plain mode colors:
 * the whole document is color-inverted via CSS filters (invert + hue-rotate so
 * blues/oranges stay pleasant) and media is re-inverted to look natural. The
 * base layer uses the inverted palette (specification §2.C / §3).
 *
 * Applied at the top-level frame only: the ancestor filter already inverts
 * same-origin iframe pixels, so iframes intentionally do nothing here to avoid
 * double inversion.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 *
 * Derived from "Dark Background and Light Text" by Mikhail Khvoinitsky
 * (https://github.com/m-khvoinitsky/dark-background-light-text-extension),
 * licensed under the MPL-2.0. This derivative remains under the MPL-2.0. */
'use strict';

(function (root) {
  const Overlay = root.EclipseOverlay;
  const Colors = root.EclipseColors;
  const E = root.ECLIPSE;

  const state = { active: false, el: null };

  function invertPalette(colors) {
    const out = {};
    E.COLOR_FIELDS.forEach((f) => {
      out[f.key] = Colors.toHex(Colors.invertColor(Colors.parseHex(colors[f.key])));
    });
    return out;
  }

  function inject(colors) {
    remove();
    const el = document.createElement('style');
    el.setAttribute('data-eclipse', 'inverse');
    el.textContent = Overlay.buildInverseOverlay(invertPalette(colors));
    (document.head || document.documentElement).appendChild(el);
    state.el = el;
  }

  function remove() {
    if (state.el && state.el.parentNode) state.el.parentNode.removeChild(state.el);
    state.el = null;
  }

  // isTopLevel: only act in the top frame.
  function apply(colors, isTopLevel) {
    if (!isTopLevel) { state.active = false; return; }
    state.active = true;
    inject(colors);
  }
  function updateColors(colors, isTopLevel) {
    if (state.active && isTopLevel) inject(colors);
  }
  function removeFull() { state.active = false; remove(); }

  root.InverseMode = { apply, updateColors, remove: removeFull, invertPalette };
})(typeof globalThis !== 'undefined' ? globalThis : this);
