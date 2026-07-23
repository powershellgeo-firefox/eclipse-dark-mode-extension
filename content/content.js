/*
 * Eclipse Dark Mode — content script orchestrator.
 *
 * Runs at document_start on every page (and frame). Reads the user's settings,
 * resolves the effective operating mode for the current site, applies it, and
 * re-applies live when settings change — without requiring a page reload.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 *
 * Derived from "Dark Background and Light Text" by Mikhail Khvoinitsky
 * (https://github.com/m-khvoinitsky/dark-background-light-text-extension),
 * licensed under the MPL-2.0. This derivative remains under the MPL-2.0. */
'use strict';

(function () {
  const E = globalThis.ECLIPSE;
  const Storage = globalThis.EclipseStorage;

  let isTopLevel = true;
  try { isTopLevel = window.self === window.top; } catch (e) { isTopLevel = true; }

  let currentMode = null;
  let currentColors = null;
  let started = false;

  function colorsEqual(a, b) {
    if (!a || !b) return a === b;
    return E.COLOR_FIELDS.every((f) => (a[f.key] || '').toLowerCase() === (b[f.key] || '').toLowerCase());
  }

  function teardown() {
    if (currentMode === E.MODE_ECLIPSE) globalThis.EclipseMode.remove();
    else if (currentMode === E.MODE_PLAIN) globalThis.PlainMode.remove();
    else if (currentMode === E.MODE_INVERSE) globalThis.InverseMode.remove();
    currentMode = null;
  }

  function setMode(mode, colors) {
    if (mode === currentMode) {
      if (mode !== E.MODE_DISABLE && !colorsEqual(colors, currentColors)) {
        if (mode === E.MODE_ECLIPSE) globalThis.EclipseMode.updateColors(colors);
        else if (mode === E.MODE_PLAIN) globalThis.PlainMode.updateColors(colors);
        else if (mode === E.MODE_INVERSE) globalThis.InverseMode.updateColors(colors, isTopLevel);
      }
      currentColors = colors;
      return;
    }
    teardown();
    currentMode = mode;
    currentColors = colors;
    if (mode === E.MODE_DISABLE) return;
    if (mode === E.MODE_ECLIPSE) globalThis.EclipseMode.apply(colors);
    else if (mode === E.MODE_PLAIN) globalThis.PlainMode.apply(colors);
    else if (mode === E.MODE_INVERSE) globalThis.InverseMode.apply(colors, isTopLevel);
  }

  function applyFromSettings(settings) {
    const url = (location && location.href) || '';
    const mode = Storage.modeForUrl(url, settings);
    setMode(mode, settings.colors);
  }

  function start() {
    if (started) return;
    started = true;
    Storage.getSettings().then(applyFromSettings).catch((e) => console.error('Eclipse init error', e));
    Storage.onSettingsChanged((settings) => {
      try { applyFromSettings(settings); } catch (e) { console.error('Eclipse update error', e); }
    });
  }

  // document_start: documentElement exists, but guard anyway.
  if (document.documentElement) {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  }
})();
