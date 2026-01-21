import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

type PlayerJwtPayload = {
  playerId: string;
  teamId: string;
};

export function requirePlayerAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }

  const token = header.slice('Bearer '.length);

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET as string,
    ) as PlayerJwtPayload;
    (req as any).playerId = payload.playerId;
    (req as any).teamId = payload.teamId;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
