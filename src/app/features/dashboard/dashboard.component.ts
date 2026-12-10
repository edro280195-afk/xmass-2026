import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Announcement, EventConfig, EventSummary } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, FormsModule, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Hero Countdown -->
      <section class="festive-card-warm relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          class="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl"
        ></div>
        <div class="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span
              class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-black/25 px-3 py-1 text-xs font-semibold text-amber-200"
            >
              {{ auth.family()?.avatarEmoji }} Hola, {{ auth.member()?.fullName }} ·
              {{ auth.family()?.alias }}
            </span>
            <h1 class="font-display mt-3 text-3xl font-bold text-amber-50 sm:text-4xl">
              {{ event()?.title || 'Navidad 2026' }}
            </h1>
            <p class="mt-1 text-sm text-amber-100/85">
              {{ event()?.subtitle || 'Organización familiar en equipo · 24 de diciembre' }}
            </p>
          </div>

          <!-- Live Countdown -->
          <div class="grid grid-cols-4 gap-2 sm:gap-3">
            @for (unit of countdown(); track unit.label) {
              <div
                class="flex min-w-[68px] flex-col items-center rounded-2xl border border-amber-200/25 bg-black/35 px-3 py-3 text-center"
              >
                <span class="font-display text-2xl font-extrabold text-amber-200 sm:text-3xl">
                  {{ unit.value }}
                </span>
                <span class="text-[10px] font-semibold tracking-wider text-amber-100/70 uppercase">
                  {{ unit.label }}
                </span>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Independent Phases Grid -->
      <section>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="font-display text-xl font-bold text-amber-50">
            Fases independientes · Entra a la que gustes
          </h2>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <a
            routerLink="/reunion"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">📅</span>
              <span class="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                Fase 1
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Reunión y Asistencia
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Hora, mapa, itinerario y confirmación de adultos y niños.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 flex items-center gap-3 text-xs font-semibold text-amber-200">
                <span>✅ {{ s.rsvp.confirmedTotal }} confirmados</span>
                <span class="text-white/30">·</span>
                <span>🧑 {{ s.rsvp.confirmedAdults }} adultos / 🧒 {{ s.rsvp.confirmedKids }} niños</span>
              </div>
            }
          </a>

          <a
            routerLink="/compras"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">🛒</span>
              <span class="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                Fase 2
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Compras y Aportaciones
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Qué hace falta y quién ya lo apartó o compró.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 flex items-center gap-3 text-xs font-semibold text-amber-200">
                <span>📦 {{ s.shopping.pending }} pendientes</span>
                <span class="text-white/30">·</span>
                <span>✔️ {{ s.shopping.claimed + s.shopping.purchased }}/{{ s.shopping.total }} cubiertos</span>
              </div>
            }
          </a>

          <a
            routerLink="/actividades"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">🪅</span>
              <span class="rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-bold text-red-200">
                Fase 3
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Actividades y Materiales
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Vota juegos y revisa qué se ocupa para cada actividad.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 flex items-center gap-3 text-xs font-semibold text-amber-200">
                <span>🎉 {{ s.activities.total }} actividades</span>
                <span class="text-white/30">·</span>
                <span>📋 {{ s.activities.requirementsReady }}/{{ s.activities.requirementsTotal }} materiales</span>
              </div>
            }
          </a>

          <a
            routerLink="/gastos"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">💸</span>
              <span class="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-xs font-bold text-teal-200">
                Fase 4
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Gastos Compartidos
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Todo se suma y se divide equitativamente entre los adultos.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 flex items-center gap-3 text-xs font-semibold text-amber-200">
                <span>Total: {{ s.expenses.totalSpent | currency: 'MXN' : 'symbol-narrow' : '1.0-0' }}</span>
                <span class="text-white/30">·</span>
                <span>{{ s.expenses.sharePerAdult | currency: 'MXN' : 'symbol-narrow' : '1.0-0' }}/adulto</span>
              </div>
            }
          </a>

          <a
            routerLink="/intercambio"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">🎁</span>
              <span class="rounded-full bg-pink-500/20 px-2.5 py-0.5 text-xs font-bold text-pink-200">
                Fase 5
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Amigo Secreto
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Inscripción, wishlist y sorteo que evita repetir familia.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 text-xs font-semibold text-amber-200">
                🎄 {{ s.secretSanta.participantsCount }} inscritos · Tope
                {{ event()?.giftBudget | currency: 'MXN' : 'symbol-narrow' : '1.0-0' }}
              </div>
            }
          </a>

          <a
            routerLink="/playlist"
            class="festive-card group rounded-3xl p-5 transition hover:-translate-y-1 hover:border-amber-300/45"
          >
            <div class="mb-3 flex items-center justify-between">
              <span class="text-3xl">🎵</span>
              <span class="rounded-full bg-green-500/20 px-2.5 py-0.5 text-xs font-bold text-green-200">
                Fase 6
              </span>
            </div>
            <h3 class="font-display text-lg font-bold text-amber-50 group-hover:text-amber-200">
              Playlist Spotify
            </h3>
            <p class="mt-1 text-xs text-emerald-100/75">
              Propón canciones para la fiesta y escúchalas directo aquí.
            </p>
            @if (summary(); as s) {
              <div class="mt-4 text-xs font-semibold text-amber-200">
                🎶 {{ s.playlist.tracksCount }} canciones en la lista
              </div>
            }
          </a>
        </div>
      </section>

      <!-- Family Notice Board -->
      <section class="festive-card rounded-3xl p-6">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-bold text-amber-50">📢 Muro de Avisos</h2>
            <p class="text-xs text-emerald-100/75">
              Recordatorios rápidos para que nadie olvide chamarra, tuppers o detalles clave.
            </p>
          </div>
          <button
            type="button"
            (click)="showForm.set(!showForm())"
            class="cursor-pointer rounded-xl bg-amber-400/20 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400/30"
          >
            {{ showForm() ? 'Cerrar' : '+ Publicar aviso' }}
          </button>
        </div>

        @if (showForm()) {
          <form
            (ngSubmit)="postAnnouncement()"
            class="mb-5 space-y-3 rounded-2xl border border-amber-300/25 bg-black/25 p-4"
          >
            <div class="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                name="emoji"
                [ngModel]="newEmoji()"
                (ngModelChange)="newEmoji.set($event)"
                placeholder="📢"
                class="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center text-lg text-white"
              />
              <input
                type="text"
                name="title"
                [ngModel]="newTitle()"
                (ngModelChange)="newTitle.set($event)"
                placeholder="Título del aviso (ej. Traigan chamarra)"
                class="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white sm:col-span-3"
              />
            </div>
            <textarea
              name="body"
              rows="2"
              [ngModel]="newBody()"
              (ngModelChange)="newBody.set($event)"
              placeholder="Escribe el mensaje para toda la familia..."
              class="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white"
            ></textarea>
            <div class="flex items-center justify-between">
              @if (auth.isAdmin()) {
                <label class="flex items-center gap-2 text-xs text-amber-200">
                  <input
                    type="checkbox"
                    name="pinned"
                    [ngModel]="newPinned()"
                    (ngModelChange)="newPinned.set($event)"
                  />
                  Fijar aviso arriba
                </label>
              } @else {
                <span></span>
              }
              <button
                type="submit"
                [disabled]="posting() || !newTitle().trim() || !newBody().trim()"
                class="cursor-pointer rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2 text-xs font-bold text-white disabled:opacity-45"
              >
                {{ posting() ? 'Publicando...' : 'Publicar' }}
              </button>
            </div>
          </form>
        }

        <div class="space-y-3">
          @for (a of announcements(); track a.id) {
            <div
              class="rounded-2xl border p-4"
              [class]="
                a.pinned
                  ? 'border-amber-300/35 bg-amber-400/10'
                  : 'border-white/10 bg-black/20'
              "
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3">
                  <span class="text-2xl">{{ a.emoji }}</span>
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="font-bold text-amber-50">{{ a.title }}</h3>
                      @if (a.pinned) {
                        <span
                          class="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase"
                        >
                          Fijado
                        </span>
                      }
                    </div>
                    <p class="mt-1 text-sm leading-relaxed text-emerald-100/85">{{ a.body }}</p>
                    <p class="mt-2 text-[11px] text-emerald-200/60">
                      Por {{ a.authorName }}
                      @if (a.authorFamilyAlias) {
                        · {{ a.authorFamilyAlias }}
                      }
                    </p>
                  </div>
                </div>
                @if (auth.isAdmin() || a.authorMemberId === auth.member()?.id) {
                  <button
                    type="button"
                    (click)="deleteAnnouncement(a.id)"
                    class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                    title="Eliminar aviso"
                  >
                    🗑️
                  </button>
                }
              </div>
            </div>
          } @empty {
            <p class="py-4 text-center text-sm text-emerald-100/60">
              Aún no hay avisos publicados. ¡Anímate a escribir el primero!
            </p>
          }
        </div>
      </section>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly event = signal<EventConfig | null>(null);
  readonly summary = signal<EventSummary | null>(null);
  readonly announcements = signal<Announcement[]>([]);
  readonly countdown = signal([
    { label: 'Días', value: '00' },
    { label: 'Horas', value: '00' },
    { label: 'Min', value: '00' },
    { label: 'Seg', value: '00' },
  ]);

  readonly showForm = signal(false);
  readonly newEmoji = signal('📢');
  readonly newTitle = signal('');
  readonly newBody = signal('');
  readonly newPinned = signal(false);
  readonly posting = signal(false);

  async ngOnInit(): Promise<void> {
    await this.loadData();
    this.updateCountdown();
    const timer = setInterval(() => this.updateCountdown(), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  async loadData(): Promise<void> {
    const [ev, sum, ann] = await Promise.all([
      this.api.getEvent(),
      this.api.getSummary(),
      this.api.getAnnouncements(),
    ]);
    this.event.set(ev);
    this.summary.set(sum);
    this.announcements.set(ann);
  }

  private updateCountdown(): void {
    const target = this.event()?.eventDate
      ? new Date(this.event()!.eventDate).getTime()
      : new Date('2026-12-24T20:00:00-06:00').getTime();
    const diff = Math.max(0, target - Date.now());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);
    const pad = (n: number) => String(n).padStart(2, '0');
    this.countdown.set([
      { label: 'Días', value: pad(days) },
      { label: 'Horas', value: pad(hours) },
      { label: 'Min', value: pad(mins) },
      { label: 'Seg', value: pad(secs) },
    ]);
  }

  async postAnnouncement(): Promise<void> {
    if (!this.newTitle().trim() || !this.newBody().trim()) return;
    this.posting.set(true);
    try {
      await this.api.createAnnouncement({
        title: this.newTitle().trim(),
        body: this.newBody().trim(),
        emoji: this.newEmoji().trim() || '📢',
        pinned: this.newPinned(),
      });
      this.newTitle.set('');
      this.newBody.set('');
      this.newPinned.set(false);
      this.showForm.set(false);
      this.announcements.set(await this.api.getAnnouncements());
    } finally {
      this.posting.set(false);
    }
  }

  async deleteAnnouncement(id: string): Promise<void> {
    await this.api.deleteAnnouncement(id);
    this.announcements.set(await this.api.getAnnouncements());
  }
}
