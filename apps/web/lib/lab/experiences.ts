import type { ExperienceIndustry } from '@shinovare/design-system';
import type { Lang } from '@/lib/content/site';

/**
 * The Experience Lab pages, one per industry. Every brand, product, price and person in them is
 * fictional, and each page says so. Nothing on these pages sends, books or charges anything.
 */
export interface LabExperienceCopy {
  /** Fictional brand, shown as the business's own wordmark. */
  brand: string;
  /** What the fictional business does. */
  trade: string;
  title: string;
  lede: string;
  /** What the page shows of SHINOVARE's technology: plain statements of what the page does. */
  shows: [string, string, string];
}

export interface LabExperience {
  id: ExperienceIndustry;
  /** The industry name used across the site (the Lab tiles). */
  name: string;
  copy: Record<Lang, LabExperienceCopy>;
}

export const LAB_ORDER: ExperienceIndustry[] = ['luxury', 'automotive', 'beverage', 'food', 'fashion', 'beauty', 'architecture'];

export const LAB: Record<ExperienceIndustry, LabExperience> = {
  luxury: {
    id: 'luxury',
    name: 'Luxury',
    copy: {
      es: {
        brand: 'Maison Oblique',
        trade: 'Relojería mecánica',
        title: 'El Calibre 33, pieza a pieza.',
        lede: 'Separa el reloj en sus piezas, gíralo y elige la caja, la esfera y la correa. Se dibuja en tu navegador, en 3D y en tiempo real.',
        shows: [
          'Vista explosionada en 3D con geometría generada en el navegador: no se descarga ningún modelo.',
          'Configurador con precio de demostración y un enlace que guarda la configuración.',
          'Sin 3D en el equipo, dos imágenes fijas; con movimiento reducido, nada se mueve solo.',
        ],
      },
      en: {
        brand: 'Maison Oblique',
        trade: 'Mechanical watchmaking',
        title: 'The Calibre 33, piece by piece.',
        lede: 'Take the watch apart, turn it and choose its case, dial and strap. It is drawn in your browser, in real-time 3D.',
        shows: [
          'An exploded 3D view whose geometry is generated in the browser: no model is downloaded.',
          'A configurator with a demo price and a link that keeps the configuration.',
          'Without 3D on the device, two still images; with reduced motion, nothing moves on its own.',
        ],
      },
    },
  },
  automotive: {
    id: 'automotive',
    name: 'Automotive',
    copy: {
      es: {
        brand: 'Boreal',
        trade: 'Coupé eléctrico',
        title: 'Configura el Boreal GT.',
        lede: 'Pintura, llantas, pinzas e interior en un estudio 3D. El precio y el enlace cambian contigo.',
        shows: [
          'Pintura con barniz y reflejos de estudio calculados en tiempo real.',
          'Vistas de cámara y giro con el dedo, el ratón o el teclado.',
          'La configuración vive en el enlace: se comparte sin crear una cuenta.',
        ],
      },
      en: {
        brand: 'Boreal',
        trade: 'Electric coupé',
        title: 'Configure the Boreal GT.',
        lede: 'Paint, wheels, calipers and interior in a 3D studio. The price and the link change with you.',
        shows: [
          'Clear-coated paint and studio reflections computed in real time.',
          'Camera views and turning with a finger, a mouse or the keyboard.',
          'The configuration lives in the link: share it without creating an account.',
        ],
      },
    },
  },
  beverage: {
    id: 'beverage',
    name: 'Beverage',
    copy: {
      es: {
        brand: 'Brote',
        trade: 'Tónicos botánicos',
        title: 'Crea tu tónico.',
        lede: 'Elige la base, los botánicos, el dulzor y el gas. El color, las burbujas y la etiqueta cambian al momento.',
        shows: [
          'El color del vaso se mezcla a partir de los ingredientes elegidos.',
          'Burbujas dibujadas en Canvas 2D que se detienen fuera de pantalla.',
          'Pedido por cajas con etiqueta personalizada y precio de demostración.',
        ],
      },
      en: {
        brand: 'Brote',
        trade: 'Botanical tonics',
        title: 'Make your tonic.',
        lede: 'Choose the base, botanicals, sweetness and fizz. The colour, the bubbles and the label change as you go.',
        shows: [
          'The colour in the glass is mixed from the chosen ingredients.',
          'Bubbles drawn with Canvas 2D that stop when they leave the screen.',
          'Orders by the case with a custom label and a demo price.',
        ],
      },
    },
  },
  food: {
    id: 'food',
    name: 'Food',
    copy: {
      es: {
        brand: 'Casa Comal',
        trade: 'Cocina de comal y brasa',
        title: 'La carta, lista para pedir.',
        lede: 'Elige platos, ajusta cada uno y escoge una hora de recogida que la cocina puede cumplir. Así le llegaría el pedido al restaurante.',
        shows: [
          'Carta con modificadores, extras y notas por plato.',
          'Horas de recogida calculadas con el horario y el tiempo de preparación.',
          'La comanda de cocina se genera al momento; en la demostración no se envía.',
        ],
      },
      en: {
        brand: 'Casa Comal',
        trade: 'Griddle and grill kitchen',
        title: 'The menu, ready to order.',
        lede: 'Pick dishes, adjust each one and choose a pickup time the kitchen can meet. This is how the order would reach the restaurant.',
        shows: [
          'A menu with options, extras and notes for each dish.',
          'Pickup times computed from opening hours and preparation time.',
          'The kitchen ticket is generated on the spot; in the demo it is not sent.',
        ],
      },
    },
  },
  fashion: {
    id: 'fashion',
    name: 'Fashion',
    copy: {
      es: {
        brand: 'Trazo',
        trade: 'Estudio de moda',
        title: 'Arma el look.',
        lede: 'Combina prendas y colores capa por capa. El look completo, con su precio, cabe en un enlace.',
        shows: [
          'Prendas dibujadas en vectores: cambian de color sin fotos nuevas.',
          'En el teléfono, cada prenda se cambia deslizando el dedo.',
          'Un look al azar que solo combina colores compatibles.',
        ],
      },
      en: {
        brand: 'Trazo',
        trade: 'Fashion studio',
        title: 'Build the look.',
        lede: 'Combine pieces and colours layer by layer. The whole look, with its price, fits in a link.',
        shows: [
          'Garments drawn as vectors: they change colour without new photos.',
          'On a phone, each piece changes with a swipe.',
          'A random look that only pairs compatible colours.',
        ],
      },
    },
  },
  beauty: {
    id: 'beauty',
    name: 'Beauty',
    copy: {
      es: {
        brand: 'Barro',
        trade: 'Estudio de rituales',
        title: 'Reserva tu ritual.',
        lede: 'Elige un ritual y sus extras, mira cada paso con su duración y encuentra un horario que encaje.',
        shows: [
          'Disponibilidad calculada con la duración del ritual y el tiempo entre citas.',
          'Una línea de tiempo del ritual que crece con cada extra.',
          'Solicitud de cita sin cobros; en la demostración no se reserva.',
        ],
      },
      en: {
        brand: 'Barro',
        trade: 'Ritual studio',
        title: 'Book your ritual.',
        lede: 'Choose a ritual and its extras, see each step with its length and find a time that fits.',
        shows: [
          'Availability computed from the ritual’s length and the time between appointments.',
          'A ritual timeline that grows with every extra.',
          'An appointment request with no charge; in the demo nothing is booked.',
        ],
      },
    },
  },
  architecture: {
    id: 'architecture',
    name: 'Architecture',
    copy: {
      es: {
        brand: 'Residencial Costura',
        trade: 'Vivienda en preventa',
        title: 'Recorre Costura antes de que exista.',
        lede: 'Gira la maqueta, separa las plantas, mueve el sol y elige una vivienda para ver su plano.',
        shows: [
          'Maqueta 3D con sombras que siguen la hora del día.',
          'Plantas separables y el plano de cada vivienda.',
          'Superficies y disponibilidad de demostración por vivienda.',
        ],
      },
      en: {
        brand: 'Residencial Costura',
        trade: 'Homes for sale off plan',
        title: 'Walk through Costura before it exists.',
        lede: 'Turn the model, lift the floors apart, move the sun and pick a home to see its plan.',
        shows: [
          'A 3D model with shadows that follow the time of day.',
          'Floors that lift apart and a plan for every home.',
          'Demo areas and availability for each home.',
        ],
      },
    },
  },
};

/** The experiences that already have a page; Architecture is still planned. */
export const LAB_LIVE: ExperienceIndustry[] = LAB_ORDER.filter((id) => id !== 'architecture');

export const labHref = (id: ExperienceIndustry, lang: Lang) => (lang === 'es' ? `/lab/${id}` : `/en/lab/${id}`);

/** Neighbours in the Lab order, for the links at the end of each page. */
export function labNeighbours(id: ExperienceIndustry): { prev: ExperienceIndustry; next: ExperienceIndustry } {
  const i = LAB_LIVE.indexOf(id);
  const n = LAB_LIVE.length;
  return { prev: LAB_LIVE[(i - 1 + n) % n]!, next: LAB_LIVE[(i + 1) % n]! };
}
