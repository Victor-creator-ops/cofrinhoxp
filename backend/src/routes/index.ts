import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { authLimiter } from '../middlewares/rateLimit';
import { telemetryMiddleware } from '../middlewares/telemetry';
import authRoutes from './auth.routes';
import caixinhasRoutes from './caixinhas.routes';
import meRoutes from './me.routes';
import metricsRoutes from './metrics.routes';
import otimizarRoutes from './otimizar.routes';
import rankingRoutes from './ranking.routes';

const router = Router();

router.use(telemetryMiddleware);

router.use('/auth', authLimiter, authRoutes);
router.use('/me', authenticate, meRoutes);
router.use('/caixinhas', authenticate, caixinhasRoutes);
router.use('/otimizar', authenticate, otimizarRoutes);
router.use('/ranking', authenticate, rankingRoutes);
router.use('/metrics', authenticate, metricsRoutes);

export default router;
