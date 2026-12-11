# Navidad 2026

La app para organizar la Nochebuena en familia: cuándo y dónde, quién va, qué le toca a cada quien, el amigo secreto, las fotos y la música. Es gratis, y cada familia tiene su propia celebración, separada de las demás.

- Web: Angular 21 + Tailwind CSS 4 (este repositorio). Se puede instalar en el celular como app.
- API: NestJS + Drizzle + PostgreSQL en Neon (repositorio `xmass-api`).

Objetivo y estado en [AVANCES.md](./AVANCES.md). Reglas de diseño en [DESIGN_RULES.md](./DESIGN_RULES.md).

## Cómo la usa una familia

1. Alguien abre la web y toca **Crear la Navidad de mi familia**. Queda como organizador.
2. La app le muestra un código QR y un código escrito. Les toma captura o los comparte.
3. Los demás escanean el QR (o escriben el código), registran su casa y listo.

## Correrla en tu computadora

**Ojo:** si el `.env` de `xmass-api` tiene la base de datos publicada, lo que pruebes se guarda ahí. Para jugar sin miedo, pon en `DATABASE_URL` una rama de prueba de Neon.

En una terminal, la API:

```powershell
cd C:\Codigos\xmass\xmass-api
```

```powershell
npm run db:migrate
```

```powershell
npm run start:dev
```

En otra terminal, la web:

```powershell
cd C:\Codigos\xmass\xmass-2026
```

```powershell
npm start
```

## Publicarla

Ya está publicada en `https://xmass-2026.vercel.app` (web) y `https://xmass-api.onrender.com` (API). Cada vez que se sube un cambio a `main`, se publica solo.

### La API (Render)

| Ajuste | Valor |
| :--- | :--- |
| Comando de compilación | `npm install --include=dev && npm run build` |
| Comando de arranque | `npm run start:prod` |

Al arrancar, la API pone al día la base de datos: solo agrega lo que falte, no borra datos.

Variables de entorno (se escriben en el panel del hosting, nunca en Git):

| Variable | Qué poner |
| :--- | :--- |
| `DATABASE_URL` | La cadena de conexión de Neon |
| `JWT_SECRET` | Un texto largo y al azar. Sin él la API no arranca en producción |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | La dirección pública de la web |
| `TRUST_PROXY_HOPS` | `2` |
| `CLOUDINARY_URL` | Dónde se guardan las fotos (ver abajo) |

`INVITE_REQUIRED` y las tres `SPOTIFY_*` ya no se usan: se pueden borrar de Render.

#### Las fotos (Cloudinary, plan gratis)

1. Entra a [cloudinary.com](https://cloudinary.com) y crea tu cuenta o inicia sesión.
2. En el panel, busca **API Keys** y copia la **API environment variable**. Se ve así: `cloudinary://llave:secreto@nube`.
3. Pégala en `CLOUDINARY_URL`. Copia solo desde `cloudinary://`, sin el `CLOUDINARY_URL=` de adelante.

Sin esa variable la app funciona igual, pero las fotos se guardan en la base de datos y caben muy pocas.

### La web (Vercel)

[vercel.json](./vercel.json) ya manda `/api/*` hacia la API de Render. Si usas otro hosting, define `SITE_URL` con la dirección pública antes de compilar (para la vista previa al compartir el enlace) y redirige `/api/*` hacia la API.

## Qué aguanta gratis

Las cifras son de cada servicio en diciembre de 2026 y pueden cambiar.

| Servicio | Límite | Qué se nota |
| :--- | :--- | :--- |
| [Render](https://render.com/docs/free) | Se duerme tras 15 minutos sin visitas; 750 horas al mes | La primera visita después de un rato tarda hasta un minuto |
| [Neon](https://neon.com/pricing) | 1 GB de base de datos | De sobra para texto. Si se llena, deja de guardar cambios |
| [Cloudinary](https://cloudinary.com/pricing) | 25 créditos al mes (1 crédito = 1 GB guardado o descargado) | Es lo primero que se llenaría. Cada familia tiene tope de 200 fotos |

## Pruebas

```powershell
npm test
```
