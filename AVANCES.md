# Avances del Proyecto — Navidad 2026

Documento vivo de seguimiento: objetivo, estado técnico, pantallas y pendientes.

Última actualización: 10 de diciembre de 2026.

---

## 1. Objetivo de la Página

Crear una aplicación web familiar (**Navidad 2026**, reunión del **24 de diciembre**) que elimine el caos anual de organizar todo por mensajes sueltos y evite que la carga recaiga en una sola persona.

### Qué resuelve
- **Participación en equipo:** cada familia participa con su apellido y un **apodo navideño** (sugerido o inventado), un escudo y un color.
- **Acceso sin fricción:** sin correos ni contraseñas. Se entra con el enlace de invitación, se elige la casa y la persona, y se escribe un **PIN de 4 dígitos**.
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
| `/login` | Código de invitación, elegir casa y persona, PIN; registro de familia en 3 pasos |
| `/` | Inicio: fecha y lugar con mapa, **Lo tuyo**, quién va, avisos y fotos |
| `/compras` | La lista: apartar, marcar comprado y mandar el costo a gastos |
| `/intercambio` | Amigo secreto: apuntarse, lista de deseos, abrir la caja de regalo |
| `/fotos` | Cámara con marco navideño en vivo, subir de la galería (con marco), álbum, compartir y portada |
| `/reunion` | La noche: quién va de tu casa, plan por horas y resumen de asistencia |
| `/actividades` | Juegos y materiales que hacen falta (sin votaciones este año) |
| `/gastos` | Total, cuánto toca por adulto y cómo quedar a mano |
| `/playlist` | Buscar canciones, escuchar muestras, corazones y Spotify opcional |
| `/admin` | Organizador: invitar, datos de la fiesta y familias con sus PIN |

---

## 4. Seguridad

- Sin el **código de invitación** no se puede ver la lista de familias, registrarse ni entrar. Durante las pruebas se puede apagar con `INVITE_REQUIRED=false` en la API (la web entonces va directo a elegir casa); hay que volver a encenderlo antes de compartir la web.
- Sin sesión solo se ve el nombre y la fecha de la fiesta. La dirección y los nombres requieren entrar.
- Límite de intentos: tras varios PIN equivocados se bloquea 10 minutos.
- Solo el organizador ve los PIN, cambia los datos de la fiesta y hace el sorteo.
- Cada familia solo anota gastos a su nombre.
- Los enlaces de las fotos van firmados; en Cloudinary el nombre es al azar e imposible de adivinar.
- En producción la API no arranca sin `JWT_SECRET`.

---

## 5. Estado Técnico

| Componente | Tecnología | Estado | Repositorio |
| :--- | :--- | :--- | :--- |
| **Web** | Angular 21 + Tailwind CSS v4 | Compila y pasa pruebas | `edro280195-afk/xmass-2026` |
| **API** | NestJS 12 + Drizzle ORM | Compila y pasa pruebas | `edro280195-afk/xmass-api` |
| **Base de datos** | PostgreSQL en Neon | Limpiada el 10-dic-2026: solo queda la cuenta del organizador | Credenciales solo en `.env` |
| **Fotos** | Cloudinary | Programado; falta poner `CLOUDINARY_URL` | Pasos en [README.md](./README.md) |
| **Spotify** | Spotify Web API | Falta autorizar la cuenta desde la pantalla de Música | |
| **Publicación** | Vercel + hosting de Node | Preparada, **todavía no publicada** | Pasos en [README.md](./README.md) |

---

## 6. Marcos de las fotos

Se dibujan en el celular antes de subir (`features/photos/frames.ts`), con personajes propios en `public/marcos/`:

| Marco | Qué trae |
| :--- | :--- |
| Guirnalda | Pino, luces, esferas y moño |
| Santa | Santa y el reno sobre la nieve, serie de luces |
| Nevado | Carámbanos, copos, muñeco de nieve y pingüino |
| Recuerdo | Foto instantánea con galleta de jengibre |

Cada uno escribe "Navidad 2026" y el apodo de la familia que toma la foto.

---

## 7. Pendientes

- Poner `CLOUDINARY_URL` para las fotos.
- Publicar la API y la web (ver README).
- Probar la cámara en un celular real (hace falta que la web esté publicada con `https`).
- Registrar a las familias, poner la dirección real, armar el plan de la noche y subir la foto de portada.
- Mandar la invitación por WhatsApp y hacer el sorteo cuando todos se apunten.
- Autorizar Spotify (opcional).
