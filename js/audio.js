window.SFX = (() => {
  let ctx = null;
  let muted = false;
  let musicEnabled = true;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx && typeof AudioContext !== 'undefined') {
      ctx = new AudioContext();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Synthesized ambient sci-fi space defense soundtrack
  const CHORDS = [
    [110.0, 164.81, 220.0, 261.63], // Am
    [87.31, 130.81, 174.61, 220.0], // F
    [130.81, 196.0, 261.63, 329.63], // C
    [98.0, 146.83, 196.0, 246.94], // G
  ];
  const ARP = [0, 2, 1, 3, 2, 3, 1, 2];

  function playMusicTick() {
    if (muted || !musicEnabled) return;
    const c = ensure();
    if (!c || c.state !== 'running') return;
    const now = c.currentTime;
    const chordIdx = Math.floor(musicStep / 8) % CHORDS.length;
    const chord = CHORDS[chordIdx];

    // Soft warm synth pad on beat 0 of each bar
    if (musicStep % 8 === 0) {
      chord.slice(0, 3).forEach(freq => {
        const osc = c.createOscillator();
        const filter = c.createBiquadFilter();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(620, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        osc.start(now);
        osc.stop(now + 3.1);
      });
    }

    // Subtle sci-fi bass pulse on even beats
    if (musicStep % 2 === 0) {
      const bassOsc = c.createOscillator();
      const bassGain = c.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(chord[0] * 0.5, now);
      bassGain.gain.setValueAtTime(0.055, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      bassOsc.connect(bassGain);
      bassGain.connect(c.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.35);
    }

    // Gentle arpeggio shimmer
    const noteFreq = chord[ARP[musicStep % ARP.length]] * 2;
    const arpOsc = c.createOscillator();
    const arpGain = c.createGain();
    arpOsc.type = 'sine';
    arpOsc.frequency.setValueAtTime(noteFreq, now);
    arpGain.gain.setValueAtTime(0.022, now);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    arpOsc.connect(arpGain);
    arpGain.connect(c.destination);
    arpOsc.start(now);
    arpOsc.stop(now + 0.3);

    musicStep++;
  }

  function startMusic() {
    ensure();
    if (musicTimer) return;
    musicTimer = setInterval(playMusicTick, 380);
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (musicEnabled) startMusic();
    return musicEnabled;
  }

  function tone(freq, dur, type = 'sine', vol = 0.12, endFreq = null) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), c.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  function noiseBurst(dur = 0.45, vol = 0.28, lowpass = 600) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const bufferSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass, c.currentTime);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    startMusic,
    toggleMusic,
    isMusicEnabled() { return musicEnabled; },
    laser() { tone(720, 0.08, 'sawtooth', 0.06, 260); },
    turret() { tone(520, 0.06, 'triangle', 0.04, 220); },
    scan() { tone(320, 0.45, 'sine', 0.12, 980); },
    beep(high = false) { tone(high ? 1100 : 760, 0.07, 'square', 0.06); },
    pickup() { tone(440, 0.09, 'triangle', 0.09, 680); },
    build() { tone(260, 0.12, 'triangle', 0.1, 420); },
    mine() { tone(360, 0.07, 'sawtooth', 0.05, 540); },
    dismantle() { tone(380, 0.14, 'triangle', 0.1, 160); },
    heal() { tone(620, 0.14, 'sine', 0.05, 880); },
    buy() { tone(520, 0.08, 'sine', 0.1, 780); setTimeout(() => tone(780, 0.12, 'sine', 0.1, 1040), 70); },
    explode(big = false) {
      noiseBurst(big ? 0.75 : 0.45, big ? 0.38 : 0.25, big ? 420 : 650);
      tone(big ? 95 : 130, big ? 0.55 : 0.3, 'sawtooth', 0.18, 28);
    },
    implode() {
      tone(140, 0.35, 'sine', 0.15, 620);
      setTimeout(() => {
        noiseBurst(0.85, 0.42, 380);
        tone(85, 0.65, 'sawtooth', 0.22, 24);
      }, 280);
    },
    warp() {
      tone(180, 0.9, 'sine', 0.14, 1400);
      noiseBurst(0.6, 0.12, 1200);
    },
    railgun() {
      tone(980, 0.35, 'sawtooth', 0.18, 140);
      tone(1400, 0.25, 'sine', 0.14, 320);
      noiseBurst(0.32, 0.22, 1800);
    },
    bossSpawn() {
      tone(110, 0.9, 'sawtooth', 0.22, 55);
      setTimeout(() => tone(82, 0.95, 'sawtooth', 0.22, 48), 260);
    },
  };
})();
