import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName, mediaUrl } from '../../core/format';
import { Photo } from '../../core/models';
import { sharePhoto } from '../../core/share-photo';
import { TenantStateService } from '../../core/tenant-state.service';
import { IconComponent } from '../../shared/icon.component';
import { PhotoStudioComponent } from './photo-studio.component';
import { formatTimerClock } from './studio-capture';

@Component({
  selector: 'app-photos',
  imports: [DatePipe, IconComponent, PhotoStudioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="page">
      <h1 class="title rise">El álbum</h1>
      <p class="lede rise mt-2" style="--i: 1">
        Toma fotos, collages o videos de 10, 15 y 30 s con marcos navideños y texto personalizado.
      </p>

      <input #picker type="file" accept="image/*" multiple class="sr-only" tabindex="-1" aria-hidden="true" (change)="pick(picker)" />

      <div class="rise mt-5 space-y-2.5" style="--i: 2">
        <button type="button" class="btn btn-primary w-full" (click)="openStudio([])">
          <app-icon name="camera" />
          Abrir cámara navideña
        </button>
        <button type="button" class="btn btn-secondary w-full" (click)="picker.click()">
          <app-icon name="image" />
          Enmarcar fotos de mi galería
        </button>
      </div>

      @if (loadError()) {
        <p class="lede mt-8">{{ loadError() }}</p>
        <button type="button" class="btn btn-secondary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (photos() === null) {
        <div class="mt-6 grid grid-cols-3 gap-1.5" aria-label="Cargando">
          @for (n of placeholders; track n) {
            <div class="skeleton aspect-square"></div>
          }
        </div>
      } @else {
        @if (photos()!.length > 0) {
          <ul class="mt-6 grid grid-cols-3 gap-1.5">
            @for (photo of photos(); track photo.id; let i = $index) {
              <li class="rise" [style.--i]="i < 9 ? i : 0">
                <button
                  type="button"
                  class="relative block aspect-square w-full overflow-hidden rounded-xl bg-glacier-200/10 transition active:scale-95"
                  [attr.aria-label]="(photo.mediaType === 'video' ? 'Ver video de ' : 'Ver foto de ') + author(photo)"
                  (click)="open(i)"
                >
                  <img [src]="media(photo.thumbPath)" alt="" loading="lazy" class="h-full w-full object-cover" />

                  @if (photo.mediaType === 'video') {
                    <span class="absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded-full bg-night-950/80 px-2 py-0.5 text-[0.68rem] font-bold text-snow backdrop-blur-sm">
                      <app-icon name="play" [filled]="true" size="h-3 w-3" />
                      <span class="tabular-nums">{{ formatDuration(photo.durationMs) }}</span>
                    </span>
                  }

                  @if (photo.isCover) {
                    <span class="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-snow text-night-900" aria-label="Es la portada">
                      <app-icon name="home" size="h-4 w-4" />
                    </span>
                  }
                </button>
              </li>
            }
          </ul>
        } @else {
          <div class="mt-12 text-center">
            <span class="mx-auto grid h-24 w-24 place-items-center rounded-full border-2 border-dashed border-glacier-200/35 text-glacier-200">
              <app-icon name="image" size="h-10 w-10" />
            </span>
            <p class="lede mx-auto mt-4 max-w-xs">
              Aquí todavía no hay recuerdos. Estrena el álbum con una foto o un video navideño.
            </p>
          </div>
        }
      }
    </div>

    @if (studio(); as files) {
      <app-photo-studio [files]="files" (closed)="closeStudio()" (uploaded)="onUploaded()" />
    }

    @if (current(); as photo) {
      <div
        class="animate-fade-in fixed inset-0 z-[45] flex flex-col bg-night-950"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="photo.mediaType === 'video' ? 'Video' : 'Foto'"
      >
        <header class="flex items-center justify-between gap-3 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
          <button type="button" class="icon-btn" aria-label="Cerrar" (click)="close()">
            <app-icon name="x" size="h-6 w-6" />
          </button>
          <div class="min-w-0 text-center">
            <p class="truncate text-sm font-bold">{{ author(photo) }}</p>
            <p class="meta">{{ photo.createdAt | date: "d 'de' MMMM, h:mm a" }}</p>
          </div>
          <button type="button" class="icon-btn" aria-label="Compartir o guardar en mi celular" (click)="download(photo)">
            <app-icon name="download" size="h-6 w-6" />
          </button>
        </header>

        <div
          class="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center py-3"
          (touchstart)="onTouchStart($event)"
          (touchend)="onTouchEnd($event)"
        >
          @for (shown of [photo]; track shown.id) {
            @if (shown.mediaType === 'video') {
              <video
                [src]="media(shown.imagePath)"
                [poster]="media(shown.thumbPath)"
                controls
                autoplay
                loop
                playsinline
                class="max-h-full max-w-full rounded-xl object-contain"
                [class]="slide()"
              ></video>
            } @else {
              <img
                [src]="media(shown.imagePath)"
                [alt]="'Foto de ' + author(shown)"
                class="max-h-full max-w-full object-contain"
                [class]="slide()"
              />
            }
          }
          @if (index()! > 0) {
            <button type="button" class="icon-btn absolute left-2 hidden bg-night-950/60 sm:grid" aria-label="Anterior" (click)="move(-1)">
              <app-icon name="back" />
            </button>
          }
          @if (index()! < photos()!.length - 1) {
            <button type="button" class="icon-btn absolute right-2 hidden bg-night-950/60 sm:grid" aria-label="Siguiente" (click)="move(1)">
              <app-icon name="chevron" />
            </button>
          }
        </div>

        <footer class="mx-auto flex w-full max-w-lg gap-2.5 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          @if (auth.isAdmin() && photo.mediaType !== 'video') {
            <button type="button" class="btn btn-secondary flex-1" [disabled]="saving()" (click)="toggleCover(photo)">
              <app-icon name="home" />
              {{ photo.isCover ? 'Quitar de portada' : 'Usar de portada' }}
            </button>
          }
          @if (photo.canDelete) {
            <button
              type="button"
              class="btn btn-secondary"
              [class.flex-1]="!auth.isAdmin() || photo.mediaType === 'video'"
              [attr.aria-label]="photo.mediaType === 'video' ? 'Borrar video' : 'Borrar foto'"
              (click)="remove(photo)"
            >
              <app-icon name="trash" />
              @if (!auth.isAdmin() || photo.mediaType === 'video') {
                Borrar
              }
            </button>
          }
        </footer>
      </div>
    }
  `,
})
export class PhotosComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly media = mediaUrl;
  readonly placeholders = [1, 2, 3, 4, 5, 6];

  readonly photos = signal<Photo[] | null>(null);
  readonly loadError = signal('');
  readonly studio = signal<File[] | null>(null);
  readonly saving = signal(false);
  readonly index = signal<number | null>(null);
  readonly slide = signal('animate-fade-in');

  readonly current = computed(() => {
    const index = this.index();
    return index === null ? null : (this.photos()?.[index] ?? null);
  });

  private touchX = 0;

  author(photo: Photo): string {
    return firstName(photo.authorName ?? '') || photo.familyAlias || 'la familia';
  }

  formatDuration(ms?: number): string {
    return formatTimerClock(ms ?? 0);
  }

  async ngOnInit(): Promise<void> {
    const cached = this.tenant.getCached<Photo[]>('photos');
    if (cached) this.photos.set(cached);
    await this.load();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      this.photos.set(await this.api.getPhotos());
    } catch (error) {
      if (!this.photos()) {
        this.loadError.set(errorMessage(error, 'No se pudo abrir el álbum.'));
      }
    }
  }

  pick(picker: HTMLInputElement): void {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (files.length > 0) this.openStudio(files);
  }

  openStudio(files: File[]): void {
    this.studio.set(files);
  }

  closeStudio(): void {
    this.studio.set(null);
  }

  async onUploaded(): Promise<void> {
    this.closeStudio();
    this.tenant.invalidate('photos');
    await this.load();
  }

  open(index: number): void {
    this.slide.set('animate-fade-in');
    this.index.set(index);
    document.body.style.overflow = 'hidden';
  }

  close(): void {
    this.index.set(null);
    document.body.style.overflow = '';
  }

  move(step: 1 | -1): void {
    const index = this.index();
    if (index === null) return;
    const next = index + step;
    if (next < 0 || next >= (this.photos()?.length ?? 0)) return;
    this.slide.set(step === 1 ? 'animate-frost-in-right' : 'animate-frost-in-left');
    this.index.set(next);
  }

  onKey(event: KeyboardEvent): void {
    if (this.index() === null || this.feedback.confirmation()) return;
    if (event.key === 'Escape') this.close();
    else if (event.key === 'ArrowRight') this.move(1);
    else if (event.key === 'ArrowLeft') this.move(-1);
  }

  onTouchStart(event: TouchEvent): void {
    this.touchX = event.changedTouches[0].clientX;
  }

  onTouchEnd(event: TouchEvent): void {
    const dx = event.changedTouches[0].clientX - this.touchX;
    if (Math.abs(dx) > 50) this.move(dx < 0 ? 1 : -1);
  }

  async download(photo: Photo): Promise<void> {
    await this.feedback.run(async () => {
      const response = await fetch(mediaUrl(photo.imagePath));
      if (!response.ok) throw new Error('No se pudo descargar');
      const blob = await response.blob();
      const isVideo = photo.mediaType === 'video' || blob.type.startsWith('video/');
      const ext = isVideo ? (blob.type.includes('mp4') ? 'mp4' : 'webm') : 'jpg';
      await sharePhoto(blob, `navidad-${photo.id.slice(0, 8)}.${ext}`);
    });
  }

  async toggleCover(photo: Photo): Promise<void> {
    this.saving.set(true);
    await this.feedback.run(
      async () => {
        await this.api.updateEvent({ heroPhotoId: photo.isCover ? null : photo.id });
        this.tenant.invalidate('photos');
        this.photos.set(await this.api.getPhotos());
      },
      photo.isCover ? 'Ya no es la portada' : 'Ahora es la portada del inicio',
    );
    this.saving.set(false);
  }

  async remove(photo: Photo): Promise<void> {
    const isVideo = photo.mediaType === 'video';
    const accepted = await this.feedback.confirm({
      title: isVideo ? 'Borrar video' : 'Borrar foto',
      message: 'Se quitará del álbum para toda la familia.',
      confirmLabel: 'Sí, borrar',
    });
    if (!accepted) return;

    const done = await this.feedback.run(async () => {
      await this.api.deletePhoto(photo.id);
      this.tenant.invalidate('photos');
      this.photos.set(await this.api.getPhotos());
    }, isVideo ? 'Video borrado' : 'Foto borrada');
    if (done) this.close();
  }
}
