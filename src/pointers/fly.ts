import type { Pointer } from './types';

export const fly: Pointer = {
  id: 'fly',
  name: 'Mosca',
  rotates: true,
  draw(ctx, time) {
    const flap = 0.4 + Math.abs(Math.sin(time * 30)) * 0.5;

    // Alas.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.save();
    ctx.rotate(-flap);
    ctx.beginPath();
    ctx.ellipse(-2, -11, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.rotate(flap);
    ctx.beginPath();
    ctx.ellipse(-2, 11, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cuerpo.
    ctx.fillStyle = '#37474f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza.
    ctx.fillStyle = '#263238';
    ctx.beginPath();
    ctx.arc(9, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    // Ojos.
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.arc(11, -2, 2, 0, Math.PI * 2);
    ctx.arc(11, 2, 2, 0, Math.PI * 2);
    ctx.fill();
  },
};
