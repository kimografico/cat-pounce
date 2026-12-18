import type { Pointer } from './types';

export const spider: Pointer = {
  id: 'spider',
  name: 'Araña',
  rotates: true,
  draw(ctx, time, speed) {
    const movement = Math.min(speed / 180, 1);
    const legSpeed = 5 + speed / 350;
    const step = Math.sin(time * legSpeed) * 7 * movement;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Patas.
    ctx.strokeStyle = '#30343b';
    ctx.lineWidth = 2.5;

    ctx.beginPath();

    // Patas delanteras superiores e inferiores.
    for (const side of [-1, 1]) {
      const s = side;
      const offset = step * s;

      // Delantera.
      ctx.moveTo(5, s * 3);
      ctx.lineTo(10 + offset, s * 8);
      ctx.lineTo(13 + offset * 1.5, s * 15);

      // Segunda.
      ctx.moveTo(2, s * 5);
      ctx.lineTo(5 - offset, s * 10);
      ctx.lineTo(5 - offset * 1.5, s * 17);

      // Tercera.
      ctx.moveTo(-4, s * 5);
      ctx.lineTo(-7 + offset, s * 10);
      ctx.lineTo(-10 + offset * 1.5, s * 16);

      // Trasera.
      ctx.moveTo(-8, s * 3);
      ctx.lineTo(-13 - offset, s * 8);
      ctx.lineTo(-17 - offset * 1.5, s * 13);
    }

    ctx.stroke();

    // Abdomen.
    ctx.fillStyle = '#30343b';
    ctx.beginPath();
    ctx.ellipse(-7, 0, 9, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Marca del abdomen.
    ctx.fillStyle = '#e57373';
    ctx.beginPath();
    ctx.ellipse(-8, 0, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cefalotórax.
    ctx.fillStyle = '#424750';
    ctx.beginPath();
    ctx.ellipse(5, 0, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojos.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(9, -2, 1.5, 0, Math.PI * 2);
    ctx.arc(9, 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(9.5, -2, 0.8, 0, Math.PI * 2);
    ctx.arc(9.5, 2, 0.8, 0, Math.PI * 2);
    ctx.fill();
  },
};
