import express from 'express';
import cors from 'cors';
import { authRoutes } from './routes/authRoutes';
import { teamRoutes } from './routes/teamRoutes';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // routes
  app.use('/auth', authRoutes);
  app.use('/teams', teamRoutes);

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  return app;
}
