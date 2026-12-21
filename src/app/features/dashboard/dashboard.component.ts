import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { TenantStateService } from '../../core/tenant-state.service';
import {
  cleanName,
  countdownLabel,
  daysUntil,
  errorMessage,
  eventDateLabels,
  firstName,
  formatMoney,
  joinNames,
  mediaUrl,
  placeInfo,
} from '../../core/format';
import {
  Activity,
  Announcement,
  EventConfig,
  ExpensesResponse,
  FamilyGroup,
  Photo,
  RsvpStatus,
  SecretSantaResponse,
  ShoppingItem,
} from '../../core/models';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { NotifyInviteComponent } from '../../shared/notify-invite.component';
import { SheetComponent } from '../../shared/sheet.component';
import { WinterSceneComponent } from '../../shared/winter-scene.component';

@Component({
  selector: 'app-dashboard',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    FamilyAvatarComponent,
    IconComponent,
    NotifyInviteComponent,
    SheetComponent,
    WinterSceneComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loadError()) {
      <div class="page text-center">
        <h1 class="title mt-16">No pudimos cargar la fiesta</h1>
        <p class="lede mt-3">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-7 w-full" (click)="load()">Intentar de nuevo</button>
      </div>
    } @else if (!event()) {
      <div aria-label="Cargando">
        <div class="skeleton h-80 !rounded-none"></div>
        <div class="mx-auto max-w-xl space-y-4 px-5 pt-6">
          <div class="skeleton h-14 w-2/3"></div>
          <div class="skeleton h-8 w-1/2"></div>
          <div class="skeleton h-56"></div>
        </div>
      </div>
    } @else if (event(); as ev) {
      <!-- Portada: la foto de la familia o, mientras no haya, la noche nevada -->
      <div class="relative h-[21rem] overflow-hidden sm:h-[26rem]">
        <div class="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_58%,transparent)]">
          @if (heroUrl(); as url) {
            <img [src]="url" alt="Foto de la familia" class="h-full w-full object-cover" />
            <div class="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-night-900/85 to-transparent"></div>
          } @else {
            <app-winter-scene class="mx-auto h-full max-w-xl pt-10 sm:[mask-image:linear-gradient(to_right,transparent,black_18%,black_82%,transparent)]" />
          }
        </div>
      </div>

      <div class="relative mx-auto -mt-12 max-w-xl px-5">
        <!-- Cuándo y dónde -->
        <section aria-label="Cuándo y dónde" class="rise">
          <p class="lede">Hola, {{ myFirstName() }}. {{ countdown() }}.</p>
          <h1 class="font-display mt-1 font-bold">
            <span class="block text-[3.6rem] leading-[0.98] tracking-tight">{{ date()!.weekdayAndDay }}</span>
            <span class="block text-[clamp(1.55rem,7.8vw,2rem)] leading-tight font-semibold text-glacier-200 italic">
              {{ date()!.month }}, <span class="whitespace-nowrap">{{ date()!.time }}</span>
            </span>
          </h1>

          <div class="mt-5 flex items-start gap-3">
            <app-icon name="pin" size="h-6 w-6" class="mt-0.5 text-glacier-300" />
            <div class="min-w-0">
              <p class="text-lg leading-snug font-bold">{{ place()!.name }}</p>
              @if (place()!.address) {
                <p class="meta">{{ place()!.address }}</p>
              } @else if (auth.isAdmin()) {
                <a routerLink="/admin" [queryParams]="{ tab: 'fiesta' }" class="link">Poner la dirección</a>
              } @else {
                <p class="meta">La dirección se avisa pronto.</p>
              }
            </div>
          </div>

          @if (place()!.mapsUrl || place()!.wazeUrl) {
            <div class="mt-4 flex gap-2.5">
              @if (place()!.mapsUrl; as maps) {
                <a class="btn btn-secondary flex-1" [href]="maps" target="_blank" rel="noopener">
                  <app-icon name="navigate" />
                  Cómo llegar
                </a>
              }
              @if (place()!.wazeUrl; as waze) {
                <a class="btn btn-secondary" [class.flex-1]="!place()!.mapsUrl" [href]="waze" target="_blank" rel="noopener">
                  Waze
                </a>
              }
            </div>
          }
        </section>

        <!-- Lo que te toca -->
        <section class="section rise" style="--i: 1" aria-labelledby="mine-title">
          <h2 id="mine-title" class="heading mb-3">Lo tuyo</h2>
          <div class="panel">
            <ul class="rows">
              @if (me(); as person) {
                @if (person.rsvpStatus === 'PENDING') {
                  <li class="py-5">
                    <p class="font-display text-2xl font-bold">¿Vas a ir?</p>
                    <div class="mt-3 flex gap-2.5">
                      <button type="button" class="btn btn-primary flex-1" [disabled]="saving()" (click)="answer('CONFIRMED')">
                        Sí voy
                      </button>
                      <button type="button" class="btn btn-secondary flex-1" [disabled]="saving()" (click)="answer('DECLINED')">
                        No puedo
                      </button>
                    </div>
                  </li>
                } @else {
                  <li class="row">
                    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full" [class]="person.rsvpStatus === 'CONFIRMED' ? 'bg-snow text-night-900' : 'bg-glacier-200/15 text-glacier-200'">
                      <app-icon [name]="person.rsvpStatus === 'CONFIRMED' ? 'check' : 'x'" />
                    </span>
                    <p class="flex-1 font-semibold">
                      {{ person.rsvpStatus === 'CONFIRMED' ? 'Confirmaste que vas' : 'Avisaste que no vas' }}
                    </p>
                    <button
                      type="button"
                      class="link"
                      [disabled]="saving()"
                      (click)="answer(person.rsvpStatus === 'CONFIRMED' ? 'DECLINED' : 'CONFIRMED')"
                    >
                      {{ person.rsvpStatus === 'CONFIRMED' ? 'No podré' : 'Sí voy' }}
                    </button>
                  </li>
                }
              }

              @if (pendingAtHome().length > 0) {
                <li>
                  <a routerLink="/reunion" class="row">
                    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                      <app-icon name="users" />
                    </span>
                    <p class="flex-1">Falta saber si va <strong>{{ pendingAtHomeNames() }}</strong></p>
                    <app-icon name="chevron" class="text-frost" />
                  </a>
                </li>
              }

              <li>
                <a routerLink="/compras" class="row">
                  <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                    <app-icon name="list" />
                  </span>
                  <p class="flex-1">
                    @if (myThings().length > 0) {
                      Te toca llevar <strong>{{ myThingsText() }}</strong>
                    } @else if (freeThings() > 0) {
                      Todavía no llevas nada
                      <span class="meta block">{{ freeThings() === 1 ? 'Queda 1 cosa sin dueño' : 'Hay ' + freeThings() + ' cosas sin dueño' }}</span>
                    } @else {
                      Por ahora no falta nada en la lista
                    }
                  </p>
                  <app-icon name="chevron" class="text-frost" />
                </a>
              </li>

              @if (santa(); as s) {
                <li>
                  @if (s.locked && s.myAssignment?.revealed) {
                    <div class="row">
                      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-berry-600 text-white">
                        <app-icon name="gift" />
                      </span>
                      <p class="flex-1">
                        Tu regalo es para
                        <strong>{{ showReceiver() ? receiverName() : '•••••' }}</strong>
                        <span class="meta block">Hasta {{ money(s.budget) }}</span>
                      </p>
                      <button type="button" class="link min-w-11 justify-center" (click)="showReceiver.set(!showReceiver())">
                        {{ showReceiver() ? 'Ocultar' : 'Ver' }}
                      </button>
                    </div>
                  } @else {
                    <a routerLink="/intercambio" class="row">
                      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                        <app-icon name="gift" />
                      </span>
                      <p class="flex-1">
                        @if (s.locked && s.myAssignment) {
                          <strong>Ya salió el sorteo.</strong> Abre tu regalo secreto
                        } @else if (s.locked) {
                          El amigo secreto ya se sorteó
                        } @else if (s.myOptIn) {
                          Estás en el amigo secreto
                          <span class="meta block">{{ s.myWishlist.length === 0 ? 'Anota qué te gustaría recibir' : 'Falta que se haga el sorteo' }}</span>
                        } @else {
                          ¿Le entras al amigo secreto?
                          <span class="meta block">Regalo de hasta {{ money(s.budget) }}</span>
                        }
                      </p>
                      <app-icon name="chevron" class="text-frost" />
                    </a>
                  }
                </li>
              }

              @if (moneyText()) {
                <li>
                  <a routerLink="/gastos" class="row">
                    <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                      <app-icon name="wallet" />
                    </span>
                    <p class="flex-1">{{ moneyText() }}</p>
                    <app-icon name="chevron" class="text-frost" />
                  </a>
                </li>
              }
            </ul>
          </div>
        </section>

        <app-notify-invite class="section" />

        <!-- Quién va -->
        <section class="section" aria-labelledby="who-title">
          <div class="section-head">
            <h2 id="who-title" class="heading">Quién va</h2>
            <a routerLink="/reunion" class="link">Ver la noche</a>
          </div>
          <p class="lede">{{ attendanceText() }}</p>

          <ul class="rows mt-3">
            @for (family of familyAttendance(); track family.id) {
              <li class="row">
                <app-family-avatar [emblem]="family.avatarEmoji" [color]="family.accentColor" />
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold">{{ family.alias }}</p>
                  <p class="meta">{{ family.detail }}</p>
                </div>
              </li>
            }
          </ul>

          <a routerLink="/invitacion" class="btn btn-secondary mt-3 w-full">
            <app-icon name="share" />
            Invitar a la familia
          </a>
        </section>

        <!-- Avisos -->
        <section class="section" aria-labelledby="news-title">
          <div class="section-head">
            <h2 id="news-title" class="heading">Avisos</h2>
            <button type="button" class="link" (click)="composing.set(true)">
              <app-icon name="plus" />
              Escribir
            </button>
          </div>
          <ul class="rows mt-2">
            @for (note of announcements(); track note.id) {
              <li class="py-4">
                <div class="flex items-start gap-2">
                  <h3 class="flex-1 text-lg leading-snug font-bold">{{ note.title }}</h3>
                  @if (auth.isAdmin() || note.authorMemberId === auth.member()?.id) {
                    <button
                      type="button"
                      class="icon-btn -mt-1 -mr-1.5"
                      [attr.aria-label]="'Borrar el aviso ' + note.title"
                      (click)="removeAnnouncement(note)"
                    >
                      <app-icon name="trash" />
                    </button>
                  }
                </div>
                <p class="lede mt-1 whitespace-pre-line">{{ note.body }}</p>
                <p class="meta mt-2">{{ authorName(note) }}, {{ note.createdAt | date: "d 'de' MMMM" }}</p>
              </li>
            } @empty {
              <li class="meta py-4">Aquí aparecen los recados para toda la familia.</li>
            }
          </ul>
        </section>

        <!-- Fotos -->
        <section class="section" aria-labelledby="photos-title">
          <div class="section-head">
            <h2 id="photos-title" class="heading">Fotos</h2>
            @if (latestPhotos().length > 0) {
              <a routerLink="/fotos" class="link">Ver álbum</a>
            }
          </div>
          @if (latestPhotos().length > 0) {
            <a routerLink="/fotos" class="grid grid-cols-3 gap-2" aria-label="Abrir el álbum de fotos">
              @for (photo of latestPhotos(); track photo.id) {
                <span class="relative block aspect-square overflow-hidden rounded-2xl bg-glacier-200/10">
                  <img [src]="media(photo.thumbPath)" alt="" loading="lazy" class="h-full w-full object-cover" />
                  @if (photo.mediaType === 'video') {
                    <span class="absolute right-1.5 bottom-1.5 grid h-6 w-6 place-items-center rounded-full bg-night-950/80 text-snow">
                      <app-icon name="play" [filled]="true" size="h-3 w-3" />
                    </span>
                  }
                </span>
              }
            </a>
          } @else {
            <p class="meta mb-3">El álbum está vacío. Estrénalo con una foto de la Navidad pasada.</p>
            <a routerLink="/fotos" class="btn btn-secondary w-full">
              <app-icon name="camera" />
              Subir la primera foto
            </a>
          }
        </section>
      </div>
    }

    @if (composing()) {
      <app-sheet title="Aviso para todos" (closed)="composing.set(false)">
        <form (ngSubmit)="publish()">
          <label class="field-label" for="note-title">Título</label>
          <input id="note-title" name="title" class="field" maxlength="80" placeholder="Traigan una silla extra" [ngModel]="noteTitle()" (ngModelChange)="noteTitle.set($event)" />
          <label class="field-label mt-4" for="note-body">Mensaje</label>
          <textarea id="note-body" name="body" class="field" rows="4" maxlength="500" [ngModel]="noteBody()" (ngModelChange)="noteBody.set($event)"></textarea>
          <button type="submit" class="btn btn-primary mt-5 w-full" [disabled]="saving() || !noteTitle().trim() || !noteBody().trim()">
            Publicar
          </button>
        </form>
      </app-sheet>
    }
  `,
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly tenant = inject(TenantStateService);

  readonly event = signal<EventConfig | null>(null);
  readonly families = signal<FamilyGroup[]>([]);
  readonly shopping = signal<ShoppingItem[]>([]);
  readonly activities = signal<Activity[]>([]);
  readonly santa = signal<SecretSantaResponse | null>(null);
  readonly expenses = signal<ExpensesResponse | null>(null);
  readonly announcements = signal<Announcement[]>([]);
  readonly photos = signal<Photo[]>([]);

  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly showReceiver = signal(false);
  readonly composing = signal(false);
  readonly noteTitle = signal('');
  readonly noteBody = signal('');

  readonly money = formatMoney;
  readonly media = mediaUrl;

  readonly date = computed(() => {
    const ev = this.event();
    return ev ? eventDateLabels(ev.eventDate) : null;
  });
  readonly countdown = computed(() => {
    const ev = this.event();
    return ev ? countdownLabel(daysUntil(ev.eventDate)) : '';
  });
  readonly place = computed(() => {
    const ev = this.event();
    return ev ? placeInfo(ev) : null;
  });
  readonly heroUrl = computed(() => {
    const path = this.event()?.heroPhotoPath;
    return path ? mediaUrl(path) : null;
  });

  readonly myFirstName = computed(() => firstName(this.auth.member()?.fullName));

  private readonly myFamily = computed(
    () => this.families().find((f) => f.id === this.auth.family()?.id) ?? null,
  );
  readonly me = computed(
    () => this.myFamily()?.members.find((m) => m.id === this.auth.member()?.id) ?? null,
  );
  readonly pendingAtHome = computed(() =>
    (this.myFamily()?.members ?? []).filter(
      (m) => m.rsvpStatus === 'PENDING' && m.id !== this.auth.member()?.id,
    ),
  );
  readonly pendingAtHomeNames = computed(() =>
    joinNames(this.pendingAtHome().map((m) => firstName(m.fullName))),
  );

  /** Lo que llevo yo o mi casa, juntando la lista de compras y los juegos. */
  readonly myThings = computed(() => {
    const memberId = this.auth.member()?.id;
    const familyId = this.auth.family()?.id;
    const isMine = (assignedMember: string | null, assignedFamily: string | null) =>
      assignedMember === memberId || (!assignedMember && assignedFamily === familyId);

    const fromList = this.shopping()
      .filter((i) => i.status === 'CLAIMED' && isMine(i.claimedByMemberId, i.claimedByFamilyId))
      .map((i) => i.title);
    const fromGames = this.activities()
      .flatMap((a) => a.requirements)
      .filter((r) => r.status === 'CLAIMED' && isMine(r.assignedMemberId, r.assignedFamilyId))
      .map((r) => r.itemName);

    return [...fromList, ...fromGames];
  });

  readonly myThingsText = computed(() => {
    const things = this.myThings().map((t) => t.charAt(0).toLowerCase() + t.slice(1));
    if (things.length <= 3) return joinNames(things);
    return `${things.slice(0, 2).join(', ')} y ${things.length - 2} cosas más`;
  });

  readonly freeThings = computed(
    () =>
      this.shopping().filter((i) => i.status === 'PENDING').length +
      this.activities()
        .flatMap((a) => a.requirements)
        .filter((r) => r.status === 'PENDING').length,
  );

  readonly receiverName = computed(() => cleanName(this.santa()?.myAssignment?.receiver.fullName));

  readonly moneyText = computed(() => {
    const familyId = this.auth.family()?.id;
    const settlements = this.expenses()?.summary.settlements ?? [];
    const owes = settlements.filter((s) => s.fromFamilyId === familyId);
    const receives = settlements.filter((s) => s.toFamilyId === familyId);
    const total = (list: typeof settlements) => list.reduce((sum, s) => sum + s.amount, 0);

    if (owes.length === 1) {
      return `Tu casa le debe ${formatMoney(owes[0].amount)} a ${owes[0].toFamilyAlias}`;
    }
    if (owes.length > 1) return `A tu casa le toca poner ${formatMoney(total(owes))}`;
    if (receives.length > 0) return `A tu casa le deben ${formatMoney(total(receives))}`;
    return '';
  });

  readonly attendanceText = computed(() => {
    const everyone = this.families().flatMap((f) => f.members);
    const going = everyone.filter((m) => m.rsvpStatus === 'CONFIRMED').length;
    const waiting = everyone.filter((m) => m.rsvpStatus === 'PENDING').length;

    const goingText =
      going === 0
        ? 'Todavía nadie confirma'
        : going === 1
          ? 'Ya confirmó 1 persona'
          : `Ya confirmaron ${going} personas`;
    if (waiting === 0) return `${goingText}.`;
    return `${goingText} y ${waiting === 1 ? 'falta 1' : `faltan ${waiting}`} por contestar.`;
  });

  readonly familyAttendance = computed(() =>
    this.families().map((family) => {
      const going = family.members.filter((m) => m.rsvpStatus === 'CONFIRMED');
      const waiting = family.members.filter((m) => m.rsvpStatus === 'PENDING');
      let detail: string;

      if (going.length > 0) {
        const names = joinNames(going.map((m) => firstName(m.fullName)));
        detail = `${going.length === 1 ? 'Va' : 'Van'} ${names}`;
      } else if (waiting.length > 0) {
        detail = 'Todavía no contestan';
      } else {
        detail = 'Esta vez no van';
      }
      return { ...family, detail };
    }),
  );

  readonly latestPhotos = computed(() => this.photos().slice(0, 3));

  authorName(note: Announcement): string {
    return cleanName(note.authorName) || 'La familia';
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');

    // Muestra al instante los datos en caché del tenant actual (0 ms) y actualiza en segundo plano.
    const cachedEvent = this.tenant.getCached<EventConfig>('event');
    const cachedFamilies = this.tenant.getCached<FamilyGroup[]>('families');
    const cachedShopping = this.tenant.getCached<ShoppingItem[]>('shopping');
    const cachedActivities = this.tenant.getCached<Activity[]>('activities');
    const cachedSanta = this.tenant.getCached<SecretSantaResponse>('santa');
    const cachedExpenses = this.tenant.getCached<ExpensesResponse>('expenses');
    const cachedAnnouncements = this.tenant.getCached<Announcement[]>('announcements');
    const cachedPhotos = this.tenant.getCached<Photo[]>('photos');

    if (cachedFamilies) this.families.set(cachedFamilies);
    if (cachedEvent) this.event.set(cachedEvent);
    if (cachedShopping) this.shopping.set(cachedShopping);
    if (cachedActivities) this.activities.set(cachedActivities);
    if (cachedSanta) this.santa.set(cachedSanta);
    if (cachedExpenses) this.expenses.set(cachedExpenses);
    if (cachedAnnouncements) this.announcements.set(cachedAnnouncements);
    if (cachedPhotos) this.photos.set(cachedPhotos);

    try {
      const [event, families] = await Promise.all([
        this.api.getEvent(),
        this.tenant.fetch('families', () => this.api.getFamilies()),
      ]);
      this.families.set(families);
      this.event.set(event);
    } catch (error) {
      if (!this.event()) {
        this.loadError.set(errorMessage(error, 'Intenta de nuevo en un momento.'));
      }
      return;
    }

    // Lo demás llega en paralelo y actualiza la caché aislada de este tenant.
    const [shopping, activities, santa, expenses, announcements, photos] = await Promise.allSettled([
      this.tenant.fetch('shopping', () => this.api.getShopping()),
      this.tenant.fetch('activities', () => this.api.getActivities()),
      this.tenant.fetch('santa', () => this.api.getSecretSanta()),
      this.tenant.fetch('expenses', () => this.api.getExpenses()),
      this.tenant.fetch('announcements', () => this.api.getAnnouncements()),
      this.api.getPhotos(),
    ]);
    if (shopping.status === 'fulfilled') this.shopping.set(shopping.value);
    if (activities.status === 'fulfilled') this.activities.set(activities.value);
    if (santa.status === 'fulfilled') this.santa.set(santa.value);
    if (expenses.status === 'fulfilled') this.expenses.set(expenses.value);
    if (announcements.status === 'fulfilled') this.announcements.set(announcements.value);
    if (photos.status === 'fulfilled') this.photos.set(photos.value);
  }

  async answer(status: RsvpStatus): Promise<void> {
    const memberId = this.auth.member()?.id;
    if (!memberId) return;

    this.saving.set(true);
    await this.feedback.run(
      async () => {
        await this.api.updateMember(memberId, { rsvpStatus: status });
        this.auth.updateMemberLocally({ rsvpStatus: status });
        this.families.set(await this.api.getFamilies());
      },
      status === 'CONFIRMED' ? 'Qué gusto, te esperamos' : 'Anotado. Te vamos a extrañar',
    );
    this.saving.set(false);
  }

  async publish(): Promise<void> {
    this.saving.set(true);
    const published = await this.feedback.run(async () => {
      await this.api.createAnnouncement({
        title: this.noteTitle().trim(),
        body: this.noteBody().trim(),
      });
      this.announcements.set(await this.api.getAnnouncements());
    }, 'Aviso publicado');
    this.saving.set(false);

    if (published) {
      this.noteTitle.set('');
      this.noteBody.set('');
      this.composing.set(false);
    }
  }

  async removeAnnouncement(note: Announcement): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Borrar aviso',
      message: `"${note.title}" dejará de verse para toda la familia.`,
      confirmLabel: 'Sí, borrarlo',
    });
    if (!accepted) return;

    await this.feedback.run(async () => {
      await this.api.deleteAnnouncement(note.id);
      this.announcements.set(await this.api.getAnnouncements());
    }, 'Aviso borrado');
  }
}
