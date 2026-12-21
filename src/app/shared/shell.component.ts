import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { FeedbackService } from '../core/feedback.service';
import { cleanName } from '../core/format';
import { PushService } from '../core/push.service';
import { saveInviteCode, takeScannedCode } from '../core/invite';
import { TenantStateService } from '../core/tenant-state.service';
import { FamilyAvatarComponent } from './family-avatar.component';
import { FAMILY_EMBLEMS, FestiveIconComponent } from './festive-icon.component';
import { IconComponent, IconName } from './icon.component';
import { NotifyInviteComponent } from './notify-invite.component';
import { SheetComponent } from './sheet.component';

interface NavLink {
  path: string;
  label: string;
  icon: IconName;
  detail?: string;
}

export const FAMILY_COLORS = [
  '#e11d38',
  '#0284c7',
  '#2563eb',
  '#0891b2',
  '#be123c',
  '#4f46e5',
  '#0f766e',
];

@Component({
  selector: 'app-shell',
  imports: [
    FormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    FamilyAvatarComponent,
    FestiveIconComponent,
    IconComponent,
    NotifyInviteComponent,
    SheetComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pointer-events-none absolute inset-x-0 top-0 z-30">
      <div
        class="mx-auto flex max-w-xl items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+4rem)]"
      >
        <a
          routerLink="/"
          class="font-display pointer-events-auto mr-3 flex min-h-11 min-w-0 items-center text-xl font-bold italic [text-shadow:0_2px_12px_rgba(2,8,21,0.9)]"
        >
          <span class="truncate pr-1">{{ celebration() }}</span>
        </a>
        <button
          type="button"
          class="pointer-events-auto rounded-full shadow-[0_6px_20px_rgba(2,8,21,0.55)]"
          aria-label="Mi casa"
          (click)="openProfile()"
        >
          <app-family-avatar
            [emblem]="auth.family()?.avatarEmoji ?? 'snowflake'"
            [color]="auth.family()?.accentColor ?? '#0284c7'"
          />
        </button>
      </div>
    </header>

    <!-- Sin z-index a propósito: así las hojas de cada pantalla quedan sobre la barra. -->
    <main class="relative pb-[calc(env(safe-area-inset-bottom)+7rem)]">
      <router-outlet />
    </main>

    <nav
      aria-label="Principal"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-glacier-200/15 bg-[#041030]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul class="mx-auto grid max-w-xl grid-cols-5">
        @for (link of mainLinks; track link.path) {
          <li>
            <a
              [routerLink]="link.path"
              routerLinkActive="!text-snow"
              [routerLinkActiveOptions]="{ exact: true }"
              #active="routerLinkActive"
              [attr.aria-current]="active.isActive ? 'page' : null"
              class="flex min-h-[4.25rem] flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold text-frost transition-colors"
            >
              <span
                class="grid h-8 w-14 place-items-center rounded-full transition-colors duration-300"
                [class.bg-berry-600]="active.isActive"
              >
                <app-icon [name]="link.icon" size="h-[1.35rem] w-[1.35rem]" />
              </span>
              {{ link.label }}
            </a>
          </li>
        }
        <li>
          <button
            type="button"
            class="flex min-h-[4.25rem] w-full flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold text-frost"
            (click)="menuOpen.set(true)"
          >
            <span class="grid h-8 w-14 place-items-center">
              <app-icon name="more" size="h-6 w-6" />
            </span>
            Más
          </button>
        </li>
      </ul>
    </nav>

    @if (menuOpen()) {
      <app-sheet title="Más cosas" (closed)="menuOpen.set(false)">
        <ul class="rows">
          @for (link of moreLinks; track link.path) {
            <li>
              <a [routerLink]="link.path" class="row" (click)="menuOpen.set(false)">
                <span class="grid h-11 w-11 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                  <app-icon [name]="link.icon" />
                </span>
                <span class="flex-1">
                  <span class="block font-bold">{{ link.label }}</span>
                  <span class="meta block">{{ link.detail }}</span>
                </span>
                <app-icon name="chevron" class="text-frost" />
              </a>
            </li>
          }
          @if (auth.isAdmin()) {
            <li>
              <a routerLink="/admin" class="row" (click)="menuOpen.set(false)">
                <span class="grid h-11 w-11 place-items-center rounded-full bg-glacier-200/10 text-glacier-200">
                  <app-icon name="settings" />
                </span>
                <span class="flex-1">
                  <span class="block font-bold">Organizador</span>
                  <span class="meta block">Invitación, datos de la fiesta y familias</span>
                </span>
                <app-icon name="chevron" class="text-frost" />
              </a>
            </li>
          }
        </ul>
      </app-sheet>
    }

    @if (profileOpen()) {
      <app-sheet title="Mi casa" (closed)="profileOpen.set(false)">
        <div class="flex items-center gap-4">
          <app-family-avatar [emblem]="emblem()" [color]="color()" size="lg" />
          <div class="min-w-0">
            <p class="font-display truncate text-xl font-bold">{{ alias() || 'Sin apodo' }}</p>
            <p class="meta">{{ auth.family()?.name }}</p>
            <p class="meta">Entraste como {{ myName() }}</p>
          </div>
        </div>

        <form class="mt-6" (ngSubmit)="saveProfile()">
          <label class="field-label" for="profile-alias">Apodo de la familia</label>
          <div class="flex gap-2">
            <input
              id="profile-alias"
              name="alias"
              class="field"
              maxlength="60"
              [ngModel]="alias()"
              (ngModelChange)="alias.set($event)"
            />
            <button
              type="button"
              class="icon-btn !h-[3.25rem] !w-[3.25rem] border border-glacier-200/25"
              aria-label="Sugerir otro apodo"
              (click)="suggestAlias()"
            >
              <app-icon name="refresh" />
            </button>
          </div>

          <p class="field-label mt-5">Emblema</p>
          <div class="grid grid-cols-4 gap-2">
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

          <p class="field-label mt-5">Color</p>
          <div class="flex flex-wrap gap-1">
            @for (option of colors; track option) {
              <button
                type="button"
                class="grid h-11 w-11 place-items-center rounded-full"
                [attr.aria-pressed]="color() === option"
                [attr.aria-label]="'Color ' + ($index + 1)"
                (click)="color.set(option)"
              >
                <span
                  class="h-8 w-8 rounded-full transition-shadow"
                  [style.background]="option"
                  [class]="color() === option ? 'shadow-[0_0_0_3px_#0a2250,0_0_0_5px_#f4f9ff]' : ''"
                ></span>
              </button>
            }
          </div>

          <button type="submit" class="btn btn-primary mt-6 w-full" [disabled]="saving() || !alias().trim()">
            {{ saving() ? 'Guardando...' : 'Guardar cambios' }}
          </button>
        </form>

        <app-notify-invite class="mt-6" [permanent]="true" />

        <div class="rows mt-6">
          <a routerLink="/invitacion" class="row font-bold" (click)="profileOpen.set(false)">
            <app-icon name="share" class="text-glacier-300" />
            Invitar a alguien
          </a>
          <a routerLink="/privacidad" class="row font-bold" (click)="profileOpen.set(false)">
            <app-icon name="eye" class="text-glacier-300" />
            Cómo cuidamos tus datos
          </a>
          <a routerLink="/bienvenida" class="row font-bold" (click)="profileOpen.set(false)">
            <app-icon name="play" class="text-glacier-300" />
            Ver la bienvenida otra vez
          </a>
          <button type="button" class="row w-full font-bold text-berry-300" (click)="logout()">
            <app-icon name="logout" />
            Salir
          </button>
        </div>
      </app-sheet>
    }
  `,
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly push = inject(PushService);
  private readonly tenant = inject(TenantStateService);

  /** El nombre que cada familia le puso a su Navidad (sincronizado al instante). */
  readonly celebration = this.tenant.celebrationTitle;

  readonly mainLinks: NavLink[] = [
    { path: '/', label: 'Inicio', icon: 'home' },
    { path: '/compras', label: 'La lista', icon: 'list' },
    { path: '/intercambio', label: 'Regalo', icon: 'gift' },
    { path: '/fotos', label: 'Fotos', icon: 'camera' },
  ];

  readonly moreLinks: NavLink[] = [
    { path: '/invitacion', label: 'Invitar', icon: 'share', detail: 'Manda el enlace o enseña el código QR' },
    { path: '/reunion', label: 'La noche', icon: 'calendar', detail: 'Horarios, lugar y quién va' },
    { path: '/actividades', label: 'Juegos', icon: 'dice', detail: 'Qué vamos a jugar y qué hace falta' },
    { path: '/gastos', label: 'Gastos', icon: 'wallet', detail: 'Quién puso qué y cómo quedar a mano' },
    { path: '/playlist', label: 'Música', icon: 'music', detail: 'Las canciones de la familia' },
  ];

  readonly emblems = FAMILY_EMBLEMS;
  readonly colors = FAMILY_COLORS;

  readonly menuOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly saving = signal(false);
  readonly alias = signal('');
  readonly emblem = signal('snowflake');
  readonly color = signal(FAMILY_COLORS[0]);

  myName(): string {
    return cleanName(this.auth.member()?.fullName);
  }

  async ngOnInit(): Promise<void> {
    const scanned = takeScannedCode();
    // Guarda el código en este dispositivo para poder volver a entrar.
    try {
      const { inviteCode } = await this.api.getEvent();
      if (!inviteCode) return;
      if (scanned && scanned !== inviteCode) await this.offerSwitch(scanned, inviteCode);
      else saveInviteCode(inviteCode);
    } catch {
      // Cada pantalla muestra su propio error de conexión.
    }
  }

  /** Escaneó el QR de otra celebración estando dentro de una: que elija. */
  private async offerSwitch(scanned: string, current: string): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Es la invitación de otra familia',
      message: 'Para entrar a esa Navidad tienes que salir de esta. Puedes regresar con tu código y tu PIN.',
      confirmLabel: 'Ir a la otra',
    });
    if (!accepted) {
      saveInviteCode(current);
      return;
    }
    saveInviteCode(scanned);
    this.push.forget();
    this.auth.logout();
    await this.router.navigate(['/login']);
  }

  openProfile(): void {
    const family = this.auth.family();
    this.alias.set(family?.alias ?? '');
    this.emblem.set(family?.avatarEmoji ?? 'snowflake');
    this.color.set(family?.accentColor ?? FAMILY_COLORS[0]);
    this.profileOpen.set(true);
  }

  async suggestAlias(): Promise<void> {
    await this.feedback.run(async () => {
      const { suggestions } = await this.api.getAliasSuggestions(3);
      const next = suggestions.find((s) => s.alias !== this.alias()) ?? suggestions[0];
      if (!next) return;
      this.alias.set(next.alias);
      this.emblem.set(next.emblem ?? next.emoji);
    });
  }

  async saveProfile(): Promise<void> {
    const family = this.auth.family();
    if (!family || !this.alias().trim()) return;

    this.saving.set(true);
    const changes = {
      alias: this.alias().trim(),
      avatarEmoji: this.emblem(),
      accentColor: this.color(),
    };
    const saved = await this.feedback.run(
      () => this.api.updateFamily(family.id, changes),
      'Listo, así se verá tu casa',
    );
    this.saving.set(false);

    if (saved) {
      this.auth.updateFamilyLocally(changes);
      this.profileOpen.set(false);
    }
  }

  logout(): void {
    this.profileOpen.set(false);
    this.push.forget();
    this.auth.logout();
  }
}
