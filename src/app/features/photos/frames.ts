/**
 * Motor artístico de marcos navideños en alta resolución (vertical 3:4 y horizontal 4:3).
 * - Todo se dibuja en coordenadas proporcionales "u" (milésimas del lado corto).
 * - Los personajes se pre-procesan una sola vez como calcomanías nítidas con contorno blanco.
 * - Permite texto personalizado (título, subtítulo/firma y estilo tipográfico) en tiempo real.
 */

export type FrameId =
  | 'polar'
  | 'guirnalda'
  | 'polaroid'
  | 'santa'
  | 'nevado'
  | 'dorado'
  | 'esfera'
  | 'minimal'
  | 'ninguno';

export type FrameFontStyle = 'classic' | 'modern' | 'editorial';

export interface FrameOption {
  id: FrameId;
  name: string;
  bare?: boolean;
}

export interface FrameText {
  title: string;
  subtitle: string;
  fontStyle: FrameFontStyle;
}

export const FRAMES: readonly FrameOption[] = [
  { id: 'polar', name: 'Noche Polar' },
  { id: 'guirnalda', name: 'Guirnalda' },
  { id: 'polaroid', name: 'Polaroid' },
  { id: 'santa', name: 'Santa' },
  { id: 'nevado', name: 'Nevado' },
  { id: 'dorado', name: 'Gala Dorada' },
  { id: 'esfera', name: 'Esfera' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'ninguno', name: 'Sin marco', bare: true },
];

export const FRAME_PHRASES: readonly string[] = [
  'Navidad 2026',
  'Feliz Navidad',
  'Nochebuena en familia',
  'Brindis de Navidad',
  'Recuerdo inolvidable',
  'Los mejores deseos',
  'Juntos esta noche',
  'Magia en familia',
];

const CHARACTERS = ['santa', 'reno', 'muneco', 'pinguino', 'galleta'] as const;
type CharacterName = (typeof CHARACTERS)[number];
export type FrameAssets = Record<CharacterName, HTMLCanvasElement>;

const SERIF = '"Playfair Display", Georgia, serif';
const SANS = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const POLAR_LIGHTS = ['#ff3b52', '#ffd58a', '#38bdf8', '#7dd3fc', '#fff4d6'];
const CLASSIC_LIGHTS = ['#ff3b52', '#ffd166', '#38bdf8', '#4ade80', '#fff4d6'];

let assetsPromise: Promise<FrameAssets> | null = null;

/** Carga los personajes como calcomanías pre-renderizadas y asegura las tipografías una sola vez. */
export function loadFrameAssets(): Promise<FrameAssets> {
  assetsPromise ??= (async () => {
    const [images] = await Promise.all([
      Promise.all(CHARACTERS.map((name) => loadImage(`/marcos/${name}.svg`))),
      Promise.all([
        document.fonts.load(`italic 700 80px ${SERIF}`),
        document.fonts.load(`700 80px ${SERIF}`),
        document.fonts.load(`700 44px ${SANS}`),
        document.fonts.load(`800 64px ${SANS}`),
      ]).catch(() => undefined),
    ]);
    return Object.fromEntries(
      CHARACTERS.map((name, i) => [name, bakeSticker(images[i], 460)]),
    ) as FrameAssets;
  })().catch((error: unknown) => {
    assetsPromise = null;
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

/** Pre-renderiza un personaje con contorno blanco de calcomanía y sombra suave una sola vez. */
function bakeSticker(image: HTMLImageElement, targetWidth: number): HTMLCanvasElement {
  const height = Math.round(targetWidth * 1.1);
  const outline = Math.max(6, Math.round(targetWidth * 0.024));
  const pad = outline + 14;
  const w = targetWidth + pad * 2;
  const h = height + pad * 2;

  const sil = document.createElement('canvas');
  sil.width = w;
  sil.height = h;
  const sc = sil.getContext('2d');
  if (sc) {
    sc.drawImage(image, pad, pad, targetWidth, height);
    sc.globalCompositeOperation = 'source-in';
    sc.fillStyle = '#ffffff';
    sc.fillRect(0, 0, w, h);
  }

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oc = out.getContext('2d');
  if (!oc) return out;

  oc.save();
  oc.shadowColor = 'rgba(2, 8, 24, 0.42)';
  oc.shadowBlur = 16;
  oc.shadowOffsetY = 7;
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    oc.drawImage(sil, Math.cos(angle) * outline, Math.sin(angle) * outline);
  }
  oc.restore();
  oc.drawImage(image, pad, pad, targetWidth, height);
  return out;
}

/** Dibuja el marco y los textos personalizados sobre el lienzo indicado. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: FrameId,
  assets: FrameAssets | null,
  text: FrameText | string,
): void {
  const normalized: FrameText =
    typeof text === 'string'
      ? { title: 'Navidad 2026', subtitle: text, fontStyle: 'classic' }
      : text;

  const scene: Scene = {
    ctx,
    w: width,
    h: height,
    u: Math.min(width, height) / 1000,
    landscape: width > height,
    assets,
    title: normalized.title.trim(),
    subtitle: normalized.subtitle.trim(),
    fontStyle: normalized.fontStyle,
    random: seededRandom(20261224),
  };

  ctx.save();
  switch (frame) {
    case 'polar':
      polarNightFrame(scene);
      break;
    case 'guirnalda':
      garlandFrame(scene);
      break;
    case 'polaroid':
      polaroidFrame(scene);
      break;
    case 'santa':
      santaFrame(scene);
      break;
    case 'nevado':
      snowFrame(scene);
      break;
    case 'dorado':
      goldGalaFrame(scene);
      break;
    case 'esfera':
      snowGlobeFrame(scene);
      break;
    case 'minimal':
      minimalFrame(scene);
      break;
    case 'ninguno':
      break;
  }
  ctx.restore();
}

/** Pone la foto (con zoom opcional) y encima su marco + texto en el lienzo indicado. */
export function paintPhoto(
  canvas: HTMLCanvasElement,
  photo: HTMLCanvasElement,
  frame: FrameId,
  assets: FrameAssets | null,
  text: FrameText | string,
): void {
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Este navegador no puede procesar la foto');
  ctx.drawImage(photo, 0, 0);
  drawFrame(ctx, canvas.width, canvas.height, frame, assets, text);
}

/** Miniatura nítida de un marco para el carrusel selector. */
export function frameThumbnail(
  photo: HTMLCanvasElement | null,
  frame: FrameId,
  assets: FrameAssets | null,
  text: FrameText,
  landscape = false,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = landscape ? 224 : 168;
  canvas.height = landscape ? 168 : 224;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (photo) {
    const scale = Math.max(canvas.width / photo.width, canvas.height / photo.height);
    const width = photo.width * scale;
    const height = photo.height * scale;
    ctx.drawImage(photo, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  } else {
    const sky = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    sky.addColorStop(0, '#071a3e');
    sky.addColorStop(0.55, '#133a7a');
    sky.addColorStop(1, '#2563a8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  if (frame === 'ninguno') {
    const u = Math.min(canvas.width, canvas.height) / 1000;
    ctx.strokeStyle = 'rgba(244,249,255,0.5)';
    ctx.lineWidth = 14 * u;
    ctx.setLineDash([36 * u, 28 * u]);
    ctx.strokeRect(42 * u, 42 * u, canvas.width - 84 * u, canvas.height - 84 * u);
    ctx.setLineDash([]);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = 135 * u;
    ctx.fillStyle = 'rgba(3,9,26,0.68)';
    circle(ctx, cx, cy, r + 24 * u);
    ctx.strokeStyle = '#f4f9ff';
    ctx.lineWidth = 24 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.72, cy + r * 0.72);
    ctx.lineTo(cx + r * 0.72, cy - r * 0.72);
    ctx.stroke();
  } else {
    drawFrame(ctx, canvas.width, canvas.height, frame, assets, text);
  }
  return canvas.toDataURL('image/jpeg', 0.82);
}

interface Scene {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  u: number;
  landscape: boolean;
  assets: FrameAssets | null;
  title: string;
  subtitle: string;
  fontStyle: FrameFontStyle;
  random: () => number;
}

type Point = [number, number];
type Curve = (t: number) => Point;

// =====================================================================
//  1. NOCHE POLAR — Estética icónica polar 2000s con aurora y cristal
// =====================================================================
function polarNightFrame(s: Scene): void {
  const { ctx, w, h, u, random } = s;

  // Aurora boreal translúcida arriba + noche polar profunda abajo
  fade(s, 0, 260 * u, 'rgba(3, 12, 34, 0.76)', 'rgba(3, 12, 34, 0)');
  const aurora = ctx.createLinearGradient(0, 0, w, 240 * u);
  aurora.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  aurora.addColorStop(0.45, 'rgba(125, 211, 252, 0.22)');
  aurora.addColorStop(0.8, 'rgba(56, 189, 248, 0.14)');
  aurora.addColorStop(1, 'rgba(217, 4, 41, 0.16)');
  ctx.fillStyle = aurora;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, 130 * u);
  ctx.bezierCurveTo(w * 0.72, 200 * u, w * 0.32, 85 * u, 0, 175 * u);
  ctx.closePath();
  ctx.fill();

  fade(s, h - 380 * u, h, 'rgba(3, 9, 26, 0)', 'rgba(3, 9, 26, 0.9)');

  // Doble marco escarchado metálico
  const pad = 28 * u;
  const inner = 42 * u;
  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  borderGrad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  borderGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.7)');
  borderGrad.addColorStop(1, 'rgba(244, 249, 255, 0.95)');

  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 4.5 * u;
  roundRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, 34 * u);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 2 * u;
  roundRectPath(ctx, inner, inner, w - inner * 2, h - inner * 2, 24 * u);
  ctx.stroke();

  // Copos cristalinos y destellos polares en las esquinas
  snowflake(s, 86 * u, 88 * u, 42 * u, 0.92, true);
  snowflake(s, w - 86 * u, 88 * u, 42 * u, 0.92, true);
  snowflake(s, 142 * u, 138 * u, 18 * u, 0.65);
  snowflake(s, w - 142 * u, 138 * u, 18 * u, 0.65);

  for (let i = 0; i < 34; i++) {
    const edge = i % 3;
    const x =
      edge === 0
        ? random() * 110 * u
        : edge === 1
          ? w - random() * 110 * u
          : 120 * u + random() * (w - 240 * u);
    const y = edge === 2 ? 32 * u + random() * 115 * u : 140 * u + random() * (h - 320 * u);
    const r = (4 + random() * 10) * u;
    if (i % 2 === 0) sparkle(ctx, x, y, r, 'rgba(224,242,254,0.85)');
    else {
      ctx.fillStyle = `rgba(186,230,253,${(0.35 + random() * 0.5).toFixed(2)})`;
      circle(ctx, x, y, r * 0.45);
    }
  }

  // Serie sutil de luces polares arriba
  stringLights(s, 22 * u, 42 * u, POLAR_LIGHTS, 12 * u);

  // Placa inferior de cristal escarchado con el texto personalizado
  const hasBoth = Boolean(s.title && s.subtitle);
  const pillH = hasBoth ? 168 * u : s.title || s.subtitle ? 114 * u : 0;
  if (pillH > 0) {
    const pillW = Math.min(w - 110 * u, (s.landscape ? 880 : 780) * u);
    const px = (w - pillW) / 2;
    const py = h - pillH - 46 * u;

    ctx.save();
    ctx.shadowColor = 'rgba(2, 8, 24, 0.6)';
    ctx.shadowBlur = 28 * u;
    ctx.shadowOffsetY = 8 * u;
    const glass = ctx.createLinearGradient(px, py, px, py + pillH);
    glass.addColorStop(0, 'rgba(12, 44, 102, 0.78)');
    glass.addColorStop(1, 'rgba(3, 12, 34, 0.88)');
    ctx.fillStyle = glass;
    roundRectPath(ctx, px, py, pillW, pillH, 28 * u);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2.5 * u;
    roundRectPath(ctx, px, py, pillW, pillH, 28 * u);
    ctx.stroke();

    // Acento rojo navideño fino arriba de la placa
    ctx.fillStyle = '#ef233c';
    roundRectPath(ctx, w / 2 - 44 * u, py - 3 * u, 88 * u, 6 * u, 3 * u);
    ctx.fill();

    sparkle(ctx, px + 36 * u, py + pillH / 2, 16 * u, '#7dd3fc');
    sparkle(ctx, px + pillW - 36 * u, py + pillH / 2, 16 * u, '#7dd3fc');

    if (s.title) {
      drawTitle(
        s,
        s.title,
        w / 2,
        hasBoth ? py + 78 * u : py + pillH * 0.64,
        80 * u,
        '#f8fcff',
        pillW - 110 * u,
      );
    }
    if (s.subtitle) {
      drawSubtitle(
        s,
        s.subtitle,
        w / 2,
        hasBoth ? py + 132 * u : py + pillH * 0.6,
        36 * u,
        '#bae6fd',
        pillW - 120 * u,
      );
    }
  }
}

// =====================================================================
//  2. GUIRNALDA REAL — Pino nevado, esferas 3D, moño terciopelo y luces
// =====================================================================
function garlandFrame(s: Scene): void {
  const { w, h, u } = s;

  fade(s, 0, 220 * u, 'rgba(2, 10, 24, 0.55)', 'rgba(2, 10, 24, 0)');
  fade(s, h - 380 * u, h, 'rgba(3, 9, 26, 0)', 'rgba(3, 9, 26, 0.88)');

  const swags = [
    curve([-30 * u, 26 * u], [w * 0.25, 196 * u], [w / 2, 52 * u]),
    curve([w / 2, 52 * u], [w * 0.75, 196 * u], [w + 30 * u, 26 * u]),
  ];
  const sides = [
    curve([16 * u, 0], [88 * u, h * 0.2], [-8 * u, h * 0.42]),
    curve([w - 16 * u, 0], [w - 88 * u, h * 0.2], [w + 8 * u, h * 0.42]),
  ];
  const corners = [
    curve([-30 * u, h - 255 * u], [46 * u, h - 55 * u], [270 * u, h + 20 * u]),
    curve([w + 30 * u, h - 255 * u], [w - 46 * u, h - 55 * u], [w - 270 * u, h + 20 * u]),
  ];

  for (const side of sides) pine(s, side, h * 0.45, 52 * u, true);
  for (const swag of swags) pine(s, swag, w * 0.56, 72 * u, true);
  for (const corner of corners) pine(s, corner, 390 * u, 74 * u, true);

  let color = 0;
  const placeLights = (path: Curve, stops: number[]) => {
    for (const t of stops) {
      const [x, y] = path(t);
      bulb(s, x, y + 12 * u, 16 * u, CLASSIC_LIGHTS[color++ % CLASSIC_LIGHTS.length]);
    }
  };
  for (const swag of swags) placeLights(swag, [0.1, 0.28, 0.46, 0.64, 0.82, 0.94]);
  for (const side of sides) placeLights(side, [0.34, 0.6, 0.84]);
  for (const corner of corners) placeLights(corner, [0.22, 0.52, 0.82]);

  // Esferas navideñas colgantes con brillo 3D
  const [lx, ly] = swags[0](0.5);
  const [rx, ry] = swags[1](0.5);
  ornament(s, lx, ly + 98 * u, 40 * u, '#d90429', ly);
  ornament(s, rx, ry + 98 * u, 40 * u, '#eab308', ry);
  ornament(s, lx * 0.42, ly + 42 * u, 28 * u, '#38bdf8', ly - 24 * u);
  ornament(s, w - lx * 0.42, ry + 42 * u, 28 * u, '#38bdf8', ry - 24 * u);
  ornament(s, 114 * u, h - 102 * u, 36 * u, '#d90429');
  ornament(s, w - 114 * u, h - 102 * u, 36 * u, '#eab308');

  // Bayas de acebo en las esquinas inferiores
  holly(s, 54 * u, h - 175 * u, 54 * u);
  holly(s, w - 54 * u, h - 175 * u, 54 * u);

  bow(s, w / 2, 66 * u, 140 * u);

  if (s.title) {
    drawTitle(
      s,
      s.title,
      w / 2,
      h - (s.subtitle ? 122 : 84) * u,
      106 * u,
      '#fff4d6',
      w - 310 * u,
    );
  }
  if (s.subtitle) {
    drawSubtitle(s, s.subtitle, w / 2, h - 56 * u, 40 * u, '#bae6fd', w - 340 * u);
  }
}

// =====================================================================
//  3. POSTAL POLAROID — Papel algodón, cinta washi, acebo y sello
// =====================================================================
function polaroidFrame(s: Scene): void {
  const { ctx, w, h, u, assets, random } = s;
  const side = 46 * u;
  const top = 50 * u;
  const bottom = s.landscape ? 205 * u : 245 * u;
  const winW = w - side * 2;
  const winH = h - top - bottom;

  // Cartulina color crema cálido con ventana recortada
  ctx.save();
  ctx.fillStyle = '#fcf6ea';
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  roundRectSubpath(ctx, side, top, winW, winH, 16 * u);
  ctx.fill('evenodd');

  // Textura sutil de papel artesanal en los márgenes
  ctx.fillStyle = 'rgba(130, 95, 58, 0.055)';
  for (let i = 0; i < 160; i++) {
    const x = random() * w;
    const y = random() * h;
    if (x > side && x < side + winW && y > top && y < top + winH) continue;
    circle(ctx, x, y, (1.5 + random() * 3.5) * u);
  }

  // Sombra interior sutil de la foto y doble filo dorado/rojo
  ctx.strokeStyle = 'rgba(30, 20, 12, 0.16)';
  ctx.lineWidth = 4 * u;
  roundRectPath(ctx, side, top, winW, winH, 16 * u);
  ctx.stroke();

  ctx.strokeStyle = '#c9142b';
  ctx.lineWidth = 5 * u;
  roundRectPath(ctx, side - 12 * u, top - 12 * u, winW + 24 * u, winH + 24 * u, 24 * u);
  ctx.stroke();

  ctx.strokeStyle = '#d4a34a';
  ctx.lineWidth = 2.5 * u;
  roundRectPath(ctx, side - 20 * u, top - 20 * u, winW + 40 * u, winH + 40 * u, 30 * u);
  ctx.stroke();
  ctx.restore();

  // Tiras de cinta washi translúcida en las esquinas superiores
  const tapes: Array<[number, number, number, string]> = [
    [side + 54 * u, top + 6 * u, -0.44, 'rgba(217, 4, 41, 0.72)'],
    [w - side - 54 * u, top + 6 * u, 0.44, 'rgba(212, 163, 74, 0.78)'],
  ];
  for (const [tx, ty, rot, color] of tapes) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    roundRectPath(ctx, -68 * u, -20 * u, 136 * u, 40 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-68 * u, -6 * u, 136 * u, 6 * u);
    ctx.restore();
  }

  // Acebo en esquina superior izquierda + destellos dorados en la zona de firma
  holly(s, side + 20 * u, top + winH - 12 * u, 62 * u);
  sparkle(ctx, side + 28 * u, h - bottom * 0.44, 16 * u, '#d4a34a');

  const textCenter = assets ? (w - 190 * u) / 2 + 12 * u : w / 2;
  const textMaxW = assets ? w - 330 * u : w - 160 * u;
  const baseBottom = h - bottom;

  if (s.title) {
    drawTitle(
      s,
      s.title,
      textCenter,
      baseBottom + (s.subtitle ? bottom * 0.46 : bottom * 0.62),
      84 * u,
      '#b30f24',
      textMaxW,
      false,
    );
  }
  if (s.subtitle) {
    drawSubtitle(
      s,
      s.subtitle,
      textCenter,
      baseBottom + bottom * 0.78,
      36 * u,
      '#473528',
      textMaxW,
      false,
    );
  }

  if (assets?.galleta) {
    const cookieW = (s.landscape ? 215 : 250) * u;
    drawBakedSticker(
      ctx,
      assets.galleta,
      w - cookieW - 14 * u,
      h - cookieW * 1.08 + 8 * u,
      cookieW,
      0.14,
    );
  }
}

// =====================================================================
//  4. SANTA & RENO — Taller del Polo Norte con listón de terciopelo
// =====================================================================
function santaFrame(s: Scene): void {
  const { ctx, w, h, u, assets } = s;

  fade(s, 0, 350 * u, 'rgba(3, 9, 26, 0.62)', 'rgba(3, 9, 26, 0)');
  stringLights(s, 18 * u, 56 * u, CLASSIC_LIGHTS, 15 * u);

  if (s.title) {
    const ribW = Math.min(720 * u, w - 100 * u);
    const ribH = 114 * u;
    ribbonBanner(s, w / 2, 174 * u, ribW, ribH);
    drawTitle(s, s.title, w / 2, 198 * u, 70 * u, '#fff8e8', ribW - 120 * u);
  }
  if (s.subtitle) {
    drawSubtitle(
      s,
      s.subtitle,
      w / 2,
      s.title ? 286 * u : 190 * u,
      38 * u,
      '#ffffff',
      w - 160 * u,
    );
  }

  snowDrift(s, 148 * u);

  if (assets) {
    const santaW = (s.landscape ? 360 : 420) * u;
    drawBakedSticker(
      ctx,
      assets.santa,
      w - santaW - 4 * u,
      h - santaW * 1.06 + 22 * u,
      santaW,
      0.04,
    );
    const renoW = (s.landscape ? 310 : 355) * u;
    drawBakedSticker(ctx, assets.reno, 4 * u, h - renoW * 1.06 + 28 * u, renoW, -0.08);
  }
}

// =====================================================================
//  5. CRISTAL NEVADO — Ventana helada, carámbanos y amigos de nieve
// =====================================================================
function snowFrame(s: Scene): void {
  const { ctx, w, h, u, assets, random } = s;

  const frost = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.36,
    w / 2,
    h / 2,
    Math.hypot(w, h) / 2,
  );
  frost.addColorStop(0, 'rgba(186, 230, 253, 0)');
  frost.addColorStop(0.72, 'rgba(186, 230, 253, 0.22)');
  frost.addColorStop(1, 'rgba(224, 242, 254, 0.78)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, w, h);

  fade(s, 0, 380 * u, 'rgba(7, 26, 62, 0.72)', 'rgba(7, 26, 62, 0)');
  icicles(s);

  // Copos en las orillas sin tapar rostros
  for (let i = 0; i < 50; i++) {
    const onSide = i % 3 !== 0;
    const x = onSide ? (i % 2 ? random() * 145 * u : w - random() * 145 * u) : random() * w;
    const y = onSide ? 90 * u + random() * (h - 240 * u) : 88 * u + random() * 190 * u;
    const size = (10 + random() * 24) * u;
    if (Math.abs(x - w / 2) < 350 * u && y > 135 * u && y < 320 * u) continue;
    snowflake(s, x, y, size, 0.5 + random() * 0.45, size > 24 * u);
  }

  if (s.title) {
    drawTitle(s, s.title, w / 2, 224 * u, 102 * u, '#ffffff', w - 140 * u);
  }
  if (s.subtitle) {
    drawSubtitle(
      s,
      s.subtitle,
      w / 2,
      s.title ? 286 * u : 210 * u,
      40 * u,
      '#cdeeff',
      w - 180 * u,
    );
  }

  snowDrift(s, 164 * u);

  if (assets) {
    const snowmanW = (s.landscape ? 330 : 375) * u;
    drawBakedSticker(ctx, assets.muneco, -8 * u, h - snowmanW * 1.06 + 32 * u, snowmanW, -0.05);
    const penguinW = (s.landscape ? 265 : 295) * u;
    drawBakedSticker(
      ctx,
      assets.pinguino,
      w - penguinW - 14 * u,
      h - penguinW * 1.06 - 6 * u,
      penguinW,
      0.08,
    );
  }
}

// =====================================================================
//  6. GALA DORADA — Lujo champagne & medianoche para brindis navideño
// =====================================================================
function goldGalaFrame(s: Scene): void {
  const { ctx, w, h, u, random } = s;

  fade(s, 0, 230 * u, 'rgba(5, 8, 22, 0.72)', 'rgba(5, 8, 22, 0)');
  fade(s, h - 360 * u, h, 'rgba(5, 8, 22, 0)', 'rgba(5, 8, 22, 0.92)');

  // Bokeh dorado suave en los bordes
  for (let i = 0; i < 28; i++) {
    const onLeft = i % 2 === 0;
    const x = onLeft ? random() * 140 * u : w - random() * 140 * u;
    const y = 40 * u + random() * (h - 80 * u);
    const r = (14 + random() * 34) * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 228, 152, 0.36)');
    g.addColorStop(0.6, 'rgba(234, 179, 8, 0.14)');
    g.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = g;
    circle(ctx, x, y, r);
  }

  // Doble filo Art-Deco en oro cepillado
  const gold = ctx.createLinearGradient(0, 0, w, h);
  gold.addColorStop(0, '#fef08a');
  gold.addColorStop(0.3, '#d4a02c');
  gold.addColorStop(0.65, '#fde68a');
  gold.addColorStop(1, '#b8860b');

  const p1 = 30 * u;
  const p2 = 46 * u;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4.5 * u;
  roundRectPath(ctx, p1, p1, w - p1 * 2, h - p1 * 2, 18 * u);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
  ctx.lineWidth = 2 * u;
  roundRectPath(ctx, p2, p2, w - p2 * 2, h - p2 * 2, 10 * u);
  ctx.stroke();

  // Ornamentos geométricos dorados en las 4 esquinas
  const corners: Array<[number, number]> = [
    [p2, p2],
    [w - p2, p2],
    [p2, h - p2],
    [w - p2, h - p2],
  ];
  for (const [cx, cy] of corners) {
    sparkle(ctx, cx, cy, 24 * u, '#fef08a');
  }

  // Estrella guía arriba al centro
  sparkle(ctx, w / 2, p1, 30 * u, '#fef08a');
  sparkle(ctx, w / 2 - 64 * u, p1, 12 * u, '#fde68a');
  sparkle(ctx, w / 2 + 64 * u, p1, 12 * u, '#fde68a');

  // Línea decorativa + texto dorado elegante
  const textY = h - (s.subtitle ? 132 : 96) * u;
  if (s.title || s.subtitle) {
    const lineY = textY - 82 * u;
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 180 * u, lineY);
    ctx.lineTo(w / 2 - 26 * u, lineY);
    ctx.moveTo(w / 2 + 26 * u, lineY);
    ctx.lineTo(w / 2 + 180 * u, lineY);
    ctx.stroke();
    sparkle(ctx, w / 2, lineY, 16 * u, '#fef08a');
  }

  if (s.title) {
    drawTitle(s, s.title, w / 2, textY, 98 * u, '#fef3c7', w - 180 * u);
  }
  if (s.subtitle) {
    drawSubtitle(s, s.subtitle, w / 2, h - 68 * u, 36 * u, '#fde68a', w - 220 * u);
  }
}

// =====================================================================
//  7. ESFERA MÁGICA — Arco festivo con muérdago y placa de latón
// =====================================================================
function snowGlobeFrame(s: Scene): void {
  const { ctx, w, h, u, random } = s;
  const pad = 34 * u;
  const archR = Math.min(w, h) * 0.24;

  // Borde exterior translúcido azul medianoche
  ctx.save();
  ctx.fillStyle = 'rgba(6, 22, 54, 0.86)';
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  roundRectSubpath(ctx, pad, pad, w - pad * 2, h - pad * 2 - 135 * u, archR);
  ctx.fill('evenodd');
  ctx.restore();

  // Resplandor interior del arco
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 6 * u;
  roundRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2 - 135 * u, archR);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.5 * u;
  ctx.setLineDash([4 * u, 14 * u]);
  roundRectPath(ctx, pad - 12 * u, pad - 12 * u, w - (pad - 12 * u) * 2, h - pad * 2 - 111 * u, archR + 10 * u);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ramilletes de acebo en las esquinas superiores
  holly(s, 72 * u, 74 * u, 68 * u);
  holly(s, w - 72 * u, 74 * u, 68 * u);

  // Destellos dorados y copitos en las esquinas
  for (let i = 0; i < 18; i++) {
    const x = 40 * u + random() * (w - 80 * u);
    const y = h - 155 * u + random() * 125 * u;
    sparkle(ctx, x, y, (6 + random() * 10) * u, i % 2 ? '#fde68a' : '#bae6fd');
  }

  // Placa de latón dorado al pie
  const plaqueW = Math.min(680 * u, w - 120 * u);
  const plaqueH = 128 * u;
  const px = (w - plaqueW) / 2;
  const py = h - plaqueH - 28 * u;

  const brass = ctx.createLinearGradient(px, py, px + plaqueW, py + plaqueH);
  brass.addColorStop(0, '#c89b3c');
  brass.addColorStop(0.5, '#f6d77e');
  brass.addColorStop(1, '#b6852a');

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 22 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = brass;
  roundRectPath(ctx, px, py, plaqueW, plaqueH, 24 * u);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#fff5cf';
  ctx.lineWidth = 3 * u;
  roundRectPath(ctx, px + 8 * u, py + 8 * u, plaqueW - 16 * u, plaqueH - 16 * u, 18 * u);
  ctx.stroke();

  if (s.title) {
    drawTitle(
      s,
      s.title,
      w / 2,
      py + (s.subtitle ? 64 : 78) * u,
      62 * u,
      '#1e140a',
      plaqueW - 80 * u,
      false,
    );
  }
  if (s.subtitle) {
    drawSubtitle(
      s,
      s.subtitle,
      w / 2,
      py + 104 * u,
      30 * u,
      '#4a3214',
      plaqueW - 88 * u,
      false,
    );
  }
}

// =====================================================================
//  8. MINIMALISTA — Marco fino limpio + cápsula translúcida editorial
// =====================================================================
function minimalFrame(s: Scene): void {
  const { ctx, w, h, u } = s;
  const edge = 20 * u;

  ctx.save();
  ctx.fillStyle = '#f8fcff';
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  roundRectSubpath(ctx, edge, edge, w - edge * 2, h - edge * 2, 28 * u);
  ctx.fill('evenodd');
  ctx.restore();

  sparkle(ctx, 64 * u, 64 * u, 18 * u, 'rgba(255,255,255,0.85)');
  sparkle(ctx, w - 64 * u, 64 * u, 18 * u, 'rgba(255,255,255,0.85)');

  if (!s.title && !s.subtitle) return;

  const hasBoth = Boolean(s.title && s.subtitle);
  const pillH = hasBoth ? 124 * u : 88 * u;
  const pillW = Math.min(w - 110 * u, 680 * u);
  const px = (w - pillW) / 2;
  const py = h - pillH - 46 * u;

  ctx.save();
  ctx.shadowColor = 'rgba(2, 8, 24, 0.45)';
  ctx.shadowBlur = 24 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = 'rgba(4, 16, 42, 0.78)';
  roundRectPath(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(244, 249, 255, 0.35)';
  ctx.lineWidth = 2.5 * u;
  roundRectPath(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.stroke();

  if (s.title) {
    drawTitle(
      s,
      s.title,
      w / 2,
      hasBoth ? py + 58 * u : py + pillH * 0.63,
      54 * u,
      '#ffffff',
      pillW - 96 * u,
      false,
    );
  }
  if (s.subtitle) {
    drawSubtitle(
      s,
      s.subtitle,
      w / 2,
      hasBoth ? py + 98 * u : py + pillH * 0.6,
      28 * u,
      '#bae6fd',
      pillW - 104 * u,
      false,
    );
  }
}

// =====================================================================
//  Primitivas artísticas reutilizables
// =====================================================================

function curve(a: Point, control: Point, b: Point): Curve {
  return (t) => {
    const k = 1 - t;
    return [
      k * k * a[0] + 2 * k * t * control[0] + t * t * b[0],
      k * k * a[1] + 2 * k * t * control[1] + t * t * b[1],
    ];
  };
}

function pine(
  { ctx, random }: Scene,
  path: Curve,
  length: number,
  thickness: number,
  frosted = false,
): void {
  const greens = ['#082e1d', '#0d4a2f', '#146640', '#1e8451', '#2da063'];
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
        const reach = thickness * (0.3 + random() * 0.56) * (1 - layer * 0.08);
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      }
    }
    ctx.stroke();
  }

  // Puntas ligeramente escarchadas de nieve
  if (frosted) {
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.38)';
    ctx.lineWidth = Math.max(1, thickness * 0.045);
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 3) {
      const [x, y] = path(i / steps);
      const angle = random() * Math.PI * 2;
      const reach = thickness * (0.45 + random() * 0.35);
      ctx.moveTo(x + Math.cos(angle) * reach * 0.55, y + Math.sin(angle) * reach * 0.55);
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    ctx.stroke();
  }
}

function bulb({ ctx, u }: Scene, x: number, y: number, r: number, color: string): void {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
  glow.addColorStop(0, `${color}d8`);
  glow.addColorStop(0.4, `${color}44`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  circle(ctx, x, y, r * 3.6);

  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(x - r * 0.38, y - r * 1.24, r * 0.76, r * 0.52);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.76, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.25, y - r * 0.28, Math.max(u, r * 0.16), r * 0.34, 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function stringLights(
  s: Scene,
  top: number,
  sag: number,
  palette: readonly string[],
  bulbR: number,
): void {
  const { ctx, w, u } = s;
  const spans = w > s.h ? 5 : 3;
  const span = w / spans;
  let color = 0;
  for (let i = 0; i < spans; i++) {
    const path = curve([i * span, top], [(i + 0.5) * span, top + sag * 2], [(i + 1) * span, top]);
    ctx.strokeStyle = '#12263a';
    ctx.lineWidth = 5 * u;
    ctx.beginPath();
    ctx.moveTo(i * span, top);
    ctx.quadraticCurveTo((i + 0.5) * span, top + sag * 2, (i + 1) * span, top);
    ctx.stroke();
    for (const t of [0.16, 0.39, 0.62, 0.85]) {
      const [x, y] = path(t);
      bulb(s, x, y + 18 * u, bulbR, palette[color++ % palette.length]);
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
    ctx.strokeStyle = '#f3d479';
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    ctx.moveTo(x, hangFrom);
    ctx.lineTo(x, y - r);
    ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = color;
  circle(ctx, x, y, r);
  ctx.restore();

  const shine = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, 0, x, y, r);
  shine.addColorStop(0, 'rgba(255,255,255,0.82)');
  shine.addColorStop(0.32, 'rgba(255,255,255,0.12)');
  shine.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = shine;
  circle(ctx, x, y, r);

  // Banda ecuatorial brillante sutil
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.45)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0.25, Math.PI - 0.25);
  ctx.stroke();

  ctx.fillStyle = '#e8c872';
  roundRectPath(ctx, x - r * 0.26, y - r * 1.22, r * 0.52, r * 0.3, 4 * u);
  ctx.fill();
}

function bow({ ctx, u }: Scene, x: number, y: number, size: number): void {
  const loop = (direction: 1 | -1) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + direction * size * 0.5,
      y - size * 0.62,
      x + direction * size,
      y - size * 0.3,
      x + direction * size * 0.8,
      y + size * 0.08,
    );
    ctx.bezierCurveTo(
      x + direction * size * 0.66,
      y + size * 0.34,
      x + direction * size * 0.3,
      y + size * 0.2,
      x,
      y,
    );
    ctx.fill();
  };
  const tail = (direction: 1 | -1) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + direction * size * 0.62, y + size * 0.88);
    ctx.lineTo(x + direction * size * 0.38, y + size * 0.74);
    ctx.lineTo(x + direction * size * 0.24, y + size * 0.98);
    ctx.closePath();
    ctx.fill();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 22 * u;
  ctx.shadowOffsetY = 8 * u;
  ctx.fillStyle = '#9b0d1f';
  tail(1);
  tail(-1);
  ctx.fillStyle = '#d90429';
  loop(1);
  loop(-1);
  ctx.fillStyle = '#f43f5e';
  circle(ctx, x, y, size * 0.17);
  ctx.restore();
}

function ribbonBanner({ ctx, u }: Scene, x: number, y: number, width: number, height: number): void {
  const left = x - width / 2;
  const right = x + width / 2;
  const top = y - height / 2;
  const bottom = y + height / 2;
  const notch = 38 * u;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24 * u;
  ctx.shadowOffsetY = 10 * u;
  const grad = ctx.createLinearGradient(left, top, right, bottom);
  grad.addColorStop(0, '#b90e24');
  grad.addColorStop(0.5, '#e0182f');
  grad.addColorStop(1, '#a90d20');
  ctx.fillStyle = grad;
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
  ctx.lineWidth = 3.5 * u;
  for (const line of [top + 11 * u, bottom - 11 * u]) {
    ctx.beginPath();
    ctx.moveTo(left + 26 * u, line);
    ctx.lineTo(right - 26 * u, line);
    ctx.stroke();
  }
}

function snowDrift({ ctx, w, h, u }: Scene, depth: number): void {
  const fill = ctx.createLinearGradient(0, h - depth, 0, h);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(1, '#c8e2f7');
  ctx.save();
  ctx.shadowColor = 'rgba(12,44,102,0.38)';
  ctx.shadowBlur = 30 * u;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h - depth * 0.9);
  ctx.bezierCurveTo(
    w * 0.18,
    h - depth * 1.25,
    w * 0.32,
    h - depth * 0.25,
    w * 0.52,
    h - depth * 0.45,
  );
  ctx.bezierCurveTo(
    w * 0.72,
    h - depth * 0.65,
    w * 0.84,
    h - depth * 1.15,
    w,
    h - depth * 0.75,
  );
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function icicles({ ctx, w, u, random }: Scene): void {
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

function snowflake(
  { ctx }: Scene,
  x: number,
  y: number,
  size: number,
  alpha: number,
  ornate = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = Math.max(1, size * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size);
    ctx.moveTo(0, -size * 0.56);
    ctx.lineTo(size * 0.25, -size * 0.8);
    ctx.moveTo(0, -size * 0.56);
    ctx.lineTo(-size * 0.25, -size * 0.8);
    if (ornate) {
      ctx.moveTo(0, -size * 0.3);
      ctx.lineTo(size * 0.18, -size * 0.46);
      ctx.moveTo(0, -size * 0.3);
      ctx.lineTo(-size * 0.18, -size * 0.46);
    }
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.restore();
}

function sparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
  ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
  ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
  ctx.fill();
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
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.moveTo(size * 0.12, 0);
    ctx.lineTo(size * 1.05, 0);
    ctx.stroke();
    ctx.restore();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 12 * u;
  leaf(-0.2, '#17744a');
  leaf(1.4, '#10583a');
  ctx.restore();
  for (const [dx, dy] of [
    [0, -0.12],
    [0.24, 0.12],
    [-0.08, 0.22],
  ]) {
    ctx.fillStyle = '#e0182f';
    circle(ctx, x + dx * size, y + dy * size, size * 0.18);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    circle(ctx, x + (dx - 0.05) * size, y + (dy - 0.05) * size, size * 0.05);
  }
}

function drawBakedSticker(
  ctx: CanvasRenderingContext2D,
  stickerCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  tilt: number,
): void {
  const height = width * (stickerCanvas.height / stickerCanvas.width);
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.rotate(tilt);
  ctx.drawImage(stickerCanvas, -width / 2, -height / 2, width, height);
  ctx.restore();
}

// ---------- Tipografía adaptable y utilidades ----------

function titleFontSpec(style: FrameFontStyle): string {
  if (style === 'modern') return `800 {size}px ${SANS}`;
  if (style === 'editorial') return `700 {size}px ${SERIF}`;
  return `italic 700 {size}px ${SERIF}`;
}

function subtitleFontSpec(style: FrameFontStyle): string {
  if (style === 'editorial') return `600 {size}px ${SERIF}`;
  return `700 {size}px ${SANS}`;
}

function drawTitle(
  s: Scene,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth: number,
  shadow = true,
): void {
  writeFitted(
    s.ctx,
    text,
    x,
    y,
    titleFontSpec(s.fontStyle),
    size,
    color,
    maxWidth,
    shadow ? 22 * s.u : 0,
  );
}

function drawSubtitle(
  s: Scene,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth: number,
  shadow = true,
): void {
  if (!text) return;
  writeFitted(
    s.ctx,
    text,
    x,
    y,
    subtitleFontSpec(s.fontStyle),
    size,
    color,
    maxWidth,
    shadow ? 14 * s.u : 0,
  );
}

function writeFitted(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontTemplate: string,
  size: number,
  color: string,
  maxWidth: number,
  blur: number,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  let px = Math.round(size);
  ctx.font = fontTemplate.replace('{size}', String(px));
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth && measured > 0) {
    px = Math.max(12, Math.floor((px * maxWidth) / measured));
    ctx.font = fontTemplate.replace('{size}', String(px));
  }
  if (blur > 0) {
    ctx.shadowColor = 'rgba(2, 8, 24, 0.88)';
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

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  roundRectSubpath(ctx, x, y, w, h, r);
}

/** Compatible con iOS antiguos donde ctx.roundRect puede no estar disponible. */
function roundRectSubpath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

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
