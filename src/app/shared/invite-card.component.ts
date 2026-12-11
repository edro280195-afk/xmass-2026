import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import qrcode from 'qrcode-generator';
import { FeedbackService } from '../core/feedback.service';
import { formatInviteCode, inviteLink } from '../core/invite';
import { downloadFile, sharePhoto } from '../core/share-photo';
import { shareText, whatsappUrl } from '../core/share-text';
import { IconComponent } from './icon.component';

const NIGHT = '#03091a';
const SNOW = '#f4f9ff';

/**
 * La invitación de la familia. Primero se manda el enlace por la app que quieran
 * (WhatsApp, Messenger o cualquier otra) y, para quien está enfrente, hay una
 * tarjeta con QR y código que se puede capturar o mandar como imagen.
 */
@Component({
  selector: 'app-invite-card',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section aria-labelledby="send-title">
      <h2 id="send-title" class="heading">Mándales el enlace</h2>
      <p class="lede mt-1.5">
        Les llega un mensaje con el enlace y el código. Con tocar el enlace ya entran a tu Navidad.
      </p>

      <a class="btn btn-primary mt-4 w-full" [href]="whatsappUrl()" target="_blank" rel="noopener">
        <app-icon name="chat" />
        Mandar por WhatsApp
      </a>
      <button type="button" class="btn btn-secondary mt-2.5 w-full" (click)="shareElsewhere()">
        <app-icon name="share" />
        Messenger u otra app
      </button>
      <button type="button" class="link mt-1.5 w-full justify-center" (click)="copyMessage()">
        Copiar el mensaje
      </button>
    </section>

    <section class="section" aria-labelledby="qr-title">
      <h2 id="qr-title" class="heading">O enséñales el código QR</h2>
      <p class="lede mt-1.5">Para quien está contigo. También le pueden tomar captura.</p>

      <figure
        class="mt-4 rounded-[2rem] bg-snow px-6 pt-7 pb-6 text-center text-night-900 shadow-[0_28px_60px_-28px_rgba(0,3,12,0.9)]"
      >
        <p class="text-sm font-bold text-night-700">Te invitamos a</p>
        <p class="font-display mt-1 text-[1.75rem] leading-tight font-bold text-balance break-words">
          {{ title() }}
        </p>
        @if (dateText()) {
          <p class="mt-1.5 text-sm font-semibold text-night-700">{{ dateText() }}</p>
        }

        <svg
          class="mx-auto mt-3 block w-full max-w-60"
          [attr.viewBox]="'-2 -2 ' + (qr().size + 4) + ' ' + (qr().size + 4)"
          shape-rendering="crispEdges"
          role="img"
          aria-label="Código QR para entrar"
        >
          <path [attr.d]="qr().path" fill="#03091a" />
        </svg>
        <p class="mt-1 text-sm font-semibold">Apunta la cámara de tu celular al cuadro</p>

        <figcaption class="mt-4 border-t border-night-900/15 pt-4">
          <span class="block text-sm text-night-700">o entra a {{ host }} y escribe</span>
          <span class="font-display mt-1 block text-4xl font-bold tracking-[0.12em] tabular-nums">
            {{ readableCode() }}
          </span>
        </figcaption>
      </figure>

      <div class="mt-3 grid grid-cols-2 gap-2.5">
        <button type="button" class="btn btn-secondary !px-3" [disabled]="busy()" (click)="save()">
          <app-icon name="download" />
          Guardar
        </button>
        <button type="button" class="btn btn-secondary !px-3" [disabled]="busy()" (click)="share()">
          <app-icon name="image" />
          Mandar foto
        </button>
      </div>
    </section>
  `,
})
export class InviteCardComponent {
  private readonly feedback = inject(FeedbackService);

  readonly code = input.required<string>();
  readonly title = input.required<string>();
  readonly dateText = input('');

  readonly busy = signal(false);
  readonly host = window.location.host;
  readonly readableCode = computed(() => formatInviteCode(this.code()));

  /** El texto que se manda: el enlace ya trae el código, y además va escrito. */
  readonly message = computed(() => {
    const lines = [`Te invitamos a ${this.title()}.`];
    if (this.dateText()) lines.push(this.dateText());
    lines.push(
      '',
      'Entra aquí:',
      inviteLink(this.code()),
      '',
      `Si te pide el código de invitación, es: ${this.readableCode()}`,
    );
    return lines.join('\n');
  });

  readonly whatsappUrl = computed(() => whatsappUrl(this.message()));

  /** Los cuadritos del QR, listos para dibujarse en pantalla o en la imagen. */
  readonly qr = computed(() => {
    const code = qrcode(0, 'M');
    code.addData(inviteLink(this.code()));
    code.make();

    const size = code.getModuleCount();
    const cells: Array<[number, number]> = [];
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        if (code.isDark(row, column)) cells.push([column, row]);
      }
    }
    return { size, cells, path: cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('') };
  });

  async share(): Promise<void> {
    await this.withImage((image) => sharePhoto(image, 'invitacion.png'));
  }

  async save(): Promise<void> {
    await this.withImage(async (image) => {
      downloadFile(image, 'invitacion.png');
      this.feedback.success('Imagen guardada');
    });
  }

  /** Abre el menú de compartir del celular: Messenger, mensajes, correo, lo que tengan. */
  async shareElsewhere(): Promise<void> {
    const result = await shareText(this.message());
    if (result === 'copied') {
      this.feedback.success('Copiamos el mensaje. Pégalo en Messenger o donde quieras.');
    } else if (result === 'failed') {
      this.copyFailed();
    }
  }

  async copyMessage(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.message());
      this.feedback.success('Mensaje copiado. Pégalo donde quieras.');
    } catch {
      this.copyFailed();
    }
  }

  private copyFailed(): void {
    this.feedback.error(null, `Cópialo a mano: ${inviteLink(this.code())}`);
  }

  private async withImage(use: (image: Blob) => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await use(await this.drawImage());
    } catch (error) {
      this.feedback.error(error, 'No se pudo crear la imagen. Tómale captura a la pantalla.');
    } finally {
      this.busy.set(false);
    }
  }

  /** La misma tarjeta, como imagen para mandar por mensaje o imprimir. */
  private async drawImage(): Promise<Blob> {
    await Promise.all([
      document.fonts.load('700 72px "Playfair Display"'),
      document.fonts.load('600 36px "Plus Jakarta Sans"'),
    ]);

    const width = 1080;
    const height = 1500;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Sin canvas');

    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, NIGHT);
    sky.addColorStop(1, '#0c2c66');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    context.fillStyle = SNOW;
    context.beginPath();
    context.roundRect(70, 70, width - 140, height - 140, 60);
    context.fill();

    context.fillStyle = NIGHT;
    context.textAlign = 'center';
    const sans = (weight: number, size: number) =>
      `${weight} ${size}px "Plus Jakarta Sans", sans-serif`;
    const serif = (size: number) => `700 ${size}px "Playfair Display", Georgia, serif`;
    const center = width / 2;

    context.font = sans(700, 34);
    context.fillText('Te invitamos a', center, 170);

    context.font = serif(68);
    let y = 258;
    for (const line of wrapText(context, this.title(), 820).slice(0, 2)) {
      context.fillText(line, center, y);
      y += 80;
    }
    context.font = sans(600, 34);
    context.fillText(this.dateText(), center, y - 12);

    const { size, cells } = this.qr();
    const cell = Math.floor(580 / size);
    const side = cell * size;
    const left = Math.round(center - side / 2);
    const top = 450;
    for (const [x, row] of cells) context.fillRect(left + x * cell, top + row * cell, cell, cell);

    context.fillText('Apunta la cámara de tu celular al cuadro', center, 1100);
    context.fillStyle = 'rgba(3, 9, 26, 0.15)';
    context.fillRect(150, 1145, width - 300, 3);
    context.fillStyle = NIGHT;
    context.font = sans(500, 32);
    context.fillText(`o entra a ${this.host} y escribe`, center, 1215);
    context.font = serif(100);
    context.fillText(this.readableCode(), center, 1335);

    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Sin imagen'))),
        'image/png',
      ),
    );
  }
}

/** Parte un título largo en renglones que quepan. */
function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}
