const globalForPush = globalThis;
const pushStore = globalForPush.__slonestPushStore ?? new Map();
globalForPush.__slonestPushStore = pushStore;
export function savePushSubscription(entry) {
    const key = `${entry.roomCode || 'global'}:${entry.role}:${entry.subscription.endpoint}`;
    pushStore.set(key, entry);
}
export function getSubscriptionsForRoom(roomCode, targetRole = 'anak') {
    const results = [];
    for (const entry of pushStore.values()) {
        const matchesRoom = !roomCode || entry.roomCode === roomCode || entry.roomCode === 'global';
        if (matchesRoom && entry.role === targetRole) {
            results.push(entry);
        }
    }
    return results;
}
export function removePushSubscription(endpoint) {
    for (const [key, entry] of pushStore.entries()) {
        if (entry.subscription.endpoint === endpoint) {
            pushStore.delete(key);
        }
    }
}
