import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDb } from './db/connectDb';

import { Coach } from './models/Coach';
import { Team } from './models/Team';

dotenv.config();

connectDb().catch((err) => {
  console.error('Mongo connection error:', err);
  process.exit(1);
});

const app = express();
app.use(cors());
app.use(express.json());

const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

app.get('/health', (_req, res) => res.json({ ok: true }));

app.get(
  '/debug/create',
  asyncHandler(async (_req, res) => {
    const coach = await Coach.create({
      email: `coach_${Date.now()}@test.com`,
      passwordHash: 'test_hash',
      name: 'Test Coach',
    });

    if (!coach) throw new Error('Coach.create returned null');

    const team = await Team.create({
      coachId: coach._id,
      name: 'U13 Tigers',
      sport: 'ice_hockey',
      ageGroup: 'U13',
      joinCode: String(Math.random()).slice(2, 8).toUpperCase(),
    });

    res.json({
      coachId: coach._id.toString(),
      teamId: team._id.toString(),
      joinCode: team.joinCode,
    });
  })
);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err?.message ?? 'Internal server error' });
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`API on http://0.0.0.0:${port}`);
});
