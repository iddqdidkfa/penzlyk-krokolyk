// Редактор алгоритму: додавання, вибір, видалення та перетягування блоків.
import { MAX_BLOCKS, createHistory, insertAt, moveTo, removeAt } from './program.js';
import { blockIcon, blockTitle, BLOCK_NAMES } from './art.js';

const LONG_PRESS = 220;
const SLOP = 8;

export function createEditor({ list, tools, trash, onChange, onSelect }) {
  const history = createHistory([]);
  let selected = null;
  let locked = false;
  let drag = null;
  let limit = MAX_BLOCKS;

  const blocks = () => list.children;

  function render() {
    const scroll = list.scrollTop;
    list.replaceChildren(...history.value.map((command, i) => {
      const item = document.createElement('li');
      item.style.display = 'contents';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `block ${command.type}${i === selected ? ' selected' : ''}`;
      button.dataset.index = i;
      button.setAttribute('aria-label', `${i + 1}. ${blockTitle(command)}`);
      button.setAttribute('aria-pressed', String(i === selected));
      button.innerHTML = `${blockIcon(command)}<small>${BLOCK_NAMES[command.type]}</small>`;
      item.append(button);
      return item;
    }));
    list.scrollTop = scroll;
    tools.hidden = selected === null || locked;
    if (!tools.hidden) {
      tools.querySelector('[data-action="left"]').disabled = selected === 0;
      tools.querySelector('[data-action="right"]').disabled = selected === history.value.length - 1;
    }
  }

  const buttonAt = (i) => blocks()[i]?.firstElementChild;

  function reveal(i) {
    buttonAt(i)?.scrollIntoView({ block: 'nearest' });
  }

  function commit(next, nextSelected) {
    history.apply(next);
    selected = nextSelected;
    render();
    onChange(history.value);
  }

  function select(i) {
    selected = i;
    render();
    if (i !== null) reveal(i);
    onSelect?.(i);
  }

  // Новий блок стає після вибраного, інакше — в кінець.
  function add(command) {
    if (locked || history.value.length >= limit) return false;
    const index = selected === null ? history.value.length : selected + 1;
    commit(insertAt(history.value, index, command), selected === null ? null : index);
    reveal(index);
    return true;
  }

  function remove(index = selected) {
    if (locked) return;
    if (index === null) {
      // Без вибраного блока Delete прибирає останній.
      if (history.value.length) commit(removeAt(history.value, history.value.length - 1), null);
      return;
    }
    const next = removeAt(history.value, index);
    commit(next, next.length ? Math.min(index, next.length - 1) : null);
  }

  function move(delta) {
    if (locked || selected === null) return;
    const target = selected + delta;
    if (target < 0 || target >= history.value.length) return;
    commit(moveTo(history.value, selected, delta > 0 ? target + 1 : target), target);
    reveal(target);
  }

  tools.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'delete') remove();
    else if (action) move(action === 'left' ? -1 : 1);
  });

  // ───── Перетягування ─────

  function gapAt(x, y) {
    const count = blocks().length;
    for (let i = 0; i < count; i++) {
      const rect = buttonAt(i).getBoundingClientRect();
      if (y < rect.top - 3) return i;
      if (y <= rect.bottom + 3 && x < rect.left + rect.width / 2) return i;
    }
    return count;
  }

  const over = (element, x, y, margin = 0) => {
    const r = element.getBoundingClientRect();
    return x >= r.left - margin && x <= r.right + margin && y >= r.top - margin && y <= r.bottom + margin;
  };

  function clearMarks() {
    list.querySelectorAll('.drop-before, .drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
  }

  function startDrag() {
    drag.active = true;
    drag.ghost = drag.source.cloneNode(true);
    drag.ghost.classList.add('drag-ghost');
    drag.ghost.classList.remove('selected');
    document.body.append(drag.ghost);
    drag.source.classList.add('dragging');
    tools.hidden = true;
    trash.hidden = false;
    navigator.vibrate?.(15);
    updateDrag(drag.x, drag.y);
  }

  function updateDrag(x, y) {
    drag.ghost.style.left = `${x}px`;
    drag.ghost.style.top = `${y}px`;
    clearMarks();
    drag.toTrash = over(trash, x, y);
    trash.classList.toggle('over', drag.toTrash);
    drag.gap = null;
    if (drag.toTrash || !over(list, x, y, 24)) return;

    const rect = list.getBoundingClientRect();
    if (y < rect.top + 18) list.scrollTop -= 8;
    else if (y > rect.bottom - 18) list.scrollTop += 8;

    drag.gap = gapAt(x, y);
    const last = blocks().length;
    if (drag.gap < last) buttonAt(drag.gap).classList.add('drop-before');
    else buttonAt(last - 1).classList.add('drop-after');
  }

  function endDrag(apply) {
    if (!drag) return;
    const { active, index, gap, toTrash, timer, ghost } = drag;
    clearTimeout(timer);
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (!active) return;
    ghost.remove();
    trash.hidden = true;
    trash.classList.remove('over');
    clearMarks();
    // Після перетягування браузер ще надішле click — його треба пропустити.
    list.dataset.suppressClick = '1';
    setTimeout(() => delete list.dataset.suppressClick, 60);
    if (apply && toTrash) commit(removeAt(history.value, index), null);
    else if (apply && gap !== null && gap !== index && gap !== index + 1) {
      commit(moveTo(history.value, index, gap), gap > index ? gap - 1 : gap);
    } else render();
  }

  function onMove(event) {
    if (event.pointerId !== drag.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.active) {
      updateDrag(drag.x, drag.y);
      return;
    }
    const distance = Math.hypot(drag.x - drag.startX, drag.y - drag.startY);
    if (distance <= SLOP) return;
    // Мишею тягнемо одразу; палець, що рухається до утримання, гортає список.
    if (drag.touch) endDrag(false);
    else startDrag();
  }

  function onUp(event) {
    if (event.pointerId === drag.pointerId) endDrag(true);
  }

  function onCancel(event) {
    if (event.pointerId === drag.pointerId) endDrag(false);
  }

  list.addEventListener('pointerdown', (event) => {
    const source = event.target.closest('.block');
    if (!source || locked || drag || event.button !== 0) return;
    const touch = event.pointerType !== 'mouse';
    drag = {
      source,
      touch,
      pointerId: event.pointerId,
      index: Number(source.dataset.index),
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
      gap: null,
    };
    if (touch) drag.timer = setTimeout(startDrag, LONG_PRESS);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  });

  // Поки блок тягнуть пальцем, сторінка не повинна гортатися.
  document.addEventListener('touchmove', (event) => {
    if (drag?.active) event.preventDefault();
  }, { passive: false });
  list.addEventListener('contextmenu', (event) => event.preventDefault());

  list.addEventListener('click', (event) => {
    const button = event.target.closest('.block');
    if (!button || locked || list.dataset.suppressClick) return;
    const index = Number(button.dataset.index);
    select(selected === index ? null : index);
  });

  return {
    add,
    remove,
    move,
    select,
    get program() {
      return history.value;
    },
    get full() {
      return history.value.length >= limit;
    },
    get selected() {
      return selected;
    },
    get canUndo() {
      return history.canUndo;
    },
    load(program, maxBlocks = MAX_BLOCKS) {
      endDrag(false);
      limit = maxBlocks;
      history.reset(program);
      selected = null;
      render();
      list.scrollTop = 0;
    },
    undo() {
      if (locked || !history.canUndo) return;
      history.undo();
      selected = null;
      render();
      onChange(history.value);
    },
    clear() {
      if (!locked && history.value.length) commit([], null);
    },
    lock(value) {
      if (value) endDrag(false);
      locked = value;
      if (value) selected = null;
      render();
    },
    // Підсвічує блок, що зараз виконується (або помилковий).
    mark(index, className = 'current') {
      list.querySelectorAll('.current, .error').forEach((el) => el.classList.remove('current', 'error'));
      const button = index === null ? null : buttonAt(index);
      if (!button) return;
      button.classList.add(className);
      reveal(index);
    },
  };
}
