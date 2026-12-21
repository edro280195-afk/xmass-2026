import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import {
  cleanName,
  errorMessage,
  eventDateLabels,
  firstName,
  formatMoney,
  joinNames,
} from '../../core/format';
import { getInviteCode } from '../../core/invite';
import { EventConfig, RelativeReveal, SecretSantaPerson, SecretSantaResponse, WishlistResponse } from '../../core/models';
import { takeSharedText } from '../../core/shared-content';
import { shareText, whatsappUrl } from '../../core/share-text';
import { TenantStateService } from '../../core/tenant-state.service';
import { GiftBoxComponent } from '../../shared/gift-box.component';
import { IconComponent } from '../../shared/icon.component';
import { SheetComponent } from '../../shared/sheet.component';
import { GiftTagComponent } from './gift-tag.component';
import { SantaHomeComponent } from './santa-home.component';
import { SantaProgressComponent } from './santa-progress.component';
import { SantaHouse, SantaPlayer } from './santa.types';
import { WishListComponent } from './wish-list.component';
import { WishShowcaseComponent } from './wish-showcase.component';

/** En qué momento del intercambio está la persona que mira la pantalla. */
type Stage = 'join' | 'waiting' | 'sealed' | 'known' | 'left-out';

/** Con menos gente se sabría quién le regala a quién. */
const MIN_PLAYERS = 3;

interface RelativeResult extends RelativeReveal {
  who: string;
}

@Component({
  selector: 'app-secret-santa',
  imports: [
    RouterLink,
    GiftBoxComponent,
    GiftTagComponent,
    IconComponent,
    SantaHomeComponent,
    SantaProgressComponent,
    SheetComponent,
    WishListComponent,
    WishShowcaseComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (loadError()) {
        <h1 class="title">Amigo secreto</h1>
        <p class="lede mt-3">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-6 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!data()) {
        <div class="space-y-4" aria-label="Cargando">
          <div class="skeleton h-12 w-3/4"></div>
          <div class="skeleton h-10"></div>
          <div class="skeleton mx-auto h-48 w-52"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (data(); as d) {
        <h1 class="title rise text-center">Amigo secreto</h1>
        <p class="lede rise mx-auto mt-2 max-w-sm text-center" style="--i: 1">
          Cada quien le regala a una persona, y nadie sabe quién le regala a quién.
        </p>

        <ol class="rise mt-7 grid grid-cols-3" style="--i: 2" aria-label="Pasos del intercambio">
          @for (step of steps; track step; let i = $index) {
            <li class="relative flex flex-col items-center gap-2" [attr.aria-current]="i === currentStep() ? 'step' : null">
              @if (i > 0) {
                <span
                  class="absolute top-4 right-1/2 h-0.5 w-full"
                  [class]="i <= currentStep() ? 'bg-glacier-300' : 'bg-glacier-200/20'"
                  aria-hidden="true"
                ></span>
              }
              <span
                class="relative grid h-8 w-8 place-items-center rounded-full text-sm font-bold"
                [class]="
                  i < currentStep()
                    ? 'bg-glacier-300 text-night-900'
                    : i === currentStep()
                      ? 'bg-snow text-night-900 ring-4 ring-glacier-300/35'
                      : 'bg-night-800 text-frost ring-1 ring-glacier-200/30'
                "
              >
                @if (i < currentStep()) {
                  <app-icon name="check" size="h-4 w-4" />
                } @else {
                  {{ i + 1 }}
                }
              </span>
              <span class="text-sm font-bold" [class]="i === currentStep() ? 'text-snow' : 'text-frost'">{{ step }}</span>
            </li>
          }
        </ol>

        <div class="mt-6 text-center">
          @switch (stage()) {
            @case ('join') {
              <app-gift-box class="animate-float mx-auto h-44 w-52" />
              <h2 class="font-display mt-3 text-3xl font-bold">¿Le entras?</h2>
              <button type="button" class="btn btn-primary mt-4 w-full" [disabled]="saving()" (click)="setMine(true)">
                Sí, confirmo que juego
              </button>
            }

            @case ('waiting') {
              <app-gift-box class="animate-float mx-auto h-44 w-52" />
              <h2 class="font-display mt-3 text-3xl font-bold">Tu lugar está apartado</h2>
              <p class="lede mx-auto mt-2 max-w-sm">
                Cuando se haga el sorteo, aquí vas a descubrir a quién le regalas.
              </p>
              <button type="button" class="link mt-1" [disabled]="saving()" (click)="setMine(false)">
                Mejor no juego
              </button>
            }

            @case ('sealed') {
              <h2 class="font-display text-3xl font-bold">Ya salió tu nombre</h2>
              <p class="lede mx-auto mt-2 max-w-sm">Fíjate que nadie esté viendo tu pantalla.</p>
              <button
                type="button"
                class="mx-auto mt-4 block h-60 w-72"
                aria-label="Abrir mi regalo"
                [disabled]="opening()"
                (click)="reveal()"
              >
                <app-gift-box class="h-full w-full" [class.animate-float]="!opening()" [open]="opening()" />
              </button>
              <button type="button" class="btn btn-primary mt-5 w-full" [disabled]="opening()" (click)="reveal()">
                {{ opening() ? 'Abriendo...' : 'Abrir mi regalo' }}
              </button>
            }

            @case ('known') {
              @if (d.myAssignment; as match) {
                @if (visible()) {
                  <app-gift-tag
                    class="rise"
                    label="Le regalas a"
                    [name]="name(match.receiver.fullName)"
                    [family]="match.receiver.familyAlias"
                    [emblem]="match.receiver.familyEmoji"
                    [color]="match.receiver.familyColor"
                    [footer]="giftFooter()"
                  />
                  <h3 class="font-display rise mt-10 text-3xl font-bold" style="--i: 2">Lo que le gustaría</h3>
                  @if (match.receiverWishlist.length > 0) {
                    <p class="meta mt-1">
                      {{ match.receiverWishlist.length === 1 ? '1 idea' : match.receiverWishlist.length + ' ideas' }}
                      para atinarle
                    </p>
                  }
                  <app-wish-showcase
                    class="mt-5"
                    [items]="match.receiverWishlist"
                    emptyText="Todavía no anota ideas. Pregunta con disimulo."
                  />
                  <button type="button" class="btn btn-secondary mt-4 w-full" (click)="visible.set(false)">
                    Ocultar
                  </button>
                } @else {
                  <app-gift-box class="mx-auto h-48 w-56" />
                  <p class="lede mt-3">Tu amigo secreto está guardado bajo llave.</p>
                  <button type="button" class="btn btn-primary mt-4 w-full" (click)="visible.set(true)">
                    Ver a quién le regalo
                  </button>
                }
              }
            }

            @case ('left-out') {
              <app-gift-box class="mx-auto h-44 w-52" />
              <h2 class="font-display mt-3 text-3xl font-bold">El sorteo ya se hizo</h2>
              <p class="lede mx-auto mt-2 max-w-sm">
                No alcanzaste a confirmar. Pídele a quien organiza que lo repita si todavía quieres jugar.
              </p>
            }
          }
        </div>

        @if (!d.locked) {
          <dl class="mt-7 grid grid-cols-2 divide-x divide-glacier-200/15 border-y border-glacier-200/15 py-4 text-center">
            <div class="px-2">
              <dt class="meta">Regalo de hasta</dt>
              <dd class="font-display mt-1 text-2xl font-bold">{{ money(d.budget) }}</dd>
            </div>
            <div class="px-2">
              <dt class="meta">Se entrega el</dt>
              <dd class="font-display mt-1 text-2xl font-bold">{{ giftDay() }}</dd>
            </div>
          </dl>

          <p class="mt-5 flex gap-3 rounded-2xl border border-glow/40 bg-glow/10 p-4 text-[0.9375rem] leading-relaxed">
            <app-icon name="clock" class="mt-0.5 shrink-0 text-glow" />
            <span>
              <strong class="text-snow">Solo entran al sorteo quienes confirmen.</strong>
              Quien no haya confirmado cuando se haga, se queda fuera.
            </span>
          </p>
        }

        @if (relatives().length > 0) {
          <app-santa-home
            [people]="relatives()"
            [myId]="myId()"
            [locked]="d.locked"
            [busy]="saving()"
            [busyIds]="togglingIds()"
            [addPerson]="addRelative"
            (playToggled)="togglePlaying($event)"
            (allConfirmed)="confirmHome()"
            (openList)="openPerson($event)"
            (seeFor)="seeFor($event)"
          />
        }

        @if (!d.locked) {
          <app-santa-progress [houses]="houses()" (openList)="openPerson($event)" />
        }

        <section class="section" aria-labelledby="wish-title">
          <h2 id="wish-title" class="heading">Mi lista de regalos</h2>
          <p class="lede mt-1.5 mb-4">
            Para que le atinen contigo. Pon todo lo que quieras: ideas, enlaces de tiendas o fotos.
          </p>
          <app-wish-list
            [items]="d.myWishlist"
            [memberId]="myId()"
            [editable]="true"
            [sharedText]="sharedText"
            emptyText="Tu lista está vacía. Agrega la primera idea."
            (changed)="reload()"
          />
        </section>

        @if (d.locked) {
          <app-santa-progress [houses]="houses()" [locked]="true" (openList)="openPerson($event)" />
        }

        @if (auth.isAdmin()) {
          <section class="section" aria-labelledby="draw-title">
            <h2 id="draw-title" class="heading">Solo para quien organiza</h2>
            @if (!d.locked) {
              @if (d.others.length > 0) {
                <p class="lede mt-1.5">Antes de sortear, avísales a los que faltan.</p>
                <a class="btn btn-secondary mt-3 w-full" [href]="reminderUrl()" target="_blank" rel="noopener">
                  <app-icon name="chat" />
                  Recordarles por WhatsApp
                </a>
                <button type="button" class="link mt-1 w-full justify-center" (click)="shareReminder()">
                  Mandar el recordatorio por otra app
                </button>
              } @else {
                <p class="lede mt-1.5">Ya confirmaron todos. Puedes sortear cuando quieras.</p>
              }
              <button
                type="button"
                class="btn btn-light mt-4 w-full"
                [disabled]="saving() || d.participants.length < minPlayers"
                (click)="runDraw()"
              >
                <app-icon name="dice" />
                Hacer el sorteo con {{ d.participants.length }}
              </button>
              @if (d.participants.length < minPlayers) {
                <p class="meta mt-2">Se necesitan al menos {{ minPlayers }} personas confirmadas.</p>
              } @else {
                <p class="meta mt-2">Nadie saca a alguien de su propia casa, si se puede evitar.</p>
              }
              <a routerLink="/admin" [queryParams]="{ tab: 'fiesta' }" class="link mt-1">Cambiar el monto del regalo</a>
            } @else {
              @if (notOpened().length > 0) {
                <p class="lede mt-1.5">Todavía no ven a quién le regalan: {{ notOpenedNames() }}.</p>
                <a class="btn btn-secondary mt-3 w-full" [href]="reminderUrl()" target="_blank" rel="noopener">
                  <app-icon name="chat" />
                  Avisarles por WhatsApp
                </a>
                <button type="button" class="link mt-1 w-full justify-center" (click)="shareReminder()">
                  Mandar el aviso por otra app
                </button>
              } @else {
                <p class="lede mt-1.5">Ya todos vieron a quién le regalan.</p>
              }
              <p class="meta mt-5">Si alguien faltó, puedes borrar el sorteo y volver a hacerlo.</p>
              <button type="button" class="btn btn-secondary mt-3 w-full" [disabled]="saving()" (click)="resetDraw()">
                Borrar el sorteo
              </button>
            }
          </section>
        }
      }
    </div>

    @if (person(); as p) {
      <app-sheet [title]="'Lo que quiere ' + shortName(p.fullName)" (closed)="person.set(null)">
        @if (personList(); as list) {
          @if (list.canEdit) {
            <app-wish-list
              [items]="list.items"
              [memberId]="list.memberId"
              [editable]="true"
              [collapsed]="true"
              emptyText="Todavía no hay nada en su lista."
              (changed)="reloadPerson()"
            />
          } @else {
            <app-wish-showcase [items]="list.items" emptyText="Todavía no hay nada en su lista." />
          }
          @if (p.canManage && !data()?.locked) {
            <button
              type="button"
              class="btn mt-5 w-full"
              [class]="isPlaying(p.id) ? 'btn-secondary' : 'btn-primary'"
              [disabled]="saving()"
              (click)="togglePlaying(p)"
            >
              {{ isPlaying(p.id) ? 'Quitar del sorteo' : 'Confirmar que sí juega' }}
            </button>
          }
        } @else {
          <div class="space-y-3" aria-label="Cargando">
            <div class="skeleton h-20"></div>
            <div class="skeleton h-20"></div>
          </div>
        }
      </app-sheet>
    }

    @if (relative(); as r) {
      <app-sheet [title]="'Para contarle a ' + r.who" (closed)="relative.set(null)">
        <app-gift-tag
          [label]="r.who + ' le regala a'"
          [name]="name(r.receiver.fullName)"
          [family]="r.receiver.familyAlias"
          [emblem]="r.receiver.familyEmoji"
          [color]="r.receiver.familyColor"
          [footer]="giftFooter()"
        />
        <h3 class="font-display mt-7 mb-4 text-2xl font-bold">Lo que le gustaría</h3>
        <app-wish-showcase [items]="r.receiverWishlist" emptyText="Todavía no anota ideas." />
        <button type="button" class="btn btn-primary mt-5 w-full" (click)="relative.set(null)">
          Listo, cerrar
        </button>
      </app-sheet>
    }
  `,
})
export class SecretSantaComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly money = formatMoney;
  readonly name = cleanName;
  readonly shortName = firstName;
  readonly minPlayers = MIN_PLAYERS;
  readonly steps = ['Confirmar', 'Sorteo', 'Regalar'];
  /** Un enlace compartido desde otra app (Mercado Libre, Amazon...). */
  readonly sharedText = takeSharedText();

  readonly data = signal<SecretSantaResponse | null>(null);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly togglingIds = signal<ReadonlySet<string>>(new Set());
  readonly opening = signal(false);
  /** El nombre empieza oculto por si alguien más está mirando. */
  readonly visible = signal(false);
  readonly person = signal<SecretSantaPerson | null>(null);
  readonly personList = signal<WishlistResponse | null>(null);
  readonly relative = signal<RelativeResult | null>(null);

  readonly myId = computed(() => this.auth.member()?.id ?? '');

  readonly stage = computed<Stage>(() => {
    const d = this.data();
    if (!d?.locked) return d?.myOptIn ? 'waiting' : 'join';
    if (!d.myAssignment) return 'left-out';
    return d.myAssignment.revealed ? 'known' : 'sealed';
  });

  readonly currentStep = computed(() => {
    const d = this.data();
    if (d?.locked) return 2;
    return d?.myOptIn ? 1 : 0;
  });

  private readonly everyone = computed<SantaPlayer[]>(() => {
    const d = this.data();
    if (!d) return [];
    return [
      ...d.participants.map((p) => ({ ...p, playing: true })),
      ...d.others.map((p) => ({ ...p, playing: false })),
    ].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
  });

  /** Los de mi casa. Después del sorteo, solo aquellos a quienes puedo ayudar. */
  readonly relatives = computed(() => {
    const me = this.myId();
    const home = this.everyone().filter((p) => p.sameHome);
    if (this.data()?.locked) return home.filter((p) => p.playing && p.id !== me);
    return home.sort((a, b) => Number(b.id === me) - Number(a.id === me));
  });

  /** Todos agrupados por casa, con la mía primero. */
  readonly houses = computed<SantaHouse[]>(() => {
    const locked = this.data()?.locked ?? false;
    const houses = new Map<string, SantaHouse>();
    for (const person of this.everyone()) {
      if (locked && !person.playing) continue;
      const house = houses.get(person.familyGroupId) ?? {
        id: person.familyGroupId,
        alias: person.familyAlias,
        emblem: person.familyEmoji,
        color: person.familyColor,
        mine: person.sameHome,
        people: [],
      };
      house.people.push(person);
      houses.set(house.id, house);
    }
    return [...houses.values()].sort(
      (a, b) => Number(b.mine) - Number(a.mine) || a.alias.localeCompare(b.alias, 'es'),
    );
  });

  readonly notOpened = computed(() => (this.data()?.participants ?? []).filter((p) => !p.opened));
  readonly notOpenedNames = computed(() =>
    joinNames(this.notOpened().map((p) => firstName(p.fullName))),
  );

  readonly giftDay = computed(() => {
    const date = this.data()?.eventDate;
    return date ? eventDateLabels(date).weekdayAndDay : '';
  });

  readonly giftFooter = computed(
    () => `Regalo de hasta ${formatMoney(this.data()?.budget ?? 0)}, para el ${this.giftDay().toLowerCase()}`,
  );

  /** El mensaje para quienes faltan de confirmar o de abrir su regalo. */
  private readonly reminder = computed(() => {
    const d = this.data();
    if (!d) return '';
    const code = this.tenant.getCached<EventConfig>('event')?.inviteCode || getInviteCode();
    const link = `${window.location.origin}/intercambio${code ? `?invitacion=${code}` : ''}`;
    const waiting = (d.locked ? this.notOpened() : d.others).map((p) => firstName(p.fullName));

    const lines = d.locked
      ? [`Ya se hizo el sorteo del amigo secreto de ${d.title}.`]
      : [`Estamos armando el amigo secreto de ${d.title}.`, 'Solo entran al sorteo quienes confirmen.'];
    if (waiting.length > 0) {
      lines.push('', `${d.locked ? 'Faltan de ver a quién le regalan' : 'Faltan de confirmar'}: ${joinNames(waiting)}.`);
    }
    lines.push('', d.locked ? 'Entra aquí:' : 'Confirma aquí, por ti y por tu casa:', link);
    return lines.join('\n');
  });
  readonly reminderUrl = computed(() => whatsappUrl(this.reminder()));

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    const cached = this.tenant.getCached<SecretSantaResponse>('santa');
    if (cached) this.data.set(cached);
    try {
      await this.refresh();
    } catch (error) {
      if (!this.data()) {
        this.loadError.set(errorMessage(error, 'No se pudo cargar el intercambio.'));
      }
    }
  }

  isPlaying(memberId: string): boolean {
    return this.data()?.participants.some((p) => p.id === memberId) ?? false;
  }

  async reload(): Promise<void> {
    await this.feedback.run(() => this.refresh());
  }

  async openPerson(person: SecretSantaPerson): Promise<void> {
    this.personList.set(null);
    this.person.set(person);
    await this.reloadPerson();
  }

  async reloadPerson(): Promise<void> {
    const person = this.person();
    if (!person) return;
    const done = await this.feedback.run(async () => {
      const list = await this.api.getWishlist(person.id);
      // Si mientras tanto abrió a otra persona, esta respuesta ya no sirve.
      if (this.person()?.id === person.id) this.personList.set(list);
      await this.refresh();
    });
    if (!done) this.person.set(null);
  }

  async setMine(optIn: boolean): Promise<void> {
    await this.save(
      () => this.api.setSecretSantaParticipation(this.myId(), optIn),
      optIn ? 'Ya estás en el sorteo' : 'Saliste del sorteo',
    );
  }

  async togglePlaying(person: SecretSantaPerson): Promise<void> {
    if (this.togglingIds().has(person.id)) return;
    const optIn = !this.isPlaying(person.id);
    const who = firstName(person.fullName);
    const message =
      person.id === this.myId()
        ? optIn
          ? 'Ya estás en el sorteo'
          : 'Saliste del sorteo'
        : optIn
          ? `${who} ya está en el sorteo`
          : `${who} salió del sorteo`;

    this.setToggling(person.id, true);
    try {
      await this.feedback.run(async () => {
        await this.api.setSecretSantaParticipation(person.id, optIn);
        await this.refresh();
      }, message);
    } finally {
      this.setToggling(person.id, false);
    }
  }

  private setToggling(id: string, active: boolean): void {
    this.togglingIds.update((curr) => {
      const next = new Set(curr);
      if (active) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async confirmHome(): Promise<void> {
    const missing = this.relatives().filter((p) => !p.playing);
    await this.save(async () => {
      for (const person of missing) {
        await this.api.setSecretSantaParticipation(person.id, true);
      }
    }, 'Toda tu casa quedó confirmada');
  }

  /** Alguien de mi casa que no se había registrado: se agrega y entra de una vez. */
  readonly addRelative = async (fullName: string, isAdult: boolean): Promise<boolean> => {
    const familyId = this.relatives()[0]?.familyGroupId;
    if (!familyId) return false;
    return this.save(async () => {
      const created = await this.api.addMember(familyId, { fullName, isAdult });
      await this.api.setSecretSantaParticipation(created.id, true);
    }, `${firstName(fullName)} ya está en el sorteo`);
  };

  async seeFor(person: SecretSantaPerson): Promise<void> {
    const who = firstName(person.fullName);
    const accepted = await this.feedback.confirm({
      title: `Ver por ${who}`,
      message: `Vas a ver a quién le regala ${who}. Hazlo solo para ayudarle, y que quede entre ustedes.`,
      confirmLabel: 'Sí, ver',
    });
    if (!accepted) return;

    await this.save(async () => {
      this.relative.set({ who, ...(await this.api.revealSecretSantaFor(person.id)) });
    });
  }

  async shareReminder(): Promise<void> {
    const result = await shareText(this.reminder());
    if (result === 'copied') this.feedback.success('Copiamos el mensaje. Pégalo donde quieras.');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir el mensaje');
  }

  async reveal(): Promise<void> {
    if (this.opening()) return;
    this.opening.set(true);
    await this.feedback.run(async () => {
      await this.api.revealSecretSanta();
      // Deja que la tapa termine de volar antes de mostrar el nombre.
      await new Promise((resolve) => setTimeout(resolve, 1100));
      this.visible.set(true);
      await this.refresh();
    });
    this.opening.set(false);
  }

  async runDraw(): Promise<void> {
    const d = this.data();
    if (!d) return;
    const out = d.others.map((p) => firstName(p.fullName));
    const leftOut =
      out.length === 0
        ? 'Ya confirmaron todos.'
        : out.length > 5
          ? `Se quedan fuera ${out.length} personas que no han confirmado.`
          : `Se queda fuera quien no ha confirmado: ${joinNames(out)}.`;
    const accepted = await this.feedback.confirm({
      title: 'Hacer el sorteo',
      message: `Entran ${d.participants.length} personas. ${leftOut} Después ya nadie más puede entrar.`,
      confirmLabel: 'Sí, sortear',
    });
    if (!accepted) return;

    let note = '';
    const done = await this.save(async () => {
      note = (await this.api.runSecretSantaDraw()).note;
      this.visible.set(false);
    });
    if (done) this.feedback.success(note);
  }

  async resetDraw(): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Borrar el sorteo',
      message: 'Todos perderán a la persona que les tocó. Avísales antes de volver a sortear.',
      confirmLabel: 'Sí, borrarlo',
    });
    if (!accepted) return;

    await this.save(async () => {
      await this.api.resetSecretSantaDraw();
      this.visible.set(false);
    }, 'Sorteo borrado');
  }

  /** Hace un cambio, vuelve a leer todo y avisa. Responde si salió bien. */
  private async save(change: () => Promise<unknown>, message?: string): Promise<boolean> {
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await change();
      await this.refresh();
    }, message);
    this.saving.set(false);
    return done;
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.api.getSecretSanta());
  }
}
