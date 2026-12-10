import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AliasSuggestion, EventConfig, FamilyGroup, ItineraryItem } from '../../core/models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-8">
      <div>
        <span class="text-xs font-bold tracking-wider text-amber-300 uppercase">Organizador</span>
        <h1 class="font-display text-3xl font-bold text-amber-50">⚙️ Panel de Administración</h1>
        <p class="mt-1 text-xs text-emerald-100/75">
          Administra familias, integrantes, consulta los PINs para compartirlos si alguien los olvida y edita los datos de Navidad 2026.
        </p>
      </div>

      @if (feedback()) {
        <div class="rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-3 text-sm font-semibold text-emerald-100">
          {{ feedback() }}
        </div>
      }

      <!-- SECTION 1: Families & PINs -->
      <section class="festive-card space-y-5 rounded-3xl p-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-2xl font-bold text-amber-50">
              👨‍👩‍👧‍👦 Equipos Familiares y PINs
            </h2>
            <p class="text-xs text-emerald-100/75">
              Los PINs aparecen visibles aquí solo para ti, por si alguien lo olvida y necesitas compartírselo de vuelta.
            </p>
          </div>
          <button
            type="button"
            (click)="toggleCreateFamily()"
            class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white"
          >
            {{ showCreateFamily() ? 'Cerrar' : '+ Nueva Familia' }}
          </button>
        </div>

        <!-- Create Family Form with Alias Generator -->
        @if (showCreateFamily()) {
          <form
            (ngSubmit)="createFamily()"
            class="animate-slide-in space-y-4 rounded-2xl border border-amber-300/30 bg-black/30 p-5"
          >
            <h3 class="font-bold text-amber-100">Crear nuevo equipo familiar</h3>
            <div class="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                name="famName"
                [ngModel]="newFamName()"
                (ngModelChange)="newFamName.set($event)"
                placeholder="Ej. Familia Rodríguez López"
                class="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                name="famAlias"
                [ngModel]="newFamAlias()"
                (ngModelChange)="newFamAlias.set($event)"
                placeholder="Alias (elige abajo o escribe)"
                class="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                name="famPin"
                maxlength="4"
                [ngModel]="newFamPin()"
                (ngModelChange)="newFamPin.set($event)"
                placeholder="PIN 4 dígitos (vacío = ellos lo eligen)"
                class="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <!-- Alias Generator Suggestions -->
            <div>
              <div class="mb-2 flex items-center justify-between">
                <span class="text-xs font-semibold text-amber-200">
                  🎲 Sugerencias de alias navideños:
                </span>
                <button
                  type="button"
                  (click)="loadAliasSuggestions()"
                  class="cursor-pointer rounded-lg bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-100"
                >
                  Generar otros
                </button>
              </div>
              <div class="flex flex-wrap gap-2">
                @for (s of aliasSuggestions(); track s.alias) {
                  <button
                    type="button"
                    (click)="pickAlias(s)"
                    class="cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-amber-50 hover:border-amber-300 hover:bg-amber-400/20"
                  >
                    {{ s.emoji }} {{ s.alias }}
                  </button>
                }
              </div>
            </div>

            <div>
              <label class="mb-1 block text-xs font-semibold text-emerald-200">
                Integrantes iniciales (separados por coma; pon "(niño)" al final si es menor)
              </label>
              <input
                type="text"
                name="famMembers"
                [ngModel]="newFamMembersCsv()"
                (ngModelChange)="newFamMembersCsv.set($event)"
                placeholder="Ej. Carlos López, Ana Ruiz, Mateo López (niño)"
                class="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div class="flex justify-end">
              <button
                type="submit"
                [disabled]="!newFamName().trim()"
                class="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-emerald-950 disabled:opacity-45"
              >
                Guardar familia
              </button>
            </div>
          </form>
        }

        <!-- Existing Families -->
        <div class="grid gap-4 lg:grid-cols-2">
          @for (fam of families(); track fam.id) {
            <div class="rounded-2xl border border-white/10 bg-black/25 p-5">
              <div class="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div class="font-display text-lg font-bold text-amber-50">
                    {{ fam.avatarEmoji }} {{ fam.name }}
                  </div>
                  <div class="text-xs font-semibold text-amber-300">alias "{{ fam.alias }}"</div>
                </div>
                <div class="flex items-center gap-2">
                  <span
                    class="rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-100"
                  >
                    🔐 PIN: {{ fam.pin || 'Sin configurar' }}
                  </span>
                  @if (fam.pin) {
                    <button
                      type="button"
                      (click)="copyPin(fam.pin!, fam.name)"
                      class="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/20"
                      title="Copiar PIN"
                    >
                      📋
                    </button>
                  }
                  <button
                    type="button"
                    (click)="deleteFamily(fam.id)"
                    class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                    title="Eliminar familia"
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <!-- Members -->
              <div class="mb-3 space-y-1.5">
                @for (m of fam.members; track m.id) {
                  <div
                    class="flex items-center justify-between rounded-xl bg-white/5 px-3 py-1.5 text-xs"
                  >
                    <span class="font-semibold text-amber-50">
                      {{ m.fullName }}
                      @if (m.isAdmin) {
                        <span class="ml-1 text-amber-300">👑</span>
                      }
                    </span>
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        (click)="toggleAdult(m.id, !m.isAdult)"
                        class="cursor-pointer rounded-lg bg-white/10 px-2 py-0.5 text-[11px] text-emerald-100 hover:bg-white/20"
                      >
                        {{ m.isAdult ? '🧑 Adulto' : '🧒 Niño' }}
                      </button>
                      <button
                        type="button"
                        (click)="deleteMember(m.id)"
                        class="cursor-pointer text-red-300/70 hover:text-red-200"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                }
              </div>

              <!-- Add member inline -->
              <div class="flex gap-2">
                <input
                  type="text"
                  [ngModel]="memberNameInputs()[fam.id] || ''"
                  (ngModelChange)="setMemberInput(fam.id, $event)"
                  placeholder="Nuevo integrante..."
                  class="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  (click)="addMember(fam.id, true)"
                  class="cursor-pointer rounded-xl bg-emerald-500/25 px-2.5 py-1.5 text-xs font-bold text-emerald-100"
                >
                  + Adulto
                </button>
                <button
                  type="button"
                  (click)="addMember(fam.id, false)"
                  class="cursor-pointer rounded-xl bg-amber-400/20 px-2.5 py-1.5 text-xs font-bold text-amber-100"
                >
                  + Niño
                </button>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- SECTION 2: Event Settings -->
      @if (event(); as ev) {
        <form (ngSubmit)="saveEvent()" class="festive-card space-y-5 rounded-3xl p-6">
          <h2 class="font-display text-2xl font-bold text-amber-50">
            🎄 Configuración de Navidad 2026
          </h2>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Nombre del evento</label>
              <input
                type="text"
                name="evTitle"
                [(ngModel)]="ev.title"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Subtítulo</label>
              <input
                type="text"
                name="evSubtitle"
                [(ngModel)]="ev.subtitle"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Lugar</label>
              <input
                type="text"
                name="evLoc"
                [(ngModel)]="ev.locationName"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Dirección</label>
              <input
                type="text"
                name="evAddr"
                [(ngModel)]="ev.locationAddress"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Link Google Maps</label>
              <input
                type="text"
                name="evMaps"
                [(ngModel)]="ev.mapsUrl"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Link Waze</label>
              <input
                type="text"
                name="evWaze"
                [(ngModel)]="ev.wazeUrl"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">
                Presupuesto Amigo Secreto (MXN)
              </label>
              <input
                type="number"
                name="evBudget"
                [(ngModel)]="ev.giftBudget"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-amber-200">Modo de PIN</label>
              <select
                name="evPinMode"
                [(ngModel)]="ev.pinMode"
                class="w-full rounded-xl border border-white/15 bg-[#0e261d] px-3.5 py-2.5 text-sm text-white"
              >
                <option value="FAMILY">Cada familia configura su PIN (recomendado)</option>
                <option value="GLOBAL">Un solo PIN global para todas las familias</option>
              </select>
            </div>
          </div>

          @if (ev.pinMode === 'GLOBAL') {
            <div class="max-w-xs">
              <label class="mb-1 block text-xs font-semibold text-amber-200">
                PIN Global (4 dígitos)
              </label>
              <input
                type="text"
                maxlength="4"
                name="evSharedPin"
                [(ngModel)]="ev.sharedPin"
                class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm font-bold tracking-widest text-white"
              />
            </div>
          }

          <!-- Itinerary editor -->
          <div class="border-t border-white/10 pt-4">
            <div class="mb-3 flex items-center justify-between">
              <h3 class="font-bold text-amber-100">🕰️ Itinerario</h3>
              <button
                type="button"
                (click)="addItinerarySlot()"
                class="cursor-pointer rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-100"
              >
                + Agregar horario
              </button>
            </div>
            <div class="space-y-2">
              @for (slot of ev.itinerary; track slot.id; let i = $index) {
                <div class="grid gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    [name]="'time' + i"
                    [(ngModel)]="slot.time"
                    placeholder="20:00"
                    class="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white sm:col-span-2"
                  />
                  <input
                    type="text"
                    [name]="'emoji' + i"
                    [(ngModel)]="slot.emoji"
                    placeholder="🎄"
                    class="rounded-xl border border-white/15 bg-black/30 px-2 py-2 text-center text-xs text-white sm:col-span-1"
                  />
                  <input
                    type="text"
                    [name]="'title' + i"
                    [(ngModel)]="slot.title"
                    placeholder="Actividad"
                    class="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white sm:col-span-4"
                  />
                  <input
                    type="text"
                    [name]="'desc' + i"
                    [(ngModel)]="slot.description"
                    placeholder="Detalle"
                    class="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white sm:col-span-4"
                  />
                  <button
                    type="button"
                    (click)="removeItinerarySlot(i)"
                    class="cursor-pointer rounded-xl bg-red-500/20 text-xs text-red-200 sm:col-span-1"
                  >
                    ✕
                  </button>
                </div>
              }
            </div>
          </div>

          <div class="flex justify-end">
            <button
              type="submit"
              class="cursor-pointer rounded-2xl bg-emerald-500 px-6 py-3 text-xs font-extrabold text-emerald-950 shadow-lg hover:brightness-110"
            >
              Guardar configuración
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class AdminComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly families = signal<FamilyGroup[]>([]);
  readonly event = signal<EventConfig | null>(null);
  readonly feedback = signal('');

  readonly showCreateFamily = signal(false);
  readonly aliasSuggestions = signal<AliasSuggestion[]>([]);
  readonly newFamName = signal('');
  readonly newFamAlias = signal('');
  readonly newFamEmoji = signal('🎄');
  readonly newFamColor = signal('#c81e32');
  readonly newFamPin = signal('');
  readonly newFamMembersCsv = signal('');
  readonly memberNameInputs = signal<Record<string, string>>({});

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    const [fams, ev] = await Promise.all([this.api.getFamilies(), this.api.getEvent()]);
    this.families.set(fams);
    this.event.set(ev);
  }

  async toggleCreateFamily(): Promise<void> {
    const next = !this.showCreateFamily();
    this.showCreateFamily.set(next);
    if (next && this.aliasSuggestions().length === 0) {
      await this.loadAliasSuggestions();
    }
  }

  async loadAliasSuggestions(): Promise<void> {
    const res = await this.api.getAliasSuggestions(6);
    this.aliasSuggestions.set(res.suggestions);
  }

  pickAlias(s: AliasSuggestion): void {
    this.newFamAlias.set(s.alias);
    this.newFamEmoji.set(s.emoji);
    this.newFamColor.set(s.accentColor);
  }

  async createFamily(): Promise<void> {
    if (!this.newFamName().trim()) return;
    const members = this.newFamMembersCsv()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((raw) => {
        const isChild = /\(niñ[oa]\)|\(menor\)/i.test(raw);
        return {
          fullName: raw.replace(/\(niñ[oa]\)|\(menor\)/gi, '').trim(),
          isAdult: !isChild,
        };
      });

    await this.api.createFamily({
      name: this.newFamName().trim(),
      alias: this.newFamAlias().trim() || undefined,
      avatarEmoji: this.newFamEmoji(),
      accentColor: this.newFamColor(),
      pin: this.newFamPin().trim() || null,
      members,
    });

    this.newFamName.set('');
    this.newFamAlias.set('');
    this.newFamPin.set('');
    this.newFamMembersCsv.set('');
    this.showCreateFamily.set(false);
    this.feedback.set('✅ Familia creada correctamente.');
    await this.reload();
  }

  async deleteFamily(id: string): Promise<void> {
    await this.api.deleteFamily(id);
    this.feedback.set('Familia eliminada.');
    await this.reload();
  }

  setMemberInput(famId: string, val: string): void {
    this.memberNameInputs.update((curr) => ({ ...curr, [famId]: val }));
  }

  async addMember(famId: string, isAdult: boolean): Promise<void> {
    const fullName = (this.memberNameInputs()[famId] || '').trim();
    if (!fullName) return;
    await this.api.addMember(famId, { fullName, isAdult });
    this.setMemberInput(famId, '');
    await this.reload();
  }

  async toggleAdult(memberId: string, isAdult: boolean): Promise<void> {
    await this.api.updateMember(memberId, { isAdult });
    await this.reload();
  }

  async deleteMember(memberId: string): Promise<void> {
    await this.api.deleteMember(memberId);
    await this.reload();
  }

  async copyPin(pin: string, famName: string): Promise<void> {
    await navigator.clipboard.writeText(pin);
    this.feedback.set(`📋 PIN de ${famName} (${pin}) copiado para compartir por WhatsApp.`);
  }

  addItinerarySlot(): void {
    const ev = this.event();
    if (!ev) return;
    const item: ItineraryItem = {
      id: String(Date.now()),
      time: '21:00',
      title: '',
      description: '',
      emoji: '✨',
    };
    this.event.set({ ...ev, itinerary: [...ev.itinerary, item] });
  }

  removeItinerarySlot(idx: number): void {
    const ev = this.event();
    if (!ev) return;
    this.event.set({ ...ev, itinerary: ev.itinerary.filter((_, i) => i !== idx) });
  }

  async saveEvent(): Promise<void> {
    const ev = this.event();
    if (!ev) return;
    await this.api.updateEvent({
      title: ev.title,
      subtitle: ev.subtitle,
      locationName: ev.locationName,
      locationAddress: ev.locationAddress,
      mapsUrl: ev.mapsUrl,
      wazeUrl: ev.wazeUrl,
      giftBudget: Number(ev.giftBudget),
      pinMode: ev.pinMode,
      sharedPin: ev.sharedPin,
      itinerary: ev.itinerary,
    });
    this.feedback.set('✅ Configuración de Navidad 2026 guardada.');
    await this.reload();
  }
}
