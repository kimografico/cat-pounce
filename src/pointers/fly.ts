import type { Pointer } from './types';

export const fly: Pointer = {
  id: 'fly',
  name: 'Mosca',
  rotates: true,
  draw(ctx, time, speed) {
    const flapSpeed = 12 + speed / 500;
    const flap = Math.sin(time * flapSpeed) * 0.3;

    // Alas.
    ctx.save();
    ctx.fillStyle = 'rgba(220, 235, 245, 0.65)';
    ctx.strokeStyle = 'rgba(160, 185, 200, 0.7)';
    ctx.lineWidth = 0.6;

    // Ala superior.
    ctx.save();
    ctx.translate(1, -3);
    ctx.rotate(-flap - 0.2);
    ctx.beginPath();
    ctx.ellipse(-1, -6, 4, 10, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Ala inferior.
    ctx.save();
    ctx.translate(1, 3);
    ctx.rotate(flap + 0.2);
    ctx.beginPath();
    ctx.ellipse(-1, 6, 4, 10, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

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
