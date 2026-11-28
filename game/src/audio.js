// Procedural sound: every effect is synthesised with WebAudio, so the game ships
// no audio files and makes no network request. The context starts on the first
// user gesture, as browsers require, and M mutes it.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, when = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(1, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function noise(seconds, cutoff, when = 0) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(280, 620, 0.16, 'sine');
    },
    corn() {
      tone(660, 660, 0.07, 'triangle');
      tone(880, 880, 0.1, 'triangle', 0.06);
    },
    gold() {
      tone(523, 523, 0.08, 'triangle');
      tone(659, 659, 0.08, 'triangle', 0.07);
      tone(784, 784, 0.14, 'triangle', 0.14);
    },
    feather() {
      tone(440, 880, 0.2, 'sine');
    },
    hit() {
      noise(0.18, 900);
      tone(160, 60, 0.22, 'square');
    },
    gobble() {
      // Three quick low clucks: the turkey announcing itself.
      tone(220, 140, 0.09, 'square');
      tone(200, 130, 0.09, 'square', 0.11);
      tone(240, 120, 0.12, 'square', 0.22);
    },
    escape() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', i * 0.1));
    },
    caught() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.18, 'sawtooth', i * 0.13));
    },
    click() {
      tone(900, 700, 0.05, 'sine');
    },
  };
}
