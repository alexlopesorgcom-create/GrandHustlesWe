import type { Lang } from '@/lib/content/site';

/**
 * Casa Comal, a fictional griddle and grill kitchen for the Experience Lab. The menu, the prices,
 * the opening hours and the kitchen are invented; the page says so and sends nothing.
 *
 * Everything here is pure: the pickup times take "now" as an argument, so they can be tested.
 */

export const SECTIONS = ['comal', 'brasa', 'sides', 'drinks'] as const;
export type SectionId = (typeof SECTIONS)[number];

export const DISHES = ['tlayuda', 'quesadilla', 'tacos', 'pollo', 'arrachera', 'coliflor', 'esquite', 'guacamole', 'horchata', 'jamaica'] as const;
export type DishId = (typeof DISHES)[number];

export type GroupId = 'protein' | 'filling' | 'tortilla' | 'side' | 'doneness' | 'size';
export type OptionId =
  | 'tasajo'
  | 'chorizo'
  | 'hongos'
  | 'flor'
  | 'huitlacoche'
  | 'rajas'
  | 'maiz'
  | 'azul'
  | 'arroz'
  | 'charros'
  | 'nopal'
  | 'medio'
  | 'trescuartos'
  | 'cocida'
  | 'chica'
  | 'grande';
export type ExtraId = 'aguacate' | 'quesillo' | 'macha' | 'costra' | 'tortillas' | 'longaniza' | 'fundido' | 'cabra' | 'queso' | 'totopos' | 'chapulines';
export type WithoutId = 'col' | 'asiento' | 'crema' | 'cebolla' | 'cilantro' | 'curtida' | 'toreados' | 'semillas' | 'chile' | 'hielo';

export interface DishSpec {
  section: SectionId;
  /** Demo price in cents. */
  price: number;
  /** Minutes the kitchen needs for it. */
  prep: number;
  /** Chile marks, 0 to 3. */
  heat: 0 | 1 | 2 | 3;
  veg: boolean;
  /** One required choice; the first option is the default. */
  choice?: { group: GroupId; options: Array<{ id: OptionId; price: number }> };
  extras: Array<{ id: ExtraId; price: number }>;
  without: WithoutId[];
}

const SIZE = { group: 'size' as const, options: [{ id: 'chica' as const, price: 0 }, { id: 'grande' as const, price: 150 }] };

export const MENU: Record<DishId, DishSpec> = {
  tlayuda: {
    section: 'comal',
    price: 1550,
    prep: 12,
    heat: 1,
    veg: false,
    choice: { group: 'protein', options: [{ id: 'tasajo', price: 0 }, { id: 'chorizo', price: 0 }, { id: 'hongos', price: 0 }] },
    extras: [{ id: 'aguacate', price: 200 }, { id: 'quesillo', price: 150 }],
    without: ['col', 'asiento'],
  },
  quesadilla: {
    section: 'comal',
    price: 900,
    prep: 8,
    heat: 0,
    veg: true,
    choice: { group: 'filling', options: [{ id: 'flor', price: 0 }, { id: 'huitlacoche', price: 150 }, { id: 'rajas', price: 0 }] },
    extras: [{ id: 'macha', price: 75 }, { id: 'aguacate', price: 200 }],
    without: ['crema'],
  },
  tacos: {
    section: 'comal',
    price: 1200,
    prep: 10,
    heat: 2,
    veg: false,
    choice: { group: 'tortilla', options: [{ id: 'maiz', price: 0 }, { id: 'azul', price: 50 }] },
    extras: [{ id: 'costra', price: 250 }, { id: 'aguacate', price: 200 }],
    without: ['cebolla', 'cilantro'],
  },
  pollo: {
    section: 'brasa',
    price: 1900,
    prep: 25,
    heat: 1,
    veg: false,
    choice: { group: 'side', options: [{ id: 'arroz', price: 0 }, { id: 'charros', price: 0 }, { id: 'nopal', price: 0 }] },
    extras: [{ id: 'tortillas', price: 150 }],
    without: ['curtida'],
  },
  arrachera: {
    section: 'brasa',
    price: 2600,
    prep: 22,
    heat: 2,
    veg: false,
    choice: { group: 'doneness', options: [{ id: 'medio', price: 0 }, { id: 'trescuartos', price: 0 }, { id: 'cocida', price: 0 }] },
    extras: [{ id: 'longaniza', price: 300 }, { id: 'fundido', price: 350 }],
    without: ['toreados'],
  },
  coliflor: {
    section: 'brasa',
    price: 1400,
    prep: 18,
    heat: 1,
    veg: true,
    extras: [{ id: 'cabra', price: 250 }],
    without: ['semillas'],
  },
  esquite: {
    section: 'sides',
    price: 550,
    prep: 5,
    heat: 1,
    veg: true,
    extras: [{ id: 'queso', price: 100 }],
    without: ['chile'],
  },
  guacamole: {
    section: 'sides',
    price: 800,
    prep: 5,
    heat: 0,
    veg: true,
    extras: [{ id: 'totopos', price: 150 }, { id: 'chapulines', price: 300 }],
    without: ['cebolla'],
  },
  horchata: { section: 'drinks', price: 450, prep: 2, heat: 0, veg: true, choice: SIZE, extras: [], without: ['hielo'] },
  jamaica: { section: 'drinks', price: 400, prep: 2, heat: 0, veg: true, choice: SIZE, extras: [], without: ['hielo'] },
};

export const MAX_PER_LINE = 12;
export const MAX_ITEMS = 30;
export const NOTE_MAX = 80;

export interface OrderLine {
  dish: DishId;
  option?: OptionId;
  /** In the menu's order. */
  extras: ExtraId[];
  without: WithoutId[];
  note: string;
  qty: number;
}

/** A dish as it comes, before any change. */
export function defaultLine(dish: DishId): OrderLine {
  const spec = MENU[dish];
  return { dish, option: spec.choice?.options[0]?.id, extras: [], without: [], note: '', qty: 1 };
}

/** Free text for the kitchen: letters, numbers and plain punctuation, one line. */
export function sanitizeNote(text: string): string {
  const clean = text
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} .,;:'()¡!¿?%/-]/gu, '')
    .replace(/\s+/g, ' ')
    .trimStart();
  return Array.from(clean).slice(0, NOTE_MAX).join('');
}

/** Keeps only what the dish offers, in the menu's order, with a valid choice. */
export function normalizeLine(line: OrderLine): OrderLine {
  const spec = MENU[line.dish];
  const options = spec.choice?.options.map((o) => o.id) ?? [];
  const option = line.option && options.includes(line.option) ? line.option : options[0];
  return {
    dish: line.dish,
    option,
    extras: spec.extras.map((e) => e.id).filter((e) => line.extras.includes(e)),
    without: spec.without.filter((w) => line.without.includes(w)),
    note: sanitizeNote(line.note).trim(),
    qty: Math.max(1, Math.min(MAX_PER_LINE, Math.floor(line.qty) || 1)),
  };
}

/** Two lines with the same key are the same dish made the same way. */
export function lineKey(line: OrderLine): string {
  return [line.dish, line.option ?? '', line.extras.join('+'), line.without.join('+'), line.note].join('|');
}

export function unitPrice(line: Pick<OrderLine, 'dish' | 'option' | 'extras'>): number {
  const spec = MENU[line.dish];
  const option = spec.choice?.options.find((o) => o.id === line.option)?.price ?? 0;
  const extras = spec.extras.filter((e) => line.extras.includes(e.id)).reduce((sum, e) => sum + e.price, 0);
  return spec.price + option + extras;
}

export const linePrice = (line: OrderLine) => unitPrice(line) * line.qty;
export const itemCount = (order: OrderLine[]) => order.reduce((n, l) => n + l.qty, 0);
export const orderTotal = (order: OrderLine[]) => order.reduce((sum, l) => sum + linePrice(l), 0);

/**
 * Adds a line, or more of an identical one. Quantities are capped per line and per order;
 * `added` says how many actually went in.
 */
export function addLine(order: OrderLine[], line: OrderLine): { order: OrderLine[]; added: number } {
  const next = normalizeLine(line);
  const room = MAX_ITEMS - itemCount(order);
  const key = lineKey(next);
  const i = order.findIndex((l) => lineKey(l) === key);
  const current = i >= 0 ? order[i]!.qty : 0;
  const added = Math.max(0, Math.min(next.qty, room, MAX_PER_LINE - current));
  if (added === 0) return { order, added };
  if (i >= 0) return { order: order.map((l, k) => (k === i ? { ...l, qty: current + added } : l)), added };
  return { order: [...order, { ...next, qty: added }], added };
}

/** Sets a line's quantity; zero removes it. Respects the same caps. */
export function setQuantity(order: OrderLine[], key: string, qty: number): OrderLine[] {
  const i = order.findIndex((l) => lineKey(l) === key);
  if (i < 0) return order;
  const others = itemCount(order) - order[i]!.qty;
  const q = Math.max(0, Math.min(MAX_PER_LINE, MAX_ITEMS - others, Math.floor(qty)));
  if (q === 0) return order.filter((_, k) => k !== i);
  return order.map((l, k) => (k === i ? { ...l, qty: q } : l));
}

/* Preparation and pickup. */

/** The slowest dish sets the pace; each further item adds a little. Never more than 45 minutes. */
export function prepMinutes(order: OrderLine[]): number {
  if (!order.length) return 0;
  const slowest = Math.max(...order.map((l) => MENU[l.dish].prep));
  return Math.min(45, slowest + 2 * (itemCount(order) - 1));
}

/** Opening hours in minutes from midnight, by day of the week (0 is Sunday). Monday closed. */
export const HOURS: ReadonlyArray<readonly [number, number] | null> = [
  [13 * 60, 19 * 60],
  null,
  [13 * 60, 22 * 60],
  [13 * 60, 22 * 60],
  [13 * 60, 22 * 60],
  [13 * 60, 23 * 60],
  [13 * 60, 23 * 60],
];
export const SLOT_STEP = 15;
/** The last pickup is this long before closing. */
export const LAST_PICKUP = 15;
/** Even an empty order shows times at least this far ahead. */
export const MIN_LEAD = 15;

export interface PickupDay {
  /** Local date, YYYY-MM-DD. */
  key: string;
  /** Local midnight of that day. */
  date: Date;
  /** 0 is today. */
  offset: number;
  /** Pickup times, minutes from midnight. */
  slots: number[];
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/**
 * The next days with pickup times, starting today. A time is offered when the kitchen is open and
 * the order can be ready: today, from now plus the preparation time; any day, from opening plus
 * the preparation time. Times fall on the quarter hour, until a quarter before closing.
 */
export function pickupDays(now: Date, prep: number, count = 2): PickupDay[] {
  const lead = Math.max(prep, MIN_LEAD);
  const nowMinutes = now.getHours() * 60 + now.getMinutes() + (now.getSeconds() > 0 || now.getMilliseconds() > 0 ? 1 : 0);
  const days: PickupDay[] = [];
  for (let offset = 0; offset < 8 && days.length < count; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const hours = HOURS[date.getDay()];
    if (!hours) continue;
    const [open, close] = hours;
    const earliest = Math.max(open + lead, offset === 0 ? nowMinutes + lead : 0);
    const first = Math.ceil(earliest / SLOT_STEP) * SLOT_STEP;
    const slots: number[] = [];
    for (let t = first; t <= close - LAST_PICKUP; t += SLOT_STEP) slots.push(t);
    if (slots.length) days.push({ key: dateKey(date), date, offset, slots });
  }
  return days;
}

export interface Pickup {
  key: string;
  minutes: number;
}

export const isAvailable = (days: PickupDay[], pickup: Pickup | null) => !!pickup && days.some((d) => d.key === pickup.key && d.slots.includes(pickup.minutes));

/** A short demo ticket number, the same for the same order and time. */
export function ticketNumber(order: OrderLine[], pickup: Pickup): string {
  let h = 2166136261;
  const text = order.map((l) => `${lineKey(l)}*${l.qty}`).join(';') + `@${pickup.key}T${pickup.minutes}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return String((h >>> 0) % 1000).padStart(3, '0');
}

/* Copy. Dish names stay in Spanish in both languages, as on the menu itself. */

type Copy = {
  menu: string;
  sections: Record<SectionId, string>;
  sectionNotes: Record<SectionId, string>;
  dishes: Record<DishId, { name: string; desc: string }>;
  groups: Record<GroupId, string>;
  options: Record<OptionId, string>;
  extras: Record<ExtraId, string>;
  withoutItems: Record<WithoutId, string>;
  extrasLabel: string;
  withoutLabel: string;
  without: (item: string) => string;
  heat: (n: number) => string;
  veg: string;
  customize: string;
  close: string;
  note: string;
  noteHint: string;
  notePlaceholder: string;
  quantity: string;
  fewer: string;
  more: string;
  addToOrder: (price: string) => string;
  added: (qty: number, name: string) => string;
  capped: string;
  order: string;
  empty: string;
  items: (n: number) => string;
  remove: (name: string) => string;
  oneLess: (name: string) => string;
  oneMore: (name: string) => string;
  total: string;
  priceNote: string;
  prep: (min: number) => string;
  pickup: string;
  today: string;
  tomorrow: string;
  times: string;
  hours: string;
  hoursList: string[];
  localTime: string;
  slotGone: string;
  chooseSlot: string;
  needDish: string;
  generate: string;
  generated: (time: string) => string;
  newOrder: string;
  ticket: {
    title: string;
    demo: string;
    pickup: string;
    prep: string;
    note: string;
    without: string;
    items: string;
    total: string;
    footer: string;
  };
  bar: (n: number, total: string) => string;
  viewOrder: string;
};

export const FOOD_COPY: Record<Lang, Copy> = {
  es: {
    menu: 'La carta',
    sections: { comal: 'Del comal', brasa: 'De la brasa', sides: 'Para acompañar', drinks: 'Para beber' },
    sectionNotes: {
      comal: 'Tortillas de masa hecha al momento.',
      brasa: 'A la leña de encino; tarda un poco más.',
      sides: 'Para compartir.',
      drinks: 'Aguas de la casa.',
    },
    dishes: {
      tlayuda: { name: 'Tlayuda', desc: 'Tortilla grande y crujiente con asiento, frijol negro, quesillo y col.' },
      quesadilla: { name: 'Quesadilla de maíz azul', desc: 'Masa de maíz azul y quesillo, cerrada en el comal.' },
      tacos: { name: 'Tacos de suadero', desc: 'Tres, con cebolla, cilantro y salsa verde.' },
      pollo: { name: 'Medio pollo a la brasa', desc: 'Adobado en achiote, con cebolla curtida y tortillas.' },
      arrachera: { name: 'Arrachera', desc: '250 g a la brasa, con chiles toreados y guacamole.' },
      coliflor: { name: 'Coliflor a la brasa', desc: 'Entera, con pipián verde y semillas tostadas.' },
      esquite: { name: 'Esquite', desc: 'Elote desgranado con mayonesa de chipotle, queso y limón.' },
      guacamole: { name: 'Guacamole', desc: 'Machacado al momento, con totopos.' },
      horchata: { name: 'Horchata', desc: 'De arroz y canela.' },
      jamaica: { name: 'Agua de jamaica', desc: 'Flor de jamaica, poco dulce.' },
    },
    groups: { protein: 'Proteína', filling: 'Relleno', tortilla: 'Tortilla', side: 'Guarnición', doneness: 'Término', size: 'Tamaño' },
    options: {
      tasajo: 'Tasajo',
      chorizo: 'Chorizo',
      hongos: 'Hongos',
      flor: 'Flor de calabaza',
      huitlacoche: 'Huitlacoche',
      rajas: 'Rajas con crema',
      maiz: 'Maíz',
      azul: 'Maíz azul',
      arroz: 'Arroz rojo',
      charros: 'Frijoles charros',
      nopal: 'Ensalada de nopal',
      medio: 'Término medio',
      trescuartos: 'Tres cuartos',
      cocida: 'Bien cocida',
      chica: 'Chica',
      grande: 'Grande',
    },
    extras: {
      aguacate: 'Aguacate',
      quesillo: 'Más quesillo',
      macha: 'Salsa macha',
      costra: 'Costra de queso',
      tortillas: 'Más tortillas',
      longaniza: 'Longaniza',
      fundido: 'Queso fundido',
      cabra: 'Queso de cabra',
      queso: 'Más queso',
      totopos: 'Más totopos',
      chapulines: 'Chapulines',
    },
    withoutItems: {
      col: 'col',
      asiento: 'asiento',
      crema: 'crema',
      cebolla: 'cebolla',
      cilantro: 'cilantro',
      curtida: 'cebolla curtida',
      toreados: 'chiles toreados',
      semillas: 'semillas',
      chile: 'chile en polvo',
      hielo: 'hielo',
    },
    extrasLabel: 'Extras',
    withoutLabel: 'Quitar',
    without: (item) => `Sin ${item}`,
    heat: (n) => (n ? `Picor ${n} de 3` : 'No pica'),
    veg: 'Vegetariano',
    customize: 'Elegir',
    close: 'Cerrar',
    note: 'Nota para la cocina',
    noteHint: 'Opcional. Hasta 80 caracteres.',
    notePlaceholder: 'Ej.: tortillas bien doradas',
    quantity: 'Cantidad',
    fewer: 'Uno menos',
    more: 'Uno más',
    addToOrder: (price) => `Añadir · ${price}`,
    added: (qty, name) => `Añadido al pedido: ${qty} × ${name}.`,
    capped: 'Máximo 12 por plato y 30 en total.',
    order: 'Tu pedido',
    empty: 'Aún no hay platos. Elige algo de la carta.',
    items: (n) => (n === 1 ? '1 plato' : `${n} platos`),
    remove: (name) => `Quitar ${name} del pedido`,
    oneLess: (name) => `Uno menos de ${name}`,
    oneMore: (name) => `Uno más de ${name}`,
    total: 'Total de demostración',
    priceNote: 'Restaurante, platos y precios ficticios: no se cocina ni se cobra nada.',
    prep: (min) => `Preparación estimada: ${min} min`,
    pickup: 'Hora de recogida',
    today: 'Hoy',
    tomorrow: 'Mañana',
    times: 'Horas disponibles',
    hours: 'Horario',
    hoursList: ['Martes a jueves, 13:00–22:00', 'Viernes y sábado, 13:00–23:00', 'Domingo, 13:00–19:00', 'Lunes cerrado'],
    localTime: 'Horas en tu zona horaria.',
    slotGone: 'La hora elegida ya no da tiempo con este pedido: elige otra.',
    chooseSlot: 'Elige una hora de recogida.',
    needDish: 'Añade al menos un plato.',
    generate: 'Generar comanda',
    generated: (time) => `Comanda generada para recoger ${time}. No se ha enviado a ninguna cocina.`,
    newOrder: 'Empezar otro pedido',
    ticket: {
      title: 'COMANDA',
      demo: 'DEMOSTRACIÓN · NO ENVIADA',
      pickup: 'RECOGE',
      prep: 'PREP. EST.',
      note: 'NOTA',
      without: 'SIN',
      items: 'PLATOS',
      total: 'TOTAL',
      footer: 'Así la recibiría la cocina. En esta demostración no sale de tu navegador.',
    },
    bar: (n, total) => `${n === 1 ? '1 plato' : `${n} platos`} · ${total}`,
    viewOrder: 'Ver pedido',
  },
  en: {
    menu: 'The menu',
    sections: { comal: 'From the comal', brasa: 'From the grill', sides: 'On the side', drinks: 'To drink' },
    sectionNotes: {
      comal: 'Tortillas pressed to order.',
      brasa: 'Over oak wood; it takes a little longer.',
      sides: 'For sharing.',
      drinks: 'House aguas frescas.',
    },
    dishes: {
      tlayuda: { name: 'Tlayuda', desc: 'A large crisp tortilla with pork lard, black beans, quesillo and cabbage.' },
      quesadilla: { name: 'Quesadilla de maíz azul', desc: 'Blue corn masa and quesillo, sealed on the comal.' },
      tacos: { name: 'Tacos de suadero', desc: 'Three, with onion, coriander and salsa verde.' },
      pollo: { name: 'Medio pollo a la brasa', desc: 'Half a chicken in achiote, with pickled onion and tortillas.' },
      arrachera: { name: 'Arrachera', desc: '250 g of grilled skirt steak, with blistered chiles and guacamole.' },
      coliflor: { name: 'Coliflor a la brasa', desc: 'A whole grilled cauliflower, green pipián and toasted seeds.' },
      esquite: { name: 'Esquite', desc: 'Corn kernels with chipotle mayonnaise, cheese and lime.' },
      guacamole: { name: 'Guacamole', desc: 'Mashed to order, with totopos.' },
      horchata: { name: 'Horchata', desc: 'Rice and cinnamon.' },
      jamaica: { name: 'Agua de jamaica', desc: 'Hibiscus, lightly sweet.' },
    },
    groups: { protein: 'Protein', filling: 'Filling', tortilla: 'Tortilla', side: 'Side', doneness: 'Doneness', size: 'Size' },
    options: {
      tasajo: 'Tasajo (dried beef)',
      chorizo: 'Chorizo',
      hongos: 'Mushrooms',
      flor: 'Squash blossom',
      huitlacoche: 'Huitlacoche',
      rajas: 'Poblano and cream',
      maiz: 'Corn',
      azul: 'Blue corn',
      arroz: 'Red rice',
      charros: 'Charro beans',
      nopal: 'Cactus salad',
      medio: 'Medium',
      trescuartos: 'Medium well',
      cocida: 'Well done',
      chica: 'Small',
      grande: 'Large',
    },
    extras: {
      aguacate: 'Avocado',
      quesillo: 'More quesillo',
      macha: 'Salsa macha',
      costra: 'Cheese crust',
      tortillas: 'More tortillas',
      longaniza: 'Longaniza sausage',
      fundido: 'Melted cheese',
      cabra: 'Goat cheese',
      queso: 'More cheese',
      totopos: 'More totopos',
      chapulines: 'Chapulines',
    },
    withoutItems: {
      col: 'cabbage',
      asiento: 'pork lard',
      crema: 'cream',
      cebolla: 'onion',
      cilantro: 'coriander',
      curtida: 'pickled onion',
      toreados: 'blistered chiles',
      semillas: 'seeds',
      chile: 'chile powder',
      hielo: 'ice',
    },
    extrasLabel: 'Extras',
    withoutLabel: 'Leave out',
    without: (item) => `No ${item}`,
    heat: (n) => (n ? `Heat ${n} of 3` : 'Not spicy'),
    veg: 'Vegetarian',
    customize: 'Choose',
    close: 'Close',
    note: 'Note for the kitchen',
    noteHint: 'Optional. Up to 80 characters.',
    notePlaceholder: 'E.g. tortillas well toasted',
    quantity: 'Quantity',
    fewer: 'One fewer',
    more: 'One more',
    addToOrder: (price) => `Add · ${price}`,
    added: (qty, name) => `Added to the order: ${qty} × ${name}.`,
    capped: 'Up to 12 of a dish and 30 in all.',
    order: 'Your order',
    empty: 'No dishes yet. Pick something from the menu.',
    items: (n) => (n === 1 ? '1 dish' : `${n} dishes`),
    remove: (name) => `Remove ${name} from the order`,
    oneLess: (name) => `One fewer ${name}`,
    oneMore: (name) => `One more ${name}`,
    total: 'Demo total',
    priceNote: 'Fictional restaurant, dishes and prices: nothing is cooked or charged.',
    prep: (min) => `Estimated preparation: ${min} min`,
    pickup: 'Pickup time',
    today: 'Today',
    tomorrow: 'Tomorrow',
    times: 'Available times',
    hours: 'Opening hours',
    hoursList: ['Tuesday to Thursday, 1–10 pm', 'Friday and Saturday, 1–11 pm', 'Sunday, 1–7 pm', 'Closed on Monday'],
    localTime: 'Times in your time zone.',
    slotGone: 'The chosen time is now too early for this order: choose another.',
    chooseSlot: 'Choose a pickup time.',
    needDish: 'Add at least one dish.',
    generate: 'Create kitchen ticket',
    generated: (time) => `Kitchen ticket created for pickup ${time}. It has not been sent to any kitchen.`,
    newOrder: 'Start another order',
    ticket: {
      title: 'KITCHEN TICKET',
      demo: 'DEMO · NOT SENT',
      pickup: 'PICKUP',
      prep: 'EST. PREP',
      note: 'NOTE',
      without: 'NO',
      items: 'DISHES',
      total: 'TOTAL',
      footer: 'This is how the kitchen would get it. In this demo it never leaves your browser.',
    },
    bar: (n, total) => `${n === 1 ? '1 dish' : `${n} dishes`} · ${total}`,
    viewOrder: 'View order',
  },
};

/** "today 19:45", "tomorrow 13:30" or "Thu 24 Dec 13:30", in the page's language. */
export function pickupLabel(day: Pick<PickupDay, 'date' | 'offset'>, minutes: number, lang: Lang): string {
  const t = FOOD_COPY[lang];
  const time = timeLabel(minutes, lang);
  if (day.offset === 0) return `${t.today.toLowerCase()} ${lang === 'es' ? 'a las ' : 'at '}${time}`;
  if (day.offset === 1) return `${t.tomorrow.toLowerCase()} ${lang === 'es' ? 'a las ' : 'at '}${time}`;
  const date = new Intl.DateTimeFormat(lang === 'es' ? 'es-MX' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(day.date);
  return `${date}, ${time}`;
}

/** The day's tab: Hoy, Mañana or the weekday and date. */
export function dayLabel(day: Pick<PickupDay, 'date' | 'offset'>, lang: Lang): string {
  const t = FOOD_COPY[lang];
  if (day.offset === 0) return t.today;
  if (day.offset === 1) return t.tomorrow;
  const s = new Intl.DateTimeFormat(lang === 'es' ? 'es-MX' : 'en-US', { weekday: 'short', day: 'numeric' }).format(day.date);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The time as the page shows it: 24-hour in Spanish, 12-hour in English. */
export function timeLabel(minutes: number, lang: Lang): string {
  if (lang === 'es') return clock(minutes);
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
}
