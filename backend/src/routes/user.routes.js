import { Router } from 'express';
import { z } from 'zod';
import * as userController from '../controllers/user.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

router.get('/me/export', requireAuth, userController.exportMyData);
router.get(
  '/me/history',
  requireAuth,
  validate(historyQuerySchema, 'query'),
  userController.getPlayHistory,
);

export default router;
