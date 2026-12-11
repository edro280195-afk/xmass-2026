/** Enlace que abre WhatsApp con el mensaje ya escrito; la persona elige a quién. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export type ShareResult = 'shared' | 'copied' | 'failed';

/**
 * Abre el menú de compartir del celular (Messenger, mensajes, correo...).
 * Si el aparato no lo tiene, copia el texto para pegarlo a mano.
 */
export async function shareText(text: string): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (error) {
      // Cerrar el menú no es un error; cualquier otra cosa cae en copiar.
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
