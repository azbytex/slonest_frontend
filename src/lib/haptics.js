export function triggerSoftHaptic(durationMs = 12) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
            navigator.vibrate(durationMs);
        }
        catch {
            // Ignore unsupported environments
        }
    }
}
