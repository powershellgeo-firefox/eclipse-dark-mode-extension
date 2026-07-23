/*
 * Eclipse Dark Mode — Eclipse operating mode.
 *
 * A one-pass stylesheet scan and rewrite that converts each color in the page
 * in proportion to its original lightness, preserving the page's sense of
 * depth/elevation (specification §2.A).
 *
 * Process:
 *   1. Pre-paint guard — inject the base overlay (the user's dark palette) so no
 *      bright content flashes while we work.
 *   2. Scan — iterate every rule in every accessible stylesheet (<style> and
 *      same-origin <link> via the CSSOM; cross-origin <link> via fetch+inline),
 *      plus inline element styles.
 *   3. Analyze & transform — for each color-bearing declaration, map the color's
 *      lightness proportionally: light backgrounds -> dark (white -> black),
 *      dark text -> light, while leaving already-dark backgrounds and
 *      already-light text untouched so already-dark sites are not broken.
 *   4. Observe — a MutationObserver re-processes dynamically added/changed
 *      styles (SPAs).
 *
 * All in-place edits are recorded so remove() can fully revert them, letting
 * the extension switch modes or update colors live without a page reload.
 *
 * Performance: a ~160ms budget bounds the initial synchronous pass (spec target
 * ~0.2s); anything not finished is completed on a deferred continuation.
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
  const Colors = root.EclipseColors;
  const Overlay = root.EclipseOverlay;
  const E = root.ECLIPSE;

  // Color-bearing properties we inspect. Everything not in FOREGROUND is
  // treated as a background-ish property (darken lights).
  const COLOR_PROPS = [
    'color', 'background-color', 'background', 'background-image',
    'border-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-block-color', 'border-block-start-color', 'border-block-end-color',
    'border-inline-color', 'border-inline-start-color', 'border-inline-end-color',
    'outline-color', 'outline', 'column-rule-color', 'column-rule',
    'text-decoration-color', 'text-decoration', 'text-emphasis-color',
    'caret-color', '-webkit-text-fill-color',
    'fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color',
    'box-shadow', 'text-shadow',
  ];
  const FOREGROUND = new Set([
    'color', 'text-decoration-color', 'caret-color', '-webkit-text-fill-color',
    'fill', 'stroke', 'text-shadow', 'text-emphasis-color',
    'flood-color', 'lighting-color', 'stop-color',
  ]);

  // ---- proportional lightness mapping ----
  function mapColor(c, isForeground) {
    const hsl = Colors.rgbToHsl(c.r, c.g, c.b);
    const h = hsl[0]; let s = hsl[1]; const l = hsl[2];
    let newL;
    if (isForeground) {
      // lighten dark text; leave light text alone
      newL = l <= 0.5 ? 1 - l : l;
    } else {
      // darken light backgrounds; leave dark backgrounds alone (don't break dark sites)
      newL = l >= 0.5 ? 1 - l : l;
    }
    if (s > 0.85) s = 0.85; // soften neon
    const rgb = Colors.hslToRgb(h, s, newL);
    return { r: rgb[0], g: rgb[1], b: rgb[2], a: c.a };
  }

  function transformValue(value, isForeground) {
    // Skip values that embed URLs / data URIs so we never corrupt them.
    if (value.indexOf('url(') !== -1 || value.indexOf('data:') !== -1) return value;
    if (value.indexOf('var(') !== -1) return value;
    return Colors.transformColorTokens(value, (c) => (
      Colors.toRgbaString(mapColor(c, isForeground))
    ));
  }

  // ---- module state (singleton: one active mode per frame) ----
  const state = {
    active: false,
    baseEl: null,
    colors: null,
    ruleMap: new Map(), // CSSStyleDeclaration -> Map(prop -> {value, priority})
    inlineMap: new Map(), // Element -> Map(prop -> {value, priority})
    processedSheets: new WeakSet(), // CSSStyleSheet
    fetchedLinks: new Set(), // href strings already fetched/inlined
    observer: null,
    debounceTimer: null,
    budgetStart: 0,
    budgetExceeded: false,
    deferredScheduled: false,
  };

  const BUDGET_MS = 160;

  function budgetLeft() {
    return performance.now() - state.budgetStart < BUDGET_MS;
  }

  function recordAndSet(styleStore, styleObj, prop, isForeground) {
    let store = styleStore.get(styleObj);
    if (!store) { store = new Map(); styleStore.set(styleObj, store); }
    const cur = styleObj.getPropertyValue(prop);
    let entry = store.get(prop);
    if (entry) {
      if (cur === entry.lastSet) return; // already transformed and unchanged
      // The site changed this value after we first processed it; transform the
      // new value (the stored original is retained for full revert).
    } else {
      entry = {
        original: cur,
        priority: styleObj.getPropertyPriority(prop),
        lastSet: cur,
      };
      store.set(prop, entry);
    }
    const nv = transformValue(cur, isForeground);
    if (nv !== cur) {
      try { styleObj.setProperty(prop, nv, entry.priority || ''); } catch (e) { /* read-only */ }
      entry.lastSet = nv;
    } else {
      entry.lastSet = cur;
    }
  }

  function processStyleDecl(styleObj, store) {
    for (let i = 0; i < COLOR_PROPS.length; i++) {
      const prop = COLOR_PROPS[i];
      const v = styleObj.getPropertyValue(prop);
      if (!v) continue;
      recordAndSet(store, styleObj, prop, FOREGROUND.has(prop));
    }
  }

  function walkRules(ruleList) {
    for (let i = 0; i < ruleList.length; i++) {
      if (!budgetLeft()) return false;
      const r = ruleList[i];
      if (r && r.style) {
        processStyleDecl(r.style, state.ruleMap);
      }
      if (r && r.cssRules) {
        if (!walkRules(r.cssRules)) return false;
      }
    }
    return true;
  }

  function processSheet(sheet) {
    if (state.processedSheets.has(sheet)) return;
    let rules;
    try { rules = sheet.cssRules; } catch (e) {
      // cross-origin without CORS: handled by the link-fetch path
      return;
    }
    if (!rules) return;
    // Only mark the sheet done once fully walked; if the budget ran out part
    // way through, leave it unmarked so a later pass continues it (the per-rule
    // lastSet guard keeps already-rewritten declarations from being touched twice).
    if (walkRules(rules)) state.processedSheets.add(sheet);
  }

  function fetchCrossOriginLink(linkEl) {
    if (!linkEl || !linkEl.href) return;
    if (linkEl.rel !== 'stylesheet') return;
    if (state.fetchedLinks.has(linkEl.href)) return;
    state.fetchedLinks.add(linkEl.href);
    fetch(linkEl.href, { credentials: 'omit' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((text) => {
        if (!text) return;
        const style = document.createElement('style');
        style.setAttribute('data-eclipse', 'fetched');
        style.textContent = text;
        const parent = linkEl.parentNode || document.head || document.documentElement;
        parent.insertBefore(style, linkEl.nextSibling);
        // process the now same-origin, accessible sheet
        if (style.sheet) processSheet(style.sheet);
      })
      .catch(() => { /* leave original sheet as-is */ });
  }

  function processInlineStyles() {
    let els;
    try { els = document.querySelectorAll('[style]'); } catch (e) { return; }
    for (let i = 0; i < els.length; i++) {
      if (!budgetLeft()) return false;
      const el = els[i];
      processStyleDecl(el.style, state.inlineMap);
    }
    return true;
  }

  function processAllSheets() {
    const sheets = document.styleSheets;
    const corsLinks = [];
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      let accessible = true;
      try { void sheet.cssRules; } catch (e) { accessible = false; }
      if (accessible) {
        processSheet(sheet);
      } else {
        // identify the owning <link> to fetch
        const owner = sheet.ownerNode || null;
        if (owner && owner.tagName === 'LINK') corsLinks.push(owner);
      }
      if (!budgetLeft()) break;
    }
    for (let i = 0; i < corsLinks.length; i++) fetchCrossOriginLink(corsLinks[i]);
  }

  function processAll() {
    state.budgetStart = performance.now();
    state.budgetExceeded = false;
    processAllSheets();
    processInlineStyles();
    if (!budgetLeft()) {
      state.budgetExceeded = true;
      scheduleDeferred();
    }
  }

  function scheduleDeferred() {
    if (state.deferredScheduled) return;
    state.deferredScheduled = true;
    const run = () => {
      state.deferredScheduled = false;
      if (!state.active) return;
      processAll();
    };
    if (root.requestIdleCallback) {
      root.requestIdleCallback(run, { timeout: 800 });
    } else {
      root.setTimeout(run, 60);
    }
  }

  // ---- MutationObserver for SPAs ----
  function onMutations() {
    if (state.debounceTimer) return;
    state.debounceTimer = root.setTimeout(() => {
      state.debounceTimer = null;
      if (!state.active) return;
      processAll();
    }, 120);
  }

  function startObserver() {
    if (state.observer || typeof MutationObserver === 'undefined') return;
    state.observer = new MutationObserver(onMutations);
    try {
      state.observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style'],
      });
    } catch (e) { /* observe best-effort */ }
  }

  function stopObserver() {
    if (state.observer) { try { state.observer.disconnect(); } catch (e) {} state.observer = null; }
    if (state.debounceTimer) { clearTimeout(state.debounceTimer); state.debounceTimer = null; }
  }

  // ---- style injection ----
  function injectBase(colors) {
    removeBase();
    const el = document.createElement('style');
    el.setAttribute('data-eclipse', 'base');
    el.textContent = Overlay.buildBaseOverlay(colors);
    (document.head || document.documentElement).appendChild(el);
    state.baseEl = el;
  }
  function removeBase() {
    if (state.baseEl && state.baseEl.parentNode) {
      state.baseEl.parentNode.removeChild(state.baseEl);
    }
    state.baseEl = null;
    // also clean any fetched styles we injected
    const fetched = document.querySelectorAll('style[data-eclipse="fetched"]');
    for (let i = 0; i < fetched.length; i++) {
      const n = fetched[i];
      if (n.parentNode) n.parentNode.removeChild(n);
    }
  }

  // ---- revert recorded in-place edits ----
  function revertMap(store) {
    store.forEach((props, styleObj) => {
      props.forEach((entry, prop) => {
        try {
          if (styleObj.getPropertyValue(prop) !== entry.original) {
            styleObj.setProperty(prop, entry.original, entry.priority || '');
          }
        } catch (e) { /* stale */ }
      });
    });
    store.clear();
  }

  // ---- public API ----
  function apply(colors) {
    if (!state.active) {
      state.active = true;
      state.colors = colors;
      state.ruleMap = new Map();
      state.inlineMap = new Map();
      state.processedSheets = new WeakSet();
      state.fetchedLinks = new Set();
    } else {
      state.colors = colors;
    }
    injectBase(colors);
    processAll();
    startObserver();
  }

  function updateColors(colors) {
    state.colors = colors;
    // The proportional rewrite is palette-independent; only the base overlay
    // (defaults for unstyled elements) depends on the palette.
    injectBase(colors);
  }

  function remove() {
    state.active = false;
    stopObserver();
    revertMap(state.ruleMap);
    revertMap(state.inlineMap);
    removeBase();
  }

  root.EclipseMode = { apply, updateColors, remove };
})(typeof globalThis !== 'undefined' ? globalThis : this);
