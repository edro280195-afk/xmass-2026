import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName, formatMoney } from '../../core/format';
import { ExpenseItem, ExpensesResponse, Settlement } from '../../core/models';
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
            Todavía no hay gastos. Cuando compren algo, anótenlo aquí y las cuentas se hacen solas.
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

        <button type="button" class="btn btn-primary rise mt-5 w-full" style="--i: 2" (click)="openForm()">
          <app-icon name="plus" />
          Anotar un gasto
        </button>

        @if (d.expenses.length > 0) {
          <section class="section" aria-labelledby="even-title">
            <h2 id="even-title" class="heading">Para quedar a mano</h2>
            <ul class="rows mt-2">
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
                <li class="lede py-3">Nadie le debe a nadie. Así da gusto.</li>
              }
            </ul>
          </section>

          <section class="section" aria-labelledby="history-title">
            <h2 id="history-title" class="heading">En qué se fue</h2>
            <ul class="rows mt-2">
              @for (expense of d.expenses; track expense.id) {
                <li class="row">
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold break-words">{{ expense.description }}</p>
                    <p class="meta">Pagó {{ payer(expense) }}, {{ expense.createdAt | date: "d 'de' MMM" }}</p>
                    @if (expense.notes) {
                      <p class="meta">{{ expense.notes }}</p>
                    }
                  </div>
                  <p class="shrink-0 font-bold">{{ money(expense.amount) }}</p>
                  @if (canDelete(expense)) {
                    <button type="button" class="icon-btn -mr-3" [attr.aria-label]="'Borrar ' + expense.description" (click)="remove(expense)">
                      <app-icon name="trash" />
                    </button>
                  }
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>

    @if (formOpen()) {
      <app-sheet title="Anotar un gasto" (closed)="formOpen.set(false)">
        <form (ngSubmit)="save()">
          <label class="field-label" for="expense-description">¿Qué compraste?</label>
          <input id="expense-description" name="description" class="field" maxlength="100" placeholder="Carne para la cena" [ngModel]="description()" (ngModelChange)="description.set($event)" />

          <label class="field-label mt-4" for="expense-amount">¿Cuánto fue?</label>
          <div class="relative">
            <span class="font-display pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl text-mist">$</span>
            <input
              id="expense-amount"
              name="amount"
              type="number"
              inputmode="decimal"
              min="1"
              step="0.01"
              class="field font-display !pl-10 !text-2xl font-bold"
              [ngModel]="amount()"
              (ngModelChange)="amount.set($event)"
            />
          </div>

          <label class="field-label mt-4" for="expense-notes">Nota (opcional)</label>
          <input id="expense-notes" name="notes" class="field" maxlength="140" [ngModel]="notes()" (ngModelChange)="notes.set($event)" />

          <p class="meta mt-4">Queda anotado a nombre de {{ auth.family()?.alias }}.</p>
          <button type="submit" class="btn btn-primary mt-3 w-full" [disabled]="saving() || !valid()">
            Guardar
          </button>
        </form>
      </app-sheet>
    }
  `,
})
export class ExpensesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly money = formatMoney;
  readonly data = signal<ExpensesResponse | null>(null);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly formOpen = signal(false);
  readonly description = signal('');
  readonly amount = signal<number | null>(null);
  readonly notes = signal('');

  /** Primero lo que tiene que ver con mi casa. */
  readonly settlements = computed(() => {
    const list = this.data()?.summary.settlements ?? [];
    return [...list].sort((a, b) => Number(this.involvesMe(b)) - Number(this.involvesMe(a)));
  });

  readonly shareExplanation = computed(() => {
    const summary = this.data()?.summary;
    if (!summary) return '';
    return summary.usingConfirmedOnly
      ? `Se divide entre los adultos que ya confirmaron (${summary.confirmedAdultsCount}).`
      : `Mientras nadie confirma, se divide entre todos los adultos (${summary.totalAdultsCount}).`;
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      this.data.set(await this.api.getExpenses());
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudieron cargar los gastos.'));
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

  payer(expense: ExpenseItem): string {
    return expense.paidByMemberName
      ? firstName(expense.paidByMemberName)
      : (expense.paidByFamilyAlias ?? 'alguien');
  }

  canDelete(expense: ExpenseItem): boolean {
    return this.auth.isAdmin() || expense.paidByFamilyId === this.auth.family()?.id;
  }

  valid(): boolean {
    return Boolean(this.description().trim()) && Number(this.amount()) > 0;
  }

  openForm(): void {
    this.description.set('');
    this.amount.set(null);
    this.notes.set('');
    this.formOpen.set(true);
  }

  async save(): Promise<void> {
    if (!this.valid()) return;
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.createExpense({
        description: this.description().trim(),
        amount: Number(this.amount()),
        notes: this.notes().trim(),
      });
      this.data.set(await this.api.getExpenses());
    }, 'Gasto anotado');
    this.saving.set(false);
    if (done) this.formOpen.set(false);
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
}
