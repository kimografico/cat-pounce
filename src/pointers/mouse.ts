import type { Pointer } from './types';

export const mouse: Pointer = {
  id: 'mouse',
  name: 'Ratón',
  rotates: true,
  draw(ctx, time, speed) {
    // Animaciones sensibles a la velocidad del puntero.
    const tailSpeed = 6 + speed / 500;
    const legSpeed = 7 + speed / 500;

    const twitch = Math.sin(time * tailSpeed) * 1.5;
    const run = Math.sin(time * legSpeed) * 2;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Cola.
    ctx.strokeStyle = '#d99bb5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.bezierCurveTo(-19, twitch, -25, -5 + twitch, -31, twitch * 2);
    ctx.stroke();

    // Patas.
    ctx.strokeStyle = '#929ba5';
    ctx.lineWidth = 2.2;
    ctx.beginPath();

    // Traseras: más cortas.
    ctx.moveTo(-8, -5);
    ctx.lineTo(-9 + run * 0.7, -9);

    ctx.moveTo(-8, 5);
    ctx.lineTo(-9 - run * 0.7, 9);

    // Delanteras.
    ctx.moveTo(7, -5);
    ctx.lineTo(9 - run, -11);

    ctx.moveTo(7, 5);
    ctx.lineTo(9 + run, 11);

    ctx.stroke();

    // Pies.
    ctx.fillStyle = '#e9a7ba';
    ctx.beginPath();
    ctx.ellipse(-9 + run * 0.7, -10, 2.2, 1.7, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-9 - run * 0.7, 10, 2.2, 1.7, 0.3, 0, Math.PI * 2);
    ctx.ellipse(9 - run, -12, 2.5, 2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(9 + run, 12, 2.5, 2, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Orejas exteriores.
    ctx.fillStyle = '#9ca7b1';
    ctx.beginPath();
    ctx.ellipse(-6, -8, 7, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-6, 8, 7, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Interior de las orejas.
    ctx.fillStyle = '#f3a5bb';
    ctx.beginPath();
    ctx.ellipse(-6, -8, 4.5, 5.5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-6, 8, 4.5, 5.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Cuerpo.
    ctx.fillStyle = '#b7c1ca';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza.
    ctx.fillStyle = '#c5cdd4';
    ctx.beginPath();
    ctx.ellipse(9, 0, 9, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hocico.
    ctx.fillStyle = '#e9e9e9';
    ctx.beginPath();
    ctx.ellipse(15, 0, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bigotes.
    ctx.strokeStyle = '#89939c';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(12, -3);
    ctx.lineTo(20, -7);
    ctx.moveTo(14, -2);
    ctx.lineTo(22, -3);
    ctx.moveTo(12, 3);
    ctx.lineTo(20, 7);
    ctx.moveTo(14, 2);
    ctx.lineTo(22, 3);
    ctx.stroke();

    // Nariz.
    ctx.fillStyle = '#ed91ac';
    ctx.beginPath();
    ctx.arc(19, 0, 2, 0, Math.PI * 2);
    ctx.fill();

    // Ojos.
    ctx.fillStyle = '#252b33';
    ctx.beginPath();
    ctx.arc(9, -4, 1.7, 0, Math.PI * 2);
    ctx.arc(9, 4, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Brillo de los ojos.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(9.5, -4.5, 0.6, 0, Math.PI * 2);
    ctx.arc(9.5, 3.5, 0.6, 0, Math.PI * 2);
    ctx.fill();
  },
};
