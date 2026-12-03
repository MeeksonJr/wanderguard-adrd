/**
 * Offline Web Audio API & SpeechSynthesis Feedback Engine
 * Tier 1: Calming familiar voice / soft chime (Simulated Presence Therapy)
 * Tier 3 / Door Sensor: Caregiver dispatch alert & mobile haptic feedback
 */

export class AudioFeedback {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.lastVoiceAt = 0;
    this.lastPingAt = 0;
    this.lastDoorAt = 0;
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (flag && !this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!flag && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  playDoorSensorChime(isRestricted = false) {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastDoorAt < 2500) return;
    this.lastDoorAt = now;

    this._playSoftChime(isRestricted ? [987.77, 1318.51] : [659.25, 880.0], isRestricted ? 0.16 : 0.11);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(isRestricted ? [150, 70, 150, 70, 150] : [90, 50, 90]);
      } catch {
        // Ignore unsupported vibration
      }
    }
  }

  playTier1CalmingCue() {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastVoiceAt < 9000) return;
    this.lastVoiceAt = now;

    this._playSoftChime([523.25, 659.25, 783.99], 0.12);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          'Hello Eleanor, tea and classical piano are ready in the parlor. Let us head that way.'
        );
        utter.rate = 0.92;
        utter.pitch = 1.02;
        utter.volume = 0.85;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore if speech synthesis blocked by browser policy
      }
    }
  }

  playTier3NursePing() {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastPingAt < 6500) return;
    this.lastPingAt = now;

    this._playSoftChime([880, 1174.66], 0.14);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([120, 60, 120]);
      } catch {
        // Ignore unsupported vibration
      }
    }
  }

  _playSoftChime(freqs, gainPeak) {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      freqs.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + idx * 0.11 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.75);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.8);
      });
    } catch {
      // Audio context safeguard
    }
  }
}
