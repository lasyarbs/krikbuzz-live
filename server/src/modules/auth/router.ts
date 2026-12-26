import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UserModel } from '../../models/index.js';
import { asyncRoute, HttpError, validate } from '../../middleware/http.js';
import { env } from '../../config/env.js';

const router = Router();
const credentials = z.object({ body: z.object({ name: z.string().trim().min(2).max(60).optional(), email: z.string().email().max(254), password: z.string().min(10).max(128) }), params: z.object({}), query: z.object({}) });
const issueToken = (id: string) => jwt.sign({}, env.JWT_SECRET, { subject: id, expiresIn: '7d', issuer: 'krikbuzz-live' });
router.post('/register', validate(credentials), asyncRoute(async (req, res) => {
  const { name, email, password } = req.body as z.infer<typeof credentials>['body'];
  if (!name) throw new HttpError(400, 'Name is required');
  if (await UserModel.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'Email already registered');
  const user = await UserModel.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: issueToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
}));
router.post('/login', validate(credentials), asyncRoute(async (req, res) => {
  const { email, password } = req.body as z.infer<typeof credentials>['body'];
  const user = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Invalid email or password');
  res.json({ token: issueToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
}));
export default router;
