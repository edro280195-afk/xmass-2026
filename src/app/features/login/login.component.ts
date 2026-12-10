import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { cleanName, errorMessage, firstName } from '../../core/format';
import { getInviteCode, saveInviteCode } from '../../core/invite';
import { AliasSuggestion, LoginFamily, PinMode } from '../../core/models';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { FAMILY_EMBLEMS, FestiveIconComponent } from '../../shared/festive-icon.component';
import { FrostTrailComponent } from '../../shared/frost-trail.component';
import { IconComponent } from '../../shared/icon.component';
import { PinPadComponent } from '../../shared/pin-pad.component';
import { FAMILY_COLORS } from '../../shared/shell.component';
import { WinterSceneComponent } from '../../shared/winter-scene.component';

type View =
  | 'loading'
  | 'offline'
  | 'code'
  | 'families'
  | 'who'
  | 'pin'
  | 'register-name'
  | 'register-people'
  | 'register-pin';

interface NewPerson {
  id: number;
  name: string;
  isAdult: boolean;
}

type LoginMember = LoginFamily['members'][number];

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    RouterLink,
    FamilyAvatarComponent,
    FestiveIconComponent,
    FrostTrailComponent,
    IconComponent,
    PinPadComponent,
    WinterSceneComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col overflow-x-clip px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
    >
      <div class="flex min-h-11 items-center">
        @if (canGoBack()) {
          <button type="button" class="icon-btn -ml-3" aria-label="Regresar" (click)="back()">
            <app-icon name="back" size="h-6 w-6" />
          </button>
        }
      </div>

      <div class="relative flex flex-1 flex-col">
        <app-frost-trail />

        <div class="flex flex-1 flex-col" [class]="motion()">
          @switch (view()) {
            @case ('loading') {
              <div class="mt-6 space-y-4" aria-label="Cargando">
                <div class="skeleton h-12 w-3/4"></div>
                <div class="skeleton h-16"></div>
                <div class="skeleton h-16"></div>
                <div class="skeleton h-16"></div>
              </div>
            }

            @case ('offline') {
              <div class="my-auto text-center">
                <h1 class="title">No pudimos conectar</h1>
                <p class="lede mt-3">{{ error() }}</p>
                <button type="button" class="btn btn-primary mt-7 w-full" (click)="loadFamilies()">
                  Intentar de nuevo
                </button>
              </div>
            }

            @case ('code') {
              <app-winter-scene
                class="-mx-6 h-56 sm:mx-auto sm:w-full sm:max-w-sm [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_75%,transparent)]"
              />
              <h1 class="title mt-3">Entra con tu invitación</h1>
              <p class="lede mt-3">
                Abre el enlace que te mandaron por WhatsApp, o escribe aquí el código de la familia.
              </p>
              <form class="mt-6" (ngSubmit)="submitCode()">
                <label class="field-label" for="invite-code">Código de invitación</label>
                <input
                  id="invite-code"
                  name="code"
                  class="field font-display text-center !text-3xl font-bold tracking-[0.3em] uppercase"
                  maxlength="9"
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck="false"
                  [ngModel]="code()"
                  (ngModelChange)="code.set($event)"
                />
                <p class="mt-2 min-h-6 text-sm font-semibold text-berry-300" role="alert">
                  {{ error() }}
                </p>
                <button
                  type="submit"
                  class="btn btn-primary mt-2 w-full"
                  [disabled]="busy() || code().trim().length < 6"
                >
                  {{ busy() ? 'Revisando...' : 'Entrar' }}
                </button>
              </form>
              <a routerLink="/bienvenida" class="link mt-3 self-center">¿Qué es esto?</a>
            }

            @case ('families') {
              <h1 class="title mt-2">¿De qué casa eres?</h1>
              @if (families().length === 0) {
                <p class="lede mt-3">Todavía no hay familias registradas. Estrena la lista.</p>
              }
              <ul class="rows mt-4">
                @for (family of families(); track family.id) {
                  <li class="rise" [style.--i]="$index">
                    <button type="button" class="row w-full !py-4 text-left" (click)="chooseFamily(family)">
                      <app-family-avatar [emblem]="family.avatarEmoji" [color]="family.accentColor" />
                      <span class="min-w-0 flex-1">
                        <span class="block truncate text-lg font-bold">{{ family.alias }}</span>
                        <span class="meta block truncate">{{ family.name }}</span>
                      </span>
                      <app-icon name="chevron" class="text-frost" />
                    </button>
                  </li>
                }
              </ul>

              <div class="mt-auto pt-10">
                @if (families().length > 0) {
                  <p class="meta mb-3 text-center">¿Tu casa no aparece?</p>
                }
                <button
                  type="button"
                  class="btn w-full"
                  [class]="families().length === 0 ? 'btn-primary' : 'btn-secondary'"
                  (click)="startRegistration()"
                >
                  Registrar a mi familia
                </button>
              </div>
            }

            @case ('who') {
              @if (family(); as current) {
                <app-family-avatar
                  class="mt-2 self-start"
                  [emblem]="current.avatarEmoji"
                  [color]="current.accentColor"
                  size="lg"
                />
                <p class="meta mt-3">{{ current.alias }}</p>
                <h1 class="title mt-1">¿Quién eres?</h1>
                <ul class="mt-6 grid gap-3">
                  @for (person of current.members; track person.id) {
                    <li class="rise" [style.--i]="$index">
                      <button
                        type="button"
                        class="btn btn-secondary !min-h-14 w-full !justify-between text-lg"
                        (click)="chooseMember(person)"
                      >
                        {{ displayName(person.fullName) }}
                        <app-icon name="arrow" class="text-glacier-300" />
                      </button>
                    </li>
                  }
                </ul>
              }
            }

            @case ('pin') {
              @if (family(); as current) {
                <div class="flex flex-col items-center text-center">
                  <app-family-avatar [emblem]="current.avatarEmoji" [color]="current.accentColor" size="lg" />
                  <h1 class="title mt-4">Hola, {{ memberFirstName() }}</h1>
                  <p class="lede mt-2 max-w-xs">
                    @if (current.hasPin) {
                      Escribe el PIN de {{ pinMode() === 'GLOBAL' ? 'la familia' : 'tu casa' }}.
                    } @else if (pinMode() === 'GLOBAL') {
                      Pide el PIN a quien organiza.
                    } @else {
                      Eres quien estrena la casa. Inventa un PIN de 4 números y compártelo con los tuyos.
                    }
                  </p>
                </div>
                <app-pin-pad
                  class="mt-auto pt-6"
                  [pin]="pin()"
                  (pinChange)="onPinChange($event)"
                  [error]="error()"
                  [shaking]="shaking()"
                  [busy]="busy()"
                  (completed)="submitPin($event)"
                />
              }
            }

            @case ('register-name') {
              <p class="meta">Paso 1 de 3</p>
              <h1 class="title mt-1">Presenta a tu familia</h1>

              <label class="field-label mt-6" for="family-name">¿Cómo se apellidan?</label>
              <input
                id="family-name"
                class="field"
                maxlength="60"
                placeholder="Familia López Ruiz"
                [ngModel]="familyName()"
                (ngModelChange)="familyName.set($event)"
              />

              <label class="field-label mt-5" for="family-alias">Su apodo para esta Navidad</label>
              <input
                id="family-alias"
                class="field"
                maxlength="60"
                placeholder="Toca una idea o inventa el tuyo"
                [ngModel]="alias()"
                (ngModelChange)="alias.set($event)"
              />
              <div class="mt-2.5 flex flex-wrap gap-2">
                @for (idea of suggestions(); track idea.alias) {
                  <button
                    type="button"
                    class="chip"
                    [attr.aria-pressed]="alias() === idea.alias"
                    (click)="pickSuggestion(idea)"
                  >
                    {{ idea.alias }}
                  </button>
                }
                <button type="button" class="link px-2" (click)="loadSuggestions()">
                  <app-icon name="refresh" size="h-4 w-4" />
                  Otras ideas
                </button>
              </div>

              <div class="mt-6 flex items-center gap-4">
                <app-family-avatar [emblem]="emblem()" [color]="color()" size="lg" />
                <p class="lede">Elijan su escudo</p>
              </div>
              <div class="mt-3 grid grid-cols-4 gap-2">
                @for (option of emblems; track option.key) {
                  <button
                    type="button"
                    class="chip !h-14 !px-0"
                    [attr.aria-pressed]="emblem() === option.key"
                    [attr.aria-label]="option.label"
                    (click)="emblem.set(option.key)"
                  >
                    <app-festive-icon [name]="option.key" sizeClass="h-6 w-6" />
                  </button>
                }
              </div>
              <div class="mt-3 flex justify-between">
                @for (option of colors; track option) {
                  <button
                    type="button"
                    class="grid h-11 w-11 place-items-center rounded-full"
                    [attr.aria-pressed]="color() === option"
                    [attr.aria-label]="'Color ' + ($index + 1)"
                    (click)="color.set(option)"
                  >
                    <span
                      class="h-8 w-8 rounded-full"
                      [style.background]="option"
                      [class]="color() === option ? 'shadow-[0_0_0_3px_#071a3e,0_0_0_5px_#f4f9ff]' : ''"
                    ></span>
                  </button>
                }
              </div>

              <button
                type="button"
                class="btn btn-primary mt-8 w-full shrink-0"
                [disabled]="!familyName().trim() || !alias().trim()"
                (click)="go('register-people', 'next')"
              >
                Siguiente
              </button>
            }

            @case ('register-people') {
              <p class="meta">Paso 2 de 3</p>
              <h1 class="title mt-1">¿Quiénes son?</h1>
              <p class="lede mt-2">Anota a todos los de tu casa. La asistencia la confirman después.</p>

              <ul class="mt-5 space-y-5">
                @for (person of people(); track person.id; let i = $index) {
                  <li class="rise">
                    <div class="flex items-center gap-2">
                      <input
                        class="field"
                        maxlength="60"
                        [attr.aria-label]="'Nombre de la persona ' + (i + 1)"
                        [placeholder]="i === 0 ? 'Tu nombre' : 'Nombre'"
                        [ngModel]="person.name"
                        (ngModelChange)="updatePerson(person.id, { name: $event })"
                      />
                      @if (people().length > 1) {
                        <button
                          type="button"
                          class="icon-btn"
                          [attr.aria-label]="'Quitar a ' + (person.name || 'esta persona')"
                          (click)="removePerson(person.id)"
                        >
                          <app-icon name="x" />
                        </button>
                      }
                    </div>
                    <div class="segmented mt-2 max-w-56">
                      <button type="button" [attr.aria-pressed]="person.isAdult" (click)="updatePerson(person.id, { isAdult: true })">
                        Adulto
                      </button>
                      <button type="button" [attr.aria-pressed]="!person.isAdult" (click)="updatePerson(person.id, { isAdult: false })">
                        Peque
                      </button>
                    </div>
                  </li>
                }
              </ul>

              <button type="button" class="link mt-3 self-start" (click)="addPerson()">
                <app-icon name="plus" />
                Agregar otra persona
              </button>

              @if (namedPeople().length > 1) {
                <p class="field-label mt-5">¿Cuál eres tú?</p>
                <div class="flex flex-wrap gap-2">
                  @for (person of namedPeople(); track person.id) {
                    <button type="button" class="chip" [attr.aria-pressed]="meId() === person.id" (click)="meId.set(person.id)">
                      {{ person.name }}
                    </button>
                  }
                </div>
              }

              <div class="mt-auto pt-8">
                <button
                  type="button"
                  class="btn btn-primary w-full"
                  [disabled]="namedPeople().length === 0"
                  (click)="goToPinStep()"
                >
                  Siguiente
                </button>
              </div>
            }

            @case ('register-pin') {
              <p class="meta text-center">Paso 3 de 3</p>
              <h1 class="title mt-1 text-center">El PIN de tu casa</h1>
              <p class="lede mx-auto mt-2 max-w-xs text-center">
                4 números que recuerden fácil. Con él entra cada quien desde su celular.
              </p>
              <app-pin-pad class="mt-auto pt-6" [(pin)]="pin" [error]="error()" [busy]="busy()" />
              <button
                type="button"
                class="btn btn-primary mt-6 w-full"
                [disabled]="pin().length !== 4 || busy()"
                (click)="createFamily()"
              >
                {{ busy() ? 'Creando...' : 'Listo, entrar' }}
              </button>
            }
          }
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly trail = viewChild(FrostTrailComponent);

  readonly emblems = FAMILY_EMBLEMS;
  readonly colors = FAMILY_COLORS;

  readonly view = signal<View>('loading');
  readonly motion = signal('');
  readonly error = signal('');
  readonly busy = signal(false);

  readonly code = signal('');
  readonly families = signal<LoginFamily[]>([]);
  readonly pinMode = signal<PinMode>('FAMILY');
  readonly family = signal<LoginFamily | null>(null);
  readonly person = signal<LoginMember | null>(null);
  readonly pin = signal('');
  readonly shaking = signal(false);

  readonly familyName = signal('');
  readonly alias = signal('');
  readonly emblem = signal('snowflake');
  readonly color = signal(FAMILY_COLORS[0]);
  readonly suggestions = signal<AliasSuggestion[]>([]);
  readonly people = signal<NewPerson[]>([{ id: 1, name: '', isAdult: true }]);
  readonly meId = signal(1);

  readonly namedPeople = computed(() => this.people().filter((p) => p.name.trim()));
  readonly memberFirstName = computed(() => firstName(this.person()?.fullName));
  readonly canGoBack = computed(() =>
    ['who', 'pin', 'register-name', 'register-people', 'register-pin'].includes(this.view()),
  );

  private nextPersonId = 2;

  displayName(fullName: string): string {
    return cleanName(fullName);
  }

  async ngOnInit(): Promise<void> {
    if (!this.auth.initialized()) await this.auth.restoreSession();
    if (this.auth.isAuthenticated()) {
      await this.router.navigate(['/']);
      return;
    }
    // Siempre se intenta entrar: si la API ya no pide invitación, se va directo a las casas.
    // La pantalla del código solo sale cuando la API la exige.
    await this.loadFamilies();
  }

  async loadFamilies(): Promise<void> {
    this.error.set('');
    const hadCode = Boolean(getInviteCode());
    try {
      const res = await this.api.getLoginFamilies();
      this.families.set(res.families);
      this.pinMode.set(res.pinMode);
      this.view.set('families');
    } catch (error) {
      const needsCode =
        error instanceof HttpErrorResponse && (error.status === 401 || error.status === 429);
      // Sin código guardado, el 401 solo significa "falta la invitación": no se regaña.
      const firstVisit = !hadCode && error instanceof HttpErrorResponse && error.status === 401;
      this.error.set(firstVisit ? '' : errorMessage(error, 'Intenta de nuevo en un momento.'));
      this.view.set(needsCode ? 'code' : 'offline');
    }
  }

  async submitCode(): Promise<void> {
    if (this.code().trim().length < 6) return;
    this.busy.set(true);
    saveInviteCode(this.code());
    await this.loadFamilies();
    this.busy.set(false);
  }

  chooseFamily(family: LoginFamily): void {
    this.family.set(family);
    if (family.members.length === 1) {
      this.chooseMember(family.members[0]);
    } else {
      this.go('who', 'next');
    }
  }

  chooseMember(person: LoginMember): void {
    this.person.set(person);
    this.pin.set('');
    this.go('pin', 'next');
  }

  onPinChange(value: string): void {
    this.pin.set(value);
    if (value) this.error.set('');
  }

  async submitPin(pin: string): Promise<void> {
    const person = this.person();
    if (!person) return;

    this.busy.set(true);
    try {
      const { pinJustCreated } = await this.auth.login(person.id, pin);
      if (pinJustCreated) this.feedback.success('PIN guardado. Compártelo con tu familia.');
      await this.enter();
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo entrar. Intenta de nuevo.'));
      this.pin.set('');
      this.shaking.set(true);
      setTimeout(() => this.shaking.set(false), 450);
    } finally {
      this.busy.set(false);
    }
  }

  startRegistration(): void {
    this.go('register-name', 'next');
    if (this.suggestions().length === 0) void this.loadSuggestions();
  }

  async loadSuggestions(): Promise<void> {
    await this.feedback.run(async () => {
      const res = await this.api.getAliasSuggestions(3);
      this.suggestions.set(res.suggestions);
    });
  }

  pickSuggestion(idea: AliasSuggestion): void {
    this.alias.set(idea.alias);
    this.emblem.set(idea.emblem ?? idea.emoji);
    this.color.set(idea.accentColor);
  }

  addPerson(): void {
    this.people.update((list) => [...list, { id: this.nextPersonId++, name: '', isAdult: true }]);
  }

  updatePerson(id: number, changes: Partial<NewPerson>): void {
    this.people.update((list) => list.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  }

  removePerson(id: number): void {
    this.people.update((list) => list.filter((p) => p.id !== id));
  }

  goToPinStep(): void {
    const named = this.namedPeople();
    if (!named.some((p) => p.id === this.meId())) this.meId.set(named[0].id);
    this.pin.set('');
    this.go('register-pin', 'next');
  }

  async createFamily(): Promise<void> {
    if (this.pin().length !== 4) return;
    const named = this.namedPeople();
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.registerFamily({
        name: this.familyName().trim(),
        alias: this.alias().trim(),
        avatarEmoji: this.emblem(),
        accentColor: this.color(),
        pin: this.pin(),
        members: named.map((p) => ({ fullName: p.name.trim(), isAdult: p.isAdult })),
        selectedMemberIndex: Math.max(0, named.findIndex((p) => p.id === this.meId())),
      });
      this.feedback.success('Tu familia ya está en la lista');
      await this.router.navigate(['/']);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo crear la familia.'));
    } finally {
      this.busy.set(false);
    }
  }

  back(): void {
    switch (this.view()) {
      case 'who':
        this.go('families', 'prev');
        break;
      case 'pin':
        this.go((this.family()?.members.length ?? 0) > 1 ? 'who' : 'families', 'prev');
        break;
      case 'register-name':
        this.go('families', 'prev');
        break;
      case 'register-people':
        this.go('register-name', 'prev');
        break;
      case 'register-pin':
        this.go('register-people', 'prev');
        break;
    }
  }

  go(view: View, direction: 'next' | 'prev'): void {
    this.error.set('');
    this.motion.set(direction === 'next' ? 'animate-frost-out-left' : 'animate-frost-out-right');
    this.trail()?.burst(direction);
    setTimeout(() => {
      this.view.set(view);
      this.motion.set(direction === 'next' ? 'animate-frost-in-right' : 'animate-frost-in-left');
      window.scrollTo({ top: 0 });
    }, 220);
  }

  private async enter(): Promise<void> {
    const member = this.auth.member();
    if (member && !member.onboardingSeen && !this.auth.hasSeenLocalOnboarding()) {
      await this.router.navigate(['/bienvenida']);
      return;
    }
    await this.auth.markOnboardingSeen();
    await this.router.navigate(['/']);
  }
}
