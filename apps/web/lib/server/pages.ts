import 'server-only';
import { floraPageSchema, NotFoundError } from '@shinovare/core';
import type { z } from 'zod';

/** Pages the visual editor can change, each with the schema its content must satisfy. */
const EDITABLE: Record<string, z.ZodType<unknown>> = {
  home: floraPageSchema,
};

export function pageSchema(slug: string): z.ZodType<unknown> {
  const schema = EDITABLE[slug];
  if (!schema) throw new NotFoundError('Esta página no se puede editar.');
  return schema;
}
