import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { captureInviteFromUrl } from './app/core/invite';

// Antes de arrancar: el enrutador podría borrar el código al redirigir.
captureInviteFromUrl();

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
