import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from '../js/solver.js';
import { COLORS, compare, run } from '../js/engine.js';
import { LEVELS } from '../js/levels.js';

const picture = (rows) => ({
  width: rows[0].length,
  height: rows.length,
  cells: [...rows.join('')].map((l) => COLORS.find((c) => c.code === l)?.id ?? null),
});

function check({ width, height, cells }) {
  const program = solve(width, height, cells);
  const result = run(program, width, height);
  assert.equal(result.errorIndex, null);
  assert.ok(compare(result.final.cells, cells).match, 'алгоритм малює не той малюнок');
  return program.length;
}

test('малі малюнки мають точний мінімум', () => {
  assert.equal(check(picture(['RRR.'])), 4); // R s3
  assert.equal(check(picture(['RR', 'RR'])), 8); // R s t s t s t s
  assert.equal(check(picture(['..', 'R.'])), 6); // t j R t t s
  assert.equal(solve(3, 3, new Array(9).fill(null)).length, 0);
});

test('на рівнях гри алгоритм не довший за еталонний', () => {
  for (const level of LEVELS) {
    const length = check({ width: level.width, height: level.height, cells: level.target });
    assert.ok(length <= level.par, `рівень ${level.id}`);
  }
});

test('герб 12×12 — не довший за складений вручну', () => {
  const herb = picture([
    '.....YY.....', 'Y....YY....Y', 'YYBBBYYBBBYY', 'YBYBBYYBBYBY', 'YBYBBYYBBYBY', 'YBYBBYYBBYBY',
    'YBYBYBBYBYBY', 'YBYYBYYBYYBY', 'YBBYBYYBYBBY', 'YYYYYYYYYYYY', '....YBBY....', '.....YY.....',
  ]);
  assert.ok(check(herb) <= 238);
});

test('довільні малюнки, зокрема з усіма кольорами', () => {
  let seed = 7;
  const random = (limit) => {
    seed = (seed * 48271) % 2147483647;
    return seed % limit;
  };
  for (const [width, height] of [[1, 5], [5, 1], [2, 2], [4, 3], [7, 7], [12, 12]]) {
    const cells = Array.from({ length: width * height }, () => [null, ...COLORS.map((c) => c.id)][random(10)]);
    check({ width, height, cells });
  }
});
