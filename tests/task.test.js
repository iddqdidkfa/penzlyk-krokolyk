import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, decodeTask, encodeTask } from '../js/task.js';
import { COLORS } from '../js/engine.js';

const field = (width, height, shift = 0) => ({
  width,
  height,
  cells: Array.from({ length: width * height }, (_, i) => PALETTE[(i + shift) % PALETTE.length]),
});

test('формат знає всі кольори гри', () => {
  assert.deepEqual(PALETTE.slice(1).sort(), COLORS.map((c) => c.id).sort());
});

test('будь-який розмір до 12×12 кодується без втрат', () => {
  for (let width = 1; width <= 12; width++) {
    for (let height = 1; height <= 12; height++) {
      if (width * height === 1) continue;
      assert.deepEqual(decodeTask(encodeTask(field(width, height, width))), field(width, height, width));
    }
  }
});

test('кожна клітинка поля 12×12 приймає кожне значення', () => {
  for (let shift = 0; shift < PALETTE.length; shift++) {
    assert.deepEqual(decodeTask(encodeTask(field(12, 12, shift))), field(12, 12, shift));
  }
});

test('код 12×12 короткий і безпечний для URL', () => {
  const code = encodeTask(field(12, 12));
  assert.equal(code.length, 99);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
});

test('формат стабільний', () => {
  assert.equal(encodeTask({ width: 2, height: 1, cells: ['red', null] }), 'ARAQ');
});

test('звичайний base64 з URLSearchParams теж читається', () => {
  const task = { width: 2, height: 2, cells: ['white', 'black', 'white', 'black'] };
  const code = encodeTask(task);
  const plain = code.replace(/-/g, '+').replace(/_/g, '/');
  assert.deepEqual(decodeTask(new URLSearchParams(`task=${plain}==`).get('task')), task);
});

test('пошкоджені коди відхиляються', () => {
  const good = encodeTask(field(3, 3));
  const bytes = (...list) => Buffer.from(list).toString('base64url');
  for (const bad of ['', '!!!', 'abc', good.slice(0, -2), `${good}AA`,
    bytes(3, 0x10, 0x10), // невідома версія
    bytes(1, 0x00, 0x00), // 1×1
    bytes(1, 0xc0, 0, 0, 0, 0, 0, 0, 0), // ширина 13
    bytes(1, 0x10, 0xa0), // колір 10
    'A'.repeat(5000)]) {
    assert.equal(decodeTask(bad), null, bad.slice(0, 20));
  }
});

test('обмеження запусків і блоків зберігаються в коді', () => {
  for (const limits of [{ maxRuns: 5 }, { maxBlocks: 576 }, { maxRuns: 255, maxBlocks: 260 }]) {
    const task = { ...field(12, 12, 3), ...limits };
    assert.deepEqual(decodeTask(encodeTask(task)), task);
  }
});

test('нульові обмеження дають звичайний код без них', () => {
  assert.equal(encodeTask({ ...field(3, 3), maxRuns: 0, maxBlocks: 0 }), encodeTask(field(3, 3)));
});

test('неправильні обмеження відхиляються', () => {
  for (const limits of [{ maxRuns: 256 }, { maxRuns: -1 }, { maxBlocks: 577 }, { maxBlocks: 1.5 }, { maxRuns: NaN }]) {
    assert.throws(() => encodeTask({ ...field(3, 3), ...limits }), JSON.stringify(limits));
  }
  const bytes = (...list) => Buffer.from(list).toString('base64url');
  assert.equal(decodeTask(bytes(2, 0x10, 5, 0x02, 0x41, 0x10)), null); // 577 блоків
  assert.equal(decodeTask(bytes(2, 0x10, 5, 0x00)), null); // обірваний заголовок
});
