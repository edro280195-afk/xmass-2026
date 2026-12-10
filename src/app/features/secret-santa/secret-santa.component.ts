import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { SecretSantaResponse } from '../../core/models';

@Component({
  selector: 'app-secret-santa',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="text-xs font-bold tracking-wider text-pink-300 uppercase">Fase 5</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            🎁 Intercambio · Amigo Secreto
          </h1>
          <p class="mt-1 text-xs text-emerald-100/75">
            Inscríbete, deja 2–3 ideas de regalo y descubre en privado a quién te tocó (evitando personas de tu propia familia).
          </p>
        </div>

        @if (data(); as d) {
          <div class="rounded-2xl border border-amber-300/35 bg-amber-400/15 px-4 py-2 text-xs font-bold text-amber-100">
            💰 Presupuesto sugerido:
            {{ d.budget | currency: 'MXN' : 'symbol-narrow' : '1.0-0' }}
          </div>
        }
      </div>

      @if (message()) {
        <div class="rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-3 text-sm font-semibold text-emerald-100">
          {{ message() }}
        </div>
      }

      @if (data(); as d) {
        <div class="grid gap-6 lg:grid-cols-2">
          <!-- Left: My Opt-in & Wishlist -->
          <section class="festive-card space-y-5 rounded-3xl p-6">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="font-display text-xl font-bold text-amber-50">Mi Participación</h2>
                <p class="text-xs text-emerald-100/75">
                  {{ d.locked ? 'El sorteo ya está cerrado.' : 'Puedes entrar o salir antes del sorteo.' }}
                </p>
              </div>
              <button
                type="button"
                [disabled]="d.locked"
                (click)="toggleOptIn()"
                class="cursor-pointer rounded-2xl px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50"
                [class]="
                  d.myOptIn
                    ? 'bg-emerald-500 text-emerald-950'
                    : 'bg-white/10 text-amber-100 hover:bg-white/20'
                "
              >
                {{ d.myOptIn ? '✅ ¡Estoy inscrito!' : 'Participar en el intercambio' }}
              </button>
            </div>

            <!-- My Wishlist -->
            <div class="border-t border-white/10 pt-4">
              <h3 class="mb-2 text-xs font-bold tracking-wider text-amber-200 uppercase">
                ✨ Mi lista de deseos (Wishlist)
              </h3>
              <p class="mb-3 text-xs text-emerald-100/70">
                Agrega ideas para ayudar a quien le toque regalarte.
              </p>

              <div class="mb-3 flex gap-2">
                <input
                  type="text"
                  [ngModel]="newWish()"
                  (ngModelChange)="newWish.set($event)"
                  (keyup.enter)="addWish()"
                  placeholder="Ej. Termo térmico, libro, bufanda..."
                  class="flex-1 rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                />
                <button
                  type="button"
                  (click)="addWish()"
                  class="cursor-pointer rounded-xl bg-amber-400/20 px-4 py-2 text-xs font-bold text-amber-100 hover:bg-amber-400/35"
                >
                  + Agregar
                </button>
              </div>

              <div class="flex flex-wrap gap-2">
                @for (w of myWishlist(); track $index) {
                  <span
                    class="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-100"
                  >
                    🎁 {{ w }}
                    <button
                      type="button"
                      (click)="removeWish($index)"
                      class="cursor-pointer text-amber-200/70 hover:text-white"
                    >
                      ✕
                    </button>
                  </span>
                } @empty {
                  <span class="text-xs text-white/50">Aún no agregas ideas a tu wishlist.</span>
                }
              </div>
            </div>
          </section>

          <!-- Right: Secret Reveal Card -->
          <section class="festive-card-warm flex flex-col justify-between rounded-3xl p-6">
            <div>
              <h2 class="font-display text-xl font-bold text-amber-50">
                🎅 Tu Amigo Secreto
              </h2>

              @if (!d.locked) {
                <div class="mt-6 rounded-2xl border border-white/15 bg-black/25 p-6 text-center">
                  <div class="mb-2 text-4xl">🎲</div>
                  <p class="text-sm font-semibold text-amber-100">
                    El sorteo todavía no se realiza
                  </p>
                  <p class="mt-1 text-xs text-amber-100/75">
                    Cuando todos se inscriban y llenen su wishlist, el organizador presionará el botón de sorteo.
                  </p>
                </div>
              } @else if (!d.myAssignment) {
                <div class="mt-6 rounded-2xl border border-white/15 bg-black/25 p-6 text-center text-sm text-amber-100/80">
                  No estabas inscrito cuando se realizó el sorteo.
                </div>
              } @else if (!revealedLocally() && !d.myAssignment.revealed) {
                <div class="mt-6 rounded-2xl border border-amber-300/35 bg-black/30 p-8 text-center">
                  <div class="animate-float mb-3 text-5xl">🎁</div>
                  <p class="mb-4 text-sm font-semibold text-amber-100">
                    ¡El sorteo ya está listo! Asegúrate de que nadie esté viendo tu pantalla.
                  </p>
                  <button
                    type="button"
                    (click)="reveal()"
                    class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg hover:brightness-110"
                  >
                    ✨ Destapar mi Amigo Secreto
                  </button>
                </div>
              } @else {
                <div class="animate-slide-in mt-5 rounded-2xl border border-amber-300/45 bg-black/35 p-6">
                  <div class="text-xs font-bold tracking-wider text-amber-300 uppercase">
                    Te tocó regalarle a:
                  </div>
                  <div class="mt-2 flex items-center gap-3">
                    <span class="text-4xl">{{ d.myAssignment.receiverFamilyEmoji }}</span>
                    <div>
                      <div class="font-display text-2xl font-extrabold text-amber-50">
                        {{ d.myAssignment.receiverName }}
                      </div>
                      <div class="text-xs text-amber-200">
                        {{ d.myAssignment.receiverFamilyName }} ·
                        {{ d.myAssignment.receiverFamilyAlias }}
                      </div>
                    </div>
                  </div>

                  <div class="mt-4 border-t border-white/10 pt-3">
                    <div class="mb-2 text-xs font-bold text-emerald-200">
                      💡 Sus ideas de regalo (Wishlist):
                    </div>
                    @if (d.myAssignment.receiverWishlist.length > 0) {
                      <ul class="space-y-1 text-sm text-amber-50">
                        @for (wish of d.myAssignment.receiverWishlist; track $index) {
                          <li>• {{ wish }}</li>
                        }
                      </ul>
                    } @else {
                      <p class="text-xs text-white/60">
                        Todavía no llena su wishlist. ¡Sorpréndelo o pregúntale con discreción!
                      </p>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Admin Controls -->
            @if (auth.isAdmin()) {
              <div class="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4">
                <span class="text-xs font-semibold text-amber-200">Controles de Organizador:</span>
                <div class="flex gap-2">
                  @if (!d.locked) {
                    <button
                      type="button"
                      (click)="runDraw()"
                      [disabled]="d.participants.length < 2"
                      class="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-emerald-950 disabled:opacity-45"
                    >
                      🎲 Ejecutar sorteo ({{ d.participants.length }})
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="resetDraw()"
                      class="cursor-pointer rounded-xl bg-red-500/30 px-4 py-2 text-xs font-bold text-red-100 hover:bg-red-500/45"
                    >
                      🔄 Reiniciar sorteo
                    </button>
                  }
                </div>
              </div>
            }
          </section>
        </div>

        <!-- Participants list -->
        <section class="festive-card rounded-3xl p-6">
          <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
            🎄 Inscritos al intercambio ({{ d.participants.length }})
          </h2>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            @for (p of d.participants; track p.id) {
              <div class="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div class="font-bold text-amber-50">
                  {{ p.familyEmoji }} {{ p.fullName }}
                </div>
                <div class="text-xs text-amber-300/80">{{ p.familyName }} · {{ p.familyAlias }}</div>
                <div class="mt-2 text-xs text-emerald-100/75">
                  {{ p.wishlist.length > 0 ? '🎁 ' + p.wishlist.join(' · ') : 'Sin wishlist aún' }}
                </div>
              </div>
            } @empty {
              <p class="col-span-full text-sm text-emerald-100/60">
                Todavía nadie se inscribe. ¡Sé el primero arriba!
              </p>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class SecretSantaComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly data = signal<SecretSantaResponse | null>(null);
  readonly myWishlist = signal<string[]>([]);
  readonly newWish = signal('');
  readonly revealedLocally = signal(false);
  readonly message = signal('');

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    const res = await this.api.getSecretSanta();
    this.data.set(res);
    this.myWishlist.set([...res.myWishlist]);
  }

  async toggleOptIn(): Promise<void> {
    const current = this.data();
    if (!current || current.locked) return;
    await this.api.updateSecretSantaMe({ optIn: !current.myOptIn });
    await this.reload();
  }

  async addWish(): Promise<void> {
    const text = this.newWish().trim();
    if (!text) return;
    const updated = [...this.myWishlist(), text];
    this.myWishlist.set(updated);
    this.newWish.set('');
    await this.api.updateSecretSantaMe({ wishlist: updated });
    await this.reload();
  }

  async removeWish(index: number): Promise<void> {
    const updated = this.myWishlist().filter((_, i) => i !== index);
    this.myWishlist.set(updated);
    await this.api.updateSecretSantaMe({ wishlist: updated });
    await this.reload();
  }

  async reveal(): Promise<void> {
    await this.api.revealSecretSanta();
    this.revealedLocally.set(true);
    await this.reload();
  }

  async runDraw(): Promise<void> {
    try {
      const res = await this.api.runSecretSantaDraw();
      this.message.set(res.note);
      await this.reload();
    } catch (err: unknown) {
      this.message.set(
        (err as { error?: { message?: string } })?.error?.message || 'Error al hacer el sorteo',
      );
    }
  }

  async resetDraw(): Promise<void> {
    await this.api.resetSecretSantaDraw();
    this.revealedLocally.set(false);
    this.message.set('Sorteo reiniciado. Ya pueden volver a inscribirse o sortear de nuevo.');
    await this.reload();
  }
}
