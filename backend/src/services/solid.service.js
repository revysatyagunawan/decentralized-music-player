import { errors } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export async function fetchMetadata(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    logger.debug({ url }, 'fetching metadata from pod');

    const res = await fetch(url, {
      headers: { Accept: 'application/ld+json, application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw errors.validation({
        reason: 'solid_fetch_failed',
        status: res.status,
        url,
      });
    }

    return await res.json();
  } catch (err) {
    if (err.code) throw err; // already ApiError
    throw errors.validation({
      reason: 'solid_fetch_failed',
      message: err.cause?.message || err.message,
      url,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function headResource(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    logger.debug({ url }, 'HEAD check on pod resource');
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    logger.warn({ url, err: err.message }, 'HEAD check failed');
    return { ok: false, status: null, error: err.message };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchPodFile(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    logger.debug({ url }, 'fetching binary/text file from pod for export');
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      logger.warn({ url, status: res.status }, 'pod file fetch returned non-ok');
      return { ok: false, status: res.status, buffer: null };
    }
    const arrayBuffer = await res.arrayBuffer();
    return { ok: true, status: res.status, buffer: Buffer.from(arrayBuffer) };
  } catch (err) {
    logger.warn({ url, err: err.message }, 'pod file fetch error');
    return { ok: false, status: null, buffer: null };
  } finally {
    clearTimeout(timeout);
  }
}
