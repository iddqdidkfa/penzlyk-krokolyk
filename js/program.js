// Операції зі списком блоків. Усі функції повертають новий масив.

export const MAX_BLOCKS = 576; // клітинки найбільшого полотна (12×12) × 4
const HISTORY_LIMIT = 100;

export function insertAt(list, index, item) {
  const next = list.slice();
  next.splice(Math.max(0, Math.min(index, list.length)), 0, item);
  return next;
}

export function removeAt(list, index) {
  return list.filter((_, i) => i !== index);
}

// gap — «щілина» між блоками (0…length), у яку переносимо блок from.
export function moveTo(list, from, gap) {
  const target = gap > from ? gap - 1 : gap;
  return insertAt(removeAt(list, from), target, list[from]);
}

export function createHistory(initial = []) {
  let value = initial;
  let past = [];
  return {
    get value() {
      return value;
    },
    get canUndo() {
      return past.length > 0;
    },
    apply(next) {
      past.push(value);
      if (past.length > HISTORY_LIMIT) past.shift();
      value = next;
      return value;
    },
    undo() {
      if (past.length) value = past.pop();
      return value;
    },
    reset(next) {
      value = next;
      past = [];
    },
  };
}
