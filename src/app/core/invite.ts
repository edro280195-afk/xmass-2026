const INVITE_KEY = 'xmass2026_invite';
/** Código que llegó por QR o enlace en esta visita. */
const SCANNED_KEY = 'xmass2026_scanned';

export function cleanInviteCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** "ABCD2345" -> "ABCD-2345", que se dicta y se copia más fácil. */
export function formatInviteCode(code: string): string {
  const clean = cleanInviteCode(code);
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

export function getInviteCode(): string {
  return localStorage.getItem(INVITE_KEY) ?? '';
}

export function saveInviteCode(code: string): void {
  const clean = cleanInviteCode(code);
  if (clean) localStorage.setItem(INVITE_KEY, clean);
}

export function clearInviteCode(): void {
  localStorage.removeItem(INVITE_KEY);
}

/** Si llegaron desde el QR o un enlace, guarda el código y limpia la dirección. */
export function captureInviteFromUrl(): void {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('invitacion');
  if (!code) return;

  saveInviteCode(code);
  sessionStorage.setItem(SCANNED_KEY, cleanInviteCode(code));
  url.searchParams.delete('invitacion');
  window.history.replaceState(window.history.state, '', url);
}

/** Devuelve (una sola vez) el código que se escaneó al abrir la app. */
export function takeScannedCode(): string {
  const code = sessionStorage.getItem(SCANNED_KEY) ?? '';
  sessionStorage.removeItem(SCANNED_KEY);
  return code;
}

export function inviteLink(code: string): string {
  return `${window.location.origin}/?invitacion=${encodeURIComponent(cleanInviteCode(code))}`;
}
