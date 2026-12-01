import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation error',
      issues: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'P2002') {
    return res.status(409).json({ error: 'A record with this unique identifier already exists.' });
  }

  if (err instanceof Error) {
    const status = (err as Error & { status?: number }).status || 500;
    return res.status(status).json({
      error: status === 500 ? 'Internal server error' : err.message,
      ...(process.env.NODE_ENV === 'development' ? { detail: err.message } : {}),
    });
  }

  return res.status(500).json({ error: 'Unexpected error' });
}
