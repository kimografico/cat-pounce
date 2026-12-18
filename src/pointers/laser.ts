import type { Pointer } from './types';

export const laser: Pointer = {
  id: 'laser',
  name: 'Láser',
  rotates: false,
  draw(ctx) {
    ctx.scale(0.5, 0.5);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 25);
    glow.addColorStop(0, 'rgba(255, 80, 80, 1)');
    glow.addColorStop(0.35, 'rgba(255, 0, 0, 0.95)');
    glow.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2d2d';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  },
};
