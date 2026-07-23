/*
 * Eclipse Dark Mode — CSS overlay builders.
 *
 * Pure functions that produce the CSS strings injected by the Plain, Eclipse,
 * and Inverse modes. Kept separate so the mode modules stay focused on behavior.
 *
 *   buildBaseOverlay(colors): the default layer — page background, text color,
 *     link/visited/active/selection colors, and form-control styling. Applied by
 *     Eclipse (as its pre-paint guard and default layer) and by Plain.
 *   buildBlanketOverlay(colors): the flat "everything is the dark color" overlay
 *     used by Plain mode (no scan, direct overlay).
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
  // A short opaque suffix lets our injected rules win specificity fights without
  // requiring !important on every declaration, and lets us find/remove them.
  const SCOPE = '.eclipse-scope';

  function buildBaseOverlay(colors) {
    const bg = colors.background;
    const fg = colors.text;
    const link = colors.link;
    const visited = colors.visited;
    const active = colors.active;
    const sel = colors.selection;
    const fgEnc = encodeURIComponent(fg);
    const selectArrow = `data:image/svg+xml;utf8,<?xml version="1.0" encoding="utf-8"?>`
      + `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500">`
      + `<path stroke="${fgEnc}" fill="transparent" stroke-width="40" d="M 100 175 L 250 350 L 400 175"/></svg>`;

    return `
:root {
  --eclipse-bg: ${bg};
  --eclipse-fg: ${fg};
  --eclipse-link: ${link};
  --eclipse-visited: ${visited};
  --eclipse-active: ${active};
  --eclipse-selection: ${sel};
}
html {
  background-color: ${bg} !important;
  color: ${fg};
}
body {
  color: ${fg};
}
:link, :link * { color: ${link} !important; }
:visited, :visited * { color: ${visited} !important; }
a:active, a:active * { color: ${active} !important; }
*::selection, ::-moz-selection {
  background: ${sel} !important;
  color: ${fg} !important;
}
button,
input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="image"]):not([type="color"]),
textarea,
select,
[contenteditable="true"] {
  color: ${fg} !important;
  background-color: ${bg};
  border: 1px solid ${fg};
  border-radius: 4px;
}
input[type="checkbox"],
input[type="radio"] {
  accent-color: ${link};
}
select {
  background-image: url("${selectArrow}") !important;
  background-position: right center !important;
  background-repeat: no-repeat !important;
  background-size: 1em !important;
  padding-right: 1.2em !important;
}
::-webkit-scrollbar, ::-webkit-scrollbar-track, ::-webkit-scrollbar-thumb { color-scheme: dark; }
`;
  }

  // Flat overlay: force the dark background and light text everywhere, with a
  // halo text-shadow so text remains legible over images/transparent areas.
  function buildBlanketOverlay(colors) {
    const bg = colors.background;
    const fg = colors.text;
    const halo = `${bg} 0 0 1px, ${bg} 0 0 2px, ${bg} 0 0 3px, ${bg} 0 0 4px, ${bg} 0 0 5px`;
    return `
* {
  color: ${fg} !important;
}
*:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not(input[type="image"]) {
  background-color: ${bg} !important;
}
a, button, input, optgroup, select, textarea,
a *, button *, input *, optgroup *, select *, textarea * {
  background-color: transparent !important;
  text-shadow: ${halo} !important;
}
img, video, canvas, picture, svg, iframe {
  background-color: transparent !important;
}
`;
  }

  // Inverse mode: invert the whole document via CSS filters and re-invert
  // media so photographs stay natural. Uses the *inverse* of the palette colors
  // for the base layer (specification §2.C / §3).
  function buildInverseOverlay(invertedColors) {
    const base = buildBaseOverlay(invertedColors);
    return base + `
html {
  filter: invert(1) hue-rotate(180deg) !important;
  background-color: ${invertedColors.background} !important;
}
img, video, picture, canvas, svg, iframe {
  filter: invert(1) hue-rotate(180deg) !important;
}
:fullscreen video, video:fullscreen {
  filter: invert(1) hue-rotate(180deg) !important;
}
`;
  }

  root.EclipseOverlay = {
    SCOPE,
    buildBaseOverlay,
    buildBlanketOverlay,
    buildInverseOverlay,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
