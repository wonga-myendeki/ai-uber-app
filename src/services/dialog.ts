import { randomUUID } from 'node:crypto';
import { store } from '../db/store.js';
import { authorizePhone, recordRideIntent } from './auth.js';
import { parseSmsIntent } from './parser.js';
import { cancelLatestRide, confirmRide, logEvent, prepareEstimate } from './ride.js';
import type { ConversationState } from '../types.js';

export async function handleInboundMessage(from: string, body: string) {
  const correlationId = randomUUID();
  await logEvent(correlationId, from, 'inbound_message', { body });

  const auth = await authorizePhone(from);
  if (!auth.ok) {
    return { correlationId, message: auth.reason ?? 'Unauthorized number.' };
  }

  const currentState = (await store.getConversation(from)) ?? ({ from } as ConversationState);
  const parsed = parseSmsIntent(body);
  await logEvent(correlationId, from, 'parsed_intent', parsed as unknown as Record<string, unknown>);

  if (parsed.command === 'CANCEL') {
    const message = await cancelLatestRide(correlationId, from, currentState);
    return { correlationId, message };
  }

  if (parsed.command === 'CONFIRM') {
    const message = await confirmRide(correlationId, from, currentState, parsed.confirmationCode ?? '');
    return { correlationId, message };
  }

  if (currentState.awaitingField === 'destination' && parsed.intent?.destination) {
    currentState.pendingIntent = {
      ...(currentState.pendingIntent ?? {}),
      destination: parsed.intent.destination,
      requestedTime: parsed.intent.requestedTime
    };
    currentState.awaitingField = undefined;
    await store.upsertConversation(currentState);
    await recordRideIntent(from);
    const message = await prepareEstimate(correlationId, from, currentState.pendingIntent, currentState);
    return { correlationId, message };
  }

  if (parsed.missingFields?.includes('destination')) {
    currentState.awaitingField = 'destination';
    currentState.pendingIntent = parsed.intent;
    await store.upsertConversation(currentState);
    return { correlationId, message: 'Where should we pick you up to? Reply with destination (e.g., "to 123 Main St").' };
  }

  if (parsed.intent?.destination) {
    currentState.pendingIntent = parsed.intent;
    currentState.awaitingField = undefined;
    await store.upsertConversation(currentState);
    await recordRideIntent(from);
    const message = await prepareEstimate(correlationId, from, parsed.intent, currentState);
    return { correlationId, message };
  }

  return { correlationId, message: 'Sorry, I could not understand. Try: "ride to 123 Main St now".' };
}
