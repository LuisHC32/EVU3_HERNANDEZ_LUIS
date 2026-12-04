import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { getAllowedOrigins } from './config';
import { authRouter } from './routes/auth';
import { tasksRouter } from './routes/tasks';

type HttpError = Error & { type?: string };

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = getAllowedOrigins();
      callback(null, allowed.includes(origin));
    },
  }),
);
app.use(express.json({ limit: '50kb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/auth', authRouter);
app.use('/tasks', tasksRouter);

app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON inválido' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'El cuerpo excede el tamaño máximo permitido' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});
