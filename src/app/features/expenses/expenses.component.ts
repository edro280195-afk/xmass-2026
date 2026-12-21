import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName, formatMoney } from '../../core/format';
import {
  ExpenseItem,
  ExpensesResponse,
  FamilyBalance,
  Settlement,
  UnpricedPurchase,
} from '../../core/models';
import { shareText, whatsappUrl } from '../../core/share-text';
import { TenantStateService } from '../../core/tenant-state.service';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { SheetComponent } from '../../shared/sheet.component';

@Component({
  selector: 'app-expenses',
  imports: [DatePipe, FormsModule, FamilyAvatarComponent, IconComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">Gastos</h1>

      @if (loadError()) {
        <p class="lede mt-3">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!data()) {
        <div class="mt-5 space-y-3" aria-label="Cargando">
          <div class="skeleton h-16"></div>
          <div class="skeleton h-14"></div>
          <div class="skeleton h-40"></div>
        </div>
      } @else if (data(); as d) {
        @if (d.expenses.length === 0) {
          <p class="lede rise mt-3" style="--i: 1">
            Todavía no hay gastos anotados. Cuando compren algo, pongan cuánto costó aquí o en La lista y el reparto entre familias se hace solo.
          </p>
        } @else {
          <p class="rise mt-4 text-xl leading-relaxed" style="--i: 1">
            Entre todos llevamos
            <strong class="font-display text-3xl whitespace-nowrap">{{ money(d.summary.totalSpent) }}</strong>.
            A cada adulto le tocan
            <strong class="whitespace-nowrap">{{ money(d.summary.sharePerAdult) }}</strong>.
          </p>
          <p class="meta mt-1">{{ shareExplanation() }}</p>
        }

        <div class="rise mt-5 grid gap-2.5" style="--i: 2">
          <button type="button" class="btn btn-primary w-full" (click)="openForm()">
            <app-icon name="plus" />
            Anotar un gasto
          </button>
          @if (d.expenses.length > 0) {
            <button type="button" class="btn btn-secondary w-full" (click)="sharing.set(true)">
              <app-icon name="share" />
              Compartir desglose completo
            </button>
          }
        </div>

        @if (unpriced().length > 0) {
          <section class="section" aria-labelledby="unpriced-title">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h2 id="unpriced-title" class="heading">Compras sin costo</h2>
              <span class="count-pill">{{ unpriced().length }}</span>
            </div>
            <p class="meta mb-3">
              Ya se marcaron como compradas en La lista, pero falta anotar cuánto costaron para sumarlas al reparto.
            </p>
            <ul class="rows">
              @for (item of unpriced(); track item.id) {
                <li class="row">
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold break-words">
                      {{ item.title }}
                      @if (item.quantity && item.quantity !== '1') {
                        <span class="meta font-medium">({{ item.quantity }})</span>
                      }
                    </p>
                    <p class="meta">Lo compró {{ unpricedBuyer(item) }}</p>
                  </div>
                  @if (canPrice(item)) {
                    <button type="button" class="btn btn-light btn-sm shrink-0" (click)="openForPurchase(item)">
                      Poner costo
                    </button>
                  } @else {
                    <span class="meta shrink-0">Pendiente</span>
                  }
                </li>
              }
            </ul>
          </section>
        }

        @if (d.expenses.length > 0) {
          <section class="section" aria-labelledby="even-title">
            <div class="mb-2.5 flex items-center justify-between gap-2">
              <h2 id="even-title" class="heading">Para quedar a mano</h2>
              @if (settlements().length > 0) {
                <span class="count-pill">{{ settlements().length }}</span>
              }
            </div>
            <ul class="rows">
              @for (settlement of settlements(); track settlement.fromFamilyId + settlement.toFamilyId) {
                <li class="row" [class.font-bold]="involvesMe(settlement)">
                  <app-family-avatar
                    [emblem]="family(settlement.fromFamilyId)?.avatarEmoji ?? 'snowflake'"
                    [color]="family(settlement.fromFamilyId)?.accentColor ?? '#0284c7'"
                    size="sm"
                  />
                  <p class="min-w-0 flex-1 leading-snug">{{ settlementText(settlement) }}</p>
                  <p class="font-display shrink-0 text-lg font-bold">{{ money(settlement.amount) }}</p>
                </li>
              } @empty {
                <li class="lede py-4">Nadie le debe a nadie. Así da gusto.</li>
              }
            </ul>
          </section>

          <section class="section" aria-labelledby="families-title">
            <div class="mb-2.5 flex items-center justify-between gap-2">
              <h2 id="families-title" class="heading">Desglose por familia</h2>
              <span class="count-pill">{{ balances().length }}</span>
            </div>
            <ul class="rows">
              @for (fb of balances(); track fb.familyId) {
                <li class="row !items-start">
                  <app-family-avatar [emblem]="fb.avatarEmoji" [color]="fb.accentColor" size="sm" class="mt-0.5" />
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold">
                      {{ fb.alias }}
                      @if (fb.familyId === auth.family()?.id) {
                        <span class="meta font-semibold">(tu casa)</span>
                      }
                    </p>
                    <p class="meta">{{ adultsLabel(fb.adultsCount) }}</p>
                    <p class="meta mt-1">
                      Pagó <strong class="text-snow">{{ money(fb.totalPaid) }}</strong> · Le toca
                      <strong class="text-snow">{{ money(fb.expectedShare) }}</strong>
                    </p>
                  </div>
                  <div class="shrink-0 text-right">
                    @if (fb.balance > 0.01) {
                      <p class="font-display text-lg font-bold text-glacier-200">+{{ money(fb.balance) }}</p>
                      <p class="text-xs font-semibold text-glacier-200">Le deben</p>
                    } @else if (fb.balance < -0.01) {
                      <p class="font-display text-lg font-bold text-berry-300">-{{ money(abs(fb.balance)) }}</p>
                      <p class="text-xs font-semibold text-berry-300">Le toca poner</p>
                    } @else {
                      <p class="text-sm font-bold text-snow">A mano</p>
                    }
                  </div>
                </li>
              }
            </ul>
          </section>

          <section class="section" aria-labelledby="history-title">
            <div class="mb-2.5 flex items-center justify-between gap-2">
              <h2 id="history-title" class="heading">En qué se fue</h2>
              <span class="count-pill">{{ d.expenses.length }}</span>
            </div>
            <ul class="rows">
              @for (expense of d.expenses; track expense.id) {
                <li class="row">
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold break-words">{{ expense.description }}</p>
                    <p class="meta">
                      Pagó {{ payer(expense) }}, {{ expense.createdAt | date: "d 'de' MMM" }}
                    </p>
                    @if (expense.notes) {
                      <p class="meta">{{ expense.notes }}</p>
                    }
                  </div>
                  <p class="shrink-0 font-bold">{{ money(expense.amount) }}</p>
                  @if (canManage(expense)) {
                    <div class="-mr-1.5 flex shrink-0 items-center">
                      <button
                        type="button"
                        class="icon-btn"
                        [attr.aria-label]="'Editar ' + expense.description"
                        (click)="openEdit(expense)"
                      >
                        <app-icon name="edit" />
                      </button>
                      <button
                        type="button"
                        class="icon-btn -ml-1"
                        [attr.aria-label]="'Borrar ' + expense.description"
                        (click)="remove(expense)"
                      >
                        <app-icon name="trash" />
                      </button>
                    </div>
                  }
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>

    @if (formOpen()) {
      <app-sheet [title]="sheetTitle()" (closed)="closeForm()">
        <form (ngSubmit)="save()">
          <label class="field-label" for="expense-description">¿Qué compraste?</label>
          <input
            id="expense-description"
            name="description"
            class="field"
            maxlength="100"
            placeholder="Carne para la cena"
            [ngModel]="description()"
            (ngModelChange)="description.set($event)"
          />

          <label class="field-label mt-4" for="expense-amount">¿Cuánto fue?</label>
          <div class="relative">
            <span class="font-display pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-bold text-night-700/75">$</span>
            <input
              id="expense-amount"
              name="amount"
              type="number"
              inputmode="decimal"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              class="field font-display !pl-10 !text-2xl font-bold"
              [ngModel]="amount()"
              (ngModelChange)="amount.set($event)"
            />
          </div>

          <label class="field-label mt-4" for="expense-notes">Nota (opcional)</label>
          <input
            id="expense-notes"
            name="notes"
            class="field"
            maxlength="140"
            placeholder="Ej. Ticket del súper o detalles"
            [ngModel]="notes()"
            (ngModelChange)="notes.set($event)"
          />

          <p class="meta mt-4">Queda anotado a nombre de {{ formPayerAlias() }}.</p>
          <button type="submit" class="btn btn-primary mt-3 w-full" [disabled]="saving() || !valid()">
            {{ editingExpense() ? 'Guardar cambios' : 'Guardar' }}
          </button>
        </form>
      </app-sheet>
    }

    @if (sharing()) {
      <app-sheet title="Compartir desglose" (closed)="sharing.set(false)">
        <p class="meta max-h-56 overflow-y-auto rounded-2xl border border-glacier-200/18 bg-night-950/60 p-4 break-words whitespace-pre-line">
          {{ breakdownText() }}
        </p>

        <a class="btn btn-primary mt-4 w-full" [href]="whatsapp()" target="_blank" rel="noopener">
          <app-icon name="chat" />
          Mandar por WhatsApp
        </a>
        <div class="mt-2.5 grid grid-cols-2 gap-2.5">
          <button type="button" class="btn btn-secondary !px-3" (click)="shareElsewhere()">
            <app-icon name="share" />
            Otra app
          </button>
          <button type="button" class="btn btn-secondary !px-3" (click)="copyBreakdown()">
            <app-icon name="copy" />
            Copiar
          </button>
        </div>
      </app-sheet>
    }
  `,
})
export class ExpensesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly money = formatMoney;
  readonly abs = Math.abs;

  readonly data = signal<ExpensesResponse | null>(null);
  readonly loadError = signal('');
  readonly saving = signal(false);

  readonly formOpen = signal(false);
  readonly editingExpense = signal<ExpenseItem | null>(null);
  readonly pricingPurchase = signal<UnpricedPurchase | null>(null);
  readonly description = signal('');
  readonly amount = signal<number | null>(null);
  readonly notes = signal('');
  readonly sharing = signal(false);

  readonly unpriced = computed(() => this.data()?.unpricedItems ?? []);

  /** Primero lo que tiene que ver con mi casa. */
  readonly settlements = computed(() => {
    const list = this.data()?.summary.settlements ?? [];
    return [...list].sort((a, b) => Number(this.involvesMe(b)) - Number(this.involvesMe(a)));
  });

  /** Desglose por familia: primero tu casa, luego quien más puso. */
  readonly balances = computed<FamilyBalance[]>(() => {
    const mine = this.auth.family()?.id;
    const list = this.data()?.summary.familyBalances ?? [];
    return [...list].sort(
      (a, b) => Number(b.familyId === mine) - Number(a.familyId === mine) || b.totalPaid - a.totalPaid,
    );
  });

  readonly shareExplanation = computed(() => {
    const summary = this.data()?.summary;
    if (!summary) return '';
    return summary.usingConfirmedOnly
      ? `Se divide entre los adultos que ya confirmaron (${summary.confirmedAdultsCount}).`
      : `Mientras nadie confirma, se divide entre todos los adultos (${summary.totalAdultsCount}).`;
  });

  readonly sheetTitle = computed(() => {
    if (this.editingExpense()) return 'Editar gasto';
    if (this.pricingPurchase()) return 'Poner costo de compra';
    return 'Anotar un gasto';
  });

  readonly formPayerAlias = computed(() => {
    const exp = this.editingExpense();
    if (exp) return exp.paidByFamilyAlias ?? this.auth.family()?.alias ?? 'tu casa';
    const item = this.pricingPurchase();
    if (item?.claimedByFamilyAlias) return item.claimedByFamilyAlias;
    return this.auth.family()?.alias ?? 'tu casa';
  });

  readonly breakdownText = computed(() => {
    const d = this.data();
    if (!d) return '';
    const lines = [
      '*Desglose de gastos de Navidad*',
      `Total gastado: ${formatMoney(d.summary.totalSpent)}`,
      `Por adulto (${d.summary.usingConfirmedOnly ? d.summary.confirmedAdultsCount : d.summary.totalAdultsCount}): ${formatMoney(d.summary.sharePerAdult)}`,
    ];

    lines.push('', '*Por familia*');
    for (const fb of this.balances()) {
      const status =
        fb.balance > 0.01
          ? `le deben ${formatMoney(fb.balance)}`
          : fb.balance < -0.01
            ? `le toca poner ${formatMoney(Math.abs(fb.balance))}`
            : 'a mano';
      lines.push(
        `• ${fb.alias} (${this.adultsLabel(fb.adultsCount)}): pagó ${formatMoney(fb.totalPaid)} · le toca ${formatMoney(fb.expectedShare)} · ${status}`,
      );
    }

    lines.push('', '*Para quedar a mano*');
    if (d.summary.settlements.length === 0) {
      lines.push('• Nadie le debe a nadie.');
    } else {
      for (const s of d.summary.settlements) {
        lines.push(`• ${s.fromFamilyAlias} le da ${formatMoney(s.amount)} a ${s.toFamilyAlias}`);
      }
    }

    lines.push('', '*En qué se fue*');
    for (const exp of d.expenses) {
      lines.push(`• ${exp.description}: ${formatMoney(exp.amount)} (${this.payer(exp)})`);
    }

    if (this.unpriced().length > 0) {
      lines.push(
        '',
        `Nota: falta anotar el costo de ${this.unpriced().length} ${this.unpriced().length === 1 ? 'compra' : 'compras'} de La lista.`,
      );
    }
    return lines.join('\n');
  });

  readonly whatsapp = computed(() => whatsappUrl(this.breakdownText()));

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    const cached = this.tenant.getCached<ExpensesResponse>('expenses');
    if (cached) this.data.set(cached);
    try {
      this.data.set(await this.api.getExpenses());
    } catch (error) {
      if (!this.data()) {
        this.loadError.set(errorMessage(error, 'No se pudieron cargar los gastos.'));
      }
    }
  }

  family(id: string) {
    return this.data()?.summary.familyBalances.find((f) => f.familyId === id);
  }

  involvesMe(settlement: Settlement): boolean {
    const mine = this.auth.family()?.id;
    return settlement.fromFamilyId === mine || settlement.toFamilyId === mine;
  }

  settlementText(settlement: Settlement): string {
    const mine = this.auth.family()?.id;
    if (settlement.fromFamilyId === mine) return `Tu casa le da a ${settlement.toFamilyAlias}`;
    // "De X para Y" suena bien sin importar si el apodo es singular o plural.
    if (settlement.toFamilyId === mine) return `De ${settlement.fromFamilyAlias} para tu casa`;
    return `De ${settlement.fromFamilyAlias} para ${settlement.toFamilyAlias}`;
  }

  adultsLabel(count: number): string {
    if (count === 0) return 'Sin adultos contados';
    return count === 1 ? '1 adulto' : `${count} adultos`;
  }

  payer(expense: ExpenseItem): string {
    const person = expense.paidByMemberName ? firstName(expense.paidByMemberName) : '';
    const family = expense.paidByFamilyAlias ?? '';
    if (person && family) return `${person} (${family})`;
    return person || family || 'alguien';
  }

  unpricedBuyer(item: UnpricedPurchase): string {
    const person = item.claimedByMemberName ? firstName(item.claimedByMemberName) : '';
    const family = item.claimedByFamilyAlias ?? '';
    if (person && family) return `${person} (${family})`;
    return person || family || 'alguien';
  }

  canManage(expense: ExpenseItem): boolean {
    return this.auth.isAdmin() || expense.paidByFamilyId === this.auth.family()?.id;
  }

  canPrice(item: UnpricedPurchase): boolean {
    return (
      this.auth.isAdmin() ||
      !item.claimedByFamilyId ||
      item.claimedByFamilyId === this.auth.family()?.id
    );
  }

  valid(): boolean {
    return Boolean(this.description().trim()) && Number(this.amount()) > 0;
  }

  openForm(): void {
    this.editingExpense.set(null);
    this.pricingPurchase.set(null);
    this.description.set('');
    this.amount.set(null);
    this.notes.set('');
    this.formOpen.set(true);
  }

  openForPurchase(item: UnpricedPurchase): void {
    this.editingExpense.set(null);
    this.pricingPurchase.set(item);
    this.description.set(item.title);
    this.amount.set(null);
    this.notes.set('');
    this.formOpen.set(true);
  }

  openEdit(expense: ExpenseItem): void {
    this.pricingPurchase.set(null);
    this.editingExpense.set(expense);
    this.description.set(expense.description);
    this.amount.set(expense.amount);
    this.notes.set(expense.notes);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingExpense.set(null);
    this.pricingPurchase.set(null);
  }

  async save(): Promise<void> {
    if (!this.valid()) return;
    this.saving.set(true);
    const editing = this.editingExpense();
    const purchase = this.pricingPurchase();

    const done = await this.feedback.run(async () => {
      if (editing) {
        await this.api.updateExpense(editing.id, {
          description: this.description().trim(),
          amount: Number(this.amount()),
          notes: this.notes().trim(),
        });
      } else {
        await this.api.createExpense({
          description: this.description().trim(),
          amount: Number(this.amount()),
          notes: this.notes().trim(),
          ...(purchase
            ? {
                shoppingItemId: purchase.id,
                ...(purchase.claimedByFamilyId
                  ? {
                      paidByFamilyId: purchase.claimedByFamilyId,
                      paidByMemberId: purchase.claimedByMemberId,
                    }
                  : {}),
              }
            : {}),
        });
      }
      this.data.set(await this.api.getExpenses());
    }, editing ? 'Gasto actualizado' : 'Gasto anotado');

    this.saving.set(false);
    if (done) this.closeForm();
  }

  async remove(expense: ExpenseItem): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Borrar gasto',
      message: `"${expense.description}" por ${formatMoney(expense.amount)} saldrá de las cuentas.`,
      confirmLabel: 'Sí, borrarlo',
    });
    if (!accepted) return;

    await this.feedback.run(async () => {
      await this.api.deleteExpense(expense.id);
      this.data.set(await this.api.getExpenses());
    }, 'Gasto borrado');
  }

  async shareElsewhere(): Promise<void> {
    const result = await shareText(this.breakdownText());
    if (result === 'copied') this.feedback.success('Copiamos el desglose. Pégalo donde quieras.');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir el desglose');
  }

  async copyBreakdown(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.breakdownText());
      this.feedback.success('Desglose copiado');
    } catch (error) {
      this.feedback.error(error, 'No se pudo copiar el desglose');
    }
  }
}
