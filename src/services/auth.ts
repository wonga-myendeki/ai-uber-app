import { config } from '../config.js';
import { store } from '../db/store.js';

export async function authorizePhone(from: string): Promise<{ ok: boolean; reason?: string }> {
  if (config.allowedPhoneNumbers.length > 0 && !config.allowedPhoneNumbers.includes(from)) {
    return { ok: false, reason: 'This number is not authorized for ride requests.' };
  }

  const recentCount = await store.countRecentIntents(from);
  if (recentCount >= 3) {
    return { ok: false, reason: 'Rate limit reached (max 3 ride requests/hour). Please try later.' };
  }

  return { ok: true };
}

export async function recordRideIntent(from: string): Promise<void> {
  await store.recordIntent(from);
}
