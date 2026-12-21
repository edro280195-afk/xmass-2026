import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { cleanName, errorMessage, eventDateLabels, firstName, joinNames } from '../../core/format';
import { clearInviteCode, saveInviteCode } from '../../core/invite';
import { EventConfig, FamilyGroup, ItineraryItem, Member, PinMode } from '../../core/models';
import { PushService } from '../../core/push.service';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { InviteCardComponent } from '../../shared/invite-card.component';
import { SheetComponent } from '../../shared/sheet.component';

type Tab = 'invitar' | 'fiesta' | 'familias';

interface EventForm {
  title: string;
  dateTime: string;
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  wazeUrl: string;
  giftBudget: number;
  pinMode: PinMode;
  sharedPin: string;
  itinerary: ItineraryItem[];
}

/** "2026-12-25T02:00:00Z" -> "2026-12-24T20:00" en la hora de este celular. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` +
    `T${two(date.getHours())}:${two(date.getMinutes())}`
  );
}

/** Los enlaces de ejemplo de la base nueva se muestran como vacíos. */
function realLink(url: string): string {
  return /^https:\/\/(maps\.google\.com|waze\.com)\/?$/.test(url) ? '' : url;
}

@Component({
  selector: 'app-admin',
  imports: [FormsModule, FamilyAvatarComponent, IconComponent, InviteCardComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">Organizar</h1>

      <div class="segmented rise mt-5" style="--i: 1" role="group" aria-label="Qué quieres organizar">
        <button type="button" [attr.aria-pressed]="tab() === 'invitar'" (click)="tab.set('invitar')">Invitar</button>
        <button type="button" [attr.aria-pressed]="tab() === 'fiesta'" (click)="tab.set('fiesta')">La fiesta</button>
        <button type="button" [attr.aria-pressed]="tab() === 'familias'" (click)="tab.set('familias')">Familias</button>
      </div>

      @if (loadError()) {
        <p class="lede mt-6">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!event()) {
        <div class="mt-6 space-y-3" aria-label="Cargando">
          <div class="skeleton h-40"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else {
        @switch (tab()) {
          @case ('invitar') {
            <section class="animate-fade-in mt-6">
              @if (inviteCode(); as code) {
                <app-invite-card [code]="code" [title]="event()!.title" [dateText]="inviteDate()" />
                <p class="meta mt-4">
                  Quien tenga este código puede entrar y registrar a su casa. Compártelo solo con la familia.
                </p>
                <button type="button" class="link mt-1" [disabled]="saving()" (click)="newCode()">
                  Cambiar el código
                </button>
              } @else {
                <button type="button" class="btn btn-primary w-full" [disabled]="saving()" (click)="newCode()">
                  Crear código de invitación
                </button>
              }

              <div class="section">
                <div class="mb-2.5 flex items-center justify-between gap-2">
                  <h2 class="heading">Falta que contesten</h2>
                  @if (unanswered().length > 0) {
                    <span class="count-pill">{{ unanswered().length }}</span>
                  }
                </div>
                <ul class="rows">
                  @for (home of unanswered(); track home.id) {
                    <li class="row">
                      <app-family-avatar [emblem]="home.avatarEmoji" [color]="home.accentColor" size="sm" />
                      <div class="min-w-0">
                        <p class="font-bold">{{ home.alias }}</p>
                        <p class="meta">{{ home.names }}</p>
                      </div>
                    </li>
                  } @empty {
                    <li class="lede py-4">
                      {{ families().length > 0 ? 'Ya contestaron todos.' : 'Todavía no se registra nadie.' }}
                    </li>
                  }
                </ul>
              </div>
            </section>
          }

          @case ('fiesta') {
            @if (form(); as f) {
              <form class="animate-fade-in mt-8" (ngSubmit)="saveEvent()">
                <label class="field-label" for="ev-title">Nombre de la celebración</label>
                <input id="ev-title" name="title" class="field" maxlength="60" [ngModel]="f.title" (ngModelChange)="patch({ title: $event })" />

                <h2 class="heading section">Cuándo y dónde</h2>
                <label class="field-label mt-4" for="ev-date">Fecha y hora</label>
                <input id="ev-date" name="date" type="datetime-local" class="field" [ngModel]="f.dateTime" (ngModelChange)="patch({ dateTime: $event })" />

                <label class="field-label mt-4" for="ev-place">Nombre del lugar</label>
                <input id="ev-place" name="place" class="field" maxlength="80" placeholder="Casa de la abuela" [ngModel]="f.locationName" (ngModelChange)="patch({ locationName: $event })" />

                <label class="field-label mt-4" for="ev-address">Dirección</label>
                <input id="ev-address" name="address" class="field" maxlength="160" placeholder="Calle, número, colonia y ciudad" [ngModel]="f.locationAddress" (ngModelChange)="patch({ locationAddress: $event })" />

                <label class="field-label mt-4" for="ev-maps">Enlace de Google Maps (opcional)</label>
                <input id="ev-maps" name="maps" type="url" class="field" placeholder="https://maps.app.goo.gl/..." [ngModel]="f.mapsUrl" (ngModelChange)="patch({ mapsUrl: $event })" />
                <p class="meta mt-1.5">Si lo dejas vacío, el mapa se arma con la dirección.</p>

                <label class="field-label mt-4" for="ev-waze">Enlace de Waze (opcional)</label>
                <input id="ev-waze" name="waze" type="url" class="field" placeholder="https://waze.com/ul/..." [ngModel]="f.wazeUrl" (ngModelChange)="patch({ wazeUrl: $event })" />

                <h2 class="heading section">El plan de la noche</h2>
                <ol class="rows mt-3">
                  @for (slot of f.itinerary; track slot.id; let i = $index) {
                    <li class="py-4">
                      <div class="mb-2.5 flex items-center justify-between gap-2">
                        <span class="text-xs font-bold tracking-wider text-glacier-200 uppercase">Momento {{ i + 1 }}</span>
                        <button type="button" class="icon-btn -my-2 -mr-1.5" [attr.aria-label]="'Quitar ' + (slot.title || 'este momento')" (click)="removeSlot(slot.id)">
                          <app-icon name="trash" />
                        </button>
                      </div>
                      <label class="field-label" [attr.for]="'slot-time-' + slot.id">Hora</label>
                      <input [id]="'slot-time-' + slot.id" class="field !w-44" type="time" [name]="'time-' + slot.id" [ngModel]="slot.time" (ngModelChange)="patchSlot(slot.id, { time: $event })" />

                      <label class="field-label mt-3" [attr.for]="'slot-title-' + slot.id">¿Qué pasa?</label>
                      <input [id]="'slot-title-' + slot.id" class="field" maxlength="60" [name]="'title-' + slot.id" placeholder="La cena" [ngModel]="slot.title" (ngModelChange)="patchSlot(slot.id, { title: $event })" />

                      <label class="field-label mt-3" [attr.for]="'slot-detail-' + slot.id">Detalle (opcional)</label>
                      <input [id]="'slot-detail-' + slot.id" class="field" maxlength="160" [name]="'detail-' + slot.id" placeholder="Algo extra que deban saber" [ngModel]="slot.description ?? ''" (ngModelChange)="patchSlot(slot.id, { description: $event })" />
                    </li>
                  }
                </ol>
                <button type="button" class="link mt-3" (click)="addSlot()">
                  <app-icon name="plus" />
                  Agregar momento
                </button>

                <h2 class="heading section">El regalo</h2>
                <label class="field-label mt-3" for="ev-budget">Lo más que se gasta en el amigo secreto</label>
                <div class="relative">
                  <span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-bold text-night-700/75">$</span>
                  <input id="ev-budget" name="budget" type="number" inputmode="numeric" min="0" step="50" class="field !pl-9" [ngModel]="f.giftBudget" (ngModelChange)="patch({ giftBudget: $event })" />
                </div>

                <h2 class="heading section">Los PIN</h2>
                <div class="segmented mt-3">
                  <button type="button" [attr.aria-pressed]="f.pinMode === 'FAMILY'" (click)="patch({ pinMode: 'FAMILY' })">Uno por casa</button>
                  <button type="button" [attr.aria-pressed]="f.pinMode === 'GLOBAL'" (click)="patch({ pinMode: 'GLOBAL' })">Uno para todos</button>
                </div>
                @if (f.pinMode === 'GLOBAL') {
                  <label class="field-label mt-4" for="ev-pin">El PIN de todos (4 números)</label>
                  <input id="ev-pin" name="sharedPin" class="field tracking-[0.4em]" inputmode="numeric" maxlength="4" [ngModel]="f.sharedPin" (ngModelChange)="patch({ sharedPin: $event })" />
                }

                @if (formProblem()) {
                  <p class="mt-6 text-sm font-semibold text-berry-300" role="alert">{{ formProblem() }}</p>
                }
                <button type="submit" class="btn btn-primary mt-6 w-full" [disabled]="saving() || !!formProblem()">
                  {{ saving() ? 'Guardando...' : 'Guardar cambios' }}
                </button>

                <button type="button" class="link mt-12 !text-berry-300" [disabled]="saving()" (click)="deleteCelebration()">
                  <app-icon name="trash" />
                  Borrar toda la celebración
                </button>
              </form>
            }
          }

          @case ('familias') {
            <section class="animate-fade-in mt-6">
              <button type="button" class="btn btn-primary w-full" (click)="openNewFamily()">
                <app-icon name="plus" />
                Agregar una familia
              </button>

              <ul class="rows mt-4">
                @for (home of families(); track home.id) {
                  <li>
                    <button type="button" class="row w-full text-left" (click)="openFamily(home)">
                      <app-family-avatar [emblem]="home.avatarEmoji" [color]="home.accentColor" />
                      <span class="min-w-0 flex-1">
                        <span class="block truncate font-bold">{{ home.alias }}</span>
                        <span class="meta block truncate">{{ memberNames(home) }}</span>
                      </span>
                      <app-icon name="chevron" class="text-frost" />
                    </button>
                  </li>
                } @empty {
                  <li class="lede py-4">Todavía no hay familias. Comparte la invitación o agrégalas tú.</li>
                }
              </ul>
            </section>
          }
        }
      }
    </div>

    @if (editing(); as home) {
      <app-sheet [title]="home.alias" (closed)="editingId.set('')">
        <form (ngSubmit)="saveFamily(home)">
          <label class="field-label" for="home-name">Apellidos</label>
          <input id="home-name" name="name" class="field" maxlength="60" [ngModel]="homeName()" (ngModelChange)="homeName.set($event)" />

          <label class="field-label mt-4" for="home-pin">PIN de la casa</label>
          <div class="flex gap-2">
            <input id="home-pin" name="pin" class="field font-display !text-2xl font-bold tracking-[0.4em]" inputmode="numeric" maxlength="4" placeholder="Sin PIN" [ngModel]="homePin()" (ngModelChange)="homePin.set($event)" />
            @if (home.pin) {
              <button type="button" class="icon-btn !h-[3.25rem] !w-[3.25rem] border border-glacier-200/25" aria-label="Copiar PIN" (click)="copy(home.pin, 'PIN copiado')">
                <app-icon name="copy" />
              </button>
            }
          </div>
          <p class="meta mt-1.5">Si lo dejas vacío, la próxima persona que entre inventa uno nuevo.</p>

          <button type="submit" class="btn btn-secondary mt-4 w-full" [disabled]="saving() || !homeName().trim() || !validPin(homePin())">
            Guardar
          </button>
        </form>

        <h3 class="heading mt-8 !text-xl">Quiénes son</h3>
        <ul class="rows mt-2.5">
          @for (person of home.members; track person.id) {
            <li class="row">
              <p class="min-w-0 flex-1 font-semibold">
                {{ name(person) }}
                @if (person.isAdmin) {
                  <span class="meta">(organiza)</span>
                }
              </p>
              <button type="button" class="chip shrink-0" [attr.aria-label]="'Cambiar edad de ' + name(person)" (click)="toggleAdult(person)">
                {{ person.isAdult ? 'Adulto' : 'Peque' }}
              </button>
              @if (person.id !== auth.member()?.id) {
                <button type="button" class="icon-btn -mr-1.5" [attr.aria-label]="'Quitar a ' + name(person)" (click)="removeMember(person)">
                  <app-icon name="trash" />
                </button>
              }
            </li>
          }
        </ul>

        <form class="mt-3 flex gap-2" (ngSubmit)="addMember(home.id)">
          <input name="newMember" class="field" maxlength="60" aria-label="Nombre de otra persona" placeholder="Agregar a alguien" [ngModel]="newMember()" (ngModelChange)="newMember.set($event)" />
          <button type="submit" class="btn btn-secondary !w-[3.25rem] shrink-0 !px-0" aria-label="Agregar" [disabled]="saving() || !newMember().trim()">
            <app-icon name="plus" />
          </button>
        </form>

        @if (home.id !== auth.family()?.id) {
          <button type="button" class="link mt-6 !text-berry-300" (click)="removeFamily(home)">
            <app-icon name="trash" />
            Borrar esta familia
          </button>
        }
      </app-sheet>
    }

    @if (creating()) {
      <app-sheet title="Nueva familia" (closed)="creating.set(false)">
        <form (ngSubmit)="createFamily()">
          <label class="field-label" for="new-name">Apellidos</label>
          <input id="new-name" name="name" class="field" maxlength="60" placeholder="Familia López Ruiz" [ngModel]="newName()" (ngModelChange)="newName.set($event)" />

          <label class="field-label mt-4" for="new-people">Quiénes son, uno por renglón</label>
          <textarea id="new-people" name="people" class="field" rows="4" placeholder="Carlos&#10;Ana&#10;Mateo (peque)" [ngModel]="newPeople()" (ngModelChange)="newPeople.set($event)"></textarea>
          <p class="meta mt-1.5">Escribe (peque) después del nombre si es menor.</p>

          <p class="meta mt-4">El apodo se elige solo y ellos lo pueden cambiar. El PIN lo inventa quien entre primero.</p>
          <button type="submit" class="btn btn-primary mt-4 w-full" [disabled]="saving() || !newName().trim() || !newPeople().trim()">
            Agregar familia
          </button>
        </form>
      </app-sheet>
    }
  `,
})
export class AdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly push = inject(PushService);
  private readonly route = inject(ActivatedRoute);

  readonly name = (person: Member) => cleanName(person.fullName);

  readonly tab = signal<Tab>('invitar');
  readonly event = signal<EventConfig | null>(null);
  readonly form = signal<EventForm | null>(null);
  readonly families = signal<FamilyGroup[]>([]);
  readonly loadError = signal('');
  readonly saving = signal(false);

  readonly editingId = signal('');
  readonly homeName = signal('');
  readonly homePin = signal('');
  readonly newMember = signal('');
  readonly creating = signal(false);
  readonly newName = signal('');
  readonly newPeople = signal('');

  readonly inviteCode = computed(() => this.event()?.inviteCode ?? '');
  readonly inviteDate = computed(() => {
    const ev = this.event();
    if (!ev) return '';
    const labels = eventDateLabels(ev.eventDate);
    return `${labels.weekdayAndDay} ${labels.month}, ${labels.time}`;
  });
  readonly editing = computed(
    () => this.families().find((f) => f.id === this.editingId()) ?? null,
  );

  readonly unanswered = computed(() =>
    this.families()
      .map((home) => ({
        ...home,
        names: joinNames(
          home.members.filter((m) => m.rsvpStatus === 'PENDING').map((m) => firstName(m.fullName)),
        ),
      }))
      .filter((home) => home.names),
  );

  readonly formProblem = computed(() => {
    const f = this.form();
    if (!f) return '';
    if (!f.title.trim()) return 'Ponle nombre a tu celebración.';
    if (!f.dateTime) return 'Falta la fecha y la hora.';
    if (f.pinMode === 'GLOBAL' && !/^\d{4}$/.test(f.sharedPin)) {
      return 'Escribe el PIN de todos: son 4 números.';
    }
    const badLink = [f.mapsUrl, f.wazeUrl].some((url) => url.trim() && !/^https?:\/\//i.test(url.trim()));
    if (badLink) return 'Los enlaces del mapa deben empezar con https://';
    if (f.itinerary.some((slot) => !slot.title.trim())) {
      return 'Hay un momento del plan sin nombre. Escríbelo o quítalo.';
    }
    return '';
  });

  async ngOnInit(): Promise<void> {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'fiesta' || tab === 'familias') this.tab.set(tab);
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const [families, event] = await Promise.all([this.api.getFamilies(), this.api.getEvent()]);
      this.families.set(families);
      this.setEvent(event);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar el panel.'));
    }
  }

  memberNames(home: FamilyGroup): string {
    return joinNames(home.members.map((m) => firstName(m.fullName))) || 'Sin integrantes';
  }

  validPin(pin: string): boolean {
    return pin === '' || /^\d{4}$/.test(pin);
  }

  patch(changes: Partial<EventForm>): void {
    this.form.update((f) => (f ? { ...f, ...changes } : f));
  }

  patchSlot(id: string, changes: Partial<ItineraryItem>): void {
    this.form.update((f) =>
      f
        ? { ...f, itinerary: f.itinerary.map((s) => (s.id === id ? { ...s, ...changes } : s)) }
        : f,
    );
  }

  addSlot(): void {
    const slot: ItineraryItem = { id: Date.now().toString(36), time: '21:00', title: '', description: '' };
    this.form.update((f) => (f ? { ...f, itinerary: [...f.itinerary, slot] } : f));
  }

  removeSlot(id: string): void {
    this.form.update((f) => (f ? { ...f, itinerary: f.itinerary.filter((s) => s.id !== id) } : f));
  }

  async saveEvent(): Promise<void> {
    const f = this.form();
    if (!f || this.formProblem()) return;

    this.saving.set(true);
    await this.feedback.run(async () => {
      const updated = await this.api.updateEvent({
        title: f.title.trim(),
        eventDate: new Date(f.dateTime).toISOString(),
        locationName: f.locationName.trim(),
        locationAddress: f.locationAddress.trim(),
        mapsUrl: f.mapsUrl.trim(),
        wazeUrl: f.wazeUrl.trim(),
        giftBudget: Number(f.giftBudget) || 0,
        pinMode: f.pinMode,
        ...(f.pinMode === 'GLOBAL' ? { sharedPin: f.sharedPin } : {}),
        itinerary: [...f.itinerary].sort((a, b) => this.nightOrder(a.time) - this.nightOrder(b.time)),
      });
      this.setEvent(updated);
    }, 'Datos de la fiesta guardados');
    this.saving.set(false);
  }

  async copy(text: string, message: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.feedback.success(message);
    } catch {
      this.feedback.error(null, `Cópialo a mano: ${text}`);
    }
  }

  async newCode(): Promise<void> {
    if (this.inviteCode()) {
      const accepted = await this.feedback.confirm({
        title: 'Cambiar el código',
        message: 'Las invitaciones y los QR que ya compartiste dejarán de servir. Quien ya entró no se sale.',
        confirmLabel: 'Sí, cambiarlo',
      });
      if (!accepted) return;
    }

    this.saving.set(true);
    await this.feedback.run(async () => {
      const { inviteCode } = await this.api.regenerateInviteCode();
      saveInviteCode(inviteCode);
      this.event.update((e) => (e ? { ...e, inviteCode } : e));
    }, 'Código nuevo listo');
    this.saving.set(false);
  }

  openFamily(home: FamilyGroup): void {
    this.homeName.set(home.name);
    this.homePin.set(home.pin ?? '');
    this.newMember.set('');
    this.editingId.set(home.id);
  }

  async saveFamily(home: FamilyGroup): Promise<void> {
    if (!this.homeName().trim() || !this.validPin(this.homePin())) return;
    const done = await this.change(
      () =>
        this.api.updateFamily(home.id, {
          name: this.homeName().trim(),
          pin: this.homePin() || null,
        }),
      'Cambios guardados',
    );
    if (done) this.editingId.set('');
  }

  async toggleAdult(person: Member): Promise<void> {
    await this.change(() => this.api.updateMember(person.id, { isAdult: !person.isAdult }));
  }

  async addMember(familyId: string): Promise<void> {
    const fullName = this.newMember().trim();
    if (!fullName) return;
    const done = await this.change(() => this.api.addMember(familyId, { fullName, isAdult: true }));
    if (done) this.newMember.set('');
  }

  async removeMember(person: Member): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: `Quitar a ${this.name(person)}`,
      message: 'Saldrá de la familia y del amigo secreto.',
      confirmLabel: 'Sí, quitar',
    });
    if (accepted) await this.change(() => this.api.deleteMember(person.id));
  }

  async removeFamily(home: FamilyGroup): Promise<void> {
    this.editingId.set('');
    const accepted = await this.feedback.confirm({
      title: `Borrar a ${home.alias}`,
      message: `Se borran sus ${home.members.length} integrantes y lo que hayan confirmado. No se puede deshacer.`,
      confirmLabel: 'Sí, borrar la familia',
    });
    if (accepted) await this.change(() => this.api.deleteFamily(home.id), 'Familia borrada');
  }

  /** Borra toda la celebración. Se pide confirmar dos veces porque no hay regreso. */
  async deleteCelebration(): Promise<void> {
    const first = await this.feedback.confirm({
      title: 'Borrar la celebración',
      message: 'Se borran todas las familias, las fotos, las listas de regalos y todo lo demás.',
      confirmLabel: 'Quiero borrarla',
    });
    if (!first) return;
    const second = await this.feedback.confirm({
      title: '¿Seguro?',
      message: 'Esto no se puede deshacer y nadie de tu familia podrá volver a entrar.',
      confirmLabel: 'Sí, borrar todo',
    });
    if (!second) return;

    this.saving.set(true);
    const done = await this.feedback.run(() => this.api.deleteEvent(), 'Tu celebración se borró');
    this.saving.set(false);
    if (done) {
      this.push.forget();
      clearInviteCode();
      this.auth.logout();
    }
  }

  openNewFamily(): void {
    this.newName.set('');
    this.newPeople.set('');
    this.creating.set(true);
  }

  async createFamily(): Promise<void> {
    const kid = /\((peque|niñ[oa]|menor)\)/gi;
    const members = this.newPeople()
      .split(/[\n,]/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({
        fullName: line.replace(kid, '').trim(),
        isAdult: !new RegExp(kid.source, 'i').test(line),
      }))
      .filter((m) => m.fullName);

    if (members.length === 0) {
      this.feedback.error(null, 'Escribe al menos el nombre de una persona');
      return;
    }

    const done = await this.change(
      () => this.api.createFamily({ name: this.newName().trim(), members }),
      'Familia agregada',
    );
    if (done) this.creating.set(false);
  }

  /** Ordena el plan considerando que lo de la madrugada va al final de la noche. */
  private nightOrder(time: string): number {
    const [hour, minute] = time.split(':').map(Number);
    return ((hour < 6 ? hour + 24 : hour) || 0) * 60 + (minute || 0);
  }

  private async change(action: () => Promise<unknown>, message?: string): Promise<boolean> {
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await action();
      this.families.set(await this.api.getFamilies());
    }, message);
    this.saving.set(false);
    return done;
  }

  private setEvent(event: EventConfig): void {
    this.event.set(event);
    const placeholder = /^agrega aqu[ií]/i;
    this.form.set({
      title: event.title,
      dateTime: toLocalInput(event.eventDate),
      locationName: event.locationName,
      locationAddress: placeholder.test(event.locationAddress) ? '' : event.locationAddress,
      mapsUrl: realLink(event.mapsUrl),
      wazeUrl: realLink(event.wazeUrl),
      giftBudget: event.giftBudget,
      pinMode: event.pinMode,
      sharedPin: event.sharedPin ?? '',
      itinerary: event.itinerary.map((slot) => ({ ...slot })),
    });
  }
}
