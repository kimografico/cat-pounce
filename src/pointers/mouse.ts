import type { Pointer } from './types';

export const mouse: Pointer = {
  id: 'mouse',
  name: 'Ratón',
  rotates: true,
  draw(ctx, time) {
    const twitch = Math.sin(time * 8) * 1.5;

    // Orejas.
    ctx.fillStyle = '#d1c4e9';
    ctx.beginPath();
    ctx.arc(-2, -9, 6, 0, Math.PI * 2);
    ctx.arc(-2, 9, 6, 0, Math.PI * 2);
    ctx.fill();

    // Cola.
    ctx.strokeStyle = '#b39ddb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-24, twitch, -30, twitch * 2);
    ctx.stroke();

    // Cuerpo.
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hocico y nariz.
    ctx.fillStyle = '#eceff1';
    ctx.beginPath();
    ctx.ellipse(11, 0, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef9a9a';
    ctx.beginPath();
    ctx.arc(17, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Ojo.
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(8, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  },
};
