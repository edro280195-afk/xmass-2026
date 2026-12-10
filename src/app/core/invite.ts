const INVITE_KEY = 'xmass2026_invite';

export function getInviteCode(): string {
  return localStorage.getItem(INVITE_KEY) ?? '';
}

export function saveInviteCode(code: string): void {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean) localStorage.setItem(INVITE_KEY, clean);
}

export function clearInviteCode(): void {
  localStorage.removeItem(INVITE_KEY);
}

/** Si llegaron desde el enlace de WhatsApp, guarda el código y limpia la dirección. */
export function captureInviteFromUrl(): void {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('invitacion');
  if (!code) return;

  saveInviteCode(code);
  url.searchParams.delete('invitacion');
  window.history.replaceState(window.history.state, '', url);
}

export function inviteLink(code: string): string {
  return `${window.location.origin}/?invitacion=${encodeURIComponent(code)}`;
}

export function whatsappInviteUrl(code: string): string {
  const message = `Nos vemos en Navidad. Entra aquí para confirmar quién va, apartar qué llevas y sacar tu amigo secreto: ${inviteLink(code)}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
