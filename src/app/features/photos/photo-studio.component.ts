import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { captureVideo, encodePhoto, loadPhoto } from '../../core/image-resize';
import { sharePhoto } from '../../core/share-photo';
import { IconComponent } from '../../shared/icon.component';
import {
  drawFrame,
  FrameAssets,
  FrameId,
  FRAMES,
  frameThumbnail,
  loadFrameAssets,
  paintPhoto,
} from './frames';

type Mode = 'camera' | 'review';
type CameraState = 'starting' | 'ready' | 'unavailable';

const FRAME_KEY = 'xmass2026_frame';
const COUNTDOWN_SECONDS = 3;

/**
 * Cámara navideña a pantalla completa: el marco se ve en vivo, y también sirve
 * para ponérselo a las fotos que ya están en el celular.
 */
@Component({
  selector: 'app-photo-studio',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'close()',
    '(window:resize)': 'onResize()',
  },
  template: `
    <div class="animate-fade-in fixed inset-0 z-[45] flex flex-col bg-night-950" role="dialog" aria-modal="true" aria-label="Cámara navideña">
      <header class="grid shrink-0 grid-cols-[6rem_1fr_6rem] items-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2">
        <button type="button" class="icon-btn" aria-label="Cerrar" [disabled]="progress() !== null" (click)="close()">
          <app-icon name="x" size="h-6 w-6" />
        </button>
        <p class="text-center font-display text-lg font-bold italic">
          @if (mode() === 'camera') {
            Digan whisky
          } @else if (total() > 1) {
            {{ total() }} fotos
          } @else {
            Tu foto
          }
        </p>
        @if (mode() === 'camera') {
          <div class="flex justify-end">
            <button type="button" class="icon-btn" [class.!bg-snow]="useTimer()" [class.!text-night-900]="useTimer()" [attr.aria-pressed]="useTimer()" aria-label="Esperar 3 segundos antes de la foto" (click)="useTimer.set(!useTimer())">
              <app-icon name="clock" size="h-6 w-6" />
            </button>
            <button type="button" class="icon-btn" aria-label="Cambiar de cámara" (click)="flip()">
              <app-icon name="refresh" size="h-6 w-6" />
            </button>
          </div>
        }
      </header>

      <div class="relative min-h-0 flex-1">
        <div class="absolute inset-x-2 inset-y-0 flex items-center justify-center [container-type:size]">
          @if (mode() === 'camera') {
            <div class="relative overflow-hidden rounded-2xl bg-night-800" [style.width]="landscape() ? 'min(100cqw, 133.33cqh)' : 'min(100cqw, 75cqh)'" [style.aspect-ratio]="landscape() ? '4 / 3' : '3 / 4'">
              <video #video autoplay playsinline [muted]="true" class="h-full w-full object-cover" [style.transform]="facing() === 'user' ? 'scaleX(-1)' : null"></video>
              <canvas #overlay class="pointer-events-none absolute inset-0 h-full w-full"></canvas>

              @for (second of countdown() ? [countdown()] : []; track second) {
                <p class="animate-fade-in pointer-events-none absolute inset-0 grid place-items-center font-display text-[9rem] font-bold text-snow [text-shadow:0_4px_30px_rgb(0_0_0/0.7)]" aria-live="assertive">{{ second }}</p>
              }

              @if (cameraState() === 'unavailable') {
                <div class="absolute inset-0 flex flex-col items-center justify-center bg-night-900/95 p-6 text-center">
                  <app-icon name="camera" size="h-12 w-12" />
                  <p class="mt-4 text-lg font-bold">No pude abrir la cámara aquí</p>
                  <p class="meta mt-2 max-w-[17rem]">Toma la foto con la cámara de tu celular y le ponemos el marco igual.</p>
                  <button type="button" class="btn btn-light mt-6" (click)="native.click()">Abrir mi cámara</button>
                </div>
              }
            </div>
          } @else {
            <canvas #preview class="max-h-full max-w-full rounded-2xl" role="img" aria-label="Así queda tu foto"></canvas>
          }
        </div>
      </div>

      <div class="shrink-0 overflow-x-auto py-3 [scrollbar-width:none]">
        <div class="mx-auto flex w-max gap-2 px-3" role="radiogroup" aria-label="Elige el marco">
          @for (option of frames; track option.id) {
            <button type="button" role="radio" class="flex w-[3.75rem] flex-col items-center gap-1.5" [attr.aria-checked]="frame() === option.id" (click)="choose(option.id)">
              <span class="block h-20 w-[3.75rem] overflow-hidden rounded-xl bg-night-700 ring-2 transition duration-200" [class]="frame() === option.id ? 'ring-snow -translate-y-1' : 'ring-transparent opacity-70'">
                @if (thumbnails(); as thumbs) {
                  <img [src]="thumbs[option.id]" alt="" class="h-full w-full object-cover" />
                }
              </span>
              <span class="text-[0.7rem] leading-tight font-bold whitespace-nowrap" [class.text-mist]="frame() !== option.id">{{ option.name }}</span>
            </button>
          }
        </div>
      </div>

      <div class="mx-auto w-full max-w-lg shrink-0 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        @if (mode() === 'camera') {
          <div class="grid grid-cols-3 items-center">
            <button type="button" class="icon-btn justify-self-start" aria-label="Elegir de mi galería" (click)="gallery.click()">
              <app-icon name="image" size="h-7 w-7" />
            </button>
            <button type="button" class="grid h-[4.5rem] w-[4.5rem] place-items-center justify-self-center rounded-full border-4 border-snow transition active:scale-90 disabled:opacity-40" aria-label="Tomar foto" [disabled]="cameraState() !== 'ready' || countdown() > 0" (click)="shoot()">
              <span class="block h-14 w-14 rounded-full bg-berry-600"></span>
            </button>
          </div>
        } @else if (progress(); as p) {
          <div role="status" class="py-1 text-center">
            <p class="font-bold">Subiendo {{ p.total > 1 ? p.current + ' de ' + p.total : 'tu foto' }}</p>
            <div class="mt-3 h-2 overflow-hidden rounded-full bg-glacier-200/15">
              <div class="h-full origin-left rounded-full bg-snow transition-transform duration-500" [style.transform]="'scaleX(' + (p.current - 0.4) / p.total + ')'"></div>
            </div>
          </div>
        } @else {
          <div class="flex gap-2.5">
            <button type="button" class="btn btn-secondary !px-4" aria-label="Tomar otra" (click)="retake()">
              <app-icon name="camera" />
            </button>
            <button type="button" class="btn btn-secondary !px-4" aria-label="Compartir o guardar en mi celular" [disabled]="!shot()" (click)="share()">
              <app-icon name="share" />
            </button>
            <button type="button" class="btn btn-primary flex-1" [disabled]="!shot()" (click)="upload()">
              {{ total() > 1 ? 'Subir ' + total() + ' fotos' : 'Subir al álbum' }}
            </button>
          </div>
        }
      </div>

      <input #gallery type="file" accept="image/*" multiple class="sr-only" tabindex="-1" aria-hidden="true" (change)="pick(gallery)" />
      <input #native type="file" accept="image/*" capture="environment" class="sr-only" tabindex="-1" aria-hidden="true" (change)="pick(native)" />
    </div>
  `,
})
export class PhotoStudioComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);

  /** Fotos elegidas de la galería. Vacío significa que se abre la cámara. */
  readonly files = input<File[]>([]);
  readonly closed = output<void>();
  /** Terminó de subir al menos una foto. */
  readonly uploaded = output<void>();

  readonly frames = FRAMES;
  readonly mode = signal<Mode>('camera');
  readonly frame = signal<FrameId>(savedFrame());
  readonly shot = signal<HTMLCanvasElement | null>(null);
  readonly cameraState = signal<CameraState>('starting');
  readonly facing = signal<'user' | 'environment'>('environment');
  readonly landscape = signal(window.innerWidth > window.innerHeight);
  readonly useTimer = signal(false);
  readonly countdown = signal(0);
  readonly progress = signal<{ current: number; total: number } | null>(null);
  readonly total = computed(() => Math.max(1, this.queue().length));

  private readonly queue = signal<File[]>([]);
  private readonly assets = signal<FrameAssets | null>(null);
  private readonly stream = signal<MediaStream | null>(null);
  private readonly caption = computed(() => this.auth.family()?.alias ?? '');

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly overlay = viewChild<ElementRef<HTMLCanvasElement>>('overlay');
  private readonly preview = viewChild<ElementRef<HTMLCanvasElement>>('preview');

  private timer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  readonly thumbnails = computed(() => {
    const assets = this.assets();
    if (!assets) return null;
    const photo = this.shot();
    const caption = this.caption();
    return Object.fromEntries(
      FRAMES.map(({ id }) => [id, frameThumbnail(photo, id, assets, caption)]),
    ) as Record<FrameId, string>;
  });

  constructor() {
    // Conecta la cámara al video cuando ambos existen.
    effect(() => {
      const video = this.video()?.nativeElement;
      const stream = this.stream();
      if (video && stream && video.srcObject !== stream) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
    });

    // El marco encima de la cámara en vivo.
    effect(() => {
      const canvas = this.overlay()?.nativeElement;
      const assets = this.assets();
      const frame = this.frame();
      const landscape = this.landscape();
      const caption = this.caption();
      if (!canvas || !assets) return;
      canvas.width = landscape ? 1200 : 900;
      canvas.height = landscape ? 900 : 1200;
      const context = canvas.getContext('2d');
      if (context) drawFrame(context, canvas.width, canvas.height, frame, assets, caption);
    });

    // La foto ya tomada, con su marco.
    effect(() => {
      const canvas = this.preview()?.nativeElement;
      const photo = this.shot();
      const frame = this.frame();
      const assets = this.assets();
      const caption = this.caption();
      if (canvas && photo) paintPhoto(canvas, photo, frame, assets, caption);
    });
  }

  async ngOnInit(): Promise<void> {
    document.body.style.overflow = 'hidden';
    loadFrameAssets()
      .then((assets) => this.assets.set(assets))
      .catch((error: unknown) => this.feedback.error(error, 'No se pudieron cargar los marcos.'));

    if (this.files().length > 0) {
      this.mode.set('review');
      await this.review(this.files());
    } else {
      await this.startCamera();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cancelCountdown();
    this.stopCamera();
    document.body.style.overflow = '';
  }

  close(): void {
    if (this.progress() === null) this.closed.emit();
  }

  onResize(): void {
    this.landscape.set(window.innerWidth > window.innerHeight);
  }

  choose(frame: FrameId): void {
    this.frame.set(frame);
    localStorage.setItem(FRAME_KEY, frame);
  }

  async flip(): Promise<void> {
    this.cancelCountdown();
    this.facing.update((side) => (side === 'user' ? 'environment' : 'user'));
    await this.startCamera();
  }

  shoot(): void {
    if (!this.useTimer()) {
      this.capture();
      return;
    }
    this.countdown.set(COUNTDOWN_SECONDS);
    this.timer = setInterval(() => {
      this.countdown.update((n) => n - 1);
      if (this.countdown() <= 0) {
        this.cancelCountdown();
        this.capture();
      }
    }, 1000);
  }

  async retake(): Promise<void> {
    this.queue.set([]);
    this.shot.set(null);
    this.mode.set('camera');
    await this.startCamera();
  }

  async pick(picker: HTMLInputElement): Promise<void> {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (files.length > 0) await this.review(files);
  }

  async share(): Promise<void> {
    const photo = this.shot();
    if (!photo) return;
    await this.feedback.run(async () => {
      const canvas = document.createElement('canvas');
      paintPhoto(canvas, photo, this.frame(), this.assets(), this.caption());
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!blob) throw new Error('No se pudo preparar la foto');
      await sharePhoto(blob, `navidad-2026-${Date.now()}.jpg`);
    });
  }

  async upload(): Promise<void> {
    const first = this.shot();
    if (!first || this.progress()) return;
    const queue = this.queue();
    const total = this.total();
    let done = 0;
    let failure: unknown = null;

    for (let i = 0; i < total; i++) {
      this.progress.set({ current: i + 1, total });
      try {
        const photo = i === 0 ? first : await loadPhoto(queue[i]);
        const canvas = document.createElement('canvas');
        paintPhoto(canvas, photo, this.frame(), this.assets(), this.caption());
        await this.api.uploadPhoto(encodePhoto(canvas));
        done++;
      } catch (error) {
        failure = error;
      }
    }
    this.progress.set(null);

    if (done === 0) {
      // Se queda en la pantalla para poder intentar otra vez sin perder la foto.
      this.feedback.error(failure, 'No se pudo subir. Intenta otra vez.');
      return;
    }
    if (failure) this.feedback.error(failure, `Subieron ${done} de ${total}.`);
    else this.feedback.success(done === 1 ? 'Ya está en el álbum' : `${done} fotos en el álbum`);
    this.uploaded.emit();
  }

  private async review(files: File[]): Promise<void> {
    try {
      const first = await loadPhoto(files[0]);
      this.cancelCountdown();
      this.stopCamera();
      this.queue.set(files);
      this.shot.set(first);
      this.mode.set('review');
    } catch (error) {
      this.feedback.error(error, 'No pude abrir esa foto. Prueba con otra.');
      if (!this.shot() && this.mode() === 'review') this.closed.emit();
    }
  }

  private async startCamera(): Promise<void> {
    this.stopCamera();
    this.cameraState.set('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: this.facing() }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      // Mientras pedía permiso pudieron cerrar la cámara.
      if (this.destroyed || this.mode() !== 'camera') {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream.set(stream);
      this.cameraState.set('ready');
    } catch {
      this.cameraState.set('unavailable');
    }
  }

  private stopCamera(): void {
    this.stream()?.getTracks().forEach((track) => track.stop());
    this.stream.set(null);
  }

  private capture(): void {
    const video = this.video()?.nativeElement;
    if (!video?.videoWidth) return;
    const photo = captureVideo(video, this.landscape() ? 4 / 3 : 3 / 4, this.facing() === 'user');
    this.queue.set([]);
    this.shot.set(photo);
    this.mode.set('review');
    this.stopCamera();
  }

  private cancelCountdown(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.countdown.set(0);
  }
}

function savedFrame(): FrameId {
  const saved = localStorage.getItem(FRAME_KEY);
  return FRAMES.find((f) => f.id === saved)?.id ?? 'guirnalda';
}
