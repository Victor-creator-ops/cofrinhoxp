import { Router } from 'express';
import { validate } from '../middlewares/validate';
import {
  criarCaixinhaSchema,
  depositarSchema,
  idParamsSchema,
  type CriarCaixinhaInput,
  type DepositarInput,
} from '../schemas';
import { CaixinhaService } from '../services/CaixinhaService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new CaixinhaService();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await service.listar(req.user!.id));
  }),
);

router.post(
  '/',
  validate({ body: criarCaixinhaSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.criar(req.user!.id, req.body as CriarCaixinhaInput));
  }),
);

router.delete(
  '/:id',
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    await service.remover(req.user!.id, req.params.id);
    res.json({ ok: true });
  }),
);

router.post(
  '/:id/depositar',
  validate({ params: idParamsSchema, body: depositarSchema }),
  asyncHandler(async (req, res) => {
    const { valor } = req.body as DepositarInput;
    res.json(await service.depositarComGamificacao(req.user!.id, req.params.id, valor));
  }),
);

export default router;
