import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { cleanName, errorMessage, formatMoney } from '../../core/format';
import { FamilyGroup, SecretSantaResponse } from '../../core/models';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { GiftBoxComponent } from '../../shared/gift-box.component';
import { IconComponent } from '../../shared/icon.component';

/** En qué momento del intercambio está la persona que mira la pantalla. */
type Stage = 'join' | 'waiting' | 'sealed' | 'known' | 'left-out';

const MAX_WISHES = 6;

@Component({
  selector: 'app-secret-santa',
  imports: [FormsModule, FamilyAvatarComponent, GiftBoxComponent, IconComponent],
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
          <div class="skeleton mx-auto h-56 w-56"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (data(); as d) {
        <div class="text-center">
          @switch (stage()) {
            @case ('join') {
              <h1 class="title rise">¿Le entras al amigo secreto?</h1>
              <app-gift-box class="animate-float mx-auto mt-4 h-52 w-60" />
              <p class="lede mx-auto mt-3 max-w-sm">
                A cada quien le toca regalar a otra persona, sin que nadie sepa quién. Hasta
                {{ money(d.budget) }}.
              </p>
              <button type="button" class="btn btn-primary mt-6 w-full" [disabled]="saving()" (click)="setOptIn(true)">
                Sí, le entro
              </button>
            }

            @case ('waiting') {
              <h1 class="title rise">Ya estás adentro</h1>
              <app-gift-box class="animate-float mx-auto mt-4 h-44 w-52" />
              <p class="lede mx-auto mt-3 max-w-sm">
                {{ waitingText() }} Cuando se haga el sorteo, aquí vas a descubrir a quién le regalas.
              </p>
              <button type="button" class="link mt-2" [disabled]="saving()" (click)="setOptIn(false)">
                Mejor me salgo
              </button>
            }

            @case ('sealed') {
              <h1 class="title rise">Ya salió tu nombre</h1>
              <p class="lede mx-auto mt-3 max-w-sm">Fíjate que nadie esté viendo tu pantalla.</p>
              <button
                type="button"
                class="mx-auto mt-6 block h-60 w-72"
                aria-label="Abrir mi regalo"
                [disabled]="opening()"
                (click)="reveal()"
              >
                <app-gift-box class="h-full w-full" [class.animate-float]="!opening()" [open]="opening()" />
              </button>
              <button type="button" class="btn btn-primary mt-6 w-full" [disabled]="opening()" (click)="reveal()">
                {{ opening() ? 'Abriendo...' : 'Abrir mi regalo' }}
              </button>
            }

            @case ('known') {
              @if (d.myAssignment; as match) {
                <h1 class="title rise">Tu amigo secreto</h1>
                @if (visible()) {
                  <div class="rise mt-6">
                    <app-family-avatar
                      class="mx-auto w-fit"
                      [emblem]="match.receiverFamilyEmoji"
                      [color]="familyColor(match.receiverFamilyAlias)"
                      size="xl"
                    />
                    <p class="lede mt-4">Le regalas a</p>
                    <p class="font-display mt-1 text-5xl leading-tight font-bold break-words">
                      {{ name(match.receiverName) }}
                    </p>
                    <p class="meta mt-2">{{ match.receiverFamilyAlias }}</p>
                  </div>

                  <div class="panel rise mt-6 p-5 text-left" style="--i: 3">
                    <h2 class="heading !text-xl">Le gustaría</h2>
                    @if (match.receiverWishlist.length > 0) {
                      <ul class="rows mt-1">
                        @for (wish of match.receiverWishlist; track $index) {
                          <li class="row">
                            <app-icon name="gift" class="shrink-0 text-glacier-300" />
                            <span class="font-semibold">{{ wish }}</span>
                          </li>
                        }
                      </ul>
                    } @else {
                      <p class="lede mt-2">Todavía no anota ideas. Pregunta con disimulo.</p>
                    }
                    <p class="meta mt-3">Presupuesto: hasta {{ money(d.budget) }}</p>
                  </div>
                  <button type="button" class="btn btn-secondary mt-4 w-full" (click)="visible.set(false)">
                    Ocultar
                  </button>
                } @else {
                  <app-gift-box class="mx-auto mt-4 h-52 w-60" />
                  <p class="lede mt-3">Lo guardamos bajo llave.</p>
                  <button type="button" class="btn btn-primary mt-5 w-full" (click)="visible.set(true)">
                    Ver a quién le regalo
                  </button>
                }
              }
            }

            @case ('left-out') {
              <h1 class="title rise">El sorteo ya se hizo</h1>
              <app-gift-box class="mx-auto mt-4 h-48 w-56" />
              <p class="lede mx-auto mt-3 max-w-sm">
                No alcanzaste a entrar. Pídele a quien organiza que lo repita si todavía quieres jugar.
              </p>
            }
          }
        </div>

        @if (stage() !== 'join') {
          <section class="section" aria-labelledby="wish-title">
            <h2 id="wish-title" class="heading">Lo que te gustaría recibir</h2>
            <p class="meta mt-1">Solo quien te regala va a necesitarlo. Anota hasta {{ maxWishes }} ideas.</p>

            <ul class="rows mt-2">
              @for (wish of d.myWishlist; track $index) {
                <li class="row">
                  <app-icon name="gift" class="shrink-0 text-glacier-300" />
                  <span class="min-w-0 flex-1 font-semibold break-words">{{ wish }}</span>
                  <button type="button" class="icon-btn -mr-3" [attr.aria-label]="'Quitar ' + wish" [disabled]="saving()" (click)="removeWish($index)">
                    <app-icon name="x" />
                  </button>
                </li>
              }
            </ul>

            @if (d.myWishlist.length < maxWishes) {
              <form class="mt-3 flex gap-2" (ngSubmit)="addWish()">
                <input
                  name="wish"
                  class="field"
                  maxlength="80"
                  aria-label="Nueva idea de regalo"
                  placeholder="Una taza, calcetines, un libro..."
                  [ngModel]="newWish()"
                  (ngModelChange)="newWish.set($event)"
                />
                <button type="submit" class="btn btn-secondary !w-[3.25rem] shrink-0 !px-0" aria-label="Agregar idea" [disabled]="saving() || !newWish().trim()">
                  <app-icon name="plus" />
                </button>
              </form>
            }
          </section>
        }

        <section class="section" aria-labelledby="players-title">
          <h2 id="players-title" class="heading">Quiénes juegan</h2>
          <ul class="rows mt-2">
            @for (player of d.participants; track player.id) {
              <li class="row">
                <app-family-avatar [emblem]="player.familyEmoji" [color]="familyColor(player.familyAlias)" size="sm" />
                <div class="min-w-0">
                  <p class="font-bold">{{ name(player.fullName) }}</p>
                  <p class="meta truncate">{{ player.familyAlias }}</p>
                </div>
              </li>
            } @empty {
              <li class="meta py-3">Todavía no se apunta nadie.</li>
            }
          </ul>
        </section>

        @if (auth.isAdmin()) {
          <section class="section" aria-labelledby="draw-title">
            <h2 id="draw-title" class="heading !text-xl">Solo para quien organiza</h2>
            @if (!d.locked) {
              <p class="meta mt-1">
                Haz el sorteo cuando ya estén todos apuntados. Nadie saca a alguien de su propia casa si se puede evitar.
              </p>
              <button type="button" class="btn btn-light mt-4 w-full" [disabled]="saving() || d.participants.length < 2" (click)="runDraw()">
                <app-icon name="dice" />
                Hacer el sorteo
              </button>
              @if (d.participants.length < 2) {
                <p class="meta mt-2">Se necesitan al menos 2 personas apuntadas.</p>
              }
            } @else {
              <p class="meta mt-1">Si alguien faltó, puedes borrar el sorteo y volver a hacerlo.</p>
              <button type="button" class="btn btn-secondary mt-4 w-full" [disabled]="saving()" (click)="resetDraw()">
                Borrar el sorteo
              </button>
            }
          </section>
        }
      }
    </div>
  `,
})
export class SecretSantaComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly maxWishes = MAX_WISHES;
  readonly money = formatMoney;
  readonly name = cleanName;

  readonly data = signal<SecretSantaResponse | null>(null);
  private readonly families = signal<FamilyGroup[]>([]);
  readonly loadError = signal('');
  readonly saving = signal(false);
  readonly opening = signal(false);
  /** El nombre empieza oculto por si alguien más está mirando. */
  readonly visible = signal(false);
  readonly newWish = signal('');

  readonly stage = computed<Stage>(() => {
    const d = this.data();
    if (!d?.locked) return d?.myOptIn ? 'waiting' : 'join';
    if (!d.myAssignment) return 'left-out';
    return d.myAssignment.revealed ? 'known' : 'sealed';
  });

  readonly waitingText = computed(() => {
    const others = (this.data()?.participants.length ?? 1) - 1;
    if (others <= 0) return 'Eres la primera persona en la lista.';
    return others === 1 ? 'Hay 1 persona más.' : `Hay ${others} personas más.`;
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const [data, families] = await Promise.all([this.api.getSecretSanta(), this.api.getFamilies()]);
      this.families.set(families);
      this.data.set(data);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar el intercambio.'));
    }
  }

  familyColor(alias: string): string {
    return this.families().find((f) => f.alias === alias)?.accentColor ?? '#0284c7';
  }

  async setOptIn(optIn: boolean): Promise<void> {
    this.saving.set(true);
    await this.feedback.run(
      async () => {
        await this.api.updateSecretSantaMe({ optIn });
        await this.refresh();
      },
      optIn ? 'Ya estás en el sorteo' : 'Saliste del sorteo',
    );
    this.saving.set(false);
  }

  async addWish(): Promise<void> {
    const wish = this.newWish().trim();
    const current = this.data()?.myWishlist ?? [];
    if (!wish || current.length >= MAX_WISHES) return;
    if (await this.saveWishlist([...current, wish])) this.newWish.set('');
  }

  async removeWish(index: number): Promise<void> {
    const current = this.data()?.myWishlist ?? [];
    await this.saveWishlist(current.filter((_, i) => i !== index));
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
    const total = this.data()?.participants.length ?? 0;
    const accepted = await this.feedback.confirm({
      title: 'Hacer el sorteo',
      message: `Van a entrar ${total} personas. Después de esto ya nadie más se puede apuntar.`,
      confirmLabel: 'Sí, sortear',
    });
    if (!accepted) return;

    this.saving.set(true);
    let note = '';
    const done = await this.feedback.run(async () => {
      note = (await this.api.runSecretSantaDraw()).note;
      this.visible.set(false);
      await this.refresh();
    });
    if (done) this.feedback.success(note);
    this.saving.set(false);
  }

  async resetDraw(): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Borrar el sorteo',
      message: 'Todos perderán a la persona que les tocó. Avísales antes de volver a sortear.',
      confirmLabel: 'Sí, borrarlo',
    });
    if (!accepted) return;

    this.saving.set(true);
    await this.feedback.run(async () => {
      await this.api.resetSecretSantaDraw();
      this.visible.set(false);
      await this.refresh();
    }, 'Sorteo borrado');
    this.saving.set(false);
  }

  private async saveWishlist(wishlist: string[]): Promise<boolean> {
    this.saving.set(true);
    const done = await this.feedback.run(async () => {
      await this.api.updateSecretSantaMe({ wishlist });
      await this.refresh();
    });
    this.saving.set(false);
    return done;
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.api.getSecretSanta());
  }
}
