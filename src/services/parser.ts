import { config } from '../config.js';
import type { ParseResult, RequestedTime, RideIntent } from '../types.js';

function parseRequestedTime(text: string): RequestedTime {
  if (/(\bnow\b|asap)/i.test(text)) {
    return { kind: 'now' };
  }

  const match = text.match(/\bat\s*(\d{1,2}):(\d{2})\b/i);
  if (!match) {
    return { kind: 'now' };
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() < Date.now()) {
    date.setDate(date.getDate() + 1);
  }

  return {
    kind: 'scheduled',
    isoTime: date.toISOString(),
    display: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  };
}

function resolveDestination(rawDestination: string): string {
  const key = rawDestination.trim().toLowerCase();
  return config.addressBook[key] ?? rawDestination.trim();
}

export function parseSmsIntent(rawText: string): ParseResult {
  const text = rawText.trim();
  const normalized = text.toLowerCase();

  if (/^cancel\b/i.test(text)) {
    return { rawText, command: 'CANCEL' };
  }

  const confirmMatch = text.match(/^yes\s+([A-Z0-9]{4,8})$/i);
  if (confirmMatch) {
    return { rawText, command: 'CONFIRM', confirmationCode: confirmMatch[1].toUpperCase() };
  }

  let destination = '';
  let rideType = 'standard';
  if (/^home$/i.test(text)) destination = resolveDestination('home');
  if (/^work$/i.test(text)) destination = resolveDestination('work');

  const patterns = [
    /^(ride)\s+to\s+(.+)$/i,
    /^(uber)\s+to\s+(.+)$/i,
    /^to\s+(.+)$/i
  ];

  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      if (m[1]?.toLowerCase() === 'uber') {
        rideType = 'uberx';
      }
      destination = m[m.length - 1];
      break;
    }
  }

  destination = destination.replace(/\s+at\s+\d{1,2}:\d{2}\b/i, '').replace(/\s+now\b/i, '').trim();
  if (destination) {
    destination = resolveDestination(destination);
  }

  const intent: RideIntent = {
    destination: destination || undefined,
    requestedTime: parseRequestedTime(normalized),
    rideType
  };

  const missingFields: Array<'destination'> = [];
  if (!intent.destination) missingFields.push('destination');

  return {
    rawText,
    intent,
    missingFields
  };
}
