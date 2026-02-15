import twilio from 'twilio';
import { config } from '../config.js';
import { logger } from '../logger.js';

const twilioClient = config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN
  ? twilio(config.TWILIO_ACCOUNT_SID, config.TWILIO_AUTH_TOKEN)
  : null;

export async function sendSms(to: string, body: string): Promise<void> {
  if (!twilioClient || !config.TWILIO_PHONE_NUMBER) {
    logger.warn({ to }, 'Twilio client not configured; skipping outbound SMS');
    return;
  }

  await twilioClient.messages.create({
    to,
    from: config.TWILIO_PHONE_NUMBER,
    body
  });
}

export function buildTwiml(message: string): string {
  const response = new twilio.twiml.MessagingResponse();
  response.message(message);
  return response.toString();
}
