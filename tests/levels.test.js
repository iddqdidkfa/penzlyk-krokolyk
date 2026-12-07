import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { parseProgram, run } from '../js/engine.js';

test('є 20 рівнів із різними малюнками', () => {
  assert.equal(LEVELS.length, 20);
  const pictures = new Set(LEVELS.map((l) => `${l.width}:${l.target.join()}`));
  assert.equal(pictures.size, 20);
});

for (const level of LEVELS) {
  test(`рівень ${level.id} «${level.title}» проходиться без помилок`, () => {
    const result = run(parseProgram(level.solution), level.width, level.height);
    assert.equal(result.errorIndex, null);
    assert.ok(level.target.some(Boolean));
  });
}
