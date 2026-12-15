/**
 * 432Hz Alpha Waves Ambient Sound Engine & Procedural Nature Sound Synthesizer
 * Built with Web Audio API for 100% offline, studio-quality, seamless playback.
 */

import { r128LoudnessMeter, LoudnessMetrics, TargetLoudnessPreset } from './r128LoudnessMeter';
export { r128LoudnessMeter, type LoudnessMetrics, type TargetLoudnessPreset };

export interface NatureSoundState {
  id: string;
  name: string;
  category: 'nature' | 'musical' | 'sacred';
  icon: string;
  volume: number; // 0 to 1
  enabled: boolean;
  color: string;
  description: string;
}

export type BrainwaveMode = 'alpha_healing' | 'alpha_flow' | 'theta_meditation' | 'delta_sleep' | 'pure_432';

export type SanctuaryBowlTone = 'warm_tibetan' | 'deep_monastery' | 'crystal_temple';

export type MusicalModeStyle =
  | 'wave_adaptive'
  | 'sanctuary_ensemble'
  | 'ethereal_pads'
  | 'celestial_harp'
  | 'sanctuary_handpan'
  | 'warm_kalimba'
  | 'koshi_cello'
  | 'ocarina_lullaby'
  | 'pads_and_ocarina'
  | 'native_bass_flute'
  | 'pads_and_bass_flute'
  | 'huaca'
  | 'pads_and_huaca';

export type ResolvedMusicalVoice =
  | 'sanctuary_ensemble'
  | 'duo_harp_handpan'
  | 'duo_ocarina_flute'
  | 'duo_kalimba_koshi'
  | 'duo_harp_huaca'
  | 'duo_kalimba_handpan'
  | 'duo_ocarina_koshi'
  | 'ethereal_pads'
  | 'celestial_harp'
  | 'sanctuary_handpan'
  | 'warm_kalimba'
  | 'koshi_cello'
  | 'ocarina_lullaby'
  | 'pads_and_ocarina'
  | 'native_bass_flute'
  | 'pads_and_bass_flute'
  | 'huaca'
  | 'pads_and_huaca';

export interface ProceduralMusicStatus {
  style: MusicalModeStyle;
  activeVoice: ResolvedMusicalVoice;
  activeVoiceLabel: string;
  leftInstrument: string;
  rightInstrument: string;
  waveMode: BrainwaveMode;
  waveName: string;
  beatHz: number;
  motifName: string;
}

export interface BrainwaveConfig {
  name: string;
  beatHz: number; // binaural beat frequency
  description: string;
  targetState: string;
}

export const BRAINWAVE_MODES: Record<BrainwaveMode, BrainwaveConfig> = {
  alpha_healing: {
    name: 'Deep Relaxation',
    beatHz: 10.0,
    description: '10Hz Alpha Waves • Calming acoustic rhythm for stress release and mindful rest',
    targetState: 'Deep Peace & Relaxation',
  },
  alpha_flow: {
    name: 'Calm Flow State',
    beatHz: 8.5,
    description: '8.5Hz Low-Alpha promotes relaxed focus, meditative presence & mental clarity',
    targetState: 'Relaxed Alertness',
  },
  theta_meditation: {
    name: 'Theta Sanctuary',
    beatHz: 6.0,
    description: '6Hz Theta frequency opens deep subconscious peace, intuition & spiritual quietude',
    targetState: 'Transcendental Stillness',
  },
  delta_sleep: {
    name: 'Restorative Sleep',
    beatHz: 3.5,
    description: '3.5Hz Delta Waves for peaceful bedtime drifting & deep overnight slumber',
    targetState: 'Profound Slumber',
  },
  pure_432: {
    name: 'Pure Tone Resonance',
    beatHz: 0.0,
    description: 'Harmonic natural tuning without binaural brainwave modulation',
    targetState: 'Harmonic Acoustic Balance',
  },
};

export interface RecommendedBreathConfig {
  patternId: 'relax_478' | 'box_4444' | 'coherence_55' | 'refresh_426';
  patternName: string;
  ratio: string;
  focus: string;
  instruction: string;
}

export interface SolfeggioItem {
  freq: number;
  label: string;
  name: string;
  description: string;
  recommendedBreath: RecommendedBreathConfig;
}

export const SOLFEGGIO_FREQUENCIES: SolfeggioItem[] = [
  {
    freq: 174,
    label: '174 Hz',
    name: 'Soothing Comfort & Grounding',
    description: 'Low harmonic warmth & deep somatic presence',
    recommendedBreath: {
      patternId: 'refresh_426',
      patternName: 'Awaken & Cleanse (4-2-6)',
      ratio: '4s Inhale • 2s Hold • 6s Exhale',
      focus: 'Somatic Release & Pelvic Floor Relaxation',
      instruction: 'Breathe low into the abdomen and let the extended 6s exhale drain tension down through your legs and feet.',
    },
  },
  {
    freq: 285,
    label: '285 Hz',
    name: 'Ambient Restoration & Rest',
    description: 'Tranquil harmonic tone for restful peacefulness',
    recommendedBreath: {
      patternId: 'relax_478',
      patternName: '4-7-8 Deep Rest & Sleep',
      ratio: '4s Inhale • 7s Retention • 8s Exhale',
      focus: 'Cellular Restoration & Parasympathetic Reset',
      instruction: 'Extended exhalation triggers the baroreceptor reflex, matching the calm 285Hz restorative field.',
    },
  },
  {
    freq: 396,
    label: '396 Hz',
    name: 'Root Grounding & Balance',
    description: 'Clearing mental noise, easing worry & nurturing presence',
    recommendedBreath: {
      patternId: 'box_4444',
      patternName: 'Box Breathing (4-4-4-4)',
      ratio: '4s In • 4s Hold • 4s Out • 4s Rest',
      focus: 'Root Stabilization & Fear Dissolution',
      instruction: 'Equal quadrants stabilize the autonomic nervous system, anchoring your awareness in the solid present moment.',
    },
  },
  {
    freq: 432,
    label: '432 Hz',
    name: 'Harmonic Nature Tuning',
    description: 'Natural mathematical tuning & serene autonomic calm',
    recommendedBreath: {
      patternId: 'coherence_55',
      patternName: 'Heart Coherence (5.5s)',
      ratio: '5.5s Inhale • 5.5s Exhale (0.1 Hz Resonant Rhythm)',
      focus: 'Cardiovascular & Pythagorean Harmonic Synchronization',
      instruction: 'Breathing at exactly 5.5 seconds aligns heart rate variability (HRV) with the 432Hz golden ratio harmonics.',
    },
  },
  {
    freq: 528,
    label: '528 Hz',
    name: '528Hz Harmonic Soundscape',
    description: 'Heart-centered tone for emotional balance & uplifting serenity',
    recommendedBreath: {
      patternId: 'coherence_55',
      patternName: 'Heart Coherence (5.5s)',
      ratio: '5.5s Inhale • 5.5s Exhale',
      focus: 'Heart-Brain Coherence & Emotional Elevation',
      instruction: 'Inhale warm green light into the chest center; exhale gratitude and expansion into the surrounding acoustic space.',
    },
  },
  {
    freq: 639,
    label: '639 Hz',
    name: 'Heart Harmony & Connection',
    description: 'Compassionate presence, empathy & interpersonal warmth',
    recommendedBreath: {
      patternId: 'coherence_55',
      patternName: 'Loving-Kindness Coherence (5.5s)',
      ratio: '5.5s Inhale • 5.5s Exhale',
      focus: 'Social Vagal Activation & Interpersonal Warmth',
      instruction: 'Sync each breath with unconditional presence, allowing the 639Hz frequency to soften muscular holding around the chest.',
    },
  },
  {
    freq: 741,
    label: '741 Hz',
    name: 'Mental Clarity & Insight',
    description: 'Mindful focus, creative problem-solving & clean soundscape',
    recommendedBreath: {
      patternId: 'box_4444',
      patternName: 'Box Breathing (4-4-4-4)',
      ratio: '4s In • 4s Hold • 4s Out • 4s Empty',
      focus: 'Mental Detoxification & Prefrontal Focus',
      instruction: 'Use the still breath-retention phases to observe thoughts without clinging, sharpening perceptual lucidity.',
    },
  },
  {
    freq: 852,
    label: '852 Hz',
    name: 'Spiritual Order & Awareness',
    description: 'Meditative stillness & elevated contemplative clarity',
    recommendedBreath: {
      patternId: 'relax_478',
      patternName: '4-7-8 Contemplative Stillness',
      ratio: '4s Inhale • 7s Stillness • 8s Release',
      focus: 'Third-Eye Quieting & Inner Observer Awakening',
      instruction: '7 seconds of gentle stillness allows sensory impressions to settle into pristine, undisturbed inner awareness.',
    },
  },
  {
    freq: 963,
    label: '963 Hz',
    name: 'Pure Resonance & Awakening',
    description: 'Ethereal high harmonics, spacious light & cosmic serenity',
    recommendedBreath: {
      patternId: 'refresh_426',
      patternName: 'Crown Light Breath (4-2-6)',
      ratio: '4s Inhale • 2s Hold • 6s Exhale',
      focus: 'Crown Resonance & Spacious Mind',
      instruction: 'Inhale upward through the crown of the head; exhale into spacious, limitless crystalline awareness.',
    },
  },
];

export const DEFAULT_NATURE_SOUNDS: NatureSoundState[] = [
  // Realistic Nature
  { id: 'rain', name: 'Rain & Drops', category: 'nature', icon: 'CloudRain', volume: 0.5, enabled: true, color: 'text-sky-400', description: 'Gentle rainfall with droplet pings on foliage' },
  { id: 'ocean', name: 'Ocean Swells', category: 'nature', icon: 'Waves', volume: 0.45, enabled: false, color: 'text-cyan-400', description: 'Rolling coastal waves with seafoam hiss and undertow' },
  { id: 'birds', name: 'Forest Birds', category: 'nature', icon: 'Bird', volume: 0.35, enabled: false, color: 'text-emerald-400', description: 'Authentic procedurally chirping morning songbirds' },
  { id: 'wind', name: 'Forest Breeze', category: 'nature', icon: 'Wind', volume: 0.35, enabled: false, color: 'text-teal-400', description: 'Soft organic canopy gusts with foliage motion' },
  { id: 'thunder', name: 'Distant Thunder', category: 'nature', icon: 'CloudLightning', volume: 0.3, enabled: false, color: 'text-purple-400', description: 'Low rolling ambient thunder with rumbling tail' },
  { id: 'stream', name: 'Mountain Stream', category: 'nature', icon: 'Droplets', volume: 0.4, enabled: false, color: 'text-blue-400', description: 'Liquid pebble stream with resonant water bubbles' },
  { id: 'fire', name: 'Campfire Crackle', category: 'nature', icon: 'Flame', volume: 0.35, enabled: false, color: 'text-amber-400', description: 'Warm embers with dynamic cedar wood spark pops' },
  { id: 'crickets', name: 'Night Meadow', category: 'nature', icon: 'Moon', volume: 0.3, enabled: false, color: 'text-indigo-400', description: 'Evening crickets and rhythmic meadow cicadas' },
  { id: 'brown_noise', name: 'Velvet Brown Noise', category: 'nature', icon: 'Activity', volume: 0.25, enabled: false, color: 'text-slate-400', description: 'Deep low-pass velvet noise for sleep & focus' },

  // Musical & Acoustic Tools in 432Hz
  { id: 'bowls', name: 'Tibetan Bowls', category: 'musical', icon: 'Bell', volume: 0.45, enabled: true, color: 'text-yellow-400', description: 'Dual harmonic singing bowl drone tuned to 432Hz' },
  { id: 'koshi', name: 'Koshi Wind Chimes', category: 'musical', icon: 'Disc', volume: 0.4, enabled: false, color: 'text-amber-300', description: 'Acoustic bamboo chime arpeggios in 432Hz tuning' },
  { id: 'flute', name: 'Zen Flute', category: 'musical', icon: 'Music', volume: 0.35, enabled: false, color: 'text-emerald-300', description: 'Slow breathy bansuri flute tones drifting in 432Hz' },
  { id: 'ocarina', name: 'Ocarina Lullaby', category: 'musical', icon: 'Music', volume: 0.4, enabled: false, color: 'text-sky-300', description: 'Warm ceramic ocarina lullaby tunes drifting gently in 432Hz' },
  { id: 'native_bass_flute', name: 'Bass Native Flute', category: 'musical', icon: 'Wind', volume: 0.42, enabled: false, color: 'text-amber-300', description: 'Deep cedarwood Bass Native American style flute in 432Hz minor pentatonic' },
  { id: 'huaca', name: 'Huaca Vessel Flute', category: 'musical', icon: 'Wind', volume: 0.4, enabled: false, color: 'text-orange-300', description: 'Multi-chamber Andean terracotta Huaca flute harmonies in 432Hz' },
  { id: 'cello', name: 'Cello String Drone', category: 'musical', icon: 'Layers', volume: 0.35, enabled: false, color: 'text-rose-400', description: 'Warm bowing cello sub-harmonics (108Hz / 216Hz)' },
  { id: 'harp', name: 'Celestial Harp', category: 'musical', icon: 'Sparkles', volume: 0.35, enabled: false, color: 'text-indigo-300', description: 'Shimmering 432Hz pentatonic harp string plucks' },
  { id: 'tanpura', name: 'Sacred Tanpura', category: 'sacred', icon: 'Radio', volume: 0.4, enabled: false, color: 'text-orange-400', description: 'Rich Indian meditative drone overtone wash in 432Hz' },
];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  // 432Hz Tone Nodes (Always-Stereo Carrier + L/R Harmonic Shimmer & Sub Pair)
  private oscLeft: OscillatorNode | null = null;
  private oscRight: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private subOscRight: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private harmonicOscRight: OscillatorNode | null = null;
  private harmonicAirLeft: OscillatorNode | null = null;
  private harmonicAirRight: OscillatorNode | null = null;
  private stereoShimmerLfo: OscillatorNode | null = null;
  private isochronicLfo: OscillatorNode | null = null;
  private isochronicGain: GainNode | null = null;
  private toneGain: GainNode | null = null;
  private subGain: GainNode | null = null;
  private harmonicGain: GainNode | null = null;
  private harmonicGainRight: GainNode | null = null;
  private toneFilter: BiquadFilterNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private subFilterRight: BiquadFilterNode | null = null;

  // Clinical & Acoustical Safety Range: 40 Hz to 1200 Hz (Audible, Safe Human Acoustic Range)
  public static readonly SAFE_MIN_HZ = 40;
  public static readonly SAFE_MAX_HZ = 1200;

  // Studio-Grade Dynamic Normalization & Peak Limiter
  private compressor: DynamicsCompressorNode | null = null;
  private normGain: GainNode | null = null;
  private isVolumeNormalized = true; // Enabled by default for balanced multi-layer playback
  private autoLevelTrim = 1.0;

  // Nature Sounds Map & Timeout Tracker
  private natureNodes: Map<string, { gain: GainNode; cleanup: () => void }> = new Map();
  private natureTimeouts: Map<string, number> = new Map();
  private stagedNatureLevels: Record<string, number> = {};

  // State
  private isPlaying = false;
  private baseFreq = 432;
  private brainwaveMode: BrainwaveMode = 'alpha_healing';
  private masterVol = 0.6; // 60% WHO-aligned safe listening volume level default
  private pulseDepth = 0.6; // 0 to 1
  private subDroneVol = 0.4; // 0 to 1
  private headphoneBinaural = true;

  // Fade out for sleep timer
  private fadeInterval: number | null = null;
  private preFadeMasterVol: number | null = null;
  private sleepFadeStartMs = 0;
  private sleepFadeDurationMs = 0;
  private sleepFadeOnComplete: (() => void) | null = null;

  // 3-Minute Fade Out on Pause State & Listeners
  private isFadingOut = false;
  private fadeRemainingSeconds = 0;
  private fadeDurationSeconds = 180;
  private fadeTimerInterval: number | null = null;
  private pauseFadeStartMs = 0;
  private pauseFadeEndMs = 0;
  private pauseFadeRestoreVol = 0.6;
  private pauseFadeOnComplete: (() => void) | null = null;
  private instantStopTimeout: number | null = null;
  private fadeListeners: Set<(status: { isFadingOut: boolean; remainingSeconds: number; durationSeconds: number }) => void> = new Set();
  private playingListeners: Set<(isPlaying: boolean) => void> = new Set();

  // Background audio keep-alive, iOS MediaStream routing & MediaSession
  private bgKeepaliveAudio: HTMLAudioElement | null = null;
  private bgKeepaliveBlobUrl: string | null = null;
  private iosMediaStreamDest: MediaStreamAudioDestinationNode | null = null;
  private iosStreamAudio: HTMLAudioElement | null = null;
  private presetName = 'Zen Sanctuary';
  private visibilityBound = false;
  private visibilityChangeHandler: (() => void) | null = null;

  // Web Worker tick & audio-time look-ahead scheduler
  private tickWorker: Worker | null = null;
  private tickFallbackInterval: number | null = null;
  private nextChordAt = 0;
  private nextMelodyAt = 0;
  private chordCycleStep = 0;
  private chordListCache: number[][] = [];
  private melodyBusGain: GainNode | null = null;
  private scheduledChordMeta: Array<{ startTimeAudio: number; endTimeAudio: number; frequencies: number[] }> = [];
  private scheduledMelodySources: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }> = [];
  private natureLookaheadCallbacks: Set<(nowAudio: number) => void> = new Set();

  // Background telemetry instrumentation
  private bgSessionActive = false;
  private bgStartAudioSec = 0;
  private bgStartWallMs = 0;
  private lastBgLogWallMs = 0;
  private lastTickWallMs = 0;
  private maxTickGapMs = 0;
  private suspendedWhileHidden = 0;

  // Musical accompaniment state
  private chordInterval: number | null = null;
  private melodyInterval: number | null = null;
  private melodyTimeouts: Set<number> = new Set();
  private melodyStep = 0;
  private currentChordNodes: { oscs: OscillatorNode[]; gain: GainNode; endTimeAudio?: number }[] = [];
  private chordsGain: GainNode | null = null;
  private musicWaveModGain: GainNode | null = null;
  private musicWaveLfo: OscillatorNode | null = null;
  private musicWaveLfoDepth: GainNode | null = null;
  private chordsVolume = 0.55;
  private isChordsPlaying = false;
  private isMusicalModeEnabled = false;
  private musicalModeStyle: MusicalModeStyle = 'wave_adaptive';
  private activeResolvedVoice: ResolvedMusicalVoice = 'duo_harp_handpan';
  private activeMotifName = 'Celestial Stereo Sanctuary';
  private musicAmbienceNodes: AudioNode[] = [];
  private musicAmbienceOscs: OscillatorNode[] = [];
  private musicalStyleListeners: Set<(style: MusicalModeStyle) => void> = new Set();
  private musicalModeListeners: Set<(enabled: boolean) => void> = new Set();
  private proceduralStatusListeners: Set<(status: ProceduralMusicStatus) => void> = new Set();
  private lastChordTime = 0;
  private activeChordFrequencies: number[] = [];

  constructor() {
    try {
      const savedStyle = typeof localStorage !== 'undefined'
        ? localStorage.getItem('aura_musical_mode_style')
        : null;
      if (
        savedStyle === 'wave_adaptive' ||
        savedStyle === 'sanctuary_ensemble' ||
        savedStyle === 'ethereal_pads' ||
        savedStyle === 'celestial_harp' ||
        savedStyle === 'sanctuary_handpan' ||
        savedStyle === 'warm_kalimba' ||
        savedStyle === 'koshi_cello' ||
        savedStyle === 'ocarina_lullaby' ||
        savedStyle === 'pads_and_ocarina' ||
        savedStyle === 'native_bass_flute' ||
        savedStyle === 'pads_and_bass_flute' ||
        savedStyle === 'huaca' ||
        savedStyle === 'pads_and_huaca'
      ) {
        this.musicalModeStyle = savedStyle;
      }
    } catch {
      // ignore storage access errors
    }
  }

  private isIOSDevice(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const platform = (navigator as any).platform || '';
    const maxTouchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    if ((/Macintosh|Mac/i.test(ua) || /MacIntel/i.test(platform)) && maxTouchPoints > 1) {
      return true;
    }
    return false;
  }

  private createKeepaliveWavBlobUrl(): string | null {
    if (typeof URL === 'undefined' || typeof Blob === 'undefined') return null;
    const sampleRate = 8000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const durationSeconds = 10;
    const numSamples = sampleRate * durationSeconds; // 80,000 samples (10 seconds mono @ 8kHz)
    const dataBytes = numSamples * numChannels * (bitsPerSample / 8);
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    let pos = 0;
    const writeUint16 = (val: number) => {
      view.setUint16(pos, val, true);
      pos += 2;
    };
    const writeUint32 = (val: number) => {
      view.setUint32(pos, val, true);
      pos += 4;
    };

    // RIFF header
    writeUint32(0x46464952); // "RIFF"
    writeUint32(36 + dataBytes);
    writeUint32(0x45564157); // "WAVE"
    // fmt sub-chunk
    writeUint32(0x20746d66); // "fmt "
    writeUint32(16);
    writeUint16(1); // PCM
    writeUint16(numChannels);
    writeUint32(sampleRate);
    writeUint32(sampleRate * numChannels * (bitsPerSample / 8));
    writeUint16(numChannels * (bitsPerSample / 8));
    writeUint16(bitsPerSample);
    // data sub-chunk
    writeUint32(0x61746164); // "data"
    writeUint32(dataBytes);

    // Every sample alternates +1 / -1 (-90.3 dBFS: inaudible to humans, non-silent to browsers)
    for (let i = 0; i < numSamples; i++) {
      view.setInt16(44 + i * 2, (i & 1) === 0 ? 1 : -1, true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  }

  private ensureBackgroundElements() {
    if (typeof document === 'undefined') return;

    if (!this.bgKeepaliveBlobUrl) {
      this.bgKeepaliveBlobUrl = this.createKeepaliveWavBlobUrl();
    }

    if (!this.bgKeepaliveAudio) {
      const existing = document.getElementById('aura-bg-keepalive') as HTMLAudioElement | null;
      const audio = existing || document.createElement('audio');
      audio.id = 'aura-bg-keepalive';
      audio.loop = true;
      audio.preload = 'auto';
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      audio.setAttribute('aria-hidden', 'true');
      audio.muted = false;
      audio.volume = 1.0;
      audio.style.display = 'none';
      if (this.bgKeepaliveBlobUrl && audio.src !== this.bgKeepaliveBlobUrl) {
        audio.src = this.bgKeepaliveBlobUrl;
      }
      if (!audio.parentNode && (document.body || document.documentElement)) {
        (document.body || document.documentElement).appendChild(audio);
      }
      this.bgKeepaliveAudio = audio;
    }

    if (this.isIOSDevice()) {
      if (!this.iosStreamAudio) {
        const existingIos = document.getElementById('aura-ios-stream') as HTMLAudioElement | null;
        const iosAudio = existingIos || document.createElement('audio');
        iosAudio.id = 'aura-ios-stream';
        (iosAudio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
        iosAudio.setAttribute('playsinline', '');
        iosAudio.setAttribute('webkit-playsinline', '');
        iosAudio.setAttribute('aria-hidden', 'true');
        iosAudio.autoplay = true;
        iosAudio.muted = false;
        iosAudio.volume = 1.0;
        iosAudio.style.display = 'none';
        if (!iosAudio.parentNode && (document.body || document.documentElement)) {
          (document.body || document.documentElement).appendChild(iosAudio);
        }
        this.iosStreamAudio = iosAudio;
      }
      if (this.iosMediaStreamDest && this.iosStreamAudio.srcObject !== this.iosMediaStreamDest.stream) {
        this.iosStreamAudio.srcObject = this.iosMediaStreamDest.stream;
      }
    }
  }

  private getMediaSessionArtwork(): MediaImage[] {
    if (typeof window === 'undefined' || typeof document === 'undefined') return [];
    const origin = window.location.origin;
    const resolveAssetUrl = (raw: string | null | undefined, fallbackPath: string): string => {
      if (!raw) return `${origin}${fallbackPath}`;
      try {
        const parsed = new URL(raw, origin);
        if (parsed.origin !== origin && parsed.pathname.startsWith('/')) {
          return `${origin}${parsed.pathname}`;
        }
        return parsed.href;
      } catch {
        return `${origin}${fallbackPath}`;
      }
    };

    const icon192 = document.querySelector('link[rel="icon"][sizes="192x192"]') as HTMLLinkElement | null;
    const icon512 = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
    const ogImage = document.querySelector('meta[property="og:image"]') as HTMLMetaElement | null;

    return [
      {
        src: resolveAssetUrl(icon192?.getAttribute('href'), '/icon-192.png'),
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: resolveAssetUrl(icon512?.getAttribute('href'), '/icon-512.png'),
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: resolveAssetUrl(ogImage?.getAttribute('content'), '/og-preview-2026-12.png'),
        sizes: '1200x630',
        type: 'image/png',
      },
    ];
  }

  private updateMediaSessionMetadata() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const albumName =
        (this.presetName && this.presetName.trim()) ||
        BRAINWAVE_MODES[this.brainwaveMode]?.name ||
        'Zen Sanctuary';
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `Aura 432Hz — ${this.baseFreq}Hz`,
          artist: 'Aura 432Hz',
          album: albumName,
          artwork: this.getMediaSessionArtwork(),
        });
      }
    } catch {
      // ignore unsupported MediaMetadata environments
    }
  }

  public setPresetName(name?: string | null) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    this.presetName = trimmed || BRAINWAVE_MODES[this.brainwaveMode]?.name || 'Custom Sanctuary Mix';
    if (this.isPlaying) {
      this.updateMediaSessionMetadata();
    }
  }

  private registerMediaSessionHandlers() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void this.start();
      });
    } catch {}
    try {
      navigator.mediaSession.setActionHandler('pause', () => {
        this.pause();
      });
    } catch {}
    try {
      navigator.mediaSession.setActionHandler('stop', () => {
        this.stop();
      });
    } catch {}
  }

  private clearMediaSessionHandlersAndMetadata() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', null);
    } catch {}
    try {
      navigator.mediaSession.setActionHandler('pause', null);
    } catch {}
    try {
      navigator.mediaSession.setActionHandler('stop', null);
    } catch {}
    try {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
    } catch {}
  }

  public startBackgroundAudio() {
    if (!this.ctx) {
      this.ensureContextSync();
    }
    this.ensureBackgroundElements();

    if (this.bgKeepaliveAudio) {
      this.bgKeepaliveAudio.muted = false;
      this.bgKeepaliveAudio.volume = 1.0;
      const playPromise = this.bgKeepaliveAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }

    if (this.isIOSDevice() && this.iosStreamAudio && this.iosMediaStreamDest) {
      if (this.iosStreamAudio.srcObject !== this.iosMediaStreamDest.stream) {
        this.iosStreamAudio.srcObject = this.iosMediaStreamDest.stream;
      }
      this.iosStreamAudio.muted = false;
      this.iosStreamAudio.volume = 1.0;
      const iosPromise = this.iosStreamAudio.play();
      if (iosPromise && typeof iosPromise.catch === 'function') {
        iosPromise.catch(() => {});
      }
    }

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      this.updateMediaSessionMetadata();
      this.registerMediaSessionHandlers();
      try {
        navigator.mediaSession.playbackState = 'playing';
      } catch {}
    }

    this.startTickWorker();
  }

  public stopBackgroundAudio(clearSession: boolean = true) {
    if (this.bgKeepaliveAudio) {
      try {
        if (!this.bgKeepaliveAudio.paused) {
          this.bgKeepaliveAudio.pause();
        }
      } catch {}
    }

    if (this.iosStreamAudio) {
      try {
        if (!this.iosStreamAudio.paused) {
          this.iosStreamAudio.pause();
        }
      } catch {}
    }

    this.stopTickWorker();

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      if (clearSession) {
        this.clearMediaSessionHandlersAndMetadata();
      } else {
        try {
          navigator.mediaSession.playbackState = 'paused';
        } catch {}
      }
    }
  }

  private bindVisibilityHandler() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    this.visibilityChangeHandler = () => {
      if (!this.isPlaying || !this.ctx) return;

      if (document.visibilityState === 'hidden') {
        // Never suspend or close the AudioContext when hidden
        if (this.ctx.state !== 'running') {
          this.suspendedWhileHidden += 1;
        }
        return;
      }

      if (document.visibilityState === 'visible') {
        // Never restart oscillators or rebuild the graph — only resume if not running
        if (this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
        if (this.bgKeepaliveAudio && this.bgKeepaliveAudio.paused) {
          this.bgKeepaliveAudio.play().catch(() => {});
        }
        if (this.isIOSDevice() && this.iosStreamAudio && this.iosStreamAudio.paused) {
          this.iosStreamAudio.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', this.visibilityChangeHandler);
  }

  private startTickWorker() {
    if (this.tickFallbackInterval !== null) {
      clearInterval(this.tickFallbackInterval);
      this.tickFallbackInterval = null;
    }

    if (typeof Worker !== 'undefined') {
      try {
        if (!this.tickWorker) {
          this.tickWorker = new Worker(new URL('../workers/audioTick.worker.ts', import.meta.url), {
            type: 'module',
          });
          this.tickWorker.onmessage = () => {
            this.onBackgroundTick();
          };
          this.tickWorker.onerror = () => {
            if (this.isPlaying && this.tickFallbackInterval === null && typeof window !== 'undefined') {
              this.tickFallbackInterval = window.setInterval(() => {
                this.onBackgroundTick();
              }, 250);
            }
          };
        }
        this.tickWorker.postMessage({ type: 'start', intervalMs: 250 });
        return;
      } catch {
        // Fall through to setInterval fallback if module Worker construction fails
      }
    }

    if (typeof window !== 'undefined') {
      this.tickFallbackInterval = window.setInterval(() => {
        this.onBackgroundTick();
      }, 250);
    }
  }

  private stopTickWorker() {
    if (this.tickWorker) {
      try {
        this.tickWorker.postMessage({ type: 'stop' });
      } catch {}
    }
    if (this.tickFallbackInterval !== null) {
      clearInterval(this.tickFallbackInterval);
      this.tickFallbackInterval = null;
    }
  }

  private getQueuedChordCount(): number {
    if (!this.ctx || !this.isChordsPlaying) return 0;
    const now = this.ctx.currentTime;
    return this.scheduledChordMeta.filter((c) => c.endTimeAudio > now).length;
  }

  private startBgTelemetrySession() {
    this.bgSessionActive = true;
    this.bgStartAudioSec = this.ctx ? this.ctx.currentTime : 0;
    const nowWall = Date.now();
    this.bgStartWallMs = nowWall;
    this.lastBgLogWallMs = nowWall;
    this.lastTickWallMs = nowWall;
    this.maxTickGapMs = 0;
    this.suspendedWhileHidden = 0;
  }

  private flushBgTelemetrySummary() {
    if (!this.bgSessionActive) return;
    this.bgSessionActive = false;
    const nowWall = Date.now();
    const wallSec = Math.max(0.001, (nowWall - this.bgStartWallMs) / 1000);
    const playedSec = this.ctx ? Math.max(0, this.ctx.currentTime - this.bgStartAudioSec) : 0;
    const ratio = Number((playedSec / wallSec).toFixed(4));

    console.info(
      '[AuraBgSummary]',
      JSON.stringify({
        playedSec: Number(playedSec.toFixed(3)),
        wallSec: Number(wallSec.toFixed(3)),
        ratio,
        suspendedWhileHidden: this.suspendedWhileHidden,
        maxTickGapMs: Math.round(this.maxTickGapMs),
      })
    );
  }

  private onBackgroundTick() {
    const nowWall = Date.now();

    if (this.bgSessionActive && this.isPlaying) {
      if (this.lastTickWallMs > 0) {
        const gap = nowWall - this.lastTickWallMs;
        if (gap > this.maxTickGapMs) {
          this.maxTickGapMs = gap;
        }
      }
      this.lastTickWallMs = nowWall;

      if (
        this.ctx &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden' &&
        this.ctx.state !== 'running'
      ) {
        this.suspendedWhileHidden += 1;
      }

      if (this.ctx && nowWall - this.lastBgLogWallMs >= 5000) {
        this.lastBgLogWallMs = nowWall;
        console.info(
          '[AuraBg]',
          JSON.stringify({
            state: this.ctx.state,
            audioSeconds: Number(this.ctx.currentTime.toFixed(3)),
            wallSeconds: Number((nowWall / 1000).toFixed(3)),
            hidden: typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
            chordsQueued: this.getQueuedChordCount(),
          })
        );
      }
    }

    if (this.ctx && this.isPlaying) {
      if (this.isChordsPlaying && this.chordsGain) {
        this.pumpMusicLookahead();
      }
      if (this.natureLookaheadCallbacks.size > 0) {
        const nowAudio = this.ctx.currentTime;
        this.natureLookaheadCallbacks.forEach((cb) => {
          try {
            cb(nowAudio);
          } catch {}
        });
      }
    }

    if (this.isFadingOut) {
      if (this.pauseFadeEndMs > 0) {
        this.stepPauseFadeFromTimestamp();
      }
      if (this.sleepFadeDurationMs > 0) {
        this.stepSleepFadeFromTimestamp();
      }
    }
  }

  private ensureContextSync() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });

      this.ctx.addEventListener('statechange', () => {
        if (
          this.isPlaying &&
          this.ctx &&
          this.ctx.state !== 'running' &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden'
        ) {
          this.suspendedWhileHidden += 1;
        }
      });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterVol), this.ctx.currentTime);

      // Volume Normalization Stage (equal-loudness power-summation factor)
      this.normGain = this.ctx.createGain();
      this.normGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

      // Studio-Grade Dynamics Compressor & Peak Limiter
      this.compressor = this.ctx.createDynamicsCompressor();
      this.applyCompressorSettings();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.85;

      // Master bus chain: masterGain -> normGain -> compressor -> analyser
      this.masterGain.connect(this.normGain);
      this.normGain.connect(this.compressor);
      this.compressor.connect(this.analyser);

      if (this.isIOSDevice() && typeof this.ctx.createMediaStreamDestination === 'function') {
        this.iosMediaStreamDest = this.ctx.createMediaStreamDestination();
        this.compressor.connect(this.iosMediaStreamDest);
        try {
          this.analyser.disconnect(this.ctx.destination);
        } catch {}
      } else {
        this.analyser.connect(this.ctx.destination);
      }

      // Connect ITU-R BS.1770-4 & EBU R128 loudness analysis and auto-leveler post-compressor
      r128LoudnessMeter.connectSource(this.ctx, this.compressor, (trimGain, deltaDb) => {
        this.setLoudnessAutoLevelTrim(trimGain, deltaDb);
      });
    }

    this.bindVisibilityHandler();
  }

  private async initContext() {
    this.ensureContextSync();

    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (err) {
        console.warn('AudioContext resume notice:', err);
      }
    }
  }

  private applyCompressorSettings() {
    if (!this.compressor || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.isVolumeNormalized) {
      // Gentle transparent broadcast leveling with ceiling safeguard
      this.compressor.threshold.setTargetAtTime(-14, now, 0.05);
      this.compressor.knee.setTargetAtTime(12, now, 0.05);
      this.compressor.ratio.setTargetAtTime(4.0, now, 0.05);
      this.compressor.attack.setTargetAtTime(0.003, now, 0.05);
      this.compressor.release.setTargetAtTime(0.20, now, 0.05);
    } else {
      // Studio Brickwall Peak Limiter: Zero clipping, ultra-fast 1ms transient catching, clean 0.8dB true-peak ceiling
      this.compressor.threshold.setTargetAtTime(-0.8, now, 0.05);
      this.compressor.knee.setTargetAtTime(0.0, now, 0.05);
      this.compressor.ratio.setTargetAtTime(20.0, now, 0.05);
      this.compressor.attack.setTargetAtTime(0.001, now, 0.05);
      this.compressor.release.setTargetAtTime(0.08, now, 0.05);
    }
  }

  private calculateBaseNormFactor(): number {
    const activeNature = this.natureNodes.size;
    const activeTone = this.isPlaying ? 1 : 0;
    const activeChords = this.isChordsPlaying ? 1 : 0;
    const totalActive = Math.max(1, activeTone + activeNature + activeChords);
    return 1 / Math.sqrt(1 + (totalActive - 1) * 0.65);
  }

  public setLoudnessAutoLevelTrim(trimMultiplier: number, _deltaDb: number) {
    this.autoLevelTrim = Math.max(0.25, Math.min(2.0, trimMultiplier));
    if (this.ctx && this.normGain && this.isVolumeNormalized && r128LoudnessMeter.getAutoLevelEnabled()) {
      const now = this.ctx.currentTime;
      const baseFactor = this.calculateBaseNormFactor();
      const effectiveGain = Math.max(0.1, Math.min(1.5, baseFactor * this.autoLevelTrim));
      this.normGain.gain.setTargetAtTime(effectiveGain, now, 0.25);
    }
  }

  public recalculateNormalization() {
    if (!this.ctx || !this.normGain) return;
    const now = this.ctx.currentTime;

    const activeNature = this.natureNodes.size;
    const activeTone = this.isPlaying ? 1 : 0;
    const activeChords = this.isChordsPlaying ? 1 : 0;
    const totalActive = Math.max(1, activeTone + activeNature + activeChords);

    if (!this.isVolumeNormalized) {
      // Dynamic Headroom Scaling: Even with manual normalization off, automatically scale summing bus
      // so multi-track combinations (e.g. 432Hz tone + 3 nature sounds + chords) maintain pristine headroom without clipping
      const headroomGain = totalActive > 1 ? 1 / Math.sqrt(1 + (totalActive - 1) * 0.45) : 1.0;
      this.normGain.gain.setTargetAtTime(headroomGain, now, 0.08);
      this.applyCompressorSettings();
      return;
    }

    // Equal-loudness power-summation factor combined with real-time EBU R128 auto-leveling
    const baseFactor = 1 / Math.sqrt(1 + (totalActive - 1) * 0.65);
    const effectiveGain = r128LoudnessMeter.getAutoLevelEnabled()
      ? Math.max(0.1, Math.min(1.5, baseFactor * this.autoLevelTrim))
      : baseFactor;
    this.normGain.gain.setTargetAtTime(effectiveGain, now, 0.08);
    this.applyCompressorSettings();
  }

  public setVolumeNormalization(enabled: boolean) {
    this.isVolumeNormalized = enabled;
    this.recalculateNormalization();
  }

  public getVolumeNormalization(): boolean {
    return this.isVolumeNormalized;
  }

  public getCompressionReduction(): number {
    return this.compressor ? this.compressor.reduction : 0;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getBaseFrequency(): number {
    return this.baseFreq;
  }

  public getMasterVolume(): number {
    return this.masterVol;
  }

  public pause(): void {
    this.instantStop();
  }

  public async resume(): Promise<void> {
    return this.start();
  }

  public static readonly SAFE_VOLUME_LIMIT = 0.85; // Absolute acoustic trauma prevention limiter
  public static readonly RECOMMENDED_SAFE_VOLUME = 0.60; // 60% WHO recommended safe listening volume

  public getSafetyStatus() {
    return {
      currentBaseFreqHz: this.baseFreq,
      safeMinHz: AudioEngine.SAFE_MIN_HZ,
      safeMaxHz: AudioEngine.SAFE_MAX_HZ,
      isWithinSafeAudibleRange: this.baseFreq >= AudioEngine.SAFE_MIN_HZ && this.baseFreq <= AudioEngine.SAFE_MAX_HZ,
      acousticWaveformType: 'Pure Sine (Double Precision 64-bit Floating Point)',
      rfEmissionMHz: 0.0, // Strictly mechanical sound airwaves; zero electromagnetic radio MHz
      isVolumeNormalized: this.isVolumeNormalized,
      isPeakLimiterActive: Boolean(this.compressor),
      antiClickSmoothingMs: 80,
      brainwaveBeatHz: BRAINWAVE_MODES[this.brainwaveMode]?.beatHz ?? 10.0,
      ultrasonicCeilingCutoffHz: 2400,
      volumeSafetyLimit: AudioEngine.SAFE_VOLUME_LIMIT,
      isWithinSafetyVolumeLimit: this.masterVol <= 0.75,
    };
  }

  public async start(fadeDurationSeconds: number = 2.0, mainHzDelaySeconds: number = 0) {
    if (this.instantStopTimeout) {
      clearTimeout(this.instantStopTimeout);
      this.instantStopTimeout = null;
    }
    const wasPlaying = this.isPlaying;
    this.isPlaying = true;
    this.notifyPlayingListeners();

    this.ensureContextSync();
    this.startBackgroundAudio();
    if (!wasPlaying || !this.bgSessionActive) {
      this.startBgTelemetrySession();
    }

    try {
      await this.initContext();
      if (!this.ctx || !this.masterGain || !this.isPlaying) return;

      if (!wasPlaying && this.bgSessionActive) {
        this.bgStartAudioSec = this.ctx.currentTime;
        this.bgStartWallMs = Date.now();
        this.lastBgLogWallMs = this.bgStartWallMs;
      }

      this.stopToneNodes();

      const now = this.ctx.currentTime;
      const fadeSec = Math.max(0.4, Math.min(5.0, fadeDurationSeconds));
      const targetVol = Math.max(0.01, this.masterVol);

      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value || 0.001, now);
      this.masterGain.gain.linearRampToValueAtTime(targetVol, now + fadeSec);

      // Start main 432Hz/binaural wave stream immediately without silence gap
      this.startToneNodes(fadeSec, mainHzDelaySeconds);

      // Start active atmosphere sounds immediately so nature bed establishes first
      if (this.stagedNatureLevels && Object.keys(this.stagedNatureLevels).length > 0 && this.natureNodes.size === 0) {
        Object.entries(this.stagedNatureLevels).forEach(([id, vol]) => {
          if (vol > 0) {
            this.createNatureGenerator(id, vol, fadeSec);
          }
        });
      }

      // Resume Musical Mode ambient chords if enabled and not already running
      if (this.isMusicalModeEnabled && !this.isChordsPlaying) {
        this.startAmbientChords();
      }
    } catch (err) {
      console.error('AudioEngine start error:', err);
      this.isPlaying = true;
    }
  }

  public getIsFadingOut(): boolean {
    return this.isFadingOut;
  }

  public getFadeRemainingSeconds(): number {
    return this.fadeRemainingSeconds;
  }

  public getFadeDurationSeconds(): number {
    return this.fadeDurationSeconds;
  }

  public subscribeFadeStatus(
    cb: (status: { isFadingOut: boolean; remainingSeconds: number; durationSeconds: number }) => void
  ): () => void {
    this.fadeListeners.add(cb);
    cb({
      isFadingOut: this.isFadingOut,
      remainingSeconds: this.fadeRemainingSeconds,
      durationSeconds: this.fadeDurationSeconds,
    });
    return () => {
      this.fadeListeners.delete(cb);
    };
  }

  private notifyFadeListeners() {
    const status = {
      isFadingOut: this.isFadingOut,
      remainingSeconds: this.fadeRemainingSeconds,
      durationSeconds: this.fadeDurationSeconds,
    };
    this.fadeListeners.forEach((cb) => {
      try {
        cb(status);
      } catch {}
    });
  }

  public subscribePlayingStatus(cb: (isPlaying: boolean) => void): () => void {
    this.playingListeners.add(cb);
    try {
      cb(this.isPlaying);
    } catch {}
    return () => {
      this.playingListeners.delete(cb);
    };
  }

  private notifyPlayingListeners() {
    const playing = this.isPlaying;
    this.playingListeners.forEach((cb) => {
      try {
        cb(playing);
      } catch {}
    });
  }

  private stepPauseFadeFromTimestamp() {
    if (!this.isFadingOut || this.pauseFadeEndMs <= 0) return;
    const remainingMs = this.pauseFadeEndMs - Date.now();
    const remSec = Math.max(0, Math.ceil(remainingMs / 1000));
    if (remSec !== this.fadeRemainingSeconds) {
      this.fadeRemainingSeconds = remSec;
      this.notifyFadeListeners();
    }

    if (remainingMs <= 0) {
      if (this.fadeTimerInterval) {
        clearInterval(this.fadeTimerInterval);
        this.fadeTimerInterval = null;
      }
      const restoreVol = this.pauseFadeRestoreVol;
      const cb = this.pauseFadeOnComplete;
      this.pauseFadeStartMs = 0;
      this.pauseFadeEndMs = 0;
      this.pauseFadeOnComplete = null;
      this.isFadingOut = false;
      this.fadeRemainingSeconds = 0;
      this.stop();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setValueAtTime(restoreVol, this.ctx.currentTime);
      }
      this.notifyFadeListeners();
      if (cb) cb();
    }
  }

  /**
   * 5-Second Sacred Fade Out on Pause / Streaming End
   * Drifts smoothly into silence without abrupt acoustic shock.
   */
  public pauseWithFadeOut(durationSeconds: number = 5.0, onComplete: () => void = () => {}) {
    if (!this.isPlaying || !this.ctx || !this.masterGain) {
      this.stop();
      onComplete();
      return;
    }

    this.isFadingOut = true;
    this.fadeDurationSeconds = Math.max(5, durationSeconds);
    this.fadeRemainingSeconds = this.fadeDurationSeconds;
    this.pauseFadeStartMs = Date.now();
    this.pauseFadeEndMs = this.pauseFadeStartMs + this.fadeDurationSeconds * 1000;
    this.pauseFadeRestoreVol = this.masterVol;
    this.pauseFadeOnComplete = onComplete;
    this.notifyFadeListeners();

    if (this.fadeTimerInterval) {
      clearInterval(this.fadeTimerInterval);
      this.fadeTimerInterval = null;
    }

    const now = this.ctx.currentTime;

    // Smooth exponential ramp down to silence over durationSeconds
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.00001, now + this.fadeDurationSeconds);

    this.fadeTimerInterval = window.setInterval(() => {
      this.stepPauseFadeFromTimestamp();
    }, 250);
  }

  /**
   * Resume playback and cancel active fade out
   */
  public cancelFadeOutAndResume() {
    if (this.instantStopTimeout) {
      clearTimeout(this.instantStopTimeout);
      this.instantStopTimeout = null;
    }
    if (this.fadeTimerInterval) {
      clearInterval(this.fadeTimerInterval);
      this.fadeTimerInterval = null;
    }
    this.pauseFadeStartMs = 0;
    this.pauseFadeEndMs = 0;
    this.pauseFadeOnComplete = null;
    this.isFadingOut = false;
    this.fadeRemainingSeconds = 0;
    this.notifyFadeListeners();

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.4);
    }
  }

  /**
   * Stop immediately without waiting for 3-minute fadeout
   */
  public instantStop() {
    this.isPlaying = false;
    this.notifyPlayingListeners();
    this.stopBackgroundAudio(false);
    if (this.instantStopTimeout) {
      clearTimeout(this.instantStopTimeout);
      this.instantStopTimeout = null;
    }
    if (this.fadeTimerInterval) {
      clearInterval(this.fadeTimerInterval);
      this.fadeTimerInterval = null;
    }
    this.pauseFadeStartMs = 0;
    this.pauseFadeEndMs = 0;
    this.pauseFadeOnComplete = null;
    this.isFadingOut = false;
    this.fadeRemainingSeconds = 0;
    this.notifyFadeListeners();

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      const releaseTime = 0.035; // 35ms imperceptible click-free ramp to absolute silence
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.00001, now + releaseTime);
      this.instantStopTimeout = window.setTimeout(() => {
        this.instantStopTimeout = null;
        this.stop();
        if (this.masterGain && this.ctx) {
          const resetNow = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(resetNow);
          this.masterGain.gain.setValueAtTime(0.00001, resetNow);
        }
      }, Math.round((releaseTime + 0.01) * 1000));
    } else {
      this.stop();
    }
  }

  public stop() {
    if (this.instantStopTimeout) {
      clearTimeout(this.instantStopTimeout);
      this.instantStopTimeout = null;
    }
    if (this.fadeTimerInterval) {
      clearInterval(this.fadeTimerInterval);
      this.fadeTimerInterval = null;
    }
    this.pauseFadeStartMs = 0;
    this.pauseFadeEndMs = 0;
    this.pauseFadeOnComplete = null;
    this.isFadingOut = false;
    this.fadeRemainingSeconds = 0;
    this.notifyFadeListeners();

    this.flushBgTelemetrySummary();

    this.isPlaying = false;
    this.notifyPlayingListeners();
    this.stopBackgroundAudio(true);
    this.stopToneNodes();
    this.stopAllNatureSounds();
    this.stopAmbientChords();
    // Preserve this.isMusicalModeEnabled across pause/stop (just like staged nature layers)
    // so pausing before export or resuming playback keeps Musical Mode enabled.

    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    this.sleepFadeStartMs = 0;
    this.sleepFadeDurationMs = 0;
    this.sleepFadeOnComplete = null;
    this.preFadeMasterVol = null;
  }

  public destroy() {
    this.stop();

    if (this.visibilityChangeHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
      this.visibilityChangeHandler = null;
      this.visibilityBound = false;
    }

    if (this.bgKeepaliveAudio) {
      try {
        this.bgKeepaliveAudio.pause();
        this.bgKeepaliveAudio.removeAttribute('src');
        this.bgKeepaliveAudio.load();
        this.bgKeepaliveAudio.remove();
      } catch {}
      this.bgKeepaliveAudio = null;
    }

    if (this.bgKeepaliveBlobUrl && typeof URL !== 'undefined') {
      try {
        URL.revokeObjectURL(this.bgKeepaliveBlobUrl);
      } catch {}
      this.bgKeepaliveBlobUrl = null;
    }

    if (this.iosStreamAudio) {
      try {
        this.iosStreamAudio.pause();
        this.iosStreamAudio.srcObject = null;
        this.iosStreamAudio.remove();
      } catch {}
      this.iosStreamAudio = null;
    }

    if (this.iosMediaStreamDest) {
      try {
        this.iosMediaStreamDest.disconnect();
      } catch {}
      this.iosMediaStreamDest = null;
    }

    if (this.tickWorker) {
      try {
        this.tickWorker.terminate();
      } catch {}
      this.tickWorker = null;
    }

    r128LoudnessMeter.disconnect();

    if (this.ctx) {
      try {
        this.ctx.close().catch(() => {});
      } catch {}
      this.ctx = null;
    }
    this.masterGain = null;
    this.normGain = null;
    this.compressor = null;
    this.analyser = null;
  }

  public togglePlay(): boolean {
    if (this.isPlaying) {
      this.instantStop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  /**
   * Refactored transition logic using zero-crossing envelope detection.
   * Calculates current wave cycle period T = 1 / f and aligns a micro ducking envelope
   * to an exact wave cycle zero crossing, preventing any click or pop artifact during frequency switching.
   */
  public transitionFrequencyWithZeroCrossing(newFreq: number, newMode?: BrainwaveMode) {
    const safeFreq = Math.min(
      AudioEngine.SAFE_MAX_HZ,
      Math.max(AudioEngine.SAFE_MIN_HZ, Number.isFinite(newFreq) ? Math.round(newFreq) : 432)
    );
    if (newMode) {
      this.brainwaveMode = newMode;
    }
    this.baseFreq = safeFreq;
    if (this.isPlaying) {
      this.updateMediaSessionMetadata();
    }

    if (!this.isPlaying || !this.ctx) return;

    if (!this.oscLeft || !this.toneGain) {
      this.startToneNodes(0.4, 0);
      return;
    }

    const now = this.ctx.currentTime;
    const currentBase = this.oscLeft.frequency.value || safeFreq;
    const currentPeriod = 1 / Math.max(40, currentBase);

    // Align ducking window to an exact multiple of the wave period near 10-12ms
    const cycles = Math.max(1, Math.round(0.010 / currentPeriod));
    const duckDuration = cycles * currentPeriod;
    const zcTime = now + duckDuration;

    // Micro zero-crossing duck to 0 amplitude
    this.toneGain.gain.cancelScheduledValues(now);
    this.toneGain.gain.setValueAtTime(Math.max(0.0001, this.toneGain.gain.value), now);
    this.toneGain.gain.linearRampToValueAtTime(0.00001, zcTime);

    // Schedule frequency and filter updates at the exact zero-crossing timestamp
    const config = BRAINWAVE_MODES[this.brainwaveMode];
    const beatHz = config.beatHz;
    const leftFreq = safeFreq;
    const rightFreq = this.headphoneBinaural && beatHz > 0 ? safeFreq + beatHz : safeFreq;

    this.oscLeft.frequency.setValueAtTime(leftFreq, zcTime);
    this.oscRight.frequency.setValueAtTime(rightFreq, zcTime);

    if (this.subOsc) {
      this.subOsc.frequency.setValueAtTime(safeFreq / 4 - 0.12, zcTime);
    }
    if (this.subOscRight) {
      this.subOscRight.frequency.setValueAtTime(safeFreq / 4 + 0.12, zcTime);
    }
    if (this.subFilter) {
      this.subFilter.frequency.setValueAtTime(Math.min(350, Math.max(120, (safeFreq / 4) * 1.6)), zcTime);
    }
    if (this.subFilterRight) {
      this.subFilterRight.frequency.setValueAtTime(Math.min(350, Math.max(120, (safeFreq / 4) * 1.6)), zcTime);
    }
    if (this.harmonicOsc) {
      this.harmonicOsc.frequency.setValueAtTime(safeFreq * 2 - 0.34, zcTime);
    }
    if (this.harmonicOscRight) {
      this.harmonicOscRight.frequency.setValueAtTime(safeFreq * 2 + 0.34, zcTime);
    }
    if (this.harmonicAirLeft) {
      this.harmonicAirLeft.frequency.setValueAtTime(safeFreq * 1.5 + 0.18, zcTime);
    }
    if (this.harmonicAirRight) {
      this.harmonicAirRight.frequency.setValueAtTime(safeFreq * 1.5 - 0.18, zcTime);
    }
    if (this.toneFilter) {
      const safeCutoff = Math.min(2400, Math.max(1200, safeFreq * 2.2));
      this.toneFilter.frequency.setValueAtTime(safeCutoff, zcTime);
    }
    if (this.isochronicLfo) {
      const lfoFreq = beatHz > 0 ? beatHz : 0.01;
      this.isochronicLfo.frequency.setValueAtTime(lfoFreq, zcTime);
    }

    // Micro crossfade ramp back to standard tone operating volume (12ms)
    const targetToneVol = 0.36;
    this.toneGain.gain.setValueAtTime(0.00001, zcTime);
    this.toneGain.gain.linearRampToValueAtTime(targetToneVol, zcTime + 0.012);

    if (this.isMusicalModeEnabled && this.isChordsPlaying) {
      this.reharmonizeChords();
    }
  }

  public setBaseFrequency(freq: number) {
    // Clinical & Acoustical Safety Boundary Check:
    // Only pure audible mechanical acoustic sound frequencies between 40Hz and 1200Hz are allowed.
    // Harmful ultrasonic frequencies, high-frequency electromagnetic RF (MHz/GHz), and negative values are strictly prevented.
    const safeFreq = Math.min(
      AudioEngine.SAFE_MAX_HZ,
      Math.max(AudioEngine.SAFE_MIN_HZ, Number.isFinite(freq) ? Math.round(freq) : 432)
    );
    if (this.isPlaying && this.ctx && this.oscLeft && this.toneGain) {
      this.transitionFrequencyWithZeroCrossing(safeFreq);
    } else {
      this.baseFreq = safeFreq;
      if (this.isPlaying) {
        this.updateMediaSessionMetadata();
      }
    }
  }

  public setBrainwaveMode(mode: BrainwaveMode) {
    const waveChanged = this.brainwaveMode !== mode;
    if (this.isPlaying && this.ctx && this.oscLeft && this.toneGain) {
      this.transitionFrequencyWithZeroCrossing(this.baseFreq, mode);
    } else {
      this.brainwaveMode = mode;
      if (this.isPlaying) {
        this.updateMediaSessionMetadata();
      }
      if (waveChanged && this.isMusicalModeEnabled && this.isChordsPlaying) {
        this.reharmonizeChords();
      } else {
        this.notifyProceduralStatusListeners();
      }
    }
  }

  public setStagedNatureLevels(levels: Record<string, number>) {
    this.stagedNatureLevels = { ...levels };
    if (this.isPlaying && this.ctx) {
      this.smartFadePreset(this.baseFreq, this.brainwaveMode, levels, 2.0);
    }
  }

  public getStagedNatureLevels(): Record<string, number> {
    return { ...this.stagedNatureLevels };
  }

  /**
   * Smart Presets Fading:
   * Smooth acoustic crossfade between presets over fadeDurationSec (e.g. 2.0s - 3.5s).
   * - Portamento glides carrier frequencies smoothly without clicks or pops
   * - Dynamically adjusts sub-drone, overtone shimmer, analog lowpass cutoff, and isochronic brainwave LFO
   * - Cross-fades outgoing nature sound layers to silence over fadeDurationSec
   * - Fades in incoming nature sound layers smoothly over fadeDurationSec with zero race conditions
   * - Automatically ensures audio context is running and active
   */
  public async smartFadePreset(
    targetFreq: number,
    targetMode: BrainwaveMode,
    targetNatureLevels: Record<string, number>,
    fadeDurationSec: number = 2.5
  ) {
    const safeFreq = Math.min(
      AudioEngine.SAFE_MAX_HZ,
      Math.max(AudioEngine.SAFE_MIN_HZ, Number.isFinite(targetFreq) ? Math.round(targetFreq) : 432)
    );
    this.baseFreq = safeFreq;
    this.brainwaveMode = targetMode;
    this.stagedNatureLevels = { ...targetNatureLevels };

    const wasPlaying = this.isPlaying;
    if (!wasPlaying) {
      this.isPlaying = true;
      this.notifyPlayingListeners();
      this.ensureContextSync();
      this.startBackgroundAudio();
      if (!this.bgSessionActive) {
        this.startBgTelemetrySession();
      }
    } else {
      this.updateMediaSessionMetadata();
    }

    await this.initContext();
    if (!this.ctx || !this.masterGain || !this.isPlaying) return;

    if (!wasPlaying && this.bgSessionActive) {
      this.bgStartAudioSec = this.ctx.currentTime;
      this.bgStartWallMs = Date.now();
      this.lastBgLogWallMs = this.bgStartWallMs;
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (err) {
        console.warn('AudioContext resume notice:', err);
      }
    }

    const now = this.ctx.currentTime;
    const fade = Math.max(1.2, Math.min(5.0, fadeDurationSec));

    // Ensure master volume is at intended level
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value || 0.001, now);
    this.masterGain.gain.linearRampToValueAtTime(Math.max(0.01, this.masterVol), now + 0.3);

    // If tone nodes have not been initialized yet, start them smoothly
    if (!this.oscLeft || !this.toneGain) {
      this.startToneNodes(fade * 0.5, 0);
    } else {
      // Smooth frequency portamento transition
      const config = BRAINWAVE_MODES[this.brainwaveMode];
      const beatHz = config?.beatHz ?? 0;
      const leftFreq = this.baseFreq;
      const rightFreq = this.headphoneBinaural && beatHz > 0 ? this.baseFreq + beatHz : this.baseFreq;
      const timeConst = Math.max(0.08, fade * 0.25);

      if (this.oscLeft) this.oscLeft.frequency.setTargetAtTime(leftFreq, now, timeConst);
      if (this.oscRight) this.oscRight.frequency.setTargetAtTime(rightFreq, now, timeConst);
      if (this.subOsc) this.subOsc.frequency.setTargetAtTime(this.baseFreq / 4 - 0.12, now, timeConst);
      if (this.subOscRight) this.subOscRight.frequency.setTargetAtTime(this.baseFreq / 4 + 0.12, now, timeConst);
      if (this.harmonicOsc) this.harmonicOsc.frequency.setTargetAtTime(this.baseFreq * 2 - 0.34, now, timeConst);
      if (this.harmonicOscRight) this.harmonicOscRight.frequency.setTargetAtTime(this.baseFreq * 2 + 0.34, now, timeConst);
      if (this.harmonicAirLeft) this.harmonicAirLeft.frequency.setTargetAtTime(this.baseFreq * 1.5 + 0.18, now, timeConst);
      if (this.harmonicAirRight) this.harmonicAirRight.frequency.setTargetAtTime(this.baseFreq * 1.5 - 0.18, now, timeConst);
      if (this.subFilter) {
        this.subFilter.frequency.setTargetAtTime(Math.min(350, Math.max(120, (this.baseFreq / 4) * 1.6)), now, timeConst);
      }
      if (this.subFilterRight) {
        this.subFilterRight.frequency.setTargetAtTime(Math.min(350, Math.max(120, (this.baseFreq / 4) * 1.6)), now, timeConst);
      }
      if (this.toneFilter) {
        this.toneFilter.frequency.setTargetAtTime(Math.min(2400, Math.max(1200, this.baseFreq * 2.2)), now, timeConst);
      }
      if (this.isochronicLfo) {
        const lfoFreq = beatHz > 0 ? beatHz : 0.01;
        this.isochronicLfo.frequency.setTargetAtTime(lfoFreq, now, timeConst);
      }
      if (this.isochronicGain) {
        const targetGain = beatHz > 0 ? 1.0 - (this.pulseDepth * 0.4) : 1.0;
        this.isochronicGain.gain.setTargetAtTime(targetGain, now, timeConst);
      }
    }

    // Crossfade nature sound layers with zero race conditions
    const allIds = new Set<string>([
      ...DEFAULT_NATURE_SOUNDS.map((s) => s.id),
      ...Object.keys(targetNatureLevels),
      ...Array.from(this.natureNodes.keys()),
    ]);

    allIds.forEach((id) => {
      const targetVol = targetNatureLevels[id] ?? 0;
      const existing = this.natureNodes.get(id);

      // Cancel any prior scheduled deletion timer for this sound layer
      const existingTimer = this.natureTimeouts.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        this.natureTimeouts.delete(id);
      }

      if (targetVol > 0) {
        if (existing) {
          try {
            if (typeof (existing.gain.gain as any).cancelAndHoldAtTime === 'function') {
              (existing.gain.gain as any).cancelAndHoldAtTime(now);
            } else {
              existing.gain.gain.cancelScheduledValues(now);
              existing.gain.gain.setValueAtTime(existing.gain.gain.value || 0.0001, now);
            }
          } catch {
            existing.gain.gain.cancelScheduledValues(now);
          }
          existing.gain.gain.linearRampToValueAtTime(targetVol * 0.6, now + fade);
        } else {
          this.createNatureGenerator(id, targetVol, fade);
        }
      } else {
        if (existing) {
          try {
            if (typeof (existing.gain.gain as any).cancelAndHoldAtTime === 'function') {
              (existing.gain.gain as any).cancelAndHoldAtTime(now);
            } else {
              existing.gain.gain.cancelScheduledValues(now);
              existing.gain.gain.setValueAtTime(existing.gain.gain.value || 0.0001, now);
            }
          } catch {
            existing.gain.gain.cancelScheduledValues(now);
          }
          existing.gain.gain.linearRampToValueAtTime(0.0001, now + fade);

          const timeoutId = window.setTimeout(() => {
            this.natureTimeouts.delete(id);
            if ((this.stagedNatureLevels[id] ?? 0) <= 0) {
              const nodeToClean = this.natureNodes.get(id);
              if (nodeToClean) {
                nodeToClean.cleanup();
                this.natureNodes.delete(id);
                this.recalculateNormalization();
              }
            }
          }, (fade + 0.1) * 1000);
          this.natureTimeouts.set(id, timeoutId);
        }
      }
    });

    this.recalculateNormalization();

    if (this.isMusicalModeEnabled && this.isChordsPlaying) {
      this.reharmonizeChords();
    }
  }

  public setMasterVolume(vol: number) {
    this.masterVol = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.05);
    }
  }

  public setPulseDepth(depth: number) {
    this.pulseDepth = Math.max(0, Math.min(1, depth));
    if (this.isochronicGain && this.ctx) {
      // Isochronic modulation depth
      const beatHz = BRAINWAVE_MODES[this.brainwaveMode].beatHz;
      if (beatHz === 0) {
        this.isochronicGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.05);
      } else {
        this.isochronicGain.gain.setTargetAtTime(1.0 - (this.pulseDepth * 0.4), this.ctx.currentTime, 0.05);
      }
    }
  }

  public setSubDrone(vol: number) {
    this.subDroneVol = Math.max(0, Math.min(1, vol));
    if (this.subGain && this.ctx) {
      this.subGain.gain.setTargetAtTime(this.subDroneVol * 0.35, this.ctx.currentTime, 0.05);
    }
  }

  public setHeadphoneBinaural(enabled: boolean) {
    this.headphoneBinaural = enabled;
    if (this.isPlaying) {
      this.updateFrequencies();
    }
  }

  private updateFrequencies() {
    if (!this.ctx || !this.oscLeft || !this.oscRight || !this.subOsc || !this.harmonicOsc) return;

    const config = BRAINWAVE_MODES[this.brainwaveMode];
    const beatHz = config.beatHz;
    const now = this.ctx.currentTime;

    const leftFreq = this.baseFreq;
    const rightFreq = this.headphoneBinaural && beatHz > 0 ? this.baseFreq + beatHz : this.baseFreq;

    this.oscLeft.frequency.setTargetAtTime(leftFreq, now, 0.1);
    this.oscRight.frequency.setTargetAtTime(rightFreq, now, 0.1);

    // Stereo Sub-harmonic drone pair (1/4th of fundamental ±0.12Hz for gentle stereo warmth)
    this.subOsc.frequency.setTargetAtTime(this.baseFreq / 4 - 0.12, now, 0.1);
    if (this.subOscRight) {
      this.subOscRight.frequency.setTargetAtTime(this.baseFreq / 4 + 0.12, now, 0.1);
    }
    if (this.subFilter) {
      this.subFilter.frequency.setTargetAtTime(Math.min(350, Math.max(120, (this.baseFreq / 4) * 1.6)), now, 0.1);
    }
    if (this.subFilterRight) {
      this.subFilterRight.frequency.setTargetAtTime(Math.min(350, Math.max(120, (this.baseFreq / 4) * 1.6)), now, 0.1);
    }

    // Upper stereo harmonic shimmer & sacred fifth L/R air detune (keeps wave in stereo even with Music Mode OFF)
    this.harmonicOsc.frequency.setTargetAtTime(this.baseFreq * 2 - 0.34, now, 0.1);
    if (this.harmonicOscRight) {
      this.harmonicOscRight.frequency.setTargetAtTime(this.baseFreq * 2 + 0.34, now, 0.1);
    }
    if (this.harmonicAirLeft) {
      this.harmonicAirLeft.frequency.setTargetAtTime(this.baseFreq * 1.5 + 0.18, now, 0.1);
    }
    if (this.harmonicAirRight) {
      this.harmonicAirRight.frequency.setTargetAtTime(this.baseFreq * 1.5 - 0.18, now, 0.1);
    }

    // Dynamic Low-Pass Guard: smoothly opens for higher frequencies like 963Hz, but strictly cuts off ultrasound
    if (this.toneFilter) {
      const safeCutoff = Math.min(2400, Math.max(1200, this.baseFreq * 2.2));
      this.toneFilter.frequency.setTargetAtTime(safeCutoff, now, 0.1);
    }

    // Update Isochronic LFO for room speakers
    if (this.isochronicLfo) {
      const lfoFreq = beatHz > 0 ? beatHz : 0.01;
      this.isochronicLfo.frequency.setTargetAtTime(lfoFreq, now, 0.1);
    }
  }

  private startToneNodes(fadeDurationSeconds: number = 2.0, delaySeconds: number = 0) {
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const config = BRAINWAVE_MODES[this.brainwaveMode];
    const beatHz = config.beatHz;
    const fadeSec = Math.max(0.4, Math.min(5.0, fadeDurationSeconds));

    // Create Main 432Hz Tone Bus with smooth immediate acoustic bloom (zero dead silence)
    this.toneGain = this.ctx.createGain();
    this.toneGain.gain.cancelScheduledValues(now);
    this.toneGain.gain.setValueAtTime(0.0001, now);

    if (delaySeconds > 0) {
      this.toneGain.gain.setValueAtTime(0.0001, now + delaySeconds);
      this.toneGain.gain.exponentialRampToValueAtTime(0.36, now + delaySeconds + fadeSec);
    } else {
      this.toneGain.gain.exponentialRampToValueAtTime(0.36, now + fadeSec);
    }

    // Binaural & Stereo Carrier Routing using ChannelMerger (0: Left, 1: Right)
    const merger = this.ctx.createChannelMerger(2);

    // Left Ear Primary Carrier Oscillator (exact baseFreq)
    this.oscLeft = this.ctx.createOscillator();
    this.oscLeft.type = 'sine';
    this.oscLeft.frequency.setValueAtTime(this.baseFreq, now);

    const leftGain = this.ctx.createGain();
    leftGain.gain.value = 0.5 * Math.SQRT1_2 * 1.35;
    this.oscLeft.connect(leftGain);
    leftGain.connect(merger, 0, 0);

    // Right Ear Primary Carrier Oscillator (exact baseFreq + beatHz when binaural active)
    this.oscRight = this.ctx.createOscillator();
    this.oscRight.type = 'sine';
    const rightFreq = this.headphoneBinaural && beatHz > 0 ? this.baseFreq + beatHz : this.baseFreq;
    this.oscRight.frequency.setValueAtTime(rightFreq, now);

    const rightGain = this.ctx.createGain();
    rightGain.gain.value = 0.5 * Math.SQRT1_2 * 1.35;
    this.oscRight.connect(rightGain);
    rightGain.connect(merger, 0, 1);

    // Stereo Sub-harmonic warm bass L/R pair (f0 / 4 ±0.12Hz for gentle wide foundation)
    const subCutoff = Math.min(350, Math.max(120, (this.baseFreq / 4) * 1.6));
    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'triangle';
    this.subOsc.frequency.setValueAtTime(this.baseFreq / 4 - 0.12, now);

    this.subOscRight = this.ctx.createOscillator();
    this.subOscRight.type = 'triangle';
    this.subOscRight.frequency.setValueAtTime(this.baseFreq / 4 + 0.12, now);

    this.subGain = this.ctx.createGain();
    this.subGain.channelCount = 2;
    this.subGain.channelCountMode = 'explicit';
    this.subGain.gain.value = this.subDroneVol * 0.28;

    this.subFilter = this.ctx.createBiquadFilter();
    this.subFilter.type = 'lowpass';
    this.subFilter.frequency.value = subCutoff;

    this.subFilterRight = this.ctx.createBiquadFilter();
    this.subFilterRight.type = 'lowpass';
    this.subFilterRight.frequency.value = subCutoff;

    const subMerger = this.ctx.createChannelMerger(2);
    const subPanGainL = this.ctx.createGain();
    subPanGainL.gain.value = 0.88;
    const subCrossL = this.ctx.createGain();
    subCrossL.gain.value = 0.32;
    const subPanGainR = this.ctx.createGain();
    subPanGainR.gain.value = 0.88;
    const subCrossR = this.ctx.createGain();
    subCrossR.gain.value = 0.32;

    this.subOsc.connect(this.subFilter);
    this.subFilter.connect(subPanGainL);
    this.subFilter.connect(subCrossL);
    subPanGainL.connect(subMerger, 0, 0);
    subCrossL.connect(subMerger, 0, 1);

    this.subOscRight.connect(this.subFilterRight);
    this.subFilterRight.connect(subPanGainR);
    this.subFilterRight.connect(subCrossR);
    subPanGainR.connect(subMerger, 0, 1);
    subCrossR.connect(subMerger, 0, 0);
    subMerger.connect(this.subGain);

    // Always-Stereo Harmonic Shimmer (2×f0 ±0.34Hz) & Sacred Fifth Air (1.5×f0 ±0.18Hz)
    // Provides spacious stereo width & gentle L/R shimmer even when Music Mode is OFF
    this.harmonicOsc = this.ctx.createOscillator();
    this.harmonicOsc.type = 'sine';
    this.harmonicOsc.frequency.setValueAtTime(this.baseFreq * 2 - 0.34, now);

    this.harmonicOscRight = this.ctx.createOscillator();
    this.harmonicOscRight.type = 'sine';
    this.harmonicOscRight.frequency.setValueAtTime(this.baseFreq * 2 + 0.34, now);

    this.harmonicGain = this.ctx.createGain();
    this.harmonicGain.gain.value = 0.052;
    this.harmonicGainRight = this.ctx.createGain();
    this.harmonicGainRight.gain.value = 0.052;

    this.harmonicAirLeft = this.ctx.createOscillator();
    this.harmonicAirLeft.type = 'sine';
    this.harmonicAirLeft.frequency.setValueAtTime(this.baseFreq * 1.5 + 0.18, now);
    const airGainL = this.ctx.createGain();
    airGainL.gain.value = 0.024;

    this.harmonicAirRight = this.ctx.createOscillator();
    this.harmonicAirRight.type = 'sine';
    this.harmonicAirRight.frequency.setValueAtTime(this.baseFreq * 1.5 - 0.18, now);
    const airGainR = this.ctx.createGain();
    airGainR.gain.value = 0.024;

    // Gentle complementary stereo shimmer LFO (11.8s cycle opposite phase L vs R)
    this.stereoShimmerLfo = this.ctx.createOscillator();
    this.stereoShimmerLfo.type = 'sine';
    this.stereoShimmerLfo.frequency.setValueAtTime(0.085, now);
    const shimmerDepthL = this.ctx.createGain();
    shimmerDepthL.gain.setValueAtTime(0.016, now);
    const shimmerDepthR = this.ctx.createGain();
    shimmerDepthR.gain.setValueAtTime(-0.016, now);
    this.stereoShimmerLfo.connect(shimmerDepthL);
    this.stereoShimmerLfo.connect(shimmerDepthR);
    shimmerDepthL.connect(this.harmonicGain.gain);
    shimmerDepthR.connect(this.harmonicGainRight.gain);

    const harmMerger = this.ctx.createChannelMerger(2);
    this.harmonicOsc.connect(this.harmonicGain);
    this.harmonicGain.connect(harmMerger, 0, 0);
    this.harmonicAirLeft.connect(airGainL);
    airGainL.connect(harmMerger, 0, 0);

    this.harmonicOscRight.connect(this.harmonicGainRight);
    this.harmonicGainRight.connect(harmMerger, 0, 1);
    this.harmonicAirRight.connect(airGainR);
    airGainR.connect(harmMerger, 0, 1);

    // Subtle acoustic bleed (18%) across channels for natural open-room stereo depth
    const bleedLtoR = this.ctx.createGain();
    bleedLtoR.gain.value = 0.18;
    const bleedRtoL = this.ctx.createGain();
    bleedRtoL.gain.value = 0.18;
    this.harmonicGain.connect(bleedLtoR);
    bleedLtoR.connect(harmMerger, 0, 1);
    this.harmonicGainRight.connect(bleedRtoL);
    bleedRtoL.connect(harmMerger, 0, 0);

    // Warm Analog Saturation/Filter & Ultrasonic Safety Ceiling with explicit 2-channel preservation
    this.toneFilter = this.ctx.createBiquadFilter();
    this.toneFilter.channelCount = 2;
    this.toneFilter.channelCountMode = 'explicit';
    this.toneFilter.type = 'lowpass';
    this.toneFilter.frequency.value = Math.min(2400, Math.max(1200, this.baseFreq * 2.2));
    this.toneFilter.Q.value = 0.707; // Butterworth gentle resonance, zero phase distortion

    // Isochronic Modulator LFO with explicit 2-channel preservation
    this.isochronicLfo = this.ctx.createOscillator();
    this.isochronicLfo.type = 'sine';
    this.isochronicLfo.frequency.setValueAtTime(beatHz > 0 ? beatHz : 0.01, now);

    this.isochronicGain = this.ctx.createGain();
    this.isochronicGain.channelCount = 2;
    this.isochronicGain.channelCountMode = 'explicit';
    this.isochronicGain.gain.value = beatHz > 0 ? 1.0 - (this.pulseDepth * 0.4) : 1.0;

    this.toneGain.channelCount = 2;
    this.toneGain.channelCountMode = 'explicit';

    // Connect stereo streams into toneFilter -> isochronicGain -> toneGain -> masterGain
    merger.connect(this.toneFilter);
    this.subGain.connect(this.toneFilter);
    harmMerger.connect(this.toneFilter);

    this.toneFilter.connect(this.isochronicGain);
    this.isochronicGain.connect(this.toneGain);
    this.toneGain.connect(this.masterGain);

    // Start oscillators
    this.oscLeft.start(now);
    this.oscRight.start(now);
    this.subOsc.start(now);
    this.subOscRight.start(now);
    this.harmonicOsc.start(now);
    this.harmonicOscRight.start(now);
    this.harmonicAirLeft.start(now);
    this.harmonicAirRight.start(now);
    this.stereoShimmerLfo.start(now);
    this.isochronicLfo.start(now);

    this.recalculateNormalization();
  }

  private stopToneNodes() {
    const oldOscLeft = this.oscLeft;
    const oldOscRight = this.oscRight;
    const oldSubOsc = this.subOsc;
    const oldSubOscRight = this.subOscRight;
    const oldHarmonicOsc = this.harmonicOsc;
    const oldHarmonicOscRight = this.harmonicOscRight;
    const oldHarmonicAirLeft = this.harmonicAirLeft;
    const oldHarmonicAirRight = this.harmonicAirRight;
    const oldStereoShimmerLfo = this.stereoShimmerLfo;
    const oldIsochronicLfo = this.isochronicLfo;
    const oldToneGain = this.toneGain;

    this.oscLeft = null;
    this.oscRight = null;
    this.subOsc = null;
    this.subOscRight = null;
    this.harmonicOsc = null;
    this.harmonicOscRight = null;
    this.harmonicAirLeft = null;
    this.harmonicAirRight = null;
    this.stereoShimmerLfo = null;
    this.isochronicLfo = null;
    this.toneGain = null;
    this.harmonicGain = null;
    this.harmonicGainRight = null;
    this.subFilterRight = null;

    const allOldOscs = [
      oldOscLeft,
      oldOscRight,
      oldSubOsc,
      oldSubOscRight,
      oldHarmonicOsc,
      oldHarmonicOscRight,
      oldHarmonicAirLeft,
      oldHarmonicAirRight,
      oldStereoShimmerLfo,
      oldIsochronicLfo,
    ];

    if (!oldToneGain || !this.ctx) {
      allOldOscs.forEach((o) => {
        try { o?.stop(); } catch {}
      });
      return;
    }

    try {
      const now = this.ctx.currentTime;
      const releaseTime = 0.035; // 35ms sample-accurate linear crossfade to silence
      oldToneGain.gain.cancelScheduledValues(now);
      oldToneGain.gain.setValueAtTime(Math.max(0.00001, oldToneGain.gain.value), now);
      oldToneGain.gain.linearRampToValueAtTime(0.00001, now + releaseTime);

      const stopTime = now + releaseTime + 0.005; // Stop on hardware clock after reaching true zero-crossing silence
      allOldOscs.forEach((o) => {
        try { o?.stop(stopTime); } catch {}
      });

      setTimeout(() => {
        try {
          allOldOscs.forEach((o) => {
            try { o?.disconnect(); } catch {}
          });
          oldToneGain?.disconnect();
        } catch {
          // ignore cleanup errors
        }
      }, Math.round((releaseTime + 0.02) * 1000));
    } catch {
      allOldOscs.forEach((o) => {
        try { o?.stop(); } catch {}
      });
    }
  }

  // Tibetan Bell Strike (Physical Synthesis)
  public strikeTibetanBowl() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const fundamental = this.baseFreq;

    // Frequencies of singing bowl partials: 1.0, 2.76, 5.4, 8.93
    const partials = [
      { ratio: 1.0, gain: 0.6, decay: 6.0 },
      { ratio: 2.76, gain: 0.3, decay: 4.5 },
      { ratio: 5.4, gain: 0.15, decay: 2.5 },
      { ratio: 8.93, gain: 0.08, decay: 1.5 },
    ];

    const bowlMaster = this.ctx.createGain();
    bowlMaster.gain.setValueAtTime(0.8, now);
    bowlMaster.connect(this.masterGain);

    partials.forEach(({ ratio, gain, decay }) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, now);

      // Subtle pitch bend at strike
      osc.frequency.exponentialRampToValueAtTime(fundamental * ratio * 0.998, now + decay);

      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(gain, now + 0.02);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(oscGain);
      oscGain.connect(bowlMaster);

      osc.start(now);
      osc.stop(now + decay + 0.1);
    });
  }

  // Sanctuary Singing Bowls guidance tones for Inhale / Hold / Exhale transitions
  public async playBreathCue(
    phase: 'inhale' | 'exhale' | 'hold',
    bowlTone: SanctuaryBowlTone = 'warm_tibetan'
  ) {
    try {
      await this.initContext();
    } catch {
      return;
    }
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }

    const now = this.ctx.currentTime;

    // Normalize base frequency into a warm, soothing singing-bowl register (190Hz - 460Hz)
    let bowlBase = Number.isFinite(this.baseFreq) && this.baseFreq > 0 ? this.baseFreq : 432;
    while (bowlBase > 460) bowlBase /= 2;
    while (bowlBase < 190) bowlBase *= 2;

    const toneOffset =
      bowlTone === 'deep_monastery'
        ? { pitchScale: 0.78, decayScale: 1.25, cutoffOffset: -360, crystalPure: false }
        : bowlTone === 'crystal_temple'
        ? { pitchScale: 1.0, decayScale: 1.12, cutoffOffset: 380, crystalPure: true }
        : { pitchScale: 1.0, decayScale: 1.0, cutoffOffset: 0, crystalPure: false };

    // Distinct Tibetan / Himalayan Sanctuary Bowl voicing per breath phase:
    // - inhale: warm heart-opening bowl (0.75 * base, e.g. 324Hz at 432Hz tuning)
    // - hold: gentle suspended rim shimmer (1.0 * base, e.g. 432Hz)
    // - exhale: deep grounding bass bowl (0.5 * base, e.g. 216Hz)
    const config =
      phase === 'inhale'
        ? {
            fundamental: bowlBase * 0.75 * toneOffset.pitchScale,
            attack: 0.065,
            decay: 3.1 * toneOffset.decayScale,
            peakGain: 0.24,
            filterCutoff: Math.max(900, 1850 + toneOffset.cutoffOffset),
            pitchSettle: 1.0015,
            partials: toneOffset.crystalPure
              ? [
                  { ratio: 1.0, gain: 0.62, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.34, decayScale: 0.98, detuneHz: 0.432 },
                  { ratio: 2.004, gain: 0.16, decayScale: 0.8, detuneHz: 0 },
                ]
              : [
                  { ratio: 1.0, gain: 0.56, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.34, decayScale: 0.96, detuneHz: 1.2 },
                  { ratio: 2.0, gain: 0.14, decayScale: 0.72, detuneHz: 0 },
                  { ratio: 2.756, gain: 0.11, decayScale: 0.54, detuneHz: 0.6 },
                ],
          }
        : phase === 'hold'
        ? {
            fundamental: bowlBase * toneOffset.pitchScale,
            attack: 0.11,
            decay: 2.5 * toneOffset.decayScale,
            peakGain: 0.17,
            filterCutoff: Math.max(850, 1650 + toneOffset.cutoffOffset),
            pitchSettle: 1.0,
            partials: toneOffset.crystalPure
              ? [
                  { ratio: 1.0, gain: 0.6, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.3, decayScale: 0.96, detuneHz: 0.432 },
                  { ratio: 1.5, gain: 0.12, decayScale: 0.7, detuneHz: 0 },
                ]
              : [
                  { ratio: 1.0, gain: 0.58, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.3, decayScale: 0.94, detuneHz: 0.8 },
                  { ratio: 2.756, gain: 0.08, decayScale: 0.48, detuneHz: 0 },
                ],
          }
        : {
            fundamental: bowlBase * 0.5 * toneOffset.pitchScale,
            attack: 0.055,
            decay: 3.8 * toneOffset.decayScale,
            peakGain: 0.27,
            filterCutoff: Math.max(760, 1380 + toneOffset.cutoffOffset),
            pitchSettle: 0.9965,
            partials: toneOffset.crystalPure
              ? [
                  { ratio: 1.0, gain: 0.64, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.34, decayScale: 0.97, detuneHz: 0.432 },
                  { ratio: 2.002, gain: 0.14, decayScale: 0.78, detuneHz: 0 },
                ]
              : [
                  { ratio: 1.0, gain: 0.62, decayScale: 1.0, detuneHz: 0 },
                  { ratio: 1.0, gain: 0.36, decayScale: 0.95, detuneHz: 0.9 },
                  { ratio: 1.5, gain: 0.16, decayScale: 0.78, detuneHz: 0 },
                  { ratio: 2.756, gain: 0.1, decayScale: 0.52, detuneHz: 0.4 },
                ],
          };

    const bowlBus = this.ctx.createGain();
    bowlBus.gain.setValueAtTime(config.peakGain, now);

    const warmthFilter = this.ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(config.filterCutoff, now);
    warmthFilter.Q.setValueAtTime(0.65, now);

    warmthFilter.connect(bowlBus);
    bowlBus.connect(this.masterGain);

    config.partials.forEach(({ ratio, gain, decayScale, detuneHz }) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const partialGain = this.ctx.createGain();

      const startFreq = Math.max(45, config.fundamental * ratio + detuneHz);
      const partialDecay = config.decay * decayScale;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, startFreq * config.pitchSettle),
        now + partialDecay
      );

      // Soft felt-mallet swell envelope with zero click
      partialGain.gain.setValueAtTime(0.0001, now);
      partialGain.gain.linearRampToValueAtTime(gain, now + config.attack);
      partialGain.gain.exponentialRampToValueAtTime(0.0001, now + partialDecay);

      osc.connect(partialGain);
      partialGain.connect(warmthFilter);

      osc.start(now);
      osc.stop(now + partialDecay + 0.08);
    });
  }

  // Soft Sanctuary Singing Bowl countdown rim tap for 3-2-1 breathwork preparation
  public async playCountdownTick(
    step: 3 | 2 | 1,
    bowlTone: SanctuaryBowlTone = 'warm_tibetan'
  ) {
    try {
      await this.initContext();
    } catch {
      return;
    }
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }

    const now = this.ctx.currentTime;

    // Normalize base frequency into the same singing-bowl register as playBreathCue (190Hz - 460Hz)
    let bowlBase = Number.isFinite(this.baseFreq) && this.baseFreq > 0 ? this.baseFreq : 432;
    while (bowlBase > 460) bowlBase /= 2;
    while (bowlBase < 190) bowlBase *= 2;

    const toneOffset =
      bowlTone === 'deep_monastery'
        ? { pitchScale: 0.78, decayScale: 1.15, cutoffOffset: -280, crystalPure: false }
        : bowlTone === 'crystal_temple'
        ? { pitchScale: 1.0, decayScale: 1.05, cutoffOffset: 340, crystalPure: true }
        : { pitchScale: 1.0, decayScale: 1.0, cutoffOffset: 0, crystalPure: false };

    // Gentle ascending progression on 3 -> 2 -> 1 leading naturally into the Inhale chime (0.75 * bowlBase)
    const stepPitchRatio = step === 3 ? 0.6 : step === 2 ? 0.667 : 0.72;
    const fundamental = bowlBase * stepPitchRatio * toneOffset.pitchScale;
    const attack = 0.018;
    const decay = 0.62 * toneOffset.decayScale;
    const peakGain = step === 1 ? 0.145 : 0.125;
    const filterCutoff = Math.max(850, 1550 + toneOffset.cutoffOffset);

    const partials = toneOffset.crystalPure
      ? [
          { ratio: 1.0, gain: 0.66, decayScale: 1.0, detuneHz: 0 },
          { ratio: 1.0, gain: 0.28, decayScale: 0.92, detuneHz: 0.432 },
          { ratio: 2.004, gain: 0.14, decayScale: 0.55, detuneHz: 0 },
        ]
      : [
          { ratio: 1.0, gain: 0.62, decayScale: 1.0, detuneHz: 0 },
          { ratio: 1.0, gain: 0.26, decayScale: 0.9, detuneHz: 0.9 },
          { ratio: 2.756, gain: 0.1, decayScale: 0.42, detuneHz: 0.4 },
        ];

    const tickBus = this.ctx.createGain();
    tickBus.gain.setValueAtTime(peakGain, now);

    const warmthFilter = this.ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(filterCutoff, now);
    warmthFilter.Q.setValueAtTime(0.6, now);

    warmthFilter.connect(tickBus);
    tickBus.connect(this.masterGain);

    partials.forEach(({ ratio, gain, decayScale, detuneHz }) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const partialGain = this.ctx.createGain();

      const startFreq = Math.max(60, fundamental * ratio + detuneHz);
      const partialDecay = decay * decayScale;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(55, startFreq * 0.999),
        now + partialDecay
      );

      partialGain.gain.setValueAtTime(0.0001, now);
      partialGain.gain.linearRampToValueAtTime(gain, now + attack);
      partialGain.gain.exponentialRampToValueAtTime(0.0001, now + partialDecay);

      osc.connect(partialGain);
      partialGain.connect(warmthFilter);

      osc.start(now);
      osc.stop(now + partialDecay + 0.05);
    });
  }

  // 432Hz Tuned Crystal Kalimba / Sound Harp Note
  public playKalimbaNote(freq: number, pan: number = 0) {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;

    // Stereo Panning
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);

    const noteMaster = this.ctx.createGain();
    noteMaster.gain.setValueAtTime(0.0001, now);
    noteMaster.gain.linearRampToValueAtTime(0.45, now + 0.008);
    noteMaster.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    if (panner) {
      noteMaster.connect(panner);
      panner.connect(this.masterGain);
    } else {
      noteMaster.connect(this.masterGain);
    }

    // Fundamental Body (Sine)
    const oscBody = this.ctx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(freq, now);
    oscBody.connect(noteMaster);

    // Metallic Tine Strike (Triangle partial)
    const oscTine = this.ctx.createOscillator();
    oscTine.type = 'triangle';
    oscTine.frequency.setValueAtTime(freq * 2.756, now);

    const tineGain = this.ctx.createGain();
    tineGain.gain.setValueAtTime(0.3, now);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    oscTine.connect(tineGain);
    tineGain.connect(noteMaster);

    // Crystalline Shimmer (Sine partial)
    const oscShimmer = this.ctx.createOscillator();
    oscShimmer.type = 'sine';
    oscShimmer.frequency.setValueAtTime(freq * 5.404, now);

    const shimmerGain = this.ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.12, now);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    oscShimmer.connect(shimmerGain);
    shimmerGain.connect(noteMaster);

    oscBody.start(now);
    oscTine.start(now);
    oscShimmer.start(now);

    oscBody.stop(now + 3.4);
    oscTine.stop(now + 3.4);
    oscShimmer.stop(now + 3.4);
  }

  /**
   * Enhanced Koshi Elemental Bamboo Chimes
   * Multi-reed bamboo wind chime cascade with stereo spread & delicate silver harmonics
   */
  public playKoshiElementalChimes() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    // French Koshi Aria / Ignis pentatonic scale in 432Hz tuning
    const notes = [
      { freq: 432.0, pan: -0.5, delay: 0 },
      { freq: 513.7, pan: 0.35, delay: 0.18 },
      { freq: 576.7, pan: -0.2, delay: 0.42 },
      { freq: 647.2, pan: 0.6, delay: 0.70 },
      { freq: 864.0, pan: 0.0, delay: 0.98 },
      { freq: 1027.4, pan: -0.4, delay: 1.25 },
    ];

    notes.forEach(({ freq, pan, delay }) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + delay;
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) panner.pan.setValueAtTime(pan, t);

      const chimeGain = this.ctx.createGain();
      chimeGain.gain.setValueAtTime(0.0001, t);
      chimeGain.gain.linearRampToValueAtTime(0.35, t + 0.006);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);

      if (panner) {
        chimeGain.connect(panner);
        panner.connect(this.masterGain);
      } else {
        chimeGain.connect(this.masterGain);
      }

      // Fundamental crystal tone
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t);
      osc1.connect(chimeGain);
      osc1.start(t);
      osc1.stop(t + 4.3);

      // Bamboo overtone shimmer
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.76, t);
      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.12, t);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc2.connect(overtoneGain);
      overtoneGain.connect(chimeGain);
      osc2.start(t);
      osc2.stop(t + 1.3);
    });
  }

  /**
   * Pure Quartz Crystal Singing Bowl (432Hz Heart / Crown Resonance)
   * Continuous crystal singing rim friction swell with binaural alpha wave bloom
   */
  public playCrystalSingingBowl(freq: number = 432) {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const bowlMaster = this.ctx.createGain();
    bowlMaster.gain.setValueAtTime(0.0001, now);
    // Smooth singing bowl friction rim swell
    bowlMaster.gain.linearRampToValueAtTime(0.55, now + 1.4);
    bowlMaster.gain.exponentialRampToValueAtTime(0.0001, now + 7.5);
    bowlMaster.connect(this.masterGain);

    // Left and Right binaural micro-detuned oscillators for natural crystalline shimmer
    const oscL = this.ctx.createOscillator();
    const oscR = this.ctx.createOscillator();
    const oscOvertone = this.ctx.createOscillator();

    oscL.type = 'sine';
    oscR.type = 'sine';
    oscOvertone.type = 'sine';

    oscL.frequency.setValueAtTime(freq, now);
    oscR.frequency.setValueAtTime(freq + 0.432, now); // 0.432Hz beating frequency
    oscOvertone.frequency.setValueAtTime(freq * 2.005, now);

    const panL = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const panR = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    if (panL) panL.pan.setValueAtTime(-0.6, now);
    if (panR) panR.pan.setValueAtTime(0.6, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);

    if (panL) {
      oscL.connect(panL);
      panL.connect(bowlMaster);
    } else {
      oscL.connect(bowlMaster);
    }

    if (panR) {
      oscR.connect(panR);
      panR.connect(bowlMaster);
    } else {
      oscR.connect(bowlMaster);
    }

    oscOvertone.connect(overtoneGain);
    overtoneGain.connect(bowlMaster);

    oscL.start(now);
    oscR.start(now);
    oscOvertone.start(now);

    oscL.stop(now + 7.8);
    oscR.stop(now + 7.8);
    oscOvertone.stop(now + 7.8);
  }

  /**
   * Sacred Ritual Bundle & Smudge Acoustic Experience
   * Herbal sage crackle ambience + grounding Tibetan altar bell + 432Hz crystal resonance
   */
  public playSacredBundleExperience() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;

    // 1. Strike grounding ceremonial singing bowl
    this.strikeTibetanBowl();

    // 2. Add herbal smudging fire crackle effect
    const bufferSize = this.ctx.sampleRate * 3.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      // Gentle intermittent organic ember crackle
      const isCrackle = Math.random() < 0.003;
      output[i] = isCrackle ? (Math.random() * 2 - 1) * 0.4 : (Math.random() * 2 - 1) * 0.02;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(2.2, now);

    const crackleGain = this.ctx.createGain();
    crackleGain.gain.setValueAtTime(0.0001, now);
    crackleGain.gain.linearRampToValueAtTime(0.28, now + 0.3);
    crackleGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

    whiteNoise.connect(filter);
    filter.connect(crackleGain);
    crackleGain.connect(this.masterGain);

    whiteNoise.start(now);
    whiteNoise.stop(now + 4.0);

    // 3. Shimmering high altar tingsha bells after 0.8s
    setTimeout(() => {
      if (!this.ctx || !this.masterGain) return;
      const t = this.ctx.currentTime;
      const bellOsc = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();

      bellOsc.type = 'sine';
      bellOsc.frequency.setValueAtTime(2160, t); // 432Hz * 5

      bellGain.gain.setValueAtTime(0.0001, t);
      bellGain.gain.linearRampToValueAtTime(0.25, t + 0.005);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);

      bellOsc.connect(bellGain);
      bellGain.connect(this.masterGain);

      bellOsc.start(t);
      bellOsc.stop(t + 4.6);
    }, 800);
  }

  /**
   * 432Hz Pure Tuning Fork Sound Sample
   * Laboratory weighted acoustic tuning fork strike with pristine sinusoidal sustain
   */
  public playTuningFork432() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const forkMaster = this.ctx.createGain();
    forkMaster.gain.setValueAtTime(0.0001, now);
    forkMaster.gain.linearRampToValueAtTime(0.6, now + 0.012);
    forkMaster.gain.exponentialRampToValueAtTime(0.0001, now + 6.8);
    forkMaster.connect(this.masterGain);

    // Pure 432.0 Hz Sine
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(432.0, now);
    osc.connect(forkMaster);

    // High metallic initial click (damping in 30ms)
    const clickOsc = this.ctx.createOscillator();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(432 * 6.2, now);
    const clickGain = this.ctx.createGain();
    clickGain.gain.setValueAtTime(0.35, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    clickOsc.connect(clickGain);
    clickGain.connect(forkMaster);

    osc.start(now);
    clickOsc.start(now);
    osc.stop(now + 7.0);
    clickOsc.stop(now + 0.1);
  }

  /**
   * Audiophile Stereo Soundstage & Separation Test
   */
  public playSoundstageSeparationTest() {
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const stages = [
      { freq: 216, pan: -0.9, delay: 0 },
      { freq: 324, pan: -0.4, delay: 0.35 },
      { freq: 432, pan: 0.0, delay: 0.70 },
      { freq: 540, pan: 0.4, delay: 1.05 },
      { freq: 864, pan: 0.9, delay: 1.40 },
    ];

    stages.forEach(({ freq, pan, delay }) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + delay;
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) panner.pan.setValueAtTime(pan, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);

      if (panner) {
        g.connect(panner);
        panner.connect(this.masterGain);
      } else {
        g.connect(this.masterGain);
      }

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + 2.6);
    });
  }

  // =========================================================================
  // ADAPTIVE MUSICAL MODE & SOLFEGGIO HARMONIC AMBIENT PADS
  // =========================================================================

  public setChordsVolume(vol: number) {
    this.chordsVolume = Math.max(0, Math.min(1, vol));
    if (this.chordsGain && this.ctx) {
      this.chordsGain.gain.setTargetAtTime(this.chordsVolume * 0.85, this.ctx.currentTime, 0.1);
    }
  }

  public getIsChordsPlaying(): boolean {
    return this.isChordsPlaying;
  }

  public isMusicalModeActive(): boolean {
    return this.isMusicalModeEnabled && this.isChordsPlaying;
  }

  public isMusicalModeConfigured(): boolean {
    return this.isMusicalModeEnabled;
  }

  public getMusicalModeVolume(): number {
    return this.chordsVolume;
  }

  public subscribeMusicalMode(cb: (enabled: boolean) => void): () => void {
    this.musicalModeListeners.add(cb);
    try {
      cb(this.isMusicalModeEnabled);
    } catch {}
    return () => {
      this.musicalModeListeners.delete(cb);
    };
  }

  public setMusicalMode(enabled: boolean, volume?: number) {
    this.isMusicalModeEnabled = enabled;
    if (volume !== undefined) {
      this.setChordsVolume(volume);
    }
    this.musicalModeListeners.forEach((cb) => {
      try {
        cb(enabled);
      } catch {}
    });
    if (enabled) {
      // Only start ambient chords immediately if main playback is already active;
      // otherwise wait until the user explicitly presses Play.
      if (this.isPlaying && !this.isChordsPlaying) {
        this.startAmbientChords();
      }
    } else {
      if (this.isChordsPlaying) {
        this.stopAmbientChords();
      }
    }
  }

  public setMusicalModeVolume(vol: number) {
    this.setChordsVolume(vol);
  }

  /**
   * Derives a rich, 4-chord ethereal Solfeggio harmonic progression
   * attuned to any arbitrary carrier frequency f0 (e.g. 174, 285, 396, 417, 432, 528, 639, 741, 852, 963Hz).
   * Automatically normalizes the fundamental root into an acoustically comfortable pad register (120Hz - 260Hz).
   */
  public getSolfeggioHarmonicChords(freq: number): number[][] {
    let root = Number.isFinite(freq) && freq > 0 ? freq : 432;
    while (root > 260) root /= 2;
    while (root < 120) root *= 2;

    // Pure consonant harmonic interval ratios
    // Chord 1: Tonic Celestial Sus2/9th (Root, 9th, 5th, Octave)
    const chord1 = [
      Math.round(root * 100) / 100,
      Math.round(root * (9 / 8) * 100) / 100,
      Math.round(root * 1.5 * 100) / 100,
      Math.round(root * 2.0 * 100) / 100,
    ];

    // Chord 2: Subdominant Healing 4th/6th (4th, 5th, 6th, Octave+4th)
    const chord2 = [
      Math.round(root * (4 / 3) * 100) / 100,
      Math.round(root * 1.5 * 100) / 100,
      Math.round(root * (5 / 3) * 100) / 100,
      Math.round(root * (8 / 3) * 100) / 100,
    ];

    // Chord 3: Deep Resonant Minor 7th / Heart (Root, Minor 3rd, 5th, Minor 7th)
    const chord3 = [
      Math.round(root * 100) / 100,
      Math.round(root * 1.2 * 100) / 100,
      Math.round(root * 1.5 * 100) / 100,
      Math.round(root * 1.8 * 100) / 100,
    ];

    // Chord 4: Grounding Sacred Release (Sub-5th, Root, Major 3rd, 5th)
    const chord4 = [
      Math.round(root * 0.75 * 100) / 100,
      Math.round(root * 100) / 100,
      Math.round(root * 1.25 * 100) / 100,
      Math.round(root * 1.5 * 100) / 100,
    ];

    return [chord1, chord2, chord3, chord4];
  }

  public getSolfeggioKeyName(freq: number): string {
    const rounded = Math.round(freq);
    if (rounded === 432) return '432Hz Cosmic A';
    if (rounded === 528) return '528Hz Transformation C';
    if (rounded === 639) return '639Hz Heart Connection Eb';
    if (rounded === 396) return '396Hz Root Liberation G';
    if (rounded === 417) return '417Hz Sacral Clearing G#';
    if (rounded === 741) return '741Hz Intuitive Expression F#';
    if (rounded === 852) return '852Hz Third Eye Awakening Ab';
    if (rounded === 963) return '963Hz Crown Oneness B';
    if (rounded === 174) return '174Hz Physical Foundation F';
    if (rounded === 285) return '285Hz Cellular Regeneration D';
    return `${rounded}Hz Harmonic Resonance`;
  }

  public getMusicalModeStyle(): MusicalModeStyle {
    return this.musicalModeStyle;
  }

  public subscribeMusicalModeStyle(cb: (style: MusicalModeStyle) => void): () => void {
    this.musicalStyleListeners.add(cb);
    try {
      cb(this.musicalModeStyle);
    } catch {}
    return () => {
      this.musicalStyleListeners.delete(cb);
    };
  }

  public setMusicalModeStyle(style: MusicalModeStyle) {
    this.musicalModeStyle = style;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('aura_musical_mode_style', style);
      }
    } catch {}
    this.musicalStyleListeners.forEach((cb) => {
      try {
        cb(style);
      } catch {}
    });
    if (this.isChordsPlaying) {
      this.reharmonizeChords();
    } else {
      this.notifyProceduralStatusListeners();
    }
  }

  public getProceduralMusicStatus(): ProceduralMusicStatus {
    const waveCfg = BRAINWAVE_MODES[this.brainwaveMode] || BRAINWAVE_MODES.alpha_healing;
    const voiceMetaMap: Record<
      ResolvedMusicalVoice,
      { label: string; left: string; right: string }
    > = {
      sanctuary_ensemble: {
        label: '6-Voice L/R Sanctuary Ensemble',
        left: 'Celestial Harp · Ocarina · Kalimba',
        right: 'Handpan · Bass Flute · Koshi & Cello',
      },
      duo_harp_handpan: {
        label: 'Celestial Harp × Sanctuary Handpan',
        left: 'Celestial Harp',
        right: 'Sanctuary Handpan',
      },
      duo_ocarina_flute: {
        label: 'Ocarina Lullaby × Bass Native Flute',
        left: 'Ocarina Lullaby',
        right: 'Bass Native Flute',
      },
      duo_kalimba_koshi: {
        label: 'Warm Kalimba × Koshi & Cello',
        left: 'Warm Kalimba',
        right: 'Koshi Chimes & Cello',
      },
      duo_harp_huaca: {
        label: 'Celestial Harp × Huaca Vessel Flute',
        left: 'Celestial Harp',
        right: 'Huaca Vessel Flute',
      },
      duo_kalimba_handpan: {
        label: 'Warm Kalimba × Sanctuary Handpan',
        left: 'Warm Kalimba',
        right: 'Sanctuary Handpan',
      },
      duo_ocarina_koshi: {
        label: 'Ocarina Lullaby × Koshi & Cello',
        left: 'Ocarina Lullaby',
        right: 'Koshi Chimes & Cello',
      },
      ethereal_pads: {
        label: 'Ethereal Pads & Warm Strings',
        left: 'Harmonic Pad Spread',
        right: 'Warm String Swells',
      },
      celestial_harp: {
        label: 'Celestial Concert Harp',
        left: 'Celestial Harp Arpeggios',
        right: 'Warm Harmonic Pads',
      },
      sanctuary_handpan: {
        label: 'Sanctuary Handpan',
        left: 'Warm Harmonic Pads',
        right: 'Sanctuary Handpan',
      },
      warm_kalimba: {
        label: 'Warm Kalimba & Velvet Rhodes',
        left: 'Warm Kalimba',
        right: 'Harmonic Pad Swell',
      },
      koshi_cello: {
        label: 'Koshi Chimes & Deep Cello',
        left: 'Warm String Pad',
        right: 'Koshi Chimes & Cello',
      },
      ocarina_lullaby: {
        label: 'Ocarina Lullaby',
        left: 'Ocarina Lullaby',
        right: 'Subtle Pad Echo',
      },
      pads_and_ocarina: {
        label: 'Pads + Ocarina Lullaby',
        left: 'Ocarina Lullaby',
        right: 'Ethereal String Swell',
      },
      native_bass_flute: {
        label: 'Bass Native Flute',
        left: 'Subtle Pad Echo',
        right: 'Bass Native Flute',
      },
      pads_and_bass_flute: {
        label: 'Pads + Bass Native Flute',
        left: 'Ethereal String Swell',
        right: 'Bass Native Flute',
      },
      huaca: {
        label: 'Huaca Vessel Flute',
        left: 'Huaca Drone Chamber',
        right: 'Huaca Melody Chamber',
      },
      pads_and_huaca: {
        label: 'Pads + Huaca Flute',
        left: 'Ethereal String Swell',
        right: 'Huaca Vessel Flute',
      },
    };
    const meta = voiceMetaMap[this.activeResolvedVoice] || voiceMetaMap.duo_harp_handpan;
    return {
      style: this.musicalModeStyle,
      activeVoice: this.activeResolvedVoice,
      activeVoiceLabel: meta.label,
      leftInstrument: meta.left,
      rightInstrument: meta.right,
      waveMode: this.brainwaveMode,
      waveName: waveCfg.name,
      beatHz: waveCfg.beatHz,
      motifName: this.activeMotifName,
    };
  }

  public subscribeProceduralMusicStatus(cb: (status: ProceduralMusicStatus) => void): () => void {
    this.proceduralStatusListeners.add(cb);
    try {
      cb(this.getProceduralMusicStatus());
    } catch {}
    return () => {
      this.proceduralStatusListeners.delete(cb);
    };
  }

  private notifyProceduralStatusListeners() {
    const status = this.getProceduralMusicStatus();
    this.proceduralStatusListeners.forEach((cb) => {
      try {
        cb(status);
      } catch {}
    });
  }

  public shuffleProceduralMusic() {
    if (this.isChordsPlaying) {
      this.reharmonizeChords();
    } else {
      this.pickWaveSyncedVoice(true);
      this.notifyProceduralStatusListeners();
    }
  }

  private clearMelodyTimers() {
    if (this.melodyInterval) {
      clearInterval(this.melodyInterval);
      this.melodyInterval = null;
    }
    this.melodyTimeouts.forEach((tid) => clearTimeout(tid));
    this.melodyTimeouts.clear();
  }

  private stopScheduledMelodySources(releaseNowSec?: number) {
    if (this.scheduledMelodySources.length === 0) return;
    const stopAt =
      releaseNowSec !== undefined
        ? releaseNowSec
        : this.ctx
        ? this.ctx.currentTime + 0.04
        : 0;
    this.scheduledMelodySources.forEach(({ source }) => {
      try {
        source.stop(stopAt);
      } catch {}
    });
    this.scheduledMelodySources = [];
  }

  private getWaveMusicProfile(mode: BrainwaveMode) {
    // Blending Sanctuary Mix (Harp, Handpan, Koshi/Cello, Pads) & Organic Folk (Ocarina, Bass Flute, Huaca, Kalimba)
    // across balanced Left/Right stereo duos + full 6-voice ensemble
    switch (mode) {
      case 'delta_sleep':
        return {
          tempoScale: 1.28,
          chordIntervalMs: 8800,
          lfoHz: 3.5 / 8, // 0.4375Hz slow delta cradle breath
          lfoDepth: 0.13,
          filterCeiling: 1480,
          weightedVoices: [
            'duo_harp_handpan',
            'duo_ocarina_flute',
            'duo_kalimba_koshi',
            'duo_harp_huaca',
            'duo_kalimba_handpan',
            'duo_ocarina_koshi',
            'sanctuary_ensemble',
          ] as ResolvedMusicalVoice[],
          ocarinaScale: [1.0, 1.125, 1.25, 1.333, 1.5, 1.667],
          fluteScale: [1.0, 1.2, 1.333, 1.5, 1.8],
          huacaScale: [1.0, 1.2, 1.333, 1.5, 1.667],
        };
      case 'theta_meditation':
        return {
          tempoScale: 1.14,
          chordIntervalMs: 8000,
          lfoHz: 6.0 / 8, // 0.75Hz theta meditative pulse
          lfoDepth: 0.14,
          filterCeiling: 1720,
          weightedVoices: [
            'duo_harp_huaca',
            'duo_ocarina_flute',
            'sanctuary_ensemble',
            'duo_kalimba_handpan',
            'duo_harp_handpan',
            'duo_kalimba_koshi',
            'duo_ocarina_koshi',
          ] as ResolvedMusicalVoice[],
          ocarinaScale: [1.0, 1.2, 1.333, 1.5, 1.8, 2.0],
          fluteScale: [1.0, 1.2, 1.333, 1.5, 1.667, 1.8, 2.0],
          huacaScale: [1.0, 1.125, 1.2, 1.333, 1.5, 1.8],
        };
      case 'alpha_flow':
        return {
          tempoScale: 0.92,
          chordIntervalMs: 6500,
          lfoHz: 8.5 / 8, // 1.0625Hz smooth flow shimmer
          lfoDepth: 0.11,
          filterCeiling: 2100,
          weightedVoices: [
            'duo_harp_handpan',
            'duo_kalimba_handpan',
            'sanctuary_ensemble',
            'duo_kalimba_koshi',
            'duo_ocarina_koshi',
            'duo_harp_huaca',
            'duo_ocarina_flute',
          ] as ResolvedMusicalVoice[],
          ocarinaScale: [1.0, 1.125, 1.25, 1.5, 1.667, 2.0],
          fluteScale: [1.0, 1.2, 1.333, 1.5, 1.8, 2.0],
          huacaScale: [1.0, 1.125, 1.333, 1.5, 1.667, 2.0],
        };
      case 'pure_432':
        return {
          tempoScale: 1.06,
          chordIntervalMs: 7600,
          lfoHz: 0.1, // 10s heart coherence breath
          lfoDepth: 0.1,
          filterCeiling: 2200,
          weightedVoices: [
            'duo_harp_handpan',
            'sanctuary_ensemble',
            'duo_kalimba_koshi',
            'duo_ocarina_flute',
            'duo_harp_huaca',
            'duo_ocarina_koshi',
            'duo_kalimba_handpan',
          ] as ResolvedMusicalVoice[],
          ocarinaScale: [1.0, 1.125, 1.25, 1.333, 1.5, 1.667, 2.0],
          fluteScale: [1.0, 1.2, 1.333, 1.5, 1.8, 2.0],
          huacaScale: [1.0, 1.125, 1.25, 1.333, 1.5, 1.667, 2.0],
        };
      case 'alpha_healing':
      default:
        return {
          tempoScale: 1.0,
          chordIntervalMs: 7000,
          lfoHz: 10.0 / 8, // 1.25Hz alpha healing pulse
          lfoDepth: 0.11,
          filterCeiling: 1950,
          weightedVoices: [
            'duo_harp_handpan',
            'duo_kalimba_koshi',
            'duo_ocarina_flute',
            'sanctuary_ensemble',
            'duo_kalimba_handpan',
            'duo_harp_huaca',
            'duo_ocarina_koshi',
          ] as ResolvedMusicalVoice[],
          ocarinaScale: [1.0, 1.125, 1.25, 1.333, 1.5, 1.667],
          fluteScale: [1.0, 1.2, 1.333, 1.5, 1.8, 2.0],
          huacaScale: [1.0, 1.125, 1.2, 1.333, 1.5, 1.667],
        };
    }
  }

  private pickWaveSyncedVoice(avoidRepeat: boolean = false): ResolvedMusicalVoice {
    if (this.musicalModeStyle !== 'wave_adaptive') {
      this.activeResolvedVoice = this.musicalModeStyle;
      return this.activeResolvedVoice;
    }
    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const pool = profile.weightedVoices;
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    if (avoidRepeat && pool.length > 1) {
      for (let attempt = 0; attempt < 5 && candidate === this.activeResolvedVoice; attempt++) {
        candidate = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    this.activeResolvedVoice = candidate;
    return candidate;
  }

  private syncWaveModulationBus(immediate: boolean = false) {
    if (!this.ctx || !this.musicWaveLfo || !this.musicWaveLfoDepth) return;
    const now = this.ctx.currentTime;
    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const tc = immediate ? 0.05 : 0.45;
    this.musicWaveLfo.frequency.setTargetAtTime(profile.lfoHz, now, tc);
    this.musicWaveLfoDepth.gain.setTargetAtTime(profile.lfoDepth, now, tc);
  }

  /**
   * Ceramic / Clay Ocarina Lullaby Synthesizer (432Hz-attuned Helmholtz resonator voice)
   * Plays gentle, pure clay-flute lullaby phrases with soft breath chiff & delicate vibrato.
   */
  private triggerOcarinaNote(
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number = 0.24,
    pan: number = 0,
    atTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    if (!this.ctx) return;
    const t = Math.max(this.ctx.currentTime, atTime ?? this.ctx.currentTime);
    const safeFreq = Math.min(1150, Math.max(180, freq));

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, t);
    noteGain.gain.linearRampToValueAtTime(volume, t + 0.085);
    noteGain.gain.setValueAtTime(volume * 0.92, t + Math.max(0.15, durationSec * 0.55));
    noteGain.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);

    const clayFilter = this.ctx.createBiquadFilter();
    clayFilter.type = 'lowpass';
    clayFilter.frequency.setValueAtTime(Math.min(1800, safeFreq * 2.8), t);
    clayFilter.Q.setValueAtTime(0.8, t);

    if (panner) {
      clayFilter.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(targetNode);
    } else {
      clayFilter.connect(noteGain);
      noteGain.connect(targetNode);
    }

    // Main Helmholtz fundamental
    const mainOsc = this.ctx.createOscillator();
    mainOsc.type = 'sine';
    // Gentle breath pitch scoop into stable tone
    mainOsc.frequency.setValueAtTime(safeFreq * 0.985, t);
    mainOsc.frequency.exponentialRampToValueAtTime(safeFreq, t + 0.06);

    // Subtle 2nd ceramic cavity harmonic (~7%)
    const overtoneOsc = this.ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(safeFreq * 2, t);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.075, t);

    // Expressive lullaby vibrato ramping in after onset
    const vibLfo = this.ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(4.2, t);
    const vibDepth = this.ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, t);
    vibDepth.gain.linearRampToValueAtTime(safeFreq * 0.006, t + 0.35);
    vibLfo.connect(vibDepth);
    vibDepth.connect(mainOsc.frequency);

    // Soft breath chiff on note onset (filtered noise puff)
    const puffLen = Math.floor(this.ctx.sampleRate * 0.14);
    const puffBuf = this.createPinkNoiseBuffer(puffLen);
    const puffSrc = this.ctx.createBufferSource();
    puffSrc.buffer = puffBuf;
    const puffFilter = this.ctx.createBiquadFilter();
    puffFilter.type = 'bandpass';
    puffFilter.frequency.setValueAtTime(Math.min(2000, safeFreq * 1.4), t);
    puffFilter.Q.setValueAtTime(2.6, t);
    const puffGain = this.ctx.createGain();
    puffGain.gain.setValueAtTime(0.0001, t);
    puffGain.gain.linearRampToValueAtTime(0.06, t + 0.025);
    puffGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);

    mainOsc.connect(clayFilter);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(clayFilter);
    puffSrc.connect(puffFilter);
    puffFilter.connect(puffGain);
    puffGain.connect(clayFilter);

    mainOsc.start(t);
    overtoneOsc.start(t);
    vibLfo.start(t);
    puffSrc.start(t);

    const endAudio = t + durationSec + 0.08;
    mainOsc.stop(endAudio);
    overtoneOsc.stop(endAudio);
    vibLfo.stop(endAudio);
    puffSrc.stop(t + 0.15);

    if (sourceTracker) {
      sourceTracker.push(
        { source: mainOsc, endTimeAudio: endAudio },
        { source: overtoneOsc, endTimeAudio: endAudio },
        { source: vibLfo, endTimeAudio: endAudio },
        { source: puffSrc, endTimeAudio: t + 0.15 }
      );
    }
  }

  private scheduleOcarinaLullabyPhrase(
    targetNode: AudioNode,
    gainScale: number = 0.24,
    trackWithMelodySet: boolean = true,
    isStillActive?: () => boolean,
    phraseStartTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>,
    panCenter?: number
  ) {
    if (!this.ctx) return;

    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const tempoScale = profile.tempoScale;

    // Normalize root into warm sweet Alto Ocarina register (280Hz - 440Hz)
    let root = Number.isFinite(this.baseFreq) && this.baseFreq > 0 ? this.baseFreq : 432;
    while (root > 440) root /= 2;
    while (root < 280) root *= 2;
    // At 432Hz, warm sub-5th 324Hz keeps lullaby notes plush & tender (324Hz - 540Hz)
    const lullabyRoot = root > 390 ? root * 0.75 : root;

    const CURATED_LULLABIES: Array<{
      name: string;
      notes: Array<{ ratio: number; dur: number; stepDelayMs: number }>;
    }> = [
      {
        name: 'Starlight Cradle',
        notes: [
          { ratio: 1.0, dur: 1.05, stepDelayMs: 0 },
          { ratio: 1.0, dur: 1.05, stepDelayMs: 920 },
          { ratio: 1.5, dur: 1.15, stepDelayMs: 1840 },
          { ratio: 1.5, dur: 1.15, stepDelayMs: 2780 },
          { ratio: 1.667, dur: 1.1, stepDelayMs: 3720 },
          { ratio: 1.667, dur: 1.05, stepDelayMs: 4620 },
          { ratio: 1.5, dur: 2.2, stepDelayMs: 5520 },
        ],
      },
      {
        name: 'Moonlit Drift',
        notes: [
          { ratio: 1.333, dur: 1.0, stepDelayMs: 0 },
          { ratio: 1.333, dur: 1.0, stepDelayMs: 900 },
          { ratio: 1.25, dur: 1.05, stepDelayMs: 1800 },
          { ratio: 1.25, dur: 1.05, stepDelayMs: 2700 },
          { ratio: 1.125, dur: 1.1, stepDelayMs: 3600 },
          { ratio: 1.125, dur: 1.0, stepDelayMs: 4520 },
          { ratio: 1.0, dur: 2.4, stepDelayMs: 5440 },
        ],
      },
      {
        name: 'Whispering Meadows',
        notes: [
          { ratio: 1.0, dur: 1.2, stepDelayMs: 0 },
          { ratio: 1.25, dur: 1.15, stepDelayMs: 1050 },
          { ratio: 1.5, dur: 1.35, stepDelayMs: 2100 },
          { ratio: 1.333, dur: 1.1, stepDelayMs: 3300 },
          { ratio: 1.25, dur: 1.1, stepDelayMs: 4280 },
          { ratio: 1.125, dur: 1.15, stepDelayMs: 5250 },
          { ratio: 1.0, dur: 2.4, stepDelayMs: 6250 },
        ],
      },
      {
        name: 'Lantern Lullaby',
        notes: [
          { ratio: 1.25, dur: 1.15, stepDelayMs: 0 },
          { ratio: 1.5, dur: 1.1, stepDelayMs: 1000 },
          { ratio: 1.333, dur: 1.15, stepDelayMs: 1980 },
          { ratio: 1.125, dur: 1.2, stepDelayMs: 3000 },
          { ratio: 1.25, dur: 1.15, stepDelayMs: 4100 },
          { ratio: 1.0, dur: 2.5, stepDelayMs: 5150 },
        ],
      },
      {
        name: 'Cloud Harbor',
        notes: [
          { ratio: 1.5, dur: 1.2, stepDelayMs: 0 },
          { ratio: 1.333, dur: 1.05, stepDelayMs: 1100 },
          { ratio: 1.25, dur: 1.15, stepDelayMs: 2050 },
          { ratio: 1.5, dur: 1.3, stepDelayMs: 3100 },
          { ratio: 1.125, dur: 1.15, stepDelayMs: 4300 },
          { ratio: 1.0, dur: 2.6, stepDelayMs: 5350 },
        ],
      },
    ];

    // 50% curated lullaby motif (picked randomly) / 50% procedural wave-synced lullaby walk
    let chosenName = '';
    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number }> = [];
    if (Math.random() < 0.55) {
      const picked = CURATED_LULLABIES[Math.floor(Math.random() * CURATED_LULLABIES.length)];
      chosenName = picked.name;
      phraseNotes = picked.notes;
    } else {
      const scale = profile.ocarinaScale;
      const noteCount = 6 + Math.floor(Math.random() * 2); // 6-7 gentle notes
      let scaleIdx = Math.random() < 0.5 ? 0 : Math.min(scale.length - 1, 2 + Math.floor(Math.random() * 2));
      let elapsedMs = 0;
      chosenName = 'Procedural Wave Lullaby';
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 2.3 : 0.95 + Math.random() * 0.4;
        phraseNotes.push({ ratio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round((880 + Math.random() * 280));
        // Gentle stepwise cradle contour (-1, 0, or +1 step)
        const step = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    this.activeMotifName = chosenName;
    this.melodyStep++;
    this.notifyProceduralStatusListeners();

    phraseNotes.forEach((n, idx) => {
      const scaledDelayMs = Math.round(n.stepDelayMs * tempoScale);
      const scaledDur = n.dur * tempoScale;
      const sway = Math.sin(idx * 0.7 + Math.random() * 0.4) * 0.24;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      const noteVol = gainScale * (0.9 + Math.random() * 0.16);

      if (phraseStartTime !== undefined) {
        const noteAt = phraseStartTime + scaledDelayMs / 1000;
        this.triggerOcarinaNote(
          lullabyRoot * n.ratio,
          scaledDur,
          targetNode,
          noteVol,
          pan,
          noteAt,
          sourceTracker
        );
      } else {
        const tid = window.setTimeout(() => {
          if (trackWithMelodySet) this.melodyTimeouts.delete(tid);
          if (isStillActive && !isStillActive()) return;
          this.triggerOcarinaNote(
            lullabyRoot * n.ratio,
            scaledDur,
            targetNode,
            noteVol,
            pan,
            undefined,
            sourceTracker
          );
        }, scaledDelayMs);
        if (trackWithMelodySet) this.melodyTimeouts.add(tid);
      }
    });
  }

  /**
   * Bass Native American Style Cedar Flute Synthesizer
   * Deep low-register minor pentatonic phrasing (e.g., 144Hz - 288Hz in 432Hz tuning)
   * with authentic slow-air breathiness, upward scoop ornamentation & warm cedar resonance.
   */
  private triggerBassNativeFluteNote(
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number = 0.28,
    pan: number = 0,
    withScoop: boolean = true,
    atTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    if (!this.ctx) return;
    const t = Math.max(this.ctx.currentTime, atTime ?? this.ctx.currentTime);
    const safeFreq = Math.min(520, Math.max(96, freq));

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, t);
    noteGain.gain.linearRampToValueAtTime(volume, t + 0.22);
    noteGain.gain.setValueAtTime(volume * 0.88, t + Math.max(0.35, durationSec * 0.6));
    noteGain.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);

    // Cedarwood acoustic bore resonance low-pass
    const cedarFilter = this.ctx.createBiquadFilter();
    cedarFilter.type = 'lowpass';
    cedarFilter.frequency.setValueAtTime(Math.min(1150, safeFreq * 4.2), t);
    cedarFilter.Q.setValueAtTime(1.3, t);

    if (panner) {
      cedarFilter.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(targetNode);
    } else {
      cedarFilter.connect(noteGain);
      noteGain.connect(targetNode);
    }

    // Fundamental pipe tone
    const oscFund = this.ctx.createOscillator();
    oscFund.type = 'sine';
    if (withScoop) {
      oscFund.frequency.setValueAtTime(safeFreq * 0.92, t);
      oscFund.frequency.exponentialRampToValueAtTime(safeFreq, t + 0.085);
    } else {
      oscFund.frequency.setValueAtTime(safeFreq, t);
    }

    // Warm hollow wood 2nd harmonic (soft triangle)
    const oscWood2 = this.ctx.createOscillator();
    oscWood2.type = 'triangle';
    oscWood2.frequency.setValueAtTime(safeFreq * 2, t);
    if (withScoop) {
      oscWood2.frequency.setValueAtTime(safeFreq * 2 * 0.92, t);
      oscWood2.frequency.exponentialRampToValueAtTime(safeFreq * 2, t + 0.085);
    }
    const wood2Gain = this.ctx.createGain();
    wood2Gain.gain.setValueAtTime(0.18, t);

    // Gentle 3rd harmonic air richness
    const oscWood3 = this.ctx.createOscillator();
    oscWood3.type = 'sine';
    oscWood3.frequency.setValueAtTime(safeFreq * 3, t);
    const wood3Gain = this.ctx.createGain();
    wood3Gain.gain.setValueAtTime(0.045, t);

    // Deep meditative breath vibrato
    const vibLfo = this.ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(3.4, t);
    const vibDepth = this.ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, t);
    vibDepth.gain.linearRampToValueAtTime(safeFreq * 0.0085, t + 0.5);
    vibLfo.connect(vibDepth);
    vibDepth.connect(oscFund.frequency);

    // Slow Air Chamber fipple breath noise texture
    const airBuf = this.createPinkNoiseBuffer(Math.floor(this.ctx.sampleRate * Math.min(4.2, durationSec + 0.1)));
    const airSrc = this.ctx.createBufferSource();
    airSrc.buffer = airBuf;
    const airFilter = this.ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(Math.min(950, safeFreq * 3.1), t);
    airFilter.Q.setValueAtTime(1.6, t);
    const airGain = this.ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, t);
    airGain.gain.linearRampToValueAtTime(0.095, t + 0.18);
    airGain.gain.exponentialRampToValueAtTime(0.018, t + durationSec);

    oscFund.connect(cedarFilter);
    oscWood2.connect(wood2Gain);
    wood2Gain.connect(cedarFilter);
    oscWood3.connect(wood3Gain);
    wood3Gain.connect(cedarFilter);
    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(cedarFilter);

    oscFund.start(t);
    oscWood2.start(t);
    oscWood3.start(t);
    vibLfo.start(t);
    airSrc.start(t);

    const endAudio = t + durationSec + 0.1;
    oscFund.stop(endAudio);
    oscWood2.stop(endAudio);
    oscWood3.stop(endAudio);
    vibLfo.stop(endAudio);
    airSrc.stop(t + durationSec + 0.08);

    if (sourceTracker) {
      sourceTracker.push(
        { source: oscFund, endTimeAudio: endAudio },
        { source: oscWood2, endTimeAudio: endAudio },
        { source: oscWood3, endTimeAudio: endAudio },
        { source: vibLfo, endTimeAudio: endAudio },
        { source: airSrc, endTimeAudio: t + durationSec + 0.08 }
      );
    }
  }

  private scheduleBassNativeFlutePhrase(
    targetNode: AudioNode,
    gainScale: number = 0.28,
    trackWithMelodySet: boolean = true,
    isStillActive?: () => boolean,
    phraseStartTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>,
    panCenter?: number
  ) {
    if (!this.ctx) return;

    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const tempoScale = profile.tempoScale;

    // Deep Bass Native American Flute register (130Hz - 216Hz; 144Hz Low D for 432Hz tuning!)
    let root = Number.isFinite(this.baseFreq) && this.baseFreq > 0 ? this.baseFreq : 432;
    while (root > 220) root /= 2;
    while (root < 110) root *= 2;
    const bassRoot = root > 190 ? root * (2 / 3) : root; // 432 -> 216 -> 144Hz deep cedar bass

    // Minor Pentatonic Native American Flute Mode 1 & Mode 4 phrases
    const CURATED_NATIVE_PHRASES: Array<{
      name: string;
      notes: Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }>;
    }> = [
      {
        name: 'Redwood Canyon Call',
        notes: [
          { ratio: 1.0, dur: 2.0, stepDelayMs: 0, scoop: true },
          { ratio: 1.2, dur: 1.3, stepDelayMs: 1750, scoop: false },
          { ratio: 1.333, dur: 1.5, stepDelayMs: 2850, scoop: true },
          { ratio: 1.5, dur: 2.3, stepDelayMs: 4150, scoop: true },
          { ratio: 1.2, dur: 1.4, stepDelayMs: 6200, scoop: false },
          { ratio: 1.0, dur: 2.8, stepDelayMs: 7400, scoop: false },
        ],
      },
      {
        name: 'High Mesa Spirit',
        notes: [
          { ratio: 1.5, dur: 1.7, stepDelayMs: 0, scoop: true },
          { ratio: 1.8, dur: 1.4, stepDelayMs: 1500, scoop: true },
          { ratio: 2.0, dur: 2.1, stepDelayMs: 2700, scoop: false },
          { ratio: 1.5, dur: 1.5, stepDelayMs: 4650, scoop: false },
          { ratio: 1.333, dur: 1.6, stepDelayMs: 5950, scoop: true },
          { ratio: 1.0, dur: 3.1, stepDelayMs: 7350, scoop: false },
        ],
      },
      {
        name: 'Cedar Twilight Breath',
        notes: [
          { ratio: 1.0, dur: 1.8, stepDelayMs: 0, scoop: true },
          { ratio: 1.5, dur: 1.8, stepDelayMs: 1650, scoop: true },
          { ratio: 1.333, dur: 1.3, stepDelayMs: 3300, scoop: false },
          { ratio: 1.2, dur: 1.6, stepDelayMs: 4450, scoop: true },
          { ratio: 1.0, dur: 3.2, stepDelayMs: 5900, scoop: false },
        ],
      },
      {
        name: 'River Stone Echo',
        notes: [
          { ratio: 1.2, dur: 1.6, stepDelayMs: 0, scoop: true },
          { ratio: 1.333, dur: 1.5, stepDelayMs: 1450, scoop: false },
          { ratio: 1.5, dur: 1.9, stepDelayMs: 2800, scoop: true },
          { ratio: 1.333, dur: 1.3, stepDelayMs: 4550, scoop: false },
          { ratio: 1.2, dur: 1.4, stepDelayMs: 5750, scoop: false },
          { ratio: 1.0, dur: 3.0, stepDelayMs: 7050, scoop: true },
        ],
      },
      {
        name: 'Night Sky Cedar',
        notes: [
          { ratio: 1.0, dur: 2.2, stepDelayMs: 0, scoop: true },
          { ratio: 1.333, dur: 1.5, stepDelayMs: 2050, scoop: true },
          { ratio: 1.8, dur: 1.6, stepDelayMs: 3400, scoop: true },
          { ratio: 1.5, dur: 1.9, stepDelayMs: 4900, scoop: false },
          { ratio: 1.0, dur: 3.1, stepDelayMs: 6650, scoop: false },
        ],
      },
    ];

    let chosenName = '';
    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }> = [];
    if (Math.random() < 0.55) {
      const picked = CURATED_NATIVE_PHRASES[Math.floor(Math.random() * CURATED_NATIVE_PHRASES.length)];
      chosenName = picked.name;
      phraseNotes = picked.notes;
    } else {
      const scale = profile.fluteScale;
      const noteCount = 5 + Math.floor(Math.random() * 2); // 5-6 slow meditative notes
      let scaleIdx = Math.random() < 0.5 ? 0 : Math.min(scale.length - 1, 3); // root or fifth entry
      let elapsedMs = 0;
      chosenName = 'Procedural Cedar Melody';
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 3.0 : 1.35 + Math.random() * 0.75;
        phraseNotes.push({
          ratio,
          dur: baseDur,
          stepDelayMs: elapsedMs,
          scoop: i === 0 || (!isFinal && Math.random() < 0.55),
        });
        elapsedMs += Math.round(1250 + Math.random() * 550);
        const step = Math.random() < 0.2 ? 0 : Math.random() < 0.52 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    this.activeMotifName = chosenName;
    this.melodyStep++;
    this.notifyProceduralStatusListeners();

    phraseNotes.forEach((n, idx) => {
      const scaledDelayMs = Math.round(n.stepDelayMs * tempoScale);
      const scaledDur = n.dur * tempoScale;
      const sway = Math.cos(idx * 0.8 + Math.random() * 0.4) * 0.18;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      const noteVol = gainScale * (0.9 + Math.random() * 0.16);

      if (phraseStartTime !== undefined) {
        const noteAt = phraseStartTime + scaledDelayMs / 1000;
        this.triggerBassNativeFluteNote(
          bassRoot * n.ratio,
          scaledDur,
          targetNode,
          noteVol,
          pan,
          n.scoop,
          noteAt,
          sourceTracker
        );
      } else {
        const tid = window.setTimeout(() => {
          if (trackWithMelodySet) this.melodyTimeouts.delete(tid);
          if (isStillActive && !isStillActive()) return;
          this.triggerBassNativeFluteNote(
            bassRoot * n.ratio,
            scaledDur,
            targetNode,
            noteVol,
            pan,
            n.scoop,
            undefined,
            sourceTracker
          );
        }, scaledDelayMs);
        if (trackWithMelodySet) this.melodyTimeouts.add(tid);
      }
    });
  }

  /**
   * Huaca Multi-Chamber Ceramic Vessel Flute Synthesizer
   * Models a dual-chambered Andean terracotta flute where an earthy clay drone
   * chamber resonates in harmonic intervals beneath a breath-sculpted melody chamber.
   */
  private triggerHuacaChamberNote(
    melodyFreq: number,
    droneFreq: number | null,
    durationSec: number,
    targetNode: AudioNode,
    volume: number = 0.25,
    pan: number = 0,
    atTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    if (!this.ctx) return;
    const t = Math.max(this.ctx.currentTime, atTime ?? this.ctx.currentTime);
    const safeMelody = Math.min(920, Math.max(140, melodyFreq));
    const safeDrone = droneFreq ? Math.min(460, Math.max(96, droneFreq)) : null;

    const createChamberVoice = (
      freq: number,
      voiceGainAmt: number,
      voicePan: number,
      isDrone: boolean
    ) => {
      if (!this.ctx) return;
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, voicePan)), t);

      const gain = this.ctx.createGain();
      const attack = isDrone ? 0.34 : 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(voiceGainAmt, t + attack);
      gain.gain.setValueAtTime(voiceGainAmt * 0.9, t + Math.max(attack + 0.1, durationSec * 0.58));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);

      // Terracotta earthen vessel resonance filter
      const clayBand = this.ctx.createBiquadFilter();
      clayBand.type = 'lowpass';
      clayBand.frequency.setValueAtTime(Math.min(1320, freq * (isDrone ? 2.4 : 2.9)), t);
      clayBand.Q.setValueAtTime(isDrone ? 1.5 : 1.2, t);

      if (panner) {
        clayBand.connect(gain);
        gain.connect(panner);
        panner.connect(targetNode);
      } else {
        clayBand.connect(gain);
        gain.connect(targetNode);
      }

      const oscMain = this.ctx.createOscillator();
      oscMain.type = 'sine';
      if (!isDrone) {
        // Gentle Andean clay pitch glide into stable resonance
        oscMain.frequency.setValueAtTime(freq * 0.955, t);
        oscMain.frequency.exponentialRampToValueAtTime(freq, t + 0.095);
      } else {
        oscMain.frequency.setValueAtTime(freq, t);
      }

      // Soft terracotta 2nd harmonic warmth
      const oscWarm = this.ctx.createOscillator();
      oscWarm.type = 'triangle';
      oscWarm.frequency.setValueAtTime(freq * 2, t);
      const warmGain = this.ctx.createGain();
      warmGain.gain.setValueAtTime(isDrone ? 0.11 : 0.085, t);

      // Slow organic vessel vibrato
      const vib = this.ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(isDrone ? 2.9 : 3.9, t);
      const vibDepth = this.ctx.createGain();
      vibDepth.gain.setValueAtTime(0.01, t);
      vibDepth.gain.linearRampToValueAtTime(freq * (isDrone ? 0.003 : 0.0065), t + 0.42);
      vib.connect(vibDepth);
      vibDepth.connect(oscMain.frequency);

      // Soft clay fipple air whisper
      const airBuf = this.createPinkNoiseBuffer(Math.floor(this.ctx.sampleRate * Math.min(3.5, durationSec + 0.05)));
      const airSrc = this.ctx.createBufferSource();
      airSrc.buffer = airBuf;
      const airFilter = this.ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(Math.min(1400, freq * 2.1), t);
      airFilter.Q.setValueAtTime(2.0, t);
      const airGain = this.ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, t);
      airGain.gain.linearRampToValueAtTime(isDrone ? 0.04 : 0.065, t + 0.12);
      airGain.gain.exponentialRampToValueAtTime(0.01, t + durationSec);

      oscMain.connect(clayBand);
      oscWarm.connect(warmGain);
      warmGain.connect(clayBand);
      airSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(clayBand);

      oscMain.start(t);
      oscWarm.start(t);
      vib.start(t);
      airSrc.start(t);

      const endAudio = t + durationSec + 0.08;
      oscMain.stop(endAudio);
      oscWarm.stop(endAudio);
      vib.stop(endAudio);
      airSrc.stop(t + durationSec + 0.06);

      if (sourceTracker) {
        sourceTracker.push(
          { source: oscMain, endTimeAudio: endAudio },
          { source: oscWarm, endTimeAudio: endAudio },
          { source: vib, endTimeAudio: endAudio },
          { source: airSrc, endTimeAudio: t + durationSec + 0.06 }
        );
      }
    };

    createChamberVoice(safeMelody, volume * 0.72, pan, false);
    if (safeDrone !== null) {
      createChamberVoice(safeDrone, volume * 0.48, -pan * 0.75, true);
    }
  }

  private scheduleHuacaPhrase(
    targetNode: AudioNode,
    gainScale: number = 0.25,
    trackWithMelodySet: boolean = true,
    isStillActive?: () => boolean,
    phraseStartTime?: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>,
    panCenter?: number
  ) {
    if (!this.ctx) return;

    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const tempoScale = profile.tempoScale;

    // Warm terracotta Huaca register (190Hz - 360Hz root, e.g. 216Hz in 432Hz tuning)
    let root = Number.isFinite(this.baseFreq) && this.baseFreq > 0 ? this.baseFreq : 432;
    while (root > 360) root /= 2;
    while (root < 180) root *= 2;
    const huacaRoot = root > 320 ? root * 0.667 : root;

    const CURATED_HUACA_PHRASES: Array<{
      name: string;
      notes: Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }>;
    }> = [
      {
        name: 'Andean Clay Sanctum',
        notes: [
          { ratio: 1.0, droneRatio: 0.75, dur: 2.1, stepDelayMs: 0 },
          { ratio: 1.2, droneRatio: 1.0, dur: 1.6, stepDelayMs: 1850 },
          { ratio: 1.5, droneRatio: 1.0, dur: 2.0, stepDelayMs: 3250 },
          { ratio: 1.333, droneRatio: 1.0, dur: 1.6, stepDelayMs: 5050 },
          { ratio: 1.0, droneRatio: 0.75, dur: 3.0, stepDelayMs: 6500 },
        ],
      },
      {
        name: 'Sacred Dual Chamber',
        notes: [
          { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
          { ratio: 1.333, droneRatio: 1.0, dur: 1.5, stepDelayMs: 1650 },
          { ratio: 1.2, droneRatio: 0.75, dur: 1.8, stepDelayMs: 2950 },
          { ratio: 1.5, droneRatio: 1.0, dur: 1.9, stepDelayMs: 4550 },
          { ratio: 1.0, droneRatio: 0.75, dur: 3.1, stepDelayMs: 6300 },
        ],
      },
      {
        name: 'Terracotta Dawn',
        notes: [
          { ratio: 1.0, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
          { ratio: 1.125, droneRatio: 0.75, dur: 1.5, stepDelayMs: 1600 },
          { ratio: 1.333, droneRatio: 1.0, dur: 1.8, stepDelayMs: 2950 },
          { ratio: 1.667, droneRatio: 1.0, dur: 2.0, stepDelayMs: 4550 },
          { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 6350 },
          { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7800 },
        ],
      },
      {
        name: 'Mist Horizon Vessel',
        notes: [
          { ratio: 1.333, droneRatio: 1.0, dur: 1.9, stepDelayMs: 0 },
          { ratio: 1.5, droneRatio: 1.0, dur: 1.7, stepDelayMs: 1750 },
          { ratio: 1.2, droneRatio: 0.75, dur: 1.6, stepDelayMs: 3250 },
          { ratio: 1.333, droneRatio: 1.0, dur: 1.7, stepDelayMs: 4700 },
          { ratio: 1.0, droneRatio: 1.0, dur: 3.0, stepDelayMs: 6250 },
        ],
      },
      {
        name: 'Highland Clay Echo',
        notes: [
          { ratio: 1.2, droneRatio: 0.75, dur: 1.7, stepDelayMs: 0 },
          { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 1550 },
          { ratio: 1.667, droneRatio: 1.0, dur: 1.6, stepDelayMs: 3200 },
          { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 4650 },
          { ratio: 1.2, droneRatio: 0.75, dur: 1.5, stepDelayMs: 6100 },
          { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7450 },
        ],
      },
    ];

    let chosenName = '';
    let phraseNotes: Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }> = [];
    if (Math.random() < 0.55) {
      const picked = CURATED_HUACA_PHRASES[Math.floor(Math.random() * CURATED_HUACA_PHRASES.length)];
      chosenName = picked.name;
      phraseNotes = picked.notes;
    } else {
      const scale = profile.huacaScale;
      const noteCount = 5 + Math.floor(Math.random() * 2);
      let scaleIdx = Math.random() < 0.5 ? 0 : Math.min(scale.length - 1, 2);
      let elapsedMs = 0;
      chosenName = 'Procedural Huaca Harmony';
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const droneRatio = ratio > 1.3 ? 1.0 : 0.75;
        const baseDur = isFinal ? 2.9 : 1.5 + Math.random() * 0.55;
        phraseNotes.push({ ratio, droneRatio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round(1400 + Math.random() * 420);
        const step = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    this.activeMotifName = chosenName;
    this.melodyStep++;
    this.notifyProceduralStatusListeners();

    phraseNotes.forEach((n, idx) => {
      const scaledDelayMs = Math.round(n.stepDelayMs * tempoScale);
      const scaledDur = n.dur * tempoScale;
      const sway = Math.sin(idx * 0.85) * 0.22;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      const noteVol = gainScale * (0.9 + Math.random() * 0.16);

      if (phraseStartTime !== undefined) {
        const noteAt = phraseStartTime + scaledDelayMs / 1000;
        this.triggerHuacaChamberNote(
          huacaRoot * n.ratio,
          n.droneRatio !== null ? huacaRoot * n.droneRatio : null,
          scaledDur,
          targetNode,
          noteVol,
          pan,
          noteAt,
          sourceTracker
        );
      } else {
        const tid = window.setTimeout(() => {
          if (trackWithMelodySet) this.melodyTimeouts.delete(tid);
          if (isStillActive && !isStillActive()) return;
          this.triggerHuacaChamberNote(
            huacaRoot * n.ratio,
            n.droneRatio !== null ? huacaRoot * n.droneRatio : null,
            scaledDur,
            targetNode,
            noteVol,
            pan,
            undefined,
            sourceTracker
          );
        }, scaledDelayMs);
        if (trackWithMelodySet) this.melodyTimeouts.add(tid);
      }
    });
  }

  // =========================================================================
  // 6+ L/R STEREO-SEPARATED MUSICAL SYNTHESIZERS (LIVE + OFFLINE PARITY)
  // Left Stage: Celestial Harp (-0.64), Ocarina Lullaby (-0.54), Warm Kalimba (-0.68)
  // Right Stage: Sanctuary Handpan (+0.64), Bass Native Flute/Huaca (+0.56), Koshi & Cello (+0.62)
  // =========================================================================

  private triggerUnifiedHarpNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    const t = Math.max(ctx.currentTime, startT);
    const dur = Math.min(durationSec, maxEndT - t);
    if (dur <= 0.12) return;
    const safeFreq = Math.min(1400, Math.max(140, freq));

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, t);
    noteGain.gain.linearRampToValueAtTime(volume, t + 0.011);
    noteGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.28), t + Math.min(dur * 0.45, 0.9));
    noteGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3600, safeFreq * 4.5), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(550, safeFreq * 1.4), t + dur);
    filter.Q.setValueAtTime(0.9, t);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.88, Math.min(0.88, pan)), t);
      filter.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(targetNode);
    } else {
      filter.connect(noteGain);
      noteGain.connect(targetNode);
    }

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(safeFreq, t);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(safeFreq * 2, t);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.24, t);
    g2.gain.exponentialRampToValueAtTime(0.005, t + Math.min(dur, 1.3));

    const oscPluck = ctx.createOscillator();
    oscPluck.type = 'sine';
    oscPluck.frequency.setValueAtTime(safeFreq * 3, t);
    const gPluck = ctx.createGain();
    gPluck.gain.setValueAtTime(0.11, t);
    gPluck.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    oscPluck.connect(gPluck);
    gPluck.connect(filter);

    const stopAt = Math.min(maxEndT, t + dur + 0.06);
    osc1.start(t);
    osc2.start(t);
    oscPluck.start(t);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    oscPluck.stop(Math.min(stopAt, t + 0.18));

    if (sourceTracker) {
      sourceTracker.push(
        { source: osc1, endTimeAudio: stopAt },
        { source: osc2, endTimeAudio: stopAt },
        { source: oscPluck, endTimeAudio: Math.min(stopAt, t + 0.18) }
      );
    }
  }

  private scheduleUnifiedHarpPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    panCenter: number,
    rng: () => number,
    phraseIdx: number,
    delayOffsetSec: number = 0,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ): string {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 360) root /= 2;
    while (root < 180) root *= 2;

    const HARP_ARPEGGIOS = [
      {
        name: 'Celestial Harp Cascade',
        notes: [
          { ratio: 1.0, dur: 2.8, delayMs: 0 },
          { ratio: 1.125, dur: 2.5, delayMs: 420 },
          { ratio: 1.5, dur: 2.7, delayMs: 840 },
          { ratio: 2.0, dur: 2.9, delayMs: 1280 },
          { ratio: 2.25, dur: 2.6, delayMs: 1760 },
          { ratio: 1.5, dur: 3.1, delayMs: 2450 },
          { ratio: 1.25, dur: 2.9, delayMs: 3250 },
          { ratio: 1.0, dur: 3.4, delayMs: 4050 },
        ],
      },
      {
        name: 'Starlight Pluck Arpeggio',
        notes: [
          { ratio: 0.75, dur: 3.0, delayMs: 0 },
          { ratio: 1.0, dur: 2.6, delayMs: 460 },
          { ratio: 1.333, dur: 2.5, delayMs: 920 },
          { ratio: 1.5, dur: 2.8, delayMs: 1420 },
          { ratio: 2.0, dur: 3.1, delayMs: 1950 },
          { ratio: 1.667, dur: 2.7, delayMs: 2700 },
          { ratio: 1.333, dur: 3.3, delayMs: 3550 },
        ],
      },
      {
        name: 'Silver String Ripples',
        notes: [
          { ratio: 1.0, dur: 2.6, delayMs: 0 },
          { ratio: 1.2, dur: 2.4, delayMs: 380 },
          { ratio: 1.5, dur: 2.7, delayMs: 760 },
          { ratio: 1.8, dur: 2.8, delayMs: 1180 },
          { ratio: 2.0, dur: 3.0, delayMs: 1620 },
          { ratio: 1.5, dur: 2.9, delayMs: 2400 },
          { ratio: 1.0, dur: 3.5, delayMs: 3350 },
        ],
      },
    ];

    const picked = HARP_ARPEGGIOS[phraseIdx % HARP_ARPEGGIOS.length];
    picked.notes.forEach((n, idx) => {
      const noteAt = phraseStartT + delayOffsetSec + (n.delayMs / 1000) * tempoScale;
      if (noteAt < 0 || noteAt >= maxEndT - 0.1) return;
      const notePan = Math.max(-0.85, Math.min(0.85, panCenter + Math.sin(idx * 0.9) * 0.14));
      const noteVol = gainScale * (0.88 + rng() * 0.2);
      this.triggerUnifiedHarpNote(
        ctx,
        noteAt,
        maxEndT,
        root * n.ratio,
        n.dur * tempoScale,
        targetNode,
        noteVol,
        notePan,
        sourceTracker
      );
    });
    return picked.name;
  }

  private triggerUnifiedKalimbaNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    const t = Math.max(ctx.currentTime, startT);
    const dur = Math.min(durationSec, maxEndT - t);
    if (dur <= 0.1) return;
    const safeFreq = Math.min(1300, Math.max(190, freq));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.22), t + Math.min(dur * 0.4, 0.55));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.88, Math.min(0.88, pan)), t);
      gain.connect(panner);
      panner.connect(targetNode);
    } else {
      gain.connect(targetNode);
    }

    const oscBody = ctx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(safeFreq, t);

    // Kalimba resonant octave tine harmonic
    const oscOct = ctx.createOscillator();
    oscOct.type = 'sine';
    oscOct.frequency.setValueAtTime(safeFreq * 2, t);
    const gOct = ctx.createGain();
    gOct.gain.setValueAtTime(0.22, t);
    gOct.gain.exponentialRampToValueAtTime(0.001, t + Math.min(dur, 1.0));

    // Woody/metallic tine click (~2.92x mode)
    const oscTine = ctx.createOscillator();
    oscTine.type = 'triangle';
    oscTine.frequency.setValueAtTime(safeFreq * 2.92, t);
    const gTine = ctx.createGain();
    gTine.gain.setValueAtTime(0.18, t);
    gTine.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    oscBody.connect(gain);
    oscOct.connect(gOct);
    gOct.connect(gain);
    oscTine.connect(gTine);
    gTine.connect(gain);

    const stopAt = Math.min(maxEndT, t + dur + 0.05);
    oscBody.start(t);
    oscOct.start(t);
    oscTine.start(t);
    oscBody.stop(stopAt);
    oscOct.stop(stopAt);
    oscTine.stop(Math.min(stopAt, t + 0.18));

    if (sourceTracker) {
      sourceTracker.push(
        { source: oscBody, endTimeAudio: stopAt },
        { source: oscOct, endTimeAudio: stopAt },
        { source: oscTine, endTimeAudio: Math.min(stopAt, t + 0.18) }
      );
    }
  }

  private scheduleUnifiedKalimbaPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    panCenter: number,
    rng: () => number,
    phraseIdx: number,
    delayOffsetSec: number = 0,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ): string {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 440) root /= 2;
    while (root < 220) root *= 2;

    const KALIMBA_PATTERNS = [
      {
        name: 'Warm Kalimba Ostinato',
        notes: [
          { ratio: 1.0, dur: 1.7, delayMs: 0 },
          { ratio: 1.5, dur: 1.5, delayMs: 560 },
          { ratio: 1.25, dur: 1.6, delayMs: 1120 },
          { ratio: 1.667, dur: 1.5, delayMs: 1680 },
          { ratio: 1.5, dur: 1.8, delayMs: 2280 },
          { ratio: 1.333, dur: 1.5, delayMs: 2920 },
          { ratio: 1.125, dur: 1.6, delayMs: 3500 },
          { ratio: 1.0, dur: 2.3, delayMs: 4120 },
        ],
      },
      {
        name: 'Thumb Piano Raindrops',
        notes: [
          { ratio: 1.25, dur: 1.5, delayMs: 0 },
          { ratio: 1.5, dur: 1.5, delayMs: 520 },
          { ratio: 2.0, dur: 1.8, delayMs: 1060 },
          { ratio: 1.667, dur: 1.4, delayMs: 1640 },
          { ratio: 1.5, dur: 1.7, delayMs: 2220 },
          { ratio: 1.25, dur: 1.5, delayMs: 2860 },
          { ratio: 1.0, dur: 2.4, delayMs: 3550 },
        ],
      },
    ];

    const picked = KALIMBA_PATTERNS[phraseIdx % KALIMBA_PATTERNS.length];
    picked.notes.forEach((n, idx) => {
      const noteAt = phraseStartT + delayOffsetSec + (n.delayMs / 1000) * tempoScale;
      if (noteAt < 0 || noteAt >= maxEndT - 0.1) return;
      const notePan = Math.max(-0.85, Math.min(0.85, panCenter + Math.cos(idx * 0.85) * 0.1));
      const noteVol = gainScale * (0.9 + rng() * 0.16);
      this.triggerUnifiedKalimbaNote(
        ctx,
        noteAt,
        maxEndT,
        root * n.ratio,
        n.dur * tempoScale,
        targetNode,
        noteVol,
        notePan,
        sourceTracker
      );
    });
    return picked.name;
  }

  private triggerUnifiedHandpanNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    const t = Math.max(ctx.currentTime, startT);
    const dur = Math.min(durationSec, maxEndT - t);
    if (dur <= 0.12) return;
    const safeFreq = Math.min(900, Math.max(110, freq));

    const domeGain = ctx.createGain();
    domeGain.gain.setValueAtTime(0.0001, t);
    domeGain.gain.linearRampToValueAtTime(volume, t + 0.018);
    domeGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * 0.42), t + Math.min(dur * 0.38, 0.85));
    domeGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const warmFilter = ctx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.setValueAtTime(Math.min(2600, safeFreq * 4.2), t);
    warmFilter.frequency.exponentialRampToValueAtTime(Math.max(420, safeFreq * 2.1), t + dur);
    warmFilter.Q.setValueAtTime(1.1, t);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.88, Math.min(0.88, pan)), t);
      warmFilter.connect(domeGain);
      domeGain.connect(panner);
      panner.connect(targetNode);
    } else {
      warmFilter.connect(domeGain);
      domeGain.connect(targetNode);
    }

    // Tuned steel handpan partials: fundamental + octave (2.0) + compound fifth (3.01)
    const f1 = ctx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(safeFreq, t);

    const f2 = ctx.createOscillator();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(safeFreq * 2.0, t);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28, t);
    g2.gain.exponentialRampToValueAtTime(0.005, t + Math.min(dur * 0.72, 1.8));

    const f3 = ctx.createOscillator();
    f3.type = 'sine';
    f3.frequency.setValueAtTime(safeFreq * 3.01, t);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.095, t);
    g3.gain.exponentialRampToValueAtTime(0.001, t + Math.min(dur * 0.45, 0.85));

    // Soft felt mallet thump
    const mallet = ctx.createOscillator();
    mallet.type = 'triangle';
    mallet.frequency.setValueAtTime(safeFreq * 0.52, t);
    const gMallet = ctx.createGain();
    gMallet.gain.setValueAtTime(0.14, t);
    gMallet.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

    f1.connect(warmFilter);
    f2.connect(g2);
    g2.connect(warmFilter);
    f3.connect(g3);
    g3.connect(warmFilter);
    mallet.connect(gMallet);
    gMallet.connect(warmFilter);

    const stopAt = Math.min(maxEndT, t + dur + 0.06);
    f1.start(t);
    f2.start(t);
    f3.start(t);
    mallet.start(t);
    f1.stop(stopAt);
    f2.stop(stopAt);
    f3.stop(stopAt);
    mallet.stop(Math.min(stopAt, t + 0.1));

    if (sourceTracker) {
      sourceTracker.push(
        { source: f1, endTimeAudio: stopAt },
        { source: f2, endTimeAudio: stopAt },
        { source: f3, endTimeAudio: stopAt },
        { source: mallet, endTimeAudio: Math.min(stopAt, t + 0.1) }
      );
    }
  }

  private scheduleUnifiedHandpanPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    panCenter: number,
    rng: () => number,
    phraseIdx: number,
    delayOffsetSec: number = 0,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ): string {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 260) root /= 2;
    while (root < 130) root *= 2;

    const HANDPAN_MOTIFS = [
      {
        name: 'Sanctuary Handpan Flow',
        notes: [
          { ratio: 1.0, dur: 2.6, delayMs: 0 },
          { ratio: 1.5, dur: 2.2, delayMs: 650 },
          { ratio: 1.667, dur: 2.1, delayMs: 1300 },
          { ratio: 1.333, dur: 2.3, delayMs: 1950 },
          { ratio: 1.5, dur: 2.5, delayMs: 2650 },
          { ratio: 1.2, dur: 2.2, delayMs: 3450 },
          { ratio: 1.0, dur: 3.1, delayMs: 4250 },
        ],
      },
      {
        name: 'Kurd Steel Moon',
        notes: [
          { ratio: 1.5, dur: 2.3, delayMs: 0 },
          { ratio: 1.333, dur: 2.0, delayMs: 680 },
          { ratio: 1.2, dur: 2.2, delayMs: 1360 },
          { ratio: 1.0, dur: 2.7, delayMs: 2050 },
          { ratio: 1.5, dur: 2.2, delayMs: 2880 },
          { ratio: 1.8, dur: 2.4, delayMs: 3580 },
          { ratio: 1.5, dur: 3.0, delayMs: 4320 },
        ],
      },
    ];

    const picked = HANDPAN_MOTIFS[phraseIdx % HANDPAN_MOTIFS.length];
    picked.notes.forEach((n, idx) => {
      const noteAt = phraseStartT + delayOffsetSec + (n.delayMs / 1000) * tempoScale;
      if (noteAt < 0 || noteAt >= maxEndT - 0.1) return;
      const notePan = Math.max(-0.85, Math.min(0.85, panCenter + Math.sin(idx * 0.7) * 0.1));
      const noteVol = gainScale * (0.9 + rng() * 0.18);
      this.triggerUnifiedHandpanNote(
        ctx,
        noteAt,
        maxEndT,
        root * n.ratio,
        n.dur * tempoScale,
        targetNode,
        noteVol,
        notePan,
        sourceTracker
      );
    });
    return picked.name;
  }

  private triggerUnifiedCelloNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    const t = Math.max(ctx.currentTime, startT);
    const dur = Math.min(durationSec, maxEndT - t);
    if (dur <= 0.25) return;
    const safeFreq = Math.min(440, Math.max(82, freq));

    const bowGain = ctx.createGain();
    const atk = Math.min(0.65, dur * 0.35);
    bowGain.gain.setValueAtTime(0.0001, t);
    bowGain.gain.linearRampToValueAtTime(volume, t + atk);
    bowGain.gain.setValueAtTime(volume * 0.88, t + Math.max(atk + 0.05, dur * 0.65));
    bowGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    // Rich woody cello body lowpass filter
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(Math.min(720, safeFreq * 3.4), t);
    bodyFilter.frequency.linearRampToValueAtTime(Math.min(920, safeFreq * 4.2), t + atk);
    bodyFilter.frequency.linearRampToValueAtTime(Math.min(620, safeFreq * 2.8), t + dur);
    bodyFilter.Q.setValueAtTime(1.4, t);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t);
      bodyFilter.connect(bowGain);
      bowGain.connect(panner);
      panner.connect(targetNode);
    } else {
      bodyFilter.connect(bowGain);
      bowGain.connect(targetNode);
    }

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(safeFreq, t);

    const triSub = ctx.createOscillator();
    triSub.type = 'triangle';
    triSub.frequency.setValueAtTime(safeFreq * 0.5, t);
    const triSubGain = ctx.createGain();
    triSubGain.gain.setValueAtTime(0.32, t);

    // Expressive cello finger vibrato
    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(4.4, t);
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, t);
    vibDepth.gain.linearRampToValueAtTime(safeFreq * 0.0055, t + Math.min(0.6, dur * 0.5));
    vib.connect(vibDepth);
    vibDepth.connect(saw.frequency);

    saw.connect(bodyFilter);
    triSub.connect(triSubGain);
    triSubGain.connect(bodyFilter);

    const stopAt = Math.min(maxEndT, t + dur + 0.08);
    saw.start(t);
    triSub.start(t);
    vib.start(t);
    saw.stop(stopAt);
    triSub.stop(stopAt);
    vib.stop(stopAt);

    if (sourceTracker) {
      sourceTracker.push(
        { source: saw, endTimeAudio: stopAt },
        { source: triSub, endTimeAudio: stopAt },
        { source: vib, endTimeAudio: stopAt }
      );
    }
  }

  private triggerUnifiedKoshiChimeNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ) {
    const t = Math.max(ctx.currentTime, startT);
    const dur = Math.min(durationSec, maxEndT - t);
    if (dur <= 0.15) return;
    const safeFreq = Math.min(1800, Math.max(320, freq));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.88, Math.min(0.88, pan)), t);
      gain.connect(panner);
      panner.connect(targetNode);
    } else {
      gain.connect(targetNode);
    }

    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(safeFreq, t);

    const bambooOver = ctx.createOscillator();
    bambooOver.type = 'triangle';
    bambooOver.frequency.setValueAtTime(safeFreq * 2.76, t);
    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.16, t);
    overGain.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(dur * 0.4, 0.9));

    fundamental.connect(gain);
    bambooOver.connect(overGain);
    overGain.connect(gain);

    const stopAt = Math.min(maxEndT, t + dur + 0.06);
    fundamental.start(t);
    bambooOver.start(t);
    fundamental.stop(stopAt);
    bambooOver.stop(Math.min(stopAt, t + 1.0));

    if (sourceTracker) {
      sourceTracker.push(
        { source: fundamental, endTimeAudio: stopAt },
        { source: bambooOver, endTimeAudio: Math.min(stopAt, t + 1.0) }
      );
    }
  }

  private scheduleUnifiedKoshiCelloPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    panCenter: number,
    rng: () => number,
    phraseIdx: number,
    delayOffsetSec: number = 0,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ): string {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 240) root /= 2;
    while (root < 110) root *= 2;
    const chimeRoot = root * 2;

    // Warm bowed Cello legato phrases on Right inner field
    const celloRatios = phraseIdx % 2 === 0 ? [1.0, 1.5, 1.333] : [1.2, 1.5, 1.0];
    celloRatios.forEach((ratio, idx) => {
      const noteAt = phraseStartT + delayOffsetSec + idx * 2.2 * tempoScale;
      if (noteAt < 0 || noteAt >= maxEndT - 0.2) return;
      this.triggerUnifiedCelloNote(
        ctx,
        noteAt,
        maxEndT,
        root * ratio,
        2.6 * tempoScale,
        targetNode,
        gainScale * 0.65,
        Math.max(-0.85, Math.min(0.85, panCenter - 0.14)),
        sourceTracker
      );
    });

    // Shimmering Koshi Bamboo Chime cascade on Right outer field
    const koshiRatios = [1.0, 1.189, 1.333, 1.5, 2.0, 2.378];
    koshiRatios.forEach((ratio, idx) => {
      const noteAt = phraseStartT + delayOffsetSec + (0.35 + idx * 0.52) * tempoScale;
      if (noteAt < 0 || noteAt >= maxEndT - 0.12) return;
      const pan = Math.max(-0.85, Math.min(0.85, panCenter + 0.08 + Math.sin(idx) * 0.12));
      this.triggerUnifiedKoshiChimeNote(
        ctx,
        noteAt,
        maxEndT,
        chimeRoot * ratio,
        2.9 * tempoScale,
        targetNode,
        gainScale * (0.48 + rng() * 0.12),
        pan,
        sourceTracker
      );
    });

    return 'Koshi Chimes & Cello Bow';
  }

  /**
   * Orchestrates Left-stage vs Right-stage Stereo Separation across 6+ voices
   * for both live playback (AudioContext) and offline rendering (OfflineAudioContext).
   */
  private scheduleResolvedVoiceCycle(
    ctx: BaseAudioContext,
    cycleStartAbs: number,
    segStart: number,
    maxEndAbs: number,
    renderDur: number,
    baseFreq: number,
    mode: BrainwaveMode,
    voice: ResolvedMusicalVoice,
    targetNode: AudioNode,
    sharedPinkBuf: AudioBuffer,
    cycleIdx: number,
    rng: () => number,
    sourceTracker?: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }>
  ): string {
    const profile = this.getWaveMusicProfile(mode);
    const localStart = cycleStartAbs - segStart;
    const isOfflineSegment = segStart > 0 || maxEndAbs !== Number.POSITIVE_INFINITY;
    const responseDelay = 2.8 * profile.tempoScale;
    let motif = 'Celestial Stereo Sanctuary';

    const runOcarinaAtPan = (pan: number, vol: number, offsetSec: number) => {
      const phraseStartAbs = cycleStartAbs + offsetSec;
      if (isOfflineSegment) {
        this.scheduleSegmentOcarinaPhrase(
          ctx,
          phraseStartAbs,
          segStart,
          maxEndAbs,
          renderDur,
          baseFreq,
          mode,
          targetNode,
          vol,
          sharedPinkBuf,
          cycleIdx,
          pan
        );
      } else {
        this.scheduleOcarinaLullabyPhrase(
          targetNode,
          vol,
          false,
          () => this.isChordsPlaying,
          phraseStartAbs,
          sourceTracker,
          pan
        );
      }
      motif = 'Ceramic Ocarina Lullaby';
    };

    const runFluteAtPan = (pan: number, vol: number, offsetSec: number) => {
      const phraseStartAbs = cycleStartAbs + offsetSec;
      if (isOfflineSegment) {
        this.scheduleSegmentBassNativeFlutePhrase(
          ctx,
          phraseStartAbs,
          segStart,
          maxEndAbs,
          renderDur,
          baseFreq,
          mode,
          targetNode,
          vol,
          sharedPinkBuf,
          cycleIdx,
          pan
        );
      } else {
        this.scheduleBassNativeFlutePhrase(
          targetNode,
          vol,
          false,
          () => this.isChordsPlaying,
          phraseStartAbs,
          sourceTracker,
          pan
        );
      }
      motif = 'Cedar Bass Native Flute';
    };

    const runHuacaAtPan = (pan: number, vol: number, offsetSec: number) => {
      const phraseStartAbs = cycleStartAbs + offsetSec;
      if (isOfflineSegment) {
        this.scheduleSegmentHuacaPhrase(
          ctx,
          phraseStartAbs,
          segStart,
          maxEndAbs,
          renderDur,
          baseFreq,
          mode,
          targetNode,
          vol,
          sharedPinkBuf,
          cycleIdx,
          pan
        );
      } else {
        this.scheduleHuacaPhrase(
          targetNode,
          vol,
          false,
          () => this.isChordsPlaying,
          phraseStartAbs,
          sourceTracker,
          pan
        );
      }
      motif = 'Andean Huaca Vessel Flute';
    };

    const runHarpLeft = (vol: number, offsetSec: number) => {
      motif = this.scheduleUnifiedHarpPhrase(
        ctx,
        localStart,
        renderDur,
        baseFreq,
        mode,
        targetNode,
        vol,
        -0.64,
        rng,
        cycleIdx,
        offsetSec,
        sourceTracker
      );
    };

    const runKalimbaLeft = (vol: number, offsetSec: number) => {
      motif = this.scheduleUnifiedKalimbaPhrase(
        ctx,
        localStart,
        renderDur,
        baseFreq,
        mode,
        targetNode,
        vol,
        -0.68,
        rng,
        cycleIdx,
        offsetSec,
        sourceTracker
      );
    };

    const runHandpanRight = (vol: number, offsetSec: number) => {
      motif = this.scheduleUnifiedHandpanPhrase(
        ctx,
        localStart,
        renderDur,
        baseFreq,
        mode,
        targetNode,
        vol,
        0.64,
        rng,
        cycleIdx,
        offsetSec,
        sourceTracker
      );
    };

    const runKoshiCelloRight = (vol: number, offsetSec: number) => {
      motif = this.scheduleUnifiedKoshiCelloPhrase(
        ctx,
        localStart,
        renderDur,
        baseFreq,
        mode,
        targetNode,
        vol,
        0.66,
        rng,
        cycleIdx,
        offsetSec,
        sourceTracker
      );
    };

    switch (voice) {
      case 'sanctuary_ensemble': {
        // Full 6+ Sound L/R Orchestra: Left alternates/layers Harp, Ocarina, Kalimba; Right answers with Handpan, Bass Flute/Huaca, Koshi & Cello
        runHarpLeft(0.22, 0);
        if (cycleIdx % 2 === 0) {
          runKalimbaLeft(0.2, 1.4);
          runHandpanRight(0.25, 2.2);
          runFluteAtPan(0.56, 0.24, 4.2);
        } else {
          runOcarinaAtPan(-0.56, 0.21, 1.2);
          runKoshiCelloRight(0.24, 2.4);
          runHuacaAtPan(0.58, 0.22, 4.5);
        }
        motif = '6-Voice Stereo Dialogue';
        break;
      }
      case 'duo_harp_handpan': {
        runHarpLeft(0.25, 0);
        runHandpanRight(0.27, responseDelay);
        motif = 'Harp (L) × Handpan (R)';
        break;
      }
      case 'duo_ocarina_flute': {
        runOcarinaAtPan(-0.6, 0.25, 0);
        runFluteAtPan(0.6, 0.28, responseDelay);
        motif = 'Ocarina (L) × Bass Flute (R)';
        break;
      }
      case 'duo_kalimba_koshi': {
        runKalimbaLeft(0.24, 0);
        runKoshiCelloRight(0.25, responseDelay * 0.9);
        motif = 'Kalimba (L) × Koshi & Cello (R)';
        break;
      }
      case 'duo_harp_huaca': {
        runHarpLeft(0.24, 0);
        runHuacaAtPan(0.6, 0.26, responseDelay);
        motif = 'Harp (L) × Huaca (R)';
        break;
      }
      case 'duo_kalimba_handpan': {
        runKalimbaLeft(0.24, 0);
        runHandpanRight(0.26, responseDelay * 0.9);
        motif = 'Kalimba (L) × Handpan (R)';
        break;
      }
      case 'duo_ocarina_koshi': {
        runOcarinaAtPan(-0.58, 0.24, 0);
        runKoshiCelloRight(0.24, responseDelay);
        motif = 'Ocarina (L) × Koshi & Cello (R)';
        break;
      }
      case 'celestial_harp': {
        runHarpLeft(0.27, 0);
        break;
      }
      case 'sanctuary_handpan': {
        runHandpanRight(0.29, 0);
        break;
      }
      case 'warm_kalimba': {
        runKalimbaLeft(0.27, 0);
        break;
      }
      case 'koshi_cello': {
        runKoshiCelloRight(0.27, 0);
        break;
      }
      case 'ocarina_lullaby':
      case 'pads_and_ocarina': {
        runOcarinaAtPan(-0.55, voice === 'ocarina_lullaby' ? 0.3 : 0.22, 0);
        break;
      }
      case 'native_bass_flute':
      case 'pads_and_bass_flute': {
        runFluteAtPan(0.55, voice === 'native_bass_flute' ? 0.34 : 0.26, 0);
        break;
      }
      case 'huaca':
      case 'pads_and_huaca': {
        runHuacaAtPan(0.55, voice === 'huaca' ? 0.32 : 0.24, 0);
        break;
      }
      case 'ethereal_pads':
      default: {
        motif = 'Harmonic Swell';
        break;
      }
    }

    return motif;
  }

  /**
   * Re-synchronizes ambient chords & procedural melody voices to the active Solfeggio frequency
   * and Brainwave mode — randomly picking wave-matched variations whenever the played wave changes.
   */
  public reharmonizeChords() {
    if (!this.ctx || !this.isChordsPlaying) return;
    if (this.chordInterval) {
      clearInterval(this.chordInterval);
      this.chordInterval = null;
    }
    this.clearMelodyTimers();

    const now = this.ctx.currentTime;
    const stopTime = now + 0.04;
    this.currentChordNodes.forEach(({ oscs, gain }) => {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.00001, now + 0.035);
        oscs.forEach((o) => o.stop(stopTime));
      } catch {}
    });
    this.currentChordNodes = [];
    this.scheduledChordMeta = [];
    this.stopScheduledMelodySources(stopTime);

    this.syncWaveModulationBus(false);
    this.startMusicModeSchedulers(true);
  }

  public setChordProgression(progressionId: string) {
    if (this.isChordsPlaying) {
      this.stopAmbientChords();
      this.startAmbientChords(progressionId);
    }
  }

  public toggleAmbientChords(): boolean {
    if (this.isChordsPlaying) {
      this.setMusicalMode(false);
      return false;
    } else {
      this.setMusicalMode(true);
      return true;
    }
  }

  private pumpMusicLookahead() {
    if (!this.ctx || !this.chordsGain || !this.isChordsPlaying) return;

    const nowAudio = this.ctx.currentTime;
    const lookAheadHorizon = nowAudio + 10.0;
    const profile = this.getWaveMusicProfile(this.brainwaveMode);
    const chordIntervalSec = profile.chordIntervalMs / 1000;
    const melodyCycleSec = (10800 * profile.tempoScale) / 1000;

    if (this.chordListCache.length === 0) {
      this.chordListCache = this.getSolfeggioHarmonicChords(this.baseFreq);
    }

    // Prune expired metadata/node trackers
    this.scheduledChordMeta = this.scheduledChordMeta.filter((c) => c.endTimeAudio > nowAudio - 0.5);
    this.currentChordNodes = this.currentChordNodes.filter(
      (n) => n.endTimeAudio === undefined || n.endTimeAudio > nowAudio - 0.5
    );
    this.scheduledMelodySources = this.scheduledMelodySources.filter((s) => s.endTimeAudio > nowAudio - 0.5);

    if (this.nextChordAt < nowAudio - 0.5) {
      this.nextChordAt = nowAudio;
    }
    while (this.nextChordAt < lookAheadHorizon) {
      const v = this.activeResolvedVoice;
      const useFullPad =
        v === 'ethereal_pads' ||
        v === 'sanctuary_ensemble' ||
        v === 'duo_harp_handpan' ||
        v === 'duo_ocarina_flute' ||
        v === 'duo_kalimba_koshi' ||
        v === 'duo_harp_huaca' ||
        v === 'duo_kalimba_handpan' ||
        v === 'duo_ocarina_koshi' ||
        v === 'pads_and_ocarina' ||
        v === 'pads_and_bass_flute' ||
        v === 'pads_and_huaca';
      const chordIdx = (this.chordCycleStep + (Math.random() < 0.25 ? 1 : 0)) % this.chordListCache.length;
      const notes = this.chordListCache[chordIdx];
      this.triggerAmbientChord(
        notes,
        useFullPad ? 0.52 : 0.24,
        useFullPad ? profile.filterCeiling : profile.filterCeiling * 0.85,
        this.nextChordAt
      );
      this.chordCycleStep++;
      this.nextChordAt += chordIntervalSec;
    }

    const melodyTarget = this.melodyBusGain || this.chordsGain;
    const livePink = this.createPinkNoiseBuffer(Math.floor(this.ctx.sampleRate * 0.4));
    if (this.nextMelodyAt < nowAudio - 0.5) {
      this.nextMelodyAt = nowAudio;
    }
    while (this.nextMelodyAt < lookAheadHorizon) {
      let currentVoice: ResolvedMusicalVoice;
      if (this.musicalModeStyle === 'wave_adaptive') {
        currentVoice = this.pickWaveSyncedVoice(true);
      } else {
        currentVoice = this.musicalModeStyle;
        this.activeResolvedVoice = currentVoice;
      }

      const motifName = this.scheduleResolvedVoiceCycle(
        this.ctx,
        this.nextMelodyAt,
        0,
        Number.POSITIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        this.baseFreq,
        this.brainwaveMode,
        currentVoice,
        melodyTarget,
        livePink,
        this.melodyStep,
        () => Math.random(),
        this.scheduledMelodySources
      );
      this.activeMotifName = motifName;
      this.melodyStep++;
      this.notifyProceduralStatusListeners();

      this.nextMelodyAt += melodyCycleSec;
    }
  }

  private startMusicModeSchedulers(randomizeForWave: boolean = true) {
    if (!this.ctx || !this.chordsGain || !this.isChordsPlaying) return;

    this.pickWaveSyncedVoice(randomizeForWave);
    this.chordListCache = this.getSolfeggioHarmonicChords(this.baseFreq);
    this.chordCycleStep = randomizeForWave ? Math.floor(Math.random() * this.chordListCache.length) : 0;

    const nowAudio = this.ctx.currentTime;
    this.nextChordAt = nowAudio;
    this.nextMelodyAt = nowAudio;

    this.pumpMusicLookahead();
  }

  public async startAmbientChords(_progressionId: string = 'solfeggio_adaptive') {
    if (this.instantStopTimeout) {
      clearTimeout(this.instantStopTimeout);
      this.instantStopTimeout = null;
    }
    if (this.chordInterval) {
      clearInterval(this.chordInterval);
      this.chordInterval = null;
    }
    this.clearMelodyTimers();

    this.isChordsPlaying = true;
    this.isMusicalModeEnabled = true;

    await this.initContext();
    if (!this.ctx || !this.masterGain || !this.isChordsPlaying) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (err) {
        console.warn('AudioContext resume notice:', err);
      }
    }
    if (!this.isChordsPlaying) return;

    // Clear any intervals that may have started during concurrent awaits
    if (this.chordInterval) {
      clearInterval(this.chordInterval);
      this.chordInterval = null;
    }
    this.clearMelodyTimers();

    const now = this.ctx.currentTime;
    // Restore masterGain if an earlier instantStop() muted masterGain to 0.00001
    if (!this.isFadingOut && this.masterGain.gain.value < 0.01) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(Math.max(0.1, this.masterVol), now + 0.12);
    }

    if (!this.musicWaveModGain) {
      this.musicWaveModGain = this.ctx.createGain();
      this.musicWaveModGain.channelCount = 2;
      this.musicWaveModGain.channelCountMode = 'explicit';
      this.musicWaveModGain.gain.setValueAtTime(1.0, now);
      this.musicWaveModGain.connect(this.masterGain);
    }

    if (!this.musicWaveLfo) {
      this.musicWaveLfo = this.ctx.createOscillator();
      this.musicWaveLfo.type = 'sine';
      this.musicWaveLfoDepth = this.ctx.createGain();
      this.musicWaveLfo.connect(this.musicWaveLfoDepth);
      this.musicWaveLfoDepth.connect(this.musicWaveModGain.gain);
      this.musicWaveLfo.start(now);
    }
    this.syncWaveModulationBus(true);

    if (!this.chordsGain) {
      this.chordsGain = this.ctx.createGain();
      this.chordsGain.channelCount = 2;
      this.chordsGain.channelCountMode = 'explicit';
      this.chordsGain.connect(this.musicWaveModGain);
    }
    this.chordsGain.gain.cancelScheduledValues(now);
    this.chordsGain.gain.setValueAtTime(0.0001, now);
    this.chordsGain.gain.linearRampToValueAtTime(this.chordsVolume * 0.95, now + 1.2);

    if (!this.melodyBusGain) {
      this.melodyBusGain = this.ctx.createGain();
      this.melodyBusGain.channelCount = 2;
      this.melodyBusGain.channelCountMode = 'explicit';
      this.melodyBusGain.gain.setValueAtTime(1.0, now);
      this.melodyBusGain.connect(this.chordsGain);

      // Warm cross-channel stereo meditation echo send (preserves distinct L/R instrument positions while blooming)
      try {
        const splitter = this.ctx.createChannelSplitter(2);
        const delayLtoR = this.ctx.createDelay(1.0);
        delayLtoR.delayTime.setValueAtTime(0.27, now);
        const delayRtoL = this.ctx.createDelay(1.0);
        delayRtoL.delayTime.setValueAtTime(0.39, now);

        const dampL = this.ctx.createBiquadFilter();
        dampL.type = 'lowpass';
        dampL.frequency.setValueAtTime(1650, now);
        const dampR = this.ctx.createBiquadFilter();
        dampR.type = 'lowpass';
        dampR.frequency.setValueAtTime(1500, now);

        const wetGainL = this.ctx.createGain();
        wetGainL.gain.setValueAtTime(0.18, now);
        const wetGainR = this.ctx.createGain();
        wetGainR.gain.setValueAtTime(0.18, now);

        const echoMerger = this.ctx.createChannelMerger(2);
        this.melodyBusGain.connect(splitter);

        // Left melodies bloom gently onto distant Right air & vice versa
        splitter.connect(delayLtoR, 0);
        delayLtoR.connect(dampL);
        dampL.connect(wetGainL);
        wetGainL.connect(echoMerger, 0, 1);

        splitter.connect(delayRtoL, 1);
        delayRtoL.connect(dampR);
        dampR.connect(wetGainR);
        wetGainR.connect(echoMerger, 0, 0);

        echoMerger.connect(this.chordsGain);
        this.musicAmbienceNodes.push(splitter, delayLtoR, delayRtoL, dampL, dampR, wetGainL, wetGainR, echoMerger);
      } catch {}
    }

    this.startMusicModeSchedulers(true);
  }

  private triggerAmbientChord(
    frequencies: number[],
    peakScale: number = 0.68,
    filterPeakHz: number = 2200,
    atTime?: number
  ) {
    if (!this.ctx || !this.chordsGain) return;

    const now = Math.max(this.ctx.currentTime, atTime ?? this.ctx.currentTime);
    const duration = 9.5; // Overlaps with next chord for smooth musical pad transition

    if (atTime === undefined || Math.abs(now - this.ctx.currentTime) < 0.05) {
      this.lastChordTime = performance.now();
      this.activeChordFrequencies = [...frequencies];
    }

    this.scheduledChordMeta.push({
      startTimeAudio: now,
      endTimeAudio: now + duration,
      frequencies: [...frequencies],
    });

    const padGain = this.ctx.createGain();
    padGain.channelCount = 2;
    padGain.channelCountMode = 'explicit';
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(peakScale, now + 2.6); // Lush, warm, clearly audible swelling attack
    padGain.gain.setValueAtTime(peakScale, now + 2.6); // Sustain anchor
    padGain.gain.linearRampToValueAtTime(peakScale * 0.85, now + 6.2); // Warm gentle sustained presence
    padGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Warm Resonant Lowpass Filter with stereo 2-channel preservation
    const filter = this.ctx.createBiquadFilter();
    filter.channelCount = 2;
    filter.channelCountMode = 'explicit';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1100, filterPeakHz * 0.5), now);
    filter.frequency.linearRampToValueAtTime(filterPeakHz, now + 2.6);
    filter.frequency.linearRampToValueAtTime(Math.max(950, filterPeakHz * 0.6), now + 6.2);
    filter.frequency.linearRampToValueAtTime(850, now + duration);
    filter.Q.setValueAtTime(1.1, now);

    padGain.connect(filter);
    filter.connect(this.chordsGain);

    const oscs: OscillatorNode[] = [];

    frequencies.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      // Alternate sine and warm triangle for lush harmonic overtone body
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      // Gentle pitch micro-chorus for expansive stereo-like depth
      const detune = (idx - 1.5) * 3.2;
      osc.detune.setValueAtTime(detune, now);

      // Expansive Stereo Panning
      if (this.ctx.createStereoPanner) {
        try {
          const panner = this.ctx.createStereoPanner();
          const pan = (idx - 1.5) * 0.48; // Wide stereo spread between -0.72 and +0.72
          panner.pan.setValueAtTime(pan, now);
          osc.connect(panner);
          panner.connect(padGain);
        } catch {
          osc.connect(padGain);
        }
      } else {
        osc.connect(padGain);
      }

      osc.start(now);
      osc.stop(now + duration + 0.1);
      oscs.push(osc);
    });

    this.currentChordNodes.push({ oscs, gain: padGain, endTimeAudio: now + duration + 0.1 });
  }

  public stopAmbientChords() {
    this.isChordsPlaying = false;
    this.lastChordTime = 0;
    this.activeChordFrequencies = [];
    this.scheduledChordMeta = [];
    this.nextChordAt = 0;
    this.nextMelodyAt = 0;

    if (this.chordInterval) {
      clearInterval(this.chordInterval);
      this.chordInterval = null;
    }
    this.clearMelodyTimers();

    if (this.ctx && this.chordsGain) {
      const now = this.ctx.currentTime;
      const releaseTime = 0.035; // 35ms smooth linear ramp down to silence
      this.chordsGain.gain.cancelScheduledValues(now);
      this.chordsGain.gain.setValueAtTime(Math.max(0.0001, this.chordsGain.gain.value), now);
      this.chordsGain.gain.linearRampToValueAtTime(0.00001, now + releaseTime);

      const stopTime = now + releaseTime + 0.005;
      this.currentChordNodes.forEach(({ oscs }) => {
        try {
          oscs.forEach((o) => o.stop(stopTime));
        } catch {}
      });
      this.stopScheduledMelodySources(stopTime);
    } else {
      this.stopScheduledMelodySources(0);
    }

    if (this.musicWaveLfo) {
      try {
        this.musicWaveLfo.stop();
        this.musicWaveLfo.disconnect();
      } catch {}
      this.musicWaveLfo = null;
    }
    if (this.musicWaveLfoDepth) {
      try {
        this.musicWaveLfoDepth.disconnect();
      } catch {}
      this.musicWaveLfoDepth = null;
    }
    if (this.musicWaveModGain) {
      try {
        this.musicWaveModGain.disconnect();
      } catch {}
      this.musicWaveModGain = null;
    }
    if (this.melodyBusGain) {
      try {
        this.melodyBusGain.disconnect();
      } catch {}
      this.melodyBusGain = null;
    }
    this.musicAmbienceOscs.forEach((o) => {
      try { o.stop(); o.disconnect(); } catch {}
    });
    this.musicAmbienceOscs = [];
    this.musicAmbienceNodes.forEach((n) => {
      try { n.disconnect(); } catch {}
    });
    this.musicAmbienceNodes = [];
    if (this.chordsGain) {
      try {
        this.chordsGain.disconnect();
      } catch {}
      this.chordsGain = null;
    }

    setTimeout(() => {
      this.currentChordNodes.forEach(({ gain }) => {
        try {
          gain.disconnect();
        } catch (e) {}
      });
      this.currentChordNodes = [];
    }, 55);
  }

  /**
   * Returns ambient ethereal pad status and real-time swelling envelope (0.0 to 1.0)
   * synchronized with chord attack, sustain, and cross-fading decay for visualizer effects.
   * Also computes peakBloom specifically when the ambient chord swell peaks in volume.
   */
  public getMusicalPadSwell(): {
    isActive: boolean;
    envelope: number; // 0 to 1
    peakBloom: number; // 0 to 1, scales specifically when ambient chord swells peak in volume
    frequencies: number[];
    keyName: string;
    volume: number;
    isPeak: boolean;
  } {
    if (!this.isMusicalModeEnabled || !this.isChordsPlaying || !this.ctx) {
      return {
        isActive: false,
        envelope: 0,
        peakBloom: 0,
        frequencies: [],
        keyName: this.getSolfeggioKeyName(this.baseFreq),
        volume: this.chordsVolume,
        isPeak: false,
      };
    }

    const nowAudio = this.ctx.currentTime;
    let activeChord: { startTimeAudio: number; endTimeAudio: number; frequencies: number[] } | null = null;
    for (let i = this.scheduledChordMeta.length - 1; i >= 0; i--) {
      const c = this.scheduledChordMeta[i];
      if (c.startTimeAudio <= nowAudio && c.endTimeAudio > nowAudio) {
        activeChord = c;
        break;
      }
    }

    const elapsed = activeChord
      ? Math.max(0, nowAudio - activeChord.startTimeAudio)
      : this.lastChordTime
      ? (performance.now() - this.lastChordTime) / 1000
      : 0;

    if (!activeChord && !this.lastChordTime) {
      return {
        isActive: false,
        envelope: 0,
        peakBloom: 0,
        frequencies: [],
        keyName: this.getSolfeggioKeyName(this.baseFreq),
        volume: this.chordsVolume,
        isPeak: false,
      };
    }

    let env = 0;
    // 2.6s swelling attack, sustain plateau until 6.2s, smooth cross-fade until 9.5s
    if (elapsed < 2.6) {
      const t = elapsed / 2.6;
      env = 0.5 * (1 - Math.cos(t * Math.PI));
    } else if (elapsed < 6.2) {
      const sustainT = (elapsed - 2.6) / 3.6;
      env = 1.0 - (sustainT * 0.12) + (Math.sin(elapsed * 1.5) * 0.05);
    } else if (elapsed < 9.5) {
      const decayT = (elapsed - 6.2) / 3.3;
      env = Math.max(0, 0.88 * (1 - decayT));
    } else {
      env = 0;
    }

    env = Math.max(0, Math.min(1, env));

    // Calculate Etheric Bloom factor: specifically peaks when swell hits maximum volume (2.0s - 4.5s)
    let peakBloom = 0;
    if (elapsed >= 1.4 && elapsed <= 4.8) {
      // Gaussian curve centered around 2.6s where chord swell hits peak gain
      const peakCenter = 2.6;
      const dist = Math.abs(elapsed - peakCenter);
      peakBloom = Math.max(0, Math.exp(-(dist * dist) / 1.25));
    }

    return {
      isActive: true,
      envelope: env,
      peakBloom: Math.max(0, Math.min(1, peakBloom)),
      frequencies: activeChord ? activeChord.frequencies : this.activeChordFrequencies,
      keyName: this.getSolfeggioKeyName(this.baseFreq),
      volume: this.chordsVolume,
      isPeak: peakBloom > 0.35,
    };
  }

  // PROCEDURAL NATURE SOUND SYNTHESIS
  public updateNatureSound(id: string, enabled: boolean, volume: number, fadeDurationSeconds: number = 3.5) {
    this.stagedNatureLevels[id] = enabled ? volume : 0;
    if (!this.isPlaying) {
      return;
    }
    if (!this.ctx || !this.masterGain) {
      this.initContext();
      return;
    }

    const existing = this.natureNodes.get(id);
    const now = this.ctx.currentTime;
    const fadeSec = Math.max(1.0, Math.min(5.0, fadeDurationSeconds));

    // Cancel pending timeout for this sound
    const existingTimer = this.natureTimeouts.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.natureTimeouts.delete(id);
    }

    if (enabled) {
      if (existing) {
        // Smoothly ramp to target volume over fadeSec seconds
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
        existing.gain.gain.linearRampToValueAtTime(volume * 0.6, now + fadeSec);
      } else {
        // Create procedural generator with smooth fade-in
        this.createNatureGenerator(id, volume, fadeSec);
      }
      this.recalculateNormalization();
    } else {
      if (existing) {
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
        existing.gain.gain.linearRampToValueAtTime(0.0001, now + 1.2);
        const tid = window.setTimeout(() => {
          this.natureTimeouts.delete(id);
          if ((this.stagedNatureLevels[id] ?? 0) <= 0) {
            existing.cleanup();
            this.natureNodes.delete(id);
            this.recalculateNormalization();
          }
        }, 1300);
        this.natureTimeouts.set(id, tid);
      }
    }
  }

  private stopAllNatureSounds() {
    this.natureTimeouts.forEach((tid) => clearTimeout(tid));
    this.natureTimeouts.clear();
    if (this.ctx && this.natureNodes.size > 0) {
      const now = this.ctx.currentTime;
      const releaseTime = 0.045;
      const nodesToClean = Array.from(this.natureNodes.values());
      this.natureNodes.clear();
      nodesToClean.forEach((node) => {
        try {
          node.gain.gain.cancelScheduledValues(now);
          node.gain.gain.setValueAtTime(Math.max(0.0001, node.gain.gain.value), now);
          node.gain.gain.linearRampToValueAtTime(0.00001, now + releaseTime);
          setTimeout(() => {
            try {
              node.cleanup();
            } catch {}
          }, Math.round((releaseTime + 0.02) * 1000));
        } catch {
          node.cleanup();
        }
      });
    } else {
      this.natureNodes.forEach((node) => node.cleanup());
      this.natureNodes.clear();
    }
    this.recalculateNormalization();
  }

  private createNatureGenerator(id: string, volume: number, fadeDurationSeconds: number = 3.5) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const fadeSec = Math.max(0.4, Math.min(5.0, fadeDurationSeconds));

    const soundGain = this.ctx.createGain();
    soundGain.gain.setValueAtTime(0.0001, now);
    soundGain.gain.linearRampToValueAtTime(volume * 0.6, now + fadeSec);
    soundGain.connect(this.masterGain);

    let cleanup = () => {
      try {
        soundGain.disconnect();
      } catch (e) {}
    };

    switch (id) {
      case 'rain': {
        // Hyper-Realistic Rain: Multi-layered pink noise bed + organic rain drops
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.createPinkNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const rainFilter = this.ctx.createBiquadFilter();
        rainFilter.type = 'lowpass';
        rainFilter.frequency.value = 1800;

        const rainHighPass = this.ctx.createBiquadFilter();
        rainHighPass.type = 'highpass';
        rainHighPass.frequency.value = 320;

        noiseSource.connect(rainFilter);
        rainFilter.connect(rainHighPass);
        rainHighPass.connect(soundGain);
        noiseSource.start(now);

        // Randomized raindrop clicks on foliage
        let rainDropTimer: number | null = null;
        const triggerDrop = () => {
          if (!this.ctx) return;
          const dropOsc = this.ctx.createOscillator();
          const dropGain = this.ctx.createGain();
          const dropFreq = 2200 + Math.random() * 2800;
          dropOsc.type = 'sine';
          dropOsc.frequency.setValueAtTime(dropFreq, this.ctx.currentTime);
          dropOsc.frequency.exponentialRampToValueAtTime(dropFreq * 0.4, this.ctx.currentTime + 0.035);

          dropGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
          dropGain.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.08, this.ctx.currentTime + 0.003);
          dropGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.035);

          dropOsc.connect(dropGain);
          dropGain.connect(soundGain);

          dropOsc.start(this.ctx.currentTime);
          dropOsc.stop(this.ctx.currentTime + 0.04);
        };

        rainDropTimer = window.setInterval(() => {
          if (Math.random() > 0.3) triggerDrop();
          if (Math.random() > 0.6) setTimeout(triggerDrop, 40);
        }, 110);

        cleanup = () => {
          try {
            if (rainDropTimer) clearInterval(rainDropTimer);
            noiseSource.stop();
            noiseSource.disconnect();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'ocean': {
        // Ocean Swells with Seafoam Sizzle & Undertow
        const bufferSize = this.ctx.sampleRate * 4;
        const noiseBuffer = this.createBrownNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 280;
        filter.Q.value = 2.2;

        // Seafoam sizzle on crests
        const foamBuffer = this.createPinkNoiseBuffer(bufferSize);
        const foamSource = this.ctx.createBufferSource();
        foamSource.buffer = foamBuffer;
        foamSource.loop = true;

        const foamFilter = this.ctx.createBiquadFilter();
        foamFilter.type = 'bandpass';
        foamFilter.frequency.value = 3200;
        foamFilter.Q.value = 1.4;

        const foamGain = this.ctx.createGain();
        foamGain.gain.value = 0.08;

        // Slow wave swell LFO (11s tidal cycle)
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.09;

        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 420;

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        noiseSource.connect(filter);
        filter.connect(soundGain);

        foamSource.connect(foamFilter);
        foamFilter.connect(foamGain);
        foamGain.connect(soundGain);

        noiseSource.start(now);
        foamSource.start(now);
        lfo.start(now);

        cleanup = () => {
          try {
            noiseSource.stop();
            foamSource.stop();
            lfo.stop();
            noiseSource.disconnect();
            foamSource.disconnect();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'birds': {
        // Procedurally Synthesized Forest Songbirds
        let birdTimer: number | null = null;

        const chirpPhrase = () => {
          if (!this.ctx) return;
          const baseChirp = 2800 + Math.random() * 1400;
          const notes = 3 + Math.floor(Math.random() * 4);
          let delay = 0;

          for (let i = 0; i < notes; i++) {
            setTimeout(() => {
              if (!this.ctx) return;
              const osc = this.ctx.createOscillator();
              const bGain = this.ctx.createGain();
              const t = this.ctx.currentTime;
              const targetF = baseChirp + (Math.random() - 0.5) * 800;

              osc.type = 'sine';
              osc.frequency.setValueAtTime(targetF, t);
              osc.frequency.exponentialRampToValueAtTime(targetF * (Math.random() > 0.5 ? 1.3 : 0.8), t + 0.08);

              bGain.gain.setValueAtTime(0.0001, t);
              bGain.gain.linearRampToValueAtTime(0.09, t + 0.015);
              bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

              osc.connect(bGain);
              bGain.connect(soundGain);

              osc.start(t);
              osc.stop(t + 0.09);
            }, delay);
            delay += 90 + Math.random() * 60;
          }
        };

        birdTimer = window.setInterval(() => {
          if (Math.random() > 0.45) chirpPhrase();
        }, 2400);

        // Immediate first chirp
        setTimeout(chirpPhrase, 400);

        cleanup = () => {
          if (birdTimer) clearInterval(birdTimer);
          soundGain.disconnect();
        };
        break;
      }

      case 'wind': {
        // Forest Wind: Dual sweeping bandpass filters + organic canopy flutter
        const bufferSize = this.ctx.sampleRate * 3;
        const noiseBuffer = this.createPinkNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 420;
        filter.Q.value = 1.9;

        const filter2 = this.ctx.createBiquadFilter();
        filter2.type = 'lowpass';
        filter2.frequency.value = 900;

        const windLfo = this.ctx.createOscillator();
        windLfo.type = 'sine';
        windLfo.frequency.value = 0.12;

        const windLfoGain = this.ctx.createGain();
        windLfoGain.gain.value = 260;

        windLfo.connect(windLfoGain);
        windLfoGain.connect(filter.frequency);

        noiseSource.connect(filter);
        filter.connect(filter2);
        filter2.connect(soundGain);

        noiseSource.start(now);
        windLfo.start(now);

        cleanup = () => {
          try {
            noiseSource.stop();
            windLfo.stop();
            noiseSource.disconnect();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'thunder': {
        // Distant Rolling Thunder
        let thunderTimer: number | null = null;

        const rollThunder = () => {
          if (!this.ctx) return;
          const t = this.ctx.currentTime;
          const dur = 4.5 + Math.random() * 2.0;

          const nBuffer = this.createBrownNoiseBuffer(this.ctx.sampleRate * 4);
          const nSource = this.ctx.createBufferSource();
          nSource.buffer = nBuffer;

          const tFilter = this.ctx.createBiquadFilter();
          tFilter.type = 'lowpass';
          tFilter.frequency.setValueAtTime(80, t);
          tFilter.frequency.linearRampToValueAtTime(140, t + 1.2);
          tFilter.frequency.exponentialRampToValueAtTime(45, t + dur);

          const tGain = this.ctx.createGain();
          tGain.gain.setValueAtTime(0.0001, t);
          tGain.gain.linearRampToValueAtTime(0.25, t + 0.8);
          tGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          nSource.connect(tFilter);
          tFilter.connect(tGain);
          tGain.connect(soundGain);

          nSource.start(t);
          nSource.stop(t + dur + 0.1);
        };

        thunderTimer = window.setInterval(() => {
          if (Math.random() > 0.5) rollThunder();
        }, 8000);

        setTimeout(rollThunder, 1000);

        cleanup = () => {
          if (thunderTimer) clearInterval(thunderTimer);
          soundGain.disconnect();
        };
        break;
      }

      case 'stream': {
        // Mountain Stream: Multi-formant liquid bubbling
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.createPinkNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter1 = this.ctx.createBiquadFilter();
        filter1.type = 'bandpass';
        filter1.frequency.value = 680;
        filter1.Q.value = 4.2;

        const filter2 = this.ctx.createBiquadFilter();
        filter2.type = 'bandpass';
        filter2.frequency.value = 1480;
        filter2.Q.value = 5.2;

        const flutterLfo = this.ctx.createOscillator();
        flutterLfo.type = 'sine';
        flutterLfo.frequency.value = 3.8;

        const flutterGain = this.ctx.createGain();
        flutterGain.gain.value = 140;
        flutterLfo.connect(flutterGain);
        flutterGain.connect(filter1.frequency);

        noiseSource.connect(filter1);
        noiseSource.connect(filter2);
        filter1.connect(soundGain);
        filter2.connect(soundGain);

        noiseSource.start(now);
        flutterLfo.start(now);

        cleanup = () => {
          try {
            noiseSource.stop();
            flutterLfo.stop();
            noiseSource.disconnect();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'crickets': {
        // Night Meadow Crickets
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = 4600;

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 5150;

        const cricketGain = this.ctx.createGain();
        cricketGain.gain.value = 0.08;

        const pulseLfo = this.ctx.createOscillator();
        pulseLfo.type = 'triangle';
        pulseLfo.frequency.value = 15;

        const cadenceLfo = this.ctx.createOscillator();
        cadenceLfo.type = 'sine';
        cadenceLfo.frequency.value = 0.75;

        osc1.connect(cricketGain);
        osc2.connect(cricketGain);
        cricketGain.connect(soundGain);

        osc1.start(now);
        osc2.start(now);
        pulseLfo.start(now);
        cadenceLfo.start(now);

        cleanup = () => {
          try {
            osc1.stop();
            osc2.stop();
            pulseLfo.stop();
            cadenceLfo.stop();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'fire': {
        // Campfire: Low warm rumble + dynamic cedar wood pops
        const bufferSize = this.ctx.sampleRate * 2;
        const noiseBuffer = this.createBrownNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const rumbleFilter = this.ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.value = 170;

        noiseSource.connect(rumbleFilter);
        rumbleFilter.connect(soundGain);
        noiseSource.start(now);

        // Crackle impulse spikes
        let crackleTimer: number | null = null;
        const triggerPop = () => {
          if (!this.ctx) return;
          const popBuffer = this.ctx.createBuffer(1, 400, this.ctx.sampleRate);
          const data = popBuffer.getChannelData(0);
          for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 50);
          }
          const popSource = this.ctx.createBufferSource();
          popSource.buffer = popBuffer;

          const pFilter = this.ctx.createBiquadFilter();
          pFilter.type = 'bandpass';
          pFilter.frequency.value = 1800 + Math.random() * 1500;

          const pGain = this.ctx.createGain();
          pGain.gain.value = 0.12 + Math.random() * 0.12;

          popSource.connect(pFilter);
          pFilter.connect(pGain);
          pGain.connect(soundGain);

          popSource.start();
        };

        crackleTimer = window.setInterval(() => {
          if (Math.random() > 0.4) triggerPop();
          if (Math.random() > 0.7) setTimeout(triggerPop, 35);
        }, 120);

        cleanup = () => {
          try {
            if (crackleTimer) clearInterval(crackleTimer);
            noiseSource.stop();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'bowls': {
        // Singing Bowls Continuous Drone
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 432;

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.value = 864;

        const chorusLfo = this.ctx.createOscillator();
        chorusLfo.type = 'sine';
        chorusLfo.frequency.value = 0.22;

        const chorusGain = this.ctx.createGain();
        chorusGain.gain.value = 2.0;
        chorusLfo.connect(chorusGain);
        chorusGain.connect(osc.frequency);

        const bowlGain = this.ctx.createGain();
        bowlGain.gain.value = 0.16;

        osc.connect(bowlGain);
        osc2.connect(bowlGain);
        bowlGain.connect(soundGain);

        osc.start(now);
        osc2.start(now);
        chorusLfo.start(now);

        cleanup = () => {
          try {
            osc.stop();
            osc2.stop();
            chorusLfo.stop();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'koshi': {
        // Koshi Bamboo Wind Chimes in 432Hz Pentatonic
        let koshiTimer: number | null = null;
        const koshiPitches = [432, 513.7, 576.7, 647.3, 769.8, 864];

        const ringChime = () => {
          if (!this.ctx) return;
          const t = this.ctx.currentTime;
          const f = koshiPitches[Math.floor(Math.random() * koshiPitches.length)];

          const cOsc = this.ctx.createOscillator();
          const cOsc2 = this.ctx.createOscillator();
          const cGain = this.ctx.createGain();

          cOsc.type = 'sine';
          cOsc.frequency.setValueAtTime(f, t);
          cOsc2.type = 'triangle';
          cOsc2.frequency.setValueAtTime(f * 2.76, t);

          cGain.gain.setValueAtTime(0.0001, t);
          cGain.gain.linearRampToValueAtTime(0.12, t + 0.01);
          cGain.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);

          cOsc.connect(cGain);
          cOsc2.connect(cGain);
          cGain.connect(soundGain);

          cOsc.start(t);
          cOsc2.start(t);
          cOsc.stop(t + 4.0);
          cOsc2.stop(t + 4.0);
        };

        koshiTimer = window.setInterval(() => {
          if (Math.random() > 0.35) ringChime();
        }, 1800);

        setTimeout(ringChime, 300);

        cleanup = () => {
          if (koshiTimer) clearInterval(koshiTimer);
          soundGain.disconnect();
        };
        break;
      }

      case 'flute': {
        // Native Zen Bansuri Flute in 432Hz
        let fluteTimer: number | null = null;
        const fluteNotes = [432, 484.9, 513.7, 576.7, 647.3];

        const playFlutePhrase = () => {
          if (!this.ctx) return;
          const t = this.ctx.currentTime;
          const f = fluteNotes[Math.floor(Math.random() * fluteNotes.length)];
          const dur = 3.2 + Math.random() * 1.5;

          const fOsc = this.ctx.createOscillator();
          fOsc.type = 'sine';
          fOsc.frequency.setValueAtTime(f, t);

          // Soft breath vibrato
          const vLfo = this.ctx.createOscillator();
          vLfo.type = 'sine';
          vLfo.frequency.value = 4.8;
          const vGain = this.ctx.createGain();
          vGain.gain.value = 3.5;
          vLfo.connect(vGain);
          vGain.connect(fOsc.frequency);

          const fGain = this.ctx.createGain();
          fGain.gain.setValueAtTime(0.0001, t);
          fGain.gain.linearRampToValueAtTime(0.14, t + 0.8);
          fGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          fOsc.connect(fGain);
          fGain.connect(soundGain);

          fOsc.start(t);
          vLfo.start(t);
          fOsc.stop(t + dur + 0.1);
          vLfo.stop(t + dur + 0.1);
        };

        fluteTimer = window.setInterval(() => {
          if (Math.random() > 0.4) playFlutePhrase();
        }, 4500);

        setTimeout(playFlutePhrase, 500);

        cleanup = () => {
          if (fluteTimer) clearInterval(fluteTimer);
          soundGain.disconnect();
        };
        break;
      }

      case 'ocarina': {
        // Gentle Ceramic Ocarina Lullaby Tunes in 432Hz (worker look-ahead)
        let active = true;
        let nextAt = now + 0.15;
        let trackedSources: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }> = [];
        const pump = (nowAudio: number) => {
          if (!active) return;
          trackedSources = trackedSources.filter((s) => s.endTimeAudio > nowAudio - 0.5);
          if (nextAt < nowAudio - 0.5) nextAt = nowAudio;
          while (nextAt < nowAudio + 10.0) {
            this.scheduleOcarinaLullabyPhrase(
              soundGain,
              0.24,
              false,
              () => active,
              nextAt,
              trackedSources
            );
            nextAt += 10.0;
          }
        };
        pump(now);
        this.natureLookaheadCallbacks.add(pump);

        cleanup = () => {
          active = false;
          this.natureLookaheadCallbacks.delete(pump);
          const stopAt = this.ctx ? this.ctx.currentTime + 0.04 : 0;
          trackedSources.forEach(({ source }) => {
            try {
              source.stop(stopAt);
            } catch {}
          });
          trackedSources = [];
          soundGain.disconnect();
        };
        break;
      }

      case 'native_bass_flute': {
        // Deep Cedarwood Bass Native American Style Flute in 432Hz Minor Pentatonic (worker look-ahead)
        let active = true;
        let nextAt = now + 0.2;
        let trackedSources: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }> = [];
        const pump = (nowAudio: number) => {
          if (!active) return;
          trackedSources = trackedSources.filter((s) => s.endTimeAudio > nowAudio - 0.5);
          if (nextAt < nowAudio - 0.5) nextAt = nowAudio;
          while (nextAt < nowAudio + 10.0) {
            this.scheduleBassNativeFlutePhrase(
              soundGain,
              0.28,
              false,
              () => active,
              nextAt,
              trackedSources
            );
            nextAt += 11.5;
          }
        };
        pump(now);
        this.natureLookaheadCallbacks.add(pump);

        cleanup = () => {
          active = false;
          this.natureLookaheadCallbacks.delete(pump);
          const stopAt = this.ctx ? this.ctx.currentTime + 0.04 : 0;
          trackedSources.forEach(({ source }) => {
            try {
              source.stop(stopAt);
            } catch {}
          });
          trackedSources = [];
          soundGain.disconnect();
        };
        break;
      }

      case 'huaca': {
        // Multi-Chamber Andean Terracotta Huaca Vessel Flute in 432Hz (worker look-ahead)
        let active = true;
        let nextAt = now + 0.18;
        let trackedSources: Array<{ source: AudioScheduledSourceNode; endTimeAudio: number }> = [];
        const pump = (nowAudio: number) => {
          if (!active) return;
          trackedSources = trackedSources.filter((s) => s.endTimeAudio > nowAudio - 0.5);
          if (nextAt < nowAudio - 0.5) nextAt = nowAudio;
          while (nextAt < nowAudio + 10.0) {
            this.scheduleHuacaPhrase(
              soundGain,
              0.26,
              false,
              () => active,
              nextAt,
              trackedSources
            );
            nextAt += 11.2;
          }
        };
        pump(now);
        this.natureLookaheadCallbacks.add(pump);

        cleanup = () => {
          active = false;
          this.natureLookaheadCallbacks.delete(pump);
          const stopAt = this.ctx ? this.ctx.currentTime + 0.04 : 0;
          trackedSources.forEach(({ source }) => {
            try {
              source.stop(stopAt);
            } catch {}
          });
          trackedSources = [];
          soundGain.disconnect();
        };
        break;
      }

      case 'cello': {
        // Deep Bowing Cello Drone (108Hz / 216Hz)
        const c1 = this.ctx.createOscillator();
        c1.type = 'sawtooth';
        c1.frequency.value = 108; // 1/4th of 432Hz

        const c2 = this.ctx.createOscillator();
        c2.type = 'triangle';
        c2.frequency.value = 216; // 1/2 of 432Hz

        const cFilter = this.ctx.createBiquadFilter();
        cFilter.type = 'lowpass';
        cFilter.frequency.value = 340;
        cFilter.Q.value = 1.8;

        const cGain = this.ctx.createGain();
        cGain.gain.value = 0.14;

        c1.connect(cFilter);
        c2.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(soundGain);

        c1.start(now);
        c2.start(now);

        cleanup = () => {
          try {
            c1.stop();
            c2.stop();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }

      case 'harp': {
        // Celestial Harp Plucks
        let harpTimer: number | null = null;
        const harpScale = [256.9, 288.3, 323.6, 384.9, 432, 513.7, 576.7];

        const pluckHarp = () => {
          if (!this.ctx) return;
          const t = this.ctx.currentTime;
          const f = harpScale[Math.floor(Math.random() * harpScale.length)];

          const hOsc = this.ctx.createOscillator();
          hOsc.type = 'triangle';
          hOsc.frequency.setValueAtTime(f, t);

          const hGain = this.ctx.createGain();
          hGain.gain.setValueAtTime(0.0001, t);
          hGain.gain.linearRampToValueAtTime(0.12, t + 0.008);
          hGain.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);

          hOsc.connect(hGain);
          hGain.connect(soundGain);

          hOsc.start(t);
          hOsc.stop(t + 3.0);
        };

        harpTimer = window.setInterval(() => {
          if (Math.random() > 0.4) pluckHarp();
        }, 1600);

        setTimeout(pluckHarp, 400);

        cleanup = () => {
          if (harpTimer) clearInterval(harpTimer);
          soundGain.disconnect();
        };
        break;
      }

      case 'tanpura': {
        // Sacred Indian Tanpura Drone in 432Hz (Pa, Sa, Sa, Sa)
        const strings = [324, 432, 432.5, 216];
        const oscs: OscillatorNode[] = [];
        const tGain = this.ctx.createGain();
        tGain.gain.value = 0.12;

        const tFilter = this.ctx.createBiquadFilter();
        tFilter.type = 'lowpass';
        tFilter.frequency.value = 1100;

        strings.forEach((freq, i) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          osc.type = i === 3 ? 'sawtooth' : 'triangle';
          osc.frequency.value = freq;
          osc.connect(tFilter);
          osc.start(now);
          oscs.push(osc);
        });

        tFilter.connect(tGain);
        tGain.connect(soundGain);

        cleanup = () => {
          oscs.forEach((o) => {
            try {
              o.stop();
            } catch (e) {}
          });
          soundGain.disconnect();
        };
        break;
      }

      case 'brown_noise': {
        // Velvet Brown Noise for deep sleep
        const bufferSize = this.ctx.sampleRate * 3;
        const noiseBuffer = this.createBrownNoiseBuffer(bufferSize);
        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 380;

        noiseSource.connect(filter);
        filter.connect(soundGain);
        noiseSource.start(now);

        cleanup = () => {
          try {
            noiseSource.stop();
            noiseSource.disconnect();
            soundGain.disconnect();
          } catch (e) {}
        };
        break;
      }
    }

    this.natureNodes.set(id, { gain: soundGain, cleanup });
  }

  // Noise Buffer Helpers
  private createPinkNoiseBuffer(bufferSize: number): AudioBuffer {
    if (!this.ctx) throw new Error('AudioContext required');
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createBrownNoiseBuffer(bufferSize: number): AudioBuffer {
    if (!this.ctx) throw new Error('AudioContext required');
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5; // Gain compensation
    }
    return buffer;
  }

  private stepSleepFadeFromTimestamp() {
    if (!this.isFadingOut || this.sleepFadeDurationMs <= 0 || this.sleepFadeStartMs <= 0) return;
    const startVol = this.preFadeMasterVol ?? this.masterVol;
    const elapsed = Date.now() - this.sleepFadeStartMs;
    const progress = Math.min(1, elapsed / this.sleepFadeDurationMs);

    // Smooth cosine fade directly on masterGain without overwriting user masterVol
    const currentVol = Math.max(0.0001, startVol * Math.cos((progress * Math.PI) / 2));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(currentVol, this.ctx.currentTime, 0.05);
    }

    const remSec = Math.max(0, Math.ceil((this.sleepFadeDurationMs - elapsed) / 1000));
    if (remSec !== this.fadeRemainingSeconds) {
      this.fadeRemainingSeconds = remSec;
      this.notifyFadeListeners();
    }

    if (progress >= 1) {
      if (this.fadeInterval) {
        clearInterval(this.fadeInterval);
        this.fadeInterval = null;
      }
      const restoreVol = this.preFadeMasterVol ?? startVol;
      const cb = this.sleepFadeOnComplete;
      this.sleepFadeStartMs = 0;
      this.sleepFadeDurationMs = 0;
      this.sleepFadeOnComplete = null;
      this.preFadeMasterVol = null;
      this.isFadingOut = false;
      this.fadeRemainingSeconds = 0;
      this.stop();
      this.setMasterVolume(restoreVol); // reset for next session
      this.notifyFadeListeners();
      if (cb) cb();
    }
  }

  // SLEEP TIMER FADE-OUT LOGIC (Default 5 seconds acoustic fade-out)
  public startFadeOut(durationSeconds: number = 5, onComplete: () => void = () => {}) {
    if (!this.ctx || !this.masterGain) {
      onComplete();
      return;
    }

    const startVol = this.preFadeMasterVol ?? this.masterVol;
    this.preFadeMasterVol = startVol;
    const safeDuration = Math.max(1, durationSeconds);
    this.sleepFadeStartMs = Date.now();
    this.sleepFadeDurationMs = safeDuration * 1000;
    this.sleepFadeOnComplete = onComplete;

    this.isFadingOut = true;
    this.fadeDurationSeconds = safeDuration;
    this.fadeRemainingSeconds = Math.max(0, Math.ceil(safeDuration));
    this.notifyFadeListeners();

    if (this.fadeInterval) clearInterval(this.fadeInterval);

    this.fadeInterval = window.setInterval(() => {
      this.stepSleepFadeFromTimestamp();
    }, 100);
  }

  public cancelFadeOut() {
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    this.sleepFadeStartMs = 0;
    this.sleepFadeDurationMs = 0;
    this.sleepFadeOnComplete = null;
    if (this.preFadeMasterVol !== null) {
      this.masterVol = this.preFadeMasterVol;
      this.preFadeMasterVol = null;
    }
    this.isFadingOut = false;
    this.fadeRemainingSeconds = 0;
    this.notifyFadeListeners();
    this.setMasterVolume(this.masterVol);
  }

  // =========================================================================
  // OFFLINE SYNTHESIS HELPERS (Shared Buffers, All 18 Layers & Musical Mode)
  // =========================================================================

  private createSeamlessPinkNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(128, Math.floor(sampleRate * durationSec));
    const fadeLen = Math.min(Math.floor(sampleRate * 0.1), Math.floor(len / 4));
    const totalGen = len + fadeLen;
    const raw = new Float32Array(totalGen);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < totalGen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (i < fadeLen) {
        const theta = (i / fadeLen) * (Math.PI / 2);
        data[i] = raw[i] * Math.sin(theta) + raw[len + i] * Math.cos(theta);
      } else {
        data[i] = raw[i];
      }
    }
    return buffer;
  }

  private createSeamlessBrownNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(128, Math.floor(sampleRate * durationSec));
    const fadeLen = Math.min(Math.floor(sampleRate * 0.1), Math.floor(len / 4));
    const totalGen = len + fadeLen;
    const raw = new Float32Array(totalGen);

    let lastOut = 0;
    let sum = 0;
    for (let i = 0; i < totalGen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      raw[i] = lastOut * 3.5;
      sum += raw[i];
    }
    const mean = sum / totalGen;
    for (let i = 0; i < totalGen; i++) {
      raw[i] = Math.max(-1, Math.min(1, raw[i] - mean));
    }

    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (i < fadeLen) {
        const theta = (i / fadeLen) * (Math.PI / 2);
        data[i] = raw[i] * Math.sin(theta) + raw[len + i] * Math.cos(theta);
      } else {
        data[i] = raw[i];
      }
    }
    return buffer;
  }

  private createRaindropTextureBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(512, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, len, sampleRate);
    const chL = buffer.getChannelData(0);
    const chR = buffer.getChannelData(1);

    const dropCount = Math.max(6, Math.round(durationSec * 8.5));
    for (let d = 0; d < dropCount; d++) {
      const startSample = Math.floor(Math.random() * len);
      const dropDur = 0.032 + Math.random() * 0.014;
      const dropSamples = Math.max(64, Math.floor(dropDur * sampleRate));
      const f0 = 2200 + Math.random() * 2800;
      const f1 = f0 * 0.4;
      const amp = 0.075 + Math.random() * 0.075;
      const pan = Math.random() * 2 - 1;
      const gL = Math.cos(((pan + 1) * Math.PI) / 4);
      const gR = Math.sin(((pan + 1) * Math.PI) / 4);

      let phase = 0;
      for (let i = 0; i < dropSamples; i++) {
        const progress = i / dropSamples;
        const freq = f0 * Math.pow(f1 / f0, progress);
        phase += (2 * Math.PI * freq) / sampleRate;
        const attack = Math.min(1, i / (0.003 * sampleRate));
        const decay = Math.exp(-progress * 6.5);
        const sample = Math.sin(phase) * amp * attack * decay;
        const idx = (startSample + i) % len;
        chL[idx] += sample * gL;
        chR[idx] += sample * gR;
      }
    }
    return buffer;
  }

  private createFireCrackleTextureBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(512, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, len, sampleRate);
    const chL = buffer.getChannelData(0);
    const chR = buffer.getChannelData(1);

    const popCount = Math.max(6, Math.round(durationSec * 7.5));
    for (let p = 0; p < popCount; p++) {
      const startSample = Math.floor(Math.random() * len);
      const popLen = Math.min(480, Math.floor(sampleRate * 0.011));
      const amp = 0.14 + Math.random() * 0.14;
      const centerFreq = 1800 + Math.random() * 1600;
      const pan = (Math.random() * 2 - 1) * 0.7;
      const gL = Math.cos(((pan + 1) * Math.PI) / 4);
      const gR = Math.sin(((pan + 1) * Math.PI) / 4);

      // Simple resonant decay impulse mimicking bandpassed cedar spark pop
      let y1 = 0;
      let y2 = 0;
      const w0 = (2 * Math.PI * centerFreq) / sampleRate;
      const r = 0.88;
      const c1 = 2 * r * Math.cos(w0);
      const c2 = -(r * r);
      for (let i = 0; i < popLen; i++) {
        const x = (Math.random() * 2 - 1) * Math.exp(-i / 52);
        const y = x * 0.25 + c1 * y1 + c2 * y2;
        y2 = y1;
        y1 = y;
        const sample = Math.max(-1, Math.min(1, y * amp));
        const idx = (startSample + i) % len;
        chL[idx] += sample * gL;
        chR[idx] += sample * gR;
      }
    }
    return buffer;
  }

  private scheduleOfflineOcarinaNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sharedPinkBuf: AudioBuffer
  ) {
    const dur = Math.min(durationSec, maxEndT - startT);
    if (dur <= 0.06) return;
    const safeFreq = Math.min(1150, Math.max(180, freq));

    const noteGain = ctx.createGain();
    const atkEnd = startT + Math.min(0.085, dur * 0.35);
    const susEnd = startT + Math.max(Math.min(0.15, dur * 0.4), dur * 0.55);
    noteGain.gain.setValueAtTime(0.0001, startT);
    noteGain.gain.linearRampToValueAtTime(volume, atkEnd);
    if (susEnd > atkEnd && susEnd < startT + dur) {
      noteGain.gain.setValueAtTime(volume * 0.92, susEnd);
    }
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startT + dur);

    const clayFilter = ctx.createBiquadFilter();
    clayFilter.type = 'lowpass';
    clayFilter.frequency.setValueAtTime(Math.min(1800, safeFreq * 2.8), startT);
    clayFilter.Q.setValueAtTime(0.8, startT);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), startT);
      clayFilter.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(targetNode);
    } else {
      clayFilter.connect(noteGain);
      noteGain.connect(targetNode);
    }

    const mainOsc = ctx.createOscillator();
    mainOsc.type = 'sine';
    mainOsc.frequency.setValueAtTime(safeFreq * 0.985, startT);
    mainOsc.frequency.exponentialRampToValueAtTime(safeFreq, startT + Math.min(0.06, dur * 0.3));

    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(safeFreq * 2, startT);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.075, startT);

    const vibLfo = ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(4.2, startT);
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, startT);
    vibDepth.gain.linearRampToValueAtTime(safeFreq * 0.006, startT + Math.min(0.35, dur * 0.6));
    vibLfo.connect(vibDepth);
    vibDepth.connect(mainOsc.frequency);

    const puffDur = Math.min(0.13, dur);
    const puffSrc = ctx.createBufferSource();
    puffSrc.buffer = sharedPinkBuf;
    puffSrc.loop = true;
    const puffFilter = ctx.createBiquadFilter();
    puffFilter.type = 'bandpass';
    puffFilter.frequency.setValueAtTime(Math.min(2000, safeFreq * 1.4), startT);
    puffFilter.Q.setValueAtTime(2.6, startT);
    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.0001, startT);
    puffGain.gain.linearRampToValueAtTime(0.06, startT + Math.min(0.025, puffDur * 0.4));
    puffGain.gain.exponentialRampToValueAtTime(0.0001, startT + puffDur);

    mainOsc.connect(clayFilter);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(clayFilter);
    puffSrc.connect(puffFilter);
    puffFilter.connect(puffGain);
    puffGain.connect(clayFilter);

    const stopAt = Math.min(maxEndT, startT + dur + 0.05);
    mainOsc.start(startT);
    overtoneOsc.start(startT);
    vibLfo.start(startT);
    puffSrc.start(startT, (startT * 0.37) % Math.max(0.1, sharedPinkBuf.duration - 0.1));

    mainOsc.stop(stopAt);
    overtoneOsc.stop(stopAt);
    vibLfo.stop(stopAt);
    puffSrc.stop(Math.min(maxEndT, startT + puffDur + 0.02));
  }

  private scheduleOfflineBassNativeFluteNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    freq: number,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    withScoop: boolean,
    sharedPinkBuf: AudioBuffer
  ) {
    const dur = Math.min(durationSec, maxEndT - startT);
    if (dur <= 0.08) return;
    const safeFreq = Math.min(520, Math.max(96, freq));

    const noteGain = ctx.createGain();
    const atkEnd = startT + Math.min(0.22, dur * 0.35);
    const susEnd = startT + Math.max(Math.min(0.35, dur * 0.45), dur * 0.6);
    noteGain.gain.setValueAtTime(0.0001, startT);
    noteGain.gain.linearRampToValueAtTime(volume, atkEnd);
    if (susEnd > atkEnd && susEnd < startT + dur) {
      noteGain.gain.setValueAtTime(volume * 0.88, susEnd);
    }
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startT + dur);

    const cedarFilter = ctx.createBiquadFilter();
    cedarFilter.type = 'lowpass';
    cedarFilter.frequency.setValueAtTime(Math.min(1150, safeFreq * 4.2), startT);
    cedarFilter.Q.setValueAtTime(1.3, startT);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), startT);
      cedarFilter.connect(noteGain);
      noteGain.connect(panner);
      panner.connect(targetNode);
    } else {
      cedarFilter.connect(noteGain);
      noteGain.connect(targetNode);
    }

    const scoopDur = Math.min(0.085, dur * 0.3);
    const oscFund = ctx.createOscillator();
    oscFund.type = 'sine';
    if (withScoop) {
      oscFund.frequency.setValueAtTime(safeFreq * 0.92, startT);
      oscFund.frequency.exponentialRampToValueAtTime(safeFreq, startT + scoopDur);
    } else {
      oscFund.frequency.setValueAtTime(safeFreq, startT);
    }

    const oscWood2 = ctx.createOscillator();
    oscWood2.type = 'triangle';
    if (withScoop) {
      oscWood2.frequency.setValueAtTime(safeFreq * 2 * 0.92, startT);
      oscWood2.frequency.exponentialRampToValueAtTime(safeFreq * 2, startT + scoopDur);
    } else {
      oscWood2.frequency.setValueAtTime(safeFreq * 2, startT);
    }
    const wood2Gain = ctx.createGain();
    wood2Gain.gain.setValueAtTime(0.18, startT);

    const oscWood3 = ctx.createOscillator();
    oscWood3.type = 'sine';
    oscWood3.frequency.setValueAtTime(safeFreq * 3, startT);
    const wood3Gain = ctx.createGain();
    wood3Gain.gain.setValueAtTime(0.045, startT);

    const vibLfo = ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(3.4, startT);
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, startT);
    vibDepth.gain.linearRampToValueAtTime(safeFreq * 0.0085, startT + Math.min(0.5, dur * 0.6));
    vibLfo.connect(vibDepth);
    vibDepth.connect(oscFund.frequency);

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = sharedPinkBuf;
    airSrc.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(Math.min(950, safeFreq * 3.1), startT);
    airFilter.Q.setValueAtTime(1.6, startT);
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, startT);
    airGain.gain.linearRampToValueAtTime(0.095, startT + Math.min(0.18, dur * 0.35));
    airGain.gain.exponentialRampToValueAtTime(0.018, startT + dur);

    oscFund.connect(cedarFilter);
    oscWood2.connect(wood2Gain);
    wood2Gain.connect(cedarFilter);
    oscWood3.connect(wood3Gain);
    wood3Gain.connect(cedarFilter);
    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(cedarFilter);

    const stopAt = Math.min(maxEndT, startT + dur + 0.06);
    oscFund.start(startT);
    oscWood2.start(startT);
    oscWood3.start(startT);
    vibLfo.start(startT);
    airSrc.start(startT, (startT * 0.53) % Math.max(0.1, sharedPinkBuf.duration - 0.1));

    oscFund.stop(stopAt);
    oscWood2.stop(stopAt);
    oscWood3.stop(stopAt);
    vibLfo.stop(stopAt);
    airSrc.stop(stopAt);
  }

  private scheduleOfflineHuacaNote(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    melodyFreq: number,
    droneFreq: number | null,
    durationSec: number,
    targetNode: AudioNode,
    volume: number,
    pan: number,
    sharedPinkBuf: AudioBuffer
  ) {
    const dur = Math.min(durationSec, maxEndT - startT);
    if (dur <= 0.08) return;
    const safeMelody = Math.min(920, Math.max(140, melodyFreq));
    const safeDrone = droneFreq ? Math.min(460, Math.max(96, droneFreq)) : null;

    const createChamber = (freq: number, voiceGainAmt: number, voicePan: number, isDrone: boolean) => {
      const gain = ctx.createGain();
      const attack = Math.min(isDrone ? 0.34 : 0.16, dur * 0.35);
      const susEnd = startT + Math.max(attack + 0.05, dur * 0.58);
      gain.gain.setValueAtTime(0.0001, startT);
      gain.gain.linearRampToValueAtTime(voiceGainAmt, startT + attack);
      if (susEnd > startT + attack && susEnd < startT + dur) {
        gain.gain.setValueAtTime(voiceGainAmt * 0.9, susEnd);
      }
      gain.gain.exponentialRampToValueAtTime(0.0001, startT + dur);

      const clayBand = ctx.createBiquadFilter();
      clayBand.type = 'lowpass';
      clayBand.frequency.setValueAtTime(Math.min(1320, freq * (isDrone ? 2.4 : 2.9)), startT);
      clayBand.Q.setValueAtTime(isDrone ? 1.5 : 1.2, startT);

      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, voicePan)), startT);
        clayBand.connect(gain);
        gain.connect(panner);
        panner.connect(targetNode);
      } else {
        clayBand.connect(gain);
        gain.connect(targetNode);
      }

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sine';
      if (!isDrone) {
        oscMain.frequency.setValueAtTime(freq * 0.955, startT);
        oscMain.frequency.exponentialRampToValueAtTime(freq, startT + Math.min(0.095, dur * 0.3));
      } else {
        oscMain.frequency.setValueAtTime(freq, startT);
      }

      const oscWarm = ctx.createOscillator();
      oscWarm.type = 'triangle';
      oscWarm.frequency.setValueAtTime(freq * 2, startT);
      const warmGain = ctx.createGain();
      warmGain.gain.setValueAtTime(isDrone ? 0.11 : 0.085, startT);

      const vib = ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(isDrone ? 2.9 : 3.9, startT);
      const vibDepth = ctx.createGain();
      vibDepth.gain.setValueAtTime(0.01, startT);
      vibDepth.gain.linearRampToValueAtTime(freq * (isDrone ? 0.003 : 0.0065), startT + Math.min(0.42, dur * 0.6));
      vib.connect(vibDepth);
      vibDepth.connect(oscMain.frequency);

      const airSrc = ctx.createBufferSource();
      airSrc.buffer = sharedPinkBuf;
      airSrc.loop = true;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(Math.min(1400, freq * 2.1), startT);
      airFilter.Q.setValueAtTime(2.0, startT);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, startT);
      airGain.gain.linearRampToValueAtTime(isDrone ? 0.04 : 0.065, startT + Math.min(0.12, dur * 0.35));
      airGain.gain.exponentialRampToValueAtTime(0.01, startT + dur);

      oscMain.connect(clayBand);
      oscWarm.connect(warmGain);
      warmGain.connect(clayBand);
      airSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(clayBand);

      const stopAt = Math.min(maxEndT, startT + dur + 0.05);
      oscMain.start(startT);
      oscWarm.start(startT);
      vib.start(startT);
      airSrc.start(startT, (startT * 0.71) % Math.max(0.1, sharedPinkBuf.duration - 0.1));

      oscMain.stop(stopAt);
      oscWarm.stop(stopAt);
      vib.stop(stopAt);
      airSrc.stop(stopAt);
    };

    createChamber(safeMelody, volume * 0.72, pan, false);
    if (safeDrone !== null) {
      createChamber(safeDrone, volume * 0.48, -pan * 0.75, true);
    }
  }

  private scheduleOfflineOcarinaPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 440) root /= 2;
    while (root < 280) root *= 2;
    const lullabyRoot = root > 390 ? root * 0.75 : root;

    const CURATED_LULLABIES: Array<Array<{ ratio: number; dur: number; stepDelayMs: number }>> = [
      [
        { ratio: 1.0, dur: 1.05, stepDelayMs: 0 },
        { ratio: 1.0, dur: 1.05, stepDelayMs: 920 },
        { ratio: 1.5, dur: 1.15, stepDelayMs: 1840 },
        { ratio: 1.5, dur: 1.15, stepDelayMs: 2780 },
        { ratio: 1.667, dur: 1.1, stepDelayMs: 3720 },
        { ratio: 1.667, dur: 1.05, stepDelayMs: 4620 },
        { ratio: 1.5, dur: 2.2, stepDelayMs: 5520 },
      ],
      [
        { ratio: 1.333, dur: 1.0, stepDelayMs: 0 },
        { ratio: 1.333, dur: 1.0, stepDelayMs: 900 },
        { ratio: 1.25, dur: 1.05, stepDelayMs: 1800 },
        { ratio: 1.25, dur: 1.05, stepDelayMs: 2700 },
        { ratio: 1.125, dur: 1.1, stepDelayMs: 3600 },
        { ratio: 1.125, dur: 1.0, stepDelayMs: 4520 },
        { ratio: 1.0, dur: 2.4, stepDelayMs: 5440 },
      ],
      [
        { ratio: 1.0, dur: 1.2, stepDelayMs: 0 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 1050 },
        { ratio: 1.5, dur: 1.35, stepDelayMs: 2100 },
        { ratio: 1.333, dur: 1.1, stepDelayMs: 3300 },
        { ratio: 1.25, dur: 1.1, stepDelayMs: 4280 },
        { ratio: 1.125, dur: 1.15, stepDelayMs: 5250 },
        { ratio: 1.0, dur: 2.4, stepDelayMs: 6250 },
      ],
      [
        { ratio: 1.25, dur: 1.15, stepDelayMs: 0 },
        { ratio: 1.5, dur: 1.1, stepDelayMs: 1000 },
        { ratio: 1.333, dur: 1.15, stepDelayMs: 1980 },
        { ratio: 1.125, dur: 1.2, stepDelayMs: 3000 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 4100 },
        { ratio: 1.0, dur: 2.5, stepDelayMs: 5150 },
      ],
      [
        { ratio: 1.5, dur: 1.2, stepDelayMs: 0 },
        { ratio: 1.333, dur: 1.05, stepDelayMs: 1100 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 2050 },
        { ratio: 1.5, dur: 1.3, stepDelayMs: 3100 },
        { ratio: 1.125, dur: 1.15, stepDelayMs: 4300 },
        { ratio: 1.0, dur: 2.6, stepDelayMs: 5350 },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_LULLABIES[Math.floor(phraseIdx / 2) % CURATED_LULLABIES.length];
    } else {
      const scale = profile.ocarinaScale;
      const noteCount = 6 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 2 + (phraseIdx % 2));
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 2.3 : 0.95 + Math.random() * 0.4;
        phraseNotes.push({ ratio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round(880 + Math.random() * 280);
        const step = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteStart = phraseStartT + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStart >= maxEndT - 0.08) return;
      const scaledDur = n.dur * tempoScale;
      const pan = Math.sin(idx * 0.7 + phraseIdx * 0.4) * 0.24;
      const noteVol = gainScale * (0.92 + Math.random() * 0.14);
      this.scheduleOfflineOcarinaNote(
        ctx,
        noteStart,
        maxEndT,
        lullabyRoot * n.ratio,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        sharedPinkBuf
      );
    });
  }

  private scheduleOfflineBassNativeFlutePhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 220) root /= 2;
    while (root < 110) root *= 2;
    const bassRoot = root > 190 ? root * (2 / 3) : root;

    const CURATED_NATIVE_PHRASES: Array<Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }>> = [
      [
        { ratio: 1.0, dur: 2.0, stepDelayMs: 0, scoop: true },
        { ratio: 1.2, dur: 1.3, stepDelayMs: 1750, scoop: false },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 2850, scoop: true },
        { ratio: 1.5, dur: 2.3, stepDelayMs: 4150, scoop: true },
        { ratio: 1.2, dur: 1.4, stepDelayMs: 6200, scoop: false },
        { ratio: 1.0, dur: 2.8, stepDelayMs: 7400, scoop: false },
      ],
      [
        { ratio: 1.5, dur: 1.7, stepDelayMs: 0, scoop: true },
        { ratio: 1.8, dur: 1.4, stepDelayMs: 1500, scoop: true },
        { ratio: 2.0, dur: 2.1, stepDelayMs: 2700, scoop: false },
        { ratio: 1.5, dur: 1.5, stepDelayMs: 4650, scoop: false },
        { ratio: 1.333, dur: 1.6, stepDelayMs: 5950, scoop: true },
        { ratio: 1.0, dur: 3.1, stepDelayMs: 7350, scoop: false },
      ],
      [
        { ratio: 1.0, dur: 1.8, stepDelayMs: 0, scoop: true },
        { ratio: 1.5, dur: 1.8, stepDelayMs: 1650, scoop: true },
        { ratio: 1.333, dur: 1.3, stepDelayMs: 3300, scoop: false },
        { ratio: 1.2, dur: 1.6, stepDelayMs: 4450, scoop: true },
        { ratio: 1.0, dur: 3.2, stepDelayMs: 5900, scoop: false },
      ],
      [
        { ratio: 1.2, dur: 1.6, stepDelayMs: 0, scoop: true },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 1450, scoop: false },
        { ratio: 1.5, dur: 1.9, stepDelayMs: 2800, scoop: true },
        { ratio: 1.333, dur: 1.3, stepDelayMs: 4550, scoop: false },
        { ratio: 1.2, dur: 1.4, stepDelayMs: 5750, scoop: false },
        { ratio: 1.0, dur: 3.0, stepDelayMs: 7050, scoop: true },
      ],
      [
        { ratio: 1.0, dur: 2.2, stepDelayMs: 0, scoop: true },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 2050, scoop: true },
        { ratio: 1.8, dur: 1.6, stepDelayMs: 3400, scoop: true },
        { ratio: 1.5, dur: 1.9, stepDelayMs: 4900, scoop: false },
        { ratio: 1.0, dur: 3.1, stepDelayMs: 6650, scoop: false },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_NATIVE_PHRASES[Math.floor(phraseIdx / 2) % CURATED_NATIVE_PHRASES.length];
    } else {
      const scale = profile.fluteScale;
      const noteCount = 5 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 3);
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 3.0 : 1.35 + Math.random() * 0.75;
        phraseNotes.push({
          ratio,
          dur: baseDur,
          stepDelayMs: elapsedMs,
          scoop: i === 0 || (!isFinal && Math.random() < 0.55),
        });
        elapsedMs += Math.round(1250 + Math.random() * 550);
        const step = Math.random() < 0.2 ? 0 : Math.random() < 0.52 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteStart = phraseStartT + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStart >= maxEndT - 0.1) return;
      const scaledDur = n.dur * tempoScale;
      const pan = Math.cos(idx * 0.8 + phraseIdx * 0.4) * 0.18;
      const noteVol = gainScale * (0.92 + Math.random() * 0.14);
      this.scheduleOfflineBassNativeFluteNote(
        ctx,
        noteStart,
        maxEndT,
        bassRoot * n.ratio,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        n.scoop,
        sharedPinkBuf
      );
    });
  }

  private scheduleOfflineHuacaPhrase(
    ctx: BaseAudioContext,
    phraseStartT: number,
    maxEndT: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 360) root /= 2;
    while (root < 180) root *= 2;
    const huacaRoot = root > 320 ? root * 0.667 : root;

    const CURATED_HUACA_PHRASES: Array<Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }>> = [
      [
        { ratio: 1.0, droneRatio: 0.75, dur: 2.1, stepDelayMs: 0 },
        { ratio: 1.2, droneRatio: 1.0, dur: 1.6, stepDelayMs: 1850 },
        { ratio: 1.5, droneRatio: 1.0, dur: 2.0, stepDelayMs: 3250 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.6, stepDelayMs: 5050 },
        { ratio: 1.0, droneRatio: 0.75, dur: 3.0, stepDelayMs: 6500 },
      ],
      [
        { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.5, stepDelayMs: 1650 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.8, stepDelayMs: 2950 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.9, stepDelayMs: 4550 },
        { ratio: 1.0, droneRatio: 0.75, dur: 3.1, stepDelayMs: 6300 },
      ],
      [
        { ratio: 1.0, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
        { ratio: 1.125, droneRatio: 0.75, dur: 1.5, stepDelayMs: 1600 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.8, stepDelayMs: 2950 },
        { ratio: 1.667, droneRatio: 1.0, dur: 2.0, stepDelayMs: 4550 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 6350 },
        { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7800 },
      ],
      [
        { ratio: 1.333, droneRatio: 1.0, dur: 1.9, stepDelayMs: 0 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.7, stepDelayMs: 1750 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.6, stepDelayMs: 3250 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.7, stepDelayMs: 4700 },
        { ratio: 1.0, droneRatio: 1.0, dur: 3.0, stepDelayMs: 6250 },
      ],
      [
        { ratio: 1.2, droneRatio: 0.75, dur: 1.7, stepDelayMs: 0 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 1550 },
        { ratio: 1.667, droneRatio: 1.0, dur: 1.6, stepDelayMs: 3200 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 4650 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.5, stepDelayMs: 6100 },
        { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7450 },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_HUACA_PHRASES[Math.floor(phraseIdx / 2) % CURATED_HUACA_PHRASES.length];
    } else {
      const scale = profile.huacaScale;
      const noteCount = 5 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 2);
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const droneRatio = ratio > 1.3 ? 1.0 : 0.75;
        const baseDur = isFinal ? 2.9 : 1.5 + Math.random() * 0.55;
        phraseNotes.push({ ratio, droneRatio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round(1400 + Math.random() * 420);
        const step = Math.random() < 0.25 ? 0 : Math.random() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteStart = phraseStartT + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStart >= maxEndT - 0.1) return;
      const scaledDur = n.dur * tempoScale;
      const pan = Math.sin(idx * 0.85) * 0.22;
      const noteVol = gainScale * (0.92 + Math.random() * 0.14);
      this.scheduleOfflineHuacaNote(
        ctx,
        noteStart,
        maxEndT,
        huacaRoot * n.ratio,
        n.droneRatio !== null ? huacaRoot * n.droneRatio : null,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        sharedPinkBuf
      );
    });
  }

  private scheduleOfflineAmbientChord(
    ctx: BaseAudioContext,
    startT: number,
    maxEndT: number,
    frequencies: number[],
    targetNode: AudioNode,
    peakScale: number,
    filterPeakHz: number
  ) {
    const duration = Math.min(9.5, maxEndT - startT);
    if (duration <= 0.08) return;

    const atk = Math.min(2.6, duration * 0.35);
    const sus = Math.min(6.2, duration * 0.7);

    const padGain = ctx.createGain();
    padGain.channelCount = 2;
    padGain.channelCountMode = 'explicit';
    padGain.gain.setValueAtTime(0.0001, startT);
    padGain.gain.linearRampToValueAtTime(peakScale, startT + atk);
    if (sus > atk && sus < duration) {
      padGain.gain.setValueAtTime(peakScale, startT + atk);
      padGain.gain.linearRampToValueAtTime(peakScale * 0.85, startT + sus);
    }
    padGain.gain.exponentialRampToValueAtTime(0.0001, startT + duration);

    const filter = ctx.createBiquadFilter();
    filter.channelCount = 2;
    filter.channelCountMode = 'explicit';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1100, filterPeakHz * 0.5), startT);
    filter.frequency.linearRampToValueAtTime(filterPeakHz, startT + atk);
    if (sus > atk && sus < duration) {
      filter.frequency.linearRampToValueAtTime(Math.max(950, filterPeakHz * 0.6), startT + sus);
    }
    filter.frequency.linearRampToValueAtTime(850, startT + duration);
    filter.Q.setValueAtTime(1.1, startT);

    padGain.connect(filter);
    filter.connect(targetNode);

    const stopAt = Math.min(maxEndT, startT + duration + 0.05);
    frequencies.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, startT);
      osc.detune.setValueAtTime((idx - 1.5) * 2.8, startT);

      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime((idx - 1.5) * 0.45, startT);
        osc.connect(panner);
        panner.connect(padGain);
      } else {
        osc.connect(padGain);
      }

      osc.start(startT);
      osc.stop(stopAt);
    });
  }

  private renderOfflineMusicalMode(
    ctx: BaseAudioContext,
    safeDuration: number,
    targetFreq: number,
    targetMode: BrainwaveMode,
    style: MusicalModeStyle,
    musicalVol: number,
    destination: AudioNode,
    sharedPinkBuf: AudioBuffer
  ) {
    const profile = this.getWaveMusicProfile(targetMode);
    const chordList = this.getSolfeggioHarmonicChords(targetFreq);

    // Wave-synced amplitude modulation bus (identical to live startAmbientChords)
    const waveModGain = ctx.createGain();
    waveModGain.channelCount = 2;
    waveModGain.channelCountMode = 'explicit';
    waveModGain.gain.setValueAtTime(1.0, 0);
    waveModGain.connect(destination);

    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.setValueAtTime(profile.lfoHz, 0);
    const waveLfoDepth = ctx.createGain();
    waveLfoDepth.gain.setValueAtTime(profile.lfoDepth, 0);
    waveLfo.connect(waveLfoDepth);
    waveLfoDepth.connect(waveModGain.gain);
    waveLfo.start(0);
    waveLfo.stop(safeDuration);

    const chordsGain = ctx.createGain();
    chordsGain.channelCount = 2;
    chordsGain.channelCountMode = 'explicit';
    const targetChordsGain = Math.max(0.05, Math.min(1, musicalVol)) * 0.95;
    chordsGain.gain.setValueAtTime(0.0001, 0);
    chordsGain.gain.linearRampToValueAtTime(targetChordsGain, Math.min(1.0, safeDuration * 0.25));
    chordsGain.connect(waveModGain);

    // Determine resolved voice schedule per melody cycle
    const melodyCycleSec = Math.max(4, 10.8 * profile.tempoScale);
    const totalMelodyCycles = Math.max(1, Math.ceil(safeDuration / melodyCycleSec));
    const voiceTimeline: Array<{ startT: number; voice: ResolvedMusicalVoice }> = [];

    let lastVoice: ResolvedMusicalVoice | null = null;
    for (let c = 0; c < totalMelodyCycles; c++) {
      const cycleStartT = c === 0 ? Math.min(0.15, safeDuration * 0.05) : c * melodyCycleSec;
      if (cycleStartT >= safeDuration - 0.1) break;

      let resolved: ResolvedMusicalVoice;
      if (style === 'wave_adaptive') {
        const pool = profile.weightedVoices;
        let pick = pool[c % pool.length];
        if (pick === lastVoice && pool.length > 1) {
          pick = pool[(c + 1) % pool.length];
        }
        resolved = pick;
      } else {
        resolved = style;
      }
      lastVoice = resolved;
      voiceTimeline.push({ startT: cycleStartT, voice: resolved });

      const rng = this.createSegmentSeededRandom(55001 + c * 997);
      this.scheduleResolvedVoiceCycle(
        ctx,
        cycleStartT,
        0,
        safeDuration,
        safeDuration,
        targetFreq,
        targetMode,
        resolved,
        chordsGain,
        sharedPinkBuf,
        c,
        rng
      );
    }

    // Helper to look up active voice at any chord timestamp
    const getVoiceAt = (t: number): ResolvedMusicalVoice => {
      let v: ResolvedMusicalVoice = voiceTimeline[0]?.voice || 'duo_harp_handpan';
      for (let i = 0; i < voiceTimeline.length; i++) {
        if (voiceTimeline[i].startT <= t) {
          v = voiceTimeline[i].voice;
        } else {
          break;
        }
      }
      return v;
    };

    // Schedule swelling Solfeggio harmonic ambient chords across the full duration
    const chordStepSec = Math.max(3.5, profile.chordIntervalMs / 1000);
    let chordStep = 0;
    for (let t = 0; t < safeDuration - 0.08; t += chordStepSec) {
      const activeVoice = getVoiceAt(t);
      const useFullPad =
        activeVoice === 'ethereal_pads' ||
        activeVoice === 'sanctuary_ensemble' ||
        activeVoice.startsWith('pads_and_') ||
        activeVoice.startsWith('duo_');
      const notes = chordList[chordStep % chordList.length];
      this.scheduleOfflineAmbientChord(
        ctx,
        t,
        safeDuration,
        notes,
        chordsGain,
        useFullPad ? 0.62 : 0.24,
        useFullPad ? profile.filterCeiling : profile.filterCeiling * 0.85
      );
      chordStep++;
    }
  }

  private renderOfflineNatureLayer(
    ctx: BaseAudioContext,
    safeDuration: number,
    id: string,
    volume: number,
    targetFreq: number,
    targetMode: BrainwaveMode,
    destination: AudioNode,
    getSharedPink: () => AudioBuffer,
    getSharedBrown: () => AudioBuffer
  ) {
    const soundGain = ctx.createGain();
    soundGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.6, 0);
    soundGain.connect(destination);

    switch (id) {
      case 'rain': {
        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = getSharedPink();
        pinkSrc.loop = true;

        const rainLp = ctx.createBiquadFilter();
        rainLp.type = 'lowpass';
        rainLp.frequency.setValueAtTime(1800, 0);

        const rainHp = ctx.createBiquadFilter();
        rainHp.type = 'highpass';
        rainHp.frequency.setValueAtTime(320, 0);

        pinkSrc.connect(rainLp);
        rainLp.connect(rainHp);
        rainHp.connect(soundGain);
        pinkSrc.start(0);
        pinkSrc.stop(safeDuration);

        // Pre-baked stereo raindrop foliage pings (zero node explosion even on 30-min exports)
        const dropTexLen = Math.min(8, Math.max(0.25, safeDuration));
        const dropSrc = ctx.createBufferSource();
        dropSrc.buffer = this.createRaindropTextureBuffer(ctx, dropTexLen);
        dropSrc.loop = true;
        const dropGain = ctx.createGain();
        dropGain.gain.setValueAtTime(0.95, 0);
        dropSrc.connect(dropGain);
        dropGain.connect(soundGain);
        dropSrc.start(0);
        dropSrc.stop(safeDuration);
        break;
      }

      case 'ocean': {
        const brownSrc = ctx.createBufferSource();
        brownSrc.buffer = getSharedBrown();
        brownSrc.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, 0);
        filter.Q.setValueAtTime(2.2, 0);

        const foamSrc = ctx.createBufferSource();
        foamSrc.buffer = getSharedPink();
        foamSrc.loop = true;

        const foamFilter = ctx.createBiquadFilter();
        foamFilter.type = 'bandpass';
        foamFilter.frequency.setValueAtTime(3200, 0);
        foamFilter.Q.setValueAtTime(1.4, 0);

        const foamGain = ctx.createGain();
        foamGain.gain.setValueAtTime(0.08, 0);

        // 11s tidal swell cycle
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.09, 0);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(420, 0);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        brownSrc.connect(filter);
        filter.connect(soundGain);

        foamSrc.connect(foamFilter);
        foamFilter.connect(foamGain);
        foamGain.connect(soundGain);

        brownSrc.start(0);
        foamSrc.start(0);
        lfo.start(0);
        brownSrc.stop(safeDuration);
        foamSrc.stop(safeDuration);
        lfo.stop(safeDuration);
        break;
      }

      case 'birds': {
        // Procedurally scheduled forest songbird phrases across the entire track
        let t = Math.min(0.4, safeDuration * 0.1);
        let phraseIdx = 0;
        const minGap = safeDuration > 600 ? 3.8 : 2.6;
        while (t < safeDuration - 0.15) {
          const baseChirp = 2800 + Math.random() * 1400;
          const notes = 3 + (phraseIdx % 3);
          const phrasePan = Math.sin(phraseIdx * 1.37) * 0.55;
          let noteOffset = 0;
          for (let i = 0; i < notes; i++) {
            const nt = t + noteOffset;
            if (nt >= safeDuration - 0.05) break;
            const noteDur = Math.min(0.085, safeDuration - nt);
            const osc = ctx.createOscillator();
            const bGain = ctx.createGain();
            const targetF = baseChirp + (Math.random() - 0.5) * 800;

            osc.type = 'sine';
            osc.frequency.setValueAtTime(targetF, nt);
            osc.frequency.exponentialRampToValueAtTime(
              targetF * (Math.random() > 0.5 ? 1.3 : 0.8),
              nt + noteDur
            );

            bGain.gain.setValueAtTime(0.0001, nt);
            bGain.gain.linearRampToValueAtTime(0.11, nt + Math.min(0.015, noteDur * 0.3));
            bGain.gain.exponentialRampToValueAtTime(0.0001, nt + noteDur);

            if (ctx.createStereoPanner) {
              const panner = ctx.createStereoPanner();
              panner.pan.setValueAtTime(phrasePan, nt);
              osc.connect(bGain);
              bGain.connect(panner);
              panner.connect(soundGain);
            } else {
              osc.connect(bGain);
              bGain.connect(soundGain);
            }

            osc.start(nt);
            osc.stop(Math.min(safeDuration, nt + noteDur + 0.015));
            noteOffset += 0.095 + Math.random() * 0.06;
          }
          phraseIdx++;
          t += minGap + Math.random() * 2.2;
        }
        break;
      }

      case 'wind': {
        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = getSharedPink();
        pinkSrc.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(420, 0);
        filter.Q.setValueAtTime(1.9, 0);

        const filter2 = ctx.createBiquadFilter();
        filter2.type = 'lowpass';
        filter2.frequency.setValueAtTime(900, 0);

        const windLfo = ctx.createOscillator();
        windLfo.type = 'sine';
        windLfo.frequency.setValueAtTime(0.12, 0);
        const windLfoGain = ctx.createGain();
        windLfoGain.gain.setValueAtTime(260, 0);

        windLfo.connect(windLfoGain);
        windLfoGain.connect(filter.frequency);

        pinkSrc.connect(filter);
        filter.connect(filter2);
        filter2.connect(soundGain);

        pinkSrc.start(0);
        windLfo.start(0);
        pinkSrc.stop(safeDuration);
        windLfo.stop(safeDuration);
        break;
      }

      case 'thunder': {
        const sharedBrown = getSharedBrown();
        let t = Math.min(1.0, safeDuration * 0.15);
        while (t < safeDuration - 0.5) {
          const dur = Math.min(4.5 + Math.random() * 2.0, safeDuration - t);
          if (dur <= 0.3) break;

          const nSrc = ctx.createBufferSource();
          nSrc.buffer = sharedBrown;
          nSrc.loop = true;

          const tFilter = ctx.createBiquadFilter();
          tFilter.type = 'lowpass';
          tFilter.frequency.setValueAtTime(80, t);
          tFilter.frequency.linearRampToValueAtTime(140, t + Math.min(1.2, dur * 0.35));
          tFilter.frequency.exponentialRampToValueAtTime(45, t + dur);

          const tGain = ctx.createGain();
          tGain.gain.setValueAtTime(0.0001, t);
          tGain.gain.linearRampToValueAtTime(0.32, t + Math.min(0.8, dur * 0.25));
          tGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          nSrc.connect(tFilter);
          tFilter.connect(tGain);
          tGain.connect(soundGain);

          nSrc.start(t, (t * 0.41) % Math.max(0.1, sharedBrown.duration - 0.1));
          nSrc.stop(Math.min(safeDuration, t + dur + 0.08));

          t += 8.5 + Math.random() * 5.5;
        }
        break;
      }

      case 'stream': {
        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = getSharedPink();
        pinkSrc.loop = true;

        const filter1 = ctx.createBiquadFilter();
        filter1.type = 'bandpass';
        filter1.frequency.setValueAtTime(680, 0);
        filter1.Q.setValueAtTime(4.2, 0);

        const filter2 = ctx.createBiquadFilter();
        filter2.type = 'bandpass';
        filter2.frequency.setValueAtTime(1480, 0);
        filter2.Q.setValueAtTime(5.2, 0);

        const flutterLfo = ctx.createOscillator();
        flutterLfo.type = 'sine';
        flutterLfo.frequency.setValueAtTime(3.8, 0);
        const flutterGain = ctx.createGain();
        flutterGain.gain.setValueAtTime(140, 0);
        flutterLfo.connect(flutterGain);
        flutterGain.connect(filter1.frequency);

        pinkSrc.connect(filter1);
        pinkSrc.connect(filter2);
        filter1.connect(soundGain);
        filter2.connect(soundGain);

        pinkSrc.start(0);
        flutterLfo.start(0);
        pinkSrc.stop(safeDuration);
        flutterLfo.stop(safeDuration);
        break;
      }

      case 'fire': {
        const brownSrc = ctx.createBufferSource();
        brownSrc.buffer = getSharedBrown();
        brownSrc.loop = true;

        const rumbleFilter = ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.setValueAtTime(170, 0);

        brownSrc.connect(rumbleFilter);
        rumbleFilter.connect(soundGain);
        brownSrc.start(0);
        brownSrc.stop(safeDuration);

        // Pre-baked stereo cedar crackle spark pops
        const crackleLen = Math.min(8, Math.max(0.25, safeDuration));
        const crackleSrc = ctx.createBufferSource();
        crackleSrc.buffer = this.createFireCrackleTextureBuffer(ctx, crackleLen);
        crackleSrc.loop = true;
        crackleSrc.connect(soundGain);
        crackleSrc.start(0);
        crackleSrc.stop(safeDuration);
        break;
      }

      case 'crickets': {
        // Authentic rhythmic night meadow crickets (trill + chirp cadence amplitude modulation)
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(4600, 0);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(5150, 0);

        // Fast wing-trill gate (~15Hz)
        const trillGate = ctx.createGain();
        trillGate.gain.setValueAtTime(0.5, 0);
        const pulseLfo = ctx.createOscillator();
        pulseLfo.type = 'triangle';
        pulseLfo.frequency.setValueAtTime(15, 0);
        const pulseDepth = ctx.createGain();
        pulseDepth.gain.setValueAtTime(0.45, 0);
        pulseLfo.connect(pulseDepth);
        pulseDepth.connect(trillGate.gain);

        // Slow chirp cadence (~0.75Hz rhythmic bursts)
        const cadenceGate = ctx.createGain();
        cadenceGate.gain.setValueAtTime(0.055, 0);
        const cadenceLfo = ctx.createOscillator();
        cadenceLfo.type = 'sine';
        cadenceLfo.frequency.setValueAtTime(0.75, 0);
        const cadenceDepth = ctx.createGain();
        cadenceDepth.gain.setValueAtTime(0.05, 0);
        cadenceLfo.connect(cadenceDepth);
        cadenceDepth.connect(cadenceGate.gain);

        osc1.connect(trillGate);
        osc2.connect(trillGate);
        trillGate.connect(cadenceGate);
        cadenceGate.connect(soundGain);

        osc1.start(0);
        osc2.start(0);
        pulseLfo.start(0);
        cadenceLfo.start(0);
        osc1.stop(safeDuration);
        osc2.stop(safeDuration);
        pulseLfo.stop(safeDuration);
        cadenceLfo.stop(safeDuration);
        break;
      }

      case 'brown_noise': {
        const brownSrc = ctx.createBufferSource();
        brownSrc.buffer = getSharedBrown();
        brownSrc.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, 0);

        brownSrc.connect(filter);
        filter.connect(soundGain);
        brownSrc.start(0);
        brownSrc.stop(safeDuration);
        break;
      }

      case 'bowls': {
        // Dual harmonic Tibetan singing bowl drone tuned to 432Hz + gentle chorus bloom
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(432, 0);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(864, 0);

        const chorusLfo = ctx.createOscillator();
        chorusLfo.type = 'sine';
        chorusLfo.frequency.setValueAtTime(0.22, 0);
        const chorusGain = ctx.createGain();
        chorusGain.gain.setValueAtTime(2.0, 0);
        chorusLfo.connect(chorusGain);
        chorusGain.connect(osc.frequency);

        const bowlGain = ctx.createGain();
        bowlGain.gain.setValueAtTime(0.18, 0);

        osc.connect(bowlGain);
        osc2.connect(bowlGain);
        bowlGain.connect(soundGain);

        osc.start(0);
        osc2.start(0);
        chorusLfo.start(0);
        osc.stop(safeDuration);
        osc2.stop(safeDuration);
        chorusLfo.stop(safeDuration);
        break;
      }

      case 'koshi': {
        // Koshi Bamboo Wind Chimes in 432Hz Pentatonic across full duration
        const koshiPitches = [432, 513.7, 576.7, 647.3, 769.8, 864];
        let t = Math.min(0.3, safeDuration * 0.08);
        let idx = 0;
        while (t < safeDuration - 0.15) {
          const f = koshiPitches[Math.floor(Math.random() * koshiPitches.length)];
          const dur = Math.min(3.8, safeDuration - t);
          const cOsc = ctx.createOscillator();
          const cOsc2 = ctx.createOscillator();
          const cGain = ctx.createGain();

          cOsc.type = 'sine';
          cOsc.frequency.setValueAtTime(f, t);
          cOsc2.type = 'triangle';
          cOsc2.frequency.setValueAtTime(f * 2.76, t);

          const cOsc2Gain = ctx.createGain();
          cOsc2Gain.gain.setValueAtTime(0.35, t);

          cGain.gain.setValueAtTime(0.0001, t);
          cGain.gain.linearRampToValueAtTime(0.15, t + Math.min(0.012, dur * 0.2));
          cGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          cOsc.connect(cGain);
          cOsc2.connect(cOsc2Gain);
          cOsc2Gain.connect(cGain);

          if (ctx.createStereoPanner) {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.sin(idx * 1.1) * 0.45, t);
            cGain.connect(panner);
            panner.connect(soundGain);
          } else {
            cGain.connect(soundGain);
          }

          cOsc.start(t);
          cOsc2.start(t);
          const stopAt = Math.min(safeDuration, t + dur + 0.05);
          cOsc.stop(stopAt);
          cOsc2.stop(stopAt);

          idx++;
          t += 1.65 + Math.random() * 1.45;
        }
        break;
      }

      case 'flute': {
        // Native Zen Bansuri Flute in 432Hz across full duration
        const fluteNotes = [432, 484.9, 513.7, 576.7, 647.3];
        let t = Math.min(0.5, safeDuration * 0.1);
        let idx = 0;
        while (t < safeDuration - 0.25) {
          const f = fluteNotes[Math.floor(Math.random() * fluteNotes.length)];
          const dur = Math.min(3.2 + Math.random() * 1.5, safeDuration - t);
          const fOsc = ctx.createOscillator();
          fOsc.type = 'sine';
          fOsc.frequency.setValueAtTime(f, t);

          const vLfo = ctx.createOscillator();
          vLfo.type = 'sine';
          vLfo.frequency.setValueAtTime(4.8, t);
          const vGain = ctx.createGain();
          vGain.gain.setValueAtTime(3.5, t);
          vLfo.connect(vGain);
          vGain.connect(fOsc.frequency);

          const fGain = ctx.createGain();
          fGain.gain.setValueAtTime(0.0001, t);
          fGain.gain.linearRampToValueAtTime(0.16, t + Math.min(0.8, dur * 0.35));
          fGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          if (ctx.createStereoPanner) {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.cos(idx * 0.9) * 0.28, t);
            fOsc.connect(fGain);
            fGain.connect(panner);
            panner.connect(soundGain);
          } else {
            fOsc.connect(fGain);
            fGain.connect(soundGain);
          }

          fOsc.start(t);
          vLfo.start(t);
          const stopAt = Math.min(safeDuration, t + dur + 0.05);
          fOsc.stop(stopAt);
          vLfo.stop(stopAt);

          idx++;
          t += 4.2 + Math.random() * 2.2;
        }
        break;
      }

      case 'ocarina': {
        const sharedPink = getSharedPink();
        let phraseIdx = 0;
        for (let t = Math.min(0.3, safeDuration * 0.08); t < safeDuration - 0.15; t += 10.0) {
          this.scheduleOfflineOcarinaPhrase(
            ctx,
            t,
            safeDuration,
            targetFreq,
            targetMode,
            soundGain,
            0.26,
            sharedPink,
            phraseIdx
          );
          phraseIdx++;
        }
        break;
      }

      case 'native_bass_flute': {
        const sharedPink = getSharedPink();
        let phraseIdx = 0;
        for (let t = Math.min(0.35, safeDuration * 0.08); t < safeDuration - 0.15; t += 11.5) {
          this.scheduleOfflineBassNativeFlutePhrase(
            ctx,
            t,
            safeDuration,
            targetFreq,
            targetMode,
            soundGain,
            0.3,
            sharedPink,
            phraseIdx
          );
          phraseIdx++;
        }
        break;
      }

      case 'huaca': {
        const sharedPink = getSharedPink();
        let phraseIdx = 0;
        for (let t = Math.min(0.32, safeDuration * 0.08); t < safeDuration - 0.15; t += 11.2) {
          this.scheduleOfflineHuacaPhrase(
            ctx,
            t,
            safeDuration,
            targetFreq,
            targetMode,
            soundGain,
            0.28,
            sharedPink,
            phraseIdx
          );
          phraseIdx++;
        }
        break;
      }

      case 'cello': {
        const c1 = ctx.createOscillator();
        c1.type = 'sawtooth';
        c1.frequency.setValueAtTime(108, 0);

        const c2 = ctx.createOscillator();
        c2.type = 'triangle';
        c2.frequency.setValueAtTime(216, 0);

        const cFilter = ctx.createBiquadFilter();
        cFilter.type = 'lowpass';
        cFilter.frequency.setValueAtTime(340, 0);
        cFilter.Q.setValueAtTime(1.8, 0);

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.16, 0);

        c1.connect(cFilter);
        c2.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(soundGain);

        c1.start(0);
        c2.start(0);
        c1.stop(safeDuration);
        c2.stop(safeDuration);
        break;
      }

      case 'harp': {
        const harpScale = [256.9, 288.3, 323.6, 384.9, 432, 513.7, 576.7];
        let t = Math.min(0.4, safeDuration * 0.08);
        let idx = 0;
        while (t < safeDuration - 0.15) {
          const f = harpScale[Math.floor(Math.random() * harpScale.length)];
          const dur = Math.min(2.8, safeDuration - t);
          const hOsc = ctx.createOscillator();
          hOsc.type = 'triangle';
          hOsc.frequency.setValueAtTime(f, t);

          const hGain = ctx.createGain();
          hGain.gain.setValueAtTime(0.0001, t);
          hGain.gain.linearRampToValueAtTime(0.15, t + Math.min(0.008, dur * 0.2));
          hGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          if (ctx.createStereoPanner) {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.sin(idx * 0.85) * 0.4, t);
            hOsc.connect(hGain);
            hGain.connect(panner);
            panner.connect(soundGain);
          } else {
            hOsc.connect(hGain);
            hGain.connect(soundGain);
          }

          hOsc.start(t);
          hOsc.stop(Math.min(safeDuration, t + dur + 0.05));

          idx++;
          t += 1.45 + Math.random() * 1.2;
        }
        break;
      }

      case 'tanpura': {
        const strings = [324, 432, 432.5, 216];
        const tGain = ctx.createGain();
        tGain.gain.setValueAtTime(0.14, 0);

        const tFilter = ctx.createBiquadFilter();
        tFilter.type = 'lowpass';
        tFilter.frequency.setValueAtTime(1100, 0);

        strings.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          osc.type = i === 3 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(freq, 0);
          osc.connect(tFilter);
          osc.start(0);
          osc.stop(safeDuration);
        });

        tFilter.connect(tGain);
        tGain.connect(soundGain);
        break;
      }

      default: {
        // Fallback warm filtered pink noise for any custom/unknown layer ID
        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = getSharedPink();
        pinkSrc.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(900, 0);
        pinkSrc.connect(f);
        f.connect(soundGain);
        pinkSrc.start(0);
        pinkSrc.stop(safeDuration);
        break;
      }
    }
  }

  // OFFLINE AUDIO EXPORT (Dual-Format: Studio WAV 16-bit 44.1kHz or Compact MP3)
  public async renderOfflineAudio(
    durationSeconds: number,
    activeNatureSounds?: { id: string; volume: number }[],
    onProgress?: (progress: number) => void,
    options?: {
      format?: 'wav' | 'mp3';
      baseFreq?: number;
      brainwaveMode?: BrainwaveMode;
      masterVol?: number;
      musicalMode?: boolean;
      musicalVolume?: number;
      musicalModeStyle?: MusicalModeStyle;
      fadeInSeconds?: number;
      fadeOutSeconds?: number;
    }
  ): Promise<{ blob: Blob; format: 'wav' | 'mp3'; mimeType: string; extension: string }> {
    const sampleRate = 44100;
    const safeDuration = Math.max(0.1, Number.isFinite(durationSeconds) ? durationSeconds : 60);
    const totalFrames = Math.max(1, Math.round(sampleRate * safeDuration));
    const format = options?.format || 'wav';

    const OfflineCtx = (typeof window !== 'undefined' &&
      (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext)) as typeof OfflineAudioContext;
    if (!OfflineCtx) {
      throw new Error('OfflineAudioContext is not supported in this browser environment.');
    }
    const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);

    // Resolve active soundscape/nature layers (explicit array or fallback to staged levels)
    const resolvedLayers: { id: string; volume: number }[] = Array.isArray(activeNatureSounds)
      ? activeNatureSounds.filter((s) => s && typeof s.id === 'string' && Number.isFinite(s.volume) && s.volume > 0)
      : Object.entries(this.stagedNatureLevels || {})
          .filter(([, vol]) => Number.isFinite(vol) && vol > 0)
          .map(([id, volume]) => ({ id, volume }));

    // Resolve Musical Mode configuration (explicit option or live engine state)
    const musicalEnabled =
      options?.musicalMode !== undefined ? Boolean(options.musicalMode) : this.isMusicalModeEnabled;
    const musicalVol = Math.max(
      0,
      Math.min(1, options?.musicalVolume ?? (this.chordsVolume > 0 ? this.chordsVolume : 0.6))
    );
    const musicalStyle: MusicalModeStyle =
      options?.musicalModeStyle || this.musicalModeStyle || 'wave_adaptive';

    // Summing headroom normalization (matches live engine recalculateNormalization)
    const totalActiveSources = Math.max(1, 1 + resolvedLayers.length + (musicalEnabled ? 1 : 0));
    const normGain = offlineCtx.createGain();
    const normFactor =
      totalActiveSources > 1
        ? 1 / Math.sqrt(1 + (totalActiveSources - 1) * (this.isVolumeNormalized ? 0.55 : 0.42))
        : 1.0;
    normGain.gain.setValueAtTime(normFactor, 0);

    // Master output bus with smooth anti-click fade-in and fade-out
    const master = offlineCtx.createGain();
    const exportVol = Math.max(
      0.1,
      Math.min(1.0, options?.masterVol ?? (this.masterVol > 0 ? this.masterVol : 0.6))
    );
    if (options?.fadeInSeconds !== undefined || options?.fadeOutSeconds !== undefined) {
      const fadeIn = Math.max(0, Math.min(safeDuration * 0.45, options?.fadeInSeconds ?? 0.5));
      const fadeOut = Math.max(0, Math.min(safeDuration * 0.45, options?.fadeOutSeconds ?? 1.5));
      master.gain.setValueAtTime(0, 0);
      master.gain.linearRampToValueAtTime(exportVol, fadeIn);
      master.gain.setValueAtTime(exportVol, Math.max(fadeIn, safeDuration - fadeOut));
      master.gain.linearRampToValueAtTime(0, safeDuration);
    } else if (safeDuration >= 4) {
      const fadeIn = Math.min(0.8, safeDuration * 0.1);
      const fadeOut = Math.min(1.2, safeDuration * 0.12);
      master.gain.setValueAtTime(0, 0);
      master.gain.linearRampToValueAtTime(exportVol, fadeIn);
      master.gain.setValueAtTime(exportVol, safeDuration - fadeOut);
      master.gain.linearRampToValueAtTime(0, safeDuration);
    } else {
      const microFade = Math.min(0.015, safeDuration * 0.15);
      master.gain.setValueAtTime(0, 0);
      master.gain.linearRampToValueAtTime(exportVol, microFade);
      master.gain.setValueAtTime(exportVol, Math.max(microFade, safeDuration - microFade));
      master.gain.linearRampToValueAtTime(0, safeDuration);
    }

    // Studio-Grade Dynamics Compressor & Ceiling Peak Limiter in Offline Render
    const limiter = offlineCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 6.0;
    limiter.ratio.value = 16.0;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;

    normGain.connect(master);
    master.connect(limiter);
    limiter.connect(offlineCtx.destination);

    const targetMode = options?.brainwaveMode || this.brainwaveMode || 'alpha_healing';
    const targetFreq = options?.baseFreq ?? this.baseFreq ?? 432;
    this.buildOfflineStereoCarrierBus(offlineCtx, targetFreq, targetMode, 0, safeDuration, normGain);

    // Lazily allocated shared seamless noise buffers (fast & memory-safe for up to 30-min renders)
    let sharedPinkBuf: AudioBuffer | null = null;
    let sharedBrownBuf: AudioBuffer | null = null;
    const noiseDur = Math.min(4.0, Math.max(0.25, safeDuration));
    const getSharedPink = () => {
      if (!sharedPinkBuf) {
        sharedPinkBuf = this.createSeamlessPinkNoiseBuffer(offlineCtx, noiseDur);
      }
      return sharedPinkBuf;
    };
    const getSharedBrown = () => {
      if (!sharedBrownBuf) {
        sharedBrownBuf = this.createSeamlessBrownNoiseBuffer(offlineCtx, noiseDur);
      }
      return sharedBrownBuf;
    };

    // Render ALL active Soundscape Preset / Nature / Acoustic / Sacred layers faithfully
    resolvedLayers.forEach(({ id, volume }) => {
      this.renderOfflineNatureLayer(
        offlineCtx,
        safeDuration,
        id,
        volume,
        targetFreq,
        targetMode,
        normGain,
        getSharedPink,
        getSharedBrown
      );
    });

    // Render Musical Mode (Harmonic Solfeggio Pads + Procedural Melody Voices + Wave Modulation)
    if (musicalEnabled && musicalVol > 0) {
      this.renderOfflineMusicalMode(
        offlineCtx,
        safeDuration,
        targetFreq,
        targetMode,
        musicalStyle,
        musicalVol,
        normGain,
        getSharedPink()
      );
    }

    if (onProgress) onProgress(20);

    // Cross-browser OfflineAudioContext rendering (handles both Promise & event callback)
    let renderedBuffer: AudioBuffer;
    const renderPromise = offlineCtx.startRendering();
    if (renderPromise && typeof renderPromise.then === 'function') {
      renderedBuffer = await renderPromise;
    } else {
      renderedBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
        offlineCtx.oncomplete = (e: OfflineAudioCompletionEvent) => resolve(e.renderedBuffer);
        (offlineCtx as any).onerror = (e: any) =>
          reject(new Error('Offline audio render failed: ' + (e?.message || 'unknown error')));
      });
    }

    if (onProgress) onProgress(75);

    let blob: Blob;
    let mimeType = 'audio/wav';
    let extension = 'wav';

    if (format === 'mp3') {
      try {
        blob = await this.audioBufferToMp3(renderedBuffer, onProgress);
        mimeType = 'audio/mp3';
        extension = 'mp3';
      } catch (mp3Err) {
        console.warn('MP3 encoding fallback to WAV:', mp3Err);
        blob = await this.audioBufferToWav(renderedBuffer, onProgress);
        mimeType = 'audio/wav';
        extension = 'wav';
      }
    } else {
      blob = await this.audioBufferToWav(renderedBuffer, onProgress);
    }

    return { blob, format: extension as 'wav' | 'mp3', mimeType, extension };
  }

  // Backwards-compatible convenience wrapper
  public async renderOfflineWav(
    durationSeconds: number,
    activeNatureSounds?: { id: string; volume: number }[],
    onProgress?: (progress: number) => void,
    options?: {
      baseFreq?: number;
      brainwaveMode?: BrainwaveMode;
      masterVol?: number;
      musicalMode?: boolean;
      musicalVolume?: number;
      musicalModeStyle?: MusicalModeStyle;
    }
  ): Promise<Blob> {
    const res = await this.renderOfflineAudio(durationSeconds, activeNatureSounds, onProgress, {
      ...options,
      format: 'wav',
    });
    return res.blob;
  }

  private segPinkCache: { len: number; data: Float32Array } | null = null;
  private segBrownCache: { len: number; data: Float32Array } | null = null;
  private segRaindropCache: { len: number; left: Float32Array; right: Float32Array } | null = null;

  private getSegmentPinkBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(128, Math.floor(sampleRate * durationSec));
    if (!this.segPinkCache || this.segPinkCache.len !== len) {
      const src = this.createSeamlessPinkNoiseBuffer(ctx, durationSec);
      this.segPinkCache = { len, data: new Float32Array(src.getChannelData(0)) };
      return src;
    }
    const buf = ctx.createBuffer(1, len, sampleRate);
    buf.getChannelData(0).set(this.segPinkCache.data);
    return buf;
  }

  private getSegmentBrownBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(128, Math.floor(sampleRate * durationSec));
    if (!this.segBrownCache || this.segBrownCache.len !== len) {
      const src = this.createSeamlessBrownNoiseBuffer(ctx, durationSec);
      this.segBrownCache = { len, data: new Float32Array(src.getChannelData(0)) };
      return src;
    }
    const buf = ctx.createBuffer(1, len, sampleRate);
    buf.getChannelData(0).set(this.segBrownCache.data);
    return buf;
  }

  private getSegmentRaindropBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(512, Math.floor(sampleRate * durationSec));
    if (!this.segRaindropCache || this.segRaindropCache.len !== len) {
      const src = this.createRaindropTextureBuffer(ctx, durationSec);
      this.segRaindropCache = {
        len,
        left: new Float32Array(src.getChannelData(0)),
        right: new Float32Array(src.getChannelData(1)),
      };
      return src;
    }
    const buf = ctx.createBuffer(2, len, sampleRate);
    buf.getChannelData(0).set(this.segRaindropCache.left);
    buf.getChannelData(1).set(this.segRaindropCache.right);
    return buf;
  }

  private createSegmentSeededRandom(seed: number): () => number {
    let state = (seed >>> 0) || 1;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  private applySegmentPhaseSine(
    ctx: BaseAudioContext,
    osc: OscillatorNode,
    freqHz: number,
    startSeconds: number
  ): void {
    if (startSeconds <= 0 || !Number.isFinite(freqHz) || freqHz <= 0) {
      osc.type = 'sine';
      return;
    }
    const frac = (freqHz * startSeconds) % 1;
    if (Math.abs(frac) < 1e-6 || Math.abs(1 - frac) < 1e-6) {
      osc.type = 'sine';
      return;
    }
    const phi = 2 * Math.PI * frac;
    const real = new Float32Array([0, Math.sin(phi)]);
    const imag = new Float32Array([0, Math.cos(phi)]);
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  }

  private applySegmentPhaseTriangle(
    ctx: BaseAudioContext,
    osc: OscillatorNode,
    freqHz: number,
    startSeconds: number
  ): void {
    if (startSeconds <= 0 || !Number.isFinite(freqHz) || freqHz <= 0) {
      osc.type = 'triangle';
      return;
    }
    const frac = (freqHz * startSeconds) % 1;
    if (Math.abs(frac) < 1e-6 || Math.abs(1 - frac) < 1e-6) {
      osc.type = 'triangle';
      return;
    }
    const phi = 2 * Math.PI * frac;
    const maxHarm = 15;
    const real = new Float32Array(maxHarm + 1);
    const imag = new Float32Array(maxHarm + 1);
    const eightOverPiSq = 8 / (Math.PI * Math.PI);
    for (let k = 1; k <= maxHarm; k += 2) {
      const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
      const amp = (sign * eightOverPiSq) / (k * k);
      real[k] = amp * Math.sin(k * phi);
      imag[k] = amp * Math.cos(k * phi);
    }
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  }

  private scheduleSegmentAmbientChordTail(
    ctx: BaseAudioContext,
    absStartT: number,
    segStart: number,
    segEnd: number,
    maxTotalT: number,
    frequencies: number[],
    targetNode: AudioNode,
    peakScale: number,
    filterPeakHz: number
  ) {
    const absEnd = Math.min(absStartT + 9.5, maxTotalT);
    const duration = absEnd - absStartT;
    if (duration <= 0.08 || absEnd <= segStart + 0.05) return;

    const atk = Math.min(2.6, duration * 0.35);
    const sus = Math.min(6.2, duration * 0.7);

    const evalEnv = (elapsed: number): number => {
      if (elapsed <= 0) return 0.0001;
      if (elapsed < atk) {
        return 0.0001 + (peakScale - 0.0001) * (elapsed / atk);
      }
      if (sus > atk && elapsed < sus) {
        return peakScale + (peakScale * 0.85 - peakScale) * ((elapsed - atk) / (sus - atk));
      }
      const tailStart = sus > atk && sus < duration ? sus : atk;
      const tailVal = sus > atk && sus < duration ? peakScale * 0.85 : peakScale;
      const tNorm = Math.max(0, Math.min(1, (elapsed - tailStart) / Math.max(0.01, duration - tailStart)));
      return Math.max(0.0001, tailVal * Math.pow(0.0001 / tailVal, tNorm));
    };

    const evalFilter = (elapsed: number): number => {
      const fStart = Math.min(1100, filterPeakHz * 0.5);
      if (elapsed <= 0) return fStart;
      if (elapsed < atk) return fStart + (filterPeakHz - fStart) * (elapsed / atk);
      if (sus > atk && elapsed < sus) {
        const fSus = Math.max(950, filterPeakHz * 0.6);
        return filterPeakHz + (fSus - filterPeakHz) * ((elapsed - atk) / (sus - atk));
      }
      const fFrom = sus > atk && sus < duration ? Math.max(950, filterPeakHz * 0.6) : filterPeakHz;
      const fromT = sus > atk && sus < duration ? sus : atk;
      const frac = Math.max(0, Math.min(1, (elapsed - fromT) / Math.max(0.01, duration - fromT)));
      return fFrom + (850 - fFrom) * frac;
    };

    const elapsedAtSegStart = segStart - absStartT;
    const renderDur = segEnd - segStart;
    const localStop = Math.min(renderDur, absEnd - segStart);
    if (localStop <= 0.04) return;

    const padGain = ctx.createGain();
    padGain.channelCount = 2;
    padGain.channelCountMode = 'explicit';
    padGain.gain.setValueAtTime(Math.max(0.0001, evalEnv(elapsedAtSegStart)), 0);
    if (absStartT + atk > segStart && absStartT + atk < absEnd && absStartT + atk - segStart < renderDur) {
      padGain.gain.linearRampToValueAtTime(peakScale, absStartT + atk - segStart);
    }
    if (sus > atk && absStartT + sus > segStart && absStartT + sus < absEnd && absStartT + sus - segStart < renderDur) {
      padGain.gain.linearRampToValueAtTime(peakScale * 0.85, absStartT + sus - segStart);
    }
    padGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, evalEnv(elapsedAtSegStart + localStop)), localStop);

    const filter = ctx.createBiquadFilter();
    filter.channelCount = 2;
    filter.channelCountMode = 'explicit';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(evalFilter(elapsedAtSegStart), 0);
    if (absStartT + atk > segStart && absStartT + atk - segStart < localStop) {
      filter.frequency.linearRampToValueAtTime(filterPeakHz, absStartT + atk - segStart);
    }
    if (sus > atk && absStartT + sus > segStart && absStartT + sus - segStart < localStop) {
      filter.frequency.linearRampToValueAtTime(Math.max(950, filterPeakHz * 0.6), absStartT + sus - segStart);
    }
    filter.frequency.linearRampToValueAtTime(evalFilter(elapsedAtSegStart + localStop), localStop);
    filter.Q.setValueAtTime(1.1, 0);

    padGain.connect(filter);
    filter.connect(targetNode);

    const stopAt = Math.min(renderDur, localStop + 0.05);
    frequencies.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, 0);
      osc.detune.setValueAtTime((idx - 1.5) * 2.8, 0);
      if (idx % 2 === 0) {
        this.applySegmentPhaseSine(ctx, osc, f, elapsedAtSegStart);
      }
      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime((idx - 1.5) * 0.45, 0);
        osc.connect(panner);
        panner.connect(padGain);
      } else {
        osc.connect(padGain);
      }
      osc.start(0);
      osc.stop(stopAt);
    });
  }

  private renderSegmentMusicalMode(
    ctx: BaseAudioContext,
    segStart: number,
    renderDur: number,
    totalDuration: number,
    targetFreq: number,
    targetMode: BrainwaveMode,
    style: MusicalModeStyle,
    musicalVol: number,
    destination: AudioNode,
    sharedPinkBuf: AudioBuffer
  ) {
    const profile = this.getWaveMusicProfile(targetMode);
    const chordList = this.getSolfeggioHarmonicChords(targetFreq);
    const segEnd = segStart + renderDur;
    const effectiveTotalEnd = Math.min(segEnd, totalDuration);

    // Wave-synced amplitude modulation bus with continuous phase across segments
    const waveModGain = ctx.createGain();
    waveModGain.channelCount = 2;
    waveModGain.channelCountMode = 'explicit';
    waveModGain.gain.setValueAtTime(1.0, 0);
    waveModGain.connect(destination);

    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.setValueAtTime(profile.lfoHz, 0);
    this.applySegmentPhaseSine(ctx, waveLfo, profile.lfoHz, segStart);
    const waveLfoDepth = ctx.createGain();
    waveLfoDepth.gain.setValueAtTime(profile.lfoDepth, 0);
    waveLfo.connect(waveLfoDepth);
    waveLfoDepth.connect(waveModGain.gain);
    waveLfo.start(0);
    waveLfo.stop(renderDur);

    const chordsGain = ctx.createGain();
    chordsGain.channelCount = 2;
    chordsGain.channelCountMode = 'explicit';
    const targetChordsGain = Math.max(0.05, Math.min(1, musicalVol)) * 0.95;
    const rampDur = Math.min(1.0, totalDuration * 0.25);
    if (segStart === 0) {
      chordsGain.gain.setValueAtTime(0.0001, 0);
      chordsGain.gain.linearRampToValueAtTime(targetChordsGain, Math.min(renderDur, rampDur));
    } else if (segStart < rampDur) {
      const startG = 0.0001 + (targetChordsGain - 0.0001) * (segStart / rampDur);
      chordsGain.gain.setValueAtTime(startG, 0);
      chordsGain.gain.linearRampToValueAtTime(targetChordsGain, Math.min(renderDur, rampDur - segStart));
    } else {
      chordsGain.gain.setValueAtTime(targetChordsGain, 0);
    }
    chordsGain.connect(waveModGain);

    // Deterministic voice progression timeline up to segEnd
    const melodyCycleSec = Math.max(4, 10.8 * profile.tempoScale);
    const totalCyclesToEnd = Math.max(1, Math.ceil(effectiveTotalEnd / melodyCycleSec));
    const voiceTimeline: Array<{ startT: number; voice: ResolvedMusicalVoice }> = [];

    let lastVoice: ResolvedMusicalVoice | null = null;
    for (let c = 0; c < totalCyclesToEnd; c++) {
      const cycleStartT = c === 0 ? Math.min(0.15, totalDuration * 0.05) : c * melodyCycleSec;
      if (cycleStartT >= totalDuration - 0.1) break;

      let resolved: ResolvedMusicalVoice;
      if (style === 'wave_adaptive') {
        const pool = profile.weightedVoices;
        let pick = pool[c % pool.length];
        if (pick === lastVoice && pool.length > 1) {
          pick = pool[(c + 1) % pool.length];
        }
        resolved = pick;
      } else {
        resolved = style;
      }
      lastVoice = resolved;
      voiceTimeline.push({ startT: cycleStartT, voice: resolved });

      // Only schedule melody phrases that start inside [segStart, effectiveTotalEnd)
      // or slightly overlap segStart from the cycle straddling segStart
      const cycleEndMax = cycleStartT + melodyCycleSec + 3.5;
      if (cycleEndMax <= segStart || cycleStartT >= effectiveTotalEnd - 0.08) {
        continue;
      }

      const rng = this.createSegmentSeededRandom(55001 + c * 997);
      this.scheduleResolvedVoiceCycle(
        ctx,
        cycleStartT,
        segStart,
        effectiveTotalEnd,
        renderDur,
        targetFreq,
        targetMode,
        resolved,
        chordsGain,
        sharedPinkBuf,
        c,
        rng
      );
    }

    const getVoiceAt = (tAbs: number): ResolvedMusicalVoice => {
      let v: ResolvedMusicalVoice = voiceTimeline[0]?.voice || 'duo_harp_handpan';
      for (let i = 0; i < voiceTimeline.length; i++) {
        if (voiceTimeline[i].startT <= tAbs) {
          v = voiceTimeline[i].voice;
        } else {
          break;
        }
      }
      return v;
    };

    // Start chord scheduler at floor(startSeconds / chordInterval) so progression carries seamlessly
    const chordStepSec = Math.max(3.5, profile.chordIntervalMs / 1000);
    const firstChordStep = Math.max(0, Math.floor(segStart / chordStepSec));
    const maxLocalChordEnd = Math.min(renderDur, Math.max(0.08, totalDuration - segStart));
    for (let chordStep = firstChordStep; ; chordStep++) {
      const tAbs = chordStep * chordStepSec;
      if (tAbs >= Math.min(totalDuration - 0.08, segEnd - 0.08)) break;

      const activeVoice = getVoiceAt(tAbs);
      const useFullPad =
        activeVoice === 'ethereal_pads' ||
        activeVoice === 'sanctuary_ensemble' ||
        activeVoice.startsWith('pads_and_') ||
        activeVoice.startsWith('duo_');
      const notes = chordList[chordStep % chordList.length];
      const peakScale = useFullPad ? 0.62 : 0.24;
      const filterCeiling = useFullPad ? profile.filterCeiling : profile.filterCeiling * 0.85;

      if (tAbs < segStart) {
        this.scheduleSegmentAmbientChordTail(
          ctx,
          tAbs,
          segStart,
          segEnd,
          totalDuration,
          notes,
          chordsGain,
          peakScale,
          filterCeiling
        );
      } else {
        this.scheduleOfflineAmbientChord(
          ctx,
          tAbs - segStart,
          maxLocalChordEnd,
          notes,
          chordsGain,
          peakScale,
          filterCeiling
        );
      }
    }
  }

  private scheduleSegmentOcarinaPhrase(
    ctx: BaseAudioContext,
    phraseStartAbs: number,
    segStart: number,
    effectiveTotalEnd: number,
    renderDur: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number,
    panCenter?: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 440) root /= 2;
    while (root < 280) root *= 2;
    const lullabyRoot = root > 390 ? root * 0.75 : root;
    const rng = this.createSegmentSeededRandom(10103 + phraseIdx * 7919);

    const CURATED_LULLABIES: Array<Array<{ ratio: number; dur: number; stepDelayMs: number }>> = [
      [
        { ratio: 1.0, dur: 1.05, stepDelayMs: 0 },
        { ratio: 1.0, dur: 1.05, stepDelayMs: 920 },
        { ratio: 1.5, dur: 1.15, stepDelayMs: 1840 },
        { ratio: 1.5, dur: 1.15, stepDelayMs: 2780 },
        { ratio: 1.667, dur: 1.1, stepDelayMs: 3720 },
        { ratio: 1.667, dur: 1.05, stepDelayMs: 4620 },
        { ratio: 1.5, dur: 2.2, stepDelayMs: 5520 },
      ],
      [
        { ratio: 1.333, dur: 1.0, stepDelayMs: 0 },
        { ratio: 1.333, dur: 1.0, stepDelayMs: 900 },
        { ratio: 1.25, dur: 1.05, stepDelayMs: 1800 },
        { ratio: 1.25, dur: 1.05, stepDelayMs: 2700 },
        { ratio: 1.125, dur: 1.1, stepDelayMs: 3600 },
        { ratio: 1.125, dur: 1.0, stepDelayMs: 4520 },
        { ratio: 1.0, dur: 2.4, stepDelayMs: 5440 },
      ],
      [
        { ratio: 1.0, dur: 1.2, stepDelayMs: 0 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 1050 },
        { ratio: 1.5, dur: 1.35, stepDelayMs: 2100 },
        { ratio: 1.333, dur: 1.1, stepDelayMs: 3300 },
        { ratio: 1.25, dur: 1.1, stepDelayMs: 4280 },
        { ratio: 1.125, dur: 1.15, stepDelayMs: 5250 },
        { ratio: 1.0, dur: 2.4, stepDelayMs: 6250 },
      ],
      [
        { ratio: 1.25, dur: 1.15, stepDelayMs: 0 },
        { ratio: 1.5, dur: 1.1, stepDelayMs: 1000 },
        { ratio: 1.333, dur: 1.15, stepDelayMs: 1980 },
        { ratio: 1.125, dur: 1.2, stepDelayMs: 3000 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 4100 },
        { ratio: 1.0, dur: 2.5, stepDelayMs: 5150 },
      ],
      [
        { ratio: 1.5, dur: 1.2, stepDelayMs: 0 },
        { ratio: 1.333, dur: 1.05, stepDelayMs: 1100 },
        { ratio: 1.25, dur: 1.15, stepDelayMs: 2050 },
        { ratio: 1.5, dur: 1.3, stepDelayMs: 3100 },
        { ratio: 1.125, dur: 1.15, stepDelayMs: 4300 },
        { ratio: 1.0, dur: 2.6, stepDelayMs: 5350 },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_LULLABIES[Math.floor(phraseIdx / 2) % CURATED_LULLABIES.length];
    } else {
      const scale = profile.ocarinaScale;
      const noteCount = 6 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 2 + (phraseIdx % 2));
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 2.3 : 0.95 + rng() * 0.4;
        phraseNotes.push({ ratio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round(880 + rng() * 280);
        const step = rng() < 0.25 ? 0 : rng() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteVol = gainScale * (0.92 + rng() * 0.14);
      const noteStartAbs = phraseStartAbs + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStartAbs < segStart || noteStartAbs >= effectiveTotalEnd - 0.08) return;
      const scaledDur = n.dur * tempoScale;
      const sway = Math.sin(idx * 0.7 + phraseIdx * 0.4) * 0.24;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      this.scheduleOfflineOcarinaNote(
        ctx,
        noteStartAbs - segStart,
        renderDur,
        lullabyRoot * n.ratio,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        sharedPinkBuf
      );
    });
  }

  private scheduleSegmentBassNativeFlutePhrase(
    ctx: BaseAudioContext,
    phraseStartAbs: number,
    segStart: number,
    effectiveTotalEnd: number,
    renderDur: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number,
    panCenter?: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 220) root /= 2;
    while (root < 110) root *= 2;
    const bassRoot = root > 190 ? root * (2 / 3) : root;
    const rng = this.createSegmentSeededRandom(20207 + phraseIdx * 6997);

    const CURATED_NATIVE_PHRASES: Array<Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }>> = [
      [
        { ratio: 1.0, dur: 2.0, stepDelayMs: 0, scoop: true },
        { ratio: 1.2, dur: 1.3, stepDelayMs: 1750, scoop: false },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 2850, scoop: true },
        { ratio: 1.5, dur: 2.3, stepDelayMs: 4150, scoop: true },
        { ratio: 1.2, dur: 1.4, stepDelayMs: 6200, scoop: false },
        { ratio: 1.0, dur: 2.8, stepDelayMs: 7400, scoop: false },
      ],
      [
        { ratio: 1.5, dur: 1.7, stepDelayMs: 0, scoop: true },
        { ratio: 1.8, dur: 1.4, stepDelayMs: 1500, scoop: true },
        { ratio: 2.0, dur: 2.1, stepDelayMs: 2700, scoop: false },
        { ratio: 1.5, dur: 1.5, stepDelayMs: 4650, scoop: false },
        { ratio: 1.333, dur: 1.6, stepDelayMs: 5950, scoop: true },
        { ratio: 1.0, dur: 3.1, stepDelayMs: 7350, scoop: false },
      ],
      [
        { ratio: 1.0, dur: 1.8, stepDelayMs: 0, scoop: true },
        { ratio: 1.5, dur: 1.8, stepDelayMs: 1650, scoop: true },
        { ratio: 1.333, dur: 1.3, stepDelayMs: 3300, scoop: false },
        { ratio: 1.2, dur: 1.6, stepDelayMs: 4450, scoop: true },
        { ratio: 1.0, dur: 3.2, stepDelayMs: 5900, scoop: false },
      ],
      [
        { ratio: 1.2, dur: 1.6, stepDelayMs: 0, scoop: true },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 1450, scoop: false },
        { ratio: 1.5, dur: 1.9, stepDelayMs: 2800, scoop: true },
        { ratio: 1.333, dur: 1.3, stepDelayMs: 4550, scoop: false },
        { ratio: 1.2, dur: 1.4, stepDelayMs: 5750, scoop: false },
        { ratio: 1.0, dur: 3.0, stepDelayMs: 7050, scoop: true },
      ],
      [
        { ratio: 1.0, dur: 2.2, stepDelayMs: 0, scoop: true },
        { ratio: 1.333, dur: 1.5, stepDelayMs: 2050, scoop: true },
        { ratio: 1.8, dur: 1.6, stepDelayMs: 3400, scoop: true },
        { ratio: 1.5, dur: 1.9, stepDelayMs: 4900, scoop: false },
        { ratio: 1.0, dur: 3.1, stepDelayMs: 6650, scoop: false },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; dur: number; stepDelayMs: number; scoop: boolean }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_NATIVE_PHRASES[Math.floor(phraseIdx / 2) % CURATED_NATIVE_PHRASES.length];
    } else {
      const scale = profile.fluteScale;
      const noteCount = 5 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 3);
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const baseDur = isFinal ? 3.0 : 1.35 + rng() * 0.75;
        phraseNotes.push({
          ratio,
          dur: baseDur,
          stepDelayMs: elapsedMs,
          scoop: i === 0 || (!isFinal && rng() < 0.55),
        });
        elapsedMs += Math.round(1250 + rng() * 550);
        const step = rng() < 0.2 ? 0 : rng() < 0.52 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteVol = gainScale * (0.92 + rng() * 0.14);
      const noteStartAbs = phraseStartAbs + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStartAbs < segStart || noteStartAbs >= effectiveTotalEnd - 0.1) return;
      const scaledDur = n.dur * tempoScale;
      const sway = Math.cos(idx * 0.8 + phraseIdx * 0.4) * 0.18;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      this.scheduleOfflineBassNativeFluteNote(
        ctx,
        noteStartAbs - segStart,
        renderDur,
        bassRoot * n.ratio,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        n.scoop,
        sharedPinkBuf
      );
    });
  }

  private scheduleSegmentHuacaPhrase(
    ctx: BaseAudioContext,
    phraseStartAbs: number,
    segStart: number,
    effectiveTotalEnd: number,
    renderDur: number,
    baseFreq: number,
    mode: BrainwaveMode,
    targetNode: AudioNode,
    gainScale: number,
    sharedPinkBuf: AudioBuffer,
    phraseIdx: number,
    panCenter?: number
  ) {
    const profile = this.getWaveMusicProfile(mode);
    const tempoScale = profile.tempoScale;
    let root = Number.isFinite(baseFreq) && baseFreq > 0 ? baseFreq : 432;
    while (root > 360) root /= 2;
    while (root < 180) root *= 2;
    const huacaRoot = root > 320 ? root * 0.667 : root;
    const rng = this.createSegmentSeededRandom(30313 + phraseIdx * 5471);

    const CURATED_HUACA_PHRASES: Array<Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }>> = [
      [
        { ratio: 1.0, droneRatio: 0.75, dur: 2.1, stepDelayMs: 0 },
        { ratio: 1.2, droneRatio: 1.0, dur: 1.6, stepDelayMs: 1850 },
        { ratio: 1.5, droneRatio: 1.0, dur: 2.0, stepDelayMs: 3250 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.6, stepDelayMs: 5050 },
        { ratio: 1.0, droneRatio: 0.75, dur: 3.0, stepDelayMs: 6500 },
      ],
      [
        { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.5, stepDelayMs: 1650 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.8, stepDelayMs: 2950 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.9, stepDelayMs: 4550 },
        { ratio: 1.0, droneRatio: 0.75, dur: 3.1, stepDelayMs: 6300 },
      ],
      [
        { ratio: 1.0, droneRatio: 1.0, dur: 1.8, stepDelayMs: 0 },
        { ratio: 1.125, droneRatio: 0.75, dur: 1.5, stepDelayMs: 1600 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.8, stepDelayMs: 2950 },
        { ratio: 1.667, droneRatio: 1.0, dur: 2.0, stepDelayMs: 4550 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 6350 },
        { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7800 },
      ],
      [
        { ratio: 1.333, droneRatio: 1.0, dur: 1.9, stepDelayMs: 0 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.7, stepDelayMs: 1750 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.6, stepDelayMs: 3250 },
        { ratio: 1.333, droneRatio: 1.0, dur: 1.7, stepDelayMs: 4700 },
        { ratio: 1.0, droneRatio: 1.0, dur: 3.0, stepDelayMs: 6250 },
      ],
      [
        { ratio: 1.2, droneRatio: 0.75, dur: 1.7, stepDelayMs: 0 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.8, stepDelayMs: 1550 },
        { ratio: 1.667, droneRatio: 1.0, dur: 1.6, stepDelayMs: 3200 },
        { ratio: 1.5, droneRatio: 1.0, dur: 1.6, stepDelayMs: 4650 },
        { ratio: 1.2, droneRatio: 0.75, dur: 1.5, stepDelayMs: 6100 },
        { ratio: 1.0, droneRatio: 0.75, dur: 2.9, stepDelayMs: 7450 },
      ],
    ];

    let phraseNotes: Array<{ ratio: number; droneRatio: number | null; dur: number; stepDelayMs: number }>;
    if (phraseIdx % 2 === 0) {
      phraseNotes = CURATED_HUACA_PHRASES[Math.floor(phraseIdx / 2) % CURATED_HUACA_PHRASES.length];
    } else {
      const scale = profile.huacaScale;
      const noteCount = 5 + (phraseIdx % 2);
      let scaleIdx = phraseIdx % 3 === 1 ? 0 : Math.min(scale.length - 1, 2);
      let elapsedMs = 0;
      phraseNotes = [];
      for (let i = 0; i < noteCount; i++) {
        const isFinal = i === noteCount - 1;
        const ratio = isFinal ? scale[0] : scale[scaleIdx];
        const droneRatio = ratio > 1.3 ? 1.0 : 0.75;
        const baseDur = isFinal ? 2.9 : 1.5 + rng() * 0.55;
        phraseNotes.push({ ratio, droneRatio, dur: baseDur, stepDelayMs: elapsedMs });
        elapsedMs += Math.round(1400 + rng() * 420);
        const step = rng() < 0.25 ? 0 : rng() < 0.5 ? 1 : -1;
        scaleIdx = Math.max(0, Math.min(scale.length - 1, scaleIdx + step));
      }
    }

    phraseNotes.forEach((n, idx) => {
      const noteVol = gainScale * (0.92 + rng() * 0.14);
      const noteStartAbs = phraseStartAbs + (n.stepDelayMs / 1000) * tempoScale;
      if (noteStartAbs < segStart || noteStartAbs >= effectiveTotalEnd - 0.1) return;
      const scaledDur = n.dur * tempoScale;
      const sway = Math.sin(idx * 0.85) * 0.22;
      const pan =
        panCenter !== undefined
          ? Math.max(-0.85, Math.min(0.85, panCenter + sway * 0.45))
          : sway;
      this.scheduleOfflineHuacaNote(
        ctx,
        noteStartAbs - segStart,
        renderDur,
        huacaRoot * n.ratio,
        n.droneRatio !== null ? huacaRoot * n.droneRatio : null,
        scaledDur,
        targetNode,
        noteVol,
        pan,
        sharedPinkBuf
      );
    });
  }

  private renderSegmentNatureLayer(
    ctx: BaseAudioContext,
    segStart: number,
    renderDur: number,
    totalDuration: number,
    id: string,
    volume: number,
    targetFreq: number,
    targetMode: BrainwaveMode,
    destination: AudioNode,
    getSharedPink: () => AudioBuffer,
    getSharedBrown: () => AudioBuffer
  ) {
    const segEnd = segStart + renderDur;
    const effectiveTotalEnd = Math.min(segEnd, totalDuration);

    const soundGain = ctx.createGain();
    soundGain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.6, 0);
    soundGain.connect(destination);

    switch (id) {
      case 'rain': {
        const pinkSrc = ctx.createBufferSource();
        pinkSrc.buffer = getSharedPink();
        pinkSrc.loop = true;

        const rainLp = ctx.createBiquadFilter();
        rainLp.type = 'lowpass';
        rainLp.frequency.setValueAtTime(1800, 0);

        const rainHp = ctx.createBiquadFilter();
        rainHp.type = 'highpass';
        rainHp.frequency.setValueAtTime(320, 0);

        pinkSrc.connect(rainLp);
        rainLp.connect(rainHp);
        rainHp.connect(soundGain);
        pinkSrc.start(0);
        pinkSrc.stop(renderDur);

        const dropTexLen = Math.min(8, Math.max(0.25, renderDur));
        const dropSrc = ctx.createBufferSource();
        dropSrc.buffer = this.getSegmentRaindropBuffer(ctx, dropTexLen);
        dropSrc.loop = true;
        const dropGain = ctx.createGain();
        dropGain.gain.setValueAtTime(0.95, 0);
        dropSrc.connect(dropGain);
        dropGain.connect(soundGain);
        dropSrc.start(0);
        dropSrc.stop(renderDur);
        break;
      }

      case 'wind':
      case 'stream':
      case 'fire':
      case 'brown_noise':
      case 'cello':
      case 'tanpura': {
        // Continuous looping noise / steady drones run from 0 for the whole segment
        this.renderOfflineNatureLayer(
          ctx,
          renderDur,
          id,
          volume,
          targetFreq,
          targetMode,
          destination,
          getSharedPink,
          getSharedBrown
        );
        soundGain.disconnect();
        break;
      }

      case 'ocean': {
        const brownSrc = ctx.createBufferSource();
        brownSrc.buffer = getSharedBrown();
        brownSrc.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, 0);
        filter.Q.setValueAtTime(2.2, 0);

        const foamSrc = ctx.createBufferSource();
        foamSrc.buffer = getSharedPink();
        foamSrc.loop = true;

        const foamFilter = ctx.createBiquadFilter();
        foamFilter.type = 'bandpass';
        foamFilter.frequency.setValueAtTime(3200, 0);
        foamFilter.Q.setValueAtTime(1.4, 0);

        const foamGain = ctx.createGain();
        foamGain.gain.setValueAtTime(0.08, 0);

        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.09, 0);
        this.applySegmentPhaseSine(ctx, lfo, 0.09, segStart);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(420, 0);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        brownSrc.connect(filter);
        filter.connect(soundGain);
        foamSrc.connect(foamFilter);
        foamFilter.connect(foamGain);
        foamGain.connect(soundGain);

        brownSrc.start(0);
        foamSrc.start(0);
        lfo.start(0);
        brownSrc.stop(renderDur);
        foamSrc.stop(renderDur);
        lfo.stop(renderDur);
        break;
      }

      case 'crickets': {
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(4600, 0);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(5150, 0);

        const trillGate = ctx.createGain();
        trillGate.gain.setValueAtTime(0.5, 0);
        const pulseLfo = ctx.createOscillator();
        pulseLfo.frequency.setValueAtTime(15, 0);
        this.applySegmentPhaseTriangle(ctx, pulseLfo, 15, segStart);
        const pulseDepth = ctx.createGain();
        pulseDepth.gain.setValueAtTime(0.45, 0);
        pulseLfo.connect(pulseDepth);
        pulseDepth.connect(trillGate.gain);

        const cadenceGate = ctx.createGain();
        cadenceGate.gain.setValueAtTime(0.055, 0);
        const cadenceLfo = ctx.createOscillator();
        cadenceLfo.frequency.setValueAtTime(0.75, 0);
        this.applySegmentPhaseSine(ctx, cadenceLfo, 0.75, segStart);
        const cadenceDepth = ctx.createGain();
        cadenceDepth.gain.setValueAtTime(0.05, 0);
        cadenceLfo.connect(cadenceDepth);
        cadenceDepth.connect(cadenceGate.gain);

        osc1.connect(trillGate);
        osc2.connect(trillGate);
        trillGate.connect(cadenceGate);
        cadenceGate.connect(soundGain);

        osc1.start(0);
        osc2.start(0);
        pulseLfo.start(0);
        cadenceLfo.start(0);
        osc1.stop(renderDur);
        osc2.stop(renderDur);
        pulseLfo.stop(renderDur);
        cadenceLfo.stop(renderDur);
        break;
      }

      case 'bowls': {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(432, 0);
        this.applySegmentPhaseSine(ctx, osc, 432, segStart);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(864, 0);
        this.applySegmentPhaseSine(ctx, osc2, 864, segStart);

        const chorusLfo = ctx.createOscillator();
        chorusLfo.frequency.setValueAtTime(0.22, 0);
        this.applySegmentPhaseSine(ctx, chorusLfo, 0.22, segStart);
        const chorusGain = ctx.createGain();
        chorusGain.gain.setValueAtTime(2.0, 0);
        chorusLfo.connect(chorusGain);
        chorusGain.connect(osc.frequency);

        const bowlGain = ctx.createGain();
        bowlGain.gain.setValueAtTime(0.18, 0);

        osc.connect(bowlGain);
        osc2.connect(bowlGain);
        bowlGain.connect(soundGain);

        osc.start(0);
        osc2.start(0);
        chorusLfo.start(0);
        osc.stop(renderDur);
        osc2.stop(renderDur);
        chorusLfo.stop(renderDur);
        break;
      }

      case 'birds': {
        const rng = this.createSegmentSeededRandom(40409);
        let t = Math.min(0.4, totalDuration * 0.1);
        let phraseIdx = 0;
        const minGap = totalDuration > 600 ? 3.8 : 2.6;
        while (t < effectiveTotalEnd - 0.15) {
          const baseChirp = 2800 + rng() * 1400;
          const notes = 3 + (phraseIdx % 3);
          const phrasePan = Math.sin(phraseIdx * 1.37) * 0.55;
          let noteOffset = 0;
          for (let i = 0; i < notes; i++) {
            const ntAbs = t + noteOffset;
            const targetF = baseChirp + (rng() - 0.5) * 800;
            const pitchDir = rng() > 0.5 ? 1.3 : 0.8;
            const gapAdvance = 0.095 + rng() * 0.06;
            if (ntAbs >= segStart && ntAbs < effectiveTotalEnd - 0.05) {
              const localT = ntAbs - segStart;
              const noteDur = Math.min(0.085, renderDur - localT);
              if (noteDur > 0.01) {
                const osc = ctx.createOscillator();
                const bGain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(targetF, localT);
                osc.frequency.exponentialRampToValueAtTime(targetF * pitchDir, localT + noteDur);

                bGain.gain.setValueAtTime(0.0001, localT);
                bGain.gain.linearRampToValueAtTime(0.11, localT + Math.min(0.015, noteDur * 0.3));
                bGain.gain.exponentialRampToValueAtTime(0.0001, localT + noteDur);

                if (ctx.createStereoPanner) {
                  const panner = ctx.createStereoPanner();
                  panner.pan.setValueAtTime(phrasePan, localT);
                  osc.connect(bGain);
                  bGain.connect(panner);
                  panner.connect(soundGain);
                } else {
                  osc.connect(bGain);
                  bGain.connect(soundGain);
                }
                osc.start(localT);
                osc.stop(Math.min(renderDur, localT + noteDur + 0.015));
              }
            }
            noteOffset += gapAdvance;
          }
          phraseIdx++;
          t += minGap + rng() * 2.2;
        }
        break;
      }

      case 'thunder': {
        const sharedBrown = getSharedBrown();
        const rng = this.createSegmentSeededRandom(50503);
        let t = Math.min(1.0, totalDuration * 0.15);
        while (t < effectiveTotalEnd - 0.5) {
          const rawDur = 4.5 + rng() * 2.0;
          const stepAdvance = 8.5 + rng() * 5.5;
          const dur = Math.min(rawDur, totalDuration - t);
          if (dur > 0.3 && t + dur > segStart && t < effectiveTotalEnd - 0.5) {
            const localStart = Math.max(0, t - segStart);
            const localDur = Math.min(dur - Math.max(0, segStart - t), renderDur - localStart);
            if (localDur > 0.25) {
              const nSrc = ctx.createBufferSource();
              nSrc.buffer = sharedBrown;
              nSrc.loop = true;

              const tFilter = ctx.createBiquadFilter();
              tFilter.type = 'lowpass';
              tFilter.frequency.setValueAtTime(80, localStart);
              tFilter.frequency.linearRampToValueAtTime(140, localStart + Math.min(1.2, localDur * 0.35));
              tFilter.frequency.exponentialRampToValueAtTime(45, localStart + localDur);

              const tGain = ctx.createGain();
              tGain.gain.setValueAtTime(0.0001, localStart);
              tGain.gain.linearRampToValueAtTime(0.32, localStart + Math.min(0.8, localDur * 0.25));
              tGain.gain.exponentialRampToValueAtTime(0.0001, localStart + localDur);

              nSrc.connect(tFilter);
              tFilter.connect(tGain);
              tGain.connect(soundGain);

              const absOffset = t < segStart ? segStart : t;
              nSrc.start(localStart, (absOffset * 0.41) % Math.max(0.1, sharedBrown.duration - 0.1));
              nSrc.stop(Math.min(renderDur, localStart + localDur + 0.08));
            }
          }
          t += stepAdvance;
        }
        break;
      }

      case 'koshi': {
        const koshiPitches = [432, 513.7, 576.7, 647.3, 769.8, 864];
        const rng = this.createSegmentSeededRandom(60607);
        let t = Math.min(0.3, totalDuration * 0.08);
        let idx = 0;
        while (t < effectiveTotalEnd - 0.15) {
          const f = koshiPitches[Math.floor(rng() * koshiPitches.length)];
          const stepAdvance = 1.65 + rng() * 1.45;
          if (t >= segStart && t < effectiveTotalEnd - 0.15) {
            const localT = t - segStart;
            const dur = Math.min(3.8, renderDur - localT);
            if (dur > 0.08) {
              const cOsc = ctx.createOscillator();
              const cOsc2 = ctx.createOscillator();
              const cGain = ctx.createGain();

              cOsc.type = 'sine';
              cOsc.frequency.setValueAtTime(f, localT);
              cOsc2.type = 'triangle';
              cOsc2.frequency.setValueAtTime(f * 2.76, localT);

              const cOsc2Gain = ctx.createGain();
              cOsc2Gain.gain.setValueAtTime(0.35, localT);

              cGain.gain.setValueAtTime(0.0001, localT);
              cGain.gain.linearRampToValueAtTime(0.15, localT + Math.min(0.012, dur * 0.2));
              cGain.gain.exponentialRampToValueAtTime(0.0001, localT + dur);

              cOsc.connect(cGain);
              cOsc2.connect(cOsc2Gain);
              cOsc2Gain.connect(cGain);

              if (ctx.createStereoPanner) {
                const panner = ctx.createStereoPanner();
                panner.pan.setValueAtTime(Math.sin(idx * 1.1) * 0.45, localT);
                cGain.connect(panner);
                panner.connect(soundGain);
              } else {
                cGain.connect(soundGain);
              }

              cOsc.start(localT);
              cOsc2.start(localT);
              const stopAt = Math.min(renderDur, localT + dur + 0.05);
              cOsc.stop(stopAt);
              cOsc2.stop(stopAt);
            }
          }
          idx++;
          t += stepAdvance;
        }
        break;
      }

      case 'flute': {
        const fluteNotes = [432, 484.9, 513.7, 576.7, 647.3];
        const rng = this.createSegmentSeededRandom(70709);
        let t = Math.min(0.5, totalDuration * 0.1);
        let idx = 0;
        while (t < effectiveTotalEnd - 0.25) {
          const f = fluteNotes[Math.floor(rng() * fluteNotes.length)];
          const rawDur = 3.2 + rng() * 1.5;
          const stepAdvance = 4.2 + rng() * 2.2;
          if (t >= segStart && t < effectiveTotalEnd - 0.25) {
            const localT = t - segStart;
            const dur = Math.min(rawDur, renderDur - localT);
            if (dur > 0.15) {
              const fOsc = ctx.createOscillator();
              fOsc.type = 'sine';
              fOsc.frequency.setValueAtTime(f, localT);

              const vLfo = ctx.createOscillator();
              vLfo.type = 'sine';
              vLfo.frequency.setValueAtTime(4.8, localT);
              const vGain = ctx.createGain();
              vGain.gain.setValueAtTime(3.5, localT);
              vLfo.connect(vGain);
              vGain.connect(fOsc.frequency);

              const fGain = ctx.createGain();
              fGain.gain.setValueAtTime(0.0001, localT);
              fGain.gain.linearRampToValueAtTime(0.16, localT + Math.min(0.8, dur * 0.35));
              fGain.gain.exponentialRampToValueAtTime(0.0001, localT + dur);

              if (ctx.createStereoPanner) {
                const panner = ctx.createStereoPanner();
                panner.pan.setValueAtTime(Math.cos(idx * 0.9) * 0.28, localT);
                fOsc.connect(fGain);
                fGain.connect(panner);
                panner.connect(soundGain);
              } else {
                fOsc.connect(fGain);
                fGain.connect(soundGain);
              }

              fOsc.start(localT);
              vLfo.start(localT);
              const stopAt = Math.min(renderDur, localT + dur + 0.05);
              fOsc.stop(stopAt);
              vLfo.stop(stopAt);
            }
          }
          idx++;
          t += stepAdvance;
        }
        break;
      }

      case 'harp': {
        const harpScale = [256.9, 288.3, 323.6, 384.9, 432, 513.7, 576.7];
        const rng = this.createSegmentSeededRandom(80803);
        let t = Math.min(0.4, totalDuration * 0.08);
        let idx = 0;
        while (t < effectiveTotalEnd - 0.15) {
          const f = harpScale[Math.floor(rng() * harpScale.length)];
          const stepAdvance = 1.45 + rng() * 1.2;
          if (t >= segStart && t < effectiveTotalEnd - 0.15) {
            const localT = t - segStart;
            const dur = Math.min(2.8, renderDur - localT);
            if (dur > 0.08) {
              const hOsc = ctx.createOscillator();
              hOsc.type = 'triangle';
              hOsc.frequency.setValueAtTime(f, localT);

              const hGain = ctx.createGain();
              hGain.gain.setValueAtTime(0.0001, localT);
              hGain.gain.linearRampToValueAtTime(0.15, localT + Math.min(0.008, dur * 0.2));
              hGain.gain.exponentialRampToValueAtTime(0.0001, localT + dur);

              if (ctx.createStereoPanner) {
                const panner = ctx.createStereoPanner();
                panner.pan.setValueAtTime(Math.sin(idx * 0.85) * 0.4, localT);
                hOsc.connect(hGain);
                hGain.connect(panner);
                panner.connect(soundGain);
              } else {
                hOsc.connect(hGain);
                hGain.connect(soundGain);
              }

              hOsc.start(localT);
              hOsc.stop(Math.min(renderDur, localT + dur + 0.05));
            }
          }
          idx++;
          t += stepAdvance;
        }
        break;
      }

      case 'ocarina': {
        const sharedPink = getSharedPink();
        const step = 10.0;
        const firstPhraseIdx = Math.max(0, Math.floor(Math.max(0, segStart - step) / step));
        for (let phraseIdx = firstPhraseIdx; ; phraseIdx++) {
          const tAbs = phraseIdx === 0 ? Math.min(0.3, totalDuration * 0.08) : phraseIdx * step;
          if (tAbs >= effectiveTotalEnd - 0.15) break;
          this.scheduleSegmentOcarinaPhrase(
            ctx,
            tAbs,
            segStart,
            effectiveTotalEnd,
            renderDur,
            targetFreq,
            targetMode,
            soundGain,
            0.26,
            sharedPink,
            phraseIdx
          );
        }
        break;
      }

      case 'native_bass_flute': {
        const sharedPink = getSharedPink();
        const step = 11.5;
        const firstPhraseIdx = Math.max(0, Math.floor(Math.max(0, segStart - step) / step));
        for (let phraseIdx = firstPhraseIdx; ; phraseIdx++) {
          const tAbs = phraseIdx === 0 ? Math.min(0.35, totalDuration * 0.08) : phraseIdx * step;
          if (tAbs >= effectiveTotalEnd - 0.15) break;
          this.scheduleSegmentBassNativeFlutePhrase(
            ctx,
            tAbs,
            segStart,
            effectiveTotalEnd,
            renderDur,
            targetFreq,
            targetMode,
            soundGain,
            0.3,
            sharedPink,
            phraseIdx
          );
        }
        break;
      }

      case 'huaca': {
        const sharedPink = getSharedPink();
        const step = 11.2;
        const firstPhraseIdx = Math.max(0, Math.floor(Math.max(0, segStart - step) / step));
        for (let phraseIdx = firstPhraseIdx; ; phraseIdx++) {
          const tAbs = phraseIdx === 0 ? Math.min(0.32, totalDuration * 0.08) : phraseIdx * step;
          if (tAbs >= effectiveTotalEnd - 0.15) break;
          this.scheduleSegmentHuacaPhrase(
            ctx,
            tAbs,
            segStart,
            effectiveTotalEnd,
            renderDur,
            targetFreq,
            targetMode,
            soundGain,
            0.28,
            sharedPink,
            phraseIdx
          );
        }
        break;
      }

      default: {
        this.renderOfflineNatureLayer(
          ctx,
          renderDur,
          id,
          volume,
          targetFreq,
          targetMode,
          destination,
          getSharedPink,
          getSharedBrown
        );
        soundGain.disconnect();
        break;
      }
    }
  }

  private buildOfflineStereoCarrierBus(
    ctx: BaseAudioContext,
    targetFreq: number,
    targetMode: BrainwaveMode,
    phaseOffsetSec: number,
    renderDur: number,
    destination: AudioNode
  ): void {
    const modeConfig = BRAINWAVE_MODES[targetMode] || BRAINWAVE_MODES.alpha_healing;
    const beatHz = modeConfig?.beatHz ?? 10.0;

    const merger = ctx.createChannelMerger(2);

    const oscL = ctx.createOscillator();
    oscL.frequency.value = targetFreq;
    this.applySegmentPhaseSine(ctx, oscL, targetFreq, phaseOffsetSec);
    const gainL = ctx.createGain();
    gainL.gain.value = 0.5 * Math.SQRT1_2 * 1.35;
    oscL.connect(gainL);
    gainL.connect(merger, 0, 0);

    const rightFreq = this.headphoneBinaural && beatHz > 0 ? targetFreq + beatHz : targetFreq;
    const oscR = ctx.createOscillator();
    oscR.frequency.value = rightFreq;
    this.applySegmentPhaseSine(ctx, oscR, rightFreq, phaseOffsetSec);
    const gainR = ctx.createGain();
    gainR.gain.value = 0.5 * Math.SQRT1_2 * 1.35;
    oscR.connect(gainR);
    gainR.connect(merger, 0, 1);

    // Stereo Sub-Drone Pair (f0 / 4 ±0.12Hz with gentle L/R warmth)
    const subFreqL = targetFreq / 4 - 0.12;
    const subFreqR = targetFreq / 4 + 0.12;
    const subCutoff = Math.min(350, Math.max(120, (targetFreq / 4) * 1.6));

    const subL = ctx.createOscillator();
    subL.frequency.value = subFreqL;
    this.applySegmentPhaseTriangle(ctx, subL, subFreqL, phaseOffsetSec);
    const subR = ctx.createOscillator();
    subR.frequency.value = subFreqR;
    this.applySegmentPhaseTriangle(ctx, subR, subFreqR, phaseOffsetSec);

    const subFilterL = ctx.createBiquadFilter();
    subFilterL.type = 'lowpass';
    subFilterL.frequency.value = subCutoff;
    const subFilterR = ctx.createBiquadFilter();
    subFilterR.type = 'lowpass';
    subFilterR.frequency.value = subCutoff;

    const subMerger = ctx.createChannelMerger(2);
    const subDirectL = ctx.createGain();
    subDirectL.gain.value = 0.88;
    const subCrossL = ctx.createGain();
    subCrossL.gain.value = 0.32;
    const subDirectR = ctx.createGain();
    subDirectR.gain.value = 0.88;
    const subCrossR = ctx.createGain();
    subCrossR.gain.value = 0.32;

    subL.connect(subFilterL);
    subFilterL.connect(subDirectL);
    subFilterL.connect(subCrossL);
    subDirectL.connect(subMerger, 0, 0);
    subCrossL.connect(subMerger, 0, 1);

    subR.connect(subFilterR);
    subFilterR.connect(subDirectR);
    subFilterR.connect(subCrossR);
    subDirectR.connect(subMerger, 0, 1);
    subCrossR.connect(subMerger, 0, 0);

    const subGain = ctx.createGain();
    subGain.channelCount = 2;
    subGain.channelCountMode = 'explicit';
    subGain.gain.value = (this.subDroneVol ?? 0.4) * 0.28;
    subMerger.connect(subGain);

    // Stereo Harmonic Shimmer (2×f0 ±0.34Hz) & Sacred Fifth Air (1.5×f0 ±0.18Hz)
    const harmFreqL = targetFreq * 2 - 0.34;
    const harmFreqR = targetFreq * 2 + 0.34;
    const airFreqL = targetFreq * 1.5 + 0.18;
    const airFreqR = targetFreq * 1.5 - 0.18;

    const harmL = ctx.createOscillator();
    harmL.frequency.value = harmFreqL;
    this.applySegmentPhaseSine(ctx, harmL, harmFreqL, phaseOffsetSec);
    const harmR = ctx.createOscillator();
    harmR.frequency.value = harmFreqR;
    this.applySegmentPhaseSine(ctx, harmR, harmFreqR, phaseOffsetSec);

    const harmGainL = ctx.createGain();
    harmGainL.gain.value = 0.052;
    const harmGainR = ctx.createGain();
    harmGainR.gain.value = 0.052;

    const airL = ctx.createOscillator();
    airL.frequency.value = airFreqL;
    this.applySegmentPhaseSine(ctx, airL, airFreqL, phaseOffsetSec);
    const airGainL = ctx.createGain();
    airGainL.gain.value = 0.024;

    const airR = ctx.createOscillator();
    airR.frequency.value = airFreqR;
    this.applySegmentPhaseSine(ctx, airR, airFreqR, phaseOffsetSec);
    const airGainR = ctx.createGain();
    airGainR.gain.value = 0.024;

    const shimmerLfo = ctx.createOscillator();
    shimmerLfo.frequency.value = 0.085;
    this.applySegmentPhaseSine(ctx, shimmerLfo, 0.085, phaseOffsetSec);
    const shimmerDepthL = ctx.createGain();
    shimmerDepthL.gain.value = 0.016;
    const shimmerDepthR = ctx.createGain();
    shimmerDepthR.gain.value = -0.016;
    shimmerLfo.connect(shimmerDepthL);
    shimmerLfo.connect(shimmerDepthR);
    shimmerDepthL.connect(harmGainL.gain);
    shimmerDepthR.connect(harmGainR.gain);

    const harmMerger = ctx.createChannelMerger(2);
    harmL.connect(harmGainL);
    harmGainL.connect(harmMerger, 0, 0);
    airL.connect(airGainL);
    airGainL.connect(harmMerger, 0, 0);

    harmR.connect(harmGainR);
    harmGainR.connect(harmMerger, 0, 1);
    airR.connect(airGainR);
    airGainR.connect(harmMerger, 0, 1);

    const bleedLtoR = ctx.createGain();
    bleedLtoR.gain.value = 0.18;
    const bleedRtoL = ctx.createGain();
    bleedRtoL.gain.value = 0.18;
    harmGainL.connect(bleedLtoR);
    bleedLtoR.connect(harmMerger, 0, 1);
    harmGainR.connect(bleedRtoL);
    bleedRtoL.connect(harmMerger, 0, 0);

    const filter = ctx.createBiquadFilter();
    filter.channelCount = 2;
    filter.channelCountMode = 'explicit';
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(2400, Math.max(1200, targetFreq * 2.2));
    filter.Q.value = 0.707;

    const isochronicGain = ctx.createGain();
    isochronicGain.channelCount = 2;
    isochronicGain.channelCountMode = 'explicit';
    if (beatHz > 0 && this.pulseDepth > 0) {
      const modDepth = this.pulseDepth * 0.22;
      isochronicGain.gain.setValueAtTime(1.0 - modDepth, 0);
      const isoLfo = ctx.createOscillator();
      isoLfo.frequency.setValueAtTime(beatHz, 0);
      this.applySegmentPhaseSine(ctx, isoLfo, beatHz, phaseOffsetSec);
      const isoDepthGain = ctx.createGain();
      isoDepthGain.gain.setValueAtTime(modDepth, 0);
      isoLfo.connect(isoDepthGain);
      isoDepthGain.connect(isochronicGain.gain);
      isoLfo.start(0);
      isoLfo.stop(renderDur);
    } else {
      isochronicGain.gain.setValueAtTime(1.0, 0);
    }

    const toneGain = ctx.createGain();
    toneGain.channelCount = 2;
    toneGain.channelCountMode = 'explicit';
    toneGain.gain.setValueAtTime(0.36, 0);

    merger.connect(filter);
    subGain.connect(filter);
    harmMerger.connect(filter);
    filter.connect(isochronicGain);
    isochronicGain.connect(toneGain);
    toneGain.connect(destination);

    oscL.start(0);
    oscR.start(0);
    subL.start(0);
    subR.start(0);
    harmL.start(0);
    harmR.start(0);
    airL.start(0);
    airR.start(0);
    shimmerLfo.start(0);

    oscL.stop(renderDur);
    oscR.stop(renderDur);
    subL.stop(renderDur);
    subR.stop(renderDur);
    harmL.stop(renderDur);
    harmR.stop(renderDur);
    airL.stop(renderDur);
    airR.stop(renderDur);
    shimmerLfo.stop(renderDur);
  }

  public async renderOfflineSegment(
    startSeconds: number,
    segmentSeconds: number,
    overlapSeconds: number,
    totalSeconds: number,
    natureLayers?: { id: string; volume: number }[],
    options?: {
      baseFreq?: number;
      brainwaveMode?: BrainwaveMode;
      masterVol?: number;
      musicalMode?: boolean;
      musicalVolume?: number;
      musicalModeStyle?: MusicalModeStyle;
      fadeInSeconds?: number;
      fadeOutSeconds?: number;
    }
  ): Promise<{ left: Float32Array; right: Float32Array; sampleRate: number }> {
    const sampleRate = 44100;
    const safeTotal = Math.max(0.1, Number.isFinite(totalSeconds) ? totalSeconds : 60);
    const safeStart = Math.max(0, Number.isFinite(startSeconds) ? startSeconds : 0);
    const safeSeg = Math.max(0.05, Number.isFinite(segmentSeconds) ? segmentSeconds : 20);
    const safeOverlap = Math.max(0, Number.isFinite(overlapSeconds) ? overlapSeconds : 0);
    const totalFrames = Math.max(1, Math.round(sampleRate * (safeSeg + safeOverlap)));
    const renderDur = totalFrames / sampleRate;
    const segEnd = safeStart + renderDur;

    const OfflineCtx = (typeof window !== 'undefined' &&
      (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext)) as typeof OfflineAudioContext;
    if (!OfflineCtx) {
      throw new Error('OfflineAudioContext is not supported in this browser environment.');
    }
    const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);

    const resolvedLayers: { id: string; volume: number }[] = Array.isArray(natureLayers)
      ? natureLayers.filter((s) => s && typeof s.id === 'string' && Number.isFinite(s.volume) && s.volume > 0)
      : Object.entries(this.stagedNatureLevels || {})
          .filter(([, vol]) => Number.isFinite(vol) && vol > 0)
          .map(([id, volume]) => ({ id, volume }));

    const musicalEnabled =
      options?.musicalMode !== undefined ? Boolean(options.musicalMode) : this.isMusicalModeEnabled;
    const musicalVol = Math.max(
      0,
      Math.min(1, options?.musicalVolume ?? (this.chordsVolume > 0 ? this.chordsVolume : 0.6))
    );
    const musicalStyle: MusicalModeStyle =
      options?.musicalModeStyle || this.musicalModeStyle || 'wave_adaptive';

    // Summing headroom normalization (matches renderOfflineAudio)
    const totalActiveSources = Math.max(1, 1 + resolvedLayers.length + (musicalEnabled ? 1 : 0));
    const normGain = offlineCtx.createGain();
    const normFactor =
      totalActiveSources > 1
        ? 1 / Math.sqrt(1 + (totalActiveSources - 1) * (this.isVolumeNormalized ? 0.55 : 0.42))
        : 1.0;
    normGain.gain.setValueAtTime(normFactor, 0);

    // Master fade envelope computed against totalSeconds and applied only where segment overlaps fade region
    const master = offlineCtx.createGain();
    const exportVol = Math.max(
      0.1,
      Math.min(1.0, options?.masterVol ?? (this.masterVol > 0 ? this.masterVol : 0.6))
    );
    const fadeIn =
      options?.fadeInSeconds !== undefined || options?.fadeOutSeconds !== undefined
        ? Math.max(0, Math.min(safeTotal * 0.45, options?.fadeInSeconds ?? 0.5))
        : safeTotal >= 4
        ? Math.min(0.8, safeTotal * 0.1)
        : Math.min(0.015, safeTotal * 0.15);
    const fadeOut =
      options?.fadeInSeconds !== undefined || options?.fadeOutSeconds !== undefined
        ? Math.max(0, Math.min(safeTotal * 0.45, options?.fadeOutSeconds ?? 1.5))
        : safeTotal >= 4
        ? Math.min(1.2, safeTotal * 0.12)
        : Math.min(0.015, safeTotal * 0.15);
    const fadeOutStart = Math.max(fadeIn, safeTotal - fadeOut);

    const gainAtAbs = (tAbs: number): number => {
      if (tAbs <= 0) return fadeIn > 0 ? 0 : exportVol;
      if (fadeIn > 0 && tAbs < fadeIn) return exportVol * (tAbs / fadeIn);
      if (tAbs <= fadeOutStart) return exportVol;
      if (fadeOut > 0 && tAbs < safeTotal) {
        return exportVol * Math.max(0, (safeTotal - tAbs) / fadeOut);
      }
      return 0;
    };

    master.gain.setValueAtTime(gainAtAbs(safeStart), 0);
    if (fadeIn > safeStart && fadeIn <= segEnd) {
      master.gain.linearRampToValueAtTime(gainAtAbs(fadeIn), fadeIn - safeStart);
    } else if (segEnd < fadeIn) {
      master.gain.linearRampToValueAtTime(gainAtAbs(segEnd), renderDur);
    }
    if (fadeOutStart > safeStart && fadeOutStart < segEnd) {
      master.gain.setValueAtTime(gainAtAbs(fadeOutStart), fadeOutStart - safeStart);
    }
    if (fadeOut > 0 && segEnd > fadeOutStart && safeStart < safeTotal) {
      if (safeTotal <= segEnd) {
        master.gain.linearRampToValueAtTime(0, safeTotal - safeStart);
      } else {
        master.gain.linearRampToValueAtTime(gainAtAbs(segEnd), renderDur);
      }
    }

    // Studio-Grade Dynamics Compressor & Ceiling Peak Limiter (matches renderOfflineAudio)
    const limiter = offlineCtx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 6.0;
    limiter.ratio.value = 16.0;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;

    normGain.connect(master);
    master.connect(limiter);
    limiter.connect(offlineCtx.destination);

    const targetMode = options?.brainwaveMode || this.brainwaveMode || 'alpha_healing';
    const targetFreq = options?.baseFreq ?? this.baseFreq ?? 432;
    this.buildOfflineStereoCarrierBus(offlineCtx, targetFreq, targetMode, safeStart, renderDur, normGain);

    let sharedPinkBuf: AudioBuffer | null = null;
    let sharedBrownBuf: AudioBuffer | null = null;
    const noiseDur = Math.min(4.0, Math.max(0.25, renderDur));
    const getSharedPink = () => {
      if (!sharedPinkBuf) {
        sharedPinkBuf = this.getSegmentPinkBuffer(offlineCtx, noiseDur);
      }
      return sharedPinkBuf;
    };
    const getSharedBrown = () => {
      if (!sharedBrownBuf) {
        sharedBrownBuf = this.getSegmentBrownBuffer(offlineCtx, noiseDur);
      }
      return sharedBrownBuf;
    };

    resolvedLayers.forEach(({ id, volume }) => {
      this.renderSegmentNatureLayer(
        offlineCtx,
        safeStart,
        renderDur,
        safeTotal,
        id,
        volume,
        targetFreq,
        targetMode,
        normGain,
        getSharedPink,
        getSharedBrown
      );
    });

    if (musicalEnabled && musicalVol > 0) {
      this.renderSegmentMusicalMode(
        offlineCtx,
        safeStart,
        renderDur,
        safeTotal,
        targetFreq,
        targetMode,
        musicalStyle,
        musicalVol,
        normGain,
        getSharedPink()
      );
    }

    let renderedBuffer: AudioBuffer;
    const renderPromise = offlineCtx.startRendering();
    if (renderPromise && typeof renderPromise.then === 'function') {
      renderedBuffer = await renderPromise;
    } else {
      renderedBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
        offlineCtx.oncomplete = (e: OfflineAudioCompletionEvent) => resolve(e.renderedBuffer);
        (offlineCtx as any).onerror = (e: any) =>
          reject(new Error('Offline audio render failed: ' + (e?.message || 'unknown error')));
      });
    }

    const left = new Float32Array(renderedBuffer.getChannelData(0));
    const right = new Float32Array(
      renderedBuffer.numberOfChannels > 1
        ? renderedBuffer.getChannelData(1)
        : renderedBuffer.getChannelData(0)
    );
    return { left, right, sampleRate: renderedBuffer.sampleRate };
  }

  private async audioBufferToMp3(
    buffer: AudioBuffer,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const lameModule = await import('@breezystack/lamejs');
    const Mp3Encoder = lameModule.Mp3Encoder || (lameModule as any).default?.Mp3Encoder || (lameModule as any).default;
    const sampleRate = buffer.sampleRate;
    const channels = buffer.numberOfChannels;
    const mp3encoder = new Mp3Encoder(channels === 1 ? 1 : 2, sampleRate, 128);
    const mp3Chunks: Uint8Array[] = [];

    const leftFloat = buffer.getChannelData(0);
    const rightFloat = channels > 1 ? buffer.getChannelData(1) : leftFloat;
    const totalSamples = buffer.length;

    const leftInt16 = new Int16Array(totalSamples);
    const rightInt16 = new Int16Array(totalSamples);

    for (let i = 0; i < totalSamples; i++) {
      const l = Math.max(-1, Math.min(1, leftFloat[i]));
      leftInt16[i] = l < 0 ? (l * 32768) | 0 : (l * 32767) | 0;

      const r = Math.max(-1, Math.min(1, rightFloat[i]));
      rightInt16[i] = r < 0 ? (r * 32768) | 0 : (r * 32767) | 0;
    }

    const blockSize = 1152 * 4;
    let offset = 0;
    let lastYield = typeof performance !== 'undefined' ? performance.now() : Date.now();

    while (offset < totalSamples) {
      const end = Math.min(totalSamples, offset + blockSize);
      const chunkL = leftInt16.subarray(offset, end);
      const chunkR = channels > 1 ? rightInt16.subarray(offset, end) : undefined;

      const mp3buf = channels === 1 ? mp3encoder.encodeBuffer(chunkL) : mp3encoder.encodeBuffer(chunkL, chunkR);
      if (mp3buf && mp3buf.length > 0) {
        mp3Chunks.push(mp3buf);
      }
      offset = end;

      if (onProgress && totalSamples > 0) {
        const pct = 75 + Math.round((offset / totalSamples) * 24);
        onProgress(Math.min(99, pct));
      }

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (offset < totalSamples && now - lastYield > 25) {
        await new Promise((resolve) => {
          if (typeof MessageChannel !== 'undefined') {
            const mc = new MessageChannel();
            mc.port1.onmessage = () => resolve(undefined);
            mc.port2.postMessage(null);
          } else {
            setTimeout(resolve, 0);
          }
        });
        lastYield = typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
    }

    const flushBuf = mp3encoder.flush();
    if (flushBuf && flushBuf.length > 0) {
      mp3Chunks.push(flushBuf);
    }

    if (onProgress) onProgress(100);
    return new Blob(mp3Chunks as unknown as BlobPart[], { type: 'audio/mp3' });
  }

  private async audioBufferToWav(
    buffer: AudioBuffer,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const outBuffer = new ArrayBuffer(length);
    const view = new DataView(outBuffer);
    const channels: Float32Array[] = [];
    const sampleRate = buffer.sampleRate;
    let pos = 0;

    function setUint16(data: number) {
      view.setUint16(pos, data, true);
      pos += 2;
    }

    function setUint32(data: number) {
      view.setUint32(pos, data, true);
      pos += 4;
    }

    // RIFF chunk descriptor
    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8); // file length - 8
    setUint32(0x45564157); // "WAVE"

    // FMT sub-chunk
    setUint32(0x20746d66); // "fmt "
    setUint32(16); // 16 for PCM
    setUint16(1); // PCM format
    setUint16(numOfChan);
    setUint32(sampleRate);
    setUint32(sampleRate * 2 * numOfChan); // byte rate
    setUint16(numOfChan * 2); // block align
    setUint16(16); // 16-bit

    // data sub-chunk
    setUint32(0x61746164); // "data"
    setUint32(length - pos - 4);

    for (let i = 0; i < buffer.numberOfChannels; i++) {
      channels.push(buffer.getChannelData(i));
    }

    const totalSamples = buffer.length;
    const CHUNK_SIZE = 131072; // Optimized chunk size
    let offset = 0;
    let lastYield = typeof performance !== 'undefined' ? performance.now() : Date.now();

    while (offset < totalSamples) {
      const end = Math.min(totalSamples, offset + CHUNK_SIZE);
      for (let s = offset; s < end; s++) {
        for (let i = 0; i < numOfChan; i++) {
          const raw = channels[i][s];
          // Pure 16-bit PCM quantization with clean soft-limiting to prevent clipping
          const clamped = raw < -1 ? -1 : raw > 1 ? 1 : raw;
          const sample = clamped < 0 ? (clamped * 32768) | 0 : (clamped * 32767) | 0;
          view.setInt16(pos, sample, true);
          pos += 2;
        }
      }
      offset = end;

      if (onProgress && totalSamples > 0) {
        const pct = 75 + Math.round((offset / totalSamples) * 24);
        onProgress(Math.min(99, pct));
      }

      // Yield smoothly to event loop every 25ms to keep UI 60fps responsive without timer throttling
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (offset < totalSamples && now - lastYield > 25) {
        await new Promise((resolve) => {
          if (typeof MessageChannel !== 'undefined') {
            const mc = new MessageChannel();
            mc.port1.onmessage = () => resolve(undefined);
            mc.port2.postMessage(null);
          } else {
            setTimeout(resolve, 0);
          }
        });
        lastYield = typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
    }

    if (onProgress) onProgress(100);
    return new Blob([outBuffer], { type: 'audio/wav' });
  }
}

// Global Singleton Instance
export const audioEngine = new AudioEngine();
