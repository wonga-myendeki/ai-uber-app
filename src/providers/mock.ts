import { randomUUID } from 'node:crypto';
import type { RideIntent, RideProvider, RideRequestResult } from '../types.js';

const inMemoryStatuses = new Map<string, RideRequestResult>();

export class MockProvider implements RideProvider {
  async estimate(params: RideIntent) {
    const base = 18;
    const destinationFactor = (params.destination?.length ?? 10) % 15;
    const estimatedFare = base + destinationFactor;
    const etaMinutes = 4 + (destinationFactor % 8);
    return {
      estimatedFare,
      etaMinutes,
      currency: 'USD'
    };
  }

  async request(_params: RideIntent) {
    const rideId = `mock_${randomUUID().slice(0, 8)}`;
    const ride: RideRequestResult = {
      rideId,
      status: 'active',
      driverName: 'Taylor',
      vehicle: 'Toyota Prius · Blue',
      etaMinutes: 5
    };
    inMemoryStatuses.set(rideId, ride);
    return ride;
  }

  async getStatus(rideId: string) {
    return inMemoryStatuses.get(rideId) ?? { rideId, status: 'failed' };
  }

  async cancel(rideId: string) {
    const existing = inMemoryStatuses.get(rideId);
    if (!existing) return { success: false, status: 'failed' as const };
    inMemoryStatuses.set(rideId, { ...existing, status: 'cancelled' });
    return { success: true, status: 'cancelled' as const };
  }
}
