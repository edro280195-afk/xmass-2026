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
import { preparePhoto } from '../../core/image-resize';
import { Photo } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

interface UploadProgress {
  current: number;
  total: number;
}

@Component({
  selector: 'app-photos',
  imports: [DatePipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="page">
      <h1 class="title rise">El álbum</h1>
      <p class="lede rise mt-2" style="--i: 1">
        Las fotos de todos en un solo lugar. Las de esta Navidad y las de antes también.
      </p>

      <input #picker type="file" accept="image/*" multiple class="sr-only" tabindex="-1" aria-hidden="true" (change)="upload(picker)" />

      @if (progress(); as p) {
        <div class="mt-5" role="status">
          <p class="font-bold">Subiendo foto {{ p.current }} de {{ p.total }}</p>
          <div class="mt-2 h-2 overflow-hidden rounded-full bg-glacier-200/15">
            <div class="h-full origin-left rounded-full bg-snow transition-transform duration-500" [style.transform]="'scaleX(' + (p.current - 0.5) / p.total + ')'"></div>
          </div>
          <p class="meta mt-2">No cierres esta pantalla.</p>
        </div>
      } @else {
        <button type="button" class="btn btn-primary rise mt-5 w-full" style="--i: 2" (click)="picker.click()">
          <app-icon name="camera" />
          Subir fotos
        </button>
      }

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
                <button type="button" class="relative block aspect-square w-full overflow-hidden rounded-xl bg-glacier-200/10 transition active:scale-95" [attr.aria-label]="'Ver foto de ' + author(photo)" (click)="open(i)">
                  <img [src]="media(photo.thumbPath)" alt="" loading="lazy" class="h-full w-full object-cover" />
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
            <p class="lede mx-auto mt-4 max-w-xs">Aquí todavía no hay nada. La primera foto siempre es la que más se recuerda.</p>
          </div>
        }
      }
    </div>

    @if (current(); as photo) {
      <div
        class="animate-fade-in fixed inset-0 z-[45] flex flex-col bg-night-950"
        role="dialog"
        aria-modal="true"
        aria-label="Foto"
      >
        <header class="flex items-center justify-between gap-3 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
          <button type="button" class="icon-btn" aria-label="Cerrar" (click)="close()">
            <app-icon name="x" size="h-6 w-6" />
          </button>
          <div class="min-w-0 text-center">
            <p class="truncate text-sm font-bold">{{ author(photo) }}</p>
            <p class="meta">{{ photo.createdAt | date: "d 'de' MMMM, h:mm a" }}</p>
          </div>
          <button type="button" class="icon-btn" aria-label="Guardar en mi celular" (click)="download(photo)">
            <app-icon name="download" size="h-6 w-6" />
          </button>
        </header>

        <div class="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center py-3" (touchstart)="onTouchStart($event)" (touchend)="onTouchEnd($event)">
          @for (shown of [photo]; track shown.id) {
            <img [src]="media(shown.imagePath)" [alt]="'Foto de ' + author(shown)" class="max-h-full max-w-full object-contain" [class]="slide()" />
          }
          @if (index()! > 0) {
            <button type="button" class="icon-btn absolute left-2 hidden bg-night-950/60 sm:grid" aria-label="Foto anterior" (click)="move(-1)">
              <app-icon name="back" />
            </button>
          }
          @if (index()! < photos()!.length - 1) {
            <button type="button" class="icon-btn absolute right-2 hidden bg-night-950/60 sm:grid" aria-label="Foto siguiente" (click)="move(1)">
              <app-icon name="chevron" />
            </button>
          }
        </div>

        <footer class="mx-auto flex w-full max-w-lg gap-2.5 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          @if (auth.isAdmin()) {
            <button type="button" class="btn btn-secondary flex-1" [disabled]="saving()" (click)="toggleCover(photo)">
              <app-icon name="home" />
              {{ photo.isCover ? 'Quitar de portada' : 'Usar de portada' }}
            </button>
          }
          @if (photo.canDelete) {
            <button type="button" class="btn btn-secondary" [class.flex-1]="!auth.isAdmin()" [attr.aria-label]="'Borrar foto'" (click)="remove(photo)">
              <app-icon name="trash" />
              @if (!auth.isAdmin()) {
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
  private readonly feedback = inject(FeedbackService);

  readonly media = mediaUrl;
  readonly placeholders = [1, 2, 3, 4, 5, 6];

  readonly photos = signal<Photo[] | null>(null);
  readonly loadError = signal('');
  readonly progress = signal<UploadProgress | null>(null);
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

  async ngOnInit(): Promise<void> {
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
      this.loadError.set(errorMessage(error, 'No se pudo abrir el álbum.'));
    }
  }

  async upload(picker: HTMLInputElement): Promise<void> {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (files.length === 0) return;

    let uploaded = 0;
    let failure: unknown = null;

    for (const [position, file] of files.entries()) {
      this.progress.set({ current: position + 1, total: files.length });
      try {
        const prepared = await preparePhoto(file);
        await this.api.uploadPhoto(prepared);
        uploaded++;
      } catch (error) {
        failure = error;
      }
    }
    this.progress.set(null);

    if (failure) {
      const fallback =
        uploaded > 0
          ? `Subieron ${uploaded} de ${files.length}. Alguna no se pudo leer.`
          : 'No se pudo subir. Prueba con otra foto.';
      this.feedback.error(failure, fallback);
    } else {
      this.feedback.success(uploaded === 1 ? 'Foto subida' : `${uploaded} fotos subidas`);
    }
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
    // Si hay una confirmación abierta, el teclado es suyo.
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
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `navidad-${photo.id.slice(0, 8)}.jpg`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  }

  async toggleCover(photo: Photo): Promise<void> {
    this.saving.set(true);
    await this.feedback.run(
      async () => {
        await this.api.updateEvent({ heroPhotoId: photo.isCover ? null : photo.id });
        this.photos.set(await this.api.getPhotos());
      },
      photo.isCover ? 'Ya no es la portada' : 'Ahora es la portada del inicio',
    );
    this.saving.set(false);
  }

  async remove(photo: Photo): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Borrar foto',
      message: 'Se quitará del álbum para toda la familia.',
      confirmLabel: 'Sí, borrarla',
    });
    if (!accepted) return;

    const done = await this.feedback.run(async () => {
      await this.api.deletePhoto(photo.id);
      this.photos.set(await this.api.getPhotos());
    }, 'Foto borrada');
    if (done) this.close();
  }
}
