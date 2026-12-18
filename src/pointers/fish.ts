import type { Pointer } from './types';

export const fish: Pointer = {
  id: 'fish',
  name: 'Pez',
  rotates: true,
  draw(ctx, time, speed) {
    const wag = Math.sin(time * (6 + speed / 250)) * 0.25;

    ctx.save();

    // Cola.
    ctx.translate(-12, 0);
    ctx.rotate(wag);
    ctx.fillStyle = '#29b6f6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cuerpo.
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Aleta.
    ctx.fillStyle = '#0288d1';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-6, -16);
    ctx.lineTo(5, -9);
    ctx.closePath();
    ctx.fill();

    // Ojo.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(9, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(10, -2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  },
};
