import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { ConversationState, EventLog, RideRecord } from '../types.js';

interface DataStoreSchema {
  conversations: Record<string, ConversationState>;
  rides: Record<string, RideRecord>;
  events: EventLog[];
  intentsByHour: Record<string, string[]>;
}

const defaultData: DataStoreSchema = {
  conversations: {},
  rides: {},
  events: [],
  intentsByHour: {}
};

export class Store {
  private filePath: string;
  private lock: Promise<void> = Promise.resolve();

  constructor(filePath = config.DATA_FILE) {
    this.filePath = filePath;
  }

  private async withLock<T>(fn: (data: DataStoreSchema) => Promise<T> | T): Promise<T> {
    const prev = this.lock;
    let release!: () => void;
    this.lock = new Promise((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      const data = await this.read();
      const res = await fn(data);
      await this.write(data);
      return res;
    } finally {
      release();
    }
  }

  private async ensureFile(): Promise<void> {
    const dir = path.dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    try {
      await readFile(this.filePath, 'utf8');
    } catch {
      await writeFile(this.filePath, JSON.stringify(defaultData, null, 2), 'utf8');
    }
  }

  private async read(): Promise<DataStoreSchema> {
    await this.ensureFile();
    const raw = await readFile(this.filePath, 'utf8');
    return { ...defaultData, ...JSON.parse(raw) } as DataStoreSchema;
  }

  private async write(data: DataStoreSchema): Promise<void> {
    await writeFile(this.filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  async getConversation(from: string): Promise<ConversationState | undefined> {
    const data = await this.read();
    return data.conversations[from];
  }

  async upsertConversation(state: ConversationState): Promise<void> {
    await this.withLock(async (data) => {
      data.conversations[state.from] = state;
    });
  }

  async addRide(ride: RideRecord): Promise<void> {
    await this.withLock(async (data) => {
      data.rides[ride.id] = ride;
    });
  }

  async updateRide(id: string, patch: Partial<RideRecord>): Promise<RideRecord | undefined> {
    return this.withLock(async (data) => {
      const existing = data.rides[id];
      if (!existing) return undefined;
      const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      data.rides[id] = updated;
      return updated;
    });
  }

  async getRide(id: string): Promise<RideRecord | undefined> {
    const data = await this.read();
    return data.rides[id];
  }

  async getLatestRideByFrom(from: string): Promise<RideRecord | undefined> {
    const data = await this.read();
    return Object.values(data.rides)
      .filter((ride) => ride.from === from)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  }

  async addEvent(event: EventLog): Promise<void> {
    await this.withLock(async (data) => {
      data.events.push(event);
    });
  }

  async recordIntent(from: string): Promise<void> {
    await this.withLock(async (data) => {
      const now = Date.now();
      const windowStart = now - 60 * 60 * 1000;
      const existing = data.intentsByHour[from] ?? [];
      const pruned = existing.filter((iso) => new Date(iso).getTime() >= windowStart);
      pruned.push(new Date(now).toISOString());
      data.intentsByHour[from] = pruned;
    });
  }

  async countRecentIntents(from: string): Promise<number> {
    const data = await this.read();
    const now = Date.now();
    const windowStart = now - 60 * 60 * 1000;
    const existing = data.intentsByHour[from] ?? [];
    return existing.filter((iso) => new Date(iso).getTime() >= windowStart).length;
  }
}

export const store = new Store();
