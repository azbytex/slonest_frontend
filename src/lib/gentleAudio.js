export function playGentleChime() {
    if (typeof window === 'undefined')
        return;
    // Attempt cached MP3 first, fallback to calm Web Audio triad
    try {
        const audio = new Audio('/sounds/gentle-chime.mp3');
        audio.volume = 0.35;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                playWebAudioFallback();
            });
        }
    }
    catch {
        playWebAudioFallback();
    }
}
function playWebAudioFallback() {
    try {
        const AudioCtx = window.AudioContext ||
            window.webkitAudioContext;
        if (!AudioCtx)
            return;
        const ctx = new AudioCtx();
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            const startAt = ctx.currentTime + idx * 0.16;
            osc.frequency.setValueAtTime(freq, startAt);
            gain.gain.setValueAtTime(0.001, startAt);
            gain.gain.exponentialRampToValueAtTime(0.05, startAt + 0.06);
            gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.85);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(startAt);
            osc.stop(startAt + 0.9);
        });
    }
    catch {
        // Ignore audio context autoplay restrictions
    }
}
