import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  DATA_FILE: z.string().default('data/store.json'),
  PROVIDER: z.enum(['mock', 'uber']).default('mock'),
  MAX_FARE: z.coerce.number().default(75),
  ALLOWED_PHONE_NUMBERS: z.string().default(''),
  TWILIO_ACCOUNT_SID: z.string().default(''),
  TWILIO_AUTH_TOKEN: z.string().default(''),
  TWILIO_PHONE_NUMBER: z.string().default(''),
  ENABLE_UBER_PROVIDER: z.string().default('false'),
  USE_TWILIO_SIGNATURE_VALIDATION: z.string().default('false'),
  ADDRESS_BOOK_JSON: z.string().default('{"home":"500 Market St, San Francisco, CA","work":"1 Infinite Loop, Cupertino, CA","airport":"SFO International Airport"}')
});

const env = schema.parse(process.env);

export const config = {
  ...env,
  allowedPhoneNumbers: env.ALLOWED_PHONE_NUMBERS.split(',').map((n) => n.trim()).filter(Boolean),
  enableUberProvider: env.ENABLE_UBER_PROVIDER === 'true',
  useTwilioSignatureValidation: env.USE_TWILIO_SIGNATURE_VALIDATION === 'true',
  addressBook: JSON.parse(env.ADDRESS_BOOK_JSON) as Record<string, string>
};
