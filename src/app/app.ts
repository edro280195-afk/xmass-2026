import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { OverlayHostComponent } from './shared/overlay-host.component';
import { SnowfallComponent } from './shared/snowfall.component';
import { UpdateNoticeComponent } from './shared/update-notice.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SnowfallComponent, OverlayHostComponent, UpdateNoticeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-snowfall />
    <router-outlet />
    <app-update-notice />
    <app-overlay-host />
  `,
})
export class App {}
