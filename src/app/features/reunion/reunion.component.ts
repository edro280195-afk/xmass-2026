import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EventConfig, FamilyGroup, Member } from '../../core/models';

@Component({
  selector: 'app-reunion',
  standalone: true,
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="text-xs font-bold tracking-wider text-emerald-300 uppercase">Fase 1</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            📅 Reunión, Horario y Asistencia
          </h1>
        </div>
      </div>

      <!-- Event Location + Stats -->
      <div class="grid gap-4 lg:grid-cols-3">
        <div class="festive-card rounded-3xl p-6 lg:col-span-2">
          <div class="mb-4 flex items-center gap-3">
            <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-600/30 text-2xl">
              📍
            </span>
            <div>
              <h2 class="font-display text-xl font-bold text-amber-50">
                {{ event()?.locationName || 'Por confirmar' }}
              </h2>
              <p class="text-xs text-emerald-100/75">
                {{ event()?.eventDate | date: "EEEE d 'de' MMMM yyyy · h:mm a" }}
              </p>
            </div>
          </div>

          @if (event()?.locationAddress) {
            <p class="mb-4 rounded-2xl border border-white/10 bg-black/20 p-3.5 text-sm text-amber-50/90">
              {{ event()?.locationAddress }}
            </p>
          }

          <div class="flex flex-wrap gap-2.5">
            @if (event()?.mapsUrl) {
              <a
                [href]="event()!.mapsUrl"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-2 rounded-xl bg-emerald-500/25 px-4 py-2.5 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/35"
              >
                🗺️ Abrir en Google Maps
              </a>
            }
            @if (event()?.wazeUrl) {
              <a
                [href]="event()!.wazeUrl"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-2 rounded-xl bg-sky-500/25 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35"
              >
                🚗 Abrir en Waze
              </a>
            }
          </div>
        </div>

        <!-- Attendance totals -->
        <div class="festive-card-warm rounded-3xl p-6">
          <h3 class="text-xs font-bold tracking-wider text-amber-200 uppercase">
            Resumen de Asistencia
          </h3>
          <div class="mt-4 grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-black/30 p-3 text-center">
              <div class="font-display text-3xl font-extrabold text-emerald-300">
                {{ stats().confirmedAdults }}
              </div>
              <div class="text-xs text-emerald-100/80">🧑 Adultos</div>
            </div>
            <div class="rounded-2xl bg-black/30 p-3 text-center">
              <div class="font-display text-3xl font-extrabold text-amber-300">
                {{ stats().confirmedKids }}
              </div>
              <div class="text-xs text-amber-100/80">🧒 Niños</div>
            </div>
            <div class="rounded-2xl bg-black/30 p-3 text-center">
              <div class="font-display text-2xl font-bold text-white/80">
                {{ stats().pending }}
              </div>
              <div class="text-xs text-white/60">⏳ Por confirmar</div>
            </div>
            <div class="rounded-2xl bg-black/30 p-3 text-center">
              <div class="font-display text-2xl font-bold text-red-300">
                {{ stats().declined }}
              </div>
              <div class="text-xs text-red-200/70">❌ No asisten</div>
            </div>
          </div>
          <p class="mt-3 text-[11px] text-amber-100/80">
            💡 Los <strong>{{ stats().confirmedAdults }} adultos confirmados</strong> se usan
            automáticamente para dividir los gastos compartidos.
          </p>
        </div>
      </div>

      <!-- My Family RSVP -->
      @if (myFamily(); as fam) {
        <section class="festive-card rounded-3xl p-6">
          <div class="mb-4">
            <h2 class="font-display text-xl font-bold text-amber-50">
              {{ fam.avatarEmoji }} Confirma la asistencia de tu familia ({{ fam.name }})
            </h2>
            <p class="text-xs text-emerald-100/75">
              Puedes confirmar tu asistencia y la de los integrantes de tu equipo familiar.
            </p>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            @for (m of fam.members; track m.id) {
              <div
                class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4"
              >
                <div>
                  <div class="font-bold text-amber-50">{{ m.fullName }}</div>
                  <div class="text-xs text-emerald-200/70">
                    {{ m.isAdult ? '🧑 Adulto' : '🧒 Niño / Menor' }}
                  </div>
                </div>
                <div class="flex gap-1.5">
                  <button
                    type="button"
                    (click)="setRsvp(m, 'CONFIRMED')"
                    class="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition"
                    [class]="
                      m.rsvpStatus === 'CONFIRMED'
                        ? 'bg-emerald-500 text-emerald-950'
                        : 'bg-white/10 text-emerald-100 hover:bg-emerald-500/30'
                    "
                  >
                    ✅ Voy
                  </button>
                  <button
                    type="button"
                    (click)="setRsvp(m, 'PENDING')"
                    class="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition"
                    [class]="
                      m.rsvpStatus === 'PENDING'
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-white/10 text-amber-100 hover:bg-amber-400/30'
                    "
                  >
                    ⏳ Dudoso
                  </button>
                  <button
                    type="button"
                    (click)="setRsvp(m, 'DECLINED')"
                    class="cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition"
                    [class]="
                      m.rsvpStatus === 'DECLINED'
                        ? 'bg-red-500 text-white'
                        : 'bg-white/10 text-red-100 hover:bg-red-500/30'
                    "
                  >
                    ❌ No
                  </button>
                </div>
              </div>
            }
          </div>
        </section>
      }

      <!-- Itinerary & All Families -->
      <div class="grid gap-6 lg:grid-cols-2">
        <!-- Itinerary -->
        <section class="festive-card rounded-3xl p-6">
          <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
            🕰️ Itinerario de la Nochebuena
          </h2>
          <div class="space-y-3">
            @for (slot of event()?.itinerary || []; track slot.id) {
              <div
                class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3.5"
              >
                <span
                  class="rounded-xl bg-amber-400/20 px-2.5 py-1 text-xs font-extrabold text-amber-200"
                >
                  {{ slot.time }}
                </span>
                <div class="flex-1">
                  <div class="font-bold text-amber-50">
                    {{ slot.emoji || '✨' }} {{ slot.title }}
                  </div>
                  @if (slot.description) {
                    <p class="mt-0.5 text-xs text-emerald-100/75">{{ slot.description }}</p>
                  }
                </div>
              </div>
            } @empty {
              <p class="text-sm text-emerald-100/60">El organizador pronto agregará los horarios.</p>
            }
          </div>
        </section>

        <!-- All Families Attendance -->
        <section class="festive-card rounded-3xl p-6">
          <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
            👨‍👩‍👧‍👦 Equipos y Asistencia General
          </h2>
          <div class="space-y-3">
            @for (fam of families(); track fam.id) {
              <div class="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div class="mb-2 flex items-center justify-between">
                  <div class="font-bold text-amber-50">
                    {{ fam.avatarEmoji }} {{ fam.name }}
                    <span class="text-xs font-normal text-amber-300">· {{ fam.alias }}</span>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  @for (m of fam.members; track m.id) {
                    <span
                      class="rounded-full px-2.5 py-1 text-xs font-semibold"
                      [class]="
                        m.rsvpStatus === 'CONFIRMED'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : m.rsvpStatus === 'DECLINED'
                            ? 'bg-red-500/20 text-red-200 line-through'
                            : 'bg-white/10 text-amber-100/70'
                      "
                    >
                      {{ m.rsvpStatus === 'CONFIRMED' ? '✅' : m.rsvpStatus === 'DECLINED' ? '❌' : '⏳' }}
                      {{ m.fullName }}
                    </span>
                  }
                </div>
              </div>
            }
          </div>
        </section>
      </div>
    </div>
  `,
})
export class ReunionComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly event = signal<EventConfig | null>(null);
  readonly families = signal<FamilyGroup[]>([]);

  readonly myFamily = computed(() =>
    this.families().find((f) => f.id === this.auth.family()?.id) ?? null,
  );

  readonly stats = computed(() => {
    const all = this.families().flatMap((f) => f.members);
    const confirmed = all.filter((m) => m.rsvpStatus === 'CONFIRMED');
    return {
      confirmedAdults: confirmed.filter((m) => m.isAdult).length,
      confirmedKids: confirmed.filter((m) => !m.isAdult).length,
      pending: all.filter((m) => m.rsvpStatus === 'PENDING').length,
      declined: all.filter((m) => m.rsvpStatus === 'DECLINED').length,
    };
  });

  async ngOnInit(): Promise<void> {
    await this.loadData();
  }

  async loadData(): Promise<void> {
    const [ev, fams] = await Promise.all([this.api.getEvent(), this.api.getFamilies()]);
    this.event.set(ev);
    this.families.set(fams);
  }

  async setRsvp(member: Member, status: 'PENDING' | 'CONFIRMED' | 'DECLINED'): Promise<void> {
    await this.api.updateMember(member.id, { rsvpStatus: status });
    this.families.set(await this.api.getFamilies());
  }
}
