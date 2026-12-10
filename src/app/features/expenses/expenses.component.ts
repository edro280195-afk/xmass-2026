import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ExpensesResponse } from '../../core/models';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="text-xs font-bold tracking-wider text-teal-300 uppercase">Fase 4</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            💸 Control de Gastos Compartidos
          </h1>
          <p class="mt-1 text-xs text-emerald-100/75">
            Todo lo que se gaste se registra aquí y se divide automáticamente en partes iguales entre todos los adultos.
          </p>
        </div>

        <button
          type="button"
          (click)="showForm.set(!showForm())"
          class="cursor-pointer rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-xs font-extrabold text-emerald-950 shadow-lg"
        >
          {{ showForm() ? 'Cerrar' : '+ Registrar gasto' }}
        </button>
      </div>

      <!-- KPI Summary -->
      @if (data(); as d) {
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="festive-card-warm rounded-3xl p-5">
            <div class="text-xs font-semibold text-amber-200/80 uppercase">Total Gastado</div>
            <div class="font-display mt-1 text-3xl font-extrabold text-amber-50">
              {{ d.summary.totalSpent | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
            </div>
            <div class="mt-1 text-xs text-amber-100/75">
              {{ d.expenses.length }} {{ d.expenses.length === 1 ? 'gasto' : 'gastos' }} registrados
            </div>
          </div>

          <div class="festive-card rounded-3xl p-5">
            <div class="text-xs font-semibold text-emerald-200/80 uppercase">Adultos en la cuenta</div>
            <div class="font-display mt-1 text-3xl font-extrabold text-emerald-300">
              {{
                d.summary.usingConfirmedOnly
                  ? d.summary.confirmedAdultsCount
                  : d.summary.totalAdultsCount
              }}
            </div>
            <div class="mt-1 text-xs text-emerald-100/75">
              {{
                d.summary.usingConfirmedOnly
                  ? 'Adultos confirmados (RSVP)'
                  : 'Total de adultos registrados'
              }}
            </div>
          </div>

          <div class="festive-card rounded-3xl p-5">
            <div class="text-xs font-semibold text-teal-200/80 uppercase">Cuota por Adulto</div>
            <div class="font-display mt-1 text-3xl font-extrabold text-amber-300">
              {{ d.summary.sharePerAdult | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
            </div>
            <div class="mt-1 text-xs text-emerald-100/75">
              División exacta entre adultos
            </div>
          </div>
        </div>
      }

      <!-- Add Expense Form -->
      @if (showForm()) {
        <form
          (ngSubmit)="addExpense()"
          class="festive-card animate-slide-in space-y-4 rounded-3xl p-6"
        >
          <h2 class="font-display text-lg font-bold text-amber-50">Registrar nuevo gasto</h2>
          <div class="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              name="desc"
              [ngModel]="description()"
              (ngModelChange)="description.set($event)"
              placeholder="Ej. Pavo, Hielo, Piñata y dulces..."
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white sm:col-span-2"
            />
            <input
              type="number"
              step="0.01"
              min="1"
              name="amount"
              [ngModel]="amount()"
              (ngModelChange)="amount.set($event)"
              placeholder="Monto (MXN)"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm font-bold text-white"
            />
          </div>
          <input
            type="text"
            name="notes"
            [ngModel]="notes()"
            (ngModelChange)="notes.set($event)"
            placeholder="Nota opcional (tienda, detalle del ticket...)"
            class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
          />
          <div class="flex items-center justify-between">
            <span class="text-xs text-emerald-100/75">
              Se registrará a nombre de <strong>{{ auth.member()?.fullName }}</strong> ({{
                auth.family()?.name
              }})
            </span>
            <button
              type="submit"
              [disabled]="saving() || !description().trim() || !amount()"
              class="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-emerald-950 disabled:opacity-45"
            >
              {{ saving() ? 'Guardando...' : 'Guardar gasto' }}
            </button>
          </div>
        </form>
      }

      @if (data(); as d) {
        <!-- Balance by Family & Settlements -->
        <div class="grid gap-6 lg:grid-cols-2">
          <section class="festive-card rounded-3xl p-6">
            <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
              ⚖️ Balance por Familia
            </h2>
            <div class="space-y-3">
              @for (b of d.summary.familyBalances; track b.familyId) {
                <div class="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="font-bold text-amber-50">
                        {{ b.avatarEmoji }} {{ b.familyName }}
                      </div>
                      <div class="text-xs text-amber-300/85">
                        {{ b.alias }} · {{ b.adultsCount }}
                        {{ b.adultsCount === 1 ? 'adulto' : 'adultos' }}
                      </div>
                    </div>
                    <div class="text-right">
                      <span
                        class="rounded-full px-3 py-1 text-xs font-extrabold"
                        [class]="
                          b.balance > 0.5
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : b.balance < -0.5
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'bg-white/10 text-white/80'
                        "
                      >
                        @if (b.balance > 0.5) {
                          +{{ b.balance | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }} a favor
                        } @else if (b.balance < -0.5) {
                          Falta {{ -b.balance | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
                        } @else {
                          ✅ A mano
                        }
                      </span>
                    </div>
                  </div>
                  <div class="mt-2.5 flex justify-between text-xs text-emerald-100/70">
                    <span>Pagó: {{ b.totalPaid | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}</span>
                    <span>
                      Le toca: {{ b.expectedShare | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
                    </span>
                  </div>
                </div>
              }
            </div>
          </section>

          <!-- Suggested Settlements -->
          <section class="festive-card rounded-3xl p-6">
            <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
              🤝 ¿Cómo quedamos a mano?
            </h2>
            @if (d.summary.settlements.length > 0) {
              <div class="space-y-3">
                @for (s of d.summary.settlements; track $index) {
                  <div
                    class="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4"
                  >
                    <div class="text-sm text-amber-50">
                      <strong>{{ s.fromFamilyName }}</strong>
                      <span class="mx-1.5 text-amber-300">→</span>
                      <strong>{{ s.toFamilyName }}</strong>
                      <div class="text-[11px] text-amber-200/75">
                        {{ s.fromFamilyAlias }} transfiere a {{ s.toFamilyAlias }}
                      </div>
                    </div>
                    <div class="font-display text-lg font-extrabold text-amber-200">
                      {{ s.amount | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="rounded-2xl border border-white/10 bg-black/20 p-6 text-center text-sm text-emerald-100/75">
                ✨ ¡Todos están a mano por ahora! Conforme registren gastos, aquí verán el resumen exacto.
              </div>
            }
          </section>
        </div>

        <!-- Expense History -->
        <section class="festive-card rounded-3xl p-6">
          <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
            🧾 Historial de Gastos
          </h2>
          <div class="space-y-2.5">
            @for (exp of d.expenses; track exp.id) {
              <div
                class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3.5"
              >
                <div>
                  <div class="font-bold text-amber-50">{{ exp.description }}</div>
                  <div class="text-xs text-emerald-100/70">
                    {{ exp.paidByFamilyEmoji || '🎄' }} Pagó
                    <strong>{{ exp.paidByMemberName || exp.paidByFamilyName }}</strong>
                    @if (exp.paidByFamilyAlias) {
                      ({{ exp.paidByFamilyAlias }})
                    }
                    · {{ exp.createdAt | date: 'd MMM, h:mm a' }}
                  </div>
                  @if (exp.notes) {
                    <div class="mt-0.5 text-xs text-amber-200/70">{{ exp.notes }}</div>
                  }
                </div>

                <div class="flex items-center gap-3">
                  <span class="font-display text-lg font-extrabold text-amber-200">
                    {{ exp.amount | currency: 'MXN' : 'symbol-narrow' : '1.2-2' }}
                  </span>
                  @if (auth.isAdmin() || exp.paidByFamilyId === auth.family()?.id) {
                    <button
                      type="button"
                      (click)="deleteExpense(exp.id)"
                      class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                      title="Eliminar gasto"
                    >
                      🗑️
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <p class="py-6 text-center text-sm text-emerald-100/60">
                Todavía no hay gastos registrados. ¡Empieza agregando el primero arriba!
              </p>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class ExpensesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly data = signal<ExpensesResponse | null>(null);
  readonly showForm = signal(false);
  readonly description = signal('');
  readonly amount = signal<number | null>(null);
  readonly notes = signal('');
  readonly saving = signal(false);

  async ngOnInit(): Promise<void> {
    this.data.set(await this.api.getExpenses());
  }

  async addExpense(): Promise<void> {
    const amt = Number(this.amount());
    if (!this.description().trim() || !amt || amt <= 0) return;
    this.saving.set(true);
    try {
      await this.api.createExpense({
        description: this.description().trim(),
        amount: amt,
        notes: this.notes().trim(),
      });
      this.description.set('');
      this.amount.set(null);
      this.notes.set('');
      this.showForm.set(false);
      this.data.set(await this.api.getExpenses());
    } finally {
      this.saving.set(false);
    }
  }

  async deleteExpense(id: string): Promise<void> {
    await this.api.deleteExpense(id);
    this.data.set(await this.api.getExpenses());
  }
}
