/**
 * Motor de cámara móvil/escritorio:
 * - Negocia sensor 4:3 real (1920×1440) con respaldo HD para evitar recorte excesivo.
 * - Pide cámara y micrófono juntos la primera vez y suelta el micrófono al instante hasta grabar video.
 * - Soporta giro de cámara, zoom por hardware + lente gran angular (0.5×) + zoom digital suave.
 * - Soporta linterna (torch) en cámara trasera cuando el hardware la expone.
 */

export type FacingMode = 'user' | 'environment';
export type MicState = 'unknown' | 'granted' | 'denied' | 'none';

const ULTRA_WIDE = /ultra[\s-]?wide|ultrawide|ultra[\s-]?angular|gran[\s-]?angular|\b0[.,][56]x?\b/i;
const FRONT = /front|user|frontal|delantera|selfie/i;

export async function queryPermissionState(name: 'camera' | 'microphone'): Promise<PermissionState | 'unknown'> {
  try {
    const status = await navigator.permissions.query({ name: name as PermissionName });
    return status.state;
  } catch {
    return 'unknown';
  }
}

export class CameraEngine {
  stream: MediaStream | null = null;
  private audioStream: MediaStream | null = null;

  facing: FacingMode = 'user';
  mirror = true;
  canFlip = false;
  canTorch = false;
  torchOn = false;
  micState: MicState = 'unknown';

  zoom = 1;
  digitalZoom = 1;
  private hwZoom: { min: number; max: number } | null = null;
  private ultraId: string | null = null;
  private usingUltra = false;

  constructor(private readonly video: HTMLVideoElement) {}

  static get supported(): boolean {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  async start(facing: FacingMode = this.facing): Promise<void> {
    this.zoom = 1;
    this.digitalZoom = 1;
    this.usingUltra = false;
    this.torchOn = false;
    await this.open(facing, null);
  }

  async flip(): Promise<void> {
    await this.start(this.facing === 'user' ? 'environment' : 'user');
  }

  stop(): void {
    this.closeStream();
    this.torchOn = false;
    this.canTorch = false;
    this.video.srcObject = null;
  }

  private closeStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  private async open(facing: FacingMode, deviceId: string | null): Promise<void> {
    this.closeStream();
    const video: MediaTrackConstraints = {
      width: { ideal: 1920 },
      height: { ideal: 1440 },
      frameRate: { ideal: 30 },
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: facing } }),
    };

    let stream = await this.acquire(video);
    if (isLowRes(stream)) {
      try {
        const hd = await this.acquire({ ...video, height: { ideal: 1080 } });
        stream.getTracks().forEach((t) => t.stop());
        stream = hd;
      } catch {
        // Conserva el stream original si 1080p falla.
      }
    }

    const settings = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
    this.facing =
      (settings.facingMode as FacingMode | undefined) ||
      (facing === 'environment' && /Android|iPhone|iPad/i.test(navigator.userAgent)
        ? 'environment'
        : 'user');
    this.mirror = this.facing !== 'environment';

    await this.probeCapabilities(stream);

    this.stream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    await this.video.play();
    await waitForVideoReady(this.video);
  }

  /** Pide cámara y micrófono juntos la primera vez; suelta el micrófono hasta grabar video. */
  private async acquire(video: MediaTrackConstraints): Promise<MediaStream> {
    const gum = (c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c);
    if (this.micState !== 'unknown') return gum({ video, audio: false });
    try {
      const s = await gum({ video, audio: true });
      this.micState = 'granted';
      s.getAudioTracks().forEach((t) => {
        t.stop();
        s.removeTrack(t);
      });
      return s;
    } catch (error) {
      const name = (error as DOMException)?.name;
      if (name === 'OverconstrainedError') throw error;
      const camState = await queryPermissionState('camera');
      if (camState === 'denied' || camState === 'prompt') throw error;
      const s = await gum({ video, audio: false });
      this.micState = name === 'NotFoundError' ? 'none' : 'denied';
      return s;
    }
  }

  private async probeCapabilities(stream: MediaStream): Promise<void> {
    const track = stream.getVideoTracks()[0];
    const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
      zoom?: { min?: number; max?: number };
      torch?: boolean;
    };
    this.hwZoom =
      caps.zoom && Number.isFinite(caps.zoom.max)
        ? { min: caps.zoom.min ?? 1, max: caps.zoom.max! }
        : null;
    this.canTorch = this.facing === 'environment' && Boolean(caps.torch);
    this.torchOn = false;

    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'videoinput',
      );
      this.canFlip = devices.length > 1;
      const ultra =
        this.facing === 'environment'
          ? devices.find((d) => ULTRA_WIDE.test(d.label) && !FRONT.test(d.label))?.deviceId ?? null
          : null;
      if (ultra) this.ultraId = ultra;
      else if (!this.usingUltra) this.ultraId = null;
    } catch {
      this.canFlip = false;
      if (!this.usingUltra) this.ultraId = null;
    }
  }

  private hwReaches(level: number): boolean {
    return Boolean(this.hwZoom && this.hwZoom.min <= Math.max(level, 0.75));
  }

  needsLensSwitch(level: number): boolean {
    const needUltra = level < 1 && !this.hwReaches(level) && Boolean(this.ultraId);
    return needUltra !== this.usingUltra;
  }

  async setZoom(level: number): Promise<void> {
    const clamped = Math.max(0.5, Math.min(4, level));
    const needUltra = clamped < 1 && !this.hwReaches(clamped) && Boolean(this.ultraId);
    if (needUltra !== this.usingUltra) {
      this.usingUltra = needUltra;
      await this.open(this.facing, needUltra ? this.ultraId : null);
    }

    let digital = Math.max(1, clamped);
    if (this.usingUltra) {
      digital = 1;
    } else if (clamped < 1) {
      const target = this.hwReaches(clamped) ? Math.max(clamped, this.hwZoom!.min) : clamped;
      await this.applyHardwareZoom(target);
      digital = 1;
    } else if (this.hwZoom) {
      const hw = Math.min(Math.max(clamped, this.hwZoom.min), this.hwZoom.max);
      digital = Math.max(1, clamped / hw);
      if (!(await this.applyHardwareZoom(hw))) {
        this.hwZoom = null;
        digital = Math.max(1, clamped);
      }
    } else {
      if (this.zoom < 1) await this.applyHardwareZoom(1);
      digital = Math.max(1, clamped);
    }

    this.zoom = clamped;
    this.digitalZoom = digital;
  }

  async toggleTorch(): Promise<boolean> {
    if (!this.canTorch) return false;
    const track = this.stream?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return false;
    const next = !this.torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      this.torchOn = next;
      return next;
    } catch {
      this.canTorch = false;
      this.torchOn = false;
      return false;
    }
  }

  private async applyHardwareZoom(value: number): Promise<boolean> {
    const track = this.stream?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return false;
    try {
      await track.applyConstraints({
        advanced: [{ zoom: value } as MediaTrackConstraintSet],
      });
      return true;
    } catch {
      try {
        await track.applyConstraints({ zoom: value } as MediaTrackConstraints);
        return true;
      } catch {
        return false;
      }
    }
  }

  /** Obtiene pista de audio con cancelación de eco para grabar video con sonido limpio. */
  async getAudioTrack(): Promise<MediaStreamTrack | null> {
    if (this.micState === 'denied' || this.micState === 'none') return null;
    try {
      if (!this.audioStream || !this.audioStream.getAudioTracks().some((t) => t.readyState === 'live')) {
        this.audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        });
        this.micState = 'granted';
      }
      return this.audioStream.getAudioTracks()[0] ?? null;
    } catch (error) {
      this.micState = (error as DOMException)?.name === 'NotFoundError' ? 'none' : 'denied';
      return null;
    }
  }

  releaseAudio(): void {
    this.audioStream?.getTracks().forEach((t) => t.stop());
    this.audioStream = null;
  }
}

function isLowRes(stream: MediaStream): boolean {
  const s = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
  return Boolean(s.width && s.height) && Math.min(s.width!, s.height!) < 720;
}

function waitForVideoReady(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve) => {
    if (video.videoWidth > 0) {
      resolve();
      return;
    }
    const done = () => {
      video.removeEventListener('loadedmetadata', done);
      resolve();
    };
    video.addEventListener('loadedmetadata', done);
    setTimeout(done, 2500);
  });
}

export function cameraPermissionSteps(): string[] {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return [
      'Toca el botón "aA" o el ícono junto a la dirección arriba en Safari.',
      'Entra a "Ajustes del sitio web".',
      'En Cámara y Micrófono elige "Permitir".',
      'Regresa aquí y toca "Intentar de nuevo".',
    ];
  }
  if (/Android/i.test(ua)) {
    return [
      'Toca el ícono de ajustes o candado junto a la dirección.',
      'Entra a "Permisos".',
      'Activa Cámara y Micrófono.',
      'Regresa aquí y toca "Intentar de nuevo".',
    ];
  }
  return [
    'Haz clic en el ícono de cámara o candado junto a la dirección.',
    'Permite acceso a la Cámara y el Micrófono para este sitio.',
    'Toca "Intentar de nuevo".',
  ];
}
