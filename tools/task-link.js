// Додає до посилання із завданням обмеження на кількість запусків і блоків.
//   node tools/task-link.js <посилання або код> <запусків> <блоків>
// 0 означає «без обмеження».
import { decodeTask, encodeTask } from '../js/task.js';

const SITE = 'https://iddqdidkfa.github.io/penzlyk-krokolyk/';

const [source, runs = '0', blocks = '0'] = process.argv.slice(2);
if (!source) {
  console.error('Використання: node tools/task-link.js <посилання або код> <запусків> <блоків>');
  process.exit(1);
}
const code = source.includes('task=') ? new URL(source, SITE).searchParams.get('task') : source;
const task = decodeTask(code);
if (!task) {
  console.error('Код завдання пошкоджений.');
  process.exit(1);
}
const maxRuns = Number(runs);
const maxBlocks = Number(blocks);
const link = encodeTask({ width: task.width, height: task.height, cells: task.cells, maxRuns, maxBlocks });
const painted = task.cells.filter(Boolean).length;
if (maxBlocks && maxBlocks <= painted) {
  console.warn(`Увага: зафарбувати треба ${painted} клітинок, тож ${maxBlocks} блоків замало.`);
}
console.log(`${SITE}?task=${link}`);
