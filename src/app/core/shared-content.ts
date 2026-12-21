const SHARED_KEY = 'xmass2026_shared';

/**
 * Cuando la app instalada recibe algo con "Compartir" (por ejemplo un producto
 * desde Mercado Libre), se guarda para ofrecerlo en la lista de regalos.
 */
export function captureSharedFromUrl(): void {
  const url = new URL(window.location.href);
  if (url.pathname !== '/compartir') return;

  // Muchas apps mandan el enlace dentro del texto y además aparte: no se repite.
  let shared = '';
  for (const key of ['text', 'url', 'title']) {
    const part = url.searchParams.get(key)?.trim() ?? '';
    if (part && !shared.includes(part)) shared = shared ? `${shared} ${part}` : part;
  }
  if (shared) sessionStorage.setItem(SHARED_KEY, shared.slice(0, 2000));
  window.history.replaceState(null, '', '/intercambio');
}

/** Devuelve (una sola vez) lo que se compartió. */
export function takeSharedText(): string {
  const shared = sessionStorage.getItem(SHARED_KEY) ?? '';
  sessionStorage.removeItem(SHARED_KEY);
  return shared;
}

/** Limpia cualquier texto compartido al cerrar sesión para aislar tenants. */
export function clearSharedText(): void {
  sessionStorage.removeItem(SHARED_KEY);
}
