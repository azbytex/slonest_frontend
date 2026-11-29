const globalForPush = globalThis;
const pushStore = globalForPush.__slonestPushStore ?? new Map();
globalForPush.__slonestPushStore = pushStore;

/** Langganan disimpan per keluarga (family_id), bukan per kode room. */
export function savePushSubscription(entry) {
    const key = `${entry.familyId}:${entry.role}:${entry.subscription.endpoint}`;
    pushStore.set(key, entry);
}
export function getSubscriptionsForFamily(familyId, targetRole = 'anak') {
    const results = [];
    for (const entry of pushStore.values()) {
        if (entry.familyId === familyId && entry.role === targetRole) {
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
