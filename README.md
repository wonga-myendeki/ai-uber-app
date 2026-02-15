# SMS Ride Request MVP (Twilio + Node + TypeScript)

Production-lean MVP to request rides over SMS with **safety-by-default**, observability, and a provider abstraction.

## Features
- Twilio inbound webhook: `POST /twilio/inbound`
- Deterministic SMS parser (regex + keyword + simple time parsing)
- Conversation state + follow-up question for missing destination
- Explicit confirmation (`YES <code>`) before any `request()` call
- Provider abstraction:
  - `MockProvider` (fully runnable)
  - `UberProvider` stub behind feature flag (`ENABLE_UBER_PROVIDER=true`)
- Allowlist auth for phone numbers
- Rate limiting: max **3 ride intents/hour/number**
- Configurable fare cap (`MAX_FARE`)
- `CANCEL` command for latest active/pending ride
- Structured logging with `pino`
- Correlation ID per inbound SMS
- Persistent event log (`inbound_message`, `parsed_intent`, `estimate`, `confirmation_requested`, `ride_requested`, `status_update`, `errors`)

## Architecture
- `src/server.ts` Express bootstrap
- `src/routes/twilio.ts` Twilio webhook route
- `src/services/auth.ts` allowlist + rate limit
- `src/services/parser.ts` intent parsing
- `src/services/dialog.ts` state machine and follow-ups
- `src/services/ride.ts` estimate/confirm/request/cancel orchestration
- `src/services/sms.ts` TwiML + outbound Twilio helper
- `src/providers/mock.ts` runnable provider
- `src/providers/uber.ts` non-functional stub with integration notes
- `src/db/store.ts` JSON-backed persistent store with lock-based write serialization

## Quick start
```bash
npm install
cp .env.example .env
npm run dev
```

## Twilio setup
1. Buy/configure a Twilio SMS-capable number.
2. Configure webhook URL:
   - `https://<your-ngrok-id>.ngrok.io/twilio/inbound`
3. For local development:
   ```bash
   ngrok http 3000
   ```

### Optional signature validation
Set `USE_TWILIO_SIGNATURE_VALIDATION=true` and provide `TWILIO_AUTH_TOKEN`.

## Safety rules implemented
- Allowlist: only `ALLOWED_PHONE_NUMBERS` can request rides.
- Explicit confirmation required for every ride request.
- Fare cap check included in confirmation message when estimate exceeds `MAX_FARE`.
- Rate limit blocks >3 ride intents per hour per sender.

## Parsing support
Supported commands/forms:
1. `ride to <place> now`
2. `uber to <place> at HH:MM`
3. `to <place>` (defaults to now)
4. `home` and `work` aliases from address book
5. `CANCEL`
6. `YES <code>`

Address resolution is local via `ADDRESS_BOOK_JSON` (`nickname -> address`).

## Simulate locally (curl)
```bash
curl -X POST http://localhost:3000/twilio/inbound \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'From=+15551230000' \
  --data-urlencode 'Body=uber to airport'

curl -X POST http://localhost:3000/twilio/inbound \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'From=+15551230000' \
  --data-urlencode 'Body=YES ABC123'

curl -X POST http://localhost:3000/twilio/inbound \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data-urlencode 'From=+15551230000' \
  --data-urlencode 'Body=CANCEL'
```

Or run scripted simulation:
```bash
npm run simulate
```

## Testing
```bash
npm test
```
Includes:
- parser unit tests
- dialog flow tests (follow-up, confirmation flow, cancel flow)

## Uber provider limitation notes
`src/providers/uber.ts` is a stub on purpose and is not functional by default.

To implement real Uber ride booking (if API access is granted), plug OAuth + ride endpoints into `estimate/request/getStatus/cancel`.
Typical required credentials/endpoints:
- `UBER_CLIENT_ID`
- `UBER_CLIENT_SECRET`
- `UBER_BASE_URL`
- `UBER_REDIRECT_URI`
- OAuth scopes and partner API access for ride requests

Keep `PROVIDER=mock` unless official Uber API access is available.
