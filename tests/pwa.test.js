import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const cached = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('усі файли з офлайн-кешу існують', () => {
  for (const file of cached) assert.ok(existsSync(new URL(file, root)), file);
});

test('усі скрипти є в офлайн-кеші', () => {
  for (const file of readdirSync(new URL('js/', root))) assert.ok(cached.includes(`js/${file}`), file);
});

test('іконки з маніфесту існують і всі шляхи відносні', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  for (const { src } of manifest.icons) {
    assert.ok(!src.startsWith('/'), src);
    assert.ok(existsSync(new URL(src, root)), src);
  }
});
