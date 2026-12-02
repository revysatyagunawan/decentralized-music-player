import { Router } from 'express';
import { z } from 'zod';
import authRoutes from './auth.routes.js';
import tracksRoutes from './tracks.routes.js';
import artistRoutes from './artist.routes.js';
import likeRoutes from './like.routes.js';
import commentRoutes from './comment.routes.js';
import userRoutes from './user.routes.js';
import usersRoutes from './users.routes.js';
import playlistRoutes from './playlist.routes.js';
import * as tracksController from '../controllers/tracks.controller.js';
import { requireAuth, optionalAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const suggestQuerySchema = z.object({
  q: z.string().min(1).max(200),
});

const feedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

router.use('/auth', authRoutes);
router.use('/tracks', tracksRoutes);
router.use('/users', userRoutes);
router.use('/users', usersRoutes);
router.use('/playlists', playlistRoutes);
router.use('/', likeRoutes);
router.use('/', commentRoutes);
router.use('/', artistRoutes);
router.get('/feed', requireAuth, validate(feedQuerySchema, 'query'), tracksController.getFeed);
router.get('/genres', tracksController.listGenres);
router.get('/search/suggest', validate(suggestQuerySchema, 'query'), tracksController.suggestSearch);
router.get('/search', optionalAuth, validate(searchQuerySchema, 'query'), tracksController.searchTracks);

export default router;
