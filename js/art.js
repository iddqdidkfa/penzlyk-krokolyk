// Власна SVG-графіка: кролик-художник та піктограми блоків.
import { COLORS } from './engine.js';

export const RABBIT = `
<svg viewBox="0 0 100 100" aria-hidden="true">
  <g stroke="#4a2f27" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M33 40C20 30 17 6 26 4s18 16 18 34z" fill="#fff6ee"/>
    <path d="M31 31c-6-8-7-18-4-19s9 8 9 18z" fill="#ffb3c1" stroke="none"/>
    <path d="M62 38c0-20 8-35 17-33s5 26-8 36z" fill="#fff6ee"/>
    <path d="M68 30c1-10 6-18 9-17s1 12-6 19z" fill="#ffb3c1" stroke="none"/>
    <ellipse cx="51" cy="63" rx="34" ry="30" fill="#fff6ee"/>
    <path d="M24 42c-3-12 12-19 27-17 16-3 31 6 27 17-14-7-40-7-54 0z" fill="#e8433f"/>
    <path d="M52 25c0-4 2-7 6-8" fill="none"/>
  </g>
  <g fill="#3b241f">
    <ellipse cx="39" cy="57" rx="4.6" ry="6"/>
    <ellipse cx="63" cy="57" rx="4.6" ry="6"/>
  </g>
  <g fill="#fff"><circle cx="40.6" cy="54.6" r="1.8"/><circle cx="64.6" cy="54.6" r="1.8"/></g>
  <g fill="#ff9fb2" opacity=".75"><circle cx="28" cy="69" r="6"/><circle cx="74" cy="69" r="6"/></g>
  <path d="M46 66q5-4 10 0-2 5-5 5t-5-5z" fill="#ff6f8d" stroke="#4a2f27" stroke-width="2"/>
  <path d="M51 71v4m-10 0q5 6 10 0 5 6 10 0" fill="none" stroke="#4a2f27" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M47 78h8v7q-4 2-8 0zm4 0v8" fill="#fff" stroke="#4a2f27" stroke-width="1.8"/>
  <g stroke="#4a2f27" stroke-width="2.4" stroke-linejoin="round">
    <path d="M72 93 92 66l5 4-20 27z" fill="#c98a4b"/>
    <path class="brush-tip" d="M91 67c-1-8 3-14 9-15 1 8-1 15-5 18z" fill="var(--brush, #d9d2c5)"/>
    <ellipse cx="77" cy="90" rx="9" ry="7" fill="#fff6ee"/>
  </g>
</svg>`;

const svg = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

const ICONS = {
  step: svg(`<g fill="currentColor">
    <ellipse cx="17" cy="31" rx="7" ry="9"/><circle cx="9" cy="19" r="3"/><circle cx="16" cy="16" r="3.4"/><circle cx="24" cy="19" r="3"/>
    <path d="M30 22h7v-7l10 10-10 10v-7h-7z"/></g>`),
  turn: svg(`<path d="M12 40V25c0-7 5-11 12-11h8" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
    <path d="M29 3 44 14 29 26z" fill="currentColor"/>`),
  jump: svg(`<path d="M6 34C10 10 32 6 39 30" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="7 8"/>
    <path d="m30 29 18-5-6 17z" fill="currentColor"/><rect x="2" y="40" width="16" height="6" rx="3" fill="currentColor"/>`),
};

export function paintPot(color) {
  const { hex } = COLORS.find((c) => c.id === color);
  return svg(`<path d="M10 17h28l-3 24q-1 4-5 4H18q-4 0-5-4z" fill="#eef1f4" stroke="#5a3d28" stroke-width="2.6"/>
    <path d="M11 24h26l-1.6 13H12.6z" fill="${hex}"/>
    <ellipse cx="24" cy="16" rx="16" ry="6.5" fill="${hex}" stroke="#5a3d28" stroke-width="2.6"/>
    <path d="M30 18q3 0 3 6t3 6q3 0 2-12z" fill="${hex}"/>
    <ellipse cx="19" cy="14.500" rx="5" ry="1.8" fill="#fff" opacity=".55"/>`);
}

export const BLOCK_NAMES = { step: 'Крок', turn: 'Поворот', jump: 'Стрибок', color: 'Колір' };

export function blockIcon(command) {
  return command.type === 'color' ? paintPot(command.color) : ICONS[command.type];
}

export function blockTitle(command) {
  if (command.type !== 'color') return BLOCK_NAMES[command.type];
  return `Колір: ${COLORS.find((c) => c.id === command.color).name}`;
}
