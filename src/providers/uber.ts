import type { RideIntent, RideProvider } from '../types.js';

/**
 * UberProvider stub.
 *
 * To implement official integration, you would typically need:
 * - Uber developer app credentials (client_id, client_secret)
 * - OAuth user authorization flow for each rider
 * - Access to ride request endpoints (availability depends on Uber partnership/API program)
 * - Endpoints for estimates, products, requests, ride status and cancellation
 *
 * Suggested env vars:
 * UBER_CLIENT_ID, UBER_CLIENT_SECRET, UBER_BASE_URL, UBER_REDIRECT_URI
 */
export class UberProvider implements RideProvider {
  async estimate(_params: RideIntent) {
    throw new Error('UberProvider is not enabled. Set ENABLE_UBER_PROVIDER=true and implement API calls.');
  }

  async request(_params: RideIntent) {
    throw new Error('UberProvider request() not implemented. Requires official API access.');
  }

  async getStatus(_rideId: string) {
    throw new Error('UberProvider getStatus() not implemented.');
  }

  async cancel(_rideId: string) {
    throw new Error('UberProvider cancel() not implemented.');
  }
}
