import { Router } from 'express';
import { z } from 'zod';
import * as usersController from '../controllers/users.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const updateMeSchema = z
  .object({
    display_name: z.string().trim().min(1).max(200).optional(),
    bio: z.string().max(2000).nullable().optional(),
  })
  .refine((obj) => obj.display_name !== undefined || obj.bio !== undefined, {
    message: 'At least one field must be provided',
  });

router.patch('/me', requireAuth, validate(updateMeSchema), usersController.updateMe);

export default router;
