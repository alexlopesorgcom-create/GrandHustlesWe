import { SectionLabel, StatusBadge, type DeliveryStatus } from '@shinovare/design-system/react';
import { HOME, ANCHORS, SITE, type Lang } from '@/lib/content/site';
import { Emph } from './Emph';
import { SiteNav } from './SiteNav';
import { Reveal } from './Reveal';
import { LabGrid } from './LabGrid';
import { SiteFooter } from './SiteFooter';

interface Route {
  name: string;
  status: DeliveryStatus;
  href: string;
  cta: string;
  langNote?: string;
  steps: string[];
}

interface Pending {
  label: string;
  status: DeliveryStatus;
  note: string;
}

const COPY: Record<Lang, { tryIndex: string; tryTitle: string; tryLede: string; routes: Route[]; notYetTitle: string; notYet: Pending[]; dataNote: string; back: string }> = {
  es: {
    tryIndex: 'GUÍA DE PRUEBA',
    tryTitle: 'Qué puedes probar hoy',
    tryLede: 'Cuatro recorridos completos, de principio a fin, con datos ficticios. Lo que cambies en el panel aparece en la tienda.',
    routes: [
      {
        name: 'Atelier Flora',
        status: 'prototype',
        href: '/lab/flora',
        cta: 'Abrir Atelier Flora',
        steps: [
          'Compón un ramo tallo a tallo, con el inventario de prueba del negocio, y gíralo para verlo desde cualquier ángulo.',
          'Elige envoltura, listón y dedicatoria; el precio se recalcula en cada cambio.',
          'Guarda el diseño y abre su enlace en otro navegador para recuperarlo.',
          'Haz un pedido de prueba con recogida o entrega. Se registra en el panel del negocio; no se cobra ni se entrega nada.',
        ],
      },
      {
        name: 'SHINOVARE Control',
        status: 'prototype',
        href: '/control/login',
        cta: 'Entrar a Control',
        steps: [
          'Entra con una de las cuentas de demostración que aparecen en la pantalla de acceso.',
          'Cambia un precio, el stock o la foto de una flor y comprueba el cambio en Atelier Flora.',
          'Edita la portada de la tienda: borrador automático, vista previa, publicación e historial con restauración.',
          'Avanza el pedido que hiciste en la tienda y, con la cuenta de propietaria, exporta un informe CSV.',
        ],
      },
      {
        name: 'SHINOVARE SIGNATURE',
        status: 'prototype',
        href: '/signature',
        cta: 'Ver la guía viva',
        steps: [
          'Recorre los colores, la tipografía, los materiales y las curvas de movimiento del sistema.',
          'Consulta el contraste de cada pareja de colores, calculado a partir de los tokens reales.',
          'Prueba los componentes con el ratón, el tacto o el teclado.',
        ],
      },
      {
        name: 'SHINOVARE Voice · ARIA',
        status: 'prototype',
        href: '/lab/voice.html',
        cta: 'Probar ARIA',
        steps: [
          'Habla o escribe a Aria. Cuéntale qué necesitas y haz preguntas de seguimiento.',
          'Para probar la agenda, usa un alias y pulsa Registrar cita. Puedes cancelar la cita en este navegador. No hay teléfono conectado.',
        ],
      },
    ],
    notYetTitle: 'Qué todavía no está disponible',
    notYet: [
      { label: 'Pagos con Stripe o Square', status: 'credentials', note: 'Adaptadores con verificación de firmas e idempotencia, cubiertos por pruebas. Se conectarán primero en modo de prueba.' },
      { label: 'Funciones de inteligencia artificial', status: 'credentials', note: 'No se habilitan sin los modelos y servicios que requieren.' },
      { label: 'Aplicación móvil', status: 'planned', note: 'Planificada con Expo. No está publicada en App Store ni en Google Play.' },
      { label: 'Resto de industrias del Lab', status: 'planned', note: 'Se abren una a una, solo cuando estén a la altura de Atelier Flora.' },
    ],
    dataNote: 'Los negocios, productos, pedidos y personas de la demostración son ficticios. En el modo de demostración local, los datos vuelven a su estado inicial cuando se reinicia el servidor.',
    back: 'Volver al inicio',
  },
  en: {
    tryIndex: 'TEST GUIDE',
    tryTitle: 'What you can try today',
    tryLede: 'Four complete journeys, end to end, with fictional data. What you change in the panel shows up in the store.',
    routes: [
      {
        name: 'Atelier Flora',
        status: 'prototype',
        href: '/lab/flora',
        cta: 'Open Atelier Flora',
        langNote: 'Store interface in Spanish.',
        steps: [
          'Compose a bouquet stem by stem from the business’s test inventory, and turn it to see it from any angle.',
          'Pick a wrap, ribbon and card; the price is recalculated on every change.',
          'Save the design and open its link in another browser to get it back.',
          'Place a test order for pickup or delivery. It is recorded in the business’s panel; nothing is charged or delivered.',
        ],
      },
      {
        name: 'SHINOVARE Control',
        status: 'prototype',
        href: '/control/login',
        cta: 'Sign in to Control',
        langNote: 'Panel interface in Spanish.',
        steps: [
          'Sign in with one of the demo accounts listed on the sign-in screen.',
          'Change a price, the stock or a flower’s photo and check the change in Atelier Flora.',
          'Edit the store’s front page: automatic draft, preview, publishing and history with restore.',
          'Move along the order you placed in the store and, with the owner account, export a CSV report.',
        ],
      },
      {
        name: 'SHINOVARE SIGNATURE',
        status: 'prototype',
        href: '/en/signature',
        cta: 'See the living guide',
        steps: [
          'Walk through the system’s colours, type, materials and motion curves.',
          'Check the contrast of every colour pair, computed from the real tokens.',
          'Try the components with a mouse, touch or keyboard.',
        ],
      },
      {
        name: 'SHINOVARE Voice · ARIA',
        status: 'prototype',
        href: '/lab/voice.html?lang=en',
        cta: 'Try ARIA',
        steps: [
          'Talk or type to Aria. Describe your project and ask follow-up questions.',
          'Use an alias and press Book appointment to test the calendar. You can cancel the booking in this browser. No phone is connected.',
        ],
      },
    ],
    notYetTitle: 'Not available yet',
    notYet: [
      { label: 'Payments with Stripe or Square', status: 'credentials', note: 'Adapters with signature verification and idempotency, covered by tests. They will be connected in test mode first.' },
      { label: 'Artificial intelligence features', status: 'credentials', note: 'Not enabled without the models and services they require.' },
      { label: 'Mobile app', status: 'planned', note: 'Planned with Expo. It is not published on the App Store or Google Play.' },
      { label: 'Other Lab industries', status: 'planned', note: 'They open one at a time, only when they match Atelier Flora’s standard.' },
    ],
    dataNote: 'The businesses, products, orders and people in the demo are fictional. In local demo mode, data returns to its initial state when the server restarts.',
    back: 'Back to home',
  },
};

export function LabIndex({ lang }: { lang: Lang }) {
  const c = SITE[lang];
  const t = COPY[lang];
  const home = HOME[lang];
  const nav = { ...c.nav, languageHref: lang === 'es' ? '/en/lab' : '/lab' };
  return (
    <>
      <SiteNav copy={nav} anchors={ANCHORS[lang]} home={home} cta={SITE[lang].identity.ctas.find((x) => x.num === '04')?.label} />
      <Reveal />
      <main id="contenido" className="site-main site-page" tabIndex={-1}>
        <section className="site-section site-page__first" aria-labelledby="lab-title">
          <div className="site-wrap">
            <header className="site-section__head">
              <div>
                <SectionLabel index="05">EXPERIENCE LAB</SectionLabel>
                <h1 id="lab-title" className="site-section__title">
                  <Emph text={c.lab.title} />
                </h1>
              </div>
              <p className="site-section__lede">{c.lab.lede}</p>
            </header>
            <LabGrid lang={lang} lead />
          </div>
        </section>

        <section className="site-section" aria-labelledby="try-title">
          <div className="site-wrap">
            <header className="site-section__head">
              <div>
                <SectionLabel index="05.1">{t.tryIndex}</SectionLabel>
                <h2 id="try-title" className="site-section__title">
                  {t.tryTitle}
                </h2>
              </div>
              <p className="site-section__lede">{t.tryLede}</p>
            </header>
            <ol className="lab-routes">
              {t.routes.map((r, i) => (
                <li key={r.name} className="lab-route shv-panel" data-reveal style={{ ['--d' as string]: i }}>
                  <div className="lab-route__head">
                    <span className="lab-route__num" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className="lab-route__name">{r.name}</h3>
                    <StatusBadge status={r.status} lang={lang} />
                  </div>
                  <ol className="lab-route__steps">
                    {r.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                  <div className="lab-route__foot">
                    <a className="shv-btn" data-variant={i === 0 ? 'primary' : 'secondary'} data-size="m" href={r.href} hrefLang={r.langNote ? 'es' : undefined}>
                      <span className="shv-btn__face">{r.cta} →</span>
                    </a>
                    {r.langNote ? <span className="shv-small lab-route__lang">{r.langNote}</span> : null}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="site-section" aria-labelledby="pending-title">
          <div className="site-wrap">
            <div className="lab-pending">
            <h2 id="pending-title" className="lab-pending__title">
              {t.notYetTitle}
            </h2>
            <ul className="lab-pending__list">
              {t.notYet.map((p) => (
                <li key={p.label}>
                  <div className="lab-pending__row">
                    <strong>{p.label}</strong>
                    <StatusBadge status={p.status} lang={lang} />
                  </div>
                  <p>{p.note}</p>
                </li>
              ))}
            </ul>
            <p className="shv-small lab-pending__note">{t.dataNote}</p>
            <a className="shv-btn" data-variant="ghost" data-size="s" href={home} style={{ justifySelf: 'start' }}>
              <span className="shv-btn__face">← {t.back}</span>
            </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} languageHref={nav.languageHref} />
    </>
  );
}
