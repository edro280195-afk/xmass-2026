/**
 * Captura de foto, collage 2×2 y video (10, 15 y 30 s) con el marco navideño
 * y los textos personalizados horneados en alta calidad, más señales de audio/háptica.
 */

export const PHOTO_W = 1080;
export const PHOTO_H = 1440;
export const VIDEO_W = 720;
export const VIDEO_H = 960;

export type VideoDurationSec = 10 | 15 | 30;
export const VIDEO_DURATIONS: readonly VideoDurationSec[] = [10, 15, 30];

export interface VideoCaptureResult {
  blob: Blob;
  thumbDataUrl: string;
  mimeType: string;
  ext: 'mp4' | 'webm';
  width: number;
  height: number;
  durationMs: number;
  landscape: boolean;
}

export interface VideoRecordingHandle {
  stop: () => Promise<VideoCaptureResult>;
  cancel: () => void;
  done: Promise<VideoCaptureResult>;
}

/** Dibuja `source` cubriendo todo el destino (object-fit: cover), con espejo y zoom digital. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  dw: number,
  dh: number,
  mirror = false,
  zoom = 1,
): void {
  const sw =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const sh =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;
  if (!sw || !sh) return;

  const scale = Math.max(dw / sw, dh / sh) * Math.max(1, zoom);
  const rw = sw * scale;
  const rh = sh * scale;

  ctx.save();
  if (mirror) {
    ctx.translate(dw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, (dw - rw) / 2, (dh - rh) / 2, rw, rh);
  ctx.restore();
}

/** Toma una imagen limpia (sin marco) desde el video en vivo para foto o collage. */
export function grabCleanStill(
  video: HTMLVideoElement,
  landscape: boolean,
  mirror: boolean,
  zoom = 1,
  halfRes = false,
): HTMLCanvasElement {
  const baseW = landscape ? PHOTO_H : PHOTO_W;
  const baseH = landscape ? PHOTO_W : PHOTO_H;
  const w = halfRes ? baseW / 2 : baseW;
  const h = halfRes ? baseH / 2 : baseH;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (ctx) drawCover(ctx, video, w, h, mirror, zoom);
  return canvas;
}

/** Arma un lienzo limpio 2×2 con las 4 tomas del collage (sin marco, para poder cambiar de marco en revisión). */
export function composeCleanCollage(
  stills: HTMLCanvasElement[],
  landscape: boolean,
): HTMLCanvasElement {
  const w = landscape ? PHOTO_H : PHOTO_W;
  const h = landscape ? PHOTO_W : PHOTO_H;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  ctx.fillStyle = '#071a3e';
  ctx.fillRect(0, 0, w, h);

  const gap = 14;
  const margin = landscape ? 36 : 40;
  const cw = (w - margin * 2 - gap) / 2;
  const ch = (h - margin * 2 - gap) / 2;

  stills.slice(0, 4).forEach((still, i) => {
    const x = margin + (i % 2) * (cw + gap);
    const y = margin + Math.floor(i / 2) * (ch + gap);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();
    drawCover(ctx, still, cw, ch, false, 1);
    ctx.restore();
  });

  return canvas;
}

export function pickVideoMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

function makeVideoThumbDataUrl(canvas: HTMLCanvasElement): string {
  const landscape = canvas.width > canvas.height;
  const tw = landscape ? 480 : 360;
  const th = landscape ? 360 : 480;
  const thumb = document.createElement('canvas');
  thumb.width = tw;
  thumb.height = th;
  const ctx = thumb.getContext('2d', { alpha: false });
  ctx?.drawImage(canvas, 0, 0, tw, th);
  return thumb.toDataURL('image/jpeg', 0.78);
}

/**
 * Graba cámara + marco navideño (con texto personalizado) + audio en 10, 15 o 30 s.
 * Ajusta el bitrate automáticamente para mantener calidad nítida y subida rápida.
 */
export function startVideoRecording(opts: {
  source: HTMLVideoElement;
  mirror: boolean;
  overlay: HTMLCanvasElement;
  audioTrack: MediaStreamTrack | null;
  maxSeconds: VideoDurationSec;
  getZoom: () => number;
  onTick?: (elapsedMs: number) => void;
}): VideoRecordingHandle {
  const landscape = opts.overlay.width > opts.overlay.height;
  const vw = landscape ? VIDEO_H : VIDEO_W;
  const vh = landscape ? VIDEO_W : VIDEO_H;
  const maxMs = opts.maxSeconds * 1000;

  const canvas = document.createElement('canvas');
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const scaledOverlay = document.createElement('canvas');
  scaledOverlay.width = vw;
  scaledOverlay.height = vh;
  scaledOverlay.getContext('2d')?.drawImage(opts.overlay, 0, 0, vw, vh);

  let running = true;
  let raf = 0;
  let thumbDataUrl = '';
  let thumbTaken = false;
  const t0 = performance.now();

  // Bitrate equilibrado: 30 s queda en ~7.5 MB (subida fluida incluso en datos móviles).
  const videoBitsPerSecond = opts.maxSeconds >= 30 ? 2_000_000 : 2_600_000;

  const stream = canvas.captureStream(30);
  if (opts.audioTrack) stream.addTrack(opts.audioTrack);

  const mimeType = pickVideoMime() ?? '';
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  let resolveDone!: (value: VideoCaptureResult) => void;
  let rejectDone!: (reason?: unknown) => void;
  let cancelled = false;

  const done = new Promise<VideoCaptureResult>((res, rej) => {
    resolveDone = res;
    rejectDone = rej;
  });

  const finish = () => {
    if (recorder.state !== 'inactive') recorder.stop();
  };

  const draw = () => {
    if (!running) return;
    drawCover(ctx, opts.source, vw, vh, opts.mirror, opts.getZoom());
    ctx.drawImage(scaledOverlay, 0, 0);

    const elapsed = performance.now() - t0;
    if (!thumbTaken && elapsed > 500) {
      thumbTaken = true;
      thumbDataUrl = makeVideoThumbDataUrl(canvas);
    }
    opts.onTick?.(elapsed);
    if (elapsed >= maxMs) {
      finish();
      return;
    }
    raf = requestAnimationFrame(draw);
  };

  recorder.onstop = () => {
    running = false;
    cancelAnimationFrame(raf);
    stream.getVideoTracks().forEach((t) => t.stop());

    if (cancelled) {
      rejectDone(new Error('cancelado'));
      return;
    }
    const cleanType = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
    const blob = new Blob(chunks, { type: cleanType });
    if (!thumbDataUrl) thumbDataUrl = makeVideoThumbDataUrl(canvas);
    resolveDone({
      blob,
      thumbDataUrl,
      mimeType: cleanType,
      ext: cleanType.includes('mp4') ? 'mp4' : 'webm',
      width: vw,
      height: vh,
      durationMs: Math.round(performance.now() - t0),
      landscape,
    });
  };

  recorder.onerror = () => {
    running = false;
    cancelAnimationFrame(raf);
    rejectDone(new Error('No se pudo grabar el video'));
  };

  recorder.start(250);
  raf = requestAnimationFrame(draw);

  return {
    stop: () => {
      finish();
      return done;
    },
    cancel: () => {
      cancelled = true;
      running = false;
      cancelAnimationFrame(raf);
      if (recorder.state !== 'inactive') recorder.stop();
    },
    done,
  };
}

// ---------- Audio táctil (sin archivos externos) y vibración ----------

let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

export function playBeep(enabled: boolean, freq = 820, duration = 0.1, gain = 0.12): void {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  vol.gain.setValueAtTime(0.001, now);
  vol.gain.exponentialRampToValueAtTime(gain, now + 0.015);
  vol.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(vol).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playShutter(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.065);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const vol = ctx.createGain();
  vol.gain.value = 0.28;
  src.connect(filter).connect(vol).connect(ctx.destination);
  src.start(now);
}

export function haptic(ms = 14): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // No soportado en iOS Safari; no afecta.
  }
}

export function formatTimerClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
