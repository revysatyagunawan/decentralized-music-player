import * as userRepo from '../repositories/user.repo.js';
import { ok } from '../utils/response.js';
import { errors } from '../utils/errors.js';

export async function updateMe(req, res, next) {
  try {
    const { display_name, bio } = req.body;
    const payload = {};

    if (display_name !== undefined) {
      const trimmed = display_name.trim();
      if (!trimmed) {
        throw errors.validation({ reason: 'display_name_required' });
      }
      payload.display_name = trimmed;
    }

    if (bio !== undefined) {
      payload.bio = bio === null ? null : bio.trim() || null;
    }

    const updated = await userRepo.updateProfile(req.user.userId, payload);
    if (!updated) throw errors.notFound('user_not_found', 'User not found');

    ok(res, updated);
  } catch (err) {
    next(err);
  }
}
