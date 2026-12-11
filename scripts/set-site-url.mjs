// WhatsApp necesita la dirección completa de la imagen para mostrar la vista previa.
// Después de compilar, cambia "/invitacion.jpg" por "https://tu-sitio.com/invitacion.jpg".
// La dirección se toma de SITE_URL (o de la que dan Vercel y Netlify solos).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const indexPath = new URL('../dist/xmass-2026/browser/index.html', import.meta.url);
const offlinePath = new URL('../dist/xmass-2026/browser/ngsw.json', import.meta.url);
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

  // La app instalada comprueba la huella de cada archivo: como se cambió
  // index.html, hay que anotar la nueva o dejaría de guardarse.
  if (existsSync(offlinePath)) {
    const offline = JSON.parse(readFileSync(offlinePath, 'utf8'));
    offline.hashTable['/index.html'] = createHash('sha1').update(html).digest('hex');
    writeFileSync(offlinePath, JSON.stringify(offline, null, 2));
  }
  console.log(`Vista previa para compartir apuntando a ${site}`);
}
