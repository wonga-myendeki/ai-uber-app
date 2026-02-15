import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { store } from '../db/store.js';
import { logger } from '../logger.js';
import { MockProvider } from '../providers/mock.js';
import { UberProvider } from '../providers/uber.js';
import type { ConversationState, EventType, RideIntent, RideProvider } from '../types.js';

function providerFactory(): RideProvider {
  if (config.PROVIDER === 'uber') {
    if (!config.enableUberProvider) {
      throw new Error('Uber provider selected but disabled. Set ENABLE_UBER_PROVIDER=true only after implementing credentials.');
    }
    return new UberProvider();
  }
  return new MockProvider();
}

function code(): string {
  return randomUUID().slice(0, 6).toUpperCase();
}

export async function logEvent(
  correlationId: string,
  from: string,
  type: EventType,
  payload: Record<string, unknown>
): Promise<void> {
  await store.addEvent({
    id: randomUUID(),
    correlationId,
    from,
    type,
    payload,
    createdAt: new Date().toISOString()
  });
}

export async function prepareEstimate(correlationId: string, from: string, intent: RideIntent, state: ConversationState) {
  const provider = providerFactory();
  const estimate = await provider.estimate(intent);
  await logEvent(correlationId, from, 'estimate', { estimate, intent });

  const confirmCode = code();
  state.pendingConfirmation = {
    code: confirmCode,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    estimate,
    intent
  };
  await store.upsertConversation(state);
  await logEvent(correlationId, from, 'confirmation_requested', {
    code: confirmCode,
    fare: estimate.estimatedFare,
    exceedsCap: estimate.estimatedFare > config.MAX_FARE
  });

  const capNotice = estimate.estimatedFare > config.MAX_FARE ? ` Fare exceeds cap $${config.MAX_FARE}.` : '';
  return `Estimated fare: $${estimate.estimatedFare} ${estimate.currency}, ETA ${estimate.etaMinutes} min.${capNotice} Reply YES ${confirmCode} to confirm.`;
}

export async function confirmRide(correlationId: string, from: string, state: ConversationState, codeInput: string) {
  if (!state.pendingConfirmation) {
    return 'No pending confirmation found. Start with: "ride to <destination> now".';
  }

  if (state.pendingConfirmation.code !== codeInput.toUpperCase()) {
    return 'Confirmation code mismatch. Please reply with YES <code> from the latest quote.';
  }

  const provider = providerFactory();
  const request = await provider.request(state.pendingConfirmation.intent);
  const now = new Date().toISOString();
  const rideId = randomUUID();

  await store.addRide({
    id: rideId,
    from,
    provider: config.PROVIDER,
    intent: state.pendingConfirmation.intent,
    status: request.status,
    providerRideId: request.rideId,
    estimate: state.pendingConfirmation.estimate,
    createdAt: now,
    updatedAt: now
  });

  state.lastRideId = rideId;
  state.pendingConfirmation = undefined;
  await store.upsertConversation(state);
  await logEvent(correlationId, from, 'ride_requested', { rideId, providerRideId: request.rideId });

  logger.info({ correlationId, from, rideId }, 'Ride requested successfully');
  return `Ride booked. Driver ${request.driverName ?? 'assigned'} in ${request.etaMinutes ?? '?'} min. Ride ID ${rideId}. Reply CANCEL to cancel.`;
}

export async function cancelLatestRide(correlationId: string, from: string, state: ConversationState) {
  const rideId = state.lastRideId;
  if (!rideId) {
    return 'No recent ride found to cancel.';
  }
  const ride = await store.getRide(rideId);
  if (!ride || !ride.providerRideId) {
    return 'No cancellable ride found.';
  }

  const provider = providerFactory();
  const result = await provider.cancel(ride.providerRideId);
  if (!result.success) {
    return 'Ride could not be cancelled.';
  }

  await store.updateRide(rideId, { status: 'cancelled' });
  await logEvent(correlationId, from, 'status_update', { rideId, status: 'cancelled' });
  return 'Your ride was cancelled.';
}
