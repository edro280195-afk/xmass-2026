import { ChangeDetectionStrategy, Component } from '@angular/core';

/** El aviso de privacidad, en palabras de todos los días. */
@Component({
  selector: 'app-privacy-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <p class="lede">
      Esta app es un regalo: no cuesta, no tiene publicidad y no vendemos ni compartimos tu
      información.
    </p>

    <h2 class="heading mt-7 !text-xl">Qué guardamos</h2>
    <p class="mt-2 leading-relaxed">
      Lo que ustedes escriben: los nombres de su casa y su PIN, quién va, qué lleva cada quien, los
      gastos, las listas de regalos, las fotos y las canciones. No pedimos correo, teléfono ni
      datos de tarjetas.
    </p>
    <p class="mt-2 leading-relaxed">
      Si activas los avisos, guardamos la dirección que tu navegador crea para poder mandártelos.
      Los apagas cuando quieras desde tu perfil.
    </p>

    <h2 class="heading mt-7 !text-xl">Quién lo puede ver</h2>
    <p class="mt-2 leading-relaxed">
      Solo quien entre con el código de invitación de tu familia. Las demás familias no pueden ver
      nada de la tuya.
    </p>
    <p class="mt-2 leading-relaxed">
      Cuida ese código: quien lo tenga puede entrar. Si llegó a quien no debía, quien organiza lo
      puede cambiar. Quien organiza también puede ver los PIN de las casas, así que no uses el de tu
      banco.
    </p>

    <h2 class="heading mt-7 !text-xl">Dónde se guarda</h2>
    <p class="mt-2 leading-relaxed">
      En los servicios de internet con los que funciona la app: Vercel, Render, Neon y Cloudinary.
    </p>
    <p class="mt-2 leading-relaxed">
      Cuando buscas una canción, la búsqueda se hace en el catálogo de Apple. Cuando pegas el enlace
      de una tienda, nuestro servidor visita esa página para traer el nombre y la foto del producto.
    </p>

    <h2 class="heading mt-7 !text-xl">Cómo se borra</h2>
    <p class="mt-2 leading-relaxed">
      Puedes quitar tus regalos, canciones y fotos cuando quieras. Quien organiza puede quitar
      personas o casas, y también borrar la celebración completa: se va todo y no se puede
      recuperar.
    </p>

    <h2 class="heading mt-7 !text-xl">Los peques</h2>
    <p class="mt-2 leading-relaxed">
      A los menores los anota un adulto de su casa, que decide qué se escribe de ellos y qué fotos
      se suben.
    </p>
  `,
})
export class PrivacyTextComponent {}
