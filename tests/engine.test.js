import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, countStars, parseProgram, run, serializeProgram } from '../js/engine.js';

const go = (text, w = 4, h = 4) => run(parseProgram(text), w, h);
const painted = (result) => result.final.cells.flatMap((c, i) => (c ? [`${i}:${c}`] : []));

test('крок фарбує клітинку, з якої кролик іде', () => {
  const result = go('R s2');
  assert.deepEqual(painted(result), ['0:red', '1:red']);
  assert.equal(result.final.x, 2);
});

test('без вибраного кольору крок нічого не фарбує', () => {
  assert.deepEqual(painted(go('s3')), []);
});

test('колір і поворот самі не фарбують', () => {
  const result = go('R t t B');
  assert.deepEqual(painted(result), []);
  assert.equal(result.final.dir, 2);
});

test('стрибок переносить на одну клітинку, як крок, але без фарби', () => {
  const result = go('R j');
  assert.deepEqual(painted(result), []);
  assert.equal(result.final.x, go('R s').final.x);
  assert.equal(result.final.x, 1);
});

test('стрибок не стирає фарбу', () => {
  assert.deepEqual(painted(go('R s t2 j')), ['0:red']);
});

test('чотири повороти повертають початковий напрямок', () => {
  assert.equal(go('t4').final.dir, 0);
});

test('край полотна зупиняє виконання й нічого не фарбує', () => {
  const result = go('R t2 s t s', 4, 4);
  assert.equal(result.errorIndex, 3);
  assert.equal(result.frames.length, 4);
  assert.deepEqual(painted(result), []);
});

test('стрибок за край — теж помилка', () => {
  assert.equal(go('j2', 2, 2).errorIndex, 1);
});

test('кожен запуск починається з чистого полотна', () => {
  const program = parseProgram('R s');
  assert.deepEqual(run(program, 3, 3), run(program, 3, 3));
});

test('порівняння зі зразком', () => {
  const result = compare(['red', null, 'blue', 'red'], ['red', 'red', null, 'blue']);
  assert.deepEqual(result, { match: false, missing: 1, extra: 1, wrong: 1 });
});

test('зірки', () => {
  assert.equal(countStars(8, 10), 3);
  assert.equal(countStars(13, 10), 2);
  assert.equal(countStars(14, 10), 1);
});

test('запис алгоритму зворотний', () => {
  const text = 'R s t j B W K H';
  assert.equal(serializeProgram(parseProgram(text)), text);
  assert.throws(() => parseProgram('x'));
});
