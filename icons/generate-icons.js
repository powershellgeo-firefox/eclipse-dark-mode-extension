/*
 * Eclipse Dark Mode — icon generator.
 * Renders the original "total solar eclipse" icon to PNGs at the sizes Firefox
 * requires, using a dependency-free renderer (Node's built-in zlib for PNG
 * encoding). Produces anti-aliased output via supersampling.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 *
 * Part of the Eclipse Dark Mode derivative of "Dark Background and Light
 * Text" by Mikhail Khvoinitsky, licensed under the MPL-2.0.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/* ---------- minimal PNG encoder (8-bit RGBA) ---------- */
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- color helpers ---------- */
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* ---------- geometry ---------- */
// Distance from a point to a rounded rectangle (negative inside).
function roundedRectSDF(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r);
  const qy = Math.abs(y - cy) - (hh - r);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  const outside = Math.sqrt(ax * ax + ay * ay);
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

/* ---------- the eclipse design ---------- */
// All coordinates are in a 0..128 design space (matches the SVG viewBox).
const S = 128;
const CENTER = 64;

// Panel (rounded square)
const PANEL = { cx: 64, cy: 64, hw: 61, hh: 61, r: 26 };
const PANEL_TOP = [0x16, 0x18, 0x2a];
const PANEL_BOT = [0x08, 0x09, 0x12];

// Corona ring (glow)
function coronaIntensity(d) {
  // primary bright ring near radius 40
  const peak = 40;
  const sigma = 6.5;
  let g = Math.exp(-((d - peak) * (d - peak)) / (2 * sigma * sigma));
  // broader soft halo
  g += 0.32 * Math.exp(-((d - peak) * (d - peak)) / (2 * 16 * 16));
  // faint inner glow that fades to nothing well before the moon edge
  g += 0.18 * Math.exp(-((d - 30) * (d - 30)) / (2 * 9 * 9));
  return clamp(g, 0, 1.4);
}
const CORONA_COLOR = [0xd8, 0xe4, 0xff]; // bluish white

// Moon disc
const MOON_R = 31;
const MOON_COLOR = [0x05, 0x06, 0x0a];
const RIM_COLOR = [0x1b, 0x21, 0x40];

// Accent edge ring
const ACCENT_R = 33;
const ACCENT_HALF = 1.0;
const ACCENT_COLOR = [0x7e, 0x92, 0xe6];

function shadePixel(x, y) {
  // Returns [r,g,b,a] in 0..255 with analytic anti-aliasing on the panel edge.
  const panelDist = roundedRectSDF(x, y, PANEL.cx, PANEL.cy, PANEL.hw, PANEL.hh, PANEL.r);
  // panel coverage (0..1) with ~1px AA feather
  const panelCover = clamp(0.5 - panelDist, 0, 1);
  if (panelCover <= 0) return [0, 0, 0, 0];

  // base panel gradient by vertical position
  const tGrad = clamp((y - 2) / 124, 0, 1);
  let rgb = lerpColor(PANEL_TOP, PANEL_BOT, tGrad);

  // corona glow (additive)
  const d = Math.hypot(x - CENTER, y - CENTER);
  const ci = coronaIntensity(d);
  if (ci > 0) {
    const blend = clamp(ci, 0, 1);
    const glow = lerpColor(CORONA_COLOR, [255, 255, 255], clamp((ci - 0.8) / 0.6, 0, 1));
    rgb = [
      clamp(rgb[0] + glow[0] * blend * 0.9, 0, 255),
      clamp(rgb[1] + glow[1] * blend * 0.9, 0, 255),
      clamp(rgb[2] + glow[2] * blend * 0.9, 0, 255),
    ];
  }

  // accent ring
  const ringDist = Math.abs(d - ACCENT_R);
  if (ringDist < ACCENT_HALF + 1) {
    const cover = clamp(0.5 - (ringDist - ACCENT_HALF), 0, 1) * 0.45;
    rgb = lerpColor(rgb, ACCENT_COLOR, cover);
  }

  // moon disc + rim
  if (d <= MOON_R + 1) {
    const moonCover = clamp(0.5 - (d - MOON_R), 0, 1);
    if (d <= MOON_R - 1) {
      rgb = MOON_COLOR;
    } else {
      // rim band just inside the edge
      rgb = lerpColor(MOON_COLOR, RIM_COLOR, clamp((d - (MOON_R - 1.5)) / 1.5, 0, 1) * 0.8);
    }
    void moonCover;
  }

  return [rgb[0], rgb[1], rgb[2], 255 * panelCover];
}

function renderSize(size, ss) {
  const scale = S / size; // design units per output pixel
  const out = Buffer.alloc(size * size * 4);
  const inv = 1 / ss;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) * inv) * scale;
          const y = (py + (sy + 0.5) * inv) * scale;
          const c = shadePixel(x, y);
          r += c[0]; g += c[1]; b += c[2]; a += c[3];
        }
      }
      const n = ss * ss;
      const o = (py * size + px) * 4;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
      out[o + 3] = Math.round(a / n);
    }
  }
  return out;
}

const sizes = [16, 24, 32, 48, 64, 96, 128];
const outDir = __dirname;
for (const size of sizes) {
  const ss = size <= 32 ? 5 : 4; // a little extra AA for tiny sizes
  const rgba = renderSize(size, ss);
  const png = encodePNG(size, size, rgba);
  const file = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`wrote ${path.relative(process.cwd(), file)} (${png.length} bytes)`);
}
console.log('done');
