// Завдання в посиланні: ?task=<base64url>.
//
// Байт 0 — версія формату (1).
// Байт 1 — розмір: старші 4 біти — ширина − 1, молодші — висота − 1.
// Далі клітинки рядок за рядком, по 4 біти на клітинку (перша — у старших бітах).
// 0 — порожня клітинка, 1…9 — колір із PALETTE.
// Поле 12×12 — це 74 байти, тобто 99 символів.

export const MAX_TASK_SIZE = 12;
const VERSION = 1;

// Порядок кольорів — частина формату: старі посилання мають працювати завжди,
// тому нові кольори можна лише дописувати в кінець.
export const PALETTE = [null, 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'brown', 'black', 'white'];

// Клітинка 1×1 не годиться: кролику нікуди ступити, тож нічого не зафарбувати.
function validSize(width, height) {
  const side = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_TASK_SIZE;
  return side(width) && side(height) && width * height > 1;
}

export function encodeTask({ width, height, cells }) {
  if (!validSize(width, height) || cells.length !== width * height) throw new Error('Неправильний розмір поля');
  const bytes = new Uint8Array(2 + Math.ceil(cells.length / 2));
  bytes[0] = VERSION;
  bytes[1] = ((width - 1) << 4) | (height - 1);
  cells.forEach((color, i) => {
    const value = PALETTE.indexOf(color);
    if (value < 0) throw new Error(`Невідомий колір: ${color}`);
    bytes[2 + (i >> 1)] |= i % 2 ? value : value << 4;
  });
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Повертає { width, height, cells } або null, якщо код пошкоджений.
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
  if (bytes.length < 3 || bytes[0] !== VERSION) return null;
  const width = (bytes[1] >> 4) + 1;
  const height = (bytes[1] & 15) + 1;
  if (!validSize(width, height) || bytes.length !== 2 + Math.ceil((width * height) / 2)) return null;
  const cells = [];
  for (let i = 0; i < width * height; i++) {
    const byte = bytes[2 + (i >> 1)];
    const color = PALETTE[i % 2 ? byte & 15 : byte >> 4];
    if (color === undefined) return null;
    cells.push(color);
  }
  return { width, height, cells };
}
