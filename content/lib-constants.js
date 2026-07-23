/*
 * Eclipse Dark Mode — shared constants.
 *
 * Defines operating modes, color presets, the default color palettes, and the
 * storage schema used by the content script, toolbar popup, and settings page.
 *
 * This file is loaded into every extension context (content scripts, popup,
 * settings) and exposes its API on `globalThis.ECLIPSE`.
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
  const MODE_DISABLE = 'disable';
  const MODE_ECLIPSE = 'eclipse';
  const MODE_PLAIN = 'plain';
  const MODE_INVERSE = 'inverse';
  const MODE_DEFAULT = 'default'; // per-site sentinel: "use the global default"

  // Ordered list for UI rendering. 'default' is only selectable per-site.
  const SITE_MODES = [
    { id: MODE_DEFAULT, label: 'Default' },
    { id: MODE_DISABLE, label: 'Disable' },
    { id: MODE_ECLIPSE, label: 'Eclipse' },
    { id: MODE_PLAIN, label: 'Plain' },
    { id: MODE_INVERSE, label: 'Inverse' },
  ];

  // Modes selectable as the global default (no 'default').
  const DEFAULT_MODES = [
    { id: MODE_DISABLE, label: 'Disable' },
    { id: MODE_ECLIPSE, label: 'Eclipse' },
    { id: MODE_PLAIN, label: 'Plain' },
    { id: MODE_INVERSE, label: 'Inverse' },
  ];

  const PRESET_TOTAL = 'total';
  const PRESET_PENUMBRA = 'penumbra';
  const PRESET_CUSTOM = 'custom';

  const PRESETS = [
    { id: PRESET_TOTAL, label: 'Total' },
    { id: PRESET_PENUMBRA, label: 'Penumbra' },
    { id: PRESET_CUSTOM, label: 'Custom' },
  ];

  // Color palettes (see specification §3).
  const COLORS_TOTAL = {
    background: '#000000',
    text: '#D4D4D4',
    link: '#6699FF',
    visited: '#CC99FF',
    active: '#FF6655',
    selection: '#264F78',
  };

  const COLORS_PENUMBRA = {
    background: '#15151C',
    text: '#E8E8E8',
    link: '#7EB8DA',
    visited: '#A39BBF',
    active: '#E27D60',
    selection: '#2D3A5C',
  };

  function presetColors(preset) {
    if (preset === PRESET_PENUMBRA) return cloneColors(COLORS_PENUMBRA);
    return cloneColors(COLORS_TOTAL); // 'total' (and fallback)
  }

  // Metadata for each color field, used by the settings UI.
  const COLOR_FIELDS = [
    { key: 'background', label: 'Background Color' },
    { key: 'text', label: 'Text Color' },
    { key: 'link', label: 'Default Link' },
    { key: 'visited', label: 'Visited Link' },
    { key: 'active', label: 'Active Link' },
    { key: 'selection', label: 'Selection Color' },
  ];

  function cloneColors(c) {
    return {
      background: c.background,
      text: c.text,
      link: c.link,
      visited: c.visited,
      active: c.active,
      selection: c.selection,
    };
  }

  const SETTINGS_KEY = 'eclipseSettings';
  const SETTINGS_VERSION = 1;

  function defaultSettings() {
    return {
      version: SETTINGS_VERSION,
      // Disable is the initial default mode (specification §2.D).
      defaultMode: MODE_DISABLE,
      preset: PRESET_TOTAL,
      colors: cloneColors(COLORS_TOTAL),
      sites: {}, // hostname -> mode id (one of the SITE_MODES ids)
    };
  }

  function isValidMode(id, allowDefault) {
    if (id === MODE_DEFAULT) return !!allowDefault;
    return id === MODE_DISABLE || id === MODE_ECLIPSE
      || id === MODE_PLAIN || id === MODE_INVERSE;
  }

  function isValidPreset(id) {
    return id === PRESET_TOTAL || id === PRESET_PENUMBRA || id === PRESET_CUSTOM;
  }

  root.ECLIPSE = {
    MODE_DISABLE,
    MODE_ECLIPSE,
    MODE_PLAIN,
    MODE_INVERSE,
    MODE_DEFAULT,
    SITE_MODES,
    DEFAULT_MODES,
    PRESET_TOTAL,
    PRESET_PENUMBRA,
    PRESET_CUSTOM,
    PRESETS,
    COLORS_TOTAL,
    COLORS_PENUMBRA,
    presetColors,
    COLOR_FIELDS,
    cloneColors,
    SETTINGS_KEY,
    SETTINGS_VERSION,
    defaultSettings,
    isValidMode,
    isValidPreset,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
