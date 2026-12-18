import type { Pointer } from './types';

export const lizard: Pointer = {
  id: 'lizard',
  name: 'Lagartija',
  rotates: true,
  draw(ctx, time) {
    const step = Math.sin(time * 10) * 5;

    // Cola.
    ctx.strokeStyle = '#66bb6a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-22, step, -30, step * 1.5);
    ctx.stroke();

    // Patas.
    ctx.strokeStyle = '#43a047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(-6 + step * 0.3, -14);
    ctx.moveTo(-2, 6);
    ctx.lineTo(-6 - step * 0.3, 14);
    ctx.moveTo(7, -6);
    ctx.lineTo(5 - step * 0.3, -14);
    ctx.moveTo(7, 6);
    ctx.lineTo(5 + step * 0.3, 14);
    ctx.stroke();

    // Cuerpo.
    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza.
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.ellipse(13, 0, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojo.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(15, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(16, -3, 1.2, 0, Math.PI * 2);
    ctx.fill();
  },
};
