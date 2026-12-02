import { Router } from 'express';
import { z } from 'zod';
import * as playlistController from '../controllers/playlist.controller.js';
import { requireAuth, optionalAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createPlaylistSchema,
  updatePlaylistSchema,
  addPlaylistTrackSchema,
} from '../validators/playlist.validator.js';

const router = Router();

const idParamSchema = z.object({ id: z.string().uuid() });
const playlistTrackParamSchema = z.object({
  id: z.string().uuid(),
  trackId: z.string().uuid(),
});

router.post(
  '/',
  requireAuth,
  validate(createPlaylistSchema, 'body'),
  playlistController.createPlaylist,
);
router.get('/mine', requireAuth, playlistController.listMine);
router.get(
  '/:id',
  optionalAuth,
  validate(idParamSchema, 'params'),
  playlistController.getById,
);
router.patch(
  '/:id',
  requireAuth,
  validate(idParamSchema, 'params'),
  validate(updatePlaylistSchema, 'body'),
  playlistController.updatePlaylist,
);
router.delete(
  '/:id',
  requireAuth,
  validate(idParamSchema, 'params'),
  playlistController.deletePlaylist,
);
router.post(
  '/:id/tracks',
  requireAuth,
  validate(idParamSchema, 'params'),
  validate(addPlaylistTrackSchema, 'body'),
  playlistController.addTrack,
);
router.delete(
  '/:id/tracks/:trackId',
  requireAuth,
  validate(playlistTrackParamSchema, 'params'),
  playlistController.removeTrack,
);

export default router;
