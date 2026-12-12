/** Domain errors. The HTTP layer maps `status`; messages are safe to show to end users. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Datos no válidos.', details?: unknown) {
    super(message, 400, 'validation_error', details);
  }
}
export class AuthError extends AppError {
  constructor(message = 'Credenciales inválidas.', code = 'unauthenticated') {
    super(message, 401, code);
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'No tienes permiso para realizar esta acción.') {
    super(message, 403, 'forbidden');
  }
}
/** Also used for cross-tenant access: never reveal that a resource exists in another tenant. */
export class NotFoundError extends AppError {
  constructor(message = 'No encontrado.') {
    super(message, 404, 'not_found');
  }
}
export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 409, 'conflict', details);
  }
}
export class RateLimitError extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super('Demasiadas solicitudes. Inténtalo de nuevo en unos momentos.', 429, 'rate_limited');
  }
}

/** Convert a zod error into a ValidationError with per-field messages. */
export function fromZod(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): ValidationError {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_';
    fields[key] ??= issue.message;
  }
  return new ValidationError('Revisa los campos marcados.', { fields });
}

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}
