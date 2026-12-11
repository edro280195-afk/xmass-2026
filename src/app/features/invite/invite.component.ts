import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { errorMessage, eventDateLabels } from '../../core/format';
import { saveInviteCode } from '../../core/invite';
import { EventConfig } from '../../core/models';
import { InviteCardComponent } from '../../shared/invite-card.component';

@Component({
  selector: 'app-invite',
  imports: [RouterLink, InviteCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">{{ isNew ? 'Tu Navidad ya existe' : 'Invita a tu familia' }}</h1>
      <p class="lede rise mt-2" style="--i: 1">
        {{ isNew ? 'Ahora llama a los tuyos. ' : '' }}Por WhatsApp, por Messenger o enseñándoles tu
        celular: como te quede más fácil.
      </p>

      @if (loadError()) {
        <p class="lede mt-8">{{ loadError() }}</p>
        <button type="button" class="btn btn-primary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (event(); as ev) {
        @if (ev.inviteCode; as code) {
          <app-invite-card class="rise mt-6" style="--i: 2" [code]="code" [title]="ev.title" [dateText]="dateText()" />
          <p class="meta mt-5">
            Con este código cualquiera puede entrar y ver a tu familia: compártelo solo con los tuyos.
          </p>
        }
        @if (isNew) {
          <a routerLink="/" class="btn btn-light mt-5 w-full">Ya la compartí, seguir</a>
        } @else if (auth.isAdmin()) {
          <a routerLink="/admin" class="link mt-2">Cambiar el código</a>
        }
      } @else {
        <div class="skeleton mt-6 h-[32rem] !rounded-[2rem]" aria-label="Cargando"></div>
      }
    </div>
  `,
})
export class InviteComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  /** Se llega aquí justo después de crear la celebración. */
  readonly isNew = inject(ActivatedRoute).snapshot.queryParamMap.has('nueva');

  readonly event = signal<EventConfig | null>(null);
  readonly loadError = signal('');
  readonly dateText = computed(() => {
    const ev = this.event();
    if (!ev) return '';
    const labels = eventDateLabels(ev.eventDate);
    return `${labels.weekdayAndDay} ${labels.month}, ${labels.time}`;
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const event = await this.api.getEvent();
      if (event.inviteCode) saveInviteCode(event.inviteCode);
      this.event.set(event);
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar la invitación.'));
    }
  }
}
