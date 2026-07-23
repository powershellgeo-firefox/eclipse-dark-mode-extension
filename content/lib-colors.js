/*
 * Eclipse Dark Mode — color utilities.
 *
 * Provides CSS color parsing/serialization and the color transforms used by the
 * operating modes:
 *
 *   - invertLightness(c): the Eclipse "proportional lightness mapping".
 *     Each color's lightness is mapped in proportion to its original lightness
 *     (L -> 100 - L), so the lighter the original color the darker the result.
 *     This preserves the *relative* lightness ordering between layers, which is
 *     what gives a UI its sense of elevation/depth (specification §2.A).
 *     Anchor: pure white (#FFFFFF, L=100) maps to pure black (L=0).
 *
 *   - invertColor(c): channel-wise inversion (255 - channel), used by Inverse
 *     mode to derive "the inverse of the Plain mode colors" (specification
 *     §2.C / §3).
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
  // ---- CSS named colors (subset sufficient for parsing real-world CSS) ----
  const NAMED = {
    aliceblue: [240, 248, 255], antiquewhite: [250, 235, 215], aqua: [0, 255, 255],
    aquamarine: [127, 255, 212], azure: [240, 255, 255], beige: [245, 245, 220],
    bisque: [255, 228, 196], black: [0, 0, 0], blanchedalmond: [255, 235, 205],
    blue: [0, 0, 255], blueviolet: [138, 43, 226], brown: [165, 42, 42],
    burlywood: [222, 184, 135], cadetblue: [95, 158, 160], chartreuse: [127, 255, 0],
    chocolate: [210, 105, 30], coral: [255, 127, 80], cornflowerblue: [100, 149, 237],
    cornsilk: [255, 248, 220], crimson: [220, 20, 60], cyan: [0, 255, 255],
    darkblue: [0, 0, 139], darkcyan: [0, 139, 139], darkgoldenrod: [184, 134, 11],
    darkgray: [169, 169, 169], darkgrey: [169, 169, 169], darkgreen: [0, 100, 0],
    darkkhaki: [189, 183, 107], darkmagenta: [139, 0, 139], darkolivegreen: [85, 107, 47],
    darkorange: [255, 140, 0], darkorchid: [153, 50, 204], darkred: [139, 0, 0],
    darksalmon: [233, 150, 122], darkseagreen: [143, 188, 143], darkslateblue: [72, 61, 139],
    darkslategray: [47, 79, 79], darkslategrey: [47, 79, 79], darkturquoise: [0, 206, 209],
    darkviolet: [148, 0, 211], deeppink: [255, 20, 147], deepskyblue: [0, 191, 255],
    dimgray: [105, 105, 105], dimgrey: [105, 105, 105], dodgerblue: [30, 144, 255],
    firebrick: [178, 34, 34], floralwhite: [255, 250, 240], forestgreen: [34, 139, 34],
    fuchsia: [255, 0, 255], gainsboro: [220, 220, 220], ghostwhite: [248, 248, 255],
    gold: [255, 215, 0], goldenrod: [218, 165, 32], gray: [128, 128, 128],
    grey: [128, 128, 128], green: [0, 128, 0], greenyellow: [173, 255, 47],
    honeydew: [240, 255, 240], hotpink: [255, 105, 180], indianred: [205, 92, 92],
    indigo: [75, 0, 130], ivory: [255, 255, 240], khaki: [240, 230, 140],
    lavender: [230, 230, 250], lavenderblush: [255, 240, 245], lawngreen: [124, 252, 0],
    lemonchiffon: [255, 250, 205], lightblue: [173, 216, 230], lightcoral: [240, 128, 128],
    lightcyan: [224, 255, 255], lightgoldenrodyellow: [250, 250, 210],
    lightgray: [211, 211, 211], lightgrey: [211, 211, 211], lightgreen: [144, 238, 144],
    lightpink: [255, 182, 193], lightsalmon: [255, 160, 122], lightseagreen: [32, 178, 170],
    lightskyblue: [135, 206, 250], lightslategray: [119, 136, 153],
    lightslategrey: [119, 136, 153], lightsteelblue: [176, 196, 222],
    lightyellow: [255, 255, 224], lime: [0, 255, 0], limegreen: [50, 205, 50],
    linen: [250, 240, 230], magenta: [255, 0, 255], maroon: [128, 0, 0],
    mediumaquamarine: [102, 205, 170], mediumblue: [0, 0, 205], mediumorchid: [186, 85, 211],
    mediumpurple: [147, 112, 219], mediumseagreen: [60, 179, 113],
    mediumslateblue: [123, 104, 238], mediumspringgreen: [0, 250, 154],
    mediumturquoise: [72, 209, 204], mediumvioletred: [199, 21, 133],
    midnightblue: [25, 25, 112], mintcream: [245, 255, 250], mistyrose: [255, 228, 225],
    moccasin: [255, 228, 181], navajowhite: [255, 222, 173], navy: [0, 0, 128],
    oldlace: [253, 245, 230], olive: [128, 128, 0], olivedrab: [107, 142, 35],
    orange: [255, 165, 0], orangered: [255, 69, 0], orchid: [218, 112, 214],
    palegoldenrod: [238, 232, 170], palegreen: [152, 251, 152], paleturquoise: [175, 238, 238],
    palevioletred: [219, 112, 147], papayawhip: [255, 239, 213], peachpuff: [255, 218, 185],
    peru: [205, 133, 63], pink: [255, 192, 203], plum: [221, 160, 221],
    powderblue: [176, 224, 230], purple: [128, 0, 128], rebeccapurple: [102, 51, 153],
    red: [255, 0, 0], rosybrown: [188, 143, 143], royalblue: [65, 105, 225],
    saddlebrown: [139, 69, 19], salmon: [250, 128, 114], sandybrown: [244, 164, 96],
    seagreen: [46, 139, 87], seashell: [255, 245, 238], sienna: [160, 82, 45],
    silver: [192, 192, 192], skyblue: [135, 206, 235], slateblue: [106, 90, 205],
    slategray: [112, 128, 144], slategrey: [112, 128, 144], snow: [255, 250, 250],
    springgreen: [0, 255, 127], steelblue: [70, 130, 180], tan: [210, 180, 140],
    teal: [0, 128, 128], thistle: [216, 191, 216], tomato: [255, 99, 71],
    turquoise: [64, 224, 208], violet: [238, 130, 238], wheat: [245, 222, 179],
    white: [255, 255, 255], whitesmoke: [245, 245, 245], yellow: [255, 255, 0],
    yellowgreen: [154, 205, 50],
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function round(v) { return Math.round(v); }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    // h,s,l in [0,1]
    let r; let g; let b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hueToRgb(p, q, h + 1 / 3);
      g = hueToRgb(p, q, h);
      b = hueToRgb(p, q, h - 1 / 3);
    }
    return [round(r * 255), round(g * 255), round(b * 255)];
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b); const min = Math.min(r, g, b);
    let h; let s; const l = (max + min) / 2;
    if (max === min) {
      h = s = 0;
    } else {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        default: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h, s, l];
  }

  // Parse a CSS color string into {r,g,b,a}. Returns null when not a concrete
  // color (e.g. var(), currentcolor, inherit, system colors).
  function parseColor(str) {
    if (str == null) return null;
    const s = String(str).trim().toLowerCase();
    if (s === '' || s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if (s === 'currentcolor' || s === 'inherit' || s === 'initial'
        || s === 'unset' || s === 'revert' || s.indexOf('var(') === 0) {
      return null;
    }

    // hex: #rgb, #rgba, #rrggbb, #rrggbbaa
    if (s.charAt(0) === '#') {
      const hex = s.slice(1);
      if (/^[0-9a-f]{6}$/.test(hex)) {
        return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16), a: 1 };
      }
      if (/^[0-9a-f]{8}$/.test(hex)) {
        return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16), a: parseInt(hex.slice(6, 8), 16) / 255 };
      }
      if (/^[0-9a-f]{3}$/.test(hex)) {
        return { r: parseInt(hex[0] + hex[0], 16), g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16), a: 1 };
      }
      if (/^[0-9a-f]{4}$/.test(hex)) {
        return { r: parseInt(hex[0] + hex[0], 16), g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16), a: parseInt(hex[3] + hex[3], 16) / 255 };
      }
      return null;
    }

    // functional notations
    const funcMatch = s.match(/^(rgba?|hsla?)\(([^)]*)\)$/);
    if (funcMatch) {
      const fn = funcMatch[1];
      const parts = funcMatch[2].split(/[\s,/]+/).filter((p) => p.length);
      if (fn === 'rgb' || fn === 'rgba') {
        if (parts.length < 3) return null;
        const to255 = (tok) => {
          if (tok.endsWith('%')) return clamp(parseFloat(tok) / 100, 0, 1) * 255;
          return parseFloat(tok);
        };
        const r = to255(parts[0]); const g = to255(parts[1]); const b = to255(parts[2]);
        let a = 1;
        if (parts.length >= 4) a = clamp(parseFloat(parts[3]), 0, 1);
        if ([r, g, b, a].some(Number.isNaN)) return null;
        return { r: round(r), g: round(g), b: round(b), a };
      }
      if (fn === 'hsl' || fn === 'hsla') {
        if (parts.length < 3) return null;
        const rawH = parts[0]; const rawS = parts[1]; const rawL = parts[2];
        const hNum = parseFloat(rawH); const sNum = parseFloat(rawS);
        const lNum = parseFloat(rawL);
        let a = 1;
        if (parts.length >= 4) a = clamp(parseFloat(parts[3]), 0, 1);
        if ([hNum, sNum, lNum].some(Number.isNaN)) return null;
        const h = (((hNum % 360) + 360) % 360) / 360;
        const s = clamp(rawS.endsWith('%') ? sNum / 100 : sNum, 0, 1);
        const l = clamp(rawL.endsWith('%') ? lNum / 100 : lNum, 0, 1);
        const rgb = hslToRgb(h, s, l);
        return { r: rgb[0], g: rgb[1], b: rgb[2], a };
      }
    }

    // named
    if (Object.prototype.hasOwnProperty.call(NAMED, s)) {
      const c = NAMED[s];
      return { r: c[0], g: c[1], b: c[2], a: 1 };
    }
    return null;
  }

  function toHexByte(n) { return clamp(round(n), 0, 255).toString(16).padStart(2, '0'); }

  function toHex(c) {
    return `#${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)}`;
  }

  function toRgbaString(c) {
    const r = clamp(round(c.r), 0, 255); const g = clamp(round(c.g), 0, 255);
    const b = clamp(round(c.b), 0, 255); const a = clamp(c.a, 0, 1);
    return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;
  }

  function relativeLuminance(c) {
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function isDark(c) {
    return relativeLuminance(c) < 0.5;
  }

  // Eclipse proportional lightness mapping: L -> 100 - L (hue & saturation
  // preserved; very saturated brights are softened slightly to avoid neon).
  function invertLightness(c) {
    if (c == null) return c;
    const hsl = rgbToHsl(c.r, c.g, c.b);
    let h = hsl[0]; let s = hsl[1]; const l = hsl[2];
    const newL = 1 - l;
    // Soften over-saturated colors a touch for a calmer dark palette.
    if (s > 0.85) s = 0.85;
    const rgb = hslToRgb(h, s, newL);
    return { r: rgb[0], g: rgb[1], b: rgb[2], a: c.a };
  }

  // Channel-wise inversion (used to derive Inverse palette from Plain colors).
  function invertColor(c) {
    if (c == null) return c;
    return { r: 255 - c.r, g: 255 - c.g, b: 255 - c.b, a: c.a };
  }

  // Parse a hex string to a color object (best-effort, used by settings UI).
  function parseHex(str) {
    const c = parseColor(str);
    return c || { r: 0, g: 0, b: 0, a: 1 };
  }

  // ---- color-token scanning within arbitrary CSS values ----
  // Matches hex, rgb()/rgba()/hsl()/hsla() functions, and named colors. Built
  // once; named colors are sorted longest-first so e.g. "blueviolet" wins over
  // "blue".
  let TOKEN_RE = null;
  function getTokenRegex() {
    if (TOKEN_RE) return TOKEN_RE;
    const namedAlt = Object.keys(NAMED).sort((a, b) => b.length - a.length).join('|');
    TOKEN_RE = new RegExp(
      '#[0-9a-fA-F]{8}\\b'
      + '|#[0-9a-fA-F]{6}\\b'
      + '|#[0-9a-fA-F]{4}\\b'
      + '|#[0-9a-fA-F]{3}\\b'
      + '|(?:rgba?|hsla?)\\([^)]*\\)'
      + '|\\b(?:' + namedAlt + ')\\b',
      'gi',
    );
    return TOKEN_RE;
  }

  // Replace every concrete color token in `value` by applying mapFn to the
  // parsed color. Tokens that are not concrete colors (var(), currentcolor,
  // system colors, lengths, urls) are left untouched.
  function transformColorTokens(value, mapFn) {
    if (!value || value.indexOf('#') === -1
        && !/(?:rgba?|hsla?)\s*\(/i.test(value)
        && !/[a-z]/i.test(value)) {
      // fast path: no possible color tokens
      return value;
    }
    const re = getTokenRegex();
    re.lastIndex = 0;
    return value.replace(re, (tok) => {
      const c = parseColor(tok);
      if (!c) return tok;
      return mapFn(c, tok);
    });
  }

  root.EclipseColors = {
    parseColor,
    parseHex,
    toHex,
    toRgbaString,
    rgbToHsl,
    hslToRgb,
    relativeLuminance,
    isDark,
    invertLightness,
    invertColor,
    transformColorTokens,
    clamp,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
