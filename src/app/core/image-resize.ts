export interface PreparedPhoto {
  image: string;
  thumb: string;
  width: number;
  height: number;
}

export const MAX_SIDE = 2048;
const THUMB_SIDE = 480;
const MAX_IMAGE_CHARS = 2_600_000; // ~1.9 MB ya decodificada

/** Abre una foto del celular, ya derecha y a un tamaño manejable. */
export async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return scaledCopy(bitmap, bitmap.width, bitmap.height, MAX_SIDE);
  } finally {
    bitmap.close();
  }
}

/** Toma la foto desde la cámara, recortada igual que se ve en pantalla. */
export function captureVideo(
  video: HTMLVideoElement,
  aspect: number,
  mirrored: boolean,
): HTMLCanvasElement {
  const { videoWidth, videoHeight } = video;
  const cropWidth = Math.min(videoWidth, videoHeight * aspect);
  const cropHeight = cropWidth / aspect;
  // Si la cámara da poca resolución, se agranda un poco para que el marco salga nítido.
  const scale = Math.min(
    MAX_SIDE / Math.max(cropWidth, cropHeight),
    Math.max(1, 1080 / Math.min(cropWidth, cropHeight)),
  );

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cropWidth * scale);
  canvas.height = Math.round(cropHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador no puede procesar la foto');
  if (mirrored) {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(
    video,
    (videoWidth - cropWidth) / 2,
    (videoHeight - cropHeight) / 2,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}

/**
 * Convierte la foto a JPG antes de subirla: una foto de 8 MB queda en unos
 * 500 KB, sube rápido y se sigue viendo bien.
 */
export function encodePhoto(photo: HTMLCanvasElement): PreparedPhoto {
  let quality = 0.86;
  let image = photo.toDataURL('image/jpeg', quality);
  while (image.length > MAX_IMAGE_CHARS && quality > 0.45) {
    quality -= 0.1;
    image = photo.toDataURL('image/jpeg', quality);
  }
  const thumb = scaledCopy(photo, photo.width, photo.height, THUMB_SIDE);
  return {
    image,
    thumb: thumb.toDataURL('image/jpeg', 0.74),
    width: photo.width,
    height: photo.height,
  };
}

function scaledCopy(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  maxSide: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Este navegador no puede procesar la foto');
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Foto de un regalo: basta con que se reconozca, así que se guarda más chica. */
export async function loadWishPhoto(file: File): Promise<string> {
  const photo = await loadPhoto(file);
  return scaledCopy(photo, photo.width, photo.height, 1200).toDataURL('image/jpeg', 0.8);
}
