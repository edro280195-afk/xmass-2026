import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ShoppingItem } from '../../core/models';

const CATEGORIES = [
  { id: 'ALL', label: 'Todos', emoji: '✨' },
  { id: 'CENA', label: 'Cena', emoji: '🍽️' },
  { id: 'BEBIDAS', label: 'Bebidas', emoji: '🥂' },
  { id: 'POSTRES', label: 'Postres', emoji: '🍰' },
  { id: 'DESECHABLES', label: 'Hielo/Desech.', emoji: '🧊' },
  { id: 'DECORACION', label: 'Decoración', emoji: '🎄' },
  { id: 'OTROS', label: 'Otros', emoji: '📦' },
];

@Component({
  selector: 'app-shopping',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="text-xs font-bold tracking-wider text-amber-300 uppercase">Fase 2</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            🛒 Compras y Aportaciones
          </h1>
          <p class="mt-1 text-xs text-emerald-100/75">
            Aparta cosas a tu nombre o como equipo familiar. Al comprarlas puedes mandar el gasto directo a Cuentas Claras.
          </p>
        </div>

        <button
          type="button"
          (click)="showAddForm.set(!showAddForm())"
          class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:brightness-110"
        >
          {{ showAddForm() ? 'Cerrar formulario' : '+ Agregar cosa que falte' }}
        </button>
      </div>

      <!-- Progress bar -->
      <div class="festive-card rounded-3xl p-5">
        <div class="mb-2 flex items-center justify-between text-xs font-semibold">
          <span class="text-amber-100">
            Avance total: {{ coveredCount() }} de {{ items().length }} cubiertos
          </span>
          <span class="text-amber-300">{{ progressPercent() }}%</span>
        </div>
        <div class="h-3 overflow-hidden rounded-full bg-black/40">
          <div
            class="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500 transition-all duration-500"
            [style.width.%]="progressPercent()"
          ></div>
        </div>
      </div>

      <!-- Add Form -->
      @if (showAddForm()) {
        <form
          (ngSubmit)="addItem()"
          class="festive-card animate-slide-in space-y-4 rounded-3xl p-6"
        >
          <h2 class="font-display text-lg font-bold text-amber-50">Nuevo artículo</h2>
          <div class="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              name="title"
              [ngModel]="newTitle()"
              (ngModelChange)="newTitle.set($event)"
              placeholder="Ej. Pavos / Refrescos / Hielo"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white sm:col-span-2"
            />
            <input
              type="text"
              name="quantity"
              [ngModel]="newQuantity()"
              (ngModelChange)="newQuantity.set($event)"
              placeholder="Cantidad (ej. 3 bolsas)"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div class="grid gap-3 sm:grid-cols-3">
            <select
              name="category"
              [ngModel]="newCategory()"
              (ngModelChange)="newCategory.set($event)"
              class="rounded-xl border border-white/15 bg-[#0e261d] px-3.5 py-2.5 text-sm text-white"
            >
              @for (c of categories.slice(1); track c.id) {
                <option [value]="c.id">{{ c.emoji }} {{ c.label }}</option>
              }
            </select>
            <select
              name="claimAs"
              [ngModel]="newClaimAs()"
              (ngModelChange)="newClaimAs.set($event)"
              class="rounded-xl border border-white/15 bg-[#0e261d] px-3.5 py-2.5 text-sm text-white"
            >
              <option value="NONE">Dejar libre (que alguien lo aparte)</option>
              <option value="SELF">Yo me encargo</option>
              <option value="FAMILY">Mi familia se encarga</option>
            </select>
            <input
              type="text"
              name="notes"
              [ngModel]="newNotes()"
              (ngModelChange)="newNotes.set($event)"
              placeholder="Nota opcional (marca, sabor...)"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div class="flex justify-end">
            <button
              type="submit"
              [disabled]="saving() || !newTitle().trim()"
              class="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-emerald-950 disabled:opacity-45"
            >
              {{ saving() ? 'Guardando...' : 'Guardar artículo' }}
            </button>
          </div>
        </form>
      }

      <!-- Filters -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-1.5">
          @for (c of categories; track c.id) {
            <button
              type="button"
              (click)="selectedCategory.set(c.id)"
              class="cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition"
              [class]="
                selectedCategory() === c.id
                  ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                  : 'border-white/10 bg-white/5 text-emerald-100/75 hover:bg-white/10'
              "
            >
              {{ c.emoji }} {{ c.label }}
            </button>
          }
        </div>
        <div class="flex gap-1.5">
          @for (st of statusFilters; track st.id) {
            <button
              type="button"
              (click)="selectedStatus.set(st.id)"
              class="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition"
              [class]="
                selectedStatus() === st.id
                  ? 'border-emerald-300 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/10 bg-black/20 text-white/65 hover:text-white'
              "
            >
              {{ st.label }}
            </button>
          }
        </div>
      </div>

      <!-- Items List -->
      <div class="grid gap-3 md:grid-cols-2">
        @for (item of filteredItems(); track item.id) {
          <div class="festive-card flex flex-col justify-between gap-4 rounded-3xl p-5">
            <div>
              <div class="mb-2 flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                    {{ categoryLabel(item.category) }}
                  </span>
                  <span
                    class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    [class]="
                      item.status === 'PURCHASED'
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : item.status === 'CLAIMED'
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'bg-red-500/20 text-red-200'
                    "
                  >
                    {{
                      item.status === 'PURCHASED'
                        ? '✅ Comprado'
                        : item.status === 'CLAIMED'
                          ? '🤝 Apartado'
                          : '⭕ Pendiente'
                    }}
                  </span>
                </div>

                @if (auth.isAdmin() || item.createdByMemberId === auth.member()?.id) {
                  <button
                    type="button"
                    (click)="deleteItem(item.id)"
                    class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                    title="Eliminar"
                  >
                    🗑️
                  </button>
                }
              </div>

              <h3 class="text-base font-bold text-amber-50">
                {{ item.title }}
                <span class="text-xs font-medium text-emerald-200/75">({{ item.quantity }})</span>
              </h3>
              @if (item.notes) {
                <p class="mt-1 text-xs text-emerald-100/70">{{ item.notes }}</p>
              }

              @if (item.claimedByFamilyName || item.claimedByMemberName) {
                <div
                  class="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-black/25 px-3 py-1.5 text-xs text-amber-100"
                >
                  <span>{{ item.claimedByFamilyEmoji || '🎄' }}</span>
                  <span>
                    Responsable:
                    <strong>{{ item.claimedByMemberName || item.claimedByFamilyName }}</strong>
                    @if (item.claimedByFamilyAlias) {
                      ({{ item.claimedByFamilyAlias }})
                    }
                  </span>
                </div>
              }
            </div>

            <!-- Action buttons -->
            <div class="flex flex-wrap gap-2 border-t border-white/10 pt-3">
              @if (item.status === 'PENDING') {
                <button
                  type="button"
                  (click)="runAction(item.id, 'CLAIM_SELF')"
                  class="cursor-pointer rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-400/35"
                >
                  🙋 Yo lo llevo
                </button>
                <button
                  type="button"
                  (click)="runAction(item.id, 'CLAIM_FAMILY')"
                  class="cursor-pointer rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35"
                >
                  👨‍👩‍👧 Mi familia
                </button>
              } @else {
                @if (item.status !== 'PURCHASED') {
                  <button
                    type="button"
                    (click)="runAction(item.id, 'MARK_PURCHASED')"
                    class="cursor-pointer rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-emerald-950 hover:brightness-110"
                  >
                    ✅ Ya lo compré
                  </button>
                }
                <button
                  type="button"
                  (click)="openQuickExpense(item)"
                  class="cursor-pointer rounded-xl bg-teal-500/25 px-3 py-1.5 text-xs font-bold text-teal-100 hover:bg-teal-500/35"
                >
                  💸 Registrar gasto
                </button>
                <button
                  type="button"
                  (click)="runAction(item.id, 'UNCLAIM')"
                  class="cursor-pointer rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/20"
                >
                  Liberar
                </button>
              }
            </div>
          </div>
        } @empty {
          <div class="festive-card col-span-full rounded-3xl p-10 text-center text-sm text-emerald-100/70">
            No hay artículos con estos filtros.
          </div>
        }
      </div>

      <!-- Quick Expense Modal -->
      @if (expenseModalItem(); as expItem) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            (ngSubmit)="saveQuickExpense()"
            class="festive-card animate-slide-in w-full max-w-md space-y-4 rounded-3xl p-6"
          >
            <h3 class="font-display text-xl font-bold text-amber-50">
              💸 Registrar gasto de "{{ expItem.title }}"
            </h3>
            <p class="text-xs text-emerald-100/75">
              Se sumará a los gastos compartidos y se dividirá entre los adultos confirmados.
            </p>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Monto pagado (MXN)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                name="quickAmount"
                [ngModel]="quickExpenseAmount()"
                (ngModelChange)="quickExpenseAmount.set($event)"
                placeholder="Ej. 250"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-lg font-bold text-white"
              />
            </div>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                (click)="expenseModalItem.set(null)"
                class="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                [disabled]="savingExpense() || !quickExpenseAmount()"
                class="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2 text-xs font-extrabold text-emerald-950"
              >
                {{ savingExpense() ? 'Guardando...' : 'Guardar gasto' }}
              </button>
            </div>
          </form>
        </div>
      }
    </div>
  `,
})
export class ShoppingComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly categories = CATEGORIES;
  readonly statusFilters = [
    { id: 'ALL', label: 'Todos' },
    { id: 'PENDING', label: 'Pendientes' },
    { id: 'CLAIMED', label: 'Apartados' },
    { id: 'PURCHASED', label: 'Comprados' },
    { id: 'MINE', label: 'Mi familia' },
  ];

  readonly items = signal<ShoppingItem[]>([]);
  readonly selectedCategory = signal('ALL');
  readonly selectedStatus = signal('ALL');

  readonly showAddForm = signal(false);
  readonly newTitle = signal('');
  readonly newCategory = signal('CENA');
  readonly newQuantity = signal('1');
  readonly newNotes = signal('');
  readonly newClaimAs = signal<'NONE' | 'SELF' | 'FAMILY'>('NONE');
  readonly saving = signal(false);

  readonly expenseModalItem = signal<ShoppingItem | null>(null);
  readonly quickExpenseAmount = signal<number | null>(null);
  readonly savingExpense = signal(false);

  readonly coveredCount = computed(
    () => this.items().filter((i) => i.status !== 'PENDING').length,
  );
  readonly progressPercent = computed(() =>
    this.items().length === 0 ? 0 : Math.round((this.coveredCount() / this.items().length) * 100),
  );

  readonly filteredItems = computed(() => {
    const cat = this.selectedCategory();
    const st = this.selectedStatus();
    const famId = this.auth.family()?.id;
    return this.items().filter((i) => {
      if (cat !== 'ALL' && i.category !== cat) return false;
      if (st === 'MINE') return i.claimedByFamilyId === famId;
      if (st !== 'ALL' && i.status !== st) return false;
      return true;
    });
  });

  async ngOnInit(): Promise<void> {
    this.items.set(await this.api.getShopping());
  }

  categoryLabel(cat: string): string {
    const found = CATEGORIES.find((c) => c.id === cat);
    return found ? `${found.emoji} ${found.label}` : cat;
  }

  async addItem(): Promise<void> {
    if (!this.newTitle().trim()) return;
    this.saving.set(true);
    try {
      await this.api.createShoppingItem({
        title: this.newTitle().trim(),
        category: this.newCategory(),
        quantity: this.newQuantity().trim() || '1',
        notes: this.newNotes().trim(),
        claimAs: this.newClaimAs(),
      });
      this.newTitle.set('');
      this.newQuantity.set('1');
      this.newNotes.set('');
      this.newClaimAs.set('NONE');
      this.showAddForm.set(false);
      this.items.set(await this.api.getShopping());
    } finally {
      this.saving.set(false);
    }
  }

  async runAction(
    id: string,
    action: 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_PURCHASED',
  ): Promise<void> {
    await this.api.updateShoppingItem(id, { action });
    this.items.set(await this.api.getShopping());
  }

  async deleteItem(id: string): Promise<void> {
    await this.api.deleteShoppingItem(id);
    this.items.set(await this.api.getShopping());
  }

  openQuickExpense(item: ShoppingItem): void {
    this.expenseModalItem.set(item);
    this.quickExpenseAmount.set(item.estimatedCost);
  }

  async saveQuickExpense(): Promise<void> {
    const item = this.expenseModalItem();
    const amount = Number(this.quickExpenseAmount());
    if (!item || !amount || amount <= 0) return;
    this.savingExpense.set(true);
    try {
      await this.api.createExpense({
        description: item.title,
        amount,
        shoppingItemId: item.id,
      });
      if (item.status !== 'PURCHASED') {
        await this.api.updateShoppingItem(item.id, { action: 'MARK_PURCHASED' });
      }
      this.expenseModalItem.set(null);
      this.items.set(await this.api.getShopping());
    } finally {
      this.savingExpense.set(false);
    }
  }
}
