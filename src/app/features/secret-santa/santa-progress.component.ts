import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { firstName } from '../../core/format';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { SantaHouse, SantaPlayer } from './santa.types';

/** Casa por casa: quién ya confirmó y quién falta. Cada nombre abre su lista. */
@Component({
  selector: 'app-santa-progress',
  imports: [FamilyAvatarComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block section' },
  template: `
    <h2 class="heading">{{ locked() ? 'Las listas de todos' : 'Cómo vamos' }}</h2>
    @if (locked()) {
      <p class="lede mt-1.5">Toca un nombre para ver lo que quiere.</p>
    } @else {
      <p class="lede mt-1.5">
        {{ confirmed() === total() ? 'Ya confirmaron todos.' : confirmed() + ' de ' + total() + ' ya confirmaron.' }}
      </p>
      <div class="mt-3 h-2 overflow-hidden rounded-full bg-glacier-200/15" aria-hidden="true">
        <div
          class="h-full w-full origin-left rounded-full bg-glacier-300 transition-transform duration-700 ease-out"
          [style.transform]="'scaleX(' + (total() ? confirmed() / total() : 0) + ')'"
        ></div>
      </div>
    }

    <ul class="rows mt-3">
      @for (house of houses(); track house.id) {
        <li class="py-4">
          <div class="flex items-center gap-3">
            <app-family-avatar [emblem]="house.emblem" [color]="house.color" size="sm" />
            <p class="min-w-0 flex-1 truncate font-bold">{{ house.alias }}</p>
            @if (house.mine) {
              <p class="meta">Tu casa</p>
            }
          </div>
          <ul class="mt-3 flex flex-wrap gap-2">
            @for (person of house.people; track person.id) {
              <li>
                <button
                  type="button"
                  class="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-bold transition active:scale-95"
                  [class]="
                    person.playing
                      ? 'border-snow bg-snow text-night-900'
                      : 'border-dashed border-glacier-200/45 text-frost'
                  "
                  [attr.aria-label]="short(person.fullName) + (person.playing ? ', confirmado' : ', falta confirmar')"
                  (click)="openList.emit(person)"
                >
                  @if (person.playing && !locked()) {
                    <app-icon name="check" size="h-4 w-4" />
                  }
                  {{ short(person.fullName) }}
                </button>
              </li>
            }
          </ul>
        </li>
      }
    </ul>
    @if (!locked() && confirmed() < total()) {
      <p class="meta mt-2">Los nombres en blanco ya confirmaron. Los punteados faltan.</p>
    }
  `,
})
export class SantaProgressComponent {
  readonly houses = input.required<SantaHouse[]>();
  readonly locked = input(false);
  readonly openList = output<SantaPlayer>();

  readonly short = firstName;
  readonly total = computed(() => this.houses().reduce((sum, h) => sum + h.people.length, 0));
  readonly confirmed = computed(() =>
    this.houses().reduce((sum, h) => sum + h.people.filter((p) => p.playing).length, 0),
  );
}
