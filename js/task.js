// Завдання в посиланні: ?task=<base64url>.
//
// Байт 0 — версія формату: 1 — без обмежень, 2 — з обмеженнями.
// Байт 1 — розмір: старші 4 біти — ширина − 1, молодші — висота − 1.
// Лише у версії 2: байт 2 — кількість запусків, байти 3–4 — кількість блоків
// (старший байт першим); 0 — без обмеження.
// Далі клітинки рядок за рядком, по 4 біти на клітинку (перша — у старших бітах).
// 0 — порожня клітинка, 1…9 — колір із PALETTE.
// Поле 12×12 — це 74 байти (99 символів), з обмеженнями — 77 байтів (103).
import { MAX_BLOCKS } from './program.js';

export const MAX_TASK_SIZE = 12;
export const MAX_RUNS = 255;
const PLAIN = 1;
const LIMITED = 2;

// Порядок кольорів — частина формату: старі посилання мають працювати завжди,
// тому нові кольори можна лише дописувати в кінець.
export const PALETTE = [null, 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'brown', 'black', 'white'];

// Клітинка 1×1 не годиться: кролику нікуди ступити, тож нічого не зафарбувати.
function validSize(width, height) {
  const side = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_TASK_SIZE;
  return side(width) && side(height) && width * height > 1;
}

const validLimit = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;

export function encodeTask({ width, height, cells, maxRuns = 0, maxBlocks = 0 }) {
  if (!validSize(width, height) || cells.length !== width * height) throw new Error('Неправильний розмір поля');
  if (!validLimit(maxRuns, MAX_RUNS) || !validLimit(maxBlocks, MAX_BLOCKS)) {
    throw new Error(`Обмеження: запусків 0–${MAX_RUNS}, блоків 0–${MAX_BLOCKS}`);
  }
  const limited = maxRuns > 0 || maxBlocks > 0;
  const head = limited ? 5 : 2;
  const bytes = new Uint8Array(head + Math.ceil(cells.length / 2));
  bytes[0] = limited ? LIMITED : PLAIN;
  bytes[1] = ((width - 1) << 4) | (height - 1);
  if (limited) bytes.set([maxRuns, maxBlocks >> 8, maxBlocks & 255], 2);
  cells.forEach((color, i) => {
    const value = PALETTE.indexOf(color);
    if (value < 0) throw new Error(`Невідомий колір: ${color}`);
    bytes[head + (i >> 1)] |= i % 2 ? value : value << 4;
  });
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Повертає { width, height, cells[, maxRuns][, maxBlocks] } або null, якщо код пошкоджений.
export function decodeTask(code) {
  // Приймаємо і звичайний base64; «+» у query-рядку перетворюється на пробіл.
  const base64 = String(code).replace(/-/g, '+').replace(/ /g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!/^[A-Za-z0-9+/]{1,200}$/.test(base64)) return null;
  let bytes;
  try {
    bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length < 3 || (bytes[0] !== PLAIN && bytes[0] !== LIMITED)) return null;
  const head = bytes[0] === LIMITED ? 5 : 2;
  const width = (bytes[1] >> 4) + 1;
  const height = (bytes[1] & 15) + 1;
  if (!validSize(width, height) || bytes.length !== head + Math.ceil((width * height) / 2)) return null;
  const cells = [];
  for (let i = 0; i < width * height; i++) {
    const byte = bytes[head + (i >> 1)];
    const color = PALETTE[i % 2 ? byte & 15 : byte >> 4];
    if (color === undefined) return null;
    cells.push(color);
  }
  const task = { width, height, cells };
  if (head === 5) {
    const maxBlocks = (bytes[3] << 8) | bytes[4];
    if (maxBlocks > MAX_BLOCKS) return null;
    if (bytes[2]) task.maxRuns = bytes[2];
    if (maxBlocks) task.maxBlocks = maxBlocks;
  }
  return task;
}
