import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName } from '../../core/format';
import { FamilyGroup, ShoppingAction, ShoppingCategory, ShoppingItem } from '../../core/models';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { SheetComponent } from '../../shared/sheet.component';

type Filter = 'free' | 'all' | 'mine';
type ClaimAs = 'NONE' | 'SELF' | 'FAMILY';

const CATEGORIES: Array<{ id: ShoppingCategory; label: string }> = [
  { id: 'CENA', label: 'Cena' },
  { id: 'BEBIDAS', label: 'Bebidas' },
  { id: 'POSTRES', label: 'Postres' },
  { id: 'DESECHABLES', label: 'Hielo y desechables' },
  { id: 'DECORACION', label: 'Decoración' },
  { id: 'OTROS', label: 'Otras cosas' },
];

@Component({
  selector: 'app-shopping',
  imports: [FormsModule, FamilyAvatarComponent, IconComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">La lista</h1>
      <p class="lede rise mt-2" style="--i: 1">{{ summary() }}</p>

      @if (loadError()) {
        <p class="lede mt-6">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (loading()) {
        <div class="mt-6 space-y-3" aria-label="Cargando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-16"></div>
          <div class="skeleton h-16"></div>
        </div>
      } @else {
        <button type="button" class="btn btn-primary rise mt-5 w-full" style="--i: 2" (click)="openAdd()">
          <app-icon name="plus" />
          Agregar algo
        </button>

        <div class="segmented mt-4" role="group" aria-label="Qué mostrar">
          <button type="button" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">Todo</button>
          <button type="button" [attr.aria-pressed]="filter() === 'free'" (click)="filter.set('free')">Sin dueño</button>
          <button type="button" [attr.aria-pressed]="filter() === 'mine'" (click)="filter.set('mine')">Mi casa</button>
        </div>

        @for (group of groups(); track group.id) {
          <section class="mt-9">
            <h2 class="heading !text-xl">{{ group.label }}</h2>
            <ul class="rows mt-1">
              @for (item of group.items; track item.id) {
                <li class="row">
                  <button
                    type="button"
                    class="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left"
                    (click)="open(item)"
                  >
                    @if (item.status === 'PURCHASED') {
                      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-snow text-night-900">
                        <app-icon name="check" />
                      </span>
                    } @else if (item.status === 'CLAIMED') {
                      <app-family-avatar [emblem]="item.claimedByFamilyEmoji ?? 'snowflake'" [color]="familyColor(item.claimedByFamilyId)" size="sm" class="mx-0.5" />
                    } @else {
                      <span class="mx-0.5 h-9 w-9 shrink-0 rounded-full border-2 border-dashed border-glacier-200/40"></span>
                    }
                    <span class="min-w-0">
                      <span class="block leading-snug font-bold" [class.text-frost]="item.status === 'PURCHASED'">
                        {{ item.title }}
                      </span>
                      <span class="meta block">{{ detail(item) }}</span>
                    </span>
                  </button>
                  @if (item.status === 'PENDING') {
                    <button type="button" class="btn btn-secondary btn-sm shrink-0" [disabled]="saving()" (click)="act(item, 'CLAIM_SELF')">
                      Yo lo llevo
                    </button>
                  } @else {
                    <button type="button" class="icon-btn" [attr.aria-label]="'Opciones de ' + item.title" (click)="open(item)">
                      <app-icon name="chevron" />
                    </button>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty {
          <p class="lede mt-10 text-center">{{ emptyText() }}</p>
        }
      }
    </div>

    @if (selected(); as item) {
      <app-sheet [title]="item.title" (closed)="selected.set(null)">
        <p class="lede">{{ detail(item) }}</p>
        @if (item.notes) {
          <p class="meta mt-1">{{ item.notes }}</p>
        }

        <div class="mt-6 grid gap-2.5">
          @if (item.status === 'PENDING') {
            <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="act(item, 'CLAIM_SELF')">Yo lo llevo</button>
            <button type="button" class="btn btn-secondary" [disabled]="saving()" (click)="act(item, 'CLAIM_FAMILY')">Lo lleva mi casa</button>
          } @else if (item.status === 'CLAIMED' && canManage(item)) {
            <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="act(item, 'MARK_PURCHASED')">Ya lo compré</button>
          }
        </div>

        @if (item.status !== 'PENDING' && canManage(item)) {
          <form class="mt-6" (ngSubmit)="saveExpense(item)">
            <label class="field-label" for="item-cost">¿Cuánto costó? Se suma a los gastos de todos.</label>
            <div class="flex gap-2">
              <input
                id="item-cost"
                name="cost"
                type="number"
                inputmode="decimal"
                min="1"
                step="0.01"
                class="field"
                placeholder="250"
                [ngModel]="cost()"
                (ngModelChange)="cost.set($event)"
              />
              <button type="submit" class="btn btn-secondary shrink-0" [disabled]="saving() || !cost() || cost()! <= 0">Anotar</button>
            </div>
          </form>
          <button type="button" class="link mt-4" [disabled]="saving()" (click)="act(item, 'UNCLAIM')">
            Ya no lo llevamos, dejarlo libre
          </button>
        }

        @if (auth.isAdmin() || item.createdByMemberId === auth.member()?.id) {
          <button type="button" class="link mt-2 !flex !text-berry-300" (click)="remove(item)">
            <app-icon name="trash" />
            Quitar de la lista
          </button>
        }
      </app-sheet>
    }

    @if (adding()) {
      <app-sheet title="Agregar a la lista" (closed)="adding.set(false)">
        <form (ngSubmit)="add()">
          <label class="field-label" for="new-title">¿Qué hace falta?</label>
          <input id="new-title" name="title" class="field" maxlength="80" placeholder="Hielo, refrescos, pavo..." [ngModel]="newTitle()" (ngModelChange)="newTitle.set($event)" />

          <label class="field-label mt-4" for="new-quantity">¿Cuánto?</label>
          <input id="new-quantity" name="quantity" class="field" maxlength="40" placeholder="3 bolsas" [ngModel]="newQuantity()" (ngModelChange)="newQuantity.set($event)" />

          <p class="field-label mt-4">¿De qué es?</p>
          <div class="flex flex-wrap gap-2">
            @for (category of categories; track category.id) {
              <button type="button" class="chip" [attr.aria-pressed]="newCategory() === category.id" (click)="newCategory.set(category.id)">
                {{ category.label }}
              </button>
            }
          </div>

          <p class="field-label mt-4">¿Quién lo lleva?</p>
          <div class="segmented">
            <button type="button" [attr.aria-pressed]="newClaim() === 'NONE'" (click)="newClaim.set('NONE')">Nadie aún</button>
            <button type="button" [attr.aria-pressed]="newClaim() === 'SELF'" (click)="newClaim.set('SELF')">Yo</button>
            <button type="button" [attr.aria-pressed]="newClaim() === 'FAMILY'" (click)="newClaim.set('FAMILY')">Mi casa</button>
          </div>

          <label class="field-label mt-4" for="new-notes">Nota (opcional)</label>
          <input id="new-notes" name="notes" class="field" maxlength="140" placeholder="Que sea sin azúcar" [ngModel]="newNotes()" (ngModelChange)="newNotes.set($event)" />

          <button type="submit" class="btn btn-primary mt-6 w-full" [disabled]="saving() || !newTitle().trim()">
            Agregar
          </button>
        </form>
      </app-sheet>
    }
  `,
})
export class ShoppingComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly categories = CATEGORIES;

  readonly items = signal<ShoppingItem[]>([]);
  private readonly families = signal<FamilyGroup[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly filter = signal<Filter>('all');
  readonly selected = signal<ShoppingItem | null>(null);
  readonly cost = signal<number | null>(null);

  readonly adding = signal(false);
  readonly newTitle = signal('');
  readonly newQuantity = signal('');
  readonly newNotes = signal('');
  readonly newCategory = signal<ShoppingCategory>('CENA');
  readonly newClaim = signal<ClaimAs>('NONE');

  readonly summary = computed(() => {
    if (this.loading()) return 'Lo que hace falta para la cena.';
    const total = this.items().length;
    const free = this.items().filter((i) => i.status === 'PENDING').length;
    if (total === 0) return 'Todavía está vacía. Anota lo primero que se te ocurra.';
    if (free === 0) return 'Todo tiene quien lo lleve. Qué buen equipo.';
    return free === 1
      ? 'Solo queda 1 cosa sin dueño.'
      : `Quedan ${free} cosas sin dueño. Aparta la tuya.`;
  });

  private readonly visible = computed(() => {
    const familyId = this.auth.family()?.id;
    switch (this.filter()) {
      case 'free':
        return this.items().filter((i) => i.status === 'PENDING');
      case 'mine':
        return this.items().filter((i) => i.claimedByFamilyId === familyId);
      default:
        return this.items();
    }
  });

  readonly groups = computed(() =>
    CATEGORIES.map((category) => ({
      ...category,
      items: this.visible().filter((i) => i.category === category.id),
    })).filter((group) => group.items.length > 0),
  );

  readonly emptyText = computed(() => {
    if (this.filter() === 'free') return 'No queda nada libre.';
    if (this.filter() === 'mine') return 'Tu casa todavía no aparta nada.';
    return 'La lista está vacía.';
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const [items, families] = await Promise.all([this.api.getShopping(), this.api.getFamilies()]);
      this.items.set(items);
      this.families.set(families);
      this.loading.set(false);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar la lista.'));
    }
  }

  familyColor(familyId: string | null): string {
    return this.families().find((f) => f.id === familyId)?.accentColor ?? '#0284c7';
  }

  detail(item: ShoppingItem): string {
    const quantity = item.quantity && item.quantity !== '1' ? `${item.quantity}. ` : '';
    const who = item.claimedByMemberName
      ? firstName(item.claimedByMemberName)
      : item.claimedByFamilyAlias;

    if (item.status === 'PURCHASED') return `${quantity}${who ? `Ya lo compró ${who}` : 'Ya está'}`;
    if (item.status === 'CLAIMED') return `${quantity}Lo lleva ${who ?? 'alguien'}`;
    return `${quantity}Sin dueño`;
  }

  /** Solo quien lo apartó (o su casa) y el organizador pueden cambiarlo. */
  canManage(item: ShoppingItem): boolean {
    return this.auth.isAdmin() || item.claimedByFamilyId === this.auth.family()?.id;
  }

  open(item: ShoppingItem): void {
    this.cost.set(item.estimatedCost);
    this.selected.set(item);
  }

  openAdd(): void {
    this.newTitle.set('');
    this.newQuantity.set('');
    this.newNotes.set('');
    this.newClaim.set('NONE');
    this.adding.set(true);
  }

  async act(item: ShoppingItem, action: ShoppingAction): Promise<void> {
    const messages: Record<ShoppingAction, string> = {
      CLAIM_SELF: 'Apartado a tu nombre',
      CLAIM_FAMILY: 'Apartado para tu casa',
      UNCLAIM: 'Quedó libre',
      MARK_PURCHASED: 'Marcado como comprado',
    };
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.updateShoppingItem(item.id, action);
      this.items.set(await this.api.getShopping());
    }, messages[action]);
    this.saving.set(false);
    if (done) this.selected.set(null);
  }

  async saveExpense(item: ShoppingItem): Promise<void> {
    const amount = Number(this.cost());
    if (!amount || amount <= 0) return;

    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.createExpense({ description: item.title, amount, shoppingItemId: item.id });
      if (item.status !== 'PURCHASED') {
        await this.api.updateShoppingItem(item.id, 'MARK_PURCHASED');
      }
      this.items.set(await this.api.getShopping());
    }, 'Gasto anotado');
    this.saving.set(false);
    if (done) this.selected.set(null);
  }

  async add(): Promise<void> {
    if (!this.newTitle().trim()) return;
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.createShoppingItem({
        title: this.newTitle().trim(),
        category: this.newCategory(),
        quantity: this.newQuantity().trim() || '1',
        notes: this.newNotes().trim(),
        claimAs: this.newClaim(),
      });
      this.items.set(await this.api.getShopping());
    }, 'Agregado a la lista');
    this.saving.set(false);
    if (done) {
      this.filter.set('all');
      this.adding.set(false);
    }
  }

  async remove(item: ShoppingItem): Promise<void> {
    this.selected.set(null);
    const accepted = await this.feedback.confirm({
      title: 'Quitar de la lista',
      message: `"${item.title}" se borrará para todos.`,
      confirmLabel: 'Sí, quitarlo',
    });
    if (!accepted) return;

    await this.feedback.run(async () => {
      await this.api.deleteShoppingItem(item.id);
      this.items.set(await this.api.getShopping());
    }, 'Quitado');
  }
}
