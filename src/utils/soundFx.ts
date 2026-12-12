import type { FlightProfile } from '../data/munitions';

const EXPLOSION_SFX_URL = '/assets/aistudio/universfield-epic-cinematic-explosion-454857_29004b4e.mp3';

class TacticalSoundEngine {
  private ctx: AudioContext | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private shaperCurve: Float32Array<ArrayBuffer> | null = null;
  private muted = false;
  private explosionRawPromise: Promise<ArrayBuffer | null> | null = null;
  private explosionAudioBuffer: AudioBuffer | null = null;
  private explosionDecoding = false;
  private activeExplosionVoices = 0;
  private lastExplosionPlayedMs = 0;
  private lastAirExplosionPlayedMs = 0;
  private uiNoiseBuffer: AudioBuffer | null = null;
  private lastUiSoundMs = 0;

  // Background Air-Raid Siren & Munition Audio state
  private sirenEnabled = true;
  private sirenVolume = 0.65;
  private droneVolume = 0.75;
  private missileVolume = 0.75;
  private sirenMode: 'off' | 'drone' | 'missile' = 'off';
  private lastAlertPingAt = 0;
  private previewTimerId: number | null = null;
  private sirenCycleTimerId: number | null = null;
  private allClearDelayId: number | null = null;
  private allClearStopId: number | null = null;
  private lastInFlightCounts = {
    propDrone: 0,
    jetDrone: 0,
    cruiseMissile: 0,
    ballistic: 0,
    samMissile: 0,
    flakGun: 0,
  };
  private sirenNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    oscDistant: OscillatorNode;
    airNoise: AudioBufferSourceNode;
    airGain: GainNode;
    cycleGain: GainNode;
    filter: BiquadFilterNode;
    masterGain: GainNode;
  } | null = null;
  private allClearNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    oscDistant: OscillatorNode;
    airNoise: AudioBufferSourceNode;
    masterGain: GainNode;
  } | null = null;
  private sirenStopTimeout: number | null = null;

  // Continuous in-flight audio loops (drones, cruise/jet missiles, ballistics, ППО interceptors)
  private inFlightNodes: {
    propOsc1: OscillatorNode;
    propOsc2: OscillatorNode;
    propLfo: OscillatorNode;
    propLfoGain: GainNode;
    propGain: GainNode;
    jetNoise: AudioBufferSourceNode;
    jetWhine: OscillatorNode;
    jetGain: GainNode;
    ballisticNoise: AudioBufferSourceNode;
    ballisticGain: GainNode;
    samNoise: AudioBufferSourceNode;
    samRumble: AudioBufferSourceNode;
    samGain: GainNode;
    flakNoise: AudioBufferSourceNode;
    flakGain: GainNode;
    masterGain: GainNode;
  } | null = null;

  // Festive New Year Menu Music Loop state
  private menuMusicDesired = false;
  private menuMusicBus: GainNode | null = null;
  private menuMusicTimerId: number | null = null;
  private menuMusicStepIdx = 0;
  private menuMusicNextNoteTime = 0;
  private menuMusicStopTimeout: number | null = null;

  // Mobile / Tablet (iOS Safari, iPadOS, Android Chrome, WebViews) audio unlock state
  private gestureHooksInstalled = false;
  private htmlAudioUnlocked = false;
  private silentAudioEl: HTMLAudioElement | null = null;

  constructor() {
    this.installMobileUnlockHooks();
  }

  private configureAudioSessionPlayback() {
    if (typeof navigator === 'undefined') return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type?: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if AudioSession API is unavailable or restricted
    }
  }

  private playSilentHtmlAudioUnlock() {
    if (this.htmlAudioUnlocked || typeof Audio === 'undefined') return;
    this.htmlAudioUnlocked = true;
    try {
      if (!this.silentAudioEl) {
        // Minimal 1-sample silent PCM WAV so iOS WebKit switches hardware session from Ambient -> Playback
        const el = new Audio(
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA',
        );
        el.setAttribute('playsinline', 'true');
        el.preload = 'auto';
        el.volume = 0.01;
        this.silentAudioEl = el;
      }
      const p = this.silentAudioEl.play();
      if (p && typeof p.catch === 'function') {
        void p.catch(() => {
          this.htmlAudioUnlocked = false;
        });
      }
    } catch {
      this.htmlAudioUnlocked = false;
    }
  }

  private installMobileUnlockHooks() {
    if (this.gestureHooksInstalled || typeof window === 'undefined') return;
    this.gestureHooksInstalled = true;

    const onUserGesture = () => {
      this.unlockAudio();
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        this.resumeIfNeeded();
      }
    };

    // iOS Safari requires touchend/pointerup/click/keydown (NOT touchstart/pointerdown) to unlock AudioContext
    window.addEventListener('touchend', onUserGesture, { capture: true, passive: true });
    window.addEventListener('pointerup', onUserGesture, { capture: true, passive: true });
    window.addEventListener('click', onUserGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onUserGesture, { capture: true, passive: true });
    window.addEventListener('pageshow', onVisibility, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility, { passive: true });
    }
  }

  private resumeIfNeeded() {
    if (this.muted || !this.ctx) return;
    const state = this.ctx.state as string;
    if (state !== 'running' && state !== 'closed') {
      this.configureAudioSessionPlayback();
      void this.ctx
        .resume()
        .then(() => {
          if (this.ctx && (this.ctx.state as string) === 'running' && this.menuMusicDesired && !this.muted) {
            this.startMenuMusicLoop();
          }
        })
        .catch(() => {
          // Ignore resume errors outside gesture
        });
    }
  }

  unlockAudio() {
    if (this.muted || typeof window === 'undefined') return;
    this.configureAudioSessionPlayback();
    this.playSilentHtmlAudioUnlock();

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx } = g;

    try {
      // 1-sample silent buffer pulse synchronously inside user gesture wakes WebKit audio output
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore if context is not yet ready
    }

    if ((ctx.state as string) !== 'running' && (ctx.state as string) !== 'closed') {
      void ctx
        .resume()
        .then(() => {
          if ((ctx.state as string) === 'running' && this.menuMusicDesired && !this.muted) {
            this.startMenuMusicLoop();
          }
        })
        .catch(() => {
          // Will retry on next user gesture
        });
    } else if (this.menuMusicDesired && !this.muted && this.menuMusicTimerId === null) {
      this.startMenuMusicLoop();
    }
  }

  private ensureGraph(): {
    ctx: AudioContext;
    dry: GainNode;
    wet: GainNode;
  } | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    this.installMobileUnlockHooks();
    this.configureAudioSessionPlayback();

    if (!this.ctx || (this.ctx.state as string) === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.ctx.addEventListener('statechange', () => {
        if (!this.ctx) return;
        const st = this.ctx.state as string;
        if (st === 'running' && this.menuMusicDesired && !this.muted && this.menuMusicTimerId === null) {
          this.startMenuMusicLoop();
        }
      });

      // Master compressor to prevent clipping when multiple explosions overlap
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 14;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.22;
      compressor.connect(this.ctx.destination);

      const dry = this.ctx.createGain();
      dry.gain.value = 0.9;
      dry.connect(compressor);

      // Outdoor battlefield & urban canyon impulse response (~2.3s stereo decay)
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createOutdoorImpulse(this.ctx, 2.3);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.36;
      convolver.connect(wet);
      wet.connect(compressor);

      this.dryBus = dry;
      this.reverbNode = convolver;
      this.reverbGain = wet;
    }

    if ((this.ctx.state as string) !== 'running' && (this.ctx.state as string) !== 'closed') {
      void this.ctx.resume().catch(() => {
        // Ignored outside user gesture; gesture hooks will resume cleanly
      });
    }

    this.ensureExplosionBufferDecoded(this.ctx);

    return {
      ctx: this.ctx,
      dry: this.dryBus!,
      wet: this.reverbNode as unknown as GainNode,
    };
  }

  private prefetchExplosionRaw(): Promise<ArrayBuffer | null> {
    if (this.explosionRawPromise) return this.explosionRawPromise;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      this.explosionRawPromise = Promise.resolve(null);
      return this.explosionRawPromise;
    }
    this.explosionRawPromise = fetch(EXPLOSION_SFX_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    return this.explosionRawPromise;
  }

  private ensureExplosionBufferDecoded(ctx: AudioContext) {
    if (this.explosionAudioBuffer || this.explosionDecoding) return;
    this.explosionDecoding = true;
    void this.prefetchExplosionRaw()
      .then((raw) => {
        if (!raw) return null;
        return ctx.decodeAudioData(raw.slice(0));
      })
      .then((decoded) => {
        if (decoded) {
          this.explosionAudioBuffer = decoded;
        }
      })
      .catch(() => {
        // Fallback to procedural synthesizer if decode fails
      })
      .finally(() => {
        this.explosionDecoding = false;
      });
  }

  private playExplosionSample(
    ctx: AudioContext,
    dry: GainNode,
    wet: ConvolverNode,
    gainValue: number,
    playbackRate: number,
    wetMix = 0.2,
  ): boolean {
    if (!this.explosionAudioBuffer) {
      this.ensureExplosionBufferDecoded(ctx);
      return false;
    }
    if (this.activeExplosionVoices >= 5) return true;

    const src = ctx.createBufferSource();
    src.buffer = this.explosionAudioBuffer;
    src.playbackRate.value = playbackRate;

    const dryGain = ctx.createGain();
    dryGain.gain.value = gainValue;
    src.connect(dryGain);
    dryGain.connect(dry);

    if (wetMix > 0.01) {
      const wetGain = ctx.createGain();
      wetGain.gain.value = gainValue * wetMix;
      src.connect(wetGain);
      wetGain.connect(wet);
    }

    this.activeExplosionVoices += 1;
    src.onended = () => {
      this.activeExplosionVoices = Math.max(0, this.activeExplosionVoices - 1);
    };
    src.start(ctx.currentTime);
    return true;
  }

  private createOutdoorImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 2.3);
        const white = Math.random() * 2 - 1;
        // Lowpass progressively darkens distant urban reflections
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  private getSaturationCurve(): Float32Array<ArrayBuffer> {
    if (this.shaperCurve) return this.shaperCurve;
    const samples = 256;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 2.8);
    }
    this.shaperCurve = curve;
    return curve;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.16;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createBrownNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 3.6;
    }
    return buffer;
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopSirenImmediate();
      this.stopAllClearImmediate();
      this.stopInFlightImmediate();
      this.stopMenuMusicImmediate();
    } else if (this.menuMusicDesired) {
      this.startMenuMusicLoop();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setSirenEnabled(enabled: boolean) {
    this.sirenEnabled = enabled;
    if (!enabled) {
      this.stopSirenGraceful(false);
    }
  }

  setSirenVolume(volume: number) {
    this.sirenVolume = Math.max(0, Math.min(1, volume));
    if (this.sirenNodes && this.ctx && this.sirenMode !== 'off' && !this.muted && this.sirenEnabled) {
      const targetGain = this.computeSirenGain(this.sirenMode);
      this.sirenNodes.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.18);
    }
  }

  setDroneVolume(volume: number) {
    this.droneVolume = Math.max(0, Math.min(1, volume));
    this.updateInFlightAudio(this.lastInFlightCounts);
  }

  setMissileVolume(volume: number) {
    this.missileVolume = Math.max(0, Math.min(1, volume));
    this.updateInFlightAudio(this.lastInFlightCounts);
  }

  isSirenRunning(): boolean {
    return this.sirenMode !== 'off';
  }

  private computeSirenGain(mode: 'drone' | 'missile'): number {
    const base = mode === 'missile' ? 0.165 : 0.12;
    return base * this.sirenVolume;
  }

  /**
   * Authentic Ukrainian emergency alert notification chime ("Увага! Повітряна тривога")
   * played when a threat enters a district or escalates.
   */
  private playAlertDispatchPing(mode: 'drone' | 'missile') {
    const nowMs = Date.now();
    if (nowMs - this.lastAlertPingAt < 2200) return;
    this.lastAlertPingAt = nowMs;

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;
    const vol = Math.max(0.02, 0.125 * this.sirenVolume);

    // Classic civil-defense broadcast dual-tone attention chime
    const notes =
      mode === 'missile'
        ? [
            { f: 783.99, dt: 0, dur: 0.16 },
            { f: 1046.5, dt: 0.14, dur: 0.16 },
            { f: 783.99, dt: 0.28, dur: 0.28 },
          ]
        : [
            { f: 659.25, dt: 0, dur: 0.16 },
            { f: 880.0, dt: 0.15, dur: 0.26 },
          ];

    for (const note of notes) {
      const t = now + note.dt;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(note.f, t);
      overtone.frequency.setValueAtTime(note.f * 2, t);

      const overGain = ctx.createGain();
      overGain.gain.value = 0.22;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + note.dur);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(dry);
      gain.connect(wet);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + note.dur + 0.02);
      overtone.stop(t + note.dur + 0.02);
    }
  }

  private stopAllClearImmediate() {
    if (this.allClearDelayId !== null) {
      window.clearTimeout(this.allClearDelayId);
      this.allClearDelayId = null;
    }
    if (this.allClearStopId !== null) {
      window.clearTimeout(this.allClearStopId);
      this.allClearStopId = null;
    }
    const nodes = this.allClearNodes;
    this.allClearNodes = null;
    if (nodes) {
      try {
        nodes.osc1.stop();
        nodes.osc2.stop();
        nodes.oscDistant.stop();
        nodes.airNoise.stop();
        nodes.masterGain.disconnect();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Realistic Ukrainian "Відбій повітряної тривоги":
   * Plays the exact same C-40 electromechanical siren sound as the alert,
   * but as a single shorter ~3.5s cycle (instead of the repeating 8–9s alert cycles).
   */
  private playShortAllClearSiren(mode: 'drone' | 'missile' = 'drone') {
    if (this.muted) return;
    this.stopAllClearImmediate();

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const oscDistant = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    oscDistant.type = 'sawtooth';

    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.createPinkNoiseBuffer(ctx, 4.0);
    airNoise.loop = true;
    const airBand = ctx.createBiquadFilter();
    airBand.type = 'bandpass';
    airBand.frequency.value = 620;
    airBand.Q.value = 1.4;
    const airGain = ctx.createGain();

    const hornPeak = ctx.createBiquadFilter();
    hornPeak.type = 'peaking';
    hornPeak.frequency.value = 740;
    hornPeak.Q.value = 2.0;
    hornPeak.gain.value = 5.5;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;

    const cycleGain = ctx.createGain();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.max(0.0001, this.computeSirenGain(mode)), now);

    const distantDelay = ctx.createDelay(0.5);
    distantDelay.delayTime.value = 0.24;
    const distantGain = ctx.createGain();
    distantGain.gain.value = 0.42;

    osc1.connect(hornPeak);
    osc2.connect(hornPeak);
    oscDistant.connect(distantDelay);
    distantDelay.connect(distantGain);
    distantGain.connect(hornPeak);

    airNoise.connect(airBand);
    airBand.connect(airGain);
    airGain.connect(filter);

    hornPeak.connect(filter);
    filter.connect(cycleGain);
    cycleGain.connect(masterGain);

    const dryTap = ctx.createGain();
    dryTap.gain.value = 0.26;
    const wetTap = ctx.createGain();
    wetTap.gain.value = 0.98;
    masterGain.connect(dryTap);
    masterGain.connect(wetTap);
    dryTap.connect(dry);
    wetTap.connect(wet);

    // Shorter single cycle (~3.5s vs ~8.5s alert cycle)
    const lowHz = 148;
    const peakHz = mode === 'missile' ? 500 : 455;
    const spinUpSec = 1.05;
    const holdSec = 0.5;
    const coastDownSec = 1.95;
    const totalSec = spinUpSec + holdSec + coastDownSec;

    const offsets = [1, 1.0045, 0.994];
    [osc1, osc2, oscDistant].forEach((osc, idx) => {
      const m = offsets[idx];
      const echoShift = idx === 2 ? 0.14 : 0;
      osc.frequency.setValueAtTime(lowHz * m, now);
      osc.frequency.exponentialRampToValueAtTime(peakHz * m, now + spinUpSec + echoShift);
      osc.frequency.setValueAtTime(peakHz * m, now + spinUpSec + holdSec + echoShift);
      osc.frequency.exponentialRampToValueAtTime(95 * m, now + totalSec);
    });

    cycleGain.gain.setValueAtTime(0.01, now);
    cycleGain.gain.linearRampToValueAtTime(1.0, now + spinUpSec);
    cycleGain.gain.setValueAtTime(1.0, now + spinUpSec + holdSec);
    cycleGain.gain.exponentialRampToValueAtTime(0.001, now + totalSec);

    filter.frequency.setValueAtTime(560, now);
    filter.frequency.exponentialRampToValueAtTime(1180, now + spinUpSec);
    filter.frequency.setValueAtTime(1180, now + spinUpSec + holdSec);
    filter.frequency.exponentialRampToValueAtTime(420, now + totalSec);

    airGain.gain.setValueAtTime(0.008, now);
    airGain.gain.linearRampToValueAtTime(0.055, now + spinUpSec);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + totalSec);

    this.allClearNodes = { osc1, osc2, oscDistant, airNoise, masterGain };

    osc1.start(now);
    osc2.start(now);
    oscDistant.start(now);
    airNoise.start(now);

    const stopAt = now + totalSec + 0.15;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    oscDistant.stop(stopAt);
    airNoise.stop(stopAt);

    this.allClearStopId = window.setTimeout(() => {
      this.allClearStopId = null;
      this.stopAllClearImmediate();
    }, (totalSec + 0.4) * 1000);
  }

  previewAllClear() {
    if (this.muted) return;
    if (this.previewTimerId !== null) {
      window.clearTimeout(this.previewTimerId);
      this.previewTimerId = null;
      this.stopSirenGraceful(false);
    }
    this.playShortAllClearSiren('drone');
  }

  /**
   * Schedules one realistic electromechanical C-40 siren motor cycle:
   * - Exponential spin-up (~3.0s)
   * - Full-RPM piercing peak hold (~1.9s)
   * - Heavy rotor coast-down (~3.3s)
   * Total cycle: ~8.2s (missile) or ~9.4s (drone).
   */
  private scheduleSirenCycle(mode: 'drone' | 'missile') {
    if (!this.sirenNodes || !this.ctx || this.sirenMode === 'off') return;
    const { osc1, osc2, oscDistant, airGain, cycleGain, filter } = this.sirenNodes;
    const now = this.ctx.currentTime;

    const lowHz = mode === 'missile' ? 165 : 150;
    const peakHz = mode === 'missile' ? 545 : 470;
    const spinUpSec = mode === 'missile' ? 2.9 : 3.4;
    const holdSec = mode === 'missile' ? 1.9 : 1.7;
    const coastDownSec = mode === 'missile' ? 3.2 : 3.9;
    const totalSec = spinUpSec + holdSec + coastDownSec;

    for (const osc of [osc1, osc2, oscDistant]) {
      osc.frequency.cancelScheduledValues(now);
    }
    cycleGain.gain.cancelScheduledValues(now);
    airGain.gain.cancelScheduledValues(now);
    filter.frequency.cancelScheduledValues(now);

    // Subtle detuning between city sirens creates authentic chorus & beating
    const offsets = [1, 1.0045, 0.994];
    const oscList = [osc1, osc2, oscDistant];

    oscList.forEach((osc, idx) => {
      const m = offsets[idx];
      const echoShift = idx === 2 ? 0.22 : 0; // distant speaker lags slightly
      osc.frequency.setValueAtTime(lowHz * m, now);
      osc.frequency.exponentialRampToValueAtTime(peakHz * m, now + spinUpSec + echoShift);
      osc.frequency.setValueAtTime(peakHz * m, now + spinUpSec + holdSec + echoShift);
      osc.frequency.exponentialRampToValueAtTime(lowHz * m, now + totalSec);
    });

    // Rotary airflow volume swells with RPM
    cycleGain.gain.setValueAtTime(0.36, now);
    cycleGain.gain.linearRampToValueAtTime(1.0, now + spinUpSec);
    cycleGain.gain.setValueAtTime(1.0, now + spinUpSec + holdSec);
    cycleGain.gain.linearRampToValueAtTime(0.34, now + totalSec);

    // Horn filter opens up at peak RPM for brassy outdoor cut-through
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(mode === 'missile' ? 1420 : 1120, now + spinUpSec);
    filter.frequency.setValueAtTime(mode === 'missile' ? 1420 : 1120, now + spinUpSec + holdSec);
    filter.frequency.exponentialRampToValueAtTime(560, now + totalSec);

    // Subtle mechanical air rush
    airGain.gain.setValueAtTime(0.015, now);
    airGain.gain.linearRampToValueAtTime(0.065, now + spinUpSec);
    airGain.gain.linearRampToValueAtTime(0.015, now + totalSec);
  }

  private ensureSirenNodes(initialMode: 'drone' | 'missile') {
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;

    if (this.sirenStopTimeout !== null) {
      window.clearTimeout(this.sirenStopTimeout);
      this.sirenStopTimeout = null;
    }

    if (this.sirenNodes) {
      this.applySirenModeParams(initialMode);
      return;
    }

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const oscDistant = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    oscDistant.type = 'sawtooth';

    // Pink noise air turbulence from the rotary siren stator
    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.createPinkNoiseBuffer(ctx, 3.0);
    airNoise.loop = true;
    const airBand = ctx.createBiquadFilter();
    airBand.type = 'bandpass';
    airBand.frequency.value = 620;
    airBand.Q.value = 1.4;
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.02, now);

    // Horn formant resonator + warm outdoor lowpass
    const hornPeak = ctx.createBiquadFilter();
    hornPeak.type = 'peaking';
    hornPeak.frequency.value = 740;
    hornPeak.Q.value = 2.0;
    hornPeak.gain.value = 5.5;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.value = 1.6;

    const cycleGain = ctx.createGain();
    cycleGain.gain.setValueAtTime(0.4, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);

    // Distant neighborhood siren echoes slightly delayed into outdoor reverb
    const distantDelay = ctx.createDelay(0.5);
    distantDelay.delayTime.value = 0.24;
    const distantGain = ctx.createGain();
    distantGain.gain.value = 0.42;

    osc1.connect(hornPeak);
    osc2.connect(hornPeak);
    oscDistant.connect(distantDelay);
    distantDelay.connect(distantGain);
    distantGain.connect(hornPeak);

    airNoise.connect(airBand);
    airBand.connect(airGain);
    airGain.connect(filter);

    hornPeak.connect(filter);
    filter.connect(cycleGain);
    cycleGain.connect(masterGain);

    // Heavy outdoor reverb + subtle direct path so it sounds like real city sirens outside
    const dryTap = ctx.createGain();
    dryTap.gain.value = 0.26;
    const wetTap = ctx.createGain();
    wetTap.gain.value = 0.98;
    masterGain.connect(dryTap);
    masterGain.connect(wetTap);
    dryTap.connect(dry);
    wetTap.connect(wet);

    this.sirenNodes = {
      osc1,
      osc2,
      oscDistant,
      airNoise,
      airGain,
      cycleGain,
      filter,
      masterGain,
    };

    osc1.start(now);
    osc2.start(now);
    oscDistant.start(now);
    airNoise.start(now);

    this.applySirenModeParams(initialMode);
  }

  private applySirenModeParams(mode: 'drone' | 'missile') {
    if (!this.sirenNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.sirenNodes.masterGain.gain.setTargetAtTime(
      Math.max(0.0001, this.computeSirenGain(mode)),
      now,
      0.55,
    );

    if (this.sirenCycleTimerId === null) {
      this.scheduleSirenCycle(mode);
      const periodMs = mode === 'missile' ? 8000 : 9000;
      this.sirenCycleTimerId = window.setInterval(() => {
        if (this.sirenMode !== 'off') {
          this.scheduleSirenCycle(this.sirenMode);
        }
      }, periodMs);
    }
  }

  private stopSirenGraceful(playAllClear: boolean) {
    if (this.sirenMode === 'off' && !this.sirenNodes) return;
    const prevMode = this.sirenMode;
    this.sirenMode = 'off';

    if (this.sirenCycleTimerId !== null) {
      window.clearInterval(this.sirenCycleTimerId);
      this.sirenCycleTimerId = null;
    }

    if (this.sirenNodes && this.ctx) {
      const nodes = this.sirenNodes;
      const now = this.ctx.currentTime;
      for (const osc of [nodes.osc1, nodes.osc2, nodes.oscDistant]) {
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setTargetAtTime(92, now, 0.65);
      }
      nodes.cycleGain.gain.cancelScheduledValues(now);
      nodes.cycleGain.gain.setTargetAtTime(0.18, now, 0.5);
      nodes.airGain.gain.cancelScheduledValues(now);
      nodes.airGain.gain.setTargetAtTime(0.001, now, 0.4);
      nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.55);

      this.sirenNodes = null;
      this.sirenStopTimeout = window.setTimeout(() => {
        try {
          nodes.osc1.stop();
          nodes.osc2.stop();
          nodes.oscDistant.stop();
          nodes.airNoise.stop();
          nodes.osc1.disconnect();
          nodes.osc2.disconnect();
          nodes.oscDistant.disconnect();
          nodes.airNoise.disconnect();
          nodes.masterGain.disconnect();
        } catch {
          // ignore already stopped
        }
      }, 1900);
    }

    if (playAllClear && prevMode !== 'off' && !this.muted && this.sirenEnabled) {
      if (this.allClearDelayId !== null) {
        window.clearTimeout(this.allClearDelayId);
      }
      this.allClearDelayId = window.setTimeout(() => {
        this.allClearDelayId = null;
        if (this.sirenMode === 'off' && !this.muted && this.sirenEnabled) {
          this.playShortAllClearSiren(prevMode);
        }
      }, 750);
    }
  }

  private stopSirenImmediate() {
    if (this.previewTimerId !== null) {
      window.clearTimeout(this.previewTimerId);
      this.previewTimerId = null;
    }
    if (this.sirenCycleTimerId !== null) {
      window.clearInterval(this.sirenCycleTimerId);
      this.sirenCycleTimerId = null;
    }
    if (this.sirenStopTimeout !== null) {
      window.clearTimeout(this.sirenStopTimeout);
      this.sirenStopTimeout = null;
    }
    this.sirenMode = 'off';
    const nodes = this.sirenNodes;
    this.sirenNodes = null;
    if (nodes) {
      try {
        nodes.osc1.stop();
        nodes.osc2.stop();
        nodes.oscDistant.stop();
        nodes.airNoise.stop();
        nodes.masterGain.disconnect();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Synchronizes the background air-raid siren with active Ukrainian district alerts.
   */
  updateAirRaidSiren(state: {
    droneRaions: number;
    missileRaions: number;
    newlyAlertedDrone: boolean;
    newlyAlertedMissile: boolean;
  }) {
    if (this.previewTimerId !== null && (state.droneRaions > 0 || state.missileRaions > 0)) {
      window.clearTimeout(this.previewTimerId);
      this.previewTimerId = null;
    }
    if (this.previewTimerId !== null) return;

    const desired: 'off' | 'drone' | 'missile' =
      this.muted || !this.sirenEnabled || (state.droneRaions === 0 && state.missileRaions === 0)
        ? 'off'
        : state.missileRaions > 0
          ? 'missile'
          : 'drone';

    if (desired === 'off') {
      if (this.sirenMode !== 'off') {
        this.stopSirenGraceful(!this.muted && this.sirenEnabled);
      }
      return;
    }

    const wasOff = this.sirenMode === 'off';
    const escalated = this.sirenMode === 'drone' && desired === 'missile';
    this.sirenMode = desired;
    this.stopAllClearImmediate();

    if (wasOff || escalated || state.newlyAlertedMissile || state.newlyAlertedDrone) {
      if (wasOff || escalated || state.newlyAlertedMissile) {
        this.playAlertDispatchPing(desired);
      }
    }

    if (escalated && this.sirenCycleTimerId !== null) {
      window.clearInterval(this.sirenCycleTimerId);
      this.sirenCycleTimerId = null;
    }

    this.ensureSirenNodes(desired);
  }

  previewSiren(mode: 'drone' | 'missile' = 'missile') {
    if (this.muted) return;
    if (this.previewTimerId !== null) {
      window.clearTimeout(this.previewTimerId);
      this.previewTimerId = null;
      this.stopSirenGraceful(false);
      return;
    }
    if (this.sirenCycleTimerId !== null) {
      window.clearInterval(this.sirenCycleTimerId);
      this.sirenCycleTimerId = null;
    }
    this.sirenMode = mode;
    this.playAlertDispatchPing(mode);
    this.ensureSirenNodes(mode);
    this.previewTimerId = window.setTimeout(() => {
      this.previewTimerId = null;
      this.stopSirenGraceful(true);
    }, 8200);
  }

  private ensureInFlightNodes() {
    if (this.inFlightNodes) return this.inFlightNodes;
    const g = this.ensureGraph();
    if (!g) return null;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.95, now);

    const dryTap = ctx.createGain();
    dryTap.gain.value = 0.72;
    const wetTap = ctx.createGain();
    wetTap.gain.value = 0.35;
    masterGain.connect(dryTap);
    masterGain.connect(wetTap);
    dryTap.connect(dry);
    wetTap.connect(wet);

    // 1. Prop-drone ("Shahed-136" persistent 2-stroke moped buzz)
    const propOsc1 = ctx.createOscillator();
    const propOsc2 = ctx.createOscillator();
    propOsc1.type = 'sawtooth';
    propOsc2.type = 'triangle';
    propOsc1.frequency.setValueAtTime(78, now);
    propOsc2.frequency.setValueAtTime(156, now);

    const propLfo = ctx.createOscillator();
    const propLfoGain = ctx.createGain();
    propLfo.type = 'sine';
    propLfo.frequency.setValueAtTime(23.5, now);
    propLfoGain.gain.setValueAtTime(14, now);

    const propFilter = ctx.createBiquadFilter();
    propFilter.type = 'lowpass';
    propFilter.frequency.setValueAtTime(410, now);
    propFilter.Q.value = 2.2;
    propLfo.connect(propLfoGain);
    propLfoGain.connect(propFilter.frequency);

    const propGain = ctx.createGain();
    propGain.gain.setValueAtTime(0.0001, now);

    propOsc1.connect(propFilter);
    propOsc2.connect(propFilter);
    propFilter.connect(propGain);
    propGain.connect(masterGain);

    // 2. Jet / Cruise missile continuous turbofan rush + whine
    const jetNoise = ctx.createBufferSource();
    jetNoise.buffer = this.createPinkNoiseBuffer(ctx, 2.5);
    jetNoise.loop = true;
    const jetBand = ctx.createBiquadFilter();
    jetBand.type = 'bandpass';
    jetBand.frequency.setValueAtTime(720, now);
    jetBand.Q.value = 0.85;

    const jetWhine = ctx.createOscillator();
    jetWhine.type = 'triangle';
    jetWhine.frequency.setValueAtTime(1180, now);
    const jetWhineBand = ctx.createBiquadFilter();
    jetWhineBand.type = 'bandpass';
    jetWhineBand.frequency.setValueAtTime(1220, now);
    jetWhineBand.Q.value = 2.6;
    const jetWhineGain = ctx.createGain();
    jetWhineGain.gain.value = 0.14;

    const jetGain = ctx.createGain();
    jetGain.gain.setValueAtTime(0.0001, now);

    jetNoise.connect(jetBand);
    jetBand.connect(jetGain);
    jetWhine.connect(jetWhineBand);
    jetWhineBand.connect(jetWhineGain);
    jetWhineGain.connect(jetGain);
    jetGain.connect(masterGain);

    // 3. Ballistic supersonic rocket sustain roar
    const ballisticNoise = ctx.createBufferSource();
    ballisticNoise.buffer = this.createBrownNoiseBuffer(ctx, 2.5);
    ballisticNoise.loop = true;
    const balFilter = ctx.createBiquadFilter();
    balFilter.type = 'lowpass';
    balFilter.frequency.setValueAtTime(340, now);
    balFilter.Q.value = 1.1;
    const ballisticGain = ctx.createGain();
    ballisticGain.gain.setValueAtTime(0.0001, now);

    ballisticNoise.connect(balFilter);
    balFilter.connect(ballisticGain);
    ballisticGain.connect(masterGain);

    // 4. ППО SAM interceptor missile flight (realistic solid-propellant rocket thrust + Mach air rush)
    const samNoise = ctx.createBufferSource();
    samNoise.buffer = this.createPinkNoiseBuffer(ctx, 2.2);
    samNoise.loop = true;
    const samBand = ctx.createBiquadFilter();
    samBand.type = 'bandpass';
    samBand.frequency.setValueAtTime(1180, now);
    samBand.Q.value = 0.72;

    const samRumble = ctx.createBufferSource();
    samRumble.buffer = this.createBrownNoiseBuffer(ctx, 2.2);
    samRumble.loop = true;
    const samLp = ctx.createBiquadFilter();
    samLp.type = 'lowpass';
    samLp.frequency.setValueAtTime(480, now);
    const samRumbleGain = ctx.createGain();
    samRumbleGain.gain.value = 0.78;

    const samGain = ctx.createGain();
    samGain.gain.setValueAtTime(0.0001, now);

    samNoise.connect(samBand);
    samBand.connect(samGain);
    samRumble.connect(samLp);
    samLp.connect(samRumbleGain);
    samRumbleGain.connect(samGain);
    samGain.connect(masterGain);

    // 5. ППО 35mm / HMG tracer volley supersonic air tear
    const flakNoise = ctx.createBufferSource();
    flakNoise.buffer = this.createWhiteNoiseBuffer(ctx, 1.5);
    flakNoise.loop = true;
    const flakBand = ctx.createBiquadFilter();
    flakBand.type = 'bandpass';
    flakBand.frequency.setValueAtTime(1950, now);
    flakBand.Q.value = 1.35;
    const flakGain = ctx.createGain();
    flakGain.gain.setValueAtTime(0.0001, now);

    flakNoise.connect(flakBand);
    flakBand.connect(flakGain);
    flakGain.connect(masterGain);

    propOsc1.start(now);
    propOsc2.start(now);
    propLfo.start(now);
    jetNoise.start(now);
    jetWhine.start(now);
    ballisticNoise.start(now);
    samNoise.start(now);
    samRumble.start(now);
    flakNoise.start(now);

    this.inFlightNodes = {
      propOsc1,
      propOsc2,
      propLfo,
      propLfoGain,
      propGain,
      jetNoise,
      jetWhine,
      jetGain,
      ballisticNoise,
      ballisticGain,
      samNoise,
      samRumble,
      samGain,
      flakNoise,
      flakGain,
      masterGain,
    };

    return this.inFlightNodes;
  }

  private stopInFlightImmediate() {
    const nodes = this.inFlightNodes;
    this.inFlightNodes = null;
    if (!nodes) return;
    try {
      nodes.propOsc1.stop();
      nodes.propOsc2.stop();
      nodes.propLfo.stop();
      nodes.jetNoise.stop();
      nodes.jetWhine.stop();
      nodes.ballisticNoise.stop();
      nodes.samNoise.stop();
      nodes.samRumble.stop();
      nodes.flakNoise.stop();
      nodes.masterGain.disconnect();
    } catch {
      // ignore already stopped
    }
  }

  /**
   * Updates continuous airborne sounds for active drones, cruise/ballistic missiles,
   * and flying ППО interceptors, respecting independent Шахед and Ракета volume sliders.
   */
  updateInFlightAudio(counts: {
    propDrone: number;
    jetDrone: number;
    cruiseMissile: number;
    ballistic: number;
    samMissile: number;
    flakGun: number;
  }) {
    this.lastInFlightCounts = counts;

    const total =
      counts.propDrone +
      counts.jetDrone +
      counts.cruiseMissile +
      counts.ballistic +
      counts.samMissile +
      counts.flakGun;

    if (this.muted || (total === 0 && !this.inFlightNodes)) {
      return;
    }

    const nodes = this.ensureInFlightNodes();
    if (!nodes || !this.ctx) return;

    const now = this.ctx.currentTime;
    const scaleCount = (n: number, base: number, max: number) =>
      n <= 0 ? 0 : Math.min(max, base * (0.7 + Math.min(n, 5) * 0.14));

    const propTarget = scaleCount(counts.propDrone, 0.065, 0.11) * this.droneVolume;
    const jetTarget =
      scaleCount(counts.jetDrone, 0.072, 0.115) * this.droneVolume +
      scaleCount(counts.cruiseMissile, 0.082, 0.13) * this.missileVolume;
    const ballisticTarget = scaleCount(counts.ballistic, 0.115, 0.17) * this.missileVolume;
    const samTarget = scaleCount(counts.samMissile, 0.078, 0.13);
    const flakTarget = scaleCount(counts.flakGun, 0.032, 0.055);

    nodes.propGain.gain.setTargetAtTime(Math.max(0.0001, propTarget), now, 0.14);
    nodes.jetGain.gain.setTargetAtTime(Math.max(0.0001, jetTarget), now, 0.14);
    nodes.ballisticGain.gain.setTargetAtTime(Math.max(0.0001, ballisticTarget), now, 0.12);
    nodes.samGain.gain.setTargetAtTime(Math.max(0.0001, samTarget), now, 0.09);
    nodes.flakGain.gain.setTargetAtTime(Math.max(0.0001, flakTarget), now, 0.07);
  }

  private getUiNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.uiNoiseBuffer || this.uiNoiseBuffer.sampleRate !== ctx.sampleRate) {
      this.uiNoiseBuffer = this.createWhiteNoiseBuffer(ctx, 0.04);
    }
    return this.uiNoiseBuffer;
  }

  /**
   * Plays a crisp default click only if another UI sound didn't just trigger
   * during the same DOM click event bubble.
   */
  playUiClickAuto() {
    if (performance.now() - this.lastUiSoundMs < 55) return;
    this.playUiClick('tap');
  }

  /**
   * Soft, warm, silky UI interaction tones (gentle marimba/droplet feel, zero harsh high-frequency buzz).
   */
  playUiClick(variant: 'tap' | 'toggle' | 'tab' | 'back' | 'confirm' = 'tap') {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;
    const jitter = 0.985 + Math.random() * 0.03;

    // 1. Soft rounded cushion body (low-pitched warm sine with gentle attack, no metallic buzz)
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime((variant === 'back' ? 195 : 225) * jitter, now);
    body.frequency.exponentialRampToValueAtTime((variant === 'back' ? 120 : 145) * jitter, now + 0.042);
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.036, now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.055);
    body.connect(bodyGain);
    bodyGain.connect(dry);
    body.start(now);
    body.stop(now + 0.06);

    const playTone = (
      freqStart: number,
      freqEnd: number,
      delaySec: number,
      durationSec: number,
      peakGain: number,
      wetAmount = 0.22,
    ) => {
      const t = now + delaySec;
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmGain = ctx.createGain();
      const wetTap = ctx.createGain();

      osc.type = 'sine';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(freqStart * jitter, t);
      if (Math.abs(freqEnd - freqStart) > 1) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd * jitter, t + durationSec * 0.72);
      }

      // Very gentle warm octave halo
      harm.frequency.setValueAtTime(freqStart * 2 * jitter, t);
      harmGain.gain.value = 0.14;

      // Soft 7ms fade-in prevents any sharp transient click
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peakGain, t + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + durationSec);

      wetTap.gain.value = wetAmount;

      osc.connect(gain);
      harm.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(dry);
      gain.connect(wetTap);
      wetTap.connect(wet);

      osc.start(t);
      harm.start(t);
      osc.stop(t + durationSec + 0.015);
      harm.stop(t + durationSec + 0.015);
    };

    // 2. Variant musical character
    if (variant === 'confirm') {
      // Gentle, uplifting two-note marimba chime (C5 -> G5)
      playTone(523.25, 523.25, 0, 0.085, 0.04, 0.26);
      playTone(783.99, 783.99, 0.036, 0.125, 0.044, 0.3);
    } else if (variant === 'toggle') {
      // Delicate two-step felt switch bloom
      playTone(466.16, 493.88, 0, 0.055, 0.032, 0.18);
      playTone(698.46, 698.46, 0.024, 0.075, 0.028, 0.22);
    } else if (variant === 'tab') {
      // Smooth warm kalimba tab glide
      playTone(587.33, 659.25, 0, 0.072, 0.035, 0.22);
    } else if (variant === 'back') {
      // Calm gentle descending wood tap
      playTone(440.0, 329.63, 0, 0.078, 0.033, 0.18);
    } else {
      // Soft silky water-drop tap
      playTone(510, 560, 0, 0.062, 0.033, 0.2);
    }
  }

  playPlaceLauncher() {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const now = ctx.currentTime;

    // Hydraulic stabilizer deployment thud + steel locking pin clack
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(125, now);
    thud.frequency.exponentialRampToValueAtTime(44, now + 0.11);
    thudGain.gain.setValueAtTime(0.22, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thud.connect(thudGain);
    thudGain.connect(dry);
    thud.start(now);
    thud.stop(now + 0.14);

    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = this.createWhiteNoiseBuffer(ctx, 0.04);
    const cf = ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.value = 2300;
    cf.Q.value = 1.9;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now + 0.028);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    clickSrc.connect(cf);
    cf.connect(cg);
    cg.connect(dry);
    clickSrc.start(now + 0.025);
  }

  playSelectLauncher() {
    this.playUiClick('confirm');
  }

  playBlocked() {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const now = ctx.currentTime;

    // Gentle muted soft wooden double tap (calm unavailable feedback)
    for (const dt of [0, 0.08]) {
      const thud = ctx.createOscillator();
      const gain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(dt === 0 ? 185 : 148, now + dt);
      thud.frequency.exponentialRampToValueAtTime(98, now + dt + 0.06);
      gain.gain.setValueAtTime(0.0001, now + dt);
      gain.gain.linearRampToValueAtTime(0.045, now + dt + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + dt + 0.072);
      thud.connect(gain);
      gain.connect(dry);
      thud.start(now + dt);
      thud.stop(now + dt + 0.08);
    }
  }

  playLaunch(profile: FlightProfile) {
    const isDrone = profile === 'prop-drone' || profile === 'jet-drone';
    const volScale = isDrone ? this.droneVolume : this.missileVolume;
    if (volScale <= 0.005) return;

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    if (profile === 'prop-drone') {
      // Catapult rail snap
      const snap = ctx.createBufferSource();
      snap.buffer = this.createPinkNoiseBuffer(ctx, 0.08);
      const sf = ctx.createBiquadFilter();
      sf.type = 'bandpass';
      sf.frequency.value = 1100;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.24 * volScale, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      snap.connect(sf);
      sf.connect(sg);
      sg.connect(dry);
      snap.start(now);

      // Authentic Shahed two-stroke piston buzz with flutter LFO + propeller air chop
      const buzz = ctx.createOscillator();
      const subBuzz = ctx.createOscillator();
      buzz.type = 'sawtooth';
      subBuzz.type = 'triangle';
      buzz.frequency.setValueAtTime(64, now);
      buzz.frequency.exponentialRampToValueAtTime(98, now + 0.35);
      buzz.frequency.linearRampToValueAtTime(86, now + 1.05);
      subBuzz.frequency.setValueAtTime(128, now);
      subBuzz.frequency.exponentialRampToValueAtTime(196, now + 0.35);
      subBuzz.frequency.linearRampToValueAtTime(172, now + 1.05);

      // Flutter LFO for realistic moped cylinder chug
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 24;
      lfoGain.gain.value = 0.04 * volScale;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      lp.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.setValueAtTime(0.001, now);
      engineGain.gain.linearRampToValueAtTime(0.12 * volScale, now + 0.12);
      engineGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

      lfo.connect(lfoGain);
      lfoGain.connect(engineGain.gain);
      buzz.connect(lp);
      subBuzz.connect(lp);
      lp.connect(engineGain);
      engineGain.connect(dry);
      engineGain.connect(wet);

      lfo.start(now);
      buzz.start(now);
      subBuzz.start(now);
      lfo.stop(now + 1.18);
      buzz.stop(now + 1.18);
      subBuzz.stop(now + 1.18);
      return;
    }

    if (profile === 'airstrike') {
      // Tactical strike jet flyover spool-up with twin afterburner roar
      const dur = 1.45;
      const jetSrc = ctx.createBufferSource();
      jetSrc.buffer = this.createPinkNoiseBuffer(ctx, dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1380, now + 0.45);
      bp.frequency.exponentialRampToValueAtTime(340, now + dur);
      bp.Q.value = 0.7;

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.getSaturationCurve();

      const jetGain = ctx.createGain();
      jetGain.gain.setValueAtTime(0.01, now);
      jetGain.gain.linearRampToValueAtTime(0.32 * volScale, now + 0.28);
      jetGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      jetSrc.connect(bp);
      bp.connect(shaper);
      shaper.connect(jetGain);
      jetGain.connect(dry);
      jetGain.connect(wet);
      jetSrc.start(now);
      return;
    }

    if (profile === 'kab') {
      // Aerodynamic glide bomb release whistle + rushing air
      const dur = 0.85;
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = this.createPinkNoiseBuffer(ctx, dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(380, now + dur);
      bp.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18 * volScale, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      airSrc.connect(bp);
      bp.connect(gain);
      gain.connect(dry);
      gain.connect(wet);
      airSrc.start(now);
      return;
    }

    // Missile / Jet launch: cold-launch canister thump + turbulent rocket exhaust plume
    const dur = profile === 'ballistic' ? 1.35 : 0.95;

    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115, now);
    thump.frequency.exponentialRampToValueAtTime(30, now + 0.24);
    thumpGain.gain.setValueAtTime(0.32 * volScale, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thump.connect(thumpGain);
    thumpGain.connect(dry);
    thumpGain.connect(wet);
    thump.start(now);
    thump.stop(now + 0.28);

    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = this.createPinkNoiseBuffer(ctx, dur);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(profile === 'ballistic' ? 540 : 880, now);
    bp.frequency.exponentialRampToValueAtTime(190, now + dur);
    bp.Q.value = 0.75;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();

    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.01, now);
    roarGain.gain.linearRampToValueAtTime(
      (profile === 'ballistic' ? 0.36 : 0.26) * volScale,
      now + 0.05,
    );
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    roarSrc.connect(bp);
    bp.connect(shaper);
    shaper.connect(roarGain);
    roarGain.connect(dry);
    roarGain.connect(wet);
    roarSrc.start(now);
  }

  playBombDrop() {
    if (this.missileVolume <= 0.005) return;
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.34);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065 * this.missileVolume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playSamLaunch(isGun: boolean, isSmallBullet = false) {
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;
    const vol = Math.max(0.2, this.missileVolume);

    if (isGun && isSmallBullet) {
      // Single 12.7mm DShK / M2 Browning shot per projectile: crisp supersonic crack + bolt punch
      const crack = ctx.createBufferSource();
      crack.buffer = this.createWhiteNoiseBuffer(ctx, 0.055);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2150 + Math.random() * 260, now);
      bp.frequency.exponentialRampToValueAtTime(480, now + 0.05);
      bp.Q.value = 0.82;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.19 * vol, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
      crack.connect(bp);
      bp.connect(sg);
      sg.connect(dry);
      sg.connect(wet);
      crack.start(now);

      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(178 + Math.random() * 18, now);
      thump.frequency.exponentialRampToValueAtTime(58, now + 0.038);
      tg.gain.setValueAtTime(0.13 * vol, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      thump.connect(tg);
      tg.connect(dry);
      thump.start(now);
      thump.stop(now + 0.046);
      return;
    }

    if (isGun) {
      // Realistic Gepard twin-35mm KDA autocannon salvo: deep chesty muzzle bark + supersonic whip
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.072;
        const blast = ctx.createBufferSource();
        blast.buffer = this.createPinkNoiseBuffer(ctx, 0.11);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1180, t);
        bp.frequency.exponentialRampToValueAtTime(210, t + 0.1);
        bp.Q.value = 0.72;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.28 * vol, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
        blast.connect(bp);
        bp.connect(sg);
        sg.connect(dry);
        sg.connect(wet);
        blast.start(t);

        const punch = ctx.createOscillator();
        const pg = ctx.createGain();
        punch.type = 'sine';
        punch.frequency.setValueAtTime(145, t);
        punch.frequency.exponentialRampToValueAtTime(38, t + 0.068);
        pg.gain.setValueAtTime(0.26 * vol, t);
        pg.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
        punch.connect(pg);
        pg.connect(dry);
        pg.connect(wet);
        punch.start(t);
        punch.stop(t + 0.078);
      }
      return;
    }

    // Realistic SAM launch: pressurized gas-generator canister pop -> solid-fuel rocket ignition roar
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(102, now);
    pop.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    popGain.gain.setValueAtTime(0.32 * vol, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    pop.connect(popGain);
    popGain.connect(dry);
    popGain.connect(wet);
    pop.start(now);
    pop.stop(now + 0.21);

    const ignStart = now + 0.032;
    const ignDur = 0.78;
    const rocketNoise = ctx.createBufferSource();
    rocketNoise.buffer = this.createPinkNoiseBuffer(ctx, ignDur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1750, ignStart);
    bp.frequency.exponentialRampToValueAtTime(360, ignStart + ignDur);
    bp.Q.value = 0.65;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();

    const rocketGain = ctx.createGain();
    rocketGain.gain.setValueAtTime(0.005, ignStart);
    rocketGain.gain.linearRampToValueAtTime(0.34 * vol, ignStart + 0.035);
    rocketGain.gain.exponentialRampToValueAtTime(0.001, ignStart + ignDur);

    rocketNoise.connect(bp);
    bp.connect(shaper);
    shaper.connect(rocketGain);
    rocketGain.connect(dry);
    rocketGain.connect(wet);
    rocketNoise.start(ignStart);

    // Throaty low-end booster combustion rumble
    const subNoise = ctx.createBufferSource();
    subNoise.buffer = this.createBrownNoiseBuffer(ctx, 0.7);
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(340, ignStart);
    subLp.frequency.exponentialRampToValueAtTime(110, ignStart + 0.68);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.01, ignStart);
    subGain.gain.linearRampToValueAtTime(0.28 * vol, ignStart + 0.04);
    subGain.gain.exponentialRampToValueAtTime(0.001, ignStart + 0.7);
    subNoise.connect(subLp);
    subLp.connect(subGain);
    subGain.connect(dry);
    subGain.connect(wet);
    subNoise.start(ignStart);
  }

  playAirIntercept(isDrone = false, isGun = false) {
    const volScale = isDrone ? this.droneVolume : this.missileVolume;
    if (volScale <= 0.005) return;

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;

    const nowMs = performance.now();
    if (this.explosionAudioBuffer) {
      if (nowMs - this.lastAirExplosionPlayedMs >= (isGun ? 210 : 90)) {
        this.lastAirExplosionPlayedMs = nowMs;
        const gainVal = Math.min(0.75, (isGun ? 0.34 : 0.56) * volScale);
        const rate = (isGun ? 1.22 : 1.1) + (Math.random() - 0.5) * 0.08;
        this.playExplosionSample(ctx, dry, wet, gainVal, rate, 0.24);
      }
      return;
    }

    const now = ctx.currentTime;
    const power = isDrone ? 0.86 : 1.02;
    const dur = 2.0 + power * 0.85;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();
    shaper.oversample = '2x';
    shaper.connect(dry);
    shaper.connect(wet);

    // 1. Instantaneous supersonic shock-front crack (mirrors impact explosion crack)
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.createWhiteNoiseBuffer(ctx, 0.14);
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(isGun ? 2750 : 2550, now);
    crackFilter.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    crackFilter.Q.value = 0.62;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(Math.min(0.6, 0.45 * power) * volScale, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(shaper);
    crackSrc.start(now);

    // 2. Real-life sub-bass blast pressure drop (78Hz -> 17Hz) matching target impact
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isDrone ? 82 : 76, now);
    subOsc.frequency.exponentialRampToValueAtTime(17, now + 0.66);
    subGain.gain.setValueAtTime(Math.min(0.82, 0.6 * power) * volScale, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    subOsc.connect(subGain);
    subGain.connect(shaper);
    subOsc.start(now);
    subOsc.stop(now + 0.74);

    // 3. Heavy broadband high-explosive warhead detonation body
    const blastSrc = ctx.createBufferSource();
    blastSrc.buffer = this.createBrownNoiseBuffer(ctx, dur);
    const blastFilter = ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime(2050, now);
    blastFilter.frequency.exponentialRampToValueAtTime(84, now + dur * 0.78);
    blastFilter.Q.value = 0.65;

    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.04 * volScale, now);
    blastGain.gain.linearRampToValueAtTime(Math.min(0.78, 0.54 * power) * volScale, now + 0.015);
    blastGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    blastSrc.connect(blastFilter);
    blastFilter.connect(blastGain);
    blastGain.connect(shaper);
    blastSrc.start(now);

    // 4. Rolling horizon thunder & urban valley echo tail
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.createPinkNoiseBuffer(ctx, dur * 1.32);
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(620, now + 0.06);
    rumbleFilter.frequency.exponentialRampToValueAtTime(72, now + dur * 1.25);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, now);
    rumbleGain.gain.linearRampToValueAtTime(0.3 * power * volScale, now + 0.13);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 1.3);

    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(wet);
    rumbleGain.connect(dry);
    rumbleSrc.start(now + 0.03);

    // 5. Shrapnel & falling debris echoes
    for (const [delay, freq] of [
      [0.19, 1020],
      [0.42, 740],
      [0.68, 520],
    ] as const) {
      const debSrc = ctx.createBufferSource();
      debSrc.buffer = this.createPinkNoiseBuffer(ctx, 0.26);
      const debFilter = ctx.createBiquadFilter();
      debFilter.type = 'bandpass';
      debFilter.frequency.setValueAtTime(freq, now + delay);
      debFilter.frequency.exponentialRampToValueAtTime(195, now + delay + 0.24);
      debFilter.Q.value = 1.05;
      const debGain = ctx.createGain();
      debGain.gain.setValueAtTime(0.001, now + delay);
      debGain.gain.linearRampToValueAtTime(0.1 * Math.min(1.3, power) * volScale, now + delay + 0.02);
      debGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.25);
      debSrc.connect(debFilter);
      debFilter.connect(debGain);
      debGain.connect(wet);
      debSrc.start(now + delay);
    }
  }

  playExplosion(power = 1, isDrone = false) {
    const volScale = isDrone ? this.droneVolume : this.missileVolume;
    if (volScale <= 0.005) return;

    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;

    const nowMs = performance.now();
    if (this.explosionAudioBuffer) {
      if (nowMs - this.lastExplosionPlayedMs < 38) return;
      this.lastExplosionPlayedMs = nowMs;
      const baseRate = power > 1.3 ? 0.92 : power < 0.7 ? 1.07 : 1.0;
      const rate = baseRate * (0.96 + Math.random() * 0.08);
      const gainVal = Math.min(1.15, (0.68 + power * 0.24) * volScale);
      this.playExplosionSample(ctx, dry, wet, gainVal, rate, 0.2);
      return;
    }

    const now = ctx.currentTime;
    const dur = 2.25 + power * 0.95;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.getSaturationCurve();
    shaper.oversample = '2x';
    shaper.connect(dry);
    shaper.connect(wet);

    // 1. Instantaneous supersonic shock-front crack (0..100ms)
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.createWhiteNoiseBuffer(ctx, 0.14);
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(2600, now);
    crackFilter.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    crackFilter.Q.value = 0.6;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(Math.min(0.62, 0.46 * power) * volScale, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(shaper);
    crackSrc.start(now);

    // 2. Real-life seismic sub-bass blast pressure drop (78Hz -> 16Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(78, now);
    subOsc.frequency.exponentialRampToValueAtTime(16, now + 0.72);
    subGain.gain.setValueAtTime(Math.min(0.86, 0.64 * power) * volScale, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    subOsc.connect(subGain);
    subGain.connect(shaper);
    subOsc.start(now);
    subOsc.stop(now + 0.8);

    // 3. Heavy broadband high-explosive detonation body (layered brown + pink roar)
    const blastSrc = ctx.createBufferSource();
    blastSrc.buffer = this.createBrownNoiseBuffer(ctx, dur);
    const blastFilter = ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime(2150, now);
    blastFilter.frequency.exponentialRampToValueAtTime(78, now + dur * 0.78);
    blastFilter.Q.value = 0.65;

    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.04 * volScale, now);
    blastGain.gain.linearRampToValueAtTime(Math.min(0.82, 0.58 * power) * volScale, now + 0.015);
    blastGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    blastSrc.connect(blastFilter);
    blastFilter.connect(blastGain);
    blastGain.connect(shaper);
    blastSrc.start(now);

    // 4. Rolling horizon thunder & urban valley echo tail
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.createPinkNoiseBuffer(ctx, dur * 1.4);
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(640, now + 0.06);
    rumbleFilter.frequency.exponentialRampToValueAtTime(68, now + dur * 1.3);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, now);
    rumbleGain.gain.linearRampToValueAtTime(0.32 * power * volScale, now + 0.14);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 1.38);

    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(wet);
    rumbleGain.connect(dry);
    rumbleSrc.start(now + 0.03);

    // 5. Realistic falling soil, masonry & shrapnel crackle echoes
    for (const [delay, freq] of [
      [0.21, 980],
      [0.44, 720],
      [0.72, 540],
    ] as const) {
      const debSrc = ctx.createBufferSource();
      debSrc.buffer = this.createPinkNoiseBuffer(ctx, 0.28);
      const debFilter = ctx.createBiquadFilter();
      debFilter.type = 'bandpass';
      debFilter.frequency.setValueAtTime(freq, now + delay);
      debFilter.frequency.exponentialRampToValueAtTime(190, now + delay + 0.25);
      debFilter.Q.value = 1.1;
      const debGain = ctx.createGain();
      debGain.gain.setValueAtTime(0.001, now + delay);
      debGain.gain.linearRampToValueAtTime(0.11 * Math.min(1.4, power) * volScale, now + delay + 0.022);
      debGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.26);
      debSrc.connect(debFilter);
      debFilter.connect(debGain);
      debGain.connect(wet);
      debSrc.start(now + delay);
    }
  }

  /**
   * Festive party-popper confetti cannon + sparkling celesta fanfare
   * played when uncovering the secret "Герань-5" holiday gift.
   */
  playConfettiCelebration() {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    // 1. Party popper compressed air pop ("хлопушка")
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(195, now);
    popOsc.frequency.exponentialRampToValueAtTime(54, now + 0.085);
    popGain.gain.setValueAtTime(0.3, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    popOsc.connect(popGain);
    popGain.connect(dry);
    popGain.connect(wet);
    popOsc.start(now);
    popOsc.stop(now + 0.1);

    // 2. Crisp paper burst & fluttering confetti tail
    const snapSrc = ctx.createBufferSource();
    snapSrc.buffer = this.createWhiteNoiseBuffer(ctx, 0.38);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2200, now);
    snapFilter.frequency.exponentialRampToValueAtTime(4800, now + 0.14);
    snapFilter.Q.value = 0.85;
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.24, now);
    snapGain.gain.exponentialRampToValueAtTime(0.06, now + 0.075);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    snapSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(dry);
    snapGain.connect(wet);
    snapSrc.start(now);

    // 3. Secondary popper echo + celebratory upward sparkle arpeggio (C5 - E5 - G5 - B5 - C6 - E6)
    const arpeggio = [
      { freq: 523.25, dt: 0.03, dur: 0.34, vol: 0.13 },
      { freq: 659.25, dt: 0.09, dur: 0.34, vol: 0.135 },
      { freq: 783.99, dt: 0.15, dur: 0.38, vol: 0.14 },
      { freq: 987.77, dt: 0.21, dur: 0.42, vol: 0.13 },
      { freq: 1046.5, dt: 0.27, dur: 0.62, vol: 0.16 },
      { freq: 1318.51, dt: 0.34, dur: 0.72, vol: 0.125 },
    ];

    for (const n of arpeggio) {
      const t = now + n.dt;
      const bell = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const overGain = ctx.createGain();

      bell.type = 'sine';
      bell.frequency.setValueAtTime(n.freq, t);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(n.freq * 2, t);
      overGain.gain.value = 0.22;

      noteGain.gain.setValueAtTime(0.001, t);
      noteGain.gain.linearRampToValueAtTime(n.vol, t + 0.009);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, t + n.dur);

      const wetTap = ctx.createGain();
      wetTap.gain.value = 0.45;

      bell.connect(noteGain);
      overtone.connect(overGain);
      overGain.connect(noteGain);
      noteGain.connect(dry);
      noteGain.connect(wetTap);
      wetTap.connect(wet);

      bell.start(t);
      overtone.start(t);
      bell.stop(t + n.dur + 0.03);
      overtone.stop(t + n.dur + 0.03);
    }

    // 4. Shimmering golden dust sprinkles
    for (let i = 0; i < 6; i += 1) {
      const t = now + 0.18 + i * 0.055;
      const glitz = ctx.createOscillator();
      const gg = ctx.createGain();
      glitz.type = 'sine';
      glitz.frequency.setValueAtTime(2200 + i * 290 + Math.random() * 140, t);
      gg.gain.setValueAtTime(0.001, t);
      gg.gain.linearRampToValueAtTime(0.035, t + 0.005);
      gg.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
      glitz.connect(gg);
      gg.connect(wet);
      glitz.start(t);
      glitz.stop(t + 0.18);
    }
  }

  /**
   * Playful gift-ribbon pop, sleigh-bell jingle, and cozy winter music-box melody
   * when opening a winter holiday greeting postcard gift crate.
   */
  playWinterPostcardSound(theme: 'st_nicholas' | 'new_year' | 'winter_christmas' = 'new_year') {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    // 1. Crisp gift-box pop + confetti flutter burst
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(220, now);
    popOsc.frequency.exponentialRampToValueAtTime(64, now + 0.08);
    popGain.gain.setValueAtTime(0.24, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    popOsc.connect(popGain);
    popGain.connect(dry);
    popGain.connect(wet);
    popOsc.start(now);
    popOsc.stop(now + 0.095);

    const snapSrc = ctx.createBufferSource();
    snapSrc.buffer = this.createWhiteNoiseBuffer(ctx, 0.3);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2000, now);
    snapFilter.frequency.exponentialRampToValueAtTime(5200, now + 0.12);
    snapFilter.Q.value = 0.9;
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.19, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    snapSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(dry);
    snapGain.connect(wet);
    snapSrc.start(now);

    // 2. Sleigh bells triple shimmer
    [0.02, 0.09, 0.16].forEach((offset, idx) => {
      const t = now + offset;
      const bellSrc = ctx.createOscillator();
      const bellMod = ctx.createOscillator();
      const bg = ctx.createGain();
      bellSrc.type = 'sine';
      bellSrc.frequency.setValueAtTime(4650 + idx * 340, t);
      bellMod.type = 'sine';
      bellMod.frequency.setValueAtTime(5180 + idx * 290, t);
      bg.gain.setValueAtTime(0.001, t);
      bg.gain.linearRampToValueAtTime(0.028, t + 0.006);
      bg.gain.exponentialRampToValueAtTime(0.0005, t + 0.14);
      bellSrc.connect(bg);
      bellMod.connect(bg);
      bg.connect(wet);
      bellSrc.start(t);
      bellMod.start(t);
      bellSrc.stop(t + 0.16);
      bellMod.stop(t + 0.16);
    });

    // 3. Recognizable festive music-box motif per postcard theme
    const melody: Array<{ freq: number; dt: number; dur: number; vol: number }> =
      theme === 'st_nicholas'
        ? [
            // Shchedryk / Carol of the Bells warm chime motif (G5-F#5-G5-E5 · G5-B5)
            { freq: 783.99, dt: 0.06, dur: 0.28, vol: 0.12 },
            { freq: 739.99, dt: 0.18, dur: 0.2, vol: 0.105 },
            { freq: 783.99, dt: 0.28, dur: 0.22, vol: 0.115 },
            { freq: 659.25, dt: 0.39, dur: 0.38, vol: 0.125 },
            { freq: 783.99, dt: 0.56, dur: 0.26, vol: 0.12 },
            { freq: 987.77, dt: 0.7, dur: 0.65, vol: 0.14 },
          ]
        : theme === 'winter_christmas'
          ? [
              // We Wish You a Merry Christmas sparkle motif (D5-G5-G5-A5-G5-F#5-E5)
              { freq: 587.33, dt: 0.06, dur: 0.24, vol: 0.115 },
              { freq: 783.99, dt: 0.18, dur: 0.26, vol: 0.125 },
              { freq: 783.99, dt: 0.32, dur: 0.2, vol: 0.115 },
              { freq: 880.0, dt: 0.42, dur: 0.2, vol: 0.125 },
              { freq: 783.99, dt: 0.52, dur: 0.2, vol: 0.115 },
              { freq: 739.99, dt: 0.62, dur: 0.22, vol: 0.11 },
              { freq: 659.25, dt: 0.73, dur: 0.65, vol: 0.135 },
            ]
          : [
              // Jingle Bells New Year motif (E5-E5-E5 · E5-G5-C5-D5-E5)
              { freq: 659.25, dt: 0.05, dur: 0.22, vol: 0.12 },
              { freq: 659.25, dt: 0.17, dur: 0.22, vol: 0.12 },
              { freq: 659.25, dt: 0.29, dur: 0.32, vol: 0.13 },
              { freq: 783.99, dt: 0.46, dur: 0.24, vol: 0.135 },
              { freq: 523.25, dt: 0.59, dur: 0.24, vol: 0.125 },
              { freq: 587.33, dt: 0.71, dur: 0.22, vol: 0.12 },
              { freq: 659.25, dt: 0.83, dur: 0.68, vol: 0.145 },
            ];

    for (const n of melody) {
      const t = now + n.dt;
      const tone = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();
      const wetTap = ctx.createGain();

      tone.type = 'sine';
      tone.frequency.setValueAtTime(n.freq, t);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(n.freq * 2, t);
      overGain.gain.value = 0.2;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(n.vol, t + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0007, t + n.dur);

      wetTap.gain.value = 0.48;
      tone.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(dry);
      gain.connect(wetTap);
      wetTap.connect(wet);

      tone.start(t);
      overtone.start(t);
      tone.stop(t + n.dur + 0.03);
      overtone.stop(t + n.dur + 0.03);
    }
  }

  /**
   * Plays a crisp musical glockenspiel & sleigh-bell note when tapping
   * a bulb on the interactive Christmas menu garland.
   */
  playHolidayBulbChime(noteIdx = 0) {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    // Bright C-major / Jingle Bells holiday scale
    const scale = [
      659.25, // E5
      659.25, // E5
      659.25, // E5
      783.99, // G5
      523.25, // C5
      587.33, // D5
      659.25, // E5
      698.46, // F5
      880.0, // A5
      1046.5, // C6
    ];
    const hz = scale[Math.abs(Math.floor(noteIdx)) % scale.length];

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const ng = ctx.createGain();
    const og = ctx.createGain();
    const wetTap = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(hz * 2, now);
    og.gain.value = 0.24;

    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.14, now + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0006, now + 0.48);

    wetTap.gain.value = 0.45;
    osc.connect(ng);
    overtone.connect(og);
    og.connect(ng);
    ng.connect(dry);
    ng.connect(wetTap);
    wetTap.connect(wet);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.52);
    overtone.stop(now + 0.52);

    // Subtle metallic sleigh bell tick
    const jingle = ctx.createOscillator();
    const jg = ctx.createGain();
    jingle.type = 'sine';
    jingle.frequency.setValueAtTime(4800 + (noteIdx % 4) * 280, now);
    jg.gain.setValueAtTime(0.015, now);
    jg.gain.exponentialRampToValueAtTime(0.0004, now + 0.09);
    jingle.connect(jg);
    jg.connect(wet);
    jingle.start(now);
    jingle.stop(now + 0.1);
  }

  /**
   * Joyful sleigh-bell arpeggio played when clicking Santa's flying sleigh.
   */
  playSantaSleighChime() {
    this.lastUiSoundMs = performance.now();
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((hz, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const ng = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.11, t + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.0006, t + 0.45);
      osc.connect(ng);
      ng.connect(dry);
      ng.connect(wet);
      osc.start(t);
      osc.stop(t + 0.48);
    });

    // Double sleigh-bell shake
    for (const dt of [0, 0.13]) {
      const t = now + dt;
      const bellNoise = ctx.createBufferSource();
      bellNoise.buffer = this.getUiNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6400;
      bp.Q.value = 2.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.045, t + 0.008);
      sg.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
      bellNoise.connect(bp);
      bp.connect(sg);
      sg.connect(dry);
      sg.connect(wet);
      bellNoise.start(t, 0, 0.13);
    }
  }

  /**
   * Starts or stops the cozy festive New Year music-box & sleigh-bell melody loop
   * while the player is on the main menu screen.
   */
  setMenuMusicPlaying(playing: boolean) {
    this.menuMusicDesired = playing;
    if (!playing || this.muted) {
      this.fadeOutMenuMusic();
      return;
    }
    this.startMenuMusicLoop();
  }

  private stopMenuMusicImmediate() {
    if (this.menuMusicTimerId !== null) {
      window.clearInterval(this.menuMusicTimerId);
      this.menuMusicTimerId = null;
    }
    if (this.menuMusicStopTimeout !== null) {
      window.clearTimeout(this.menuMusicStopTimeout);
      this.menuMusicStopTimeout = null;
    }
    if (this.menuMusicBus) {
      try {
        this.menuMusicBus.disconnect();
      } catch {
        // ignore
      }
      this.menuMusicBus = null;
    }
  }

  private fadeOutMenuMusic() {
    if (this.menuMusicTimerId !== null) {
      window.clearInterval(this.menuMusicTimerId);
      this.menuMusicTimerId = null;
    }
    const bus = this.menuMusicBus;
    this.menuMusicBus = null;
    if (bus && this.ctx) {
      const now = this.ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      if (this.menuMusicStopTimeout !== null) {
        window.clearTimeout(this.menuMusicStopTimeout);
      }
      this.menuMusicStopTimeout = window.setTimeout(() => {
        this.menuMusicStopTimeout = null;
        try {
          bus.disconnect();
        } catch {
          // ignore
        }
      }, 420);
    }
  }

  private startMenuMusicLoop() {
    if (!this.menuMusicDesired || this.muted) return;
    const g = this.ensureGraph();
    if (!g) return;
    const { ctx, dry } = g;
    const wet = this.reverbNode!;

    if ((ctx.state as string) !== 'running') {
      void ctx
        .resume()
        .then(() => {
          if (
            this.menuMusicDesired &&
            !this.muted &&
            (ctx.state as string) === 'running' &&
            this.menuMusicTimerId === null
          ) {
            this.startMenuMusicLoop();
          }
        })
        .catch(() => {
          // Mobile browsers will unlock via global touchend/pointerup/click hooks
        });
      if ((ctx.state as string) !== 'running') return;
    }

    if (this.menuMusicStopTimeout !== null) {
      window.clearTimeout(this.menuMusicStopTimeout);
      this.menuMusicStopTimeout = null;
    }

    if (!this.menuMusicBus) {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.001, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.65);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5400;

      const dryTap = ctx.createGain();
      dryTap.gain.value = 0.65;
      const wetTap = ctx.createGain();
      wetTap.gain.value = 0.42;

      bus.connect(lp);
      lp.connect(dryTap);
      lp.connect(wetTap);
      dryTap.connect(dry);
      wetTap.connect(wet);
      this.menuMusicBus = bus;
    }

    if (this.menuMusicTimerId !== null) return;

    this.menuMusicStepIdx = 0;
    this.menuMusicNextNoteTime = ctx.currentTime + 0.08;

    const BEAT = 0.32; // ~94 BPM cozy winter pace
    // Full 16-bar New Year "Jingle Bells" arrangement: [leadHz, bassHz | 0, beats, sleighBell]
    const song: ReadonlyArray<readonly [number, number, number, boolean]> = [
      // Bar 1-2: Jin-gle bells, jin-gle bells
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 196.0, 2.0, true],
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 196.0, 2.0, true],
      // Bar 3-4: Jin-gle all the way
      [659.25, 130.81, 1.0, false],
      [783.99, 0, 1.0, true],
      [523.25, 164.81, 1.5, false],
      [587.33, 0, 0.5, true],
      [659.25, 196.0, 3.5, true],
      [0, 0, 0.5, false],
      // Bar 5-6: Oh what fun it is to ride
      [698.46, 174.61, 1.0, false],
      [698.46, 0, 1.0, true],
      [698.46, 130.81, 1.5, false],
      [698.46, 0, 0.5, true],
      [698.46, 174.61, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 0.5, true],
      [659.25, 0, 0.5, false],
      // Bar 7-8: In a one-horse o-pen sleigh!
      [659.25, 146.83, 1.0, false],
      [587.33, 0, 1.0, true],
      [587.33, 196.0, 1.0, false],
      [659.25, 0, 1.0, true],
      [587.33, 146.83, 2.0, false],
      [783.99, 196.0, 2.0, true],
      // Bar 9-10: Jin-gle bells, jin-gle bells
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 196.0, 2.0, true],
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 196.0, 2.0, true],
      // Bar 11-12: Jin-gle all the way
      [659.25, 130.81, 1.0, false],
      [783.99, 0, 1.0, true],
      [523.25, 164.81, 1.5, false],
      [587.33, 0, 0.5, true],
      [659.25, 196.0, 3.5, true],
      [0, 0, 0.5, false],
      // Bar 13-14: Oh what fun it is to ride
      [698.46, 174.61, 1.0, false],
      [698.46, 0, 1.0, true],
      [698.46, 130.81, 1.5, false],
      [698.46, 0, 0.5, true],
      [698.46, 174.61, 1.0, false],
      [659.25, 0, 1.0, true],
      [659.25, 130.81, 1.0, false],
      [659.25, 0, 0.5, true],
      [659.25, 0, 0.5, false],
      // Bar 15-16: In a one-horse o-pen sleigh!
      [783.99, 196.0, 1.0, false],
      [783.99, 0, 1.0, true],
      [698.46, 146.83, 1.0, false],
      [587.33, 0, 1.0, true],
      [523.25, 130.81, 3.5, true],
      [0, 0, 1.0, false],
    ];

    const scheduleStep = (time: number, leadHz: number, bassHz: number, beats: number, sleigh: boolean) => {
      const bus = this.menuMusicBus;
      if (!bus) return;
      const dur = beats * BEAT;

      // Celesta / music-box bell lead
      if (leadHz > 0) {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const tine = ctx.createOscillator();
        const ng = ctx.createGain();
        const hg = ctx.createGain();
        const tg = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(leadHz, time);

        harmonic.type = 'sine';
        harmonic.frequency.setValueAtTime(leadHz * 2, time);
        hg.gain.value = 0.22;

        tine.type = 'sine';
        tine.frequency.setValueAtTime(leadHz * 3, time);
        tg.gain.setValueAtTime(0.08, time);
        tg.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

        ng.gain.setValueAtTime(0.0005, time);
        ng.gain.linearRampToValueAtTime(0.068, time + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.0006, time + Math.min(dur * 1.15, 1.05));

        osc.connect(ng);
        harmonic.connect(hg);
        hg.connect(ng);
        tine.connect(tg);
        tg.connect(ng);
        ng.connect(bus);

        const stopAt = time + Math.min(dur * 1.2, 1.1) + 0.03;
        osc.start(time);
        harmonic.start(time);
        tine.start(time);
        osc.stop(stopAt);
        harmonic.stop(stopAt);
        tine.stop(time + 0.1);
      }

      // Cozy warm winter pad / bass
      if (bassHz > 0) {
        const bOsc = ctx.createOscillator();
        const bLp = ctx.createBiquadFilter();
        const bg = ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassHz, time);
        bLp.type = 'lowpass';
        bLp.frequency.value = 480;

        const bassDur = Math.max(0.42, dur * 1.35);
        bg.gain.setValueAtTime(0.0005, time);
        bg.gain.linearRampToValueAtTime(0.052, time + 0.028);
        bg.gain.exponentialRampToValueAtTime(0.0008, time + bassDur);

        bOsc.connect(bLp);
        bLp.connect(bg);
        bg.connect(bus);
        bOsc.start(time);
        bOsc.stop(time + bassDur + 0.04);
      }

      // Soft festive sleigh-bell shimmer
      if (sleigh) {
        const bellNoise = ctx.createBufferSource();
        bellNoise.buffer = this.getUiNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 6200;
        bp.Q.value = 2.4;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, time);
        sg.gain.linearRampToValueAtTime(0.024, time + 0.006);
        sg.gain.exponentialRampToValueAtTime(0.0006, time + 0.085);
        bellNoise.connect(bp);
        bp.connect(sg);
        sg.connect(bus);
        bellNoise.start(time, 0, 0.09);

        const jingle = ctx.createOscillator();
        const jg = ctx.createGain();
        jingle.type = 'sine';
        jingle.frequency.setValueAtTime(4950, time);
        jg.gain.setValueAtTime(0.008, time);
        jg.gain.exponentialRampToValueAtTime(0.0004, time + 0.075);
        jingle.connect(jg);
        jg.connect(bus);
        jingle.start(time);
        jingle.stop(time + 0.085);
      }
    };

    const pump = () => {
      if (!this.menuMusicDesired || this.muted || !this.menuMusicBus || !this.ctx) return;
      if ((this.ctx.state as string) !== 'running') return;
      if (this.menuMusicNextNoteTime < this.ctx.currentTime - 0.5) {
        this.menuMusicNextNoteTime = this.ctx.currentTime + 0.05;
      }
      const horizon = this.ctx.currentTime + 0.55;
      while (this.menuMusicNextNoteTime < horizon) {
        const [leadHz, bassHz, beats, sleigh] = song[this.menuMusicStepIdx];
        scheduleStep(this.menuMusicNextNoteTime, leadHz, bassHz, beats, sleigh);
        this.menuMusicNextNoteTime += beats * BEAT;
        this.menuMusicStepIdx = (this.menuMusicStepIdx + 1) % song.length;
      }
    };

    pump();
    this.menuMusicTimerId = window.setInterval(pump, 160);
  }
}

export const soundFx = new TacticalSoundEngine();
if (typeof window !== 'undefined') {
  void fetch(EXPLOSION_SFX_URL).catch(() => null);
}
