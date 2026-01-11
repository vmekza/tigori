import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type AuthRequest = Request & { user?: { coachId: string } };

export function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) return res.status(401).json({ error: 'Missing token' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as {
      coachId: string;
    };
    req.user = { coachId: payload.coachId };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
