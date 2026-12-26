import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import analyticsRoutes from './routes/analyticsRoutes';
import authRoutes from './routes/authRoutes';
import opsRoutes from './routes/opsRoutes';
import queryRoutes from './routes/queryRoutes';
import ruleRoutes from './routes/ruleRoutes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.use('/', opsRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/query', queryRoutes);
  app.use('/api/rules', ruleRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}
