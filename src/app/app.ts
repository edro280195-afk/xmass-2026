import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SnowfallComponent } from './shared/snowfall.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, SnowfallComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-snowfall />
    <router-outlet />
  `,
})
export class App {}
