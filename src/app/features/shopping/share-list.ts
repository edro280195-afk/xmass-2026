import { firstName } from '../../core/format';
import { ShoppingItem } from '../../core/models';

export interface ListSection {
  title: string;
  /** Ya comprado: en la imagen sale palomeado. */
  done: boolean;
  lines: Array<{ name: string; who: string }>;
}

export function whoBrings(item: ShoppingItem): string {
  if (item.claimedByMemberName) return firstName(item.claimedByMemberName);
  return item.claimedByFamilyAlias ?? '';
}

export function listSections(items: ShoppingItem[], onlyMissing: boolean): ListSection[] {
  const section = (title: string, status: ShoppingItem['status']): ListSection => ({
    title,
    done: status === 'PURCHASED',
    lines: items
      .filter((item) => item.status === status)
      .map((item) => ({
        name: item.quantity && item.quantity !== '1' ? `${item.title} (${item.quantity})` : item.title,
        who: whoBrings(item),
      })),
  });
  const sections = [section('Falta quién lo lleve', 'PENDING')];
  if (!onlyMissing) {
    sections.push(section('Ya tiene quién', 'CLAIMED'), section('Ya está comprado', 'PURCHASED'));
  }
  return sections.filter((s) => s.lines.length > 0);
}

/** El mensaje para el grupo. Los asteriscos salen en negritas en WhatsApp. */
export function listText(title: string, sections: ListSection[], link: string): string {
  const lines = [`*Lista para ${title}*`];
  for (const section of sections) {
    lines.push('', `*${section.title}*`);
    for (const { name, who } of section.lines) lines.push(who ? `• ${name}: ${who}` : `• ${name}`);
  }
  if (sections.length === 0) lines.push('', 'No falta nada.');
  lines.push('', 'Aparta lo tuyo aquí:', link);
  return lines.join('\n');
}

const NIGHT = '#03091a';
const SNOW = '#f4f9ff';
const SOFT = '#4a6287';

/** La lista como imagen, para mandarla al grupo o imprimirla. */
export async function listImage(title: string, sections: ListSection[]): Promise<Blob> {
  await Promise.all([
    document.fonts.load('700 64px "Playfair Display"'),
    document.fonts.load('600 36px "Plus Jakarta Sans"'),
  ]);

  const width = 1080;
  const row = 68;
  const rows = sections.reduce((total, s) => total + s.lines.length, 0);
  const height = Math.max(900, 420 + sections.length * 104 + rows * row);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Sin canvas');

  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, NIGHT);
  sky.addColorStop(1, '#0c2c66');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.fillStyle = SNOW;
  context.beginPath();
  context.roundRect(60, 60, width - 120, height - 120, 56);
  context.fill();

  const sans = (weight: number, size: number) =>
    `${weight} ${size}px "Plus Jakarta Sans", sans-serif`;
  const serif = (size: number) => `700 ${size}px "Playfair Display", Georgia, serif`;
  /** Recorta con puntos suspensivos lo que no quepa. */
  const fit = (text: string, max: number) => {
    if (context.measureText(text).width <= max) return text;
    let cut = text;
    while (cut && context.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1);
    return `${cut}…`;
  };

  context.textAlign = 'center';
  context.fillStyle = NIGHT;
  context.font = serif(72);
  context.fillText('La lista', width / 2, 188);
  context.fillStyle = SOFT;
  context.font = sans(600, 34);
  context.fillText(fit(title, 840), width / 2, 246);

  let y = 340;
  for (const section of sections) {
    context.textAlign = 'left';
    context.fillStyle = '#d90429';
    context.font = serif(40);
    context.fillText(section.title, 130, y);
    y += 68;

    for (const { name, who } of section.lines) {
      context.strokeStyle = NIGHT;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(148, y - 12, 15, 0, Math.PI * 2);
      context.stroke();
      if (section.done) {
        context.beginPath();
        context.moveTo(140, y - 12);
        context.lineTo(146, y - 6);
        context.lineTo(157, y - 19);
        context.stroke();
      }

      context.textAlign = 'right';
      context.fillStyle = SOFT;
      context.font = sans(600, 30);
      const person = fit(who, 250);
      context.fillText(person, width - 130, y);
      const taken = who ? context.measureText(person).width + 30 : 0;

      context.textAlign = 'left';
      context.fillStyle = NIGHT;
      context.font = sans(600, 36);
      context.fillText(fit(name, width - 316 - taken), 186, y);
      y += row;
    }
    y += 36;
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Sin imagen'))),
      'image/png',
    ),
  );
}
