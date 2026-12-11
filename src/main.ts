import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { captureInviteFromUrl } from './app/core/invite';
import { watchInstallPrompt } from './app/core/pwa';
import { captureSharedFromUrl } from './app/core/shared-content';

// Antes de arrancar: el enrutador podría borrar el código al redirigir.
captureInviteFromUrl();
captureSharedFromUrl();
watchInstallPrompt();

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
