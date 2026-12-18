import type { Pointer } from './types';

export const mantaRay: Pointer = {
  id: 'manta-ray',
  name: 'Manta Ray',
  rotates: true,

  draw(ctx, time, speed) {
    const movement = Math.min(speed / 300, 1);
    const swimSpeed = 2.5 + speed / 450;
    const flap = Math.sin(time * swimSpeed) * (2 + movement * 4);

    ctx.save();

    // Cola
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.lineTo(-49, Math.sin(time * 3) * 1.5);
    ctx.strokeStyle = '#17232e';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Silueta triangular completa
    ctx.beginPath();
    ctx.moveTo(18, 0);

    // Aleta superior
    ctx.lineTo(8, -8);
    ctx.lineTo(-13, -17 + flap * 0.5);
    ctx.lineTo(-38, -34 + flap);
    ctx.lineTo(-32, -12 + flap * 0.5);

    // Parte trasera
    ctx.lineTo(-25, 0);

    // Aleta inferior
    ctx.lineTo(-32, 12 - flap * 0.5);
    ctx.lineTo(-38, 34 - flap);
    ctx.lineTo(-13, 17 - flap * 0.5);
    ctx.lineTo(8, 8);
    ctx.closePath();

    ctx.fillStyle = '#172630';
    ctx.fill();

    // Ligeros matices en las aletas
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(-13, -17 + flap * 0.5);
    ctx.lineTo(-38, -34 + flap);
    ctx.lineTo(-23, -12);
    ctx.closePath();
    ctx.fillStyle = '#263d4a';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(-13, 17 - flap * 0.5);
    ctx.lineTo(-38, 34 - flap);
    ctx.lineTo(-23, 12);
    ctx.closePath();
    ctx.fillStyle = '#263d4a';
    ctx.fill();

    // Dos manchas blancas dorsales
    ctx.fillStyle = '#e9e9df';

    ctx.beginPath();
    ctx.moveTo(7, -5);
    ctx.lineTo(1, -8);
    ctx.lineTo(-5, -10);
    ctx.lineTo(-2, -5);
    ctx.lineTo(5, -3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(1, 8);
    ctx.lineTo(-5, 10);
    ctx.lineTo(-2, 5);
    ctx.lineTo(5, 3);
    ctx.closePath();
    ctx.fill();

    // Cuerno superior recto
    ctx.beginPath();
    ctx.moveTo(13, -5);
    ctx.lineTo(28, -10);
    ctx.lineTo(27, -5);
    ctx.lineTo(16, -1);
    ctx.closePath();
    ctx.fillStyle = '#172630';
    ctx.fill();

    // Cuerno inferior recto
    ctx.beginPath();
    ctx.moveTo(13, 5);
    ctx.lineTo(28, 10);
    ctx.lineTo(27, 5);
    ctx.lineTo(16, 1);
    ctx.closePath();
    ctx.fill();

    // Boca
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(22, 0);
    ctx.strokeStyle = '#080f15';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Ojos
    ctx.fillStyle = '#050b10';

    ctx.beginPath();
    ctx.arc(12, -5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(12, 5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  },
};
