import type { Pointer } from './types';

export const snake: Pointer = {
  id: 'snake',
  name: 'Serpiente',
  rotates: true,
  draw(ctx, time, speed) {
    const movement = Math.min(speed / 250, 1);
    const waveSpeed = 3 + speed / 400;
    const amplitude = 3 + movement * 5;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Cuerpo ondulante.
    ctx.strokeStyle = '#43a047';
    ctx.lineWidth = 8;
    ctx.beginPath();

    for (let i = 0; i <= 30; i++) {
      const x = 15 - i * 1.8;
      const progress = i / 30;
      const y = Math.sin(time * waveSpeed - i * 0.22) * amplitude * progress;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();

    // Vientre.
    ctx.strokeStyle = '#c5e1a5';
    ctx.lineWidth = 3;
    ctx.beginPath();

    for (let i = 0; i <= 20; i++) {
      const x = 12 - i * 2.5;
      const progress = i / 20;
      const y = Math.sin(time * waveSpeed - i * 0.3) * amplitude * progress + 2;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.stroke();

    // Cabeza.
    ctx.fillStyle = '#388e3c';
    ctx.beginPath();
    ctx.ellipse(14, 0, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hocico.
    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    ctx.ellipse(19, 0, 3, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojos.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(14, -4, 2, 0, Math.PI * 2);
    ctx.arc(14, 4, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(15, -4, 1, 0, Math.PI * 2);
    ctx.arc(15, 4, 1, 0, Math.PI * 2);
    ctx.fill();

    // Lengua bífida.
    ctx.strokeStyle = '#e57373';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(25, 0);
    ctx.lineTo(28, -2);
    ctx.moveTo(25, 0);
    ctx.lineTo(28, 2);
    ctx.stroke();
  },
};
