import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { metricsQuerySchema } from '../schemas';
import { MetricsService } from '../services/MetricsService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new MetricsService();

router.get(
  '/devops',
  validate({ query: metricsQuerySchema }),
  asyncHandler(async (_req, res) => {
    const { dias } = res.locals.query as { dias: number };
    res.json(await service.devops(dias));
  }),
);

export default router;
