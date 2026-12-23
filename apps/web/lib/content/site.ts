import type { DeliveryStatus } from '@shinovare/design-system/react';
import type { MaterialId } from '@shinovare/design-system';

export type Lang = 'es' | 'en';

export type DivisionId =
  | 'studio'
  | 'control'
  | 'connect'
  | 'tap'
  | 'local'
  | 'dashboard'
  | 'intelligence'
  | 'experiences'
  | 'commerce'
  | 'infrastructure'
  | 'security';

/** How the detail panel enters when this division is selected — each one moves differently. */
export type DivisionTransition = 'seam' | 'lift' | 'focus' | 'iris' | 'scan' | 'stack' | 'pulse' | 'unfold' | 'slide' | 'grid' | 'lock';

export interface Division {
  id: DivisionId;
  name: string;
  /** Short identity line. */
  identity: string;
  body: string;
  status: DeliveryStatus;
  statusNote: string;
  transition: DivisionTransition;
  /** SIGNATURE material of the division (shown on its specimen, in 2D and in 3D). */
  material: MaterialId;
}

/** Order + art direction are shared; copy is per language. */
const DIVISION_META: Array<Pick<Division, 'id' | 'status' | 'transition' | 'material'>> = [
  { id: 'studio', status: 'tested', transition: 'seam', material: 'ceramic' },
  { id: 'control', status: 'tested', transition: 'lift', material: 'brushed' },
  { id: 'connect', status: 'credentials', transition: 'scan', material: 'glass' },
  { id: 'tap', status: 'untested', transition: 'iris', material: 'polished' },
  { id: 'local', status: 'in_progress', transition: 'unfold', material: 'matte' },
  { id: 'dashboard', status: 'tested', transition: 'grid', material: 'carbon' },
  { id: 'intelligence', status: 'credentials', transition: 'focus', material: 'glass' },
  { id: 'experiences', status: 'tested', transition: 'stack', material: 'ceramic' },
  { id: 'commerce', status: 'tested', transition: 'slide', material: 'polished' },
  { id: 'infrastructure', status: 'tested', transition: 'pulse', material: 'brushed' },
  { id: 'security', status: 'tested', transition: 'lock', material: 'carbon' },
];

type DivisionCopy = Pick<Division, 'name' | 'identity' | 'body' | 'statusNote'>;

const DIVISIONS_ES: Record<DivisionId, DivisionCopy> = {
  studio: {
    name: 'Studio',
    identity: 'Dirección creativa y sistemas de diseño.',
    body: 'Identidad, interfaz y movimiento construidos como un sistema: tokens, materiales y componentes que cambian de industria sin perder coherencia. Prueba a cambiar la dirección de arte de esta tarjeta.',
    statusNote: 'SHINOVARE SIGNATURE: tokens, contraste AA y geometría verificados con pruebas automáticas.',
  },
  control: {
    name: 'Control',
    identity: 'Administración simple para negocios reales.',
    body: 'Productos, fotos, precios, inventario, pedidos, equipo y un editor visual con borradores, publicación e historial. Todo vive en una base de datos compartida, no en el navegador.',
    statusNote: 'Panel funcional en /control con cuentas de demostración. Pruebas E2E incluidas.',
  },
  connect: {
    name: 'Connect',
    identity: 'Pagos e integraciones, cada una con su estado real.',
    body: 'Adaptadores para Stripe y Square con verificación de firmas, idempotencia y conciliación. Cada comercio conserva su propia cuenta. Esta tarjeta consulta el estado real del servidor.',
    statusNote: 'Código y pruebas listos; conexión real pendiente de credenciales de prueba.',
  },
  tap: {
    name: 'Tap',
    identity: 'QR y NFC que llevan del mundo físico a lo digital.',
    body: 'Códigos QR generados al instante para menús, tarjetas y productos. La escritura NFC depende del dispositivo: esta tarjeta detecta si el tuyo la admite.',
    statusNote: 'QR implementado. Escritura NFC planificada (solo Chrome para Android la admite).',
  },
  local: {
    name: 'Local',
    identity: 'Presencia local que los buscadores entienden.',
    body: 'Datos estructurados, fichas y contenido bilingüe para negocios de barrio. Escribe un nombre y una ciudad para ver el marcado que generaría SHINOVARE.',
    statusNote: 'Generador de datos estructurados en desarrollo; integración con perfiles de negocio planificada.',
  },
  dashboard: {
    name: 'Dashboard',
    identity: 'Lectura clara del negocio.',
    body: 'Ventas por día, ticket medio, inventario bajo y exportación CSV protegida contra inyección de fórmulas. Los datos de esta tarjeta son ficticios y lo indican.',
    statusNote: 'Reportes y exportación implementados en Control y cubiertos por pruebas.',
  },
  intelligence: {
    name: 'Intelligence',
    identity: 'IA con permisos, límites y supervisión.',
    body: 'Antes de conectar cualquier modelo definimos qué puede hacer la IA, quién confirma y cuánto puede gastar. Elige una acción y un rol para ver la política que se aplicaría.',
    statusNote: 'Motor de políticas probado. Ningún modelo está conectado: las funciones de IA permanecen desactivadas.',
  },
  experiences: {
    name: 'Digital Experiences',
    identity: 'Aplicaciones con dirección de arte propia por industria.',
    body: 'Configuradores, tiendas y experiencias interactivas. La primera es Atelier Flora: compón un ramo tallo a tallo con inventario y pedidos reales de prueba.',
    statusNote: 'Atelier Flora y seis experiencias (Luxury, Automotive, Beverage, Food, Fashion y Beauty) disponibles como prototipos. Architecture está planificada.',
  },
  commerce: {
    name: 'Commerce',
    identity: 'Pedidos y pagos que no se duplican ni se pierden.',
    body: 'Precios calculados en el servidor, inventario atómico, claves de idempotencia y una máquina de estados de pago que ignora eventos repetidos o fuera de orden. Pruébala aquí.',
    statusNote: 'Máquina de estados y pedidos idempotentes probados. Cobros reales: no activados.',
  },
  infrastructure: {
    name: 'Infrastructure',
    identity: 'Multiempresa con aislamiento en la base de datos.',
    body: 'Cada negocio vive aislado por políticas de seguridad a nivel de fila en PostgreSQL. Este botón ejecuta ahora mismo, en este servidor, intentos de acceso cruzado entre dos negocios de demostración.',
    statusNote: 'Aislamiento verificado con pruebas automáticas y con la sonda en vivo.',
  },
  security: {
    name: 'Security',
    identity: 'Seguridad verificable, sin promesas vacías.',
    body: 'Contraseñas con scrypt, sesiones opacas, CSRF, límites de frecuencia, validación de archivos por firma binaria y cabeceras estrictas. Esta tarjeta inspecciona las cabeceras reales de esta página.',
    statusNote: 'Controles implementados y probados. No declaramos certificaciones (PCI DSS, SOC 2) sin auditoría.',
  },
};

const DIVISIONS_EN: Record<DivisionId, DivisionCopy> = {
  studio: {
    name: 'Studio',
    identity: 'Creative direction and design systems.',
    body: 'Identity, interface and motion built as one system: tokens, materials and components that change industry without losing coherence. Try switching this card’s art direction.',
    statusNote: 'SHINOVARE SIGNATURE: tokens, AA contrast and geometry verified by automated tests.',
  },
  control: {
    name: 'Control',
    identity: 'Simple administration for real businesses.',
    body: 'Products, photos, prices, inventory, orders, team and a visual editor with drafts, publishing and history. Everything lives in a shared database, not in the browser.',
    statusNote: 'Working panel at /control with demo accounts. End-to-end tests included.',
  },
  connect: {
    name: 'Connect',
    identity: 'Payments and integrations, each with its real status.',
    body: 'Stripe and Square adapters with signature verification, idempotency and reconciliation. Every merchant keeps its own account. This card reads the server’s real status.',
    statusNote: 'Code and tests ready; live connection pending test credentials.',
  },
  tap: {
    name: 'Tap',
    identity: 'QR and NFC from the physical world to digital.',
    body: 'Instant QR codes for menus, cards and products. NFC writing depends on the device: this card detects whether yours supports it.',
    statusNote: 'QR implemented. NFC writing planned (only Chrome on Android supports it).',
  },
  local: {
    name: 'Local',
    identity: 'Local presence search engines understand.',
    body: 'Structured data, listings and bilingual content for neighbourhood businesses. Type a name and a city to see the markup SHINOVARE would generate.',
    statusNote: 'Structured-data generator in development; business-profile integration planned.',
  },
  dashboard: {
    name: 'Dashboard',
    identity: 'A clear read of the business.',
    body: 'Daily sales, average ticket, low stock and CSV export protected against formula injection. The data in this card is fictitious and says so.',
    statusNote: 'Reports and export implemented in Control and covered by tests.',
  },
  intelligence: {
    name: 'Intelligence',
    identity: 'AI with permissions, limits and supervision.',
    body: 'Before connecting any model we define what AI may do, who confirms and how much it may spend. Pick an action and a role to see the policy that would apply.',
    statusNote: 'Policy engine tested. No model is connected: AI features stay disabled.',
  },
  experiences: {
    name: 'Digital Experiences',
    identity: 'Applications with their own art direction per industry.',
    body: 'Configurators, stores and interactive experiences. The first is Atelier Flora: compose a bouquet stem by stem with real test inventory and orders.',
    statusNote: 'Atelier Flora and six experiences (Luxury, Automotive, Beverage, Food, Fashion and Beauty) available as prototypes. Architecture is planned.',
  },
  commerce: {
    name: 'Commerce',
    identity: 'Orders and payments that never duplicate or vanish.',
    body: 'Server-side pricing, atomic inventory, idempotency keys and a payment state machine that ignores repeated or out-of-order events. Try it here.',
    statusNote: 'State machine and idempotent orders tested. Real charges: not enabled.',
  },
  infrastructure: {
    name: 'Infrastructure',
    identity: 'Multi-tenant with isolation inside the database.',
    body: 'Every business is isolated by row-level security policies in PostgreSQL. This button runs cross-tenant access attempts between two demo businesses, right now, on this server.',
    statusNote: 'Isolation verified by automated tests and by the live probe.',
  },
  security: {
    name: 'Security',
    identity: 'Verifiable security, no empty promises.',
    body: 'scrypt passwords, opaque sessions, CSRF, rate limits, file validation by binary signature and strict headers. This card inspects this page’s real headers.',
    statusNote: 'Controls implemented and tested. We claim no certifications (PCI DSS, SOC 2) without an audit.',
  },
};

/**
 * 03 — the division theatre: what each act shows, said plainly. Where the scene is an illustration
 * or uses demo data, the caption says so, as the act itself does.
 */
/**
 * One order, start to finish (04 Showcase): a single continuous shot at Casa Comal, the Lab's invented
 * restaurant. Each step states what exists today, with the project's status vocabulary.
 */
export interface FlowCopy {
  eyebrow: string;
  title: string;
  lede: string;
  /** Always on screen while the shot runs. */
  badge: string;
  of: string;
  lab: string;
  labHref: string;
  steps: Array<{ title: string; body: string; note: string; status: DeliveryStatus }>;
}

export const FLOW: Record<Lang, FlowCopy> = {
  es: {
    eyebrow: 'SIMULACIÓN · DATOS FICTICIOS',
    title: 'Un pedido, *de la mesa al panel.*',
    lede: 'Una sola toma, sin cortes: lo que pasa cuando alguien pide en Casa Comal, un restaurante inventado para estas demostraciones. Cada paso dice qué existe hoy.',
    badge: 'SIMULACIÓN · DATOS FICTICIOS',
    of: 'de 7',
    lab: 'Pedir en Casa Comal, en el Lab',
    labHref: '/lab/food',
    steps: [
      { title: 'La mesa', body: 'Mesa 4. El teléfono toca la etiqueta de la mesa y se abre la carta.', note: 'Ilustración: hoy la mesa usa un código QR; la lectura NFC está planificada.', status: 'planned' },
      { title: 'La carta', body: 'La carta de la casa, sin instalar nada: platos, precios y lo que lleva cada uno.', note: 'Prototipo del Lab: Casa Comal.', status: 'prototype' },
      { title: 'El pedido', body: 'Unos tacos, una quesadilla y dos aguas de jamaica. El pedido se registra una sola vez, aunque se pulse dos veces.', note: 'Pedidos idempotentes de Commerce.', status: 'tested' },
      { title: 'El pago', body: 'Se paga desde el teléfono. Aquí es una simulación: no se cobra nada.', note: 'El cobro real está pendiente de credenciales.', status: 'credentials' },
      { title: 'La cocina', body: 'El pedido entra en el tablero de pedidos y pasa a «En preparación».', note: 'Tablero de pedidos de Control.', status: 'tested' },
      { title: 'La comanda', body: 'Sale la comanda con la mesa y los platos.', note: 'En el Lab la comanda se genera en el navegador; no hay ninguna impresora conectada.', status: 'prototype' },
      { title: 'El panel', body: 'Las ventas del día suben con el pedido nuevo.', note: 'Resumen de Control, con cifras ficticias.', status: 'tested' },
    ],
  },
  en: {
    eyebrow: 'SIMULATION · FICTITIOUS DATA',
    title: 'One order, *from the table to the panel.*',
    lede: 'One continuous shot: what happens when someone orders at Casa Comal, a restaurant invented for these demos. Each step says what exists today.',
    badge: 'SIMULATION · FICTITIOUS DATA',
    of: 'of 7',
    lab: 'Order at Casa Comal, in the Lab',
    labHref: '/en/lab/food',
    steps: [
      { title: 'The table', body: 'Table 4. The phone touches the table’s tag and the menu opens.', note: 'Illustration: today the table uses a QR code; NFC reading is planned.', status: 'planned' },
      { title: 'The menu', body: 'The house menu, nothing to install: dishes, prices and what goes in each.', note: 'Lab prototype: Casa Comal.', status: 'prototype' },
      { title: 'The order', body: 'Tacos, a quesadilla and two hibiscus waters. The order is recorded once, even if the button is pressed twice.', note: 'Commerce’s idempotent orders.', status: 'tested' },
      { title: 'The payment', body: 'Paid from the phone. Here it is a simulation: nothing is charged.', note: 'Real charges are pending credentials.', status: 'credentials' },
      { title: 'The kitchen', body: 'The order lands on the orders board and moves to “Preparing”.', note: 'Control’s orders board.', status: 'tested' },
      { title: 'The ticket', body: 'The kitchen ticket comes out with the table and the dishes.', note: 'In the Lab the ticket is generated in the browser; no printer is connected.', status: 'prototype' },
      { title: 'The panel', body: 'Today’s sales rise with the new order.', note: 'Control’s summary, with fictitious figures.', status: 'tested' },
    ],
  },
};

export interface TheatreCopy {
  of: string;
  demo: string;
  /** Above the interactive cards that follow the theatre. */
  tryThem: string;
  scenes: Record<DivisionId, string>;
}

export const THEATRE: Record<Lang, TheatreCopy> = {
  es: {
    of: 'de 11',
    demo: 'Probar la demo',
    tryThem: 'Pruébalas una por una',
    scenes: {
      studio: 'Las piezas de una interfaz (color, tipo, imagen, acción) encuentran su sitio en la retícula.',
      control: 'Se abre el panel: ventas del día, pedidos y su estado. Las cifras de la pantalla son ficticias.',
      connect: 'Tienda, inventario, reportes y Control comparten los mismos datos. La línea de pagos espera credenciales de prueba.',
      tap: 'Una tarjeta se acerca al teléfono y se abre el menú. Es una ilustración: la lectura NFC depende del dispositivo.',
      local: 'Un pin cae sobre la maqueta del barrio y aparece la ficha del negocio, en español y en inglés. Es un ejemplo.',
      dashboard: 'Las ventas de la semana crecen desde la mesa de carbono. Datos de demostración.',
      intelligence: 'Las señales recorren la red hasta una compuerta de política. No hay ningún modelo conectado: nada pasa de ahí.',
      experiences: 'Los prototipos del Lab, en las pantallas donde se usan.',
      commerce: 'Tres productos cambian de acabado por turnos: el configurador. Sin cobros reales.',
      infrastructure: 'Cada negocio en su compartimento. Una sonda intenta cruzar al otro y la pared la detiene.',
      security: 'El dial gira, los cerrojos cierran y los anillos se ajustan alrededor de la puerta.',
    },
  },
  en: {
    of: 'of 11',
    demo: 'Try the demo',
    tryThem: 'Try them one by one',
    scenes: {
      studio: 'The parts of an interface (colour, type, image, action) find their place on the grid.',
      control: 'The panel opens: today’s sales, orders and their state. The figures on the screen are fictitious.',
      connect: 'Store, inventory, reports and Control share the same data. The payments line waits for test credentials.',
      tap: 'A card comes close to the phone and the menu opens. An illustration: NFC reading depends on the device.',
      local: 'A pin drops on a model of the neighbourhood and the business listing appears, in Spanish and English. An example.',
      dashboard: 'The week’s sales rise from the carbon table. Demo data.',
      intelligence: 'Signals travel through the network up to a policy gate. No model is connected: nothing goes past it.',
      experiences: 'The Lab’s prototypes, on the screens where they are used.',
      commerce: 'Three products change finish in turn: the configurator. No real charges.',
      infrastructure: 'Each business in its own compartment. A probe tries to cross to the other and the wall stops it.',
      security: 'The dial turns, the bolts lock and the rings close in around the door.',
    },
  },
};

export function divisions(lang: Lang): Division[] {
  const copy = lang === 'es' ? DIVISIONS_ES : DIVISIONS_EN;
  return DIVISION_META.map((m) => ({ ...m, ...copy[m.id] }));
}

export interface SiteCopy {
  lang: Lang;
  meta: { title: string; description: string };
  nav: { divisions: string; work: string; lab: string; plans: string; contact: string; control: string; skip: string; language: string; languageHref: string; languageLabel: string; menu: string; home: string; label: string };
  intro: { skip: string; replay: string; label: string };
  identity: { eyebrow: string; title: [string, string]; pillars: string; lede: string; ctas: Array<{ num: string; label: string; href: string; primary?: boolean }>; scroll: string };
  world: { index: string; title: string; lede: string; demo: string; status: string };
  showcase: {
    index: string; title: string; lede: string;
    items: Array<{ id: string; title: string; kind: string; status: 'prototype' | 'concept' | 'planned'; body: string; href?: string; cta?: string }>;
    live: string; loadLive: string; compareTitle: string; compareBefore: string; compareAfter: string; compareNote: string; clientsNote: string;
  };
  lab: { index: string; title: string; lede: string; open: string; verticals: Array<{ id: string; name: string; line: string; status: DeliveryStatus; href?: string }> };
  business: { index: string; title: string; lede: string; month: string; custom: string; from: string; includes: string; limits: string; starterNote: string; estimator: string };
  connection: { index: string; title: string; lede: string };
  evolution: { index: string; title: [string, string]; body: string; cta: string };
  footer: { note: string; status: string; replay: string; motion: string; motionFull: string; motionReduced: string; rights: string };
}

export const SITE: Record<Lang, SiteCopy> = {
  es: {
    lang: 'es',
    meta: {
      title: 'SHINOVARE GROUP — Beyond the ordinary',
      description:
        'Estudio de tecnología: experiencias digitales, plataforma multiempresa, pagos, administración y diseño con dirección de arte propia.',
    },
    nav: { divisions: 'Divisiones', work: 'Trabajo', lab: 'Lab', plans: 'Planes', contact: 'Contacto', control: 'Control', skip: 'Saltar al contenido', language: 'English', languageHref: '/en', languageLabel: 'Ver en inglés', menu: 'Menú', home: 'SHINOVARE GROUP — inicio', label: 'Principal' },
    intro: { skip: 'Saltar intro', replay: 'Ver intro de nuevo', label: 'Introducción animada de SHINOVARE' },
    identity: {
      eyebrow: 'SHINOVARE GROUP',
      title: ['Beyond the', 'ordinary.'],
      pillars: 'INTELLIGENCE · INNOVATION · EVOLUTION',
      lede: 'Diseñamos y construimos tecnología para negocios que no quieren parecerse a los demás: experiencias, comercio, administración e infraestructura en un solo sistema.',
      ctas: [
        { num: '01', label: 'Explorar nuestro trabajo', href: '#trabajo', primary: true },
        { num: '02', label: 'Descubrir tecnologías', href: '#divisiones' },
        { num: '03', label: 'Probar aplicaciones', href: '/lab' },
        { num: '04', label: 'Crear un proyecto', href: '#contacto' },
      ],
      scroll: 'Desliza',
    },
    world: { index: '03 — DIGITAL WORLD', title: 'Once divisiones. *Un solo sistema.*', lede: 'Selecciona una división. Cada una incluye una demostración que funciona aquí mismo, con su estado real de desarrollo.', demo: 'Demostración', status: 'Estado' },
    showcase: {
      index: '04 — SHOWCASE',
      title: 'Trabajo propio, *etiquetado con honestidad.*',
      lede: 'Todo lo que ves aquí es producto de SHINOVARE. Cada pieza indica si es un prototipo funcional, un concepto o un trabajo planificado.',
      items: [
        { id: 'flora', title: 'Atelier Flora', kind: 'Tienda + configurador floral', status: 'prototype', body: 'Ramo compuesto tallo a tallo, inventario real de prueba, pedidos idempotentes y contenido editable desde Control.', href: '/lab/flora', cta: 'Abrir Atelier Flora' },
        { id: 'control', title: 'SHINOVARE Control', kind: 'Panel de administración', status: 'prototype', body: 'Inventario, pedidos, editor visual con historial, exportaciones, equipo y auditoría sobre PostgreSQL con aislamiento por negocio.', href: '/control', cta: 'Entrar con cuenta demo' },
        { id: 'signature', title: 'SHINOVARE SIGNATURE', kind: 'Sistema de diseño', status: 'prototype', body: 'Tokens, materiales, componentes accesibles y motor de movimiento propios. Documentado como guía viva.', href: '/signature', cta: 'Ver la guía viva' },
      ],
      live: 'En vivo',
      loadLive: 'Cargar demo en vivo',
      compareTitle: 'Genérico frente a SIGNATURE',
      compareBefore: 'Plantilla genérica',
      compareAfter: 'SHINOVARE SIGNATURE',
      compareNote: 'Comparación ilustrativa creada por SHINOVARE; no representa a ningún cliente.',
      clientsNote: 'Los proyectos de clientes solo se publicarán con su autorización por escrito.',
    },
    lab: {
      index: '05 — EXPERIENCE LAB',
      title: 'Prueba la tecnología *sin registrarte.*',
      lede: 'Cada industria tiene su propia dirección de arte. Abrimos una a una, solo cuando están a la altura.',
      open: 'Abrir',
      verticals: [
        { id: 'flora', name: 'Atelier Flora', line: 'Floristería · ramos a medida', status: 'prototype', href: '/lab/flora' },
        { id: 'luxury', name: 'Luxury', line: 'Relojería · vista explosionada', status: 'prototype', href: '/lab/luxury' },
        { id: 'automotive', name: 'Automotive', line: 'Configurador de vehículos', status: 'prototype', href: '/lab/automotive' },
        { id: 'beverage', name: 'Beverage', line: 'Bebidas · personalización', status: 'prototype', href: '/lab/beverage' },
        { id: 'food', name: 'Food', line: 'Restaurantes · menús y pedidos', status: 'prototype', href: '/lab/food' },
        { id: 'fashion', name: 'Fashion', line: 'Moda · probador de combinaciones', status: 'prototype', href: '/lab/fashion' },
        { id: 'beauty', name: 'Beauty', line: 'Belleza · reservas y rituales', status: 'prototype', href: '/lab/beauty' },
        { id: 'architecture', name: 'Architecture', line: 'Arquitectura · recorridos', status: 'planned' },
      ],
    },
    business: {
      index: '06 — BUSINESS',
      title: 'Planes claros, *costos calculados.*',
      lede: 'Nada ilimitado sin números detrás. Calcula una estimación orientativa de tu proyecto en segundos.',
      month: '/mes',
      custom: 'A medida',
      from: 'desde',
      includes: 'Incluye',
      limits: 'Límites',
      starterNote: 'Starter con desarrollo bonificado: propuesta sujeta a validación comercial y a requisitos de elegibilidad.',
      estimator: 'Estimador de proyecto',
    },
    connection: { index: '07 — CONNECTION', title: 'Hablemos de *tu proyecto.*', lede: 'Tu solicitud se guarda en la base de datos de SHINOVARE y aparece en nuestro panel de prospectos. Te diremos exactamente qué ocurrió con ella.' },
    evolution: { index: '08 — EVOLUTION', title: ['Lo ordinario era', 'solo el punto de partida.'], body: 'Construimos por fases, cada una utilizable y verificable. Esta página es la primera.', cta: 'Crear un proyecto' },
    footer: {
      note: 'Sitio en construcción activa. Los estados de cada función se indican junto a ella.',
      status: 'Estado del proyecto',
      replay: 'Ver intro de nuevo',
      motion: 'Movimiento',
      motionFull: 'Completo',
      motionReduced: 'Reducido',
      rights: '© SHINOVARE GROUP',
    },
  },
  en: {
    lang: 'en',
    meta: {
      title: 'SHINOVARE GROUP — Beyond the ordinary',
      description: 'Technology studio: digital experiences, multi-tenant platform, payments, administration and design with its own art direction.',
    },
    nav: { divisions: 'Divisions', work: 'Work', lab: 'Lab', plans: 'Plans', contact: 'Contact', control: 'Control', skip: 'Skip to content', language: 'Español', languageHref: '/es', languageLabel: 'View in Spanish', menu: 'Menu', home: 'SHINOVARE GROUP — home', label: 'Main' },
    intro: { skip: 'Skip intro', replay: 'Replay intro', label: 'SHINOVARE animated introduction' },
    identity: {
      eyebrow: 'SHINOVARE GROUP',
      title: ['Beyond the', 'ordinary.'],
      pillars: 'INTELLIGENCE · INNOVATION · EVOLUTION',
      lede: 'We design and build technology for businesses that refuse to look like everyone else: experiences, commerce, administration and infrastructure in one system.',
      ctas: [
        { num: '01', label: 'Explore our work', href: '#work', primary: true },
        { num: '02', label: 'Discover technologies', href: '#divisions' },
        { num: '03', label: 'Try applications', href: '/en/lab' },
        { num: '04', label: 'Start a project', href: '#contact' },
      ],
      scroll: 'Scroll',
    },
    world: { index: '03 — DIGITAL WORLD', title: 'Eleven divisions. *One system.*', lede: 'Select a division. Each one includes a demo that works right here, with its real development status.', demo: 'Demo', status: 'Status' },
    showcase: {
      index: '04 — SHOWCASE',
      title: 'Our own work, *honestly labelled.*',
      lede: 'Everything here is a SHINOVARE product. Each piece states whether it is a working prototype, a concept or planned work.',
      items: [
        { id: 'flora', title: 'Atelier Flora', kind: 'Store + floral configurator', status: 'prototype', body: 'Bouquets composed stem by stem, real test inventory, idempotent orders and content editable from Control.', href: '/lab/flora', cta: 'Open Atelier Flora' },
        { id: 'control', title: 'SHINOVARE Control', kind: 'Administration panel', status: 'prototype', body: 'Inventory, orders, visual editor with history, exports, team and audit on PostgreSQL with per-business isolation.', href: '/control', cta: 'Sign in with a demo account' },
        { id: 'signature', title: 'SHINOVARE SIGNATURE', kind: 'Design system', status: 'prototype', body: 'Our own tokens, materials, accessible components and motion engine. Documented as a living guide.', href: '/en/signature', cta: 'See the living guide' },
      ],
      live: 'Live',
      loadLive: 'Load live demo',
      compareTitle: 'Generic versus SIGNATURE',
      compareBefore: 'Generic template',
      compareAfter: 'SHINOVARE SIGNATURE',
      compareNote: 'Illustrative comparison made by SHINOVARE; it does not represent any client.',
      clientsNote: 'Client projects will only be published with their written permission.',
    },
    lab: {
      index: '05 — EXPERIENCE LAB',
      title: 'Try the technology *without signing up.*',
      lede: 'Every industry gets its own art direction. We open them one by one, only when they are ready.',
      open: 'Open',
      verticals: [
        { id: 'flora', name: 'Atelier Flora', line: 'Florist · bespoke bouquets', status: 'prototype', href: '/lab/flora' },
        { id: 'luxury', name: 'Luxury', line: 'Watchmaking · exploded view', status: 'prototype', href: '/en/lab/luxury' },
        { id: 'automotive', name: 'Automotive', line: 'Vehicle configurator', status: 'prototype', href: '/en/lab/automotive' },
        { id: 'beverage', name: 'Beverage', line: 'Drinks · personalisation', status: 'prototype', href: '/en/lab/beverage' },
        { id: 'food', name: 'Food', line: 'Restaurants · menus and orders', status: 'prototype', href: '/en/lab/food' },
        { id: 'fashion', name: 'Fashion', line: 'Fashion · outfit builder', status: 'prototype', href: '/en/lab/fashion' },
        { id: 'beauty', name: 'Beauty', line: 'Beauty · bookings and rituals', status: 'prototype', href: '/en/lab/beauty' },
        { id: 'architecture', name: 'Architecture', line: 'Architecture · walkthroughs', status: 'planned' },
      ],
    },
    business: {
      index: '06 — BUSINESS',
      title: 'Clear plans, *calculated costs.*',
      lede: 'Nothing unlimited without numbers behind it. Get an indicative estimate for your project in seconds.',
      month: '/mo',
      custom: 'Custom',
      from: 'from',
      includes: 'Includes',
      limits: 'Limits',
      starterNote: 'Starter with gifted development: a proposal subject to business validation and eligibility requirements.',
      estimator: 'Project estimator',
    },
    connection: { index: '07 — CONNECTION', title: 'Let’s talk about *your project.*', lede: 'Your request is stored in SHINOVARE’s database and appears in our prospects panel. We will tell you exactly what happened to it.' },
    evolution: { index: '08 — EVOLUTION', title: ['The ordinary was', 'only the starting point.'], body: 'We build in phases, each one usable and verifiable. This page is the first.', cta: 'Start a project' },
    footer: {
      note: 'Site under active construction. Each feature’s status is shown next to it.',
      status: 'Project status',
      replay: 'Replay intro',
      motion: 'Motion',
      motionFull: 'Full',
      motionReduced: 'Reduced',
      rights: '© SHINOVARE GROUP',
    },
  },
};

/** Section anchors per language (ids must stay stable for links and tests). */
/** Each language's home. The root redirects to the English one (next.config.ts). */
export const HOME: Record<Lang, string> = { es: '/es', en: '/en' };

export const ANCHORS: Record<Lang, { divisions: string; work: string; lab: string; plans: string; contact: string; identity: string; evolution: string }> = {
  es: { divisions: 'divisiones', work: 'trabajo', lab: 'lab', plans: 'planes', contact: 'contacto', identity: 'identidad', evolution: 'evolucion' },
  en: { divisions: 'divisions', work: 'work', lab: 'lab', plans: 'plans', contact: 'contact', identity: 'identity', evolution: 'evolution' },
};
