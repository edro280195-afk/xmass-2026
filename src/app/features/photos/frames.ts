/**
 * Marcos navideños que se dibujan encima de las fotos.
 * Todo se mide en "u" (milésimas del lado corto), así el mismo marco sirve para
 * la vista previa chiquita, la foto vertical y la horizontal.
 */

export type FrameId = 'guirnalda' | 'santa' | 'nevado' | 'recuerdo' | 'ninguno';

export interface FrameOption {
  id: FrameId;
  name: string;
}

export const FRAMES: readonly FrameOption[] = [
  { id: 'guirnalda', name: 'Guirnalda' },
  { id: 'santa', name: 'Santa' },
  { id: 'nevado', name: 'Nevado' },
  { id: 'recuerdo', name: 'Recuerdo' },
  { id: 'ninguno', name: 'Sin marco' },
];

const CHARACTERS = ['santa', 'reno', 'muneco', 'pinguino', 'galleta'] as const;
type CharacterName = (typeof CHARACTERS)[number];
export type FrameAssets = Record<CharacterName, HTMLImageElement>;

const TITLE = 'Navidad 2026';
const SERIF = '"Playfair Display", Georgia, serif';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const LIGHT_COLORS = ['#ff3b52', '#ffd166', '#38bdf8', '#4ade80', '#fff4d6'];

let assetsPromise: Promise<FrameAssets> | null = null;

/** Carga los personajes y las letras una sola vez. */
export function loadFrameAssets(): Promise<FrameAssets> {
  assetsPromise ??= (async () => {
    const images = await Promise.all(CHARACTERS.map((name) => loadImage(`/marcos/${name}.svg`)));
    // Si las letras no cargan, el marco sale con la letra del celular.
    await Promise.all([
      document.fonts.load(`italic 700 80px ${SERIF}`),
      document.fonts.load(`700 40px ${SANS}`),
    ]).catch(() => undefined);
    return Object.fromEntries(CHARACTERS.map((name, i) => [name, images[i]])) as FrameAssets;
  })().catch((error: unknown) => {
    assetsPromise = null; // permite volver a intentar
    throw error;
  });
  return assetsPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudieron cargar los adornos'));
    image.src = src;
  });
}

/** Dibuja el marco sobre lo que ya tenga el lienzo. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: FrameId,
  assets: FrameAssets,
  caption: string,
): void {
  const scene: Scene = {
    ctx,
    w: width,
    h: height,
    u: Math.min(width, height) / 1000,
    assets,
    caption: caption.trim(),
    random: seededRandom(2026),
  };

  ctx.save();
  switch (frame) {
    case 'guirnalda':
      garlandFrame(scene);
      break;
    case 'santa':
      santaFrame(scene);
      break;
    case 'nevado':
      snowFrame(scene);
      break;
    case 'recuerdo':
      keepsakeFrame(scene);
      break;
    case 'ninguno':
      break;
  }
  ctx.restore();
}

/** Pone la foto y encima su marco en el lienzo indicado. */
export function paintPhoto(
  canvas: HTMLCanvasElement,
  photo: HTMLCanvasElement,
  frame: FrameId,
  assets: FrameAssets | null,
  caption: string,
): void {
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador no puede procesar la foto');
  ctx.drawImage(photo, 0, 0);
  if (assets) drawFrame(ctx, canvas.width, canvas.height, frame, assets, caption);
}

/** Muestra chiquita de un marco para el selector. Sin foto, usa un cielo de noche. */
export function frameThumbnail(
  photo: HTMLCanvasElement | null,
  frame: FrameId,
  assets: FrameAssets,
  caption: string,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 168;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (photo) {
    const scale = Math.max(canvas.width / photo.width, canvas.height / photo.height);
    const width = photo.width * scale;
    const height = photo.height * scale;
    ctx.drawImage(photo, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#0c2c66');
    sky.addColorStop(1, '#3a6ea8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  drawFrame(ctx, canvas.width, canvas.height, frame, assets, caption);
  return canvas.toDataURL('image/jpeg', 0.82);
}

interface Scene {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  u: number;
  assets: FrameAssets;
  caption: string;
  random: () => number;
}

type Point = [number, number];
type Curve = (t: number) => Point;

// ---------- Los cuatro marcos ----------

function garlandFrame(s: Scene): void {
  const { ctx, w, h, u } = s;

  fade(s, h - 380 * u, h, 'rgba(3,9,26,0)', 'rgba(3,9,26,0.86)');

  const swags = [
    curve([-30 * u, 30 * u], [w * 0.25, 200 * u], [w / 2, 55 * u]),
    curve([w / 2, 55 * u], [w * 0.75, 200 * u], [w + 30 * u, 30 * u]),
  ];
  const sides = [
    curve([20 * u, 0], [95 * u, h * 0.2], [-5 * u, h * 0.44]),
    curve([w - 20 * u, 0], [w - 95 * u, h * 0.2], [w + 5 * u, h * 0.44]),
  ];
  const corners = [
    curve([-30 * u, h - 250 * u], [40 * u, h - 60 * u], [250 * u, h + 20 * u]),
    curve([w + 30 * u, h - 250 * u], [w - 40 * u, h - 60 * u], [w - 250 * u, h + 20 * u]),
  ];

  for (const side of sides) pine(s, side, h * 0.46, 52 * u);
  for (const swag of swags) pine(s, swag, w * 0.56, 70 * u);
  for (const corner of corners) pine(s, corner, 380 * u, 72 * u);

  let color = 0;
  const lights = (path: Curve, stops: number[]) => {
    for (const t of stops) {
      const [x, y] = path(t);
      bulb(s, x, y + 14 * u, 17 * u, LIGHT_COLORS[color++ % LIGHT_COLORS.length]);
    }
  };
  for (const swag of swags) lights(swag, [0.1, 0.27, 0.44, 0.62, 0.8, 0.94]);
  for (const side of sides) lights(side, [0.34, 0.58, 0.82]);
  for (const corner of corners) lights(corner, [0.22, 0.52, 0.82]);

  const [leftX, leftY] = swags[0](0.5);
  const [rightX, rightY] = swags[1](0.5);
  ornament(s, leftX, leftY + 95 * u, 40 * u, '#e0182f', leftY);
  ornament(s, rightX, rightY + 95 * u, 40 * u, '#f2b632', rightY);
  ornament(s, 118 * u, h - 105 * u, 36 * u, '#e0182f');
  ornament(s, w - 118 * u, h - 105 * u, 36 * u, '#f2b632');
  bow(s, w / 2, 70 * u, 135 * u);

  title(s, TITLE, w / 2, h - 118 * u, 112 * u, '#fff4d6', w - 330 * u);
  subtitle(s, s.caption, w / 2, h - 58 * u, 40 * u, '#bae6fd', w - 380 * u);
}

function santaFrame(s: Scene): void {
  const { ctx, w, h, u, assets } = s;

  fade(s, 0, 360 * u, 'rgba(3,9,26,0.55)', 'rgba(3,9,26,0)');
  stringLights(s, 18 * u, 62 * u);
  ribbon(s, w / 2, 178 * u, Math.min(680 * u, w - 110 * u), 112 * u);
  title(s, TITLE, w / 2, 202 * u, 72 * u, '#fff8e8', Math.min(580 * u, w - 220 * u));
  subtitle(s, s.caption, w / 2, 296 * u, 38 * u, '#ffffff', w - 160 * u);

  snowDrift(s, 150 * u);

  const santaWidth = 450 * u;
  sticker(ctx, assets.santa, w - santaWidth - 5 * u, h - santaWidth * 1.1 + 22 * u, santaWidth, 0.04);
  const reindeerWidth = 370 * u;
  sticker(ctx, assets.reno, 8 * u, h - reindeerWidth * 1.1 + 34 * u, reindeerWidth, -0.09);
}

function snowFrame(s: Scene): void {
  const { ctx, w, h, u, assets, random } = s;

  const frost = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.hypot(w, h) / 2);
  frost.addColorStop(0, 'rgba(186,230,253,0)');
  frost.addColorStop(1, 'rgba(200,235,255,0.7)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, w, h);

  fade(s, 0, 400 * u, 'rgba(7,26,62,0.72)', 'rgba(7,26,62,0)');
  icicles(s);

  // Copos solo en las orillas, para no taparle la cara a nadie.
  for (let i = 0; i < 46; i++) {
    const onSide = i % 3 !== 0;
    const x = onSide ? (i % 2 ? random() * 150 * u : w - random() * 150 * u) : random() * w;
    const y = onSide ? random() * h : 90 * u + random() * 200 * u;
    const size = (9 + random() * 24) * u;
    if (Math.abs(x - w / 2) < 360 * u && y > 140 * u && y < 330 * u) continue; // libra el título
    snowflake(s, x, y, size, 0.5 + random() * 0.45);
  }

  title(s, TITLE, w / 2, 232 * u, 108 * u, '#ffffff', w - 140 * u);
  subtitle(s, s.caption, w / 2, 298 * u, 40 * u, '#cdeeff', w - 200 * u);

  snowDrift(s, 170 * u);
  const snowmanWidth = 390 * u;
  sticker(ctx, assets.muneco, -6 * u, h - snowmanWidth * 1.1 + 34 * u, snowmanWidth, -0.06);
  const penguinWidth = 305 * u;
  sticker(ctx, assets.pinguino, w - penguinWidth - 18 * u, h - penguinWidth * 1.1 - 12 * u, penguinWidth, 0.09);
}

function keepsakeFrame(s: Scene): void {
  const { ctx, w, h, u, assets } = s;
  const side = 40 * u;
  const bottom = 215 * u;

  ctx.fillStyle = '#fdf6e9';
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.roundRect(side, side, w - side * 2, h - side - bottom, 20 * u);
  ctx.fill('evenodd');

  ctx.strokeStyle = '#c9142b';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.roundRect(side - 11 * u, side - 11 * u, w - side * 2 + 22 * u, h - side - bottom + 22 * u, 28 * u);
  ctx.stroke();

  stringLights(s, side - 8 * u, 38 * u);
  holly(s, 78 * u, 82 * u, 78 * u);

  const textCenter = (w - 200 * u) / 2 + 10 * u;
  title(s, TITLE, textCenter, h - (s.caption ? 108 : 76) * u, 90 * u, '#b30f24', w - 340 * u, false);
  subtitle(s, s.caption, textCenter, h - 48 * u, 38 * u, '#3f2d23', w - 340 * u, false);

  const cookieWidth = 265 * u;
  sticker(ctx, assets.galleta, w - cookieWidth - 12 * u, h - cookieWidth * 1.1 - 4 * u, cookieWidth, 0.17);
}

// ---------- Adornos ----------

function curve(a: Point, control: Point, b: Point): Curve {
  return (t) => {
    const k = 1 - t;
    return [
      k * k * a[0] + 2 * k * t * control[0] + t * t * b[0],
      k * k * a[1] + 2 * k * t * control[1] + t * t * b[1],
    ];
  };
}

/** Rama de pino: muchas agujas cortas siguiendo una curva. */
function pine({ ctx, random }: Scene, path: Curve, length: number, thickness: number): void {
  const greens = ['#0b3d26', '#10583a', '#17744a', '#239059', '#2fa869'];
  const steps = Math.ceil(length / (thickness * 0.13));
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, thickness * 0.075);

  for (let layer = 0; layer < greens.length; layer++) {
    ctx.strokeStyle = greens[layer];
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const [x, y] = path(i / steps);
      for (let needle = 0; needle < 2; needle++) {
        const angle = random() * Math.PI * 2;
        const reach = thickness * (0.3 + random() * 0.55) * (1 - layer * 0.08);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      }
    }
    ctx.stroke();
  }
}

function bulb({ ctx, u }: Scene, x: number, y: number, r: number, color: string): void {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  glow.addColorStop(0, `${color}d0`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  circle(ctx, x, y, r * 3.4);

  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(x - r * 0.4, y - r * 1.25, r * 0.8, r * 0.55);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.78, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.27, y - r * 0.28, Math.max(u, r * 0.17), r * 0.34, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function stringLights(s: Scene, top: number, sag: number): void {
  const { ctx, w, u } = s;
  const spans = w > s.h ? 5 : 3;
  const span = w / spans;
  let color = 0;
  for (let i = 0; i < spans; i++) {
    const path = curve([i * span, top], [(i + 0.5) * span, top + sag * 2], [(i + 1) * span, top]);
    ctx.strokeStyle = '#16301f';
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(i * span, top);
    ctx.quadraticCurveTo((i + 0.5) * span, top + sag * 2, (i + 1) * span, top);
    ctx.stroke();
    for (const t of [0.16, 0.39, 0.62, 0.85]) {
      const [x, y] = path(t);
      bulb(s, x, y + 20 * u, 15 * u, LIGHT_COLORS[color++ % LIGHT_COLORS.length]);
    }
  }
}

function ornament(
  { ctx, u }: Scene,
  x: number,
  y: number,
  r: number,
  color: string,
  hangFrom?: number,
): void {
  if (hangFrom !== undefined) {
    ctx.strokeStyle = '#e8c872';
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(x, hangFrom);
    ctx.lineTo(x, y - r);
    ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 18 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = color;
  circle(ctx, x, y, r);
  ctx.restore();

  const shine = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
  shine.addColorStop(0, 'rgba(255,255,255,0.75)');
  shine.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  shine.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = shine;
  circle(ctx, x, y, r);
  ctx.fillStyle = '#e8c872';
  ctx.fillRect(x - r * 0.26, y - r * 1.24, r * 0.52, r * 0.32);
}

function bow({ ctx, u }: Scene, x: number, y: number, size: number): void {
  const loop = (direction: 1 | -1) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + direction * size * 0.5, y - size * 0.62, x + direction * size, y - size * 0.3, x + direction * size * 0.8, y + size * 0.08);
    ctx.bezierCurveTo(x + direction * size * 0.66, y + size * 0.34, x + direction * size * 0.3, y + size * 0.2, x, y);
    ctx.fill();
  };
  const tail = (direction: 1 | -1) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + direction * size * 0.62, y + size * 0.86);
    ctx.lineTo(x + direction * size * 0.38, y + size * 0.74);
    ctx.lineTo(x + direction * size * 0.24, y + size * 0.98);
    ctx.closePath();
    ctx.fill();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 20 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = '#a80f22';
  tail(1);
  tail(-1);
  ctx.fillStyle = '#e0182f';
  loop(1);
  loop(-1);
  ctx.fillStyle = '#ff3b4f';
  circle(ctx, x, y, size * 0.17);
  ctx.restore();
}

function ribbon({ ctx, u }: Scene, x: number, y: number, width: number, height: number): void {
  const left = x - width / 2;
  const right = x + width / 2;
  const top = y - height / 2;
  const bottom = y + height / 2;
  const notch = 38 * u;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 22 * u;
  ctx.shadowOffsetY = 10 * u;
  ctx.fillStyle = '#c9142b';
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right - notch, y);
  ctx.lineTo(right, bottom);
  ctx.lineTo(left, bottom);
  ctx.lineTo(left + notch, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 4 * u;
  for (const line of [top + 11 * u, bottom - 11 * u]) {
    ctx.beginPath();
    ctx.moveTo(left + 24 * u, line);
    ctx.lineTo(right - 24 * u, line);
    ctx.stroke();
  }
}

function snowDrift({ ctx, w, h, u }: Scene, depth: number): void {
  const fill = ctx.createLinearGradient(0, h - depth, 0, h);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(1, '#c8e2f7');
  ctx.save();
  ctx.shadowColor = 'rgba(12,44,102,0.35)';
  ctx.shadowBlur = 30 * u;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h - depth * 0.9);
  ctx.bezierCurveTo(w * 0.18, h - depth * 1.25, w * 0.32, h - depth * 0.25, w * 0.52, h - depth * 0.45);
  ctx.bezierCurveTo(w * 0.72, h - depth * 0.65, w * 0.84, h - depth * 1.15, w, h - depth * 0.75);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function icicles({ ctx, w, u, random }: Scene): void {
  // Picos delgados de distinto largo
  let x = 10 * u;
  while (x < w) {
    const width = (15 + random() * 17) * u;
    const drop = (30 + random() * random() * 125) * u;
    const ice = ctx.createLinearGradient(0, 20 * u, 0, 20 * u + drop);
    ice.addColorStop(0, 'rgba(255,255,255,0.98)');
    ice.addColorStop(1, 'rgba(170,222,255,0.72)');
    ctx.fillStyle = ice;
    ctx.beginPath();
    ctx.moveTo(x, 20 * u);
    ctx.quadraticCurveTo(x + width * 0.36, 20 * u + drop * 0.4, x + width / 2, 20 * u + drop);
    ctx.quadraticCurveTo(x + width * 0.64, 20 * u + drop * 0.4, x + width, 20 * u);
    ctx.closePath();
    ctx.fill();
    x += width + (6 + random() * 34) * u;
  }

  // Nieve amontonada en la orilla de arriba
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 24 * u);
  let edge = 0;
  while (edge < w) {
    const bump = (55 + random() * 75) * u;
    ctx.quadraticCurveTo(edge + bump / 2, (34 + random() * 24) * u, edge + bump, 23 * u);
    edge += bump;
  }
  ctx.lineTo(edge, 0);
  ctx.closePath();
  ctx.fill();
}

function snowflake({ ctx }: Scene, x: number, y: number, size: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = Math.max(1, size * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size);
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(size * 0.25, -size * 0.8);
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(-size * 0.25, -size * 0.8);
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.restore();
}

function holly({ ctx, u }: Scene, x: number, y: number, size: number): void {
  const leaf = (angle: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.2, -size * 0.5, size * 0.45, -size * 0.28);
    ctx.quadraticCurveTo(size * 0.7, -size * 0.55, size * 0.85, -size * 0.2);
    ctx.quadraticCurveTo(size * 1.1, -size * 0.2, size * 1.35, 0);
    ctx.quadraticCurveTo(size * 1.1, size * 0.2, size * 0.85, size * 0.2);
    ctx.quadraticCurveTo(size * 0.7, size * 0.55, size * 0.45, size * 0.28);
    ctx.quadraticCurveTo(size * 0.2, size * 0.5, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#8fd6a8';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(size * 0.12, 0);
    ctx.lineTo(size * 1.1, 0);
    ctx.stroke();
    ctx.restore();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14 * u;
  leaf(-0.15, '#17744a');
  leaf(1.45, '#10583a');
  ctx.restore();
  for (const [dx, dy] of [[0, -0.12], [0.24, 0.12], [-0.08, 0.22]]) {
    ornamentBerry(ctx, x + dx * size, y + dy * size, size * 0.18);
  }
}

function ornamentBerry(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = '#e0182f';
  circle(ctx, x, y, r);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.28);
}

/** Personaje con borde blanco, como calcomanía, para que resalte sobre cualquier foto. */
function sticker(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  tilt: number,
): void {
  const height = width * 1.1;
  const outline = width * 0.025;

  const silhouette = document.createElement('canvas');
  silhouette.width = Math.max(1, Math.ceil(width));
  silhouette.height = Math.max(1, Math.ceil(height));
  const mask = silhouette.getContext('2d');
  if (!mask) return;
  mask.drawImage(image, 0, 0, width, height);
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = '#ffffff';
  mask.fillRect(0, 0, silhouette.width, silhouette.height);

  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(tilt);
  ctx.translate(-width / 2, -height / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = width * 0.07;
  ctx.shadowOffsetY = width * 0.025;
  ctx.drawImage(silhouette, 0, 0);
  ctx.restore();

  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    ctx.drawImage(silhouette, Math.cos(angle) * outline, Math.sin(angle) * outline);
  }
  ctx.drawImage(image, 0, 0, width, height);
  ctx.restore();
}

// ---------- Letras y utilidades ----------

function title(
  { ctx, u }: Scene,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth: number,
  shadow = true,
): void {
  write(ctx, text, x, y, `italic 700 {size}px ${SERIF}`, size, color, maxWidth, shadow ? 22 * u : 0);
}

function subtitle(
  { ctx, u }: Scene,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth: number,
  shadow = true,
): void {
  if (!text) return;
  write(ctx, text, x, y, `700 {size}px ${SANS}`, size, color, maxWidth, shadow ? 14 * u : 0);
}

/** Escribe centrado y achica la letra si el texto no cabe. */
function write(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  size: number,
  color: string,
  maxWidth: number,
  blur: number,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font.replace('{size}', String(Math.round(size)));
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth) {
    ctx.font = font.replace('{size}', String(Math.floor((size * maxWidth) / measured)));
  }
  if (blur > 0) {
    ctx.shadowColor = 'rgba(3,9,26,0.85)';
    ctx.shadowBlur = blur;
    ctx.shadowOffsetY = blur * 0.2;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function fade({ ctx, w }: Scene, from: number, to: number, start: string, end: string): void {
  const gradient = ctx.createLinearGradient(0, from, 0, to);
  gradient.addColorStop(0, start);
  gradient.addColorStop(1, end);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, from, w, to - from);
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Azar repetible: los adornos salen igual en la vista previa y en la foto final. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
