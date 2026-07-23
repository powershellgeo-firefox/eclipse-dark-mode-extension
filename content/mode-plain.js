/*
 * Eclipse Dark Mode — Plain operating mode.
 *
 * Applies a direct overlay of the user's dark color settings: a base layer
 * (defaults) plus a flat "blanket" layer that forces the dark background and
 * light text everywhere. No scan or analysis of site CSS (specification §2.B).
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

  const state = { active: false, baseEl: null, blanketEl: null };

  function inject(colors) {
    remove();
    const base = document.createElement('style');
    base.setAttribute('data-eclipse', 'plain-base');
    base.textContent = Overlay.buildBaseOverlay(colors);
    const blanket = document.createElement('style');
    blanket.setAttribute('data-eclipse', 'plain-blanket');
    blanket.textContent = Overlay.buildBlanketOverlay(colors);
    const root0 = document.head || document.documentElement;
    root0.appendChild(base);
    root0.appendChild(blanket);
    state.baseEl = base;
    state.blanketEl = blanket;
  }

  function remove() {
    [state.baseEl, state.blanketEl].forEach((el) => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    state.baseEl = null;
    state.blanketEl = null;
  }

  function apply(colors) {
    state.active = true;
    inject(colors);
  }
  function updateColors(colors) { if (state.active) inject(colors); }
  function removeFull() { state.active = false; remove(); }

  root.PlainMode = { apply, updateColors, remove: removeFull };
})(typeof globalThis !== 'undefined' ? globalThis : this);
