// Шукає якомога коротший алгоритм, що малює заданий малюнок.
//
// Стрибок нічого не фарбує, тож дорога між клітинками не залежить від того, що
// вже намальовано. Лишається вибрати порядок клітинок і напрямок, у якому
// кролик залишає кожну з них. Для малих малюнків (до EXACT_LIMIT клітинок)
// перебір точний; для більших — добрий, але не гарантовано найкращий.
import { DIRECTIONS } from './engine.js';

export const EXACT_LIMIT = 13;
const WINDOW = 36;

// Відстані між позами «клітинка + напрямок», якщо ходити стрибками та поворотами.
function navigation(width, height) {
  const size = width * height * 4;
  const forward = new Int32Array(size).fill(-1);
  const turn = new Int32Array(size);
  for (let p = 0; p < size; p++) {
    const cell = p >> 2;
    const d = p & 3;
    const x = (cell % width) + DIRECTIONS[d][0];
    const y = Math.floor(cell / width) + DIRECTIONS[d][1];
    if (x >= 0 && y >= 0 && x < width && y < height) forward[p] = (y * width + x) * 4 + d;
    turn[p] = cell * 4 + ((d + 1) & 3);
  }
  const dist = new Int16Array(size * size).fill(30000);
  const queue = new Int32Array(size);
  for (let from = 0; from < size; from++) {
    const base = from * size;
    dist[base + from] = 0;
    queue[0] = from;
    for (let head = 0, tail = 1; head < tail; head++) {
      const p = queue[head];
      for (const next of [forward[p], turn[p]]) {
        if (next < 0 || dist[base + next] !== 30000) continue;
        dist[base + next] = dist[base + p] + 1;
        queue[tail++] = next;
      }
    }
  }
  return { size, forward, turn, dist };
}

export function solve(width, height, cells) {
  const nav = navigation(width, height);
  const targets = cells.flatMap((color, i) => (color ? [i] : []));
  if (!targets.length) return [];
  const n = targets.length;

  // Варіант — це клітинка + напрямок кроку з неї: pose[node * 4 + d].
  const after = new Int32Array(n * 4).fill(-1);
  targets.forEach((cell, node) => {
    for (let d = 0; d < 4; d++) after[node * 4 + d] = nav.forward[cell * 4 + d];
  });
  const pose = (node, d) => targets[node] * 4 + d;
  const recolor = (a, b) => (cells[targets[a]] === cells[targets[b]] ? 0 : 1);
  const startCost = (node, d) => (after[node * 4 + d] < 0 ? Infinity : nav.dist[pose(node, d)] + 2);
  const link = (a, da, b, db) => {
    const from = after[a * 4 + da];
    if (from < 0 || after[b * 4 + db] < 0) return Infinity;
    return nav.dist[from * nav.size + pose(b, db)] + recolor(a, b) + 1;
  };

  const route = n <= EXACT_LIMIT ? exactOrder(n, startCost, link) : improve(bestStart(), startCost, link);
  return compile(route);

  // ───── Початкові порядки для великих малюнків ─────
  function bestStart() {
    const nodeAt = new Map(targets.map((cell, node) => [cell, node]));
    const snake = (outer, inner, at) => {
      const order = [];
      for (let i = 0; i < outer; i++) {
        for (let k = 0; k < inner; k++) {
          const cell = at(i, i % 2 ? inner - 1 - k : k);
          if (nodeAt.has(cell)) order.push(nodeAt.get(cell));
        }
      }
      return order;
    };
    const rows = snake(height, width, (y, x) => y * width + x);
    const columns = snake(width, height, (x, y) => y * width + x);
    const byColor = (order) => {
      const groups = new Map();
      for (const node of order) {
        const color = cells[targets[node]];
        if (!groups.has(color)) groups.set(color, []);
        groups.get(color).push(node);
      }
      // Кожну другу групу проходимо у зворотному напрямку, щоб не вертатися.
      return [...groups.values()].flatMap((group, i) => (i % 2 ? group.reverse() : group));
    };
    const candidates = [rows, columns, byColor(rows), byColor(columns), greedy()];
    return candidates.reduce((best, order) => (orderCost(order) < orderCost(best) ? order : best));
  }

  function greedy() {
    const left = new Set(targets.keys());
    const order = [];
    let costs = null;
    let last = -1;
    while (left.size) {
      let best = null;
      for (const node of left) {
        const next = [0, 1, 2, 3].map((d) => (last < 0
          ? startCost(node, d)
          : Math.min(...[0, 1, 2, 3].map((e) => costs[e] + link(last, e, node, d)))));
        const value = Math.min(...next);
        if (!best || value < best.value) best = { node, next, value };
      }
      left.delete(best.node);
      order.push(best.node);
      costs = best.next;
      last = best.node;
    }
    return order;
  }

  function orderCost(order) {
    return Math.min(...directions(order, startCost, link).last);
  }

  // ───── Перетворення порядку на блоки ─────
  function compile(order) {
    const { back, last } = directions(order, startCost, link);
    const dirs = new Array(order.length);
    let d = last.indexOf(Math.min(...last));
    for (let i = order.length - 1; i >= 0; i--) {
      dirs[i] = d;
      d = back[i][d];
    }
    const program = [];
    let at = 0;
    let color = null;
    order.forEach((node, i) => {
      const goal = pose(node, dirs[i]);
      while (at !== goal) {
        const jump = nav.forward[at];
        const useJump = jump >= 0 && nav.dist[jump * nav.size + goal] === nav.dist[at * nav.size + goal] - 1;
        program.push({ type: useJump ? 'jump' : 'turn' });
        at = useJump ? jump : nav.turn[at];
      }
      if (cells[targets[node]] !== color) {
        color = cells[targets[node]];
        program.push({ type: 'color', color });
      }
      program.push({ type: 'step' });
      at = nav.forward[at];
    });
    return program;
  }
}

// Найкращі напрямки для заданого порядку клітинок.
function directions(order, startCost, link) {
  let costs = [0, 1, 2, 3].map((d) => startCost(order[0], d));
  const back = [[0, 0, 0, 0]];
  for (let i = 1; i < order.length; i++) {
    const from = [0, 0, 0, 0];
    costs = [0, 1, 2, 3].map((d) => {
      let best = Infinity;
      for (let e = 0; e < 4; e++) {
        const value = costs[e] + link(order[i - 1], e, order[i], d);
        if (value < best) {
          best = value;
          from[d] = e;
        }
      }
      return best;
    });
    back.push(from);
  }
  return { back, last: costs };
}

// Точний перебір: стан — пройдена множина, остання клітинка та напрямок.
function exactOrder(n, startCost, link) {
  const states = (1 << n) * n * 4;
  const cost = new Float64Array(states).fill(Infinity);
  const from = new Int32Array(states).fill(-1);
  const id = (mask, node, d) => (mask * n + node) * 4 + d;
  for (let node = 0; node < n; node++) {
    for (let d = 0; d < 4; d++) cost[id(1 << node, node, d)] = startCost(node, d);
  }
  for (let mask = 1; mask < 1 << n; mask++) {
    for (let a = 0; a < n; a++) {
      if (!(mask & (1 << a))) continue;
      for (let da = 0; da < 4; da++) {
        const here = id(mask, a, da);
        if (cost[here] === Infinity) continue;
        for (let b = 0; b < n; b++) {
          if (mask & (1 << b)) continue;
          for (let db = 0; db < 4; db++) {
            const there = id(mask | (1 << b), b, db);
            const value = cost[here] + link(a, da, b, db);
            if (value < cost[there]) {
              cost[there] = value;
              from[there] = here;
            }
          }
        }
      }
    }
  }
  let end = -1;
  for (let i = id((1 << n) - 1, 0, 0); i < states; i++) {
    if (end < 0 || cost[i] < cost[end]) end = i;
  }
  const order = [];
  for (let state = end; state >= 0; state = from[state]) order.push(Math.floor(state / 4) % n);
  return order.reverse();
}

// Локальне покращення: переставляємо й розвертаємо короткі шматки маршруту.
function improve(start, startCost, link) {
  let order = start.slice();
  const n = order.length;
  let prefix;
  let suffix;

  function measure() {
    prefix = [[0, 1, 2, 3].map((d) => startCost(order[0], d))];
    for (let i = 1; i < n; i++) prefix.push(extend(prefix[i - 1], order[i - 1], order[i]));
    suffix = new Array(n);
    suffix[n - 1] = [0, 0, 0, 0];
    for (let i = n - 2; i >= 0; i--) {
      suffix[i] = [0, 1, 2, 3].map((d) => Math.min(
        ...[0, 1, 2, 3].map((e) => link(order[i], d, order[i + 1], e) + suffix[i + 1][e]),
      ));
    }
    return Math.min(...prefix[n - 1]);
  }

  function extend(costs, a, b) {
    const next = [Infinity, Infinity, Infinity, Infinity];
    for (let db = 0; db < 4; db++) {
      for (let da = 0; da < 4; da++) {
        const value = costs[da] + link(a, da, b, db);
        if (value < next[db]) next[db] = value;
      }
    }
    return next;
  }

  // Вартість маршруту, у якому відрізок [from, to] замінено на middle.
  function withSegment(from, to, middle) {
    let costs = from ? prefix[from - 1] : null;
    let previous = from ? order[from - 1] : -1;
    for (const node of middle) {
      costs = costs ? extend(costs, previous, node) : [0, 1, 2, 3].map((d) => startCost(node, d));
      previous = node;
    }
    if (to === n - 1) return Math.min(...costs);
    costs = extend(costs, previous, order[to + 1]);
    let best = Infinity;
    for (let d = 0; d < 4; d++) best = Math.min(best, costs[d] + suffix[to + 1][d]);
    return best;
  }

  let total = measure();
  function attempt(from, to, middle) {
    if (withSegment(from, to, middle) >= total) return false;
    order.splice(from, middle.length, ...middle);
    total = measure();
    return true;
  }

  for (let pass = 0, changed = true; changed && pass < 6; pass++) {
    changed = false;
    for (let i = 0; i < n; i++) {
      // Розворот відрізка.
      for (let j = i + 1; j < Math.min(n, i + WINDOW); j++) {
        if (attempt(i, j, order.slice(i, j + 1).reverse())) changed = true;
      }
      // Перенесення шматка з 1–3 клітинок в інше місце.
      for (let length = 1; length <= 3 && i + length <= n; length++) {
        for (let j = Math.max(0, i - WINDOW); j <= Math.min(n - length, i + WINDOW); j++) {
          if (j === i) continue;
          const piece = order.slice(i, i + length);
          const lo = Math.min(i, j);
          const hi = Math.max(i, j) + length - 1;
          const rest = order.slice(lo, hi + 1);
          rest.splice(i - lo, length);
          rest.splice(j - lo, 0, ...piece);
          if (attempt(lo, hi, rest)) changed = true;
        }
      }
    }
  }
  return order;
}
