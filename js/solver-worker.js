// Пошук алгоритму у фоновому потоці, щоб сторінка не «зависала» на телефоні.
import { solve } from './solver.js';

self.addEventListener('message', ({ data }) => {
  const { id, width, height, cells } = data;
  self.postMessage({ id, length: solve(width, height, cells).length });
});
