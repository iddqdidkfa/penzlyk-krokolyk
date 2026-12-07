import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

// Мінімальне читання 8-бітного PNG без залежностей.
function readPng(name) {
  const file = readFileSync(new URL(`../icons/${name}`, import.meta.url));
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[file[25]];
  const data = [];
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0;
      const corner = y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner;
      const [a, b, c] = [left, up, corner].map((v) => Math.abs(p - v));
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      const add = [0, left, up, (left + up) >> 1, paeth][filter];
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  // Колір у точці, заданій у координатах logo.svg (512×512).
  const at = (x, y, scale = 1) => {
    const px = Math.round((256 + (x - 256) * scale) * (width / 512));
    const py = Math.round((256 + (y - 256) * scale) * (height / 512));
    const i = py * stride + px * channels;
    return [...pixels.subarray(i, i + 3)];
  };
  return { width, height, at };
}

const near = (actual, expected) => actual.every((v, i) => Math.abs(v - expected[i]) <= 24);

for (const [name, size, scale] of [
  ['icon-192-v2.png', 192, 1],
  ['icon-512-v2.png', 512, 1],
  ['icon-maskable-512-v2.png', 512, 0.8],
  ['apple-touch-icon-v2.png', 180, 1],
]) {
  test(`${name} містить увесь логотип`, () => {
    const png = readPng(name);
    assert.deepEqual([png.width, png.height], [size, size]);
    const checks = [
      [96, 96, [232, 67, 63]], // червона клітинка зліва вгорі
      [416, 416, [47, 143, 234]], // синя клітинка справа внизу
      [209, 285, [59, 36, 31]], // око кролика
    ];
    for (const [x, y, color] of checks) {
      assert.ok(near(png.at(x, y, scale), color), `${x},${y}: ${png.at(x, y, scale)}`);
    }
  });
}
