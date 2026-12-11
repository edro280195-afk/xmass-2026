import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';

/** "Eduardo (Organizador)" -> "Eduardo" */
export function firstName(fullName: string | null | undefined): string {
  const words = (fullName ?? '').replace(/\(.*?\)/g, '').trim().split(/\s+/);
  // "Abuela Lupe" o "Tía Chayo": con solo la primera palabra no se sabe quién es.
  if (words.length > 1 && FAMILY_TITLES.test(words[0])) return `${words[0]} ${words[1]}`;
  return words[0] ?? '';
}

const FAMILY_TITLES = /^(abuel[oa]|abuelit[oa]|bisabuel[oa]|t[ií][oa]|prim[oa]|mam[aá]|pap[aá]|don|doña)$/i;

/** "Eduardo (Organizador)" -> "Eduardo" pero conserva apellidos. */
export function cleanName(fullName: string | null | undefined): string {
  return (fullName ?? '').replace(/\(.*?\)/g, '').trim();
}

/** ['Ana', 'Luis', 'Sofi'] -> "Ana, Luis y Sofi" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export interface EventDateLabels {
  weekdayAndDay: string; // "Jueves 24"
  month: string; // "de diciembre"
  time: string; // "8:00 p.m."
  short: string; // "jueves 24 de diciembre"
}

export function eventDateLabels(iso: string): EventDateLabels {
  const date = new Date(iso);
  const weekday = new Intl.DateTimeFormat('es-MX', { weekday: 'long' }).format(date);
  const month = new Intl.DateTimeFormat('es-MX', { month: 'long' }).format(date);
  const time = new Intl.DateTimeFormat('es-MX', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  const day = date.getDate();

  return {
    weekdayAndDay: `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}`,
    month: `de ${month}`,
    time,
    short: `${weekday} ${day} de ${month}`,
  };
}

/** "19:30" -> "7:30 p.m." (si no es una hora, se deja como está). */
export function formatClock(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time;
  const hour = Number(match[1]) % 24;
  const suffix = hour < 12 ? 'a.m.' : 'p.m.';
  return `${hour % 12 === 0 ? 12 : hour % 12}:${match[2]} ${suffix}`;
}

/** Días de calendario que faltan (0 = es hoy, negativo = ya pasó). */
export function daysUntil(iso: string, now = new Date()): number {
  const target = new Date(iso);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(target) - startOf(now)) / 86_400_000);
}

export function countdownLabel(days: number): string {
  if (days > 1) return `Faltan ${days} días`;
  if (days === 1) return 'Es mañana';
  if (days === 0) return 'Es hoy';
  return 'Gracias por venir';
}

/** Mensaje entendible a partir de cualquier error del API. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No hay conexión con el servidor. Revisa tu internet.';
    const message = (error.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

export interface PlaceInfo {
  name: string;
  address: string;
  mapsUrl: string | null;
  wazeUrl: string | null;
}

// Textos y enlaces de ejemplo que trae la base recién creada: no se muestran.
const PLACEHOLDER_LINKS = ['https://maps.google.com', 'https://waze.com'];
const PLACEHOLDER_TEXT = /^(agrega aqu[ií]|por confirmar)/i;

/** Datos del lugar listos para mostrar. Si no hay enlace de mapa, lo arma con la dirección. */
export function placeInfo(event: {
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  wazeUrl: string;
}): PlaceInfo {
  const address = PLACEHOLDER_TEXT.test(event.locationAddress) ? '' : event.locationAddress;
  const real = (url: string) =>
    url && !PLACEHOLDER_LINKS.includes(url.replace(/\/$/, '')) ? url : null;

  return {
    name: event.locationName.replace(/\s*\(por confirmar[^)]*\)/i, '') || 'Lugar por confirmar',
    address,
    mapsUrl:
      real(event.mapsUrl) ??
      (address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
        : null),
    wazeUrl: real(event.wazeUrl),
  };
}

/** Convierte una ruta del API (por ejemplo de una foto) en dirección completa. */
export function mediaUrl(path: string): string {
  // Las fotos en la nube ya traen su dirección completa.
  if (path.startsWith('https://')) return path;
  return `${environment.apiUrl}${path}`;
}

const STORES: Array<[RegExp, string]> = [
  [/(^|\.)mercadolibre\.|(^|\.)mercadolivre\.|(^|\.)meli\.la$/, 'Mercado Libre'],
  [/(^|\.)amazon\.|(^|\.)amzn\.|^a\.co$/, 'Amazon'],
  [/(^|\.)liverpool\.com\.mx$/, 'Liverpool'],
  [/(^|\.)walmart\./, 'Walmart'],
  [/(^|\.)coppel\.com$/, 'Coppel'],
  [/(^|\.)shein\./, 'Shein'],
  [/(^|\.)temu\.com$/, 'Temu'],
];

/** "https://articulo.mercadolibre.com.mx/..." -> "Mercado Libre" */
export function storeName(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'la tienda';
  }
  return STORES.find(([pattern]) => pattern.test(host))?.[1] ?? host;
}
