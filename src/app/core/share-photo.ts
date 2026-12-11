/** Guarda el archivo en el dispositivo. */
export function downloadFile(file: Blob, filename: string): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * En el celular abre el menú de compartir (WhatsApp, guardar en la galería);
 * en la computadora descarga el archivo.
 */
export async function sharePhoto(photo: Blob, filename: string): Promise<void> {
  const file = new File([photo], filename, { type: photo.type || 'image/jpeg' });
  const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // Cerrar el menú no es un error; cualquier otra cosa cae en la descarga.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }

  downloadFile(file, filename);
}
