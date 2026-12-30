let audioCtx: AudioContext | null = null;
let lastPlayTime = 0;

export function playCollisionSound(intensity: number = 0.5) {
  try {
    if (!audioCtx) {
      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    if (now - lastPlayTime < 0.035) return; // throttle to prevent audio clipping
    lastPlayTime = now;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    // Subtle warm acoustic glass/wood percussion click
    osc.type = "sine";
    const baseFreq = 160 + Math.random() * 90;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.08);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);

    const vol = Math.max(0.01, Math.min(0.2, intensity * 0.12));
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore autoplay policy restrictions
  }
}
