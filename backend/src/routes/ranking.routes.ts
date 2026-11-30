import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { rankingQuerySchema } from '../schemas';
import { RankingService } from '../services/RankingService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new RankingService();

router.get(
  '/',
  validate({ query: rankingQuerySchema }),
  asyncHandler(async (req, res) => {
    const { limite } = res.locals.query as { limite: number };
    res.json(await service.listar(req.user!.id, limite));
  }),
);

export default router;
