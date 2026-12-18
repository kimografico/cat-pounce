import type { Pointer } from './types';

export const fish2: Pointer = {
  id: 'fish2',
  name: 'Pez 2',
  rotates: true,

  draw(ctx, time, speed) {
    const wag = Math.sin(time * (5 + speed / 250)) * 0.3;

    ctx.save();
    ctx.scale(0.4, 0.4);

    // Cola animada.
    ctx.save();
    ctx.translate(-28, 0);
    ctx.rotate(wag);

    ctx.fillStyle = '#70bdca';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-15, -3, -23, -12, -24, -25);
    ctx.bezierCurveTo(-25, -34, -13, -36, 0, -30);
    ctx.bezierCurveTo(8, -24, 10, -10, 0, 0);
    ctx.bezierCurveTo(10, 10, 8, 24, 0, 30);
    ctx.bezierCurveTo(-13, 36, -25, 34, -24, 25);
    ctx.bezierCurveTo(-23, 12, -15, 3, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Sombra interior de la cola.
    ctx.fillStyle = 'rgba(36, 135, 151, 0.2)';
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.bezierCurveTo(8, -24, 10, -10, 0, 0);
    ctx.bezierCurveTo(10, 10, 8, 24, -2, 30);
    ctx.bezierCurveTo(5, 14, 5, -14, -2, -30);
    ctx.fill();

    ctx.restore();

    // Aleta dorsal.
    ctx.fillStyle = '#70bdca';
    ctx.beginPath();
    ctx.moveTo(-4, -26);
    ctx.bezierCurveTo(-13, -34, -15, -48, -9, -53);
    ctx.bezierCurveTo(6, -57, 22, -50, 25, -35);
    ctx.closePath();
    ctx.fill();

    // Aleta inferior.
    ctx.beginPath();
    ctx.moveTo(-4, 26);
    ctx.bezierCurveTo(-13, 34, -15, 48, -9, 53);
    ctx.bezierCurveTo(6, 57, 22, 50, 25, 35);
    ctx.closePath();
    ctx.fill();

    // Cuerpo principal.
    ctx.fillStyle = '#7bd2e1';
    ctx.beginPath();
    ctx.moveTo(-29, 0);
    ctx.bezierCurveTo(-10, -24, 5, -37, 22, -34);
    ctx.bezierCurveTo(43, -30, 62, -10, 66, 0);
    ctx.bezierCurveTo(62, 10, 43, 30, 22, 34);
    ctx.bezierCurveTo(5, 37, -10, 24, -29, 0);
    ctx.closePath();
    ctx.fill();

    // Zona frontal más clara.
    ctx.fillStyle = '#9be3ed';
    ctx.beginPath();
    ctx.moveTo(25, -33);
    ctx.bezierCurveTo(44, -27, 62, -10, 66, 0);
    ctx.bezierCurveTo(62, 10, 44, 27, 25, 33);
    ctx.bezierCurveTo(11, 12, 11, -12, 25, -33);
    ctx.closePath();
    ctx.fill();

    // Ojo.
    ctx.fillStyle = '#477f89';
    ctx.beginPath();
    ctx.arc(39, 0, 11, 0, Math.PI * 2);
    ctx.fill();

    // Brillo del ojo.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(42, -4, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  },
};
