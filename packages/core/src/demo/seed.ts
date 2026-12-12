import type { Database } from '@shinovare/database';
import { withTenant } from '@shinovare/database';
import { addMembership, createTenant, createUser, getTenantBySlug } from '../services/auth';
import { ensurePage } from '../services/pages';
import { defaultFloraPage, type FloraSpecies, type FloraRole } from '../verticals/flora';

/**
 * Demo data. Every business here is FICTITIOUS and flagged is_demo. Emails use the reserved
 * `.test` TLD (RFC 2606) so they can never reach a real inbox.
 */
export const DEMO = {
  platformSlug: 'shinovare',
  floraSlug: 'atelier-flora-demo',
  bodegaSlug: 'bodega-norte-demo',
  users: {
    floraOwner: 'propietaria@flora.demo.test',
    floraStaff: 'personal@flora.demo.test',
    platform: 'equipo@shinovare.demo.test',
    bodegaOwner: 'propietario@bodega.demo.test',
  },
} as const;

type Stem = [name: string, species: FloraSpecies, role: FloraRole, petal: string, shade: string, center: string, scale: number, price: number, stock: number, colorName: string, family: string, description: string];

const STEMS: Stem[] = [
  ['Rosa Porcelana', 'rose', 'focal', '#f4efe6', '#d9cfc0', '#e8dcc6', 1, 450, 60, 'Marfil', 'Rosa', 'Pétalos densos color marfil con borde cálido.'],
  ['Rosa Rubor', 'rose', 'focal', '#efc2c0', '#c98987', '#e2a7a3', 1, 450, 48, 'Rosa empolvado', 'Rosa', 'Rosa de tono empolvado, abre en espiral.'],
  ['Rosa Carmesí', 'rose', 'focal', '#9e1f2c', '#5e0f19', '#7a1521', 1, 500, 40, 'Carmesí', 'Rosa', 'Rojo profundo con sombras vino.'],
  ['Peonía Nube', 'peony', 'focal', '#f6d8dc', '#dea9b0', '#f0c4ca', 1.5, 900, 18, 'Rosa nube', 'Peonía', 'Cabeza amplia y esponjada.'],
  ['Peonía Coral', 'peony', 'focal', '#f2967f', '#c8634e', '#f7b9a1', 1.45, 950, 12, 'Coral', 'Peonía', 'Coral luminoso que se aclara al abrir.'],
  ['Ranúnculo Durazno', 'ranunculus', 'secondary', '#f7c4a0', '#dd9a6f', '#8a9a4f', 0.82, 400, 30, 'Durazno', 'Ranúnculo', 'Capas finas y apretadas, centro verde.'],
  ['Tulipán Mantequilla', 'tulip', 'secondary', '#f6dc7d', '#d9b54a', '#efc95f', 0.85, 320, 50, 'Mantequilla', 'Tulipán', 'Copa amarilla suave.'],
  ['Tulipán Ciruela', 'tulip', 'secondary', '#5b2a4e', '#381632', '#6e3660', 0.85, 340, 36, 'Ciruela', 'Tulipán', 'Morado casi negro, satinado.'],
  ['Cala Medianoche', 'calla', 'secondary', '#4a1328', '#260712', '#d6b24c', 0.95, 650, 20, 'Borgoña', 'Cala', 'Espata escultural color vino.'],
  ['Lisianthus Lavanda', 'lisianthus', 'secondary', '#c9b4e3', '#9b84bf', '#e8dff2', 0.8, 380, 40, 'Lavanda', 'Lisianthus', 'Pétalos de seda en copa abierta.'],
  ['Hortensia Glaciar', 'hydrangea', 'focal', '#b9cde6', '#86a3c9', '#dde7f3', 1.55, 800, 15, 'Azul glaciar', 'Hortensia', 'Esfera de florecillas azul pálido.'],
  ['Gerbera Mandarina', 'gerbera', 'secondary', '#f08a2e', '#c4621b', '#5a3417', 0.95, 280, 45, 'Mandarina', 'Gerbera', 'Radial y alegre.'],
  ['Orquídea Luna', 'orchid', 'focal', '#fbf8f4', '#e4d9e6', '#c9407a', 1.2, 1400, 8, 'Blanco luna', 'Orquídea', 'Vara de phalaenopsis blanca.'],
  ['Lavanda Provenza', 'lavender', 'filler', '#8f7cc2', '#5f4f92', '#a99bd4', 0.9, 220, 40, 'Lavanda', 'Lavanda', 'Espiga aromática.'],
  ['Gypsophila Bruma', 'gypsophila', 'filler', '#fbfaf6', '#e3e1d8', '#f3f1ea', 1, 240, 50, 'Blanco', 'Gypsophila', 'Nube de florecillas.'],
  ['Eucalipto Plata', 'eucalyptus', 'greenery', '#9fb3a6', '#6f8578', '#c3d1c6', 1, 200, 80, 'Verde plata', 'Eucalipto', 'Hojas redondas azuladas.'],
  ['Helecho Bosque', 'fern', 'greenery', '#47704f', '#2c4a33', '#5f8a66', 1.1, 160, 60, 'Verde bosque', 'Helecho', 'Fronda fina y ligera.'],
];

const WRAPS: Array<[string, string, string, 'linen' | 'tissue' | 'kraft' | 'cellophane' | 'silk', number, number, string]> = [
  ['Papel Lino Natural', '#e8dfcf', '#cbbfa9', 'linen', 600, 40, 'Lino'],
  ['Seda Obsidiana', '#1d1f22', '#3a3d42', 'silk', 700, 25, 'Obsidiana'],
  ['Papel Rosa Empolvado', '#e9c9c4', '#cfa39d', 'tissue', 600, 30, 'Rosa empolvado'],
  ['Kraft Clásico', '#b98d5f', '#946b42', 'kraft', 400, 50, 'Kraft'],
  ['Celofán Cristal', '#e9f1f4', '#c4d6dc', 'cellophane', 300, 60, 'Cristal'],
];

const RIBBONS: Array<[string, string, 'satin' | 'velvet' | 'silk' | 'jute', number, number, string]> = [
  ['Listón Satén Marfil', '#f1eadc', 'satin', 200, 80, 'Marfil'],
  ['Listón Terciopelo Bosque', '#24412d', 'velvet', 300, 40, 'Verde bosque'],
  ['Listón Seda Borgoña', '#6b1a2b', 'silk', 300, 40, 'Borgoña'],
  ['Cordel de Yute', '#a88a5e', 'jute', 150, 60, 'Yute'],
];

/**
 * Seed the demo once. Several serverless instances can boot at the same moment against one empty
 * shared Postgres: a transaction-scoped advisory lock, held on its own pooled connection, lets one
 * of them seed while the others wait and then find the data (the pool therefore needs at least
 * two connections, as the default of five provides). PGlite is one process with one connection,
 * so it takes no lock: a query outside the open transaction would wait on that transaction.
 */
export async function seedDemo(db: Database, password: string): Promise<{ created: boolean }> {
  if (db.kind !== 'postgres') return seedOnce(db, password);
  return db.transaction(async (lock) => {
    await lock.query(`select pg_advisory_xact_lock(hashtext('shinovare_demo_seed'))`);
    return seedOnce(db, password);
  });
}

async function seedOnce(db: Database, password: string): Promise<{ created: boolean }> {
  if (await getTenantBySlug(db, DEMO.floraSlug)) return { created: false };

  const platform = (await getTenantBySlug(db, DEMO.platformSlug)) ?? (await createTenant(db, { slug: DEMO.platformSlug, name: 'SHINOVARE GROUP', kind: 'platform', plan: 'intelligence' }));
  const flora = await createTenant(db, { slug: DEMO.floraSlug, name: 'Atelier Flora (demo)', plan: 'business', isDemo: true, status: 'sandbox' });
  const bodega = await createTenant(db, { slug: DEMO.bodegaSlug, name: 'Bodega Norte (demo)', plan: 'starter', isDemo: true, status: 'sandbox' });

  const owner = await createUser(db, { email: DEMO.users.floraOwner, name: 'Valeria (demo)', password });
  const staff = await createUser(db, { email: DEMO.users.floraStaff, name: 'Tomás (demo)', password });
  const team = await createUser(db, { email: DEMO.users.platform, name: 'Equipo SHINOVARE (demo)', password, platformRole: 'platform_admin' });
  const bodegaOwner = await createUser(db, { email: DEMO.users.bodegaOwner, name: 'Ramiro (demo)', password });
  await addMembership(db, owner.id, flora.id, 'owner');
  await addMembership(db, staff.id, flora.id, 'staff');
  await addMembership(db, team.id, platform.id, 'owner');
  await addMembership(db, team.id, flora.id, 'admin');
  await addMembership(db, bodegaOwner.id, bodega.id, 'owner');

  await withTenant(db, flora.id, async (tx) => {
    const cats: Record<string, string> = {};
    for (const [i, [name, slug]] of [['Flores', 'flores'], ['Follaje', 'follaje'], ['Envolturas', 'envolturas'], ['Listones', 'listones'], ['Detalles', 'detalles']].entries()) {
      const r = await tx.query<{ id: string }>(`insert into categories (tenant_id, name, slug, position) values ($1,$2,$3,$4) returning id`, [flora.id, name, slug, i]);
      cats[slug!] = r.rows[0]!.id;
    }
    let pos = 0;
    const insert = async (name: string, kind: string, category: string, priceCents: number, stock: number, description: string, attributes: Record<string, unknown>) => {
      const slug = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const r = await tx.query<{ id: string }>(
        `insert into products (tenant_id, category_id, name, slug, description, kind, price_cents, stock, low_stock_threshold, attributes, position)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
        [flora.id, cats[category], name, slug, description, kind, priceCents, stock, Math.max(3, Math.round(stock * 0.15)), JSON.stringify(attributes), pos++],
      );
      await tx.query(`insert into inventory_movements (tenant_id, product_id, delta, reason, note) values ($1,$2,$3,'restock','Inventario inicial (demo)')`, [flora.id, r.rows[0]!.id, stock]);
    };
    for (const [name, species, role, petal, shade, center, scale, price, stock, colorName, family, description] of STEMS) {
      await insert(name, 'stem', role === 'greenery' ? 'follaje' : 'flores', price, stock, description, { species, role, palette: { petal, shade, center }, scale, colorName, family });
    }
    for (const [name, color, edge, texture, price, stock, colorName] of WRAPS) {
      await insert(name, 'wrap', 'envolturas', price, stock, `Envoltura ${colorName.toLowerCase()}.`, { color, edge, texture, colorName });
    }
    for (const [name, color, texture, price, stock, colorName] of RIBBONS) {
      await insert(name, 'ribbon', 'listones', price, stock, `Listón ${colorName.toLowerCase()}.`, { color, texture, colorName });
    }
    await insert('Tarjeta de dedicatoria', 'card', 'detalles', 250, 200, 'Tarjeta en papel de algodón escrita a mano.', {});
    await tx.query(
      `insert into tenant_settings (tenant_id, data) values ($1, $2)`,
      [
        flora.id,
        JSON.stringify({
          // Fictional business: the zone is a stated demo assumption, editable in Control → Ajustes.
          currency: 'USD', timeZone: 'America/Chicago', pickupEnabled: true, deliveryEnabled: true, showStockToCustomers: true, acceptOrders: true,
          minLeadMinutes: 120, taxRateBps: 0, designFeeCents: 1200, pickupHours: { open: '10:00', close: '19:00' },
          deliveryZones: [
            { id: 'centro', name: 'Zona centro (0–5 km)', feeCents: 800 },
            { id: 'media', name: 'Zona media (5–12 km)', feeCents: 1400 },
            { id: 'extendida', name: 'Zona extendida (12–20 km)', feeCents: 2200 },
          ],
        }),
      ],
    );
    await tx.query(`insert into branches (tenant_id, name, address, pickup_enabled, delivery_enabled) values ($1, 'Taller principal (ficticio)', 'Dirección ficticia de demostración', true, true)`, [flora.id]);
    for (const p of ['stripe', 'square']) {
      await tx.query(`insert into integrations (tenant_id, provider, mode, status) values ($1, $2, 'test', 'not_connected')`, [flora.id, p]);
    }
  });
  await ensurePage(db, flora.id, 'home', 'Inicio de la tienda', defaultFloraPage, owner.id);

  await withTenant(db, bodega.id, async (tx) => {
    for (const [name, price, stock] of [['Café de grano 1 kg', 1800, 20], ['Pan de masa madre', 650, 12], ['Aceite de oliva 500 ml', 1250, 9]] as const) {
      await tx.query(`insert into products (tenant_id, name, slug, price_cents, stock) values ($1,$2,$3,$4,$5)`, [
        bodega.id, name, name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), price, stock,
      ]);
    }
  });
  return { created: true };
}
