/*
 * Eclipse Dark Mode — toolbar popup logic (per-site control).
 *
 * Renders radio buttons for the current site (Default, Disable, Eclipse, Plain,
 * Inverse), saves the chosen mode for that site, and offers a gear to open the
 * main settings page (specification §4).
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
  const browser = Storage.getBrowser();

  const listEl = document.getElementById('mode-list');
  const siteEl = document.getElementById('site-name');
  const hintEl = document.getElementById('hint');
  const summaryEl = document.getElementById('default-summary');
  const settingsBtn = document.getElementById('open-settings');

  function modeLabel(id) {
    const all = E.SITE_MODES.concat(E.DEFAULT_MODES);
    const found = all.find((m) => m.id === id);
    return found ? found.label : id;
  }

  function render(siteKey, currentSiteMode, defaultMode, settings) {
    listEl.innerHTML = '';
    E.SITE_MODES.forEach((m) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'sitemode';
      input.value = m.id;
      input.checked = (currentSiteMode === m.id);

      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = m.label;

      label.appendChild(input);
      label.appendChild(name);

      if (m.id === E.MODE_DEFAULT) {
        const meta = document.createElement('span');
        meta.className = 'meta';
        meta.textContent = `uses default · ${modeLabel(defaultMode)}`;
        label.appendChild(meta);
      }

      input.addEventListener('change', () => onSelect(siteKey, m.id, settings));
      li.appendChild(label);
      listEl.appendChild(li);
    });
  }

  function onSelect(siteKey, modeId, settings) {
    if (!siteKey) return;
    const sites = Object.assign({}, settings.sites || {});
    if (modeId === E.MODE_DEFAULT) {
      delete sites[siteKey];
    } else {
      sites[siteKey] = modeId;
    }
    settings.sites = sites;
    Storage.saveSettings(settings).then(() => window.close());
  }

  function showError(msg) {
    siteEl.textContent = '';
    listEl.innerHTML = '';
    hintEl.textContent = msg;
    summaryEl.textContent = '';
  }

  function init() {
    browser.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
      const tab = tabs && tabs[0];
      const settings = await Storage.getSettings();
      const url = tab ? tab.url : '';
      const siteKey = Storage.siteKeyFromUrl(url);

      settingsBtn.addEventListener('click', () => {
        browser.runtime.openOptionsPage();
        window.close();
      });

      if (!siteKey) {
        siteEl.textContent = tab && tab.url ? tab.url : 'This page';
        renderDisabled();
        hintEl.textContent = 'Per-site modes are only available on http(s) pages.';
        summaryEl.textContent = '';
        return;
      }

      siteEl.textContent = siteKey;
      const currentSiteMode = (settings.sites && settings.sites[siteKey])
        ? settings.sites[siteKey] : E.MODE_DEFAULT;
      render(siteKey, currentSiteMode, settings.defaultMode, settings);

      const defLabel = modeLabel(settings.defaultMode);
      summaryEl.innerHTML = `Global default: <span class="accent">${defLabel}</span>`;
    }).catch((e) => {
      console.error('Eclipse popup error', e);
      showError('Could not load settings.');
    });
  }

  function renderDisabled() {
    listEl.innerHTML = '';
    E.SITE_MODES.forEach((m) => {
      const li = document.createElement('li');
      li.className = 'disabled';
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.disabled = true;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = m.label;
      label.appendChild(input);
      label.appendChild(name);
      li.appendChild(label);
      listEl.appendChild(li);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
