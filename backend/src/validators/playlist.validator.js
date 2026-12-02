import { z } from 'zod';

export const createPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  visibility: z.enum(['private', 'public', 'unlisted']).default('private'),
});

export const updatePlaylistSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    visibility: z.enum(['private', 'public', 'unlisted']).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const addPlaylistTrackSchema = z.object({
  track_id: z.string().uuid(),
});
