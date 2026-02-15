import { describe, expect, it } from 'vitest';
import { parseSmsIntent } from '../src/services/parser.js';

describe('parseSmsIntent', () => {
  it('parses ride to place now', () => {
    const result = parseSmsIntent('ride to 123 Main St now');
    expect(result.intent?.destination).toBe('123 Main St');
    expect(result.intent?.requestedTime?.kind).toBe('now');
  });

  it('parses uber to place at HH:MM', () => {
    const result = parseSmsIntent('uber to airport at 18:30');
    expect(result.intent?.destination).toMatch(/Airport/i);
    expect(result.intent?.requestedTime?.kind).toBe('scheduled');
  });

  it('parses to place form', () => {
    const result = parseSmsIntent('to 999 Broadway');
    expect(result.intent?.destination).toBe('999 Broadway');
  });

  it('parses home and work aliases', () => {
    expect(parseSmsIntent('home').intent?.destination).toContain('Market');
    expect(parseSmsIntent('work').intent?.destination).toContain('Infinite Loop');
  });

  it('parses cancel and confirm commands', () => {
    expect(parseSmsIntent('CANCEL').command).toBe('CANCEL');
    const confirm = parseSmsIntent('YES AB12');
    expect(confirm.command).toBe('CONFIRM');
    expect(confirm.confirmationCode).toBe('AB12');
  });
});
