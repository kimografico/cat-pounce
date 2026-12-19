const POINTER_KEY = 'cat-pounce:pointer';

/** Devuelve el último puntero elegido, o null si no hay preferencia guardada. */
export function loadPointerId(): string | null {
  try {
    return globalThis.localStorage?.getItem(POINTER_KEY) ?? null;
  } catch {
    // Almacenamiento bloqueado: se usa el puntero por defecto.
    return null;
  }
}

/** Guarda el puntero elegido para recuperarlo al recargar. */
export function savePointerId(id: string): void {
  try {
    globalThis.localStorage?.setItem(POINTER_KEY, id);
  } catch {
    // Sin almacenamiento, el puntero simplemente no se recuerda.
  }
}
