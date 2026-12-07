// Чистий інтерпретатор алгоритму. Без DOM, щоб його можна було тестувати в Node.

export const COLORS = [
  { id: 'red', code: 'R', hex: '#e8433f', name: 'червоний' },
  { id: 'orange', code: 'O', hex: '#ff8a1f', name: 'помаранчевий' },
  { id: 'yellow', code: 'Y', hex: '#ffd21f', name: 'жовтий' },
  { id: 'green', code: 'G', hex: '#43b649', name: 'зелений' },
  { id: 'blue', code: 'B', hex: '#2f8fea', name: 'синій' },
  { id: 'purple', code: 'P', hex: '#9b59d0', name: 'фіолетовий' },
  { id: 'brown', code: 'W', hex: '#8d5a34', name: 'коричневий' },
  { id: 'black', code: 'K', hex: '#2b2b30', name: 'чорний' },
  { id: 'white', code: 'H', hex: '#ffffff', name: 'білий' },
];

// 0 — праворуч, 1 — вниз, 2 — ліворуч, 3 — вгору. Поворот праворуч — це +1.
export const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export function initialState(width, height) {
  return { x: 0, y: 0, dir: 0, color: 'none', cells: new Array(width * height).fill(null) };
}

// Виконує одну команду. Повертає новий стан; якщо кролик вдарився об рамку — ok: false.
export function execute(state, command, width, height) {
  switch (command.type) {
    case 'turn':
      return { ok: true, state: { ...state, dir: (state.dir + 1) % 4 } };
    case 'color':
      return { ok: true, state: { ...state, color: command.color } };
    case 'step':
    case 'jump': {
      const [dx, dy] = DIRECTIONS[state.dir];
      const x = state.x + dx;
      const y = state.y + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) return { ok: false, state };
      let { cells } = state;
      // Крок і стрибок рухають на одну клітинку, але фарбує лише крок —
      // ту клітинку, з якої кролик іде.
      if (command.type === 'step' && state.color !== 'none') {
        cells = cells.slice();
        cells[state.y * width + state.x] = state.color;
      }
      return { ok: true, state: { ...state, x, y, cells } };
    }
    default:
      throw new Error(`Невідома команда: ${command.type}`);
  }
}

export function run(program, width, height) {
  let state = initialState(width, height);
  const frames = [];
  for (let index = 0; index < program.length; index++) {
    const result = execute(state, program[index], width, height);
    state = result.state;
    frames.push({ index, command: program[index], ok: result.ok, state });
    if (!result.ok) return { frames, final: state, errorIndex: index };
  }
  return { frames, final: state, errorIndex: null };
}

export function compare(cells, target) {
  let missing = 0;
  let extra = 0;
  let wrong = 0;
  target.forEach((color, i) => {
    if (color === cells[i]) return;
    if (!cells[i]) missing++;
    else if (!color) extra++;
    else wrong++;
  });
  return { match: missing + extra + wrong === 0, missing, extra, wrong };
}

export function countStars(length, reference) {
  if (length <= reference) return 3;
  if (length <= Math.ceil(reference * 1.3)) return 2;
  return 1;
}

// Компактний запис алгоритму: "R s3 t s" — червоний, три кроки, поворот, крок.
const MOVES = { s: 'step', t: 'turn', j: 'jump' };

export function parseProgram(text) {
  const program = [];
  for (const token of String(text).split(/\s+/).filter(Boolean)) {
    const match = /^([a-zA-Z])(\d*)$/.exec(token);
    if (!match) throw new Error(`Незрозумілий запис: ${token}`);
    const [, letter, count] = match;
    const color = COLORS.find((c) => c.code === letter);
    const type = MOVES[letter];
    if (!color && !type) throw new Error(`Незрозумілий запис: ${token}`);
    for (let i = 0; i < Number(count || 1); i++) {
      program.push(color ? { type: 'color', color: color.id } : { type });
    }
  }
  return program;
}

export function serializeProgram(program) {
  return program
    .map((command) => {
      if (command.type === 'color') return COLORS.find((c) => c.id === command.color).code;
      return command.type[0];
    })
    .join(' ');
}
