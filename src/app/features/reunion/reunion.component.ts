import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import {
  cleanName,
  errorMessage,
  eventDateLabels,
  firstName,
  formatClock,
  joinNames,
  placeInfo,
} from '../../core/format';
import { EventConfig, FamilyGroup, Member, RsvpStatus } from '../../core/models';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { IconComponent } from '../../shared/icon.component';

interface RsvpOption {
  value: RsvpStatus;
  label: string;
}

@Component({
  selector: 'app-reunion',
  imports: [FamilyAvatarComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (loadError()) {
        <h1 class="title">La noche</h1>
        <p class="lede mt-3">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-6 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!event()) {
        <div class="space-y-4" aria-label="Cargando">
          <div class="skeleton h-12 w-3/4"></div>
          <div class="skeleton h-24"></div>
          <div class="skeleton h-48"></div>
        </div>
      } @else if (event(); as ev) {
        <h1 class="title rise">La noche del {{ dayNumber() }}</h1>
        <p class="lede rise mt-3" style="--i: 1">
          {{ date()!.weekdayAndDay }} {{ date()!.month }} a las {{ date()!.time }}, en
          <strong class="text-snow">{{ place()!.name }}</strong>.
        </p>
        @if (place()!.address) {
          <p class="meta mt-1">{{ place()!.address }}</p>
        }
        @if (place()!.mapsUrl || place()!.wazeUrl) {
          <div class="rise mt-4 flex gap-2.5" style="--i: 2">
            @if (place()!.mapsUrl; as maps) {
              <a class="btn btn-secondary flex-1" [href]="maps" target="_blank" rel="noopener">
                <app-icon name="navigate" />
                Cómo llegar
              </a>
            }
            @if (place()!.wazeUrl; as waze) {
              <a class="btn btn-secondary flex-1" [href]="waze" target="_blank" rel="noopener">Waze</a>
            }
          </div>
        }

        @if (myFamily(); as mine) {
          <section class="section rise" style="--i: 3" aria-labelledby="home-title">
            <h2 id="home-title" class="heading">¿Quiénes van de tu casa?</h2>
            <ul class="rows mt-3">
              @for (person of mine.members; track person.id) {
                <li class="py-4">
                  <p class="mb-2.5 font-bold">
                    {{ name(person) }}
                    @if (!person.isAdult) {
                      <span class="meta font-medium">(peque)</span>
                    }
                  </p>
                  <div class="segmented" role="group" [attr.aria-label]="'Asistencia de ' + name(person)">
                    @for (option of options; track option.value) {
                      <button
                        type="button"
                        [attr.aria-pressed]="person.rsvpStatus === option.value"
                        [disabled]="saving() === person.id"
                        (click)="setStatus(person, option.value)"
                      >
                        {{ option.label }}
                      </button>
                    }
                  </div>
                </li>
              }
            </ul>
          </section>
        }

        @if (ev.itinerary.length > 0) {
          <section class="section" aria-labelledby="plan-title">
            <h2 id="plan-title" class="heading">El plan</h2>
            <ol class="mt-5">
              @for (slot of ev.itinerary; track slot.id; let last = $last) {
                <li class="grid grid-cols-[5.25rem_1.25rem_1fr] gap-x-2">
                  <p class="font-display pt-px text-right font-bold whitespace-nowrap text-glacier-200">
                    {{ clock(slot.time) }}
                  </p>
                  <div class="relative flex justify-center" aria-hidden="true">
                    <span class="relative z-10 mt-2 h-2.5 w-2.5 rounded-full bg-snow shadow-[0_0_10px_rgba(186,230,253,0.95)]"></span>
                    @if (!last) {
                      <span class="absolute top-5 -bottom-1 w-px bg-glacier-200/25"></span>
                    }
                  </div>
                  <div class="pb-7">
                    <p class="leading-snug font-bold">{{ slot.title }}</p>
                    @if (slot.description) {
                      <p class="meta mt-1">{{ slot.description }}</p>
                    }
                  </div>
                </li>
              }
            </ol>
          </section>
        }

        <section class="section !mt-6" aria-labelledby="all-title">
          <h2 id="all-title" class="heading">Quién viene</h2>
          <p class="lede mt-2">{{ totals() }}</p>
          <ul class="rows mt-3">
            @for (family of summaries(); track family.id) {
              <li class="row !items-start">
                <app-family-avatar [emblem]="family.avatarEmoji" [color]="family.accentColor" />
                <div class="min-w-0 flex-1">
                  <p class="font-bold">{{ family.alias }}</p>
                  <p class="meta">{{ family.name }}</p>
                  @if (family.going) {
                    <p class="mt-1.5 text-sm font-semibold text-snow">Van {{ family.going }}</p>
                  }
                  @if (family.waiting) {
                    <p class="meta mt-1">Falta saber de {{ family.waiting }}</p>
                  }
                  @if (family.absent) {
                    <p class="meta mt-1">No van {{ family.absent }}</p>
                  }
                </div>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class ReunionComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  readonly event = signal<EventConfig | null>(null);
  readonly families = signal<FamilyGroup[]>([]);
  readonly loadError = signal('');
  readonly saving = signal('');

  readonly clock = formatClock;
  readonly options: RsvpOption[] = [
    { value: 'CONFIRMED', label: 'Va' },
    { value: 'PENDING', label: 'No sabe' },
    { value: 'DECLINED', label: 'No va' },
  ];

  readonly date = computed(() => {
    const ev = this.event();
    return ev ? eventDateLabels(ev.eventDate) : null;
  });
  readonly dayNumber = computed(() => {
    const ev = this.event();
    return ev ? new Date(ev.eventDate).getDate() : '';
  });
  readonly place = computed(() => {
    const ev = this.event();
    return ev ? placeInfo(ev) : null;
  });
  readonly myFamily = computed(
    () => this.families().find((f) => f.id === this.auth.family()?.id) ?? null,
  );

  readonly totals = computed(() => {
    const going = this.families()
      .flatMap((f) => f.members)
      .filter((m) => m.rsvpStatus === 'CONFIRMED');
    if (going.length === 0) return 'Todavía nadie confirma.';
    const adults = going.filter((m) => m.isAdult).length;
    const kids = going.length - adults;
    const parts = [
      adults > 0 ? `${adults} ${adults === 1 ? 'adulto' : 'adultos'}` : '',
      kids > 0 ? `${kids} ${kids === 1 ? 'peque' : 'peques'}` : '',
    ].filter(Boolean);
    return `Hasta ahora ${joinNames(parts)}.`;
  });

  readonly summaries = computed(() =>
    this.families().map((family) => {
      const names = (status: RsvpStatus) =>
        joinNames(
          family.members.filter((m) => m.rsvpStatus === status).map((m) => firstName(m.fullName)),
        );
      return {
        ...family,
        going: names('CONFIRMED'),
        waiting: names('PENDING'),
        absent: names('DECLINED'),
      };
    }),
  );

  name(person: Member): string {
    return cleanName(person.fullName);
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const [event, families] = await Promise.all([this.api.getEvent(), this.api.getFamilies()]);
      this.families.set(families);
      this.event.set(event);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar. Intenta de nuevo.'));
    }
  }

  async setStatus(person: Member, status: RsvpStatus): Promise<void> {
    if (person.rsvpStatus === status) return;
    this.saving.set(person.id);
    await this.feedback.run(async () => {
      await this.api.updateMember(person.id, { rsvpStatus: status });
      if (person.id === this.auth.member()?.id) {
        this.auth.updateMemberLocally({ rsvpStatus: status });
      }
      this.families.set(await this.api.getFamilies());
    });
    this.saving.set('');
  }
}
