import { COLORS } from './engine.js';

export function confetti(canvas) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Діалог лежить у верхньому шарі, тому конфеті малюємо всередині нього.
  const context = canvas.getContext('2d');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const colors = COLORS.map((c) => c.hex);
  const pieces = Array.from({ length: 140 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: -Math.random() * canvas.height * 0.6,
    vx: (Math.random() - 0.5) * 3,
    vy: 2 + Math.random() * 4,
    size: 6 + Math.random() * 8,
    spin: Math.random() * 6,
    color: colors[i % colors.length],
  }));
  const started = performance.now();
  (function frame(now) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (now - started > 2600) return;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.spin += 0.15;
      context.fillStyle = p.color;
      context.fillRect(p.x, p.y, p.size, p.size * Math.abs(Math.sin(p.spin)) + 1);
    }
    requestAnimationFrame(frame);
  })(started);
}
