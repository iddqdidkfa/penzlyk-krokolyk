// Сторінка «Нове завдання»: намалювати зразок, задати обмеження, поділитися.
import { COLORS } from './engine.js';
import { paintPot } from './art.js';
import { MAX_BLOCKS } from './program.js';
import { MAX_RUNS, decodeTask, encodeTask } from './task.js';
import { MAX_SIZE, MIN_SIZE, data, save } from './storage.js';

const DEFAULT_RUNS = 5;
const $ = (selector) => document.querySelector(selector);
const hexOf = (color) => COLORS.find((c) => c.id === color)?.hex;

// Межі для кількості блоків: щонайменше стільки, скільки потрібно на малюнок,
// щонайбільше — клітинок × 4: на кожну колір, повороти та крок або стрибок.
export function blockRange(width, height, minimum) {
  return { min: minimum, max: Math.min(MAX_BLOCKS, Math.max(width * height * 4, minimum)) };
}

export function createCreator() {
  const grid = $('#create-board');
  const area = $('#create-area');
  let width = 6;
  let height = 6;
  let cells = [];
  let color = 'red'; // null — гумка
  let runs = DEFAULT_RUNS; // 0 — без обмеження
  let blocks = 0; // 0 — ще не вибрано
  let minimum = null; // null — рахується
  let squares = [];
  let painting = null; // остання точка пальця, поки малюємо
  let timer;
  let worker;
  let request = 0;

  // ───── Полотно ─────

  function fit() {
    const w = area.clientWidth - 28;
    const h = area.clientHeight - 28;
    if (w <= 0 || h <= 0) return;
    const size = Math.max(12, Math.min(72, Math.floor(Math.min(w / width, h / height))));
    grid.style.setProperty('--cell', `${size}px`);
  }
  new ResizeObserver(fit).observe(area);

  function build() {
    const list = document.createElement('div');
    list.className = 'cells';
    list.style.gridTemplateColumns = `repeat(${width}, var(--cell))`;
    squares = cells.map((_, i) => {
      const square = document.createElement('button');
      square.type = 'button';
      square.className = 'cell';
      square.dataset.index = i;
      list.append(square);
      return square;
    });
    grid.replaceChildren(list);
    squares.forEach((_, i) => show(i));
    $('#create-width').textContent = width;
    $('#create-height').textContent = height;
    fit();
  }

  function show(i) {
    const value = cells[i];
    squares[i].classList.toggle('painted', Boolean(value));
    if (value) squares[i].style.setProperty('--paint', hexOf(value));
    const name = COLORS.find((c) => c.id === value)?.name ?? 'порожня';
    squares[i].setAttribute('aria-label', `Рядок ${Math.floor(i / width) + 1}, стовпчик ${(i % width) + 1}: ${name}`);
  }

  function paint(i) {
    if (cells[i] === color) return;
    cells[i] = color;
    show(i);
    changed();
  }

  const squareAt = (x, y) => document.elementFromPoint(x, y)?.closest('#create-board .cell');

  grid.addEventListener('pointerdown', (event) => {
    const square = event.target.closest('.cell');
    if (!square || event.button !== 0) return;
    painting = { x: event.clientX, y: event.clientY };
    // Без цього палець «прилипає» до першої клітинки.
    square.releasePointerCapture?.(event.pointerId);
    paint(Number(square.dataset.index));
  });
  window.addEventListener('pointermove', (event) => {
    if (!painting) return;
    // Швидкий рух дає рідкі події, тому фарбуємо всі клітинки між двома точками.
    const dx = event.clientX - painting.x;
    const dy = event.clientY - painting.y;
    const steps = Math.ceil(Math.hypot(dx, dy) / 4) || 1;
    for (let i = 1; i <= steps; i++) {
      const square = squareAt(painting.x + (dx * i) / steps, painting.y + (dy * i) / steps);
      if (square) paint(Number(square.dataset.index));
    }
    painting = { x: event.clientX, y: event.clientY };
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, () => {
      painting = null;
    });
  }
  // Клавіатура: Enter або пробіл на клітинці.
  grid.addEventListener('click', (event) => {
    if (event.detail === 0 && event.target.dataset.index) paint(Number(event.target.dataset.index));
  });

  // ───── Палітра ─────

  function pickColor(value) {
    color = value;
    $('#create-colors').querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.color === (value ?? '')));
    });
  }

  $('#create-colors').append(...[...COLORS, { id: null, name: 'гумка' }].map((c) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.dataset.color = c.id ?? '';
    button.innerHTML = c.id ? paintPot(c.id) : '🧽';
    button.title = c.name;
    button.setAttribute('aria-label', c.name);
    button.addEventListener('click', () => pickColor(c.id));
    return button;
  }));

  // ───── Обмеження та посилання ─────

  const painted = () => cells.some(Boolean);

  // Малюнок змінився — мінімум треба порахувати заново.
  function changed() {
    minimum = null;
    request++;
    clearTimeout(timer);
    render();
    if (painted()) timer = setTimeout(count, 350);
  }

  function count() {
    const id = request;
    if (!worker) {
      worker = new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
      worker.addEventListener('message', ({ data: reply }) => {
        if (reply.id !== request) return; // малюнок уже інший
        minimum = reply.length;
        render();
      });
      worker.addEventListener('error', () => {
        worker = null;
        status('Не вдалося порахувати мінімум. Перезавантаж сторінку.');
      });
    }
    worker.postMessage({ id, width, height, cells });
  }

  function status(text) {
    $('#create-status').textContent = text;
  }

  function code() {
    return encodeTask({ width, height, cells, maxRuns: runs, maxBlocks: blocks });
  }

  const link = () => `${location.origin}${location.pathname}?task=${code()}`;

  function render() {
    const ready = painted() && minimum !== null && minimum <= MAX_BLOCKS;
    const slider = $('#create-blocks');
    slider.disabled = !ready;
    $('#create-share').disabled = !ready;
    $('#create-try').disabled = !ready;
    $('#create-runs').textContent = runs || '∞';
    $('#create-link').hidden = true;
    status('');

    if (!painted()) {
      $('#create-blocks-value').textContent = '—';
      $('#create-range').textContent = 'Намалюй щось на полотні.';
    } else if (minimum === null) {
      $('#create-blocks-value').textContent = '…';
      $('#create-range').textContent = 'Кролик рахує найкоротший алгоритм…';
    } else if (!ready) {
      $('#create-blocks-value').textContent = '—';
      $('#create-range').textContent = `Малюнок потребує ${minimum} блоків — це забагато. Спрости його.`;
    } else {
      const { min, max } = blockRange(width, height, minimum);
      // Типово даємо запас у чверть понад мінімум.
      blocks = Math.min(max, Math.max(min, blocks || Math.ceil(min * 1.25)));
      slider.min = min;
      slider.max = max;
      slider.value = blocks;
      slider.disabled = min === max;
      $('#create-blocks-value').textContent = blocks;
      $('#create-range').textContent = `Від ${min} (найкоротший, який знайшов кролик) до ${max}.`;
    }
    keep();
  }

  // Чернетка переживає перезавантаження сторінки.
  function keep() {
    data.draft = { code: encodeTask({ width, height, cells }), runs, blocks };
    save();
  }

  function restore() {
    const draft = data.draft ?? {};
    const saved = draft.code ? decodeTask(draft.code) : null;
    width = saved?.width ?? 6;
    height = saved?.height ?? 6;
    cells = saved?.cells ?? new Array(width * height).fill(null);
    runs = Number.isInteger(draft.runs) && draft.runs >= 0 && draft.runs <= MAX_RUNS ? draft.runs : DEFAULT_RUNS;
    blocks = Number.isInteger(draft.blocks) && draft.blocks > 0 ? draft.blocks : 0;
  }

  function resize(dimension, delta) {
    const next = { width, height };
    next[dimension] += delta;
    if (next[dimension] < MIN_SIZE || next[dimension] > MAX_SIZE) return;
    // Намальоване лишається на своїх місцях.
    cells = Array.from({ length: next.width * next.height }, (_, i) => {
      const x = i % next.width;
      const y = Math.floor(i / next.width);
      return x < width && y < height ? cells[y * width + x] : null;
    });
    ({ width, height } = next);
    blocks = 0;
    build();
    changed();
  }

  document.querySelectorAll('#screen-create [data-size]').forEach((stepper) => {
    stepper.addEventListener('click', (event) => {
      const button = event.target.closest('[data-delta]');
      if (button) resize(stepper.dataset.size, Number(button.dataset.delta));
    });
  });

  $('#create-clear').addEventListener('click', () => {
    if (!painted()) return;
    cells.fill(null);
    blocks = 0;
    build();
    changed();
  });

  $('#create-runs-box').addEventListener('click', (event) => {
    const delta = Number(event.target.closest('[data-delta]')?.dataset.delta);
    if (!delta) return;
    runs = Math.max(0, Math.min(MAX_RUNS, runs + delta));
    render();
  });

  $('#create-blocks').addEventListener('input', (event) => {
    blocks = Number(event.target.value);
    render();
  });

  function reveal(text) {
    const field = $('#create-link');
    field.value = link();
    field.hidden = false;
    field.select();
    status(text);
  }

  $('#create-share').addEventListener('click', async () => {
    const url = link();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Пензлик-Кроколик', text: 'Спробуй повторити мій малюнок!', url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      reveal('Посилання скопійовано! Надішли його другові.');
    } catch {
      reveal('Скопіюй посилання з поля й надішли другові.');
    }
  });

  // Повне перезавантаження: завдання читається з адреси під час запуску гри.
  $('#create-try').addEventListener('click', () => location.assign(`${link()}#task`));

  return {
    open() {
      restore();
      build();
      pickColor(color);
      changed();
    },
  };
}
