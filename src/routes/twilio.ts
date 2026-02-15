import { Router } from 'express';
import twilio from 'twilio';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { buildTwiml } from '../services/sms.js';
import { handleInboundMessage } from '../services/dialog.js';

export const twilioRouter = Router();

twilioRouter.post('/inbound', async (req, res) => {
  try {
    if (config.useTwilioSignatureValidation) {
      const signature = req.header('X-Twilio-Signature') ?? '';
      const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
      const valid = twilio.validateRequest(config.TWILIO_AUTH_TOKEN, signature, url, req.body);
      if (!valid) {
        res.status(403).send('Invalid signature');
        return;
      }
    }

    const from = String(req.body.From ?? '');
    const body = String(req.body.Body ?? '');
    const result = await handleInboundMessage(from, body);

    logger.info({ correlationId: result.correlationId, from }, 'Inbound SMS handled');
    res.set('Content-Type', 'text/xml').status(200).send(buildTwiml(result.message));
  } catch (error) {
    logger.error({ err: error }, 'Failed handling inbound Twilio webhook');
    res
      .status(200)
      .set('Content-Type', 'text/xml')
      .send(buildTwiml('Something went wrong while processing your ride request.'));
  }
});
