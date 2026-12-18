/**
 * Un puntero dibuja centrado en (0, 0) y mirando a la derecha, visto desde arriba.
 * `time` está en segundos y `speed` es la velocidad del punto en px/s.
 */
export interface Pointer {
  id: string;
  name: string;
  rotates: boolean;
  draw(ctx: CanvasRenderingContext2D, time: number, speed: number): void;
}
