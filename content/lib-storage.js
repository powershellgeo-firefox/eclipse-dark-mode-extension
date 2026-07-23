/*
 * Eclipse Dark Mode — storage helpers.
 *
 * Reads/writes the single settings object in browser.storage.local and resolves
 * which operating mode applies to a given URL. Shared by the content script,
 * popup, and settings page.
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
  const E = root.ECLIPSE;

  function getBrowser() {
    return typeof browser !== 'undefined' ? browser : chrome;
  }

  // Deep-merge stored data over defaults so missing keys are always filled in
  // (forward-compatible with future schema versions).
  function normalizeSettings(raw) {
    const defaults = E.defaultSettings();
    if (!raw || typeof raw !== 'object') return defaults;
    const out = {
      version: E.SETTINGS_VERSION,
      defaultMode: E.isValidMode(raw.defaultMode, false) ? raw.defaultMode : defaults.defaultMode,
      preset: E.isValidPreset(raw.preset) ? raw.preset : defaults.preset,
      colors: Object.assign({}, defaults.colors, raw.colors && typeof raw.colors === 'object' ? raw.colors : {}),
      sites: (raw.sites && typeof raw.sites === 'object' ? raw.sites : {}),
    };
    // Drop any per-site entries with invalid modes.
    const cleanSites = {};
    Object.keys(out.sites).forEach((host) => {
      if (E.isValidMode(out.sites[host], true)) cleanSites[host] = out.sites[host];
    });
    out.sites = cleanSites;
    // If the user picked a named preset, re-sync the stored colors to it so the
    // palette and preset stay consistent (Custom keeps user colors as-is).
    if (out.preset === E.PRESET_TOTAL || out.preset === E.PRESET_PENUMBRA) {
      out.colors = E.presetColors(out.preset);
    }
    return out;
  }

  function getSettings() {
    const b = getBrowser();
    return b.storage.local.get(E.SETTINGS_KEY).then((res) => (
      normalizeSettings(res && res[E.SETTINGS_KEY])
    ));
  }

  function saveSettings(settings) {
    const b = getBrowser();
    const normalized = normalizeSettings(settings);
    const obj = {};
    obj[E.SETTINGS_KEY] = normalized;
    return b.storage.local.set(obj).then(() => normalized);
  }

  // Register a storage listener; callback receives the new normalized settings.
  function onSettingsChanged(callback) {
    const b = getBrowser();
    const listener = (changes, area) => {
      if (area !== 'local') return;
      if (!changes[E.SETTINGS_KEY]) return;
      callback(normalizeSettings(changes[E.SETTINGS_KEY].newValue));
    };
    b.storage.onChanged.addListener(listener);
    return () => b.storage.onChanged.removeListener(listener);
  }

  // Normalize a URL to a per-site key: the hostname with a leading "www."
  // stripped. Returns null for non-http(s) pages.
  function siteKeyFromUrl(url) {
    if (!url) return null;
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    let host = u.hostname;
    if (host.indexOf('www.') === 0) host = host.slice(4);
    return host || null;
  }

  // Resolve the effective mode for a URL given current settings.
  function modeForUrl(url, settings) {
    const key = siteKeyFromUrl(url);
    if (key && settings.sites[key] && settings.sites[key] !== E.MODE_DEFAULT) {
      return settings.sites[key];
    }
    return settings.defaultMode;
  }

  root.EclipseStorage = {
    getBrowser,
    normalizeSettings,
    getSettings,
    saveSettings,
    onSettingsChanged,
    siteKeyFromUrl,
    modeForUrl,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
