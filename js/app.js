import { COLORS, compare, countStars, execute, initialState, run } from './engine.js';
import { LEVELS } from './levels.js';
import { RABBIT, blockIcon, blockTitle } from './art.js';
import { createBoard, miniature } from './board.js';
import { decodeTask, encodeTask } from './task.js';
import { createEditor } from './editor.js';
import { createCreator } from './creator.js';
import { joke } from './jokes.js';
import { play, setSound } from './sound.js';
import { confetti } from './confetti.js';
import { MAX_SIZE, MIN_SIZE, data, loadProgram, save, saveProgram } from './storage.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const SPEEDS = { slow: 560, fast: 190 };
const IDLE_DELAY = 35000;

// Завдання з посилання ?task=… поводиться як окремий рівень без зірок.
const taskParam = new URLSearchParams(location.search).get('task');
const decoded = taskParam === null ? null : decodeTask(taskParam);
const sharedTask = decoded && {
  id: 'task',
  custom: true,
  title: 'Завдання',
  width: decoded.width,
  height: decoded.height,
  target: decoded.cells,
  maxRuns: decoded.maxRuns,
  maxBlocks: decoded.maxBlocks,
  hint: 'Повтори малюнок! 👁️ ховає й показує зразок.',
  key: `task:${encodeTask(decoded)}`,
};

// level — поточний рівень, завдання з посилання або null у вільній майстерні.
let level = null;
let size = { width: 6, height: 6 };
let key = 'free';
let playback = null; // { frames, errorIndex, next, timer }
let idleTimer;
let hideTimer;
let lastMessage = ['', ''];

const board = createBoard($('#board'), $('#board-area'));
const creator = createCreator();
const editor = createEditor({
  list: $('#program'),
  tools: $('#block-tools'),
  trash: $('#trash'),
  onChange(program) {
    saveProgram(key, program);
    stop();
    refreshButtons();
  },
});

// ───── Репліки ─────

// Репліка спливає поверх сцени й зникає сама, щоб не забирати місце в полотна.
function say(text, mood = '') {
  lastMessage = [text, mood];
  const bubble = $('#speech');
  bubble.textContent = text;
  bubble.className = `bubble ${mood}`;
  $('#speech-box').hidden = false;
  void bubble.offsetWidth;
  bubble.classList.add('pop');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hush, Math.min(10000, 3000 + text.length * 50));
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!playback && !$('#screen-game').hidden) say(joke('idle'));
  }, IDLE_DELAY);
}

function hush() {
  clearTimeout(hideTimer);
  $('#speech-box').hidden = true;
}

// ───── Зразок і розмір полотна ─────

function showSample(on) {
  board.preview(on && level ? level.target : null);
  $('#btn-sample').setAttribute('aria-pressed', String(on));
}

function showSizes(on) {
  $('#free-tools').hidden = !on;
  $('#btn-size').setAttribute('aria-expanded', String(on));
}

// ───── Обмеження завдання ─────

// Скільки запусків лишилося; Infinity, якщо обмеження немає.
function runsLeft() {
  if (!level?.maxRuns) return Infinity;
  return Math.max(0, level.maxRuns - (Number(data.runs[level.key]) || 0));
}

function useRun() {
  if (!level?.maxRuns) return;
  data.runs[level.key] = (Number(data.runs[level.key]) || 0) + 1;
  save();
}

const NO_RUNS = 'Запуски скінчилися! Кролик пішов обідати. Натисни «Спочатку».';
const lastRunNote = () => (runsLeft() ? '' : ' Це був останній запуск.');

function limitsHint() {
  const rules = [];
  if (level.maxRuns) rules.push(`запусків — ${level.maxRuns} (👣 теж запуск)`);
  if (level.maxBlocks) rules.push(`блоків — не більше ${level.maxBlocks}`);
  return rules.length ? ` Умови: ${rules.join(', ')}.` : '';
}

// ───── Виконання алгоритму ─────

function refreshButtons() {
  const running = Boolean(playback?.auto);
  $('#screen-game').classList.toggle('running', running);
  const noRuns = runsLeft() === 0;
  // Коли запуски скінчилися, та сама кнопка пропонує почати завдання заново.
  const runLabel = noRuns ? '🔄 Спочатку' : level?.maxRuns ? `▶ Запуск (${runsLeft()})` : '▶ Запуск';
  $('#btn-run').textContent = running ? '⏹ Стоп' : runLabel;
  $('#btn-run').classList.toggle('red', running);
  $('#btn-run').classList.toggle('green', !running);
  // Почате покрокове виконання можна довести до кінця.
  $('#btn-step').disabled = running || (noRuns && !playback);
  $('#btn-undo').disabled = !editor.canUndo;
  $('#btn-clear').disabled = !editor.program.length;
  const count = editor.program.length;
  $('#block-count').textContent = level?.maxBlocks ? `${count} / ${level.maxBlocks}` : count;
}

// Скасовує виконання та повертає полотно до первинного вигляду.
function stop() {
  clearTimeout(playback?.timer);
  playback = null;
  editor.lock(false);
  editor.mark(null);
  board.reset();
}

function prepare(auto) {
  stop();
  if (!editor.program.length) {
    say(joke('empty'));
    return false;
  }
  if (runsLeft() === 0) {
    say(NO_RUNS, 'oops');
    return false;
  }
  useRun();
  // Під час виконання нічого не повинно затуляти полотно.
  showSample(false);
  showSizes(false);
  hush();
  playback = { ...run(editor.program, size.width, size.height), next: 0, auto };
  return true;
}

function advance() {
  const frame = playback.frames[playback.next++];
  const duration = data.fast ? SPEEDS.fast : SPEEDS.slow;
  editor.mark(frame.index, frame.ok ? 'current' : 'error');
  board.show(frame, duration);
  play(frame.ok ? frame.command.type : 'bump');

  if (!frame.ok) finish(false);
  else if (playback.next === playback.frames.length) {
    if (playback.auto) playback.timer = setTimeout(() => finish(true), duration);
    else finish(true);
  } else if (playback.auto) {
    playback.timer = setTimeout(advance, duration);
  }
}

// Кадри лишаються на екрані; наступний запуск почне все спочатку.
function finish(ok) {
  const { final, errorIndex } = playback;
  playback = null;
  editor.lock(false);
  if (ok) editor.mark(null);
  else editor.mark(errorIndex, 'error');
  refreshButtons();

  if (!ok) {
    say(`${joke('bump')} (блок №${errorIndex + 1})${lastRunNote()}`, 'oops');
    return;
  }
  if (!level) {
    board.cheer();
    say(joke('freeDone'));
    play('win');
    return;
  }

  const result = compare(final.cells, level.target);
  if (result.match) win();
  else {
    play('miss');
    say(joke(result.wrong ? 'wrong' : result.extra ? 'extra' : 'miss') + lastRunNote(), 'oops');
  }
}

function runAll() {
  if (playback?.auto) {
    stop();
    refreshButtons();
    say('Стоп-машина! Полотно знову чисте.');
    return;
  }
  if (runsLeft() === 0) {
    const dialog = $('#dialog-restart');
    dialog.returnValue = '';
    dialog.showModal();
    return;
  }
  if (!prepare(true)) return;
  editor.lock(true);
  refreshButtons();
  playback.timer = setTimeout(advance, 250);
}

function runStep() {
  if (playback?.auto) return;
  if (!playback && !prepare(false)) return;
  advance();
}

function win() {
  const stars = level.custom ? null : countStars(editor.program.length, level.par);
  if (stars) {
    data.stars[level.id] = Math.max(data.stars[level.id] ?? 0, stars);
    save();
  }
  board.cheer();
  play('win');
  const text = joke('win');
  say(text);

  $('#win-stars').hidden = !stars;
  if (stars) {
    $('#win-stars').innerHTML = starsMarkup(stars);
    $('#win-stars').setAttribute('aria-label', `Зірок: ${stars} з 3`);
  }
  const count = `${text} Блоків: ${editor.program.length}`;
  if (!stars) $('#win-text').textContent = `${count}.`;
  else if (stars === 3) $('#win-text').textContent = `${count} — економно!`;
  else $('#win-text').textContent = `${count}. Три зірки — якщо вкластися в ${level.par}.`;
  if (level.custom) $('#btn-next').textContent = '🗺️ До пригод';
  else $('#btn-next').textContent = level.id < LEVELS.length ? 'Далі ▶' : '🏆 До карти';

  const solved = level.id;
  setTimeout(() => {
    if (level?.id !== solved || $('#screen-game').hidden) return;
    const dialog = $('#dialog-win');
    dialog.returnValue = '';
    dialog.append($('#confetti'));
    dialog.showModal();
    confetti($('#confetti'));
  }, 900);
}

// ───── Екрани ─────

const starsMarkup = (count) => '★'.repeat(count) + `<i>${'★'.repeat(3 - count)}</i>`;
const isOpen = (id) => id === 1 || Boolean(data.stars[id - 1]) || Boolean(data.stars[id]);

function showScreen(name) {
  $$('.screen').forEach((el) => {
    el.hidden = el.id !== `screen-${name}`;
  });
}

function showLevels() {
  const total = LEVELS.reduce((sum, l) => sum + (data.stars[l.id] ?? 0), 0);
  $('#total-stars').textContent = `⭐ ${total} / ${LEVELS.length * 3}`;
  $('#level-grid').replaceChildren(...LEVELS.map((l) => {
    const open = isOpen(l.id);
    const item = document.createElement('li');
    const card = document.createElement(open ? 'a' : 'button');
    card.className = `btn level-card ${data.stars[l.id] ? 'yellow' : ''}`;
    if (open) card.href = `#level/${l.id}`;
    else {
      card.type = 'button';
      card.disabled = true;
    }
    // Замкнені рівні не показують малюнок — хай буде сюрприз.
    card.innerHTML = `
      <span>${l.id}. ${open ? l.title : 'Секрет'}</span>
      <span class="mini">${open ? miniature(l.width, l.height, l.target) : '<span style="font-size:2rem">🔒</span>'}</span>
      <span class="stars" aria-label="Зірок: ${data.stars[l.id] ?? 0} з 3">${starsMarkup(data.stars[l.id] ?? 0)}</span>`;
    item.append(card);
    return item;
  }));
  showScreen('levels');
}

function openGame(newLevel) {
  level = newLevel;
  key = level ? level.key ?? `level-${level.id}` : 'free';
  size = level ? { width: level.width, height: level.height } : { ...data.free };
  showScreen('game');
  if (!level) $('#game-title').textContent = 'Майстерня';
  else $('#game-title').textContent = level.custom ? level.title : `${level.id}. ${level.title}`;
  $('#btn-back').href = level && !level.custom ? '#levels' : '#menu';
  $('#btn-sample').hidden = !level;
  $('#btn-size').hidden = Boolean(level);
  showSizes(false);

  stop();
  editor.load(loadProgram(key), level?.maxBlocks);
  setupBoard();
  // Спершу показуємо, що треба намалювати.
  showSample(Boolean(level));
  refreshButtons();
  if (!level) say(joke('free'));
  else if (runsLeft() === 0) say(NO_RUNS, 'oops');
  else say(level.hint + limitsHint());
}

function setupBoard() {
  board.setup(size.width, size.height);
  $$('.stepper').forEach((stepper) => {
    const value = size[stepper.dataset.size];
    stepper.querySelector('output').textContent = value;
    stepper.querySelector('[data-delta="-1"]').disabled = value <= MIN_SIZE;
    stepper.querySelector('[data-delta="1"]').disabled = value >= MAX_SIZE;
  });
}

function route() {
  $$('dialog[open]').forEach((dialog) => dialog.close('route'));
  stop();
  const [, name, arg] = /^#([a-z]*)\/?(\d*)$/.exec(location.hash) ?? [];
  if (name === 'levels') showLevels();
  else if (name === 'create') {
    showScreen('create');
    creator.open();
  }
  else if (name === 'free') openGame(null);
  else if (name === 'task' && sharedTask) openGame(sharedTask);
  else if (name === 'level') {
    const found = LEVELS[Number(arg) - 1];
    if (found && isOpen(found.id)) openGame(found);
    else location.replace('#levels');
  } else {
    $('#menu-joke').textContent = taskParam !== null && !sharedTask
      ? 'Ой! Посилання на завдання пошкоджене — мабуть, хтось його погриз. Попроси надіслати ще раз.'
      : joke('menu');
    $('#btn-task').hidden = !sharedTask;
    showScreen('menu');
  }
}

// ───── Палітра та кнопки ─────

function addCommand(command) {
  if (playback?.auto) return;
  // Зайве натискання не повинно обривати покрокове виконання й марнувати запуск.
  const full = editor.full;
  if (!full) stop();
  if (!full && editor.add(command)) {
    hush();
    play('add');
  }
  else if (level?.maxBlocks) say(`Більше не можна: ліміт — ${level.maxBlocks} блоків. Шукай коротший шлях!`, 'oops');
  else say('Ого, скільки блоків! Моя пам’ять не гумова.', 'oops');
}

function paletteButton(command, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `btn ${label ? `pad ${command.type}` : ''}`;
  button.innerHTML = blockIcon(command) + (label ? `<span>${label}</span>` : '');
  button.setAttribute('aria-label', blockTitle(command));
  button.title = blockTitle(command);
  button.addEventListener('click', () => addCommand(command));
  return button;
}

$('#moves').append(
  paletteButton({ type: 'step' }, 'Крок'),
  paletteButton({ type: 'turn' }, 'Поворот'),
  paletteButton({ type: 'jump' }, 'Стрибок'),
);
$('#colors').append(...COLORS.map((c) => paletteButton({ type: 'color', color: c.id })));

$('#help-list').innerHTML = [
  [{ type: 'step' }, '<b>Крок</b> — фарбує клітинку, з якої кролик іде, і рухає на 1 вперед.'],
  [{ type: 'turn' }, '<b>Поворот</b> — завжди праворуч.'],
  [{ type: 'jump' }, '<b>Стрибок</b> — на 1 клітинку вперед, нічого не фарбує.'],
  [{ type: 'color', color: 'red' }, '<b>Колір</b> — яким фарбувати далі.'],
].map(([command, text]) => `<li><span>${blockIcon(command)}</span><div>${text}</div></li>`).join('');

$('#speech-face').innerHTML = RABBIT;
$('#win-rabbit').innerHTML = RABBIT;

$('#btn-run').addEventListener('click', runAll);
$('#btn-step').addEventListener('click', () => {
  runStep();
  refreshButtons();
});
$('#btn-undo').addEventListener('click', () => editor.undo());
$('#btn-clear').addEventListener('click', () => {
  const dialog = $('#dialog-confirm');
  dialog.returnValue = '';
  dialog.showModal();
});
$('#dialog-confirm').addEventListener('close', (event) => {
  if (event.target.returnValue === 'yes') editor.clear();
});

// Запуски повертаються лише разом із порожнім алгоритмом.
function restartTask() {
  delete data.runs[level.key];
  saveProgram(level.key, []);
  save();
  openGame(level);
}
$('#dialog-restart').addEventListener('close', (event) => {
  if (event.target.returnValue === 'yes') restartTask();
});

$('#dialog-win').addEventListener('close', (event) => {
  document.body.append($('#confetti'));
  const choice = event.target.returnValue;
  if (choice === 'route') return;
  if (choice === 'next') {
    location.hash = !level.custom && level.id < LEVELS.length ? `#level/${level.id + 1}` : '#levels';
  } else {
    stop();
    refreshButtons();
  }
});

function showSpeed() {
  const button = $('#btn-speed');
  button.textContent = data.fast ? '🐇' : '🐢';
  button.title = data.fast ? 'Швидко' : 'Поволі';
  button.setAttribute('aria-label', `Швидкість: ${button.title.toLowerCase()}`);
}
$('#btn-speed').addEventListener('click', () => {
  data.fast = !data.fast;
  save();
  showSpeed();
});

$('#btn-sample').addEventListener('click', () => {
  const on = $('#btn-sample').getAttribute('aria-pressed') !== 'true';
  if (on) {
    stop();
    refreshButtons();
    hush();
  }
  showSample(on);
});
$('#btn-size').addEventListener('click', () => {
  hush();
  showSizes($('#free-tools').hidden);
});
$('#speech-box').addEventListener('click', hush);
$('#board-area').addEventListener('click', hush);
$('#game-title').addEventListener('click', () => say(...lastMessage));

$('#free-tools').addEventListener('click', (event) => {
  const button = event.target.closest('[data-delta]');
  if (!button) return;
  const dimension = button.closest('.stepper').dataset.size;
  const value = size[dimension] + Number(button.dataset.delta);
  if (value < MIN_SIZE || value > MAX_SIZE) return;
  size[dimension] = value;
  data.free = { ...size };
  save();
  stop();
  setupBoard();
  refreshButtons();
});

function showSound() {
  setSound(data.sound);
  $$('.sound-toggle').forEach((button) => {
    button.textContent = data.sound ? '🔊' : '🔇';
    button.setAttribute('aria-label', data.sound ? 'Вимкнути звук' : 'Увімкнути звук');
  });
}
$$('.sound-toggle').forEach((button) => button.addEventListener('click', () => {
  data.sound = !data.sound;
  save();
  showSound();
  play('add');
}));

function showHelp() {
  data.seenHelp = true;
  save();
  $('#dialog-help').showModal();
}
$('#btn-help').addEventListener('click', showHelp);
$('#btn-game-help').addEventListener('click', showHelp);

// Миша не забирає фокус на кнопки палітри, щоб Enter запускав алгоритм.
$('.workbench').addEventListener('mousedown', (event) => {
  if (event.target.closest('#palette button, #block-tools button, .controls .edit')) event.preventDefault();
});

document.addEventListener('keydown', (event) => {
  if ($('#screen-game').hidden || $('dialog[open]')) return;
  const command = event.ctrlKey || event.metaKey;
  if (command && event.code === 'KeyZ') {
    event.preventDefault();
    editor.undo();
    return;
  }
  if (command || event.altKey) return;

  const move = { 1: 'step', 2: 'turn', 3: 'jump' }[event.key];
  if (move) addCommand({ type: move });
  else if (event.key === 'Delete' || event.key === 'Backspace') editor.remove();
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const delta = event.key === 'ArrowLeft' ? -1 : 1;
    const count = editor.program.length;
    if (!count || playback?.auto) return;
    if (event.shiftKey) editor.move(delta);
    else {
      const from = editor.selected ?? (delta < 0 ? count : -1);
      editor.select(Math.max(0, Math.min(count - 1, from + delta)));
    }
  } else if (event.key === 'Escape') editor.select(null);
  else if (event.key === 'Enter' && !event.target.closest('button, a')) runAll();
  else return;
  event.preventDefault();
});

// ───── PWA ─────

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const offer = (worker) => {
    $('#update').hidden = false;
    $('#btn-update').onclick = () => worker.postMessage('skip-waiting');
  };
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((registration) => {
    if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  }).catch((error) => console.warn('Офлайн-режим недоступний:', error));
}

window.addEventListener('hashchange', route);
showSound();
showSpeed();
// Перехід за посиланням із завданням веде одразу до нього.
if (sharedTask && !location.hash) history.replaceState(null, '', '#task');
route();
if (!data.seenHelp) showHelp();
registerServiceWorker();
