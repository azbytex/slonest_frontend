import type { PushSubscription as WebPushSubscription } from 'web-push';

export interface StoredPushEntry {
  roomCode: string;
  role: 'ibu' | 'anak';
  subscription: WebPushSubscription;
  updatedAt: number;
}

const globalForPush = globalThis as typeof globalThis & {
  __slonestPushStore?: Map<string, StoredPushEntry>;
};

const pushStore = globalForPush.__slonestPushStore ?? new Map<string, StoredPushEntry>();
globalForPush.__slonestPushStore = pushStore;

export function savePushSubscription(entry: StoredPushEntry): void {
  const key = `${entry.roomCode || 'global'}:${entry.role}:${entry.subscription.endpoint}`;
  pushStore.set(key, entry);
}

export function getSubscriptionsForRoom(roomCode: string, targetRole: 'ibu' | 'anak' = 'anak'): StoredPushEntry[] {
  const results: StoredPushEntry[] = [];
  for (const entry of pushStore.values()) {
    const matchesRoom = !roomCode || entry.roomCode === roomCode || entry.roomCode === 'global';
    if (matchesRoom && entry.role === targetRole) {
      results.push(entry);
    }
  }
  return results;
}

export function removePushSubscription(endpoint: string): void {
  for (const [key, entry] of pushStore.entries()) {
    if (entry.subscription.endpoint === endpoint) {
      pushStore.delete(key);
    }
  }
}

