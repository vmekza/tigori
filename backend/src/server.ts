import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDb } from './db/connectDb';

import { errorHandler } from './middlewares/errorHandler';
import { authRoutes } from './routes/authRoutes';
import { teamRoutes } from './routes/teamRoutes';
import { playerAuthRoutes } from './routes/playerAuthRoutes';
import { playerRoutes } from './routes/playerRoutes';

dotenv.config();

export const app = express();

app.use(cors());
app.use(express.json());

app.use('/auth/player', playerAuthRoutes); // player register/login
app.use('/auth', authRoutes); // coach register/login
app.use('/teams', teamRoutes);
app.use('/player', playerRoutes);

app.get('/health', (_req: Request, res: Response) => res.json({ ok: true }));

app.use(errorHandler);

export async function bootstrap() {
  try {
    await connectDb();

    const port = Number(process.env.PORT ?? 4000);
    app.listen(port, '0.0.0.0', () => {
      console.log(`API on http://0.0.0.0:${port}`);
    });
  } catch (err) {
    console.error('Mongo connection error:', err);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') {
  bootstrap();
}
