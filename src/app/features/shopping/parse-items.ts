import { ShoppingCategory } from '../../core/models';

export interface NewShoppingItem {
  title: string;
  quantity: string;
  category: ShoppingCategory;
}

const MAX_AT_ONCE = 40;

/** Palabras que delatan de qué es cada cosa. Van sin acentos y se revisan en orden. */
const KEYWORDS: Array<[ShoppingCategory, RegExp]> = [
  [
    'DESECHABLES',
    /\b(hielo|plato|vaso|servilleta|cuchara|tenedor|cubierto|desechable|basura|mantel|popote|aluminio|carbon)(es|s)?\b/,
  ],
  [
    'BEBIDAS',
    /\b(refresco|coca|soda|agua|jugo|cerveza|chela|vino|sidra|ponche|rompope|tequila|whisky|bebida|cafe|leche)(es|s)?\b/,
  ],
  [
    'POSTRES',
    /\b(pastel|postre|bunuelo|galleta|gelatina|flan|helado|dulce|pay|chocolate|turron|colacion|bombon|malvavisco|churro)(es|s)?\b/,
  ],
  [
    'DECORACION',
    /\b(serie|foco|luces|esfera|adorno|globo|pinata|vela|decoracion|pino|arbol|mono|bengala|corona)(es|s)?\b/,
  ],
  [
    'CENA',
    /\b(pavo|pierna|tamal|ensalada|pozole|bacalao|romerito|lomo|pollo|carne|pan|tortilla|salsa|frijol|arroz|pasta|espagueti|spaghetti|pure|relleno|queso|jamon|botana|papa|guacamole|crema|verdura|fruta|manzana|limon|cebolla|tomate)(es|s)?\b/,
  ],
];

const UNITS =
  'kilos?|kgs?|gramos|gr|litros?|lts?|l|bolsas?|paquetes?|cajas?|docenas?|piezas?|pzas?|latas?|botellas?|charolas?|rollos?|galones|galon';
/** "3 bolsas de hielo", "2kg de carne" o "2 pavos". */
const QUANTITY = new RegExp(
  `^(\\d+(?:[.,]\\d+)?)(?:\\s*(${UNITS})\\b\\.?|(?=\\s))\\s*(?:de\\s+)?(.+)$`,
  'i',
);

export function plain(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function guessCategory(title: string): ShoppingCategory {
  const text = plain(title);
  return KEYWORDS.find(([, words]) => words.test(text))?.[0] ?? 'OTROS';
}

/**
 * Convierte lo que se escribe o se pega en cosas de la lista: una por renglón
 * o separadas por comas, con la cantidad aparte si la trae al principio.
 */
export function parseItems(text: string): NewShoppingItem[] {
  return text
    .split(/\n|;|,(?!\d)/)
    .map((line) => line.replace(/^\s*(?:[-•*]|\[\s?\]|\d+[.)](?=\s))\s*/, '').trim())
    .filter(Boolean)
    .slice(0, MAX_AT_ONCE)
    .map((line) => {
      const match = QUANTITY.exec(line);
      const quantity = match ? [match[1], match[2]?.toLowerCase()].filter(Boolean).join(' ') : '1';
      const name = (match ? match[3] : line).trim().slice(0, 80);
      return {
        title: name.charAt(0).toUpperCase() + name.slice(1),
        quantity,
        category: guessCategory(name),
      };
    });
}
