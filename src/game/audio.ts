import { ChimePackId } from './cosmetics';

// Warm procedural Web Audio pentatonic engine with selectable cosmetic chime voices
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5 D5 E5 G5 A5
const BASS_CHORDS = [130.81, 146.83, 164.81, 196.0, 220.0]; // C3 D3 E3 G3 A3

interface VoiceProfile {
  wave: OscillatorType;
  overtoneWave: OscillatorType;
  overtoneMul: number;
  overtoneVol: number;
  octaveMul: number;
  attack: number;
  durationMul: number;
}

const VOICE_PROFILES: Record<ChimePackId, VoiceProfile> = {
  guzheng: { wave: 'triangle', overtoneWave: 'sine', overtoneMul: 2, overtoneVol: 0.032, octaveMul: 1, attack: 0.015, durationMul: 1 },
  bamboo_flute: { wave: 'sine', overtoneWave: 'sine', overtoneMul: 1.5, overtoneVol: 0.018, octaveMul: 1, attack: 0.055, durationMul: 1.35 },
  wind_chimes: { wave: 'sine', overtoneWave: 'sine', overtoneMul: 3, overtoneVol: 0.038, octaveMul: 1.5, attack: 0.008, durationMul: 1.4 },
  koto: { wave: 'triangle', overtoneWave: 'triangle', overtoneMul: 2.5, overtoneVol: 0.025, octaveMul: 1, attack: 0.006, durationMul: 0.72 },
  singing_bowl: { wave: 'sine', overtoneWave: 'triangle', overtoneMul: 2.02, overtoneVol: 0.028, octaveMul: 0.75, attack: 0.045, durationMul: 2.1 },
  music_box: { wave: 'sine', overtoneWave: 'sine', overtoneMul: 4, overtoneVol: 0.026, octaveMul: 2, attack: 0.006, durationMul: 0.92 },
};

export class DragonAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private chimePack: ChimePackId = 'guzheng';

  constructor(initialMuted = false, initialPack: ChimePackId = 'guzheng') {
    this.muted = initialMuted;
    this.chimePack = initialPack;
  }

  public setChimePack(pack: ChimePackId): void {
    this.chimePack = pack;
  }

  public getChimePack(): ChimePackId {
    return this.chimePack;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (this.ctx && this.ctx.state === 'running') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.lowpass = this.ctx.createBiquadFilter();
        this.lowpass.type = 'lowpass';
        this.lowpass.frequency.value = 2600;
        this.lowpass.Q.value = 0.7;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;

        this.lowpass.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delay = 0,
    pitchEnd?: number,
    attack = 0.015
  ): void {
    if (!this.ctx || !this.lowpass || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (pitchEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, pitchEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      osc.onended = null;
    };
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(this.ctx.sampleRate * 0.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Slightly smoothed pink-ish noise so the storm cloud puff feels warm and billowing, not static-y
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.4;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playNoiseBurst(
    duration: number,
    volume: number,
    startFreq: number,
    endFreq: number,
    delay = 0,
    q = 0.9
  ): void {
    if (!this.ctx || !this.lowpass || this.muted || this.ctx.state !== 'running') return;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.lowpass);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      src.onended = null;
    };
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  public playPreviewChime(pack: ChimePackId): void {
    const prev = this.chimePack;
    this.chimePack = pack;
    this.unlock();
    const voice = VOICE_PROFILES[pack] ?? VOICE_PROFILES.guzheng;
    [0, 2, 4].forEach((idx, step) => {
      const f = PENTATONIC[idx] * voice.octaveMul;
      this.playTone(f, 0.45 * voice.durationMul, 0.085, voice.wave, step * 0.09, undefined, voice.attack);
      this.playTone(f * voice.overtoneMul, 0.3 * voice.durationMul, voice.overtoneVol, voice.overtoneWave, step * 0.09 + 0.01, undefined, voice.attack);
    });
    this.chimePack = prev;
  }

  public playStart(): void {
    this.unlock();
    this.playTone(PENTATONIC[0], 0.45, 0.09, 'triangle', 0);
    this.playTone(PENTATONIC[2], 0.55, 0.08, 'sine', 0.08);
    this.playTone(PENTATONIC[4], 0.75, 0.07, 'sine', 0.16);
  }

  public playAmbientNote(noteIndex: number): void {
    const idx = Math.abs(noteIndex) % BASS_CHORDS.length;
    this.playTone(BASS_CHORDS[idx], 1.85, 0.035, 'sine', 0);
    this.playTone(BASS_CHORDS[idx] * 2, 1.35, 0.018, 'triangle', 0.06);
  }

  public playStar(pitchIndex: number, comboStep: number): void {
    const voice = VOICE_PROFILES[this.chimePack] ?? VOICE_PROFILES.guzheng;
    const base = PENTATONIC[Math.abs(pitchIndex) % PENTATONIC.length] * voice.octaveMul;
    const slightShift = comboStep === 2 ? 1.06 : 1 + (Math.random() * 0.04 - 0.02);
    this.playTone(base * slightShift, 0.42 * voice.durationMul, 0.1, voice.wave, 0, undefined, voice.attack);
    this.playTone(
      base * voice.overtoneMul * slightShift,
      0.28 * voice.durationMul,
      voice.overtoneVol,
      voice.overtoneWave,
      0.01,
      undefined,
      voice.attack
    );
  }

  public playCombo(): void {
    const voice = VOICE_PROFILES[this.chimePack] ?? VOICE_PROFILES.guzheng;
    PENTATONIC.forEach((f, i) => {
      const freq = f * Math.min(2, voice.octaveMul * 1.25);
      this.playTone(freq, 0.85 * voice.durationMul, 0.065, voice.wave, i * 0.055, undefined, voice.attack);
      this.playTone(
        freq * 1.5,
        0.65 * voice.durationMul,
        voice.overtoneVol,
        voice.overtoneWave,
        i * 0.055 + 0.02,
        undefined,
        voice.attack
      );
    });
  }

  public playTailGrow(): void {
    this.playTone(392.0, 0.55, 0.07, 'sine', 0);
    this.playTone(587.33, 0.65, 0.065, 'triangle', 0.09);
  }

  public playLantern(): void {
    this.playTone(659.25, 0.5, 0.09, 'triangle', 0);
    this.playTone(783.99, 0.55, 0.085, 'sine', 0.07);
    this.playTone(1046.5, 0.85, 0.07, 'sine', 0.14);
  }

  public playPearl(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      this.playTone(f, 1.05, 0.06, 'sine', i * 0.045);
    });
  }

  public playMilestone(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1174.66];
    fanfare.forEach((f, i) => {
      this.playTone(f, 0.9, 0.075, 'triangle', i * 0.065);
      this.playTone(f * 2, 0.55, 0.025, 'sine', i * 0.065 + 0.02);
    });
  }

  public playTierHornPulse(): void {
    // Subtle low war-horn pulse signaling a harder tier without overwhelming the mix
    this.playTone(130.81, 0.58, 0.052, 'triangle', 0, 146.83, 0.06);
    this.playTone(196.0, 0.48, 0.024, 'sine', 0.04, 220.0, 0.05);
  }

  public playGaleWarn(): void {
    // Low resonant war-horn / conch swell + brief ember hiss for Swift Oni entry
    this.playTone(146.83, 0.44, 0.055, 'triangle', 0, 174.61, 0.045);
    this.playTone(220.0, 0.36, 0.028, 'sine', 0.03, 246.94, 0.04);
    this.playNoiseBurst(0.28, 0.065, 920, 340, 0.04, 1.3);
  }

  public playSparkStart(): void {
    this.playTone(659.25, 0.24, 0.055, 'sine', 0);
    this.playTone(987.77, 0.34, 0.05, 'triangle', 0.06);
  }

  public playTrialStart(): void {
    this.playTone(440.0, 0.55, 0.06, 'triangle', 0);
    this.playTone(659.25, 0.65, 0.06, 'sine', 0.06);
    this.playTone(880.0, 0.85, 0.065, 'sine', 0.12);
  }

  public playTaskComplete(tier: 'spark' | 'trial'): void {
    const notes =
      tier === 'trial'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [587.33, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, tier === 'trial' ? 0.62 : 0.36, 0.07, 'triangle', i * 0.05);
      this.playTone(f * 2, 0.32, 0.022, 'sine', i * 0.05 + 0.015);
    });
  }

  public playNearMiss(): void {
    this.playTone(493.88, 0.22, 0.05, 'sine', 0, 740);
  }

  public playTaskReset(): void {
    this.playTone(329.63, 0.22, 0.045, 'triangle', 0, 246.94);
  }

  public playShieldBlock(): void {
    this.playTone(392.0, 0.45, 0.095, 'sine', 0, 587.33);
    this.playTone(783.99, 0.6, 0.07, 'triangle', 0.04);
    this.playTone(1174.66, 0.75, 0.045, 'sine', 0.08);
  }

  public playCloudHit(fatal: boolean): void {
    // 1. Heavy taiko drum thump for tactile weight
    this.playTone(138, 0.3, 0.21, 'sine', 0, 46, 0.006);
    this.playTone(204, 0.15, 0.068, 'triangle', 0, 82, 0.005);

    // 2. Hollow carved-wood Oni mask clack
    this.playTone(510, 0.075, 0.058, 'triangle', 0.006, 220, 0.003);

    // 3. Warm ember burst crackle / ink-smoke puff
    this.playNoiseBurst(fatal ? 0.68 : 0.3, fatal ? 0.23 : 0.16, 1280, 190, 0.008, 1.2);

    // 4. Low muted resonance reflecting lost momentum
    this.playTone(293.66, 0.24, 0.036, 'sine', 0.02, 207.65, 0.012);

    if (fatal) {
      // Deep temple gong resonance + lingering ember crackle
      this.playNoiseBurst(0.84, 0.16, 620, 95, 0.12, 0.8);
      this.playTone(123.47, 1.4, 0.12, 'sine', 0.07, 114, 0.024);
      this.playTone(185.0, 1.15, 0.055, 'triangle', 0.08, 176, 0.03);
      this.playTone(277.18, 0.9, 0.032, 'sine', 0.13, 266, 0.035);
    }
  }

  public playStoryCue(slideIndex: number): void {
    this.unlock();
    if (this.muted) return;
    if (slideIndex === 0) {
      // Slide 1 — The Jade Throne: serene ascending pentatonic dawn chime
      this.playTone(392.0, 0.9, 0.055, 'sine', 0, undefined, 0.04);
      this.playTone(523.25, 0.95, 0.052, 'triangle', 0.14, undefined, 0.03);
      this.playTone(659.25, 1.1, 0.05, 'sine', 0.28, undefined, 0.035);
      this.playTone(783.99, 1.25, 0.042, 'sine', 0.42, undefined, 0.045);
    } else if (slideIndex === 1) {
      // Slide 2 — The Eight Tribes: resonant horn swell + shimmering shattered pearl sparkle
      this.playTone(130.81, 0.95, 0.068, 'triangle', 0, 110, 0.08);
      this.playTone(196.0, 0.85, 0.038, 'sine', 0.05, 164.81, 0.06);
      this.playNoiseBurst(0.45, 0.055, 780, 220, 0.08, 1.2);
      [1046.5, 880.0, 783.99, 659.25].forEach((freq, i) => {
        this.playTone(freq, 0.55, 0.028, 'sine', 0.36 + i * 0.075, undefined, 0.012);
      });
    } else if (slideIndex === 2) {
      // Slide 3 — The Exile: soft descending dusk breeze notes
      this.playNoiseBurst(0.55, 0.035, 520, 210, 0, 0.9);
      this.playTone(587.33, 0.85, 0.042, 'sine', 0.08, undefined, 0.045);
      this.playTone(440.0, 0.9, 0.042, 'triangle', 0.28, undefined, 0.04);
      this.playTone(329.63, 1.15, 0.038, 'sine', 0.5, undefined, 0.05);
    } else {
      // Slide 4 — The Return: hopeful rising pentatonic flourish
      [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.playTone(freq, 0.78 + i * 0.08, 0.048, i % 2 === 0 ? 'triangle' : 'sine', i * 0.095, undefined, 0.025);
        this.playTone(freq * 1.5, 0.48, 0.016, 'sine', i * 0.095 + 0.02, undefined, 0.025);
      });
    }
  }

  public playRingPass(isGolden: boolean): void {
    const voice = VOICE_PROFILES[this.chimePack] ?? VOICE_PROFILES.guzheng;
    if (isGolden) {
      [587.33, 783.99, 1046.5, 1174.66].forEach((f, i) => {
        this.playTone(f, 0.65 * voice.durationMul, 0.085, voice.wave, i * 0.05, undefined, voice.attack);
      });
    } else {
      this.playTone(659.25, 0.42 * voice.durationMul, 0.075, 'sine', 0, 783.99, 0.012);
      this.playTone(987.77, 0.36 * voice.durationMul, 0.045, 'triangle', 0.045, undefined, 0.012);
    }
  }

  public playCometCatch(): void {
    [880.0, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.playTone(f, 0.48, 0.055, 'sine', i * 0.04, undefined, 0.01);
    });
  }

  public playGraze(): void {
    this.playTone(740.0, 0.22, 0.052, 'triangle', 0, 987.77, 0.008);
    this.playTone(1174.66, 0.18, 0.028, 'sine', 0.025, undefined, 0.008);
  }

  public playAscentStart(): void {
    [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.95, 0.068, i % 2 === 0 ? 'triangle' : 'sine', i * 0.055, undefined, 0.02);
    });
  }

  public playTailBurst(): void {
    this.playNoiseBurst(0.32, 0.065, 920, 260, 0, 0.9);
    this.playTone(440.0, 0.5, 0.08, 'triangle', 0, 659.25, 0.015);
    this.playTone(880.0, 0.55, 0.05, 'sine', 0.04, undefined, 0.015);
  }

  public playWaveStart(isZen: boolean): void {
    if (isZen) {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        this.playTone(f, 0.72, 0.052, 'sine', i * 0.08, undefined, 0.025);
      });
    } else {
      // Warm low temple horn announcing the incoming Oni wave
      this.playTone(130.81, 0.85, 0.078, 'triangle', 0, 146.83, 0.06);
      this.playTone(196.0, 0.75, 0.044, 'sine', 0.05, 220.0, 0.05);
    }
  }

  public playWaveClear(isZen: boolean): void {
    const notes = isZen
      ? [587.33, 783.99, 987.77, 1174.66]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.78, 0.07, i % 2 === 0 ? 'triangle' : 'sine', i * 0.055, undefined, 0.018);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.lowpass = null;
      this.noiseBuffer = null;
    }
  }
}

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
}
