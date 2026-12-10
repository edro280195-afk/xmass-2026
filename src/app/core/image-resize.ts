export interface PreparedPhoto {
  image: string;
  thumb: string;
  width: number;
  height: number;
}

const MAX_SIDE = 1600;
const THUMB_SIDE = 420;
const MAX_IMAGE_CHARS = 2_400_000; // ~1.8 MB ya decodificada

/**
 * Reduce la foto en el propio celular antes de subirla: una foto de 8 MB
 * queda en unos 300 KB, sube rápido y no llena la base de datos.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    let quality = 0.82;
    let main = drawScaled(bitmap, MAX_SIDE, quality);
    while (main.dataUrl.length > MAX_IMAGE_CHARS && quality > 0.45) {
      quality -= 0.12;
      main = drawScaled(bitmap, MAX_SIDE, quality);
    }
    const thumb = drawScaled(bitmap, THUMB_SIDE, 0.74);
    return { image: main.dataUrl, thumb: thumb.dataUrl, width: main.width, height: main.height };
  } finally {
    bitmap.close();
  }
}

function drawScaled(bitmap: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador no puede procesar la foto');
  context.drawImage(bitmap, 0, 0, width, height);

  return { dataUrl: canvas.toDataURL('image/jpeg', quality), width, height };
}
