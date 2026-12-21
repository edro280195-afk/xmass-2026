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
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { encodePhoto, loadPhoto } from '../../core/image-resize';
import { EventConfig } from '../../core/models';
import { sharePhoto } from '../../core/share-photo';
import { TenantStateService } from '../../core/tenant-state.service';
import { IconComponent } from '../../shared/icon.component';
import { CameraEngine, cameraPermissionSteps, queryPermissionState } from './camera-engine';
import {
  drawFrame,
  FRAME_PHRASES,
  FrameAssets,
  FrameFontStyle,
  FrameId,
  FRAMES,
  FrameText,
  frameThumbnail,
  loadFrameAssets,
  paintPhoto,
} from './frames';
import {
  composeCleanCollage,
  formatTimerClock,
  grabCleanStill,
  haptic,
  PHOTO_H,
  PHOTO_W,
  pickVideoMime,
  playBeep,
  playShutter,
  sleep,
  startVideoRecording,
  VIDEO_DURATIONS,
  VideoCaptureResult,
  VideoDurationSec,
  VideoRecordingHandle,
} from './studio-capture';

type ScreenMode = 'camera' | 'review';
type CaptureMode = 'photo' | 'collage' | 'video';
type CameraStatus = 'starting' | 'ready' | 'error';
type OpenPanel = 'none' | 'frames' | 'text';

const TIMER_OPTIONS = [0, 3, 5] as const;
type TimerSec = (typeof TIMER_OPTIONS)[number];
const ZOOM_LEVELS = [0.5, 1, 2, 3] as const;
const RING_CIRCUMFERENCE = 289;

const KEY_FRAME = 'studio_frame';
const KEY_TIMER = 'studio_timer';
const KEY_VIDEO_SEC = 'studio_video_sec';
const KEY_SOUND = 'studio_sound';
const KEY_TITLE = 'studio_title';
const KEY_SUBTITLE = 'studio_subtitle';
const KEY_FONT = 'studio_font';

/**
 * Estudio fotográfico y de video navideño a pantalla completa:
 * - Foto en alta resolución, Collage 2×2 (4 tomas) y Video con audio de 10, 15 o 30 s.
 * - 8 marcos artísticos navideños + texto totalmente personalizable en tiempo real.
 * - Zoom (0.5× a 3× + pellizco), linterna, temporizador, swipe de marcos y aislamiento total por tenant.
 */
@Component({
  selector: 'app-photo-studio',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(window:resize)': 'onResize()',
    '(window:orientationchange)': 'onResize()',
  },
  template: `
    <div
      class="fixed inset-0 z-50 flex h-[100dvh] w-screen overflow-hidden bg-night-950 select-none"
      [class]="landscape() ? 'flex-row' : 'flex-col'"
      role="dialog"
      aria-modal="true"
      aria-label="Cámara navideña"
    >
      <!-- Barra superior (vertical) / Carril izquierdo (horizontal) -->
      <header
        class="flex shrink-0 items-center justify-between gap-2"
        [class]="
          landscape()
            ? 'w-[4.25rem] flex-col py-2.5 pr-1.5 pl-[max(env(safe-area-inset-left),0.65rem)]'
            : 'flex-row px-3 pt-[calc(env(safe-area-inset-top)+0.45rem)] pb-2'
        "
      >
        <button
          type="button"
          class="icon-btn shrink-0 bg-night-900/75"
          [class]="landscape() ? '!h-10 !w-10' : ''"
          aria-label="Cerrar cámara"
          [disabled]="uploading()"
          (click)="close()"
        >
          <app-icon name="x" [size]="landscape() ? 'h-5 w-5' : 'h-6 w-6'" />
        </button>

        @if (screen() === 'camera') {
          <div
            class="flex items-center gap-1.5"
            [class]="landscape() ? 'flex-col' : 'flex-row'"
          >
            <button
              type="button"
              class="flex items-center justify-center rounded-full border text-xs font-bold transition active:scale-95"
              [class]="
                (landscape() ? 'h-10 w-10 px-0' : 'h-10 gap-1.5 px-3') +
                ' ' +
                (timerSec() > 0
                  ? 'border-snow bg-snow text-night-900'
                  : 'border-glacier-200/25 bg-night-900/75 text-snow')
              "
              [disabled]="recording()"
              aria-label="Cambiar temporizador"
              (click)="cycleTimer()"
            >
              @if (landscape() && timerSec() > 0) {
                <span class="tabular-nums">{{ timerSec() }}s</span>
              } @else {
                <app-icon name="clock" size="h-4 w-4" />
                @if (!landscape()) {
                  <span>{{ timerSec() > 0 ? timerSec() + ' s' : 'Off' }}</span>
                }
              }
            </button>

            <button
              type="button"
              class="icon-btn !h-10 !w-10 border border-glacier-200/20 bg-night-900/75"
              [attr.aria-label]="soundOn() ? 'Silenciar sonidos' : 'Activar sonidos'"
              (click)="toggleSound()"
            >
              <app-icon [name]="soundOn() ? 'volumeOn' : 'volumeOff'" size="h-5 w-5" />
            </button>

            @if (canTorch()) {
              <button
                type="button"
                class="icon-btn !h-10 !w-10 border transition"
                [class]="
                  torchOn()
                    ? 'border-glow bg-glow text-night-950'
                    : 'border-glacier-200/20 bg-night-900/75 text-snow'
                "
                [attr.aria-pressed]="torchOn()"
                aria-label="Encender o apagar linterna"
                (click)="toggleTorch()"
              >
                <app-icon name="zap" size="h-5 w-5" />
              </button>
            }

            @if (canFlip()) {
              <button
                type="button"
                class="icon-btn !h-10 !w-10 border border-glacier-200/20 bg-night-900/75"
                [disabled]="recording() || busy()"
                aria-label="Voltear cámara"
                (click)="flip()"
              >
                <app-icon name="refresh" size="h-5 w-5" />
              </button>
            }
          </div>
        } @else if (!landscape()) {
          <p class="font-display text-lg font-bold italic text-snow">
            @if (recordedVideo(); as v) {
              Tu video ({{ formatClock(v.durationMs) }})
            } @else if (total() > 1) {
              {{ total() }} fotos
            } @else {
              Tu recuerdo
            }
          </p>
          <div class="w-11"></div>
        }
      </header>

      <!-- Escenario principal (mismo nodo DOM en vertical y horizontal para no cortar la cámara al girar) -->
      <div class="relative min-h-0 min-w-0 flex-1">
        <div
          class="absolute flex items-center justify-center [container-type:size]"
          [class]="landscape() ? 'inset-x-1 inset-y-2' : 'inset-x-2 inset-y-0'"
        >
          @if (screen() === 'camera') {
            <div
              class="relative overflow-hidden rounded-2xl bg-night-900 shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
              [style.width]="landscape() ? 'min(100cqw, 133.33cqh)' : 'min(100cqw, 75cqh)'"
              [style.aspect-ratio]="landscape() ? '4 / 3' : '3 / 4'"
              (touchstart)="onStageTouchStart($event)"
              (touchmove)="onStageTouchMove($event)"
              (touchend)="onStageTouchEnd($event)"
              (click)="onStageTap($event)"
            >
              <video
                #video
                autoplay
                playsinline
                [muted]="true"
                class="h-full w-full object-cover transition-transform duration-150"
                [style.transform]="videoTransform()"
              ></video>

              <canvas
                #overlay
                class="pointer-events-none absolute inset-0 h-full w-full"
              ></canvas>

              <!-- Aro sutil de enfoque al tocar el visor -->
              @if (focusPoint(); as fp) {
                <span
                  class="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-glacier-300/90 shadow-[0_0_16px_rgba(56,189,248,0.55)] animate-ping"
                  [style.left.px]="fp.x"
                  [style.top.px]="fp.y"
                ></span>
              }

              <!-- Destello al disparar -->
              @if (flashing()) {
                <div class="pointer-events-none absolute inset-0 bg-white/90 animate-fade-in"></div>
              }

              <!-- Indicador de nombre de marco al deslizar -->
              @if (frameToast()) {
                <div class="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-glacier-200/35 bg-night-950/80 px-4 py-1.5 text-sm font-bold text-snow backdrop-blur-md animate-fade-in">
                  {{ frameToast() }}
                </div>
              }

              <!-- Indicador REC con reloj en vivo -->
              @if (recording()) {
                <div class="pointer-events-none absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-night-950/82 px-3.5 py-1.5 text-xs font-bold tracking-wide text-snow backdrop-blur-md">
                  <span class="h-2.5 w-2.5 rounded-full bg-berry-500 animate-pulse"></span>
                  <span class="tabular-nums">{{ formatClock(recElapsedMs()) }} / {{ formatClock(videoSeconds() * 1000) }}</span>
                </div>
              }

              <!-- Progreso de 4 fotos en modo Collage -->
              @if (collageShotsDone() !== null) {
                <div class="pointer-events-none absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-night-950/80 px-4 py-2 backdrop-blur-md">
                  @for (step of [0, 1, 2, 3]; track step) {
                    <span
                      class="h-2.5 w-2.5 rounded-full transition-all"
                      [class]="
                        step < collageShotsDone()!
                          ? 'bg-glacier-300 scale-100'
                          : step === collageShotsDone()!
                            ? 'bg-berry-500 scale-125'
                            : 'bg-white/30'
                      "
                    ></span>
                  }
                </div>
              }

              <!-- Cuenta regresiva gigante -->
              @if (countdown() > 0) {
                <p
                  class="pointer-events-none absolute inset-0 grid place-items-center font-display font-bold text-snow [text-shadow:0_6px_32px_rgba(0,0,0,0.85)] animate-fade-in"
                  [class]="landscape() ? 'text-[5.5rem]' : 'text-[8.5rem]'"
                  aria-live="assertive"
                >
                  {{ countdown() }}
                </p>
              }

              <!-- Estado de arranque -->
              @if (cameraStatus() === 'starting') {
                <div class="absolute inset-0 flex flex-col items-center justify-center bg-night-950/85 p-4 text-center">
                  <span class="h-10 w-10 rounded-full border-3 border-glacier-300/30 border-t-glacier-300 animate-spin"></span>
                  <p class="mt-3 text-sm font-semibold text-mist">Abriendo cámara...</p>
                </div>
              }

              <!-- Pantalla clara de error o permisos -->
              @if (cameraStatus() === 'error') {
                <div class="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-night-900/95 p-5 text-center">
                  <app-icon name="camera" size="h-10 w-10" class="text-glacier-300" />
                  <p class="mt-2.5 text-base font-bold text-snow">{{ cameraErrorTitle() }}</p>
                  <p class="meta mt-1 max-w-xs text-xs">{{ cameraErrorText() }}</p>
                  @if (cameraErrorSteps().length > 0) {
                    <ol class="mt-2.5 max-w-xs list-decimal space-y-1 pl-5 text-left text-xs text-mist">
                      @for (step of cameraErrorSteps(); track step) {
                        <li>{{ step }}</li>
                      }
                    </ol>
                  }
                  <div class="mt-4 flex flex-wrap justify-center gap-2">
                    <button type="button" class="btn btn-primary btn-sm" (click)="retryCamera()">
                      Intentar de nuevo
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" (click)="native.click()">
                      Usar cámara del celular
                    </button>
                  </div>
                </div>
              }
            </div>
          } @else {
            <!-- Revisión de foto / collage o video grabado -->
            @if (recordedVideo(); as vid) {
              <div
                class="relative flex items-center justify-center overflow-hidden rounded-2xl bg-night-900 shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
                [style.width]="vid.landscape ? 'min(100cqw, 133.33cqh)' : 'min(100cqw, 75cqh)'"
                [style.aspect-ratio]="vid.landscape ? '4 / 3' : '3 / 4'"
              >
                <video
                  [src]="videoPreviewUrl()"
                  controls
                  autoplay
                  loop
                  playsinline
                  class="h-full w-full rounded-2xl object-contain"
                ></video>
              </div>
            } @else {
              <canvas
                #preview
                class="max-h-full max-w-full rounded-2xl shadow-[0_18px_50px_rgba(0,0,0,0.65)]"
                role="img"
                aria-label="Vista previa con marco navideño"
              ></canvas>
            }
          }
        </div>

        <!-- En horizontal, los paneles de Marcos y Texto flotan sobre el escenario sin aplastar el visor -->
        @if (landscape() && openPanel() === 'frames' && !recordedVideo()) {
          <div class="animate-fade-in absolute inset-x-2 bottom-2 z-30 rounded-2xl border border-glacier-200/25 bg-night-900/92 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.75)] backdrop-blur-xl">
            <div class="mb-1 flex items-center justify-between px-3">
              <span class="text-xs font-bold text-snow">Elige tu marco</span>
              <button type="button" class="link !min-h-7 !text-xs" (click)="openPanel.set('none')">
                Listo
              </button>
            </div>
            <div class="overflow-x-auto [scrollbar-width:none]">
              <div class="mx-auto flex w-max gap-2 px-3" role="radiogroup" aria-label="Elige el marco navideño">
                @for (option of frames; track option.id) {
                  <button
                    type="button"
                    role="radio"
                    class="flex w-[4.5rem] flex-col items-center gap-1"
                    [attr.aria-checked]="frame() === option.id"
                    (click)="chooseFrame(option.id)"
                  >
                    <span
                      class="block h-[3.25rem] w-[4.35rem] overflow-hidden rounded-lg bg-night-800 ring-2 transition duration-200"
                      [class]="
                        frame() === option.id
                          ? 'ring-snow -translate-y-0.5 shadow-[0_6px_18px_rgba(56,189,248,0.45)]'
                          : 'ring-glacier-200/15 opacity-75'
                      "
                    >
                      @if (thumbnails(); as thumbs) {
                        <img [src]="thumbs[option.id]" alt="" class="h-full w-full object-cover" />
                      }
                    </span>
                    <span
                      class="text-[0.65rem] leading-tight font-bold whitespace-nowrap"
                      [class]="frame() === option.id ? 'text-snow' : 'text-mist'"
                    >
                      {{ option.name }}
                    </span>
                  </button>
                }
              </div>
            </div>
          </div>
        }

        @if (landscape() && openPanel() === 'text' && !recordedVideo()) {
          <div class="animate-fade-in absolute inset-x-2 bottom-2 z-30 max-h-[88%] overflow-y-auto rounded-2xl border border-glacier-200/25 bg-night-900/95 px-3.5 py-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.8)] backdrop-blur-xl">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold text-snow">Texto en tu marco</p>
                <button type="button" class="link !min-h-7 !text-xs" (click)="openPanel.set('none')">
                  Listo
                </button>
              </div>
              @if (isBareFrame()) {
                <p class="meta text-xs">
                  Elige cualquier marco para ver tu texto sobre la foto o video.
                </p>
              } @else {
                <div class="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                  @for (phrase of quickPhrases; track phrase) {
                    <button
                      type="button"
                      class="chip !min-h-7 shrink-0 !px-2.5 !text-[0.7rem]"
                      [attr.aria-pressed]="frameTitle() === phrase"
                      (click)="setFrameTitle(phrase)"
                    >
                      {{ phrase }}
                    </button>
                  }
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxlength="44"
                    class="field !min-h-9 !py-1 !text-xs"
                    aria-label="Título en el marco"
                    placeholder="Frase principal"
                    [ngModel]="frameTitle()"
                    (ngModelChange)="setFrameTitle($event)"
                  />
                  <input
                    type="text"
                    maxlength="48"
                    class="field !min-h-9 !py-1 !text-xs"
                    aria-label="Firma o subtítulo en el marco"
                    placeholder="Firma o familia (opcional)"
                    [ngModel]="frameSubtitle()"
                    (ngModelChange)="setFrameSubtitle($event)"
                  />
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="meta mr-1 text-[0.7rem]">Letra:</span>
                  @for (opt of fontStyles; track opt.id) {
                    <button
                      type="button"
                      class="chip !min-h-7 !px-2.5 !text-[0.7rem]"
                      [attr.aria-pressed]="fontStyle() === opt.id"
                      (click)="setFontStyle(opt.id)"
                    >
                      {{ opt.label }}
                    </button>
                  }
                </div>
              }
            </div>
          </div>
        }
      </div>

      <!-- En horizontal: pastilla vertical de Zoom entre el visor y el carril derecho (cero traslape con el marco) -->
      @if (landscape() && screen() === 'camera' && cameraStatus() === 'ready') {
        <div class="flex shrink-0 items-center px-1">
          <div class="flex flex-col items-center gap-1 rounded-full border border-glacier-200/20 bg-night-900/90 p-1">
            @for (z of landscapeZoomLevels; track z) {
              <button
                type="button"
                class="grid h-7 w-8 place-items-center rounded-full text-[0.7rem] font-bold tabular-nums transition"
                [class]="
                  zoom() === z
                    ? 'bg-snow text-night-950'
                    : 'text-mist hover:text-snow'
                "
                (click)="setZoom(z)"
              >
                {{ z === 0.5 ? '.5×' : z + '×' }}
              </button>
            }
          </div>
        </div>
      }

      <!-- Panel desplegable de Marcos o Texto (solo en vertical) -->
      @if (!landscape() && openPanel() === 'frames' && !recordedVideo()) {
        <div class="animate-fade-in shrink-0 border-t border-glacier-200/15 bg-night-900/95 py-2.5 backdrop-blur-md">
          <div class="overflow-x-auto [scrollbar-width:none]">
            <div class="mx-auto flex w-max gap-2.5 px-3" role="radiogroup" aria-label="Elige el marco navideño">
              @for (option of frames; track option.id) {
                <button
                  type="button"
                  role="radio"
                  class="flex w-[4.25rem] flex-col items-center gap-1"
                  [attr.aria-checked]="frame() === option.id"
                  (click)="chooseFrame(option.id)"
                >
                  <span
                    class="block h-[5.25rem] w-[4rem] overflow-hidden rounded-xl bg-night-800 ring-2 transition duration-200"
                    [class]="
                      frame() === option.id
                        ? 'ring-snow -translate-y-0.5 shadow-[0_6px_20px_rgba(56,189,248,0.45)]'
                        : 'ring-glacier-200/15 opacity-75'
                    "
                  >
                    @if (thumbnails(); as thumbs) {
                      <img [src]="thumbs[option.id]" alt="" class="h-full w-full object-cover" />
                    }
                  </span>
                  <span
                    class="text-[0.7rem] leading-tight font-bold whitespace-nowrap"
                    [class]="frame() === option.id ? 'text-snow' : 'text-mist'"
                  >
                    {{ option.name }}
                  </span>
                </button>
              }
            </div>
          </div>
        </div>
      }

      @if (!landscape() && openPanel() === 'text' && !recordedVideo()) {
        <div class="animate-fade-in shrink-0 border-t border-glacier-200/20 bg-night-900/96 px-4 py-3 backdrop-blur-md">
          <div class="mx-auto max-w-lg space-y-2.5">
            <div class="flex items-center justify-between">
              <p class="text-sm font-bold text-snow">Texto en tu marco</p>
              <button
                type="button"
                class="link !min-h-8 !text-xs"
                (click)="openPanel.set('none')"
              >
                Listo
              </button>
            </div>

            @if (isBareFrame()) {
              <p class="meta text-xs">
                Elige cualquier marco para ver tu texto sobre la foto o video.
              </p>
            } @else {
              <div class="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                @for (phrase of quickPhrases; track phrase) {
                  <button
                    type="button"
                    class="chip !min-h-8 shrink-0 !px-3 !text-xs"
                    [attr.aria-pressed]="frameTitle() === phrase"
                    (click)="setFrameTitle(phrase)"
                  >
                    {{ phrase }}
                  </button>
                }
              </div>

              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  maxlength="44"
                  class="field !min-h-10 !py-1.5 !text-sm"
                  aria-label="Título en el marco"
                  placeholder="Frase principal (ej. Feliz Navidad)"
                  [ngModel]="frameTitle()"
                  (ngModelChange)="setFrameTitle($event)"
                />
                <input
                  type="text"
                  maxlength="48"
                  class="field !min-h-10 !py-1.5 !text-sm"
                  aria-label="Firma o subtítulo en el marco"
                  placeholder="Firma o familia (opcional)"
                  [ngModel]="frameSubtitle()"
                  (ngModelChange)="setFrameSubtitle($event)"
                />
              </div>

              <div class="flex items-center gap-1.5">
                <span class="meta mr-1 text-xs">Letra:</span>
                @for (opt of fontStyles; track opt.id) {
                  <button
                    type="button"
                    class="chip !min-h-8 !px-3 !text-xs"
                    [attr.aria-pressed]="fontStyle() === opt.id"
                    (click)="setFontStyle(opt.id)"
                  >
                    {{ opt.label }}
                  </button>
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- Controles inferiores (vertical) / Carril derecho de disparo (horizontal) -->
      <footer
        class="shrink-0"
        [class]="
          landscape()
            ? (screen() === 'review' ? 'w-[12rem]' : 'w-[9.75rem]') +
              ' flex flex-col items-center justify-between py-2.5 pl-1.5 pr-[max(env(safe-area-inset-right),0.75rem)]'
            : 'mx-auto w-full max-w-lg px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.85rem)]'
        "
      >
        @if (screen() === 'camera') {
          @if (landscape()) {
            <!-- Modo horizontal: selector arriba, disparador al centro, galería/marcos/texto abajo -->
            <div class="flex w-full flex-col items-center gap-1.5">
              @if (!recording()) {
                <div class="segmented w-full !p-0.5" role="tablist" aria-label="Modo de captura">
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-8 !px-1 !text-[0.68rem]"
                    [attr.aria-pressed]="captureMode() === 'photo'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('photo')"
                  >
                    Foto
                  </button>
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-8 !px-1 !text-[0.68rem]"
                    [attr.aria-pressed]="captureMode() === 'collage'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('collage')"
                  >
                    4×
                  </button>
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-8 !px-1 !text-[0.68rem]"
                    [attr.aria-pressed]="captureMode() === 'video'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('video')"
                  >
                    Video
                  </button>
                </div>

                @if (captureMode() === 'video') {
                  <div class="flex items-center justify-center gap-1 animate-fade-in">
                    @for (sec of videoDurations; track sec) {
                      <button
                        type="button"
                        class="min-h-7 rounded-full border px-2 text-[0.68rem] font-bold tabular-nums transition active:scale-95"
                        [class]="
                          videoSeconds() === sec
                            ? 'border-berry-500 bg-berry-600 text-white'
                            : 'border-glacier-200/25 bg-night-900/80 text-mist'
                        "
                        [attr.aria-pressed]="videoSeconds() === sec"
                        (click)="setVideoDuration(sec)"
                      >
                        {{ sec }}s
                      </button>
                    }
                  </div>
                }
              } @else {
                <span class="rounded-full bg-berry-600/20 px-2.5 py-1 text-[0.7rem] font-bold text-berry-500">
                  Grabando
                </span>
              }
            </div>

            <!-- Disparador principal (horizontal) -->
            <button
              type="button"
              class="relative grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full transition active:scale-92 disabled:opacity-40"
              [attr.aria-label]="shutterLabel()"
              [disabled]="cameraStatus() !== 'ready' && !recording()"
              (click)="onShutter()"
            >
              <svg class="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="rgba(244,249,255,0.35)"
                  stroke-width="5"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  [attr.stroke]="recording() ? '#ef233c' : '#f4f9ff'"
                  stroke-width="5"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="ringCircumference"
                  [attr.stroke-dashoffset]="recording() ? ringDashOffset() : 0"
                />
              </svg>

              @if (recording()) {
                <span class="block h-6 w-6 rounded-md bg-berry-600 shadow-[0_0_20px_rgba(239,35,60,0.75)]"></span>
              } @else if (captureMode() === 'video') {
                <span class="grid h-13 w-13 place-items-center rounded-full bg-berry-600 text-white shadow-[0_0_24px_rgba(217,4,41,0.6)]">
                  <app-icon name="video" size="h-5 w-5" />
                </span>
              } @else if (captureMode() === 'collage') {
                <span class="grid h-13 w-13 place-items-center rounded-full bg-snow text-night-950">
                  <app-icon name="grid" size="h-5 w-5" />
                </span>
              } @else {
                <span class="block h-13 w-13 rounded-full bg-snow shadow-[0_0_24px_rgba(244,249,255,0.4)]"></span>
              }
            </button>

            <!-- Herramientas rápidas: Galería, Marcos y Texto -->
            <div class="flex items-center justify-center gap-1.5">
              <button
                type="button"
                class="icon-btn !h-10 !w-10 border border-glacier-200/25 bg-night-900/80"
                [disabled]="recording() || busy()"
                aria-label="Elegir fotos de mi galería"
                (click)="gallery.click()"
              >
                <app-icon name="image" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="icon-btn !h-10 !w-10 border transition"
                [class]="
                  openPanel() === 'frames'
                    ? 'border-snow bg-snow text-night-900'
                    : 'border-glacier-200/25 bg-night-900/80 text-snow'
                "
                [disabled]="recording()"
                aria-label="Elegir marco navideño"
                (click)="togglePanel('frames')"
              >
                <app-icon name="frame" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="icon-btn !h-10 !w-10 border transition"
                [class]="
                  openPanel() === 'text'
                    ? 'border-snow bg-snow text-night-900'
                    : 'border-glacier-200/25 bg-night-900/80 text-snow'
                "
                [disabled]="recording() || isBareFrame()"
                aria-label="Agregar o editar texto del marco"
                (click)="togglePanel('text')"
              >
                <app-icon name="type" size="h-4 w-4" />
              </button>
            </div>
          } @else {
            <!-- Modo vertical -->
            @if (cameraStatus() === 'ready') {
              <div class="mb-2 flex justify-center">
                <div class="inline-flex items-center gap-1 rounded-full border border-glacier-200/20 bg-night-900/90 p-1">
                  @for (z of zoomLevels; track z) {
                    <button
                      type="button"
                      class="grid h-7 min-w-9 place-items-center rounded-full px-2 text-xs font-bold tabular-nums transition"
                      [class]="
                        zoom() === z
                          ? 'bg-snow text-night-950'
                          : 'text-mist hover:text-snow'
                      "
                      (click)="setZoom(z)"
                    >
                      {{ z === 0.5 ? '.5×' : z + '×' }}
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Selector de duración de video (10, 15 y 30 s) -->
            @if (captureMode() === 'video' && !recording()) {
              <div class="mb-2.5 flex items-center justify-center gap-1.5 animate-fade-in">
                <span class="meta mr-1 text-xs font-semibold">Duración:</span>
                @for (sec of videoDurations; track sec) {
                  <button
                    type="button"
                    class="min-h-8 rounded-full border px-3.5 text-xs font-bold tabular-nums transition active:scale-95"
                    [class]="
                      videoSeconds() === sec
                        ? 'border-berry-500 bg-berry-600 text-white shadow-[0_4px_14px_rgba(217,4,41,0.5)]'
                        : 'border-glacier-200/25 bg-night-900/80 text-mist'
                    "
                    [attr.aria-pressed]="videoSeconds() === sec"
                    (click)="setVideoDuration(sec)"
                  >
                    {{ sec }} s
                  </button>
                }
              </div>
            }

            <!-- Pestañas de modo: Foto | Collage | Video -->
            @if (!recording()) {
              <div class="mb-3 flex justify-center">
                <div class="segmented w-full max-w-[19rem]" role="tablist" aria-label="Modo de captura">
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-9 !text-xs"
                    [attr.aria-pressed]="captureMode() === 'photo'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('photo')"
                  >
                    Foto
                  </button>
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-9 !text-xs"
                    [attr.aria-pressed]="captureMode() === 'collage'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('collage')"
                  >
                    Collage 4
                  </button>
                  <button
                    type="button"
                    role="tab"
                    class="!min-h-9 !text-xs"
                    [attr.aria-pressed]="captureMode() === 'video'"
                    [disabled]="busy()"
                    (click)="setCaptureMode('video')"
                  >
                    Video
                  </button>
                </div>
              </div>
            }

            <!-- Fila de disparo: Galería + Botón principal + Marcos/Texto -->
            <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="icon-btn border border-glacier-200/25 bg-night-900/80"
                  [disabled]="recording() || busy()"
                  aria-label="Elegir fotos de mi galería"
                  (click)="gallery.click()"
                >
                  <app-icon name="image" size="h-5 w-5" />
                </button>
                <button
                  type="button"
                  class="icon-btn border transition"
                  [class]="
                    openPanel() === 'frames'
                      ? 'border-snow bg-snow text-night-900'
                      : 'border-glacier-200/25 bg-night-900/80 text-snow'
                  "
                  [disabled]="recording()"
                  aria-label="Elegir marco navideño"
                  (click)="togglePanel('frames')"
                >
                  <app-icon name="frame" size="h-5 w-5" />
                </button>
              </div>

              <!-- Disparador principal con aro SVG de progreso para video -->
              <button
                type="button"
                class="relative grid h-[4.75rem] w-[4.75rem] place-items-center rounded-full transition active:scale-92 disabled:opacity-40"
                [attr.aria-label]="shutterLabel()"
                [disabled]="cameraStatus() !== 'ready' && !recording()"
                (click)="onShutter()"
              >
                <svg class="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill="none"
                    stroke="rgba(244,249,255,0.35)"
                    stroke-width="5"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill="none"
                    [attr.stroke]="recording() ? '#ef233c' : '#f4f9ff'"
                    stroke-width="5"
                    stroke-linecap="round"
                    [attr.stroke-dasharray]="ringCircumference"
                    [attr.stroke-dashoffset]="recording() ? ringDashOffset() : 0"
                  />
                </svg>

                @if (recording()) {
                  <span class="block h-7 w-7 rounded-md bg-berry-600 shadow-[0_0_20px_rgba(239,35,60,0.75)]"></span>
                } @else if (captureMode() === 'video') {
                  <span class="grid h-14 w-14 place-items-center rounded-full bg-berry-600 text-white shadow-[0_0_24px_rgba(217,4,41,0.6)]">
                    <app-icon name="video" size="h-6 w-6" />
                  </span>
                } @else if (captureMode() === 'collage') {
                  <span class="grid h-14 w-14 place-items-center rounded-full bg-snow text-night-950">
                    <app-icon name="grid" size="h-6 w-6" />
                  </span>
                } @else {
                  <span class="block h-14 w-14 rounded-full bg-snow shadow-[0_0_24px_rgba(244,249,255,0.4)]"></span>
                }
              </button>

              <div class="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  class="flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95"
                  [class]="
                    openPanel() === 'text'
                      ? 'border-snow bg-snow text-night-900'
                      : 'border-glacier-200/25 bg-night-900/80 text-snow'
                  "
                  [disabled]="recording() || isBareFrame()"
                  aria-label="Agregar o editar texto del marco"
                  (click)="togglePanel('text')"
                >
                  <app-icon name="type" size="h-4 w-4" />
                  <span>Texto</span>
                </button>
              </div>
            </div>
          }
        } @else if (uploading()) {
          <!-- Barra real de progreso al subir foto o video -->
          <div role="status" class="w-full py-1 text-center">
            <p class="text-sm font-bold text-snow">{{ uploadLabel() }}</p>
            <div class="mt-2.5 h-2.5 overflow-hidden rounded-full bg-glacier-200/15">
              <div
                class="h-full rounded-full bg-glacier-300 transition-[width] duration-200"
                [style.width.%]="Math.max(8, Math.round(uploadRatio() * 100))"
              ></div>
            </div>
          </div>
        } @else if (landscape()) {
          <!-- Revisión en horizontal: controles compactos en la columna derecha -->
          <p class="font-display text-center text-base font-bold italic text-snow">
            @if (recordedVideo(); as v) {
              Tu video ({{ formatClock(v.durationMs) }})
            } @else if (total() > 1) {
              {{ total() }} fotos
            } @else {
              Tu recuerdo
            }
          </p>

          @if (!recordedVideo()) {
            <div class="flex w-full flex-col gap-1.5">
              <button
                type="button"
                class="chip !min-h-9 w-full justify-center !px-2.5 !text-xs"
                [attr.aria-pressed]="openPanel() === 'frames'"
                (click)="togglePanel('frames')"
              >
                <app-icon name="frame" size="h-4 w-4" />
                <span class="truncate">{{ currentFrameName() }}</span>
              </button>
              <button
                type="button"
                class="chip !min-h-9 w-full justify-center !px-2.5 !text-xs"
                [attr.aria-pressed]="openPanel() === 'text'"
                [disabled]="isBareFrame()"
                (click)="togglePanel('text')"
              >
                <app-icon name="type" size="h-4 w-4" />
                Editar texto
              </button>
            </div>
          } @else {
            <div></div>
          }

          <div class="flex w-full flex-col gap-2">
            <button
              type="button"
              class="btn btn-primary !min-h-11 w-full !px-3 !text-xs"
              [disabled]="!shot() && !recordedVideo()"
              (click)="upload()"
            >
              @if (recordedVideo()) {
                Subir video
              } @else if (total() > 1) {
                Subir {{ total() }} fotos
              } @else {
                Subir al álbum
              }
            </button>
            <div class="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                class="btn btn-secondary !min-h-10 !px-0"
                aria-label="Tomar otra"
                (click)="retake()"
              >
                <app-icon name="camera" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="btn btn-secondary !min-h-10 !px-0"
                aria-label="Guardar o compartir en mi celular"
                [disabled]="!shot() && !recordedVideo()"
                (click)="share()"
              >
                <app-icon name="download" size="h-4 w-4" />
              </button>
            </div>
          </div>
        } @else {
          <!-- Revisión en vertical -->
          @if (!recordedVideo()) {
            <div class="mb-2.5 flex justify-center gap-2">
              <button
                type="button"
                class="chip !min-h-9 !px-3.5 !text-xs"
                [attr.aria-pressed]="openPanel() === 'frames'"
                (click)="togglePanel('frames')"
              >
                <app-icon name="frame" size="h-4 w-4" />
                Marco: {{ currentFrameName() }}
              </button>
              <button
                type="button"
                class="chip !min-h-9 !px-3.5 !text-xs"
                [attr.aria-pressed]="openPanel() === 'text'"
                [disabled]="isBareFrame()"
                (click)="togglePanel('text')"
              >
                <app-icon name="type" size="h-4 w-4" />
                Editar texto
              </button>
            </div>
          }

          <div class="flex gap-2">
            <button
              type="button"
              class="btn btn-secondary !px-4"
              aria-label="Tomar otra"
              (click)="retake()"
            >
              <app-icon name="camera" />
            </button>
            <button
              type="button"
              class="btn btn-secondary !px-4"
              aria-label="Guardar o compartir en mi celular"
              [disabled]="!shot() && !recordedVideo()"
              (click)="share()"
            >
              <app-icon name="download" />
            </button>
            <button
              type="button"
              class="btn btn-primary flex-1"
              [disabled]="!shot() && !recordedVideo()"
              (click)="upload()"
            >
              @if (recordedVideo()) {
                Subir video al álbum
              } @else if (total() > 1) {
                Subir {{ total() }} fotos
              } @else {
                Subir al álbum
              }
            </button>
          </div>
        }
      </footer>

      <input #gallery type="file" accept="image/*" multiple class="sr-only" tabindex="-1" aria-hidden="true" (change)="pick(gallery)" />
      <input #native type="file" accept="image/*" capture="environment" class="sr-only" tabindex="-1" aria-hidden="true" (change)="pick(native)" />
    </div>
  `,
})
export class PhotoStudioComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly files = input<File[]>([]);
  readonly closed = output<void>();
  readonly uploaded = output<void>();

  readonly Math = Math;
  readonly frames = FRAMES;
  readonly quickPhrases = FRAME_PHRASES;
  readonly videoDurations = VIDEO_DURATIONS;
  readonly zoomLevels = ZOOM_LEVELS;
  readonly landscapeZoomLevels = [...ZOOM_LEVELS].reverse();
  readonly ringCircumference = RING_CIRCUMFERENCE;
  readonly formatClock = formatTimerClock;

  readonly fontStyles: ReadonlyArray<{ id: FrameFontStyle; label: string }> = [
    { id: 'classic', label: 'Clásica' },
    { id: 'modern', label: 'Moderna' },
    { id: 'editorial', label: 'Editorial' },
  ];

  // Estado principal del estudio
  readonly screen = signal<ScreenMode>('camera');
  readonly captureMode = signal<CaptureMode>('photo');
  readonly cameraStatus = signal<CameraStatus>('starting');
  readonly openPanel = signal<OpenPanel>('none');

  // Preferencias por tenant
  readonly frame = signal<FrameId>('polar');
  readonly timerSec = signal<TimerSec>(0);
  readonly videoSeconds = signal<VideoDurationSec>(15);
  readonly soundOn = signal(true);
  readonly frameTitle = signal('Navidad 2026');
  readonly frameSubtitle = signal('');
  readonly fontStyle = signal<FrameFontStyle>('classic');

  // Hardware & cámara en vivo
  readonly landscape = signal(this.isLandscapeViewport());
  readonly mirror = signal(true);
  readonly zoom = signal(1);
  readonly digitalZoom = signal(1);
  readonly canFlip = signal(false);
  readonly canTorch = signal(false);
  readonly torchOn = signal(false);

  // Secuencias activas (cuenta regresiva, flash, collage, grabación)
  readonly busy = signal(false);
  readonly countdown = signal(0);
  readonly flashing = signal(false);
  readonly collageShotsDone = signal<number | null>(null);
  readonly recording = signal(false);
  readonly recElapsedMs = signal(0);
  readonly frameToast = signal('');
  readonly focusPoint = signal<{ x: number; y: number } | null>(null);

  // Error de cámara
  readonly cameraErrorTitle = signal('No pudimos abrir la cámara');
  readonly cameraErrorText = signal('Puedes intentarlo de nuevo o usar una foto de tu galería.');
  readonly cameraErrorSteps = signal<string[]>([]);

  // Resultado y subida
  readonly shot = signal<HTMLCanvasElement | null>(null);
  readonly recordedVideo = signal<VideoCaptureResult | null>(null);
  readonly videoPreviewUrl = signal('');
  readonly uploading = signal(false);
  readonly uploadRatio = signal(0);
  readonly uploadLabel = signal('Subiendo...');

  private readonly queue = signal<File[]>([]);
  private readonly assets = signal<FrameAssets | null>(null);
  readonly total = computed(() => Math.max(1, this.queue().length));

  readonly isBareFrame = computed(() => this.frame() === 'ninguno');
  readonly currentFrameName = computed(
    () => FRAMES.find((f) => f.id === this.frame())?.name ?? 'Marco',
  );

  readonly frameText = computed<FrameText>(() => ({
    title: this.frameTitle(),
    subtitle: this.frameSubtitle(),
    fontStyle: this.fontStyle(),
  }));

  readonly videoTransform = computed(() => {
    const parts: string[] = [];
    if (this.mirror()) parts.push('scaleX(-1)');
    if (this.digitalZoom() > 1.01) parts.push(`scale(${this.digitalZoom().toFixed(3)})`);
    return parts.length > 0 ? parts.join(' ') : null;
  });

  readonly ringDashOffset = computed(() => {
    const maxMs = this.videoSeconds() * 1000;
    const ratio = Math.min(1, this.recElapsedMs() / maxMs);
    return RING_CIRCUMFERENCE * (1 - ratio);
  });

  readonly shutterLabel = computed(() => {
    if (this.recording()) return 'Detener grabación';
    if (this.captureMode() === 'video') return `Grabar video de ${this.videoSeconds()} segundos`;
    if (this.captureMode() === 'collage') return 'Tomar collage de 4 fotos';
    return 'Tomar foto';
  });

  /** Miniaturas generadas al abrir el carrusel de marcos, usando los textos actuales. */
  readonly thumbnails = computed(() => {
    if (this.openPanel() !== 'frames') return null;
    const assets = this.assets();
    const photo = this.shot();
    const text = this.frameText();
    const land = this.landscape();
    return Object.fromEntries(
      FRAMES.map(({ id }) => [id, frameThumbnail(photo, id, assets, text, land)]),
    ) as Record<FrameId, string>;
  });

  private readonly videoRef = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly overlayRef = viewChild<ElementRef<HTMLCanvasElement>>('overlay');
  private readonly previewRef = viewChild<ElementRef<HTMLCanvasElement>>('preview');

  private engine: CameraEngine | null = null;
  private recorderHandle: VideoRecordingHandle | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private destroyed = false;
  private cancelled = false;
  private camToken = 0;
  private frameToastTimer: ReturnType<typeof setTimeout> | null = null;
  private focusTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly orientationHandler = () => this.onResize();

  // Gestos táctiles en visor (swipe marcos + pellizco zoom)
  private touchStartX = 0;
  private touchStartY = 0;
  private pinchStartDist = 0;
  private pinchStartZoom = 1;
  private swipedOrPinched = false;

  constructor() {
    // Redibuja el marco en vivo sobre la cámara al cambiar marco, orientación o texto.
    effect(() => {
      const canvas = this.overlayRef()?.nativeElement;
      const frame = this.frame();
      const assets = this.assets();
      const landscape = this.landscape();
      const text = this.frameText();
      if (!canvas) return;
      const w = landscape ? PHOTO_H : PHOTO_W;
      const h = landscape ? PHOTO_W : PHOTO_H;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      drawFrame(ctx, w, h, frame, assets, text);
    });

    // Redibuja la vista previa de la foto o collage al cambiar marco o texto.
    effect(() => {
      const canvas = this.previewRef()?.nativeElement;
      const photo = this.shot();
      const frame = this.frame();
      const assets = this.assets();
      const text = this.frameText();
      if (canvas && photo) {
        paintPhoto(canvas, photo, frame, assets, text);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    document.body.style.overflow = 'hidden';
    this.tenant.studioActive.set(true);
    this.restoreTenantPreferences();
    window.screen?.orientation?.addEventListener?.('change', this.orientationHandler);

    loadFrameAssets()
      .then((loaded) => this.assets.set(loaded))
      .catch((error: unknown) => this.feedback.error(error, 'No se pudieron cargar los adornos'));

    if (this.files().length > 0) {
      this.screen.set('review');
      this.openPanel.set('frames');
      await this.loadGalleryFiles(this.files());
    } else {
      // Espera un tick para que el <video #video> esté montado.
      await sleep(0);
      await this.startCamera('user');
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.camToken++;
    this.cancelled = true;
    if (this.frameToastTimer) clearTimeout(this.frameToastTimer);
    if (this.focusTimer) clearTimeout(this.focusTimer);
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    window.screen?.orientation?.removeEventListener?.('change', this.orientationHandler);
    this.recorderHandle?.cancel();
    this.recorderHandle = null;
    this.engine?.stop();
    this.engine?.releaseAudio();
    this.revokeVideoUrl();
    this.releaseWakeLock();
    this.tenant.studioActive.set(false);
    document.body.style.overflow = '';
  }

  /** Carga preferencias y textos por defecto aislados para el tenant activo. */
  private restoreTenantPreferences(): void {
    const savedFrame = this.tenant.getItem(KEY_FRAME);
    if (savedFrame && FRAMES.some((f) => f.id === savedFrame)) {
      this.frame.set(savedFrame as FrameId);
    }

    const savedTimer = Number(this.tenant.getItem(KEY_TIMER));
    if (TIMER_OPTIONS.includes(savedTimer as TimerSec)) {
      this.timerSec.set(savedTimer as TimerSec);
    }

    const savedVideo = Number(this.tenant.getItem(KEY_VIDEO_SEC));
    if (VIDEO_DURATIONS.includes(savedVideo as VideoDurationSec)) {
      this.videoSeconds.set(savedVideo as VideoDurationSec);
    }

    const savedSound = this.tenant.getItem(KEY_SOUND);
    if (savedSound === '0') this.soundOn.set(false);

    const savedFont = this.tenant.getItem(KEY_FONT);
    if (savedFont === 'classic' || savedFont === 'modern' || savedFont === 'editorial') {
      this.fontStyle.set(savedFont);
    }

    const cachedEvent = this.tenant.getCached<EventConfig>('event');
    const defaultTitle = cachedEvent?.title?.trim() || 'Navidad 2026';
    const savedTitle = this.tenant.getItem(KEY_TITLE);
    this.frameTitle.set(savedTitle !== null ? savedTitle : defaultTitle);

    const defaultSubtitle = this.auth.family()?.alias ?? '';
    const savedSubtitle = this.tenant.getItem(KEY_SUBTITLE);
    this.frameSubtitle.set(savedSubtitle !== null ? savedSubtitle : defaultSubtitle);
  }

  onEscape(): void {
    if (this.openPanel() !== 'none') {
      this.openPanel.set('none');
      return;
    }
    this.close();
  }

  close(): void {
    if (this.uploading()) return;
    if (this.recording()) {
      this.recorderHandle?.cancel();
      this.recorderHandle = null;
      this.recording.set(false);
    }
    this.closed.emit();
  }

  onResize(): void {
    if (this.recording()) return;
    this.landscape.set(this.isLandscapeViewport());
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    // Android Chrome ajusta innerWidth/innerHeight unos milisegundos después del evento orientationchange.
    this.resizeTimer = setTimeout(() => {
      if (!this.destroyed && !this.recording()) {
        this.landscape.set(this.isLandscapeViewport());
      }
    }, 140);
  }

  private isLandscapeViewport(): boolean {
    const orientationType = window.screen?.orientation?.type;
    if (orientationType && window.innerWidth <= 1024 && navigator.maxTouchPoints > 0) {
      return orientationType.startsWith('landscape');
    }
    return window.innerWidth > window.innerHeight;
  }

  // ---------- Controles de marco y texto ----------

  togglePanel(panel: 'frames' | 'text'): void {
    this.openPanel.update((curr) => (curr === panel ? 'none' : panel));
  }

  chooseFrame(id: FrameId, announce = false): void {
    this.frame.set(id);
    this.tenant.setItem(KEY_FRAME, id);
    if (id === 'ninguno' && this.openPanel() === 'text') this.openPanel.set('none');
    haptic(10);
    if (announce) {
      const name = FRAMES.find((f) => f.id === id)?.name ?? '';
      this.frameToast.set(name);
      if (this.frameToastTimer) clearTimeout(this.frameToastTimer);
      this.frameToastTimer = setTimeout(() => this.frameToast.set(''), 1000);
    }
  }

  stepFrame(dir: 1 | -1): void {
    const idx = FRAMES.findIndex((f) => f.id === this.frame());
    const next = FRAMES[(idx + dir + FRAMES.length) % FRAMES.length];
    this.chooseFrame(next.id, true);
  }

  setFrameTitle(value: string): void {
    this.frameTitle.set(value);
    this.tenant.setItem(KEY_TITLE, value);
  }

  setFrameSubtitle(value: string): void {
    this.frameSubtitle.set(value);
    this.tenant.setItem(KEY_SUBTITLE, value);
  }

  setFontStyle(style: FrameFontStyle): void {
    this.fontStyle.set(style);
    this.tenant.setItem(KEY_FONT, style);
    haptic(8);
  }

  // ---------- Controles de cámara ----------

  cycleTimer(): void {
    const idx = TIMER_OPTIONS.indexOf(this.timerSec());
    const next = TIMER_OPTIONS[(idx + 1) % TIMER_OPTIONS.length];
    this.timerSec.set(next);
    this.tenant.setItem(KEY_TIMER, String(next));
    haptic(10);
  }

  toggleSound(): void {
    const next = !this.soundOn();
    this.soundOn.set(next);
    this.tenant.setItem(KEY_SOUND, next ? '1' : '0');
    if (next) playBeep(true, 880, 0.08, 0.09);
  }

  setVideoDuration(sec: VideoDurationSec): void {
    this.videoSeconds.set(sec);
    this.tenant.setItem(KEY_VIDEO_SEC, String(sec));
    haptic(8);
  }

  setCaptureMode(mode: CaptureMode): void {
    if (this.busy() || this.recording()) return;
    if (mode === 'video' && pickVideoMime() === null) {
      this.feedback.error(null, 'Este navegador no puede grabar video. Usa Chrome o Safari actualizado.');
      return;
    }
    this.captureMode.set(mode);
    haptic(8);
    if (mode === 'video' && this.engine) {
      void this.engine.getAudioTrack().then((track) => {
        if (!track) this.feedback.success('Sin micrófono: el video se grabará sin sonido.');
      });
    }
  }

  async flip(): Promise<void> {
    if (!this.engine || this.busy() || this.recording()) return;
    this.openPanel.set('none');
    this.cameraStatus.set('starting');
    try {
      await this.engine.flip();
      this.syncEngineState();
      this.cameraStatus.set('ready');
      haptic(12);
    } catch (error) {
      await this.handleCameraError(error);
    }
  }

  async toggleTorch(): Promise<void> {
    if (!this.engine) return;
    const on = await this.engine.toggleTorch();
    this.torchOn.set(on);
    this.canTorch.set(this.engine.canTorch);
    haptic(10);
  }

  async setZoom(level: number): Promise<void> {
    if (!this.engine || this.cameraStatus() !== 'ready') return;
    if (this.recording() && this.engine.needsLensSwitch(level)) {
      this.feedback.success('Termina de grabar para cambiar a gran angular.');
      return;
    }
    try {
      await this.engine.setZoom(level);
      this.syncEngineState();
      haptic(8);
    } catch {
      this.feedback.error(null, 'No se pudo cambiar el zoom');
    }
  }

  async retryCamera(): Promise<void> {
    await this.startCamera(this.engine?.facing ?? 'user');
  }

  private async startCamera(facing: 'user' | 'environment'): Promise<void> {
    const token = ++this.camToken;
    this.cameraStatus.set('starting');

    if (!CameraEngine.supported) {
      this.cameraErrorTitle.set('Este navegador no abre la cámara');
      this.cameraErrorText.set(
        'Abre la app en Safari (iPhone) o Chrome (Android), o usa el botón de abajo.',
      );
      this.cameraErrorSteps.set([]);
      this.cameraStatus.set('error');
      return;
    }

    const videoEl = this.videoRef()?.nativeElement;
    if (!videoEl) return;

    this.engine?.stop();
    this.engine = new CameraEngine(videoEl);

    try {
      await this.engine.start(facing);
      if (token !== this.camToken || this.destroyed || this.screen() !== 'camera') {
        this.engine.stop();
        return;
      }
      this.syncEngineState();
      this.cameraStatus.set('ready');
      void this.requestWakeLock();
    } catch (error) {
      if (token !== this.camToken || this.destroyed) return;
      await this.handleCameraError(error);
    }
  }

  private syncEngineState(): void {
    if (!this.engine) return;
    this.mirror.set(this.engine.mirror);
    this.canFlip.set(this.engine.canFlip);
    this.canTorch.set(this.engine.canTorch);
    this.torchOn.set(this.engine.torchOn);
    this.zoom.set(this.engine.zoom);
    this.digitalZoom.set(this.engine.digitalZoom);
  }

  private async handleCameraError(error: unknown): Promise<void> {
    const name = (error as DOMException)?.name ?? '';
    this.cameraErrorSteps.set([]);
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      const state = await queryPermissionState('camera');
      this.cameraErrorTitle.set('Necesitamos permiso de cámara');
      if (state === 'prompt') {
        this.cameraErrorText.set('Toca "Intentar de nuevo" y elige "Permitir" para abrir la cámara.');
      } else {
        this.cameraErrorText.set('La cámara está bloqueada para este sitio. Actívala así:');
        this.cameraErrorSteps.set(cameraPermissionSteps());
      }
    } else if (name === 'NotReadableError') {
      this.cameraErrorTitle.set('La cámara está ocupada');
      this.cameraErrorText.set('Otra aplicación la está usando. Ciérrala e intenta de nuevo.');
    } else {
      this.cameraErrorTitle.set('No encontramos una cámara');
      this.cameraErrorText.set('Puedes usar la cámara nativa de tu celular o elegir de tu galería.');
    }
    this.cameraStatus.set('error');
  }

  // ---------- Gestos en el visor (swipe marcos, pellizco zoom, enfoque) ----------

  onStageTouchStart(e: TouchEvent): void {
    this.swipedOrPinched = false;
    if (e.touches.length === 2) {
      this.pinchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      this.pinchStartZoom = this.zoom();
      this.swipedOrPinched = true;
    } else if (e.touches.length === 1) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
    }
  }

  onStageTouchMove(e: TouchEvent): void {
    if (e.touches.length === 2 && this.pinchStartDist > 10 && this.engine) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      const factor = dist / this.pinchStartDist;
      const target = Math.max(1, Math.min(3, this.pinchStartZoom * factor));
      this.digitalZoom.set(target);
      this.engine.digitalZoom = target;
      this.swipedOrPinched = true;
    }
  }

  onStageTouchEnd(e: TouchEvent): void {
    if (this.swipedOrPinched || this.recording() || this.busy() || e.changedTouches.length !== 1) {
      return;
    }
    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      this.swipedOrPinched = true;
      this.stepFrame(dx < 0 ? 1 : -1);
    }
  }

  onStageTap(e: MouseEvent): void {
    if (this.swipedOrPinched || this.cameraStatus() !== 'ready') return;
    if (this.openPanel() !== 'none') {
      this.openPanel.set('none');
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.focusPoint.set({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => this.focusPoint.set(null), 650);
  }

  // ---------- Disparo: Foto, Collage 2×2 y Video (10 / 15 / 30 s) ----------

  async onShutter(): Promise<void> {
    if (this.recording()) {
      this.recorderHandle?.stop().catch(() => undefined);
      return;
    }
    if (this.busy()) {
      this.cancelled = true;
      this.countdown.set(0);
      this.collageShotsDone.set(null);
      return;
    }

    const videoEl = this.videoRef()?.nativeElement;
    if (!videoEl || !videoEl.videoWidth || !this.engine?.stream) return;

    this.openPanel.set('none');
    this.busy.set(true);
    this.cancelled = false;

    try {
      const mode = this.captureMode();
      if (mode === 'photo') {
        if (!(await this.runCountdown(this.timerSec()))) return;
        this.triggerFlash();
        const still = grabCleanStill(
          videoEl,
          this.landscape(),
          this.engine.mirror,
          this.engine.digitalZoom,
        );
        this.enterPhotoReview(still);
      } else if (mode === 'collage') {
        const stills: HTMLCanvasElement[] = [];
        for (let i = 0; i < 4; i++) {
          this.collageShotsDone.set(i);
          const waitSec = this.timerSec() || (i === 0 ? 0 : 2);
          if (!(await this.runCountdown(waitSec))) return;
          stills.push(
            grabCleanStill(
              videoEl,
              this.landscape(),
              this.engine.mirror,
              this.engine.digitalZoom,
              true,
            ),
          );
          this.triggerFlash();
          this.collageShotsDone.set(i + 1);
          if (i < 3) await sleep(650);
        }
        const composed = composeCleanCollage(stills, this.landscape());
        this.enterPhotoReview(composed);
      } else if (mode === 'video') {
        if (!(await this.runCountdown(this.timerSec()))) return;
        await this.beginVideoRecording(videoEl);
        return; // busy se mantiene mientras graba
      }
    } catch (error) {
      this.feedback.error(error, 'Algo falló al capturar. Intenta de nuevo.');
    } finally {
      if (!this.recording()) {
        this.busy.set(false);
        this.countdown.set(0);
        this.collageShotsDone.set(null);
      }
    }
  }

  private async runCountdown(seconds: number): Promise<boolean> {
    if (seconds <= 0) return !this.cancelled;
    const t0 = performance.now();
    for (let i = seconds; i >= 1; i--) {
      if (this.cancelled || this.destroyed) {
        this.countdown.set(0);
        return false;
      }
      this.countdown.set(i);
      playBeep(this.soundOn(), i === 1 ? 1120 : 760, 0.11, 0.14);
      haptic(12);
      const target = t0 + (seconds - i + 1) * 1000;
      const wait = target - performance.now();
      if (wait > 0) await sleep(wait);
    }
    this.countdown.set(0);
    return !this.cancelled && !this.destroyed;
  }

  private triggerFlash(): void {
    playShutter(this.soundOn());
    haptic(30);
    this.flashing.set(true);
    setTimeout(() => this.flashing.set(false), 160);
  }

  private async beginVideoRecording(videoEl: HTMLVideoElement): Promise<void> {
    const overlayEl = this.overlayRef()?.nativeElement;
    if (!overlayEl || !this.engine) return;

    const audioTrack = await this.engine.getAudioTrack();
    playBeep(this.soundOn(), 1180, 0.09, 0.12);
    haptic(25);

    this.recElapsedMs.set(0);
    this.recording.set(true);

    const handle = startVideoRecording({
      source: videoEl,
      mirror: this.engine.mirror,
      overlay: overlayEl,
      audioTrack,
      maxSeconds: this.videoSeconds(),
      getZoom: () => this.engine?.digitalZoom ?? 1,
      onTick: (ms) => this.recElapsedMs.set(ms),
    });
    this.recorderHandle = handle;

    handle.done
      .then((result) => {
        if (this.recorderHandle !== handle || this.destroyed) return;
        this.recorderHandle = null;
        this.recording.set(false);
        this.busy.set(false);
        playBeep(this.soundOn(), 720, 0.12, 0.12);
        haptic(25);
        this.enterVideoReview(result);
      })
      .catch((error: unknown) => {
        if (this.recorderHandle === handle) {
          this.recorderHandle = null;
          this.recording.set(false);
          this.busy.set(false);
        }
        if ((error as Error)?.message !== 'cancelado') {
          this.feedback.error(error, 'No se pudo grabar el video.');
        }
      });
  }

  private enterPhotoReview(canvas: HTMLCanvasElement): void {
    this.engine?.stop();
    this.engine?.releaseAudio();
    this.revokeVideoUrl();
    this.recordedVideo.set(null);
    this.queue.set([]);
    this.shot.set(canvas);
    this.screen.set('review');
  }

  private enterVideoReview(result: VideoCaptureResult): void {
    this.engine?.stop();
    this.engine?.releaseAudio();
    this.shot.set(null);
    this.queue.set([]);
    this.revokeVideoUrl();
    this.recordedVideo.set(result);
    this.videoPreviewUrl.set(URL.createObjectURL(result.blob));
    this.openPanel.set('none');
    this.screen.set('review');
  }

  async retake(): Promise<void> {
    this.revokeVideoUrl();
    this.recordedVideo.set(null);
    this.shot.set(null);
    this.queue.set([]);
    this.openPanel.set('none');
    this.screen.set('camera');
    await sleep(0);
    await this.startCamera(this.engine?.facing ?? 'user');
  }

  // ---------- Galería, compartir y subida ----------

  async pick(picker: HTMLInputElement): Promise<void> {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (files.length > 0) await this.loadGalleryFiles(files);
  }

  private async loadGalleryFiles(files: File[]): Promise<void> {
    try {
      const first = await loadPhoto(files[0]);
      this.cancelled = true;
      this.engine?.stop();
      this.engine?.releaseAudio();
      this.revokeVideoUrl();
      this.recordedVideo.set(null);
      this.queue.set(files);
      this.shot.set(first);
      this.screen.set('review');
    } catch (error) {
      this.feedback.error(error, 'No pudimos abrir esa foto. Prueba con otra.');
      if (!this.shot() && this.screen() === 'review') this.closed.emit();
    }
  }

  async share(): Promise<void> {
    const video = this.recordedVideo();
    if (video) {
      await this.feedback.run(async () => {
        await sharePhoto(video.blob, `navidad-video-${Date.now()}.${video.ext}`);
      });
      return;
    }

    const photo = this.shot();
    if (!photo) return;
    await this.feedback.run(async () => {
      const canvas = document.createElement('canvas');
      paintPhoto(canvas, photo, this.frame(), this.assets(), this.frameText());
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.93),
      );
      if (!blob) throw new Error('No se pudo preparar la foto');
      await sharePhoto(blob, `navidad-foto-${Date.now()}.jpg`);
    });
  }

  async upload(): Promise<void> {
    if (this.uploading()) return;

    // 1) Subida de video binario con progreso real
    const video = this.recordedVideo();
    if (video) {
      this.uploading.set(true);
      this.uploadRatio.set(0.05);
      this.uploadLabel.set('Subiendo video al álbum...');
      try {
        const caption = this.isBareFrame() ? '' : this.frameTitle().trim();
        await this.api.uploadVideo(
          video.blob,
          {
            mimeType: video.mimeType,
            thumb: video.thumbDataUrl,
            caption,
            width: video.width,
            height: video.height,
            durationMs: video.durationMs,
          },
          (ratio) => {
            this.uploadRatio.set(ratio);
            this.uploadLabel.set(`Subiendo video... ${Math.round(ratio * 100)}%`);
          },
        );
        this.tenant.invalidate('photos');
        this.feedback.success('Video guardado en el álbum familiar');
        this.uploaded.emit();
      } catch (error) {
        this.feedback.error(error, 'No se pudo subir el video. Puedes guardarlo en tu celular.');
      } finally {
        this.uploading.set(false);
      }
      return;
    }

    // 2) Subida de foto(s) o collage
    const first = this.shot();
    if (!first) return;
    const queue = this.queue();
    const total = this.total();
    let done = 0;
    let failure: unknown = null;
    const caption = this.isBareFrame() ? '' : this.frameTitle().trim();

    this.uploading.set(true);
    for (let i = 0; i < total; i++) {
      this.uploadLabel.set(total > 1 ? `Subiendo ${i + 1} de ${total}...` : 'Subiendo tu foto...');
      this.uploadRatio.set((i + 0.35) / total);
      try {
        const photo = i === 0 ? first : await loadPhoto(queue[i]);
        const canvas = document.createElement('canvas');
        paintPhoto(canvas, photo, this.frame(), this.assets(), this.frameText());
        await this.api.uploadPhoto({ ...encodePhoto(canvas), caption });
        done++;
        this.uploadRatio.set(done / total);
      } catch (error) {
        failure = error;
      }
    }
    this.uploading.set(false);

    if (done === 0) {
      this.feedback.error(failure, 'No se pudo subir. Intenta de nuevo.');
      return;
    }
    this.tenant.invalidate('photos');
    if (failure) this.feedback.error(failure, `Subieron ${done} de ${total}.`);
    else this.feedback.success(done === 1 ? 'Ya está en el álbum' : `${done} fotos en el álbum`);
    this.uploaded.emit();
  }

  private revokeVideoUrl(): void {
    const url = this.videoPreviewUrl();
    if (url) {
      URL.revokeObjectURL(url);
      this.videoPreviewUrl.set('');
    }
  }

  private async requestWakeLock(): Promise<void> {
    try {
      this.wakeLock = await navigator.wakeLock?.request('screen');
    } catch {
      // No soportado o rechazado; no afecta.
    }
  }

  private releaseWakeLock(): void {
    try {
      void this.wakeLock?.release();
    } catch {
      // Sin efecto.
    }
    this.wakeLock = null;
  }
}
