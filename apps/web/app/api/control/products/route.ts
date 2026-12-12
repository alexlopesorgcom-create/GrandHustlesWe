import { createProduct, floraRibbonAttributesSchema, floraStemAttributesSchema, floraWrapAttributesSchema, listProducts, ValidationError } from '@shinovare/core';
import { control, json, readJson } from '@/lib/server/http';

const VERTICAL_ATTRIBUTES = { stem: floraStemAttributesSchema, wrap: floraWrapAttributesSchema, ribbon: floraRibbonAttributesSchema } as const;

export const GET = control('catalog.read', async (_req, { rt, ctx }) => json({ products: await listProducts(rt.db, ctx) }));

export const POST = control('catalog.write', async (req, { rt, ctx }) => {
  const body = await readJson<{ kind?: string; attributes?: unknown }>(req, 16 * 1024);
  // Products the storefront draws (stems, wraps, ribbons) must carry drawable attributes.
  const schema = VERTICAL_ATTRIBUTES[body.kind as keyof typeof VERTICAL_ATTRIBUTES];
  if (schema) {
    const parsed = schema.safeParse(body.attributes);
    if (!parsed.success) throw new ValidationError('Faltan datos para dibujar este producto en el ramo.', { fields: { attributes: parsed.error.issues[0]?.message ?? 'No válido' } });
    body.attributes = parsed.data;
  }
  const product = await createProduct(rt.db, ctx, body);
  return json({ product }, { status: 201 });
});
