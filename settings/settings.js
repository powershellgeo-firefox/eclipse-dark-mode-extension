/*
 * Eclipse Dark Mode — settings page logic.
 *
 * Implements: default mode, color presets (Total / Penumbra / Custom) with
 * per-field custom hex, per-site configuration list with delete and CSV
 * import/export, and a reset-all-settings confirmation flow
 * (Yes / No / I'm not sure). See specification §5.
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
  const Colors = globalThis.EclipseColors;
  const browser = Storage.getBrowser();

  const state = { settings: null };

  // element refs
  const $ = (id) => document.getElementById(id);
  const defaultModeSel = $('default-mode');
  const presetRow = $('preset-row');
  const colorsGrid = $('colors-grid');
  const sitesList = $('sites-list');
  const csvStatus = $('csv-status');
  const importInput = $('import-csv');
  const exportBtn = $('export-csv');
  const resetBtn = $('reset-btn');
  const resetDialog = $('reset-dialog');
  const resetYes = $('reset-yes');
  const resetNo = $('reset-no');
  const resetUnsure = $('reset-unsure');

  const isCustom = () => state.settings.preset === E.PRESET_CUSTOM;

  function normalizeHex(value) {
    const c = Colors.parseHex(value);
    return Colors.toHex(c);
  }
  function isValidHex(value) {
    return /^#([0-9a-fA-F]{6})$/.test(value.trim());
  }

  function save() {
    return Storage.saveSettings(state.settings).then((s) => { state.settings = s; });
  }

  // ---------- render: default mode ----------
  function renderDefaultMode() {
    defaultModeSel.innerHTML = '';
    E.DEFAULT_MODES.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      defaultModeSel.appendChild(opt);
    });
    defaultModeSel.value = state.settings.defaultMode;
  }

  // ---------- render: presets + colors ----------
  function renderPresets() {
    presetRow.innerHTML = '';
    E.PRESETS.forEach((p) => {
      const wrap = document.createElement('label');
      wrap.className = 'preset';
      wrap.dataset.id = p.id;
      wrap.dataset.active = String(state.settings.preset === p.id);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'preset';
      input.value = p.id;
      input.checked = state.settings.preset === p.id;
      const span = document.createElement('span');
      span.textContent = p.label;
      wrap.appendChild(input);
      wrap.appendChild(span);
      input.addEventListener('change', () => onPresetChange(p.id));
      presetRow.appendChild(wrap);
    });
  }

  function renderColors() {
    colorsGrid.innerHTML = '';
    const locked = !isCustom();
    E.COLOR_FIELDS.forEach((f) => {
      const value = normalizeHex(state.settings.colors[f.key]);

      const field = document.createElement('div');
      field.className = 'color-field' + (locked ? ' locked' : '');

      const swatch = document.createElement('div');
      swatch.className = 'swatch';
      swatch.style.background = value;

      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.value = value;
      colorInput.disabled = locked;
      swatch.appendChild(colorInput);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const label = document.createElement('div');
      label.className = 'label';
      label.textContent = f.label;
      const text = document.createElement('input');
      text.type = 'text';
      text.value = value.toUpperCase();
      text.maxLength = 7;
      text.readOnly = locked;
      meta.appendChild(label);
      meta.appendChild(text);

      field.appendChild(swatch);
      field.appendChild(meta);
      colorsGrid.appendChild(field);

      const commit = (val) => {
        if (!isValidHex(val)) {
          text.value = value.toUpperCase();
          return;
        }
        const norm = normalizeHex(val);
        state.settings.colors[f.key] = norm;
        state.settings.preset = E.PRESET_CUSTOM;
        save().then(renderAll);
      };
      colorInput.addEventListener('input', () => commit(colorInput.value));
      text.addEventListener('change', () => commit(text.value));
      text.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { text.blur(); commit(text.value); }
      });
    });
  }

  function onPresetChange(presetId) {
    state.settings.preset = presetId;
    if (presetId === E.PRESET_TOTAL || presetId === E.PRESET_PENUMBRA) {
      state.settings.colors = E.presetColors(presetId);
    }
    save().then(renderAll);
  }

  // ---------- render: per-site list ----------
  function modeLabel(id) {
    const m = E.SITE_MODES.find((x) => x.id === id);
    return m ? m.label : id;
  }

  function renderSites() {
    sitesList.innerHTML = '';
    const keys = Object.keys(state.settings.sites).sort();
    if (keys.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'No saved sites yet. Use the toolbar popup to set a mode for a site.';
      sitesList.appendChild(empty);
      return;
    }
    keys.forEach((host) => {
      const row = document.createElement('div');
      row.className = 'site-row';

      const url = document.createElement('span');
      url.className = 'url';
      url.textContent = host;

      const pill = document.createElement('span');
      pill.className = 'mode-pill';
      pill.textContent = modeLabel(state.settings.sites[host]);

      const del = document.createElement('button');
      del.className = 'btn btn-ghost';
      del.textContent = 'Delete';
      del.addEventListener('click', () => {
        const sites = Object.assign({}, state.settings.sites);
        delete sites[host];
        state.settings.sites = sites;
        save().then(renderAll);
      });

      row.appendChild(url);
      row.appendChild(pill);
      row.appendChild(del);
      sitesList.appendChild(row);
    });
  }

  // ---------- CSV import / export ----------
  function sitesToCsv(sites) {
    let csv = 'site,mode\n';
    Object.keys(sites).sort().forEach((k) => { csv += `${k},${sites[k]}\n`; });
    return csv;
  }

  function parseSitesCsv(text) {
    const lines = text.split(/\r?\n/);
    const out = {};
    let headerSeen = false;
    let skipped = 0;
    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) return;
      if (!headerSeen && /^site\s*,\s*mode\s*$/i.test(line)) { headerSeen = true; return; }
      const comma = line.indexOf(',');
      if (comma === -1) { skipped += 1; return; }
      const site = line.slice(0, comma).trim().replace(/^"|"$/g, '');
      const mode = line.slice(comma + 1).trim().replace(/^"|"$/g, '');
      if (site && E.isValidMode(mode, true)) {
        out[site] = mode;
      } else {
        skipped += 1;
      }
    });
    return { sites: out, skipped };
  }

  function exportCsv() {
    const csv = sitesToCsv(state.settings.sites);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eclipse-sites.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const count = Object.keys(state.settings.sites).length;
    setCsvStatus(`Exported ${count} site${count === 1 ? '' : 's'}.`, false);
  }

  function importCsv(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const { sites, skipped } = parseSitesCsv(String(reader.result));
        const count = Object.keys(sites).length;
        state.settings.sites = sites;
        save().then(renderAll);
        const msg = `Imported ${count} site${count === 1 ? '' : 's'}.`
          + (skipped ? ` Skipped ${skipped} invalid row${skipped === 1 ? '' : 's'}.` : '');
        setCsvStatus(msg, false);
      } catch (e) {
        setCsvStatus('Could not parse CSV file.', true);
      }
    };
    reader.onerror = () => setCsvStatus('Could not read file.', true);
    reader.readAsText(file);
  }

  function setCsvStatus(msg, isError) {
    csvStatus.textContent = msg;
    csvStatus.classList.toggle('error', !!isError);
  }

  // ---------- reset ----------
  function openReset() { resetDialog.hidden = false; }
  function closeReset() { resetDialog.hidden = true; }

  function doReset() {
    state.settings = E.defaultSettings();
    save().then(() => {
      renderAll();
      closeReset();
      setCsvStatus('All settings reset to defaults.', false);
    });
  }

  // ---------- top-level render ----------
  function renderAll() {
    renderDefaultMode();
    renderPresets();
    renderColors();
    renderSites();
  }

  function wire() {
    defaultModeSel.addEventListener('change', () => {
      state.settings.defaultMode = defaultModeSel.value;
      save().then(renderDefaultMode);
    });
    exportBtn.addEventListener('click', exportCsv);
    importInput.addEventListener('change', () => {
      if (importInput.files && importInput.files[0]) importCsv(importInput.files[0]);
      importInput.value = '';
    });
    resetBtn.addEventListener('click', openReset);
    resetYes.addEventListener('click', doReset);
    resetNo.addEventListener('click', closeReset);
    resetUnsure.addEventListener('click', closeReset);

    // Sync if settings change elsewhere (e.g., the popup).
    Storage.onSettingsChanged((s) => {
      state.settings = s;
      renderAll();
    });
  }

  async function init() {
    state.settings = await Storage.getSettings();
    wire();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', () => {
    init().catch((e) => {
      console.error('Eclipse settings init error', e);
      setCsvStatus('Could not load settings.', true);
    });
  });
})();
