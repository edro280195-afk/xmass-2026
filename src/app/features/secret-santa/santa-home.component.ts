import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { cleanName, firstName } from '../../core/format';
import { IconComponent } from '../../shared/icon.component';
import { SantaPlayer } from './santa.types';

/**
 * La gente de mi casa. Antes del sorteo se confirma a cada quien con un botón
 * (para quien no usa celular); después, se puede ver a quién le toca y contárselo.
 */
@Component({
  selector: 'app-santa-home',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block section' },
  template: `
    <h2 class="heading">{{ locked() ? 'Ayuda a los de tu casa' : 'Confirma a tu casa' }}</h2>
    <p class="lede mt-1.5">
      @if (locked()) {
        Si alguien no usa celular, mira tú a quién le toca y cuéntaselo en secreto.
      } @else {
        Si alguien no usa celular, confírmalo tú: enciende el botón de quien sí va a regalar.
      }
    </p>

    <ul class="rows mt-4">
      @for (person of people(); track person.id) {
        <li class="row">
          <button type="button" class="min-h-11 min-w-0 flex-1 text-left" (click)="openList.emit(person)">
            <span class="block truncate font-bold">
              {{ name(person.fullName) }}{{ person.id === myId() ? ' (tú)' : '' }}
            </span>
            <span class="meta block" [class.!text-glacier-200]="!locked() && person.playing">
              {{ status(person) }}
            </span>
            <span class="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-glacier-300">
              {{ listText(person) }}
              <app-icon name="chevron" size="h-3.5 w-3.5" />
            </span>
          </button>

          @if (!locked()) {
            <button
              type="button"
              role="switch"
              class="flex h-11 w-16 shrink-0 items-center justify-end disabled:opacity-60"
              [attr.aria-checked]="person.playing"
              [attr.aria-label]="name(person.fullName) + ' juega en el amigo secreto'"
              [disabled]="busy() || busyIds().has(person.id)"
              (click)="playToggled.emit(person)"
            >
              <span
                class="relative block h-8 w-14 rounded-full transition-colors duration-300"
                [class]="person.playing ? 'bg-glacier-400' : 'bg-night-950 ring-1 ring-glacier-200/35'"
              >
                <span
                  class="absolute top-1 left-1 grid h-6 w-6 place-items-center rounded-full bg-snow text-night-900 shadow transition-transform duration-300"
                  [class.translate-x-6]="person.playing"
                >
                  @if (person.playing) {
                    <app-icon name="check" size="h-4 w-4" />
                  }
                </span>
              </span>
            </button>
          } @else {
            <button
              type="button"
              class="btn btn-secondary btn-sm shrink-0"
              [attr.aria-label]="'Ver a quién le regala ' + short(person.fullName)"
              [disabled]="busy() || busyIds().has(person.id)"
              (click)="seeFor.emit(person)"
            >
              <app-icon name="eye" size="h-4 w-4" />
              Ver
            </button>
          }
        </li>
      }
    </ul>

    @if (!locked()) {
      @if (adding()) {
        <form class="animate-fade-in mt-4" (ngSubmit)="submit()">
          <label class="field-label" for="santa-new">¿Cómo se llama?</label>
          <input
            id="santa-new"
            name="fullName"
            class="field"
            maxlength="60"
            autocomplete="off"
            [ngModel]="newName()"
            (ngModelChange)="newName.set($event)"
          />
          <div class="segmented mt-2.5" role="group" aria-label="Edad">
            <button type="button" [attr.aria-pressed]="adult()" (click)="adult.set(true)">Es adulto</button>
            <button type="button" [attr.aria-pressed]="!adult()" (click)="adult.set(false)">Es menor</button>
          </div>
          <button type="submit" class="btn btn-primary mt-3 w-full" [disabled]="busy() || !newName().trim()">
            Agregar y confirmar
          </button>
          <button type="button" class="link mt-1 w-full justify-center" (click)="adding.set(false)">Cancelar</button>
        </form>
      } @else {
        @if (pending() > 1) {
          <button type="button" class="btn btn-light mt-4 w-full" [disabled]="busy()" (click)="allConfirmed.emit()">
            Confirmar a los {{ pending() }} que faltan
          </button>
        }
        <button type="button" class="link mt-2" (click)="adding.set(true)">
          <app-icon name="plus" size="h-4 w-4" />
          Falta alguien de mi casa
        </button>
      }
    }
  `,
})
export class SantaHomeComponent {
  readonly people = input.required<SantaPlayer[]>();
  readonly myId = input.required<string>();
  readonly locked = input(false);
  readonly busy = input(false);
  readonly busyIds = input<ReadonlySet<string>>(new Set());
  /** Registra a alguien que faltaba; responde si se pudo, para no borrar lo escrito. */
  readonly addPerson = input.required<(fullName: string, isAdult: boolean) => Promise<boolean>>();

  readonly playToggled = output<SantaPlayer>();
  readonly allConfirmed = output<void>();
  readonly openList = output<SantaPlayer>();
  readonly seeFor = output<SantaPlayer>();

  readonly name = cleanName;
  readonly short = firstName;

  readonly adding = signal(false);
  readonly newName = signal('');
  readonly adult = signal(true);
  readonly pending = computed(() => this.people().filter((p) => !p.playing).length);

  status(person: SantaPlayer): string {
    if (this.locked()) return person.opened ? 'Ya vio a quién le toca' : 'Todavía no lo ve';
    return person.playing ? 'Sí juega' : 'Todavía no confirma';
  }

  listText(person: SantaPlayer): string {
    if (person.wishCount === 0) return 'Anotar lo que quiere';
    return person.wishCount === 1 ? '1 idea en su lista' : `${person.wishCount} ideas en su lista`;
  }

  async submit(): Promise<void> {
    const fullName = this.newName().trim();
    if (!fullName) return;
    if (await this.addPerson()(fullName, this.adult())) {
      this.newName.set('');
      this.adult.set(true);
      this.adding.set(false);
    }
  }
}
