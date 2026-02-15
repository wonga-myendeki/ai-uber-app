import express from 'express';
import pinoHttp from 'pino-http';
import { config } from './config.js';
import { logger } from './logger.js';
import { twilioRouter } from './routes/twilio.js';

const app = express();

app.use(pinoHttp({ logger }));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/twilio', twilioRouter);

app.listen(config.PORT, () => {
  logger.info({ port: config.PORT, provider: config.PROVIDER }, 'SMS ride app listening');
});
