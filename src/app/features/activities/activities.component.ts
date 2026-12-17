import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName, formatClock } from '../../core/format';
import { Activity, ActivityRequirement, RequirementAction } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';
import { SheetComponent } from '../../shared/sheet.component';

@Component({
  selector: 'app-activities',
  imports: [FormsModule, IconComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">Juegos</h1>
      <p class="lede rise mt-2" style="--i: 1">Qué vamos a jugar y qué hace falta para que salga.</p>

      @if (loadError()) {
        <p class="lede mt-6">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (loading()) {
        <div class="mt-6 space-y-3" aria-label="Cargando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-40"></div>
        </div>
      } @else {
        <button type="button" class="btn btn-primary rise mt-5 w-full" style="--i: 2" (click)="openForm()">
          <app-icon name="plus" />
          Proponer un juego
        </button>

        @for (activity of activities(); track activity.id) {
          <article class="mt-8 border-t border-glacier-200/15 pt-7 first:mt-6 first:border-t-0 first:pt-0">
            <h2 class="heading">{{ activity.title }}</h2>
            @if (activity.scheduledTime) {
              <p class="font-display mt-1 text-glacier-200 italic">A las {{ clock(activity.scheduledTime) }}</p>
            }
            @if (activity.description) {
              <p class="lede mt-2">{{ activity.description }}</p>
            }

            @if (activity.requirements.length > 0) {
              <ul class="rows mt-3.5">
                @for (need of activity.requirements; track need.id) {
                  <li class="row">
                    @if (need.status === 'READY') {
                      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-snow text-night-900">
                        <app-icon name="check" />
                      </span>
                    } @else if (need.status === 'CLAIMED') {
                      <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-glacier-300 text-glacier-300">
                        <app-icon name="users" size="h-4 w-4" />
                      </span>
                    } @else {
                      <span class="h-9 w-9 shrink-0 rounded-full border-2 border-dashed border-glacier-200/60 bg-night-950/35"></span>
                    }

                    <div class="min-w-0 flex-1">
                      <p class="leading-snug font-semibold" [class.text-frost]="need.status === 'READY'">
                        {{ need.itemName }}
                      </p>
                      <p class="meta">{{ needDetail(need) }}</p>
                    </div>

                    @if (need.status === 'PENDING') {
                      <button type="button" class="btn btn-secondary btn-sm shrink-0" (click)="act(need, 'CLAIM_SELF')">
                        Yo lo llevo
                      </button>
                      @if (canEdit(activity)) {
                        <button type="button" class="icon-btn -mr-1.5 -ml-1" [attr.aria-label]="'Quitar ' + need.itemName" (click)="removeNeed(need)">
                          <app-icon name="x" />
                        </button>
                      }
                    } @else if (isMine(need)) {
                      @if (need.status === 'CLAIMED') {
                        <button type="button" class="btn btn-light btn-sm shrink-0" (click)="act(need, 'MARK_READY')">
                          Ya lo tengo
                        </button>
                      }
                      <button type="button" class="icon-btn -mr-1.5 -ml-1" [attr.aria-label]="'Dejar libre ' + need.itemName" (click)="act(need, 'UNCLAIM')">
                        <app-icon name="x" />
                      </button>
                    }
                  </li>
                }
              </ul>
            }

            <form class="mt-3 flex gap-2" (ngSubmit)="addNeed(activity.id)">
              <input
                class="field"
                maxlength="80"
                [name]="'need-' + activity.id"
                [attr.aria-label]="'Algo más que se necesita para ' + activity.title"
                placeholder="¿Hace falta algo más?"
                [ngModel]="draft(activity.id)"
                (ngModelChange)="setDraft(activity.id, $event)"
              />
              <button type="submit" class="btn btn-secondary !w-[3.25rem] shrink-0 !px-0" aria-label="Agregar" [disabled]="!draft(activity.id).trim()">
                <app-icon name="plus" />
              </button>
            </form>

            @if (canEdit(activity)) {
              <button type="button" class="link mt-2 !text-berry-300" (click)="removeActivity(activity)">
                Quitar este juego
              </button>
            }
          </article>
        } @empty {
          <p class="lede mt-10 text-center">Todavía no hay juegos. ¿Piñata? ¿Lotería? Propón el primero.</p>
        }
      }
    </div>

    @if (formOpen()) {
      <app-sheet title="Proponer un juego" (closed)="formOpen.set(false)">
        <form (ngSubmit)="create()">
          <label class="field-label" for="game-title">¿Cómo se llama?</label>
          <input id="game-title" name="title" class="field" maxlength="80" placeholder="Lotería navideña" [ngModel]="title()" (ngModelChange)="title.set($event)" />

          <label class="field-label mt-4" for="game-time">¿A qué hora? (opcional)</label>
          <input id="game-time" name="time" type="time" class="field" [ngModel]="time()" (ngModelChange)="time.set($event)" />

          <label class="field-label mt-4" for="game-description">¿De qué trata?</label>
          <textarea id="game-description" name="description" rows="3" class="field" maxlength="300" [ngModel]="description()" (ngModelChange)="description.set($event)"></textarea>

          <label class="field-label mt-4" for="game-needs">¿Qué se necesita? Separa con comas.</label>
          <input id="game-needs" name="needs" class="field" placeholder="Tablas, frijolitos, premios" [ngModel]="needs()" (ngModelChange)="needs.set($event)" />

          <button type="submit" class="btn btn-primary mt-6 w-full" [disabled]="saving() || !title().trim()">
            Proponer
          </button>
        </form>
      </app-sheet>
    }
  `,
})
export class ActivitiesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly clock = formatClock;
  readonly activities = signal<Activity[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly drafts = signal<Record<string, string>>({});

  readonly formOpen = signal(false);
  readonly title = signal('');
  readonly time = signal('');
  readonly description = signal('');
  readonly needs = signal('');

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      this.activities.set(await this.api.getActivities());
      this.loading.set(false);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudieron cargar los juegos.'));
    }
  }

  isMine(need: ActivityRequirement): boolean {
    return this.auth.isAdmin() || need.assignedFamilyId === this.auth.family()?.id;
  }

  canEdit(activity: Activity): boolean {
    return this.auth.isAdmin() || activity.createdByMemberId === this.auth.member()?.id;
  }

  needDetail(need: ActivityRequirement): string {
    const quantity = need.quantity && need.quantity !== '1' ? `${need.quantity}. ` : '';
    const who = need.assignedMemberName
      ? firstName(need.assignedMemberName)
      : need.assignedFamilyAlias;
    if (need.status === 'READY') return `${quantity}Listo${who ? `, gracias a ${who}` : ''}`;
    if (need.status === 'CLAIMED') return `${quantity}Lo lleva ${who ?? 'alguien'}`;
    return `${quantity}Sin dueño`;
  }

  openForm(): void {
    this.title.set('');
    this.time.set('');
    this.description.set('');
    this.needs.set('');
    this.formOpen.set(true);
  }

  draft(activityId: string): string {
    return this.drafts()[activityId] ?? '';
  }

  setDraft(activityId: string, value: string): void {
    this.drafts.update((current) => ({ ...current, [activityId]: value }));
  }

  async create(): Promise<void> {
    if (!this.title().trim()) return;
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.createActivity({
        title: this.title().trim(),
        scheduledTime: this.time(),
        description: this.description().trim(),
        requirements: this.needs()
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((itemName) => ({ itemName })),
      });
      await this.refresh();
    }, 'Juego propuesto');
    this.saving.set(false);
    if (done) this.formOpen.set(false);
  }

  async addNeed(activityId: string): Promise<void> {
    const itemName = (this.drafts()[activityId] ?? '').trim();
    if (!itemName) return;
    const done = await this.feedback.run(async () => {
      await this.api.addActivityRequirement(activityId, itemName);
      await this.refresh();
    });
    if (done) this.setDraft(activityId, '');
  }

  async act(need: ActivityRequirement, action: RequirementAction): Promise<void> {
    await this.feedback.run(async () => {
      await this.api.updateActivityRequirement(need.id, action);
      await this.refresh();
    });
  }

  async removeNeed(need: ActivityRequirement): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Quitar de la lista',
      message: `"${need.itemName}" ya no aparecerá en este juego.`,
      confirmLabel: 'Sí, quitarlo',
    });
    if (!accepted) return;
    await this.feedback.run(async () => {
      await this.api.deleteActivityRequirement(need.id);
      await this.refresh();
    });
  }

  async removeActivity(activity: Activity): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Quitar juego',
      message: `"${activity.title}" y su lista de materiales se borrarán.`,
      confirmLabel: 'Sí, quitarlo',
    });
    if (!accepted) return;
    await this.feedback.run(async () => {
      await this.api.deleteActivity(activity.id);
      await this.refresh();
    }, 'Juego quitado');
  }

  private async refresh(): Promise<void> {
    this.activities.set(await this.api.getActivities());
  }
}
