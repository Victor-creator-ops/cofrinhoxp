import express from 'express';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { applySecurityMiddlewares } from './middlewares/security';
import routes from './routes';

export function createApp() {
  const app = express();
  applySecurityMiddlewares(app);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
