import type { Pointer } from './types';

export const lizard: Pointer = {
  id: 'lizard',
  name: 'Lagartija',
  rotates: true,
  draw(ctx, time, speed) {
    // Animación de cola.
    const tailWag = Math.sin(time * 5) * 2.5;

    // Animación de las patas según la velocidad.
    const movement = Math.min(speed / 180, 1);
    const legSpeed = 6 + speed / 350;
    const stride = Math.sin(time * legSpeed) * 7 * movement;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Cola.
    ctx.strokeStyle = '#66bb6a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-21, tailWag * 0.6, -29, tailWag);
    ctx.quadraticCurveTo(-34, tailWag * 1.5, -38, tailWag * 1.8);
    ctx.stroke();

    // Patas traseras y delanteras.
    ctx.strokeStyle = '#388e3c';
    ctx.lineWidth = 3;

    // Pata trasera superior.
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(-10 + stride, -9);
    ctx.lineTo(-13 + stride * 1.5, -14);

    // Dedos.
    ctx.moveTo(-13 + stride, -14);
    ctx.lineTo(-17 + stride, -16);
    ctx.moveTo(-13 + stride, -14);
    ctx.lineTo(-12 + stride, -18);

    // Pata trasera inferior.
    ctx.moveTo(-7, 5);
    ctx.lineTo(-10 - stride, 9);
    ctx.lineTo(-13 - stride * 1.5, 14);

    ctx.moveTo(-13 - stride, 14);
    ctx.lineTo(-17 - stride, 16);
    ctx.moveTo(-13 - stride, 14);
    ctx.lineTo(-12 - stride, 18);

    // Pata delantera superior.
    ctx.moveTo(6, -5);
    ctx.lineTo(9 - stride, -9);
    ctx.lineTo(11 - stride * 1.5, -14);

    ctx.moveTo(11 - stride, -14);
    ctx.lineTo(8 - stride, -17);
    ctx.moveTo(11 - stride, -14);
    ctx.lineTo(14 - stride, -18);

    // Pata delantera inferior.
    ctx.moveTo(6, 5);
    ctx.lineTo(9 + stride, 9);
    ctx.lineTo(11 + stride * 1.5, 14);

    ctx.moveTo(11 + stride, 14);
    ctx.lineTo(8 + stride, 17);
    ctx.moveTo(11 + stride, 14);
    ctx.lineTo(14 + stride, 18);

    ctx.stroke();

    // Cuerpo.
    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.quadraticCurveTo(8, -8, -5, -7);
    ctx.quadraticCurveTo(-13, -5, -14, 0);
    ctx.quadraticCurveTo(-13, 5, -5, 7);
    ctx.quadraticCurveTo(8, 8, 13, 0);
    ctx.fill();

    // Franja dorsal.
    ctx.fillStyle = '#81c784';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cabeza.
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.moveTo(10, -5);
    ctx.quadraticCurveTo(15, -8, 21, -3);
    ctx.quadraticCurveTo(24, 0, 21, 3);
    ctx.quadraticCurveTo(15, 8, 10, 5);
    ctx.quadraticCurveTo(7, 0, 10, -5);
    ctx.fill();

    // Hocico.
    ctx.fillStyle = '#81c784';
    ctx.beginPath();
    ctx.ellipse(20, 0, 3, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ojos.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(15, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(15, 5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#263238';
    ctx.beginPath();
    ctx.arc(16, -5, 1.3, 0, Math.PI * 2);
    ctx.arc(16, 5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Orificios nasales.
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(22, -1.5, 0.7, 0, Math.PI * 2);
    ctx.arc(22, 1.5, 0.7, 0, Math.PI * 2);
    ctx.fill();
  },
};
