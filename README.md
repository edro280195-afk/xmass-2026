# Navidad 2026

La app de la familia para organizar la Nochebuena: cuándo y dónde, quién va y qué le toca a cada quien.

- Web: Angular 21 + Tailwind CSS 4 (este repositorio).
- API: NestJS + Drizzle + PostgreSQL en Neon (repositorio `xmass-api`).

Objetivo y estado en [AVANCES.md](./AVANCES.md). Reglas de diseño en [DESIGN_RULES.md](./DESIGN_RULES.md).

## Correrla en tu computadora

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

Para entrar se necesita el código de invitación. Este comando (en `xmass-api`) muestra el código y el enlace:

```powershell
npm run invitacion
```

## Publicarla

### 1. La API (Render, Railway o cualquier hosting de Node 22)

| Ajuste | Valor |
| :--- | :--- |
| Comando de compilación | `npm install --include=dev && npm run build` |
| Comando de arranque | `npm run start:prod` |

Variables de entorno (se escriben en el panel del hosting, nunca en Git):

| Variable | Qué poner |
| :--- | :--- |
| `DATABASE_URL` | La cadena de conexión de Neon |
| `JWT_SECRET` | Un texto nuevo, largo y al azar. Sin él la API no arranca en producción |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | La dirección pública de la web, por ejemplo `https://navidad.vercel.app` |
| `TRUST_PROXY_HOPS` | `2` |
| `INVITE_REQUIRED` | Opcional. Sin ella (o en `true`) la API exige el código de invitación. Con `false` deja de pedirlo: úsalo solo mientras pruebas y antes de compartir la web quítala o ponla en `true` |
| `CLOUDINARY_URL` | Dónde se guardan las fotos (ver abajo) |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` | Opcionales. La dirección de regreso es `https://TU-API/api/playlist/spotify/callback` y también hay que registrarla en Spotify |

#### Las fotos (Cloudinary, plan gratis)

1. Entra a [cloudinary.com](https://cloudinary.com) y crea tu cuenta o inicia sesión.
2. En el panel, busca **API Keys** y copia la **API environment variable**. Se ve así: `cloudinary://llave:secreto@nube`.
3. Pégala en `CLOUDINARY_URL`: en Render para producción y, si quieres probar en tu compu, en `xmass-api/.env`. Copia solo desde `cloudinary://`, sin el `CLOUDINARY_URL=` de adelante.

Sin esa variable la app funciona igual, pero las fotos se guardan en la base de datos y caben muy pocas.

### 2. La web (Vercel)

1. En [vercel.json](./vercel.json) cambia `CAMBIA-ESTO-POR-TU-API.onrender.com` por la dirección real de tu API.
2. Sube el repositorio e impórtalo en Vercel. No hay que configurar nada más.

Si usas otro hosting, define `SITE_URL` con la dirección pública antes de compilar para que WhatsApp muestre la imagen de la invitación, y redirige `/api/*` hacia la API.

### 3. Antes de mandar la invitación

- [ ] Si apagaste el código con `INVITE_REQUIRED=false`, quita la variable (o ponla en `true`) en Render y redespliega la API. Mientras esté apagada, cualquiera con la dirección de la web ve los nombres de las familias y puede registrar una nueva.
Entra con tu enlace (`https://tu-web/?invitacion=CODIGO`) y revisa:

- [ ] La dirección real y la hora, en **Más → Organizador → La fiesta**.
- [ ] El plan de la noche.
- [ ] Una foto de la familia como portada: súbela en **Fotos** y toca **Usar de portada**.
- [ ] Que tu PIN no sea uno fácil de adivinar.

Después, en **Organizador → Invitar**, toca **Mandar por WhatsApp**.

## Pruebas

```powershell
npm test
```
