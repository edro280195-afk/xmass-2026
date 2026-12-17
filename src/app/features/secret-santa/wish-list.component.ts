import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { FeedbackService } from '../../core/feedback.service';
import { mediaUrl, storeName } from '../../core/format';
import { loadWishPhoto } from '../../core/image-resize';
import { Wish } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

interface Draft {
  title: string;
  price: string;
  notes: string;
  url: string;
  /** Foto nueva por subir; vacío si no se cambia. */
  photo: string;
}

const LINK = /(?:https?:\/\/|www\.)\S+/i;
let nextId = 0;

/**
 * La lista de regalos de una persona. No tiene límite: se escribe lo que se
 * quiera, se pegan enlaces de tiendas o se suben fotos.
 */
@Component({
  selector: 'app-wish-list',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block text-left' },
  template: `
    @if (editable() && collapsed() && !opened()) {
      <button type="button" class="btn btn-secondary w-full" (click)="opened.set(true)">
        <app-icon name="plus" />
        Agregar algo a su lista
      </button>
    } @else if (editable()) {
      <form (ngSubmit)="add()">
        <label class="field-label" [for]="inputId">{{ photo() ? '¿Qué es lo de la foto?' : 'Escríbelo o pega enlaces' }}</label>
        <textarea
          [id]="inputId"
          name="wish"
          class="field resize-none"
          rows="2"
          [placeholder]="photo() ? 'Opcional: unos tenis blancos del 25' : 'Una chamarra azul talla M'"
          [ngModel]="text()"
          (ngModelChange)="text.set($event)"
        ></textarea>

        @if (photo()) {
          <div class="mt-2.5 flex items-center gap-3">
            <img [src]="photo()" alt="Foto elegida" class="h-20 w-20 rounded-2xl object-cover" />
            <button type="button" class="link" (click)="photo.set('')">
              <app-icon name="x" size="h-4 w-4" />
              Quitar foto
            </button>
          </div>
        }

        <div class="mt-2.5 flex gap-2.5">
          <label class="btn btn-secondary shrink-0 cursor-pointer !px-4 focus-within:outline-2 focus-within:outline-glacier-300">
            <app-icon name="camera" />
            Foto
            <input type="file" accept="image/*" class="sr-only" (change)="pickPhoto($event)" />
          </label>
          <button type="submit" class="btn btn-primary flex-1 !px-3" [disabled]="busy() || (!text().trim() && !photo())">
            {{ busy() ? busyLabel() : 'Agregar' }}
          </button>
        </div>
        <p class="meta mt-2">
          De Mercado Libre, Amazon u otra tienda: abre el producto, toca Compartir, copia el enlace y
          pégalo aquí. Puedes pegar varios de una vez.
        </p>
      </form>
    }

    <ul class="rows mt-4">
      @for (wish of items(); track wish.id) {
        <li class="py-4">
          @if (editingId() === wish.id) {
            <form class="animate-fade-in grid gap-3" (ngSubmit)="saveEdit(wish)">
              <div>
                <label class="field-label" [attr.for]="'wish-title-' + wish.id">¿Qué es?</label>
                <input [id]="'wish-title-' + wish.id" name="title" class="field" maxlength="140" [ngModel]="draft().title" (ngModelChange)="patchDraft({ title: $event })" />
              </div>
              <div>
                <label class="field-label" [attr.for]="'wish-price-' + wish.id">Precio aproximado (opcional)</label>
                <input [id]="'wish-price-' + wish.id" name="price" class="field" maxlength="40" placeholder="Ej. $450" [ngModel]="draft().price" (ngModelChange)="patchDraft({ price: $event })" />
              </div>
              <div>
                <label class="field-label" [attr.for]="'wish-notes-' + wish.id">Detalles (opcional)</label>
                <input [id]="'wish-notes-' + wish.id" name="notes" class="field" maxlength="300" placeholder="Talla, color o notas" [ngModel]="draft().notes" (ngModelChange)="patchDraft({ notes: $event })" />
              </div>
              <div>
                <label class="field-label" [attr.for]="'wish-url-' + wish.id">Enlace de la tienda (opcional)</label>
                <input [id]="'wish-url-' + wish.id" name="url" class="field" inputmode="url" placeholder="https://..." [ngModel]="draft().url" (ngModelChange)="patchDraft({ url: $event })" />
              </div>
              <label class="btn btn-secondary cursor-pointer focus-within:outline-2 focus-within:outline-glacier-300">
                <app-icon [name]="draft().photo ? 'check' : 'camera'" />
                {{ draft().photo ? 'Foto lista' : 'Poner o cambiar la foto' }}
                <input type="file" accept="image/*" class="sr-only" (change)="pickDraftPhoto($event)" />
              </label>
              <div class="grid grid-cols-2 gap-2.5">
                <button type="button" class="btn btn-secondary" (click)="editingId.set('')">Cancelar</button>
                <button type="submit" class="btn btn-primary" [disabled]="busy() || !draft().title.trim()">Guardar</button>
              </div>
              <button type="button" class="link justify-self-start !text-berry-300" [disabled]="busy()" (click)="remove(wish)">
                <app-icon name="trash" size="h-4 w-4" />
                Quitar de la lista
              </button>
            </form>
          } @else {
            <div class="flex items-start gap-3.5">
              <div class="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-2xl bg-glacier-200/10 text-glacier-300">
                @if (wish.imagePath && !broken().includes(wish.id)) {
                  <img
                    [src]="media(wish.imagePath)"
                    alt=""
                    loading="lazy"
                    referrerpolicy="no-referrer"
                    class="h-full w-full bg-snow object-contain"
                    (error)="markBroken(wish.id)"
                  />
                } @else {
                  <app-icon name="gift" />
                }
              </div>
              <div class="min-w-0 flex-1">
                <p class="line-clamp-3 leading-snug font-bold break-words">{{ wish.title }}</p>
                @if (wish.price) {
                  <p class="meta mt-0.5">{{ wish.price }}</p>
                }
                @if (wish.notes) {
                  <p class="meta mt-0.5 break-words">{{ wish.notes }}</p>
                }
                @if (wish.url) {
                  <a class="link" [href]="wish.url" target="_blank" rel="noopener noreferrer">
                    Ver en {{ store(wish.url) }}
                    <app-icon name="external" size="h-4 w-4" />
                  </a>
                }
              </div>
              @if (editable()) {
                <button type="button" class="icon-btn -mt-1 -mr-1.5 shrink-0" [attr.aria-label]="'Editar ' + wish.title" (click)="startEdit(wish)">
                  <app-icon name="edit" />
                </button>
              }
            </div>
          }
        </li>
      } @empty {
        <li class="meta py-4">{{ emptyText() }}</li>
      }
    </ul>
  `,
})
export class WishListComponent {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly items = input.required<Wish[]>();
  readonly memberId = input.required<string>();
  readonly editable = input(false);
  /** Al ver la lista de otra persona, primero se ve la lista y no el formulario. */
  readonly collapsed = input(false);
  readonly emptyText = input('Todavía no hay nada en la lista.');
  /** Texto que llega al compartir un enlace desde otra app. */
  readonly sharedText = input('');
  /** Algo cambió: quien usa el componente vuelve a pedir la lista. */
  readonly changed = output<void>();

  readonly inputId = `wish-input-${++nextId}`;
  readonly media = mediaUrl;
  readonly store = storeName;

  readonly text = linkedSignal(() => this.sharedText());
  readonly photo = signal('');
  readonly opened = signal(false);
  readonly busy = signal(false);
  readonly busyLabel = signal('');
  readonly editingId = signal('');
  readonly draft = signal<Draft>({ title: '', price: '', notes: '', url: '', photo: '' });
  readonly broken = signal<string[]>([]);

  async add(): Promise<void> {
    const text = this.text().trim();
    const photo = this.photo();
    if (this.busy() || (!text && !photo)) return;

    const link = LINK.exec(text)?.[0] ?? '';
    this.busyLabel.set(link ? 'Leyendo el enlace...' : 'Guardando...');
    this.busy.set(true);

    let withoutPhoto = false;
    const done = await this.feedback.run(async () => {
      if (photo) {
        await this.api.addWish({
          memberId: this.memberId(),
          title: text.replace(link, '').trim(),
          url: link,
          photo,
        });
      } else {
        const { added } = await this.api.importWishes(this.memberId(), text);
        withoutPhoto = added.some((wish) => wish.url && !wish.imagePath);
      }
    });
    this.busy.set(false);
    if (!done) return;

    this.text.set('');
    this.photo.set('');
    this.feedback.success(
      withoutPhoto
        ? 'Agregado. Esa tienda no dejó ver la foto: ponle una con el lápiz.'
        : 'Agregado a la lista',
    );
    this.changed.emit();
  }

  async pickPhoto(event: Event): Promise<void> {
    const photo = await this.readPhoto(event);
    if (photo) this.photo.set(photo);
  }

  async pickDraftPhoto(event: Event): Promise<void> {
    const photo = await this.readPhoto(event);
    if (photo) this.patchDraft({ photo });
  }

  startEdit(wish: Wish): void {
    this.draft.set({ title: wish.title, price: wish.price, notes: wish.notes, url: wish.url, photo: '' });
    this.editingId.set(wish.id);
  }

  patchDraft(changes: Partial<Draft>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  async saveEdit(wish: Wish): Promise<void> {
    const { title, price, notes, url, photo } = this.draft();
    if (!title.trim()) return;

    this.busy.set(true);
    const done = await this.feedback.run(
      () => this.api.updateWish(wish.id, { title, price, notes, url, ...(photo ? { photo } : {}) }),
      'Cambios guardados',
    );
    this.busy.set(false);
    if (!done) return;

    this.broken.update((ids) => ids.filter((id) => id !== wish.id));
    this.editingId.set('');
    this.changed.emit();
  }

  async remove(wish: Wish): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Quitar de la lista',
      message: wish.title,
      confirmLabel: 'Sí, quitar',
    });
    if (!accepted) return;

    this.busy.set(true);
    const done = await this.feedback.run(() => this.api.deleteWish(wish.id), 'Quitado de la lista');
    this.busy.set(false);
    if (!done) return;

    this.editingId.set('');
    this.changed.emit();
  }

  markBroken(id: string): void {
    this.broken.update((ids) => [...ids, id]);
  }

  private async readPhoto(event: Event): Promise<string> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Se limpia para poder elegir otra vez el mismo archivo.
    input.value = '';
    if (!file) return '';
    try {
      return await loadWishPhoto(file);
    } catch (error) {
      this.feedback.error(error, 'No pudimos abrir esa foto. Intenta con otra.');
      return '';
    }
  }
}
