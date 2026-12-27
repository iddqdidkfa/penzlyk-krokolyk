// Збереження прогресу в localStorage. Зіпсовані дані не повинні ламати гру.
import { parseProgram, serializeProgram } from './engine.js';

const KEY = 'penzlyk-krokolyk:v1';
export const MIN_SIZE = 2;
export const MAX_SIZE = 12;

const clamp = (value, fallback) => (Number.isInteger(value) ? Math.max(MIN_SIZE, Math.min(MAX_SIZE, value)) : fallback);
const object = (value) => (value && typeof value === 'object' ? value : {});

function read() {
  let raw = {};
  try {
    raw = object(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    // Немає доступу або пошкоджений запис — починаємо з чистого аркуша.
  }
  return {
    stars: object(raw.stars),
    programs: object(raw.programs),
    runs: object(raw.runs), // використані запуски в завданнях з обмеженням
    draft: object(raw.draft), // чернетка на сторінці створення завдань
    free: { width: clamp(raw.free?.width, 6), height: clamp(raw.free?.height, 6) },
    sound: raw.sound !== false,
    fast: raw.fast === true,
    seenHelp: raw.seenHelp === true,
  };
}

export const data = read();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Приватний режим або переповнення: гра працює й без збереження.
  }
}

export function loadProgram(key) {
  try {
    return parseProgram(data.programs[key] ?? '');
  } catch {
    return [];
  }
}

export function saveProgram(key, program) {
  data.programs[key] = serializeProgram(program);
  save();
}
