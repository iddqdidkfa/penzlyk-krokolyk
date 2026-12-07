import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, insertAt, moveTo, removeAt } from '../js/program.js';

test('вставка та видалення не змінюють оригінал', () => {
  const list = ['a', 'b'];
  assert.deepEqual(insertAt(list, 1, 'x'), ['a', 'x', 'b']);
  assert.deepEqual(removeAt(list, 0), ['b']);
  assert.deepEqual(list, ['a', 'b']);
});

test('переміщення в щілину', () => {
  const list = ['a', 'b', 'c', 'd'];
  assert.deepEqual(moveTo(list, 0, 4), ['b', 'c', 'd', 'a']);
  assert.deepEqual(moveTo(list, 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveTo(list, 1, 2), list);
});

test('скасування', () => {
  const history = createHistory([]);
  history.apply(['a']);
  history.apply(['a', 'b']);
  assert.deepEqual(history.undo(), ['a']);
  assert.deepEqual(history.undo(), []);
  assert.equal(history.canUndo, false);
});
