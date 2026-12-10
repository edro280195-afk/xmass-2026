import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FamilyGroup, Member } from '../../core/models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div class="w-full max-w-4xl">
        <!-- Header -->
        <div class="mb-8 text-center">
          <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-4 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase">
            <span>🎄</span> Navidad 2026 · 24 de Diciembre
          </div>
          <h1 class="font-display text-4xl font-bold text-amber-50 sm:text-5xl">
            ¿De qué equipo familiar eres?
          </h1>
          <p class="mt-2 text-sm text-emerald-100/80 sm:text-base">
            Toca tu familia, elige tu nombre e ingresa el PIN de 4 dígitos para entrar.
          </p>
          <div class="mt-3">
            <a
              routerLink="/bienvenida"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300/90 underline decoration-amber-300/40 underline-offset-4 hover:text-amber-200"
            >
              ✨ Ver presentación de bienvenida
            </a>
          </div>
        </div>

        @if (loading()) {
          <div class="festive-card mx-auto max-w-md rounded-3xl p-10 text-center">
            <div class="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-amber-300/25 border-t-amber-300"></div>
            <p class="text-sm text-amber-100/80">Cargando equipos familiares...</p>
          </div>
        } @else if (!selectedFamily()) {
          <!-- STEP 1: Family Cards Grid -->
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (fam of families(); track fam.id) {
              <button
                type="button"
                (click)="selectFamily(fam)"
                class="festive-card group relative cursor-pointer overflow-hidden rounded-3xl p-6 text-left transition duration-300 hover:-translate-y-1 hover:border-amber-300/45"
              >
                <div
                  class="absolute inset-x-0 top-0 h-1.5"
                  [style.background]="fam.accentColor"
                ></div>
                <div class="mb-4 flex items-center justify-between">
                  <span
                    class="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-3xl transition group-hover:scale-110"
                  >
                    {{ fam.avatarEmoji }}
                  </span>
                  <span
                    class="rounded-full border border-white/15 bg-black/25 px-3 py-1 text-xs font-medium text-amber-100/85"
                  >
                    {{ fam.members.length }}
                    {{ fam.members.length === 1 ? 'integrante' : 'integrantes' }}
                  </span>
                </div>
                <h2 class="font-display text-xl font-bold text-amber-50">{{ fam.name }}</h2>
                <p class="mt-1 text-sm font-semibold text-amber-300/95">
                  alias "{{ fam.alias }}"
                </p>
                <div class="mt-4 flex flex-wrap gap-1.5">
                  @for (m of fam.members.slice(0, 4); track m.id) {
                    <span class="rounded-full bg-white/8 px-2.5 py-0.5 text-xs text-emerald-100/85">
                      {{ m.fullName }}
                    </span>
                  }
                  @if (fam.members.length > 4) {
                    <span class="rounded-full bg-white/8 px-2.5 py-0.5 text-xs text-amber-200">
                      +{{ fam.members.length - 4 }} más
                    </span>
                  }
                </div>
              </button>
            }
          </div>
        } @else {
          <!-- STEP 2 & 3: Member Selection + PIN -->
          <div class="festive-card animate-slide-in mx-auto max-w-lg rounded-3xl p-6 sm:p-8">
            <button
              type="button"
              (click)="resetSelection()"
              class="mb-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-amber-200/85 hover:text-amber-100"
            >
              ← Cambiar de familia
            </button>

            <div class="mb-6 flex items-center gap-4">
              <div
                class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 text-3xl"
                [style.background]="selectedFamily()!.accentColor + '44'"
              >
                {{ selectedFamily()!.avatarEmoji }}
              </div>
              <div>
                <h2 class="font-display text-2xl font-bold text-amber-50">
                  {{ selectedFamily()!.name }}
                </h2>
                <p class="text-sm font-semibold text-amber-300">
                  alias "{{ selectedFamily()!.alias }}"
                </p>
              </div>
            </div>

            <!-- Choose member -->
            <div class="mb-6">
              <label class="mb-2.5 block text-xs font-bold tracking-wider text-emerald-200/80 uppercase">
                1. ¿Quién eres?
              </label>
              <div class="grid gap-2 sm:grid-cols-2">
                @for (m of selectedFamily()!.members; track m.id) {
                  <button
                    type="button"
                    (click)="selectMember(m)"
                    class="flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition"
                    [class]="
                      selectedMember()?.id === m.id
                        ? 'border-amber-300 bg-amber-400/20 text-amber-50 shadow-md shadow-amber-900/30'
                        : 'border-white/10 bg-black/20 text-emerald-100/85 hover:border-white/30'
                    "
                  >
                    <span>{{ m.fullName }}</span>
                    <span class="text-xs opacity-75">
                      {{ m.isAdmin ? '👑' : m.isAdult ? '🧑' : '🧒' }}
                    </span>
                  </button>
                }
              </div>
            </div>

            @if (selectedMember()) {
              <!-- PIN section -->
              <form (ngSubmit)="submitLogin()" class="animate-slide-in space-y-4">
                <div>
                  <label
                    for="pinInput"
                    class="mb-2 block text-xs font-bold tracking-wider text-emerald-200/80 uppercase"
                  >
                    2.
                    {{
                      selectedFamily()!.hasPin
                        ? 'Ingresa el PIN de 4 dígitos'
                        : '¡Primera vez! Crea el PIN de 4 dígitos de tu familia'
                    }}
                  </label>

                  @if (!selectedFamily()!.hasPin) {
                    <div
                      class="mb-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 p-3 text-xs leading-relaxed text-emerald-100"
                    >
                      ✨ Como son los primeros de su equipo en entrar, elijan un PIN de 4 números
                      (ej. un año o fecha fácil) y compártanlo entre ustedes. Si alguien lo olvida,
                      el organizador se los vuelve a pasar.
                    </div>
                  }

                  <input
                    id="pinInput"
                    name="pin"
                    type="password"
                    inputmode="numeric"
                    maxlength="4"
                    autocomplete="one-time-code"
                    placeholder="••••"
                    [ngModel]="pin()"
                    (ngModelChange)="onPinChange($event)"
                    class="w-full rounded-2xl border border-amber-200/25 bg-black/35 px-4 py-4 text-center text-3xl font-bold tracking-[0.8em] text-amber-100 placeholder:text-white/20 focus:border-amber-400 focus:outline-none"
                  />

                  @if (selectedFamily()!.hasPin) {
                    <p class="mt-2 text-center text-xs text-emerald-200/70">
                      ¿Olvidaste el PIN? Pídeselo al organizador y te lo vuelve a compartir.
                    </p>
                  }
                </div>

                @if (errorMsg()) {
                  <div
                    class="rounded-2xl border border-red-400/40 bg-red-500/20 px-4 py-3 text-center text-xs font-medium text-red-100"
                  >
                    {{ errorMsg() }}
                  </div>
                }

                <button
                  type="submit"
                  [disabled]="submitting() || pin().length !== 4"
                  class="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-amber-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-red-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  @if (submitting()) {
                    Entrando...
                  } @else if (!selectedFamily()!.hasPin) {
                    🎄 Guardar PIN y entrar
                  } @else {
                    🎄 Entrar como {{ selectedMember()!.fullName }}
                  }
                </button>
              </form>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly families = signal<FamilyGroup[]>([]);
  readonly selectedFamily = signal<FamilyGroup | null>(null);
  readonly selectedMember = signal<Member | null>(null);
  readonly pin = signal('');
  readonly submitting = signal(false);
  readonly errorMsg = signal('');

  async ngOnInit(): Promise<void> {
    try {
      const res = await this.api.getPublicFamilies();
      this.families.set(res.families);
    } catch {
      this.errorMsg.set('No pudimos conectar con el servidor de Navidad 2026.');
    } finally {
      this.loading.set(false);
    }
  }

  selectFamily(fam: FamilyGroup): void {
    this.selectedFamily.set(fam);
    this.selectedMember.set(fam.members.length === 1 ? fam.members[0] : null);
    this.pin.set('');
    this.errorMsg.set('');
  }

  selectMember(m: Member): void {
    this.selectedMember.set(m);
    this.errorMsg.set('');
  }

  resetSelection(): void {
    this.selectedFamily.set(null);
    this.selectedMember.set(null);
    this.pin.set('');
    this.errorMsg.set('');
  }

  onPinChange(value: string): void {
    this.pin.set(value.replace(/\D/g, '').slice(0, 4));
  }

  async submitLogin(): Promise<void> {
    const member = this.selectedMember();
    if (!member || this.pin().length !== 4) return;
    this.submitting.set(true);
    this.errorMsg.set('');

    try {
      const { onboardingSeen } = await this.auth.login(member.id, this.pin());
      if (!onboardingSeen && !this.auth.hasSeenLocalOnboarding()) {
        await this.router.navigate(['/bienvenida']);
      } else {
        await this.router.navigate(['/']);
      }
    } catch (err: unknown) {
      const message =
        (err as { error?: { message?: string } })?.error?.message ||
        'PIN incorrecto. Intenta de nuevo.';
      this.errorMsg.set(message);
    } finally {
      this.submitting.set(false);
    }
  }
}
