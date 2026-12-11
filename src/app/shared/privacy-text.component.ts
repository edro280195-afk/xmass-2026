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

    <h2 class="heading mt-7 !text-xl">Quién responde por tus datos</h2>
    <p class="mt-2 leading-relaxed">
      Eduardo Rodríguez Velarde, con domicilio en González 7429, Nuevo Laredo, Tamaulipas.
    </p>
    <a class="link mt-1 break-all" href="mailto:eduardo.rdz28@hotmail.com">
      eduardo.rdz28@hotmail.com
    </a>

    <h2 class="heading mt-7 !text-xl">Qué guardamos</h2>
    <p class="mt-2 leading-relaxed">
      Lo que ustedes escriben: los nombres de su casa y su PIN, quién va, qué lleva cada quien, los
      gastos, las listas de regalos, las fotos y las canciones. No pedimos correo, teléfono ni
      datos de tarjetas. Tampoco datos delicados, como los de salud o religión, así que mejor no los
      escribas.
    </p>
    <p class="mt-2 leading-relaxed">
      Si activas los avisos, guardamos la dirección que tu navegador crea para poder mandártelos.
      Para frenar abusos, el servidor recuerda unos minutos desde qué conexión se hacen los
      intentos.
    </p>

    <h2 class="heading mt-7 !text-xl">Para qué lo usamos</h2>
    <p class="mt-2 leading-relaxed">
      Solo para que su familia organice la celebración y para que nadie de fuera entre.
    </p>
    <p class="mt-2 leading-relaxed">
      Los avisos al celular son opcionales: llegan solo si tú los activas, y desde tu perfil puedes
      apagarlos todos o nada más los chistes.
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

    <h2 class="heading mt-7 !text-xl">Tus derechos</h2>
    <p class="mt-2 leading-relaxed">
      Puedes pedir ver, corregir o borrar tu información, o que dejemos de usarla. Escribe al correo
      de arriba y dinos:
    </p>
    <ul class="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
      <li>Tu nombre y a dónde te contestamos.</li>
      <li>El nombre de tu familia en la app.</li>
      <li>Qué quieres que hagamos y con qué datos.</li>
    </ul>
    <p class="mt-2 leading-relaxed">
      Manda también algo que muestre que eres tú, como una copia de tu identificación. Te
      contestamos en un máximo de 20 días hábiles y, si procede, lo hacemos en los 15 siguientes.
    </p>

    <h2 class="heading mt-7 !text-xl">Los peques</h2>
    <p class="mt-2 leading-relaxed">
      A los menores los anota un adulto de su casa, que decide qué se escribe de ellos y qué fotos
      se suben.
    </p>

    <h2 class="heading mt-7 !text-xl">Si este aviso cambia</h2>
    <p class="mt-2 leading-relaxed">
      Publicamos la nueva versión en esta misma página, con su fecha.
    </p>
    <p class="meta mt-4">Última actualización: 10 de diciembre de 2026.</p>
  `,
})
export class PrivacyTextComponent {}
