import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AliasSuggestion } from '../core/models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative z-10 flex min-h-screen flex-col pb-20 md:pb-6">
      <!-- Top Navbar -->
      <header
        class="sticky top-0 z-30 border-b border-amber-200/15 bg-[#091b15]/85 backdrop-blur-xl"
      >
        <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <a routerLink="/" class="flex items-center gap-2.5">
            <span
              class="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-red-600 to-amber-500 text-xl shadow-md shadow-red-950/50"
            >
              🎄
            </span>
            <div>
              <div class="font-display text-lg leading-tight font-bold text-amber-50">
                Navidad 2026
              </div>
              <div class="text-[11px] font-medium text-amber-200/75">24 de Diciembre</div>
            </div>
          </a>

          <!-- Desktop Nav -->
          <nav class="hidden items-center gap-1 md:flex" aria-label="Fases de organización">
            @for (item of navItems; track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="bg-amber-400/20 text-amber-200 border-amber-300/35"
                [routerLinkActiveOptions]="{ exact: item.path === '/' }"
                class="flex items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-emerald-100/80 transition hover:bg-white/5 hover:text-amber-100"
              >
                <span>{{ item.icon }}</span>
                <span>{{ item.label }}</span>
              </a>
            }
            @if (auth.isAdmin()) {
              <a
                routerLink="/admin"
                routerLinkActive="bg-red-500/25 text-amber-100 border-red-400/40"
                class="flex items-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-amber-200/90 transition hover:bg-white/5"
              >
                <span>⚙️</span>
                <span>Admin</span>
              </a>
            }
          </nav>

          <!-- User & Family pill -->
          <div class="flex items-center gap-2">
            @if (auth.family(); as fam) {
              <button
                type="button"
                (click)="openAliasModal()"
                title="Cambiar el alias navideño de tu familia"
                class="flex cursor-pointer items-center gap-2 rounded-2xl border border-amber-200/20 bg-white/5 px-3 py-1.5 text-left transition hover:border-amber-300/45 hover:bg-white/10"
              >
                <span class="text-lg">{{ fam.avatarEmoji }}</span>
                <div class="hidden sm:block">
                  <div class="text-xs leading-tight font-bold text-amber-50">
                    {{ auth.member()?.fullName }}
                  </div>
                  <div class="text-[11px] leading-tight text-amber-300/90">
                    {{ fam.alias }} ✏️
                  </div>
                </div>
              </button>
            }

            <a
              routerLink="/bienvenida"
              title="Volver a ver bienvenida"
              class="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm transition hover:bg-white/10"
            >
              ✨
            </a>

            <button
              type="button"
              (click)="auth.logout()"
              title="Salir"
              class="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-emerald-100/80 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-100"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <!-- Main content -->
      <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <router-outlet />
      </main>

      <!-- Mobile Bottom Navigation -->
      <nav
        class="fixed inset-x-0 bottom-0 z-30 border-t border-amber-200/15 bg-[#091b15]/95 px-2 py-1.5 backdrop-blur-xl md:hidden"
        aria-label="Navegación móvil"
      >
        <div class="flex items-center justify-around overflow-x-auto">
          @for (item of navItems; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="text-amber-300 bg-amber-400/15"
              [routerLinkActiveOptions]="{ exact: item.path === '/' }"
              class="flex min-w-[48px] flex-col items-center rounded-xl px-1.5 py-1 text-[10px] font-semibold text-emerald-100/75"
            >
              <span class="text-base">{{ item.icon }}</span>
              <span>{{ item.shortLabel }}</span>
            </a>
          }
          @if (auth.isAdmin()) {
            <a
              routerLink="/admin"
              routerLinkActive="text-amber-300 bg-amber-400/15"
              class="flex min-w-[48px] flex-col items-center rounded-xl px-1.5 py-1 text-[10px] font-semibold text-amber-200/85"
            >
              <span class="text-base">⚙️</span>
              <span>Admin</span>
            </a>
          }
        </div>
      </nav>

      <!-- Modal: Customize Family Alias (Random suggestions OR custom!) -->
      @if (aliasModalOpen()) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div class="festive-card animate-slide-in w-full max-w-lg rounded-3xl p-6">
            <div class="mb-4 flex items-center justify-between">
              <div>
                <h3 class="font-display text-xl font-bold text-amber-50">
                  Alias de {{ auth.family()?.name }}
                </h3>
                <p class="text-xs text-emerald-100/75">
                  Elige una sugerencia aleatoria o escribe tu propio apodo navideño.
                </p>
              </div>
              <button
                type="button"
                (click)="aliasModalOpen.set(false)"
                class="cursor-pointer rounded-xl bg-white/10 px-3 py-1 text-sm text-white hover:bg-white/20"
              >
                ✕
              </button>
            </div>

            <div class="mb-4">
              <div class="mb-2 flex items-center justify-between">
                <span class="text-xs font-bold tracking-wider text-amber-200 uppercase">
                  Sugerencias aleatorias
                </span>
                <button
                  type="button"
                  (click)="loadSuggestions()"
                  class="cursor-pointer rounded-xl border border-amber-300/30 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-400/25"
                >
                  🎲 Generar otras
                </button>
              </div>
              <div class="grid gap-2 sm:grid-cols-2">
                @for (s of suggestions(); track s.alias) {
                  <button
                    type="button"
                    (click)="pickSuggestion(s)"
                    class="flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2.5 text-left text-xs font-semibold text-amber-50 transition hover:border-amber-300/50 hover:bg-amber-400/15"
                  >
                    <span class="text-lg">{{ s.emoji }}</span>
                    <span>{{ s.alias }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="mb-5 space-y-3">
              <div>
                <label class="mb-1 block text-xs font-semibold text-emerald-200/80">
                  O escribe tu propio alias
                </label>
                <input
                  type="text"
                  [ngModel]="customAlias()"
                  (ngModelChange)="customAlias.set($event)"
                  placeholder="Ej. Los Reyes del Ponche"
                  class="w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div class="flex items-center gap-3">
                <div class="w-24">
                  <label class="mb-1 block text-xs font-semibold text-emerald-200/80">Emoji</label>
                  <input
                    type="text"
                    [ngModel]="customEmoji()"
                    (ngModelChange)="customEmoji.set($event)"
                    class="w-full rounded-2xl border border-white/15 bg-black/30 px-3 py-2 text-center text-lg text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div class="flex-1">
                  <label class="mb-1 block text-xs font-semibold text-emerald-200/80">
                    Color del equipo
                  </label>
                  <div class="flex gap-2">
                    @for (c of palette; track c) {
                      <button
                        type="button"
                        (click)="customColor.set(c)"
                        class="h-8 w-8 cursor-pointer rounded-full border-2 transition"
                        [style.background]="c"
                        [class]="customColor() === c ? 'scale-110 border-white' : 'border-transparent'"
                      ></button>
                    }
                  </div>
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-2">
              <button
                type="button"
                (click)="aliasModalOpen.set(false)"
                class="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                (click)="saveAlias()"
                [disabled]="savingAlias() || !customAlias().trim()"
                class="cursor-pointer rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2 text-xs font-bold text-white shadow hover:brightness-110 disabled:opacity-50"
              >
                {{ savingAlias() ? 'Guardando...' : 'Guardar alias' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  readonly navItems = [
    { path: '/', icon: '🏠', label: 'Inicio', shortLabel: 'Inicio' },
    { path: '/reunion', icon: '📅', label: 'Reunión', shortLabel: 'Reunión' },
    { path: '/compras', icon: '🛒', label: 'Compras', shortLabel: 'Compras' },
    { path: '/actividades', icon: '🪅', label: 'Actividades', shortLabel: 'Juegos' },
    { path: '/gastos', icon: '💸', label: 'Gastos', shortLabel: 'Gastos' },
    { path: '/intercambio', icon: '🎁', label: 'Intercambio', shortLabel: 'Regalos' },
    { path: '/playlist', icon: '🎵', label: 'Playlist', shortLabel: 'Música' },
  ];

  readonly palette = ['#c81e32', '#166534', '#b45309', '#0f766e', '#9f1239', '#1d4ed8', '#7e22ce'];

  readonly aliasModalOpen = signal(false);
  readonly suggestions = signal<AliasSuggestion[]>([]);
  readonly customAlias = signal('');
  readonly customEmoji = signal('🎄');
  readonly customColor = signal('#c81e32');
  readonly savingAlias = signal(false);

  async openAliasModal(): Promise<void> {
    const fam = this.auth.family();
    if (!fam) return;
    this.customAlias.set(fam.alias);
    this.customEmoji.set(fam.avatarEmoji);
    this.customColor.set(fam.accentColor);
    this.aliasModalOpen.set(true);
    await this.loadSuggestions();
  }

  async loadSuggestions(): Promise<void> {
    try {
      const res = await this.api.getAliasSuggestions(6);
      this.suggestions.set(res.suggestions);
    } catch {
      // ignore
    }
  }

  pickSuggestion(s: AliasSuggestion): void {
    this.customAlias.set(s.alias);
    this.customEmoji.set(s.emoji);
    this.customColor.set(s.accentColor);
  }

  async saveAlias(): Promise<void> {
    const fam = this.auth.family();
    if (!fam || !this.customAlias().trim()) return;
    this.savingAlias.set(true);
    try {
      await this.api.updateFamily(fam.id, {
        alias: this.customAlias().trim(),
        avatarEmoji: this.customEmoji().trim() || '🎄',
        accentColor: this.customColor(),
      });
      this.auth.updateFamilyAliasLocally(
        this.customAlias().trim(),
        this.customEmoji().trim() || '🎄',
        this.customColor(),
      );
      this.aliasModalOpen.set(false);
    } finally {
      this.savingAlias.set(false);
    }
  }
}
