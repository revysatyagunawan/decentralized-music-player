import * as exportService from '../services/export.service.js';
import * as tracksService from '../services/tracks.service.js';
import { ok } from '../utils/response.js';

export async function exportMyData(req, res, next) {
  try {
    await exportService.streamUserExportZip(req.user, res, next);
  } catch (err) {
    next(err);
  }
}

export async function getPlayHistory(req, res, next) {
  try {
    const { limit } = req.query;
    const tracks = await tracksService.getUserPlayHistory(req.user, limit);
    ok(res, tracks, { total: tracks.length, limit });
  } catch (err) {
    next(err);
  }
}
