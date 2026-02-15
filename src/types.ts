export type RideStatus = 'pending_confirmation' | 'active' | 'completed' | 'cancelled' | 'failed';

export type RequestedTime =
  | { kind: 'now' }
  | { kind: 'scheduled'; isoTime: string; display: string };

export interface RideIntent {
  destination?: string;
  requestedTime?: RequestedTime;
  rideType?: string;
  notes?: string;
}

export interface ParseResult {
  command?: 'CANCEL' | 'CONFIRM';
  confirmationCode?: string;
  intent?: RideIntent;
  missingFields?: Array<'destination'>;
  rawText: string;
}

export interface EstimateResult {
  estimatedFare: number;
  currency: string;
  etaMinutes: number;
}

export interface RideRequestResult {
  rideId: string;
  status: RideStatus;
  driverName?: string;
  vehicle?: string;
  etaMinutes?: number;
}

export interface RideProvider {
  estimate(params: RideIntent): Promise<EstimateResult>;
  request(params: RideIntent): Promise<RideRequestResult>;
  getStatus(rideId: string): Promise<RideRequestResult>;
  cancel(rideId: string): Promise<{ success: boolean; status: RideStatus }>;
}

export interface ConversationState {
  from: string;
  pendingIntent?: RideIntent;
  awaitingField?: 'destination';
  pendingConfirmation?: {
    code: string;
    expiresAt: string;
    estimate: EstimateResult;
    intent: RideIntent;
  };
  lastRideId?: string;
}

export interface RideRecord {
  id: string;
  from: string;
  provider: string;
  intent: RideIntent;
  status: RideStatus;
  providerRideId?: string;
  estimate?: EstimateResult;
  createdAt: string;
  updatedAt: string;
}

export type EventType =
  | 'inbound_message'
  | 'parsed_intent'
  | 'estimate'
  | 'confirmation_requested'
  | 'ride_requested'
  | 'status_update'
  | 'errors';

export interface EventLog {
  id: string;
  correlationId: string;
  from: string;
  type: EventType;
  payload: Record<string, unknown>;
  createdAt: string;
}
