// WhatsApp necesita la dirección completa de la imagen para mostrar la vista previa.
// Después de compilar, cambia "/invitacion.jpg" por "https://tu-sitio.com/invitacion.jpg".
// La dirección se toma de SITE_URL (o de la que dan Vercel y Netlify solos).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const indexPath = new URL('../dist/xmass-2026/browser/index.html', import.meta.url);
const vercelHost = process.env['VERCEL_PROJECT_PRODUCTION_URL'];
const site = (
  process.env['SITE_URL'] ||
  (vercelHost ? `https://${vercelHost}` : '') ||
  process.env['URL'] ||
  ''
).replace(/\/$/, '');

if (!site) {
  console.log('Sin SITE_URL: la vista previa de WhatsApp usará una ruta relativa.');
} else if (existsSync(indexPath)) {
  const html = readFileSync(indexPath, 'utf8')
    .replace('content="/invitacion.jpg"', `content="${site}/invitacion.jpg"`)
    .replace(
      '<meta property="og:type"',
      `<meta property="og:url" content="${site}/">\n  <meta property="og:type"`,
    );
  writeFileSync(indexPath, html);
  console.log(`Vista previa para compartir apuntando a ${site}`);
}
