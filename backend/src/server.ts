// import express from 'express';
// import cors from 'cors';
// import dotenv from 'dotenv';
// import { connectDb } from './db/connectDb';
// import { errorHandler } from './middlewares/errorHandler';
// import { authRoutes } from './routes/authRoutes';
// import { teamRoutes } from './routes/teamRoutes';

// dotenv.config();

// connectDb().catch((err) => {
//   console.error('Mongo connection error:', err);
//   process.exit(1);
// });

// const app = express();
// app.use(cors());
// app.use(express.json());
// app.use('/auth', authRoutes);
// app.use('/teams', teamRoutes);

// app.get('/health', (_req, res) => res.json({ ok: true }));

// app.use(errorHandler);

// const port = Number(process.env.PORT ?? 4000);
// app.listen(port, '0.0.0.0', () => {
//   console.log(`API on http://0.0.0.0:${port}`);
// });

import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDb } from './db/connectDb';

import { errorHandler } from './middlewares/errorHandler';
import { authRoutes } from './routes/authRoutes';
import { teamRoutes } from './routes/teamRoutes';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/teams', teamRoutes);

app.get('/health', (_req: Request, res: Response) => res.json({ ok: true }));

app.use(errorHandler);

async function bootstrap() {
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

bootstrap();
