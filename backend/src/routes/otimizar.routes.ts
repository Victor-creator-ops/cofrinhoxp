import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { aplicarSchema, otimizarSchema, type AplicarInput, type OtimizarInput } from '../schemas';
import { OtimizacaoService } from '../services/OtimizacaoService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new OtimizacaoService();

router.post(
  '/',
  validate({ body: otimizarSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service.otimizar(req.user!.id, req.body as OtimizarInput));
  }),
);

router.post(
  '/aplicar',
  validate({ body: aplicarSchema }),
  asyncHandler(async (req, res) => {
    const { logId } = req.body as AplicarInput;
    res.json(await service.aplicar(req.user!.id, logId));
  }),
);

export default router;
