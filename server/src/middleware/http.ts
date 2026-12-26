import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z, type ZodSchema } from 'zod';
import { env } from '../config/env.js';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'HttpError'; }
}
export type AuthRequest = Request & { user?: { id: string } };
export function validate(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({ body: req.body, params: req.params, query: req.query });
    if (!result.success) return next(new HttpError(400, result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')));
    Object.assign(req, { validated: result.data });
    next();
  };
}
export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
  if (!token) return next(new HttpError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub?: string };
    if (!payload.sub || !z.string().min(1).safeParse(payload.sub).success) throw new Error('Invalid subject');
    req.user = { id: payload.sub };
    next();
  } catch { next(new HttpError(401, 'Invalid or expired token')); }
}
export function asyncRoute(fn: (req: AuthRequest, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req as AuthRequest, res)).catch(next); };
}
