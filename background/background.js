/*
 * Eclipse Dark Mode — background event page (Manifest V3).
 *
 * Responsibilities:
 *   - Seed default settings on install/startup (Disable is the default mode).
 *   - Open the settings page on request from the toolbar popup.
 *
 * The extension deliberately avoids broad background activity (no webRequest,
 * no blocking) to keep the permission surface small and review-friendly. Per-site
 * memory and color settings live in browser.storage.local and are read directly
 * by the content script, popup, and settings page.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 *
 * Derived from "Dark Background and Light Text" by Mikhail Khvoinitsky
 * (https://github.com/m-khvoinitsky/dark-background-light-text-extension),
 * licensed under the MPL-2.0. This derivative remains under the MPL-2.0. */
'use strict';

const SETTINGS_KEY = 'eclipseSettings';

function getDefaultSettings() {
  // Mirrors content/lib-constants.js defaultSettings() (kept self-contained
  // so the background can seed storage without loading the content libs).
  return {
    version: 1,
    defaultMode: 'disable',
    preset: 'total',
    colors: {
      background: '#000000',
      text: '#D4D4D4',
      link: '#6699FF',
      visited: '#CC99FF',
      active: '#FF6655',
      selection: '#264F78',
    },
    sites: {},
  };
}

function ensureSettings() {
  browser.storage.local.get(SETTINGS_KEY).then((res) => {
    if (!res || !res[SETTINGS_KEY]) {
      const obj = {};
      obj[SETTINGS_KEY] = getDefaultSettings();
      return browser.storage.local.set(obj);
    }
    return undefined;
  }).catch((e) => console.error('Eclipse: could not seed settings', e));
}

browser.runtime.onInstalled.addListener(ensureSettings);
browser.runtime.onStartup.addListener(ensureSettings);
// Also ensure on background load (covers first install in some flows).
ensureSettings();

browser.runtime.onMessage.addListener((message) => {
  if (message && message.action === 'openSettings') {
    browser.runtime.openOptionsPage();
  }
  return undefined;
});
