import { rm } from 'node:fs/promises';
import { describe, expect, it, beforeEach } from 'vitest';
import { handleInboundMessage } from '../src/services/dialog.js';

const from = '+15551230000';

describe('dialog flow', () => {
  beforeEach(async () => {
    await rm('data/store.json', { force: true });
  });

  it('asks follow-up for ambiguous destination', async () => {
    const res = await handleInboundMessage(from, 'ride now');
    expect(res.message).toMatch(/Where should we pick you up to/i);
  });

  it('runs confirm then cancel flow', async () => {
    const quote = await handleInboundMessage(from, 'uber to airport');
    expect(quote.message).toMatch(/Reply YES/i);
    const code = quote.message.match(/YES\s+([A-Z0-9]+)/)?.[1];
    expect(code).toBeTruthy();

    const booked = await handleInboundMessage(from, `YES ${code}`);
    expect(booked.message).toMatch(/Ride booked/i);

    const cancelled = await handleInboundMessage(from, 'CANCEL');
    expect(cancelled.message).toMatch(/cancelled/i);
  });
});
