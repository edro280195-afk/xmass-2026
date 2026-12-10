import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Activity } from '../../core/models';

@Component({
  selector: 'app-activities',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="text-xs font-bold tracking-wider text-red-300 uppercase">Fase 3</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            🪅 Actividades y Qué se Ocupa
          </h1>
          <p class="mt-1 text-xs text-emerald-100/75">
            Vota tus actividades favoritas y aparta los materiales necesarios para que nada se quede a medias.
          </p>
        </div>

        <button
          type="button"
          (click)="showForm.set(!showForm())"
          class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg"
        >
          {{ showForm() ? 'Cerrar' : '+ Proponer actividad' }}
        </button>
      </div>

      @if (showForm()) {
        <form
          (ngSubmit)="createActivity()"
          class="festive-card animate-slide-in space-y-4 rounded-3xl p-6"
        >
          <h2 class="font-display text-lg font-bold text-amber-50">Nueva actividad</h2>
          <div class="grid gap-3 sm:grid-cols-6">
            <input
              type="text"
              name="emoji"
              [ngModel]="newEmoji()"
              (ngModelChange)="newEmoji.set($event)"
              placeholder="🎉"
              class="rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-center text-lg text-white"
            />
            <input
              type="text"
              name="title"
              [ngModel]="newTitle()"
              (ngModelChange)="newTitle.set($event)"
              placeholder="Ej. Karaoke Navideño / Juego de Sillas"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white sm:col-span-3"
            />
            <input
              type="text"
              name="time"
              [ngModel]="newTime()"
              (ngModelChange)="newTime.set($event)"
              placeholder="Hora aprox. (21:00)"
              class="rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white sm:col-span-2"
            />
          </div>
          <textarea
            name="desc"
            rows="2"
            [ngModel]="newDescription()"
            (ngModelChange)="newDescription.set($event)"
            placeholder="¿Cómo se juega o de qué trata?"
            class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
          ></textarea>
          <div>
            <label class="mb-1 block text-xs font-semibold text-amber-200">
              ¿Qué materiales se ocupan? (sepáralos por comas)
            </label>
            <input
              type="text"
              name="reqs"
              [ngModel]="newRequirementsCsv()"
              (ngModelChange)="newRequirementsCsv.set($event)"
              placeholder="Ej. Micrófono, Bocina, Premios chicos"
              class="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div class="flex justify-end">
            <button
              type="submit"
              [disabled]="saving() || !newTitle().trim()"
              class="cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-emerald-950 disabled:opacity-45"
            >
              {{ saving() ? 'Creando...' : 'Publicar actividad' }}
            </button>
          </div>
        </form>
      }

      <!-- Activities Cards -->
      <div class="grid gap-5 lg:grid-cols-2">
        @for (act of activities(); track act.id) {
          <div class="festive-card flex flex-col justify-between rounded-3xl p-6">
            <div>
              <div class="mb-3 flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <span
                    class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl"
                  >
                    {{ act.emoji }}
                  </span>
                  <div>
                    <h2 class="font-display text-xl font-bold text-amber-50">{{ act.title }}</h2>
                    <div class="flex items-center gap-2 text-xs text-emerald-200/70">
                      @if (act.scheduledTime) {
                        <span>🕒 {{ act.scheduledTime }}</span>
                        <span>·</span>
                      }
                      <span>Propuesto por {{ act.createdByName }}</span>
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="toggleVote(act.id)"
                    class="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                    [class]="
                      act.hasVoted
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                        : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/15'
                    "
                  >
                    👍 {{ act.votesCount }}
                  </button>
                  @if (auth.isAdmin() || act.createdByMemberId === auth.member()?.id) {
                    <button
                      type="button"
                      (click)="deleteActivity(act.id)"
                      class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                    >
                      🗑️
                    </button>
                  }
                </div>
              </div>

              @if (act.description) {
                <p class="mb-4 text-sm text-emerald-100/80">{{ act.description }}</p>
              }

              <!-- Materials checklist -->
              <div class="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div class="mb-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase">
                  📋 Qué se ocupa ({{ act.requirements.length }})
                </div>

                <div class="space-y-2">
                  @for (req of act.requirements; track req.id) {
                    <div
                      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-xs"
                    >
                      <div>
                        <span
                          class="font-semibold"
                          [class]="
                            req.status === 'READY'
                              ? 'text-emerald-300 line-through'
                              : 'text-amber-50'
                          "
                        >
                          {{ req.itemName }}
                        </span>
                        <span class="ml-1 text-white/55">({{ req.quantity }})</span>
                        @if (req.assignedMemberName || req.assignedFamilyName) {
                          <div class="mt-0.5 text-[11px] text-amber-200/85">
                            Lleva: {{ req.assignedMemberName || req.assignedFamilyName }}
                          </div>
                        }
                      </div>

                      <div class="flex items-center gap-1">
                        @if (req.status === 'PENDING') {
                          <button
                            type="button"
                            (click)="reqAction(req.id, 'CLAIM_SELF')"
                            class="cursor-pointer rounded-lg bg-amber-400/20 px-2 py-1 font-bold text-amber-100 hover:bg-amber-400/35"
                          >
                            Yo
                          </button>
                          <button
                            type="button"
                            (click)="reqAction(req.id, 'CLAIM_FAMILY')"
                            class="cursor-pointer rounded-lg bg-emerald-500/20 px-2 py-1 font-bold text-emerald-100 hover:bg-emerald-500/35"
                          >
                            Familia
                          </button>
                        } @else {
                          @if (req.status !== 'READY') {
                            <button
                              type="button"
                              (click)="reqAction(req.id, 'MARK_READY')"
                              class="cursor-pointer rounded-lg bg-emerald-500 px-2 py-1 font-bold text-emerald-950"
                            >
                              ✅ Listo
                            </button>
                          }
                          <button
                            type="button"
                            (click)="reqAction(req.id, 'UNCLAIM')"
                            class="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-white/75"
                          >
                            Soltar
                          </button>
                        }
                        <button
                          type="button"
                          (click)="deleteReq(req.id)"
                          class="cursor-pointer px-1 text-red-300/60 hover:text-red-200"
                          title="Quitar material"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  } @empty {
                    <p class="text-xs text-white/50">Sin materiales registrados aún.</p>
                  }
                </div>

                <!-- Add material inline -->
                <div class="mt-3 flex gap-2">
                  <input
                    type="text"
                    [ngModel]="reqInputs()[act.id] || ''"
                    (ngModelChange)="setReqInput(act.id, $event)"
                    (keyup.enter)="addReq(act.id)"
                    placeholder="+ Agregar material que falte..."
                    class="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white focus:border-amber-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    (click)="addReq(act.id)"
                    class="cursor-pointer rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-400/35"
                  >
                    Agregar
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class ActivitiesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly activities = signal<Activity[]>([]);
  readonly showForm = signal(false);
  readonly newEmoji = signal('🎉');
  readonly newTitle = signal('');
  readonly newTime = signal('');
  readonly newDescription = signal('');
  readonly newRequirementsCsv = signal('');
  readonly saving = signal(false);

  readonly reqInputs = signal<Record<string, string>>({});

  async ngOnInit(): Promise<void> {
    this.activities.set(await this.api.getActivities());
  }

  setReqInput(activityId: string, val: string): void {
    this.reqInputs.update((curr) => ({ ...curr, [activityId]: val }));
  }

  async createActivity(): Promise<void> {
    if (!this.newTitle().trim()) return;
    this.saving.set(true);
    try {
      const reqs = this.newRequirementsCsv()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((itemName) => ({ itemName, quantity: '1' }));

      await this.api.createActivity({
        title: this.newTitle().trim(),
        emoji: this.newEmoji().trim() || '🎉',
        scheduledTime: this.newTime().trim(),
        description: this.newDescription().trim(),
        requirements: reqs,
      });
      this.newTitle.set('');
      this.newTime.set('');
      this.newDescription.set('');
      this.newRequirementsCsv.set('');
      this.showForm.set(false);
      this.activities.set(await this.api.getActivities());
    } finally {
      this.saving.set(false);
    }
  }

  async toggleVote(id: string): Promise<void> {
    await this.api.toggleActivityVote(id);
    this.activities.set(await this.api.getActivities());
  }

  async deleteActivity(id: string): Promise<void> {
    await this.api.deleteActivity(id);
    this.activities.set(await this.api.getActivities());
  }

  async addReq(activityId: string): Promise<void> {
    const val = (this.reqInputs()[activityId] || '').trim();
    if (!val) return;
    await this.api.addActivityRequirement(activityId, { itemName: val });
    this.setReqInput(activityId, '');
    this.activities.set(await this.api.getActivities());
  }

  async reqAction(
    reqId: string,
    action: 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_READY',
  ): Promise<void> {
    await this.api.updateActivityRequirement(reqId, { action });
    this.activities.set(await this.api.getActivities());
  }

  async deleteReq(reqId: string): Promise<void> {
    await this.api.deleteActivityRequirement(reqId);
    this.activities.set(await this.api.getActivities());
  }
}
