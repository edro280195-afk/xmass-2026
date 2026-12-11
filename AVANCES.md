# Avances del Proyecto — Navidad 2026

Documento vivo de seguimiento: objetivo, estado técnico, pantallas y pendientes.

Última actualización: 10 de diciembre de 2026.

---

## 1. Objetivo de la Página

Una aplicación web (**Navidad 2026**) para que cualquier familia organice su Nochebuena sin el caos de los mensajes sueltos y sin que la carga caiga en una sola persona. Es gratis: un regalo para las familias de Nuevo Laredo.

### Qué resuelve
- **Cada familia, su propia Navidad:** quien la crea recibe un código y un QR para invitar. Nadie ve nada de otra familia.
- **Participación en equipo:** cada casa participa con su apellido y un **apodo navideño** (sugerido o inventado), un escudo y un color.
- **Acceso sin fricción:** sin correos ni contraseñas. Se entra con el QR o el código, se elige la casa y la persona, y se escribe un **PIN de 4 dígitos**.
- **Tres preguntas en la primera pantalla:** cuándo y dónde, quién va, y qué te toca a ti.

---

## 2. Identidad Visual

Reglas completas en [DESIGN_RULES.md](./DESIGN_RULES.md). Decisiones del rediseño:

- Pocas cajas: listas con líneas finas y mucho aire. La única caja grande se reserva para **Lo tuyo** y avisos importantes.
- **Un solo botón rojo por pantalla**, el de la acción principal.
- Tipografía grande (Playfair Display para títulos, Plus Jakarta Sans para el resto).
- Sin etiquetas decorativas, contadores ni porcentajes. Los textos hablan como persona.
- Cero emojis, íconos SVG propios, botones de al menos 44 × 44 px.
- Portada: la foto de la familia; mientras no haya, una escena nevada dibujada.

---

## 3. Pantallas

| Ruta | Qué hace |
| :--- | :--- |
| `/bienvenida` | 3 pantallas con gesto de deslizar y estela de escarcha |
| `/login` | Crear la Navidad de tu familia, o entrar con código: elegir casa y persona, PIN |
| `/` | Inicio: fecha y lugar con mapa, **Lo tuyo**, quién va, avisos y fotos |
| `/invitacion` | Mandar el enlace por WhatsApp, Messenger u otra app; o enseñar el QR |
| `/compras` | La lista: escribir y dar Enter (varias con comas o pegadas), ideas con un toque, apartar, palomear, y compartirla como mensaje o como foto |
| `/intercambio` | Amigo secreto: cada quien confirma (o alguien de su casa por él), solo los confirmados entran al sorteo, y listas de regalos sin límite; a quien regala le salen en grande, con foto |
| `/fotos` | Cámara con marco navideño en vivo, subir de la galería (con marco), álbum, compartir y portada |
| `/reunion` | La noche: quién va de tu casa, plan por horas y resumen de asistencia |
| `/actividades` | Juegos y materiales que hacen falta |
| `/gastos` | Total, cuánto toca por adulto y cómo quedar a mano |
| `/playlist` | Canciones de la familia con muestras y corazones, pasarlas a Spotify en tres pasos (con Tune My Music) y compartir la playlist |
| `/admin` | Organizador: invitar, datos de la fiesta, familias con sus PIN y borrar la celebración |
| `/privacidad` | Aviso de privacidad en palabras sencillas |

---

## 4. Seguridad

- Cada celebración tiene su **código de invitación**; sin él no se ve nada. Todo lo guardado pertenece a una celebración y la API nunca mezcla dos (probado con 105 intentos de ver, cambiar y borrar cosas de otra familia).
- Límite de intentos para PIN y códigos equivocados, y para crear celebraciones.
- Solo el organizador ve los PIN, cambia los datos de la fiesta, hace el sorteo y puede borrar todo.
- En el amigo secreto, alguien de la misma casa puede ver a quién le toca a un familiar que no usa celular. Nadie más, ni el organizador.
- Cada quien puede agregar personas a su propia casa, pero no nombrar organizadores.
- Al pegar un enlace de tienda, la API solo visita direcciones públicas de internet.
- Los enlaces de las fotos van firmados; en Cloudinary el nombre es al azar.
- En producción la API no arranca sin `JWT_SECRET`.

---

## 5. Estado Técnico

| Componente | Tecnología | Estado | Repositorio |
| :--- | :--- | :--- | :--- |
| **Web** | Angular 21 + Tailwind CSS v4 + app instalable | Publicada en Vercel | `edro280195-afk/xmass-2026` |
| **API** | NestJS 12 + Drizzle ORM | Publicada en Render | `edro280195-afk/xmass-api` |
| **Base de datos** | PostgreSQL en Neon | Se actualiza sola al arrancar la API, sin borrar datos | Credenciales solo en `.env` |
| **Fotos** | Cloudinary | Configurado | Pasos en [README.md](./README.md) |
| **Música** | Catálogo público de Apple para buscar | No necesita cuentas ni llaves | |

Por qué no se usa la cuenta de Spotify: Spotify solo deja conectar 5 personas a una app como esta y pide que el dueño pague Premium. Cada familia puede pegar el enlace de su propia playlist.

---

## 6. Avisos al celular

Cada persona los activa desde la invitación del inicio, la lista o su perfil. En iPhone primero hay que instalar la app.

| Cuándo avisa | Detalle |
| :--- | :--- |
| Cambia la lista de compras | Espera 45 segundos y junta todo en un solo aviso. No te avisa de lo tuyo |
| Alguien confirma o dice que no va | Igual, juntado |
| Se hace el sorteo o publican un anuncio | Al momento |
| Sorpresa del día | Cuenta regresiva, chiste o dato, una vez al día entre 11 a.m. y 7 p.m. Se puede apagar |

Como el servidor gratuito se duerme, un reloj en GitHub (`.github/workflows/aviso-del-dia.yml` en la API) lo despierta cada hora en noviembre y diciembre. Las llaves de los avisos se crean solas y viven en la base de datos: no hay variables nuevas que configurar.

---

## 7. Marcos de las fotos

Se dibujan en el celular antes de subir (`features/photos/frames.ts`), con personajes propios en `public/marcos/`:

| Marco | Qué trae |
| :--- | :--- |
| Guirnalda | Pino, luces, esferas y moño |
| Santa | Santa y el reno sobre la nieve, serie de luces |
| Nevado | Carámbanos, copos, muñeco de nieve y pingüino |
| Recuerdo | Foto instantánea con galleta de jengibre |

Cada uno escribe "Navidad 2026" y el apodo de la familia que toma la foto.

---

## 8. Pendientes

- Probar en celulares reales: la cámara, instalar la app y recibir avisos (Android e iPhone) y compartir un producto desde Mercado Libre o Amazon hacia la app (solo funciona en Android).
- Poner un contacto responsable en el aviso de privacidad antes de repartirla.
- Borrar de Render las variables que ya no se usan (`INVITE_REQUIRED`, `SPOTIFY_*`).
- Mercado Libre no deja tomar la foto del producto: la persona puede ponerle una propia.
