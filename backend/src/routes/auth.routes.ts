import { Router } from 'express';
import { validate } from '../middlewares/validate';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from '../schemas';
import { AuthService } from '../services/AuthService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new AuthService();

router.post(
  '/register',
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.register(req.body as RegisterInput));
  }),
);

router.post(
  '/login',
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    res.json(await service.login(req.body as LoginInput));
  }),
);

export default router;
