# Reglas de Diseño y Desarrollo — Navidad 2026

Este documento establece los principios obligatorios de diseño, experiencia de usuario y desarrollo para todo el proyecto **Navidad 2026**. Cualquier nueva pantalla, componente o ajuste debe respetar estas reglas sin excepción.

---

## 1. Cero Emojis
- **Regla estricta:** Está prohibido usar emojis Unicode en la interfaz, textos, botones, badges, tarjetas, títulos, tooltips o estados.
- **Alternativa obligatoria:** Utilizar exclusivamente **íconos vectoriales SVG** limpios y consistentes (trazo fino/editorial o micro-ilustraciones SVG personalizadas) con paleta coherente con el tema navideño.

## 2. Mobile First Estricto
- Toda vista se diseña y valida **primero para pantallas móviles** (`360px` – `430px`), priorizando legibilidad, respiro visual y comodidad con una sola mano (pulgar).
- Las áreas táctiles interactivas deben ser cómodas (mínimo `44px × 44px`).
- Soportar gestos naturales en móvil donde tenga sentido (por ejemplo, deslizar/swipe horizontal entre pasos o cards).
- Escalar progresivamente a tablet y escritorio sin perder la jerarquía ni la limpieza visual.

## 3. Altamente Interactiva y Animada
- Cada transición entre pasos o cards de un flujo guiado debe ser **horizontal y direccional** (hacia la izquierda al avanzar, hacia la derecha al retroceder), acompañada de un efecto orgánico de **estela de escarcha de hielo y nieve** que queda flotando al desaparecer la tarjeta.
- Incorporar micro-interacciones físicas (respuesta al toque/clic, brillo sutil en botones, barras de progreso fluidas, elementos interactivos con retroalimentación inmediata).
- Todas las animaciones deben mantenerse fluidas (`60 fps`), priorizando `transform`, `opacity` y `<canvas>` optimizado, respetando `prefers-reduced-motion` cuando corresponda.

## 4. Atmósfera Navideña Realista — Noche Navideña Fría (Estética 2000s Polar)
- **Inspiración visual:** Comerciales navideños clásicos de los años 2000 (noche polar ártica, luz de luna fría, osos polares bajo cielo azul profundo, destellos helados y acentos rojo bufanda icónico).
- **Paleta oficial del proyecto:**
  - **Cielo polar nocturno (fondos):** `#03091a`, `#071a3e`, `#0c2c66` (azul medianoche profundo a azul cobalto ártico).
  - **Brillo glaciar / luz de luna:** `#38bdf8`, `#7dd3fc`, `#bae6fd` (azul hielo y reflejos escarchados).
  - **Blanco nieve (tipografía principal y brillos):** `#f8fcff`, `#ffffff`.
  - **Rojo navideño icónico (acentos principales, CTAs, detalles festivos):** `#d90429`, `#ef233c`, `#f43f5e`.
  - **Superficies de vidrio escarchado (frosted glass):** fondos azul glaciar translúcidos con borde fino helado (`rgba(186, 230, 253, 0.24)`) y brillo superior sutil.
- **Nieve realista:** Renderizada en `<canvas>` con física natural: múltiples capas de profundidad (paralaje), copos blanco hielo luminosos y bokeh en primer plano, viento orgánico suave, cielo estrellado sutil y caída continua a 60 fps.
- **Serie de luces navideñas realista:** Cable curvo natural (catenaria SVG) con portalámparas detallados, bombillas de vidrio tipo C9 con filamento interno brillante en paleta fría/festiva (blanco hielo, azul glaciar, rojo navideño, cian escarcha) y halo luminoso orgánico escalonado.
- **Tipografía:** Combinación editorial limpia (`Playfair Display` + `Plus Jakarta Sans`).

## 5. Desarrollo Elemento por Elemento
- Construir, revisar y aprobar **una vista o elemento a la vez** antes de pasar al siguiente.
- Priorizar calidad visual, pulido de animaciones y experiencia móvil real sobre velocidad o volumen de pantallas.

## 6. Seguridad de Credenciales
- Nunca commitear archivos `.env`, `neondb.txt`, `spotify.txt` ni credenciales o tokens en ningún repositorio.
- Mantener todas las claves únicamente en `.env` (ignorado por Git) y documentar solo las variables vacías en `.env.example`.
