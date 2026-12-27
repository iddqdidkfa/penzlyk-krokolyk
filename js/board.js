// Полотно з клітинок і кролик на ньому.
import { COLORS, DIRECTIONS, initialState } from './engine.js';
import { RABBIT } from './art.js';

const hexOf = (color) => COLORS.find((c) => c.id === color)?.hex ?? null;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createBoard(root, area) {
  let width = 1;
  let height = 1;
  let cells = [];
  let rabbit;
  let body;
  let arrow;
  let angle = 0;
  let state;

  function fit() {
    const frame = 20; // дві рамки по 10 px
    const w = area.clientWidth - frame - 8;
    const h = area.clientHeight - frame - 8;
    if (w <= 0 || h <= 0) return;
    const size = Math.max(12, Math.min(96, Math.floor(Math.min(w / width, h / height))));
    root.style.setProperty('--cell', `${size}px`);
  }
  new ResizeObserver(fit).observe(area);

  function setup(newWidth, newHeight) {
    width = newWidth;
    height = newHeight;
    root.textContent = '';
    root.setAttribute('role', 'img');
    root.setAttribute('aria-label', `Полотно ${width} на ${height} клітинок`);

    const grid = document.createElement('div');
    grid.className = 'cells';
    grid.style.gridTemplateColumns = `repeat(${width}, var(--cell))`;
    cells = Array.from({ length: width * height }, (_, i) => {
      const cell = document.createElement('div');
      cell.className = i === 0 ? 'cell start' : 'cell';
      grid.append(cell);
      return cell;
    });

    rabbit = document.createElement('div');
    rabbit.className = 'rabbit';
    rabbit.innerHTML = `<div class="rabbit-arrow"></div><div class="rabbit-body">${RABBIT}</div>`;
    [arrow, body] = rabbit.children;

    root.append(grid, rabbit);
    fit();
    reset();
  }

  function place() {
    rabbit.style.transform = `translate(${state.x * 100}%, ${state.y * 100}%)`;
    arrow.style.transform = `rotate(${angle}deg)`;
    rabbit.style.setProperty('--brush', hexOf(state.color) ?? '#d9d2c5');
  }

  function paint() {
    state.cells.forEach((color, i) => {
      const cell = cells[i];
      cell.classList.toggle('painted', Boolean(color));
      if (color) cell.style.setProperty('--paint', hexOf(color));
    });
  }

  function reset() {
    if (!rabbit) return; // полотно ще не створене
    state = initialState(width, height);
    angle = 0;
    // Повертаємо на старт миттєво, без «поїздки» через усе полотно.
    rabbit.style.setProperty('--move', '0s');
    body.getAnimations().forEach((a) => a.cancel());
    paint();
    place();
    void rabbit.offsetWidth;
    rabbit.classList.add('idle');
  }

  function animate(keyframes, duration) {
    if (!reducedMotion()) body.animate(keyframes, { duration, easing: 'ease-in-out' });
  }

  // Показує один кадр виконання.
  function show(frame, duration) {
    const { command, ok } = frame;
    rabbit.classList.remove('idle');
    rabbit.style.setProperty('--move', `${duration * 0.8}ms`);
    if (!ok) {
      const [dx, dy] = DIRECTIONS[state.dir];
      animate([
        { transform: 'none' },
        { transform: `translate(${dx * 35}%, ${dy * 35}%) scale(1.15, .85)` },
        { transform: `translate(${-dx * 10}%, ${-dy * 10}%) rotate(-18deg)` },
        { transform: 'rotate(12deg)' },
        { transform: 'none' },
      ], 600);
      return;
    }
    if (command.type === 'turn') angle += 90;
    state = frame.state;
    paint();
    place();
    if (command.type === 'jump') {
      animate([{ transform: 'none' }, { transform: 'translateY(-70%) scale(1.25)' }, { transform: 'none' }], duration * 0.8);
    } else if (command.type === 'step') {
      animate([{ transform: 'none' }, { transform: 'translateY(-14%)' }, { transform: 'none' }], duration * 0.8);
    } else if (command.type === 'color') {
      animate([{ transform: 'none' }, { transform: 'scale(1.2) rotate(8deg)' }, { transform: 'none' }], duration * 0.8);
    }
  }

  function cheer() {
    animate([
      { transform: 'none' },
      { transform: 'translateY(-50%) rotate(-15deg)' },
      { transform: 'none' },
      { transform: 'translateY(-35%) rotate(15deg)' },
      { transform: 'none' },
    ], 900);
  }

  // Показує зразок на самому полотні замість намальованого.
  function preview(target) {
    root.classList.toggle('preview', Boolean(target));
    cells.forEach((cell, i) => {
      const color = target?.[i];
      cell.classList.toggle('sample', Boolean(color));
      if (color) cell.style.setProperty('--sample', hexOf(color));
    });
  }

  return { setup, reset, show, cheer, preview };
}

// Маленька картинка зразка.
export function miniature(width, height, colors) {
  const rects = colors
    .map((color, i) => `<rect x="${(i % width) + 0.04}" y="${Math.floor(i / width) + 0.04}" width=".92" height=".92" rx=".18" fill="${hexOf(color) ?? '#fff8e7'}"${color === 'white' ? ' stroke="#8a5228" stroke-width=".1"' : ''}/>`)
    .join('');
  return `<svg viewBox="-.15 -.15 ${width + 0.3} ${height + 0.3}" aria-hidden="true">
    <rect x="-.15" y="-.15" width="${width + 0.3}" height="${height + 0.3}" rx=".25" fill="#8a5228"/>${rects}</svg>`;
}
