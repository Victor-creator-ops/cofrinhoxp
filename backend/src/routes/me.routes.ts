import { Router } from 'express';
import { ProfileService } from '../services/ProfileService';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const service = new ProfileService();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await service.getMe(req.user!.id));
  }),
);

export default router;
