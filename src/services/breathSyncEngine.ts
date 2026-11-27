import { audioEngine, type SanctuaryBowlTone } from './audioEngine';

export type BreathPatternId = 'relax_478' | 'box_4444' | 'coherence_55' | 'refresh_426';

export type BreathPhaseType = 'inhale' | 'hold' | 'exhale';

export interface BreathPhaseDefinition {
  name: string;
  duration: number;
  cue: string;
  type: BreathPhaseType;
}

export interface BreathPatternDefinition {
  id: BreathPatternId;
  name: string;
  shortLabel: string;
  tagline: string;
  desc: string;
  phases: BreathPhaseDefinition[];
}

export const BREATH_SYNC_PATTERNS: BreathPatternDefinition[] = [
  {
    id: 'relax_478',
    name: '4-7-8 Relax & Sleep',
    shortLabel: '4-7-8',
    tagline: 'Deep Relaxation & Bedtime Calm',
    desc: 'Dr. Andrew Weil’s classic rhythmic breathing technique to cultivate serene mindfulness and quiet evening stillness.',
    phases: [
      { name: 'Inhale', duration: 4, cue: 'Breathe in quietly through the nose', type: 'inhale' },
      { name: 'Hold', duration: 7, cue: 'Hold breath gently with soft shoulders', type: 'hold' },
      { name: 'Exhale', duration: 8, cue: 'Exhale smoothly with a soft whoosh sound', type: 'exhale' },
    ],
  },
  {
    id: 'box_4444',
    name: 'Box Breathing (4-4-4-4)',
    shortLabel: '4-4-4-4',
    tagline: 'Focus, Clarity & Mindful Balance',
    desc: 'Used by mindfulness practitioners to find grounded clarity, mental focus, and steady calm during busy days.',
    phases: [
      { name: 'Inhale', duration: 4, cue: 'Inhale slowly expanding the belly', type: 'inhale' },
      { name: 'Hold', duration: 4, cue: 'Pause in calm stillness', type: 'hold' },
      { name: 'Exhale', duration: 4, cue: 'Release air smoothly and completely', type: 'exhale' },
      { name: 'Hold (Empty)', duration: 4, cue: 'Rest peacefully before the next breath', type: 'hold' },
    ],
  },
  {
    id: 'coherence_55',
    name: '5.5s Coherence Breath',
    shortLabel: '5.5s',
    tagline: 'Peaceful Resonance & Presence',
    desc: 'Slow continuous breathing at ~5.5 breaths per minute to harmonize breath rhythm with 432Hz acoustic ambiance.',
    phases: [
      { name: 'Inhale', duration: 5.5, cue: 'Slow, gentle continuous inhalation', type: 'inhale' },
      { name: 'Exhale', duration: 5.5, cue: 'Soft, effortless unhurried exhalation', type: 'exhale' },
    ],
  },
  {
    id: 'refresh_426',
    name: '4-2-6 Refresh & Ground',
    shortLabel: '4-2-6',
    tagline: 'Gentle Everyday Relaxation',
    desc: 'A gentle extended-exhale rhythm ideal for unwinding afternoon tension or starting your meditation session.',
    phases: [
      { name: 'Inhale', duration: 4, cue: 'Breathe in fresh calm energy', type: 'inhale' },
      { name: 'Hold', duration: 2, cue: 'Soft momentary pause', type: 'hold' },
      { name: 'Exhale', duration: 6, cue: 'Lengthen the exhale, melt away tension', type: 'exhale' },
    ],
  },
];

export const BREATH_COUNTDOWN_SECONDS = 3;
export type BreathCountdownStep = 3 | 2 | 1;

export interface BreathSyncState {
  patternId: BreathPatternId;
  pattern: BreathPatternDefinition;
  isActive: boolean;
  isCountingDown: boolean;
  countdownRemaining: number;
  countdownDuration: number;
  countdownStep: BreathCountdownStep | null;
  isResumingCountdown: boolean;
  phaseIndex: number;
  phaseElapsed: number;
  completedCycles: number;
  audioCueEnabled: boolean;
  sanctuaryBowlTone: SanctuaryBowlTone;
}

export interface BreathVisualSnapshot {
  /** True when guided Breathwork timer is actively running */
  isSynced: boolean;
  /** True while the 3-second pre-breath preparation countdown is running */
  isCountingDown: boolean;
  /** Seconds remaining in the 3-second countdown (0 when not counting down) */
  countdownRemaining: number;
  /** Current whole-second countdown step (3, 2, or 1), or null when not counting down */
  countdownStep: BreathCountdownStep | null;
  /** Smooth 0..1 cosine-eased diaphragmatic expansion (0 = empty, 1 = full) */
  breathEased: number;
  /** Current respiratory phase */
  phaseType: BreathPhaseType;
  /** Human-readable phase label */
  phaseLabel: string;
  /** Active pattern display name */
  patternName: string;
  /** Compact ratio label (e.g. "4-7-8" or "5.5s") */
  patternShort: string;
  /** Progress through current phase (0..1) */
  phaseProgress: number;
  /** Seconds remaining in current phase */
  secondsRemaining: number;
  /** Soft 0..1 suspension shimmer during Hold phases */
  holdStillness: number;
  /** True if currently in an empty-lung hold */
  isHoldEmpty: boolean;
}

type StateListener = (state: BreathSyncState) => void;
type CycleCompleteListener = (patternId: BreathPatternId, completedCycles: number) => void;

function readStoredBowlTone(): SanctuaryBowlTone {
  try {
    const saved = localStorage.getItem('aura_breath_bowl_tone');
    if (saved === 'warm_tibetan' || saved === 'deep_monastery' || saved === 'crystal_temple') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'warm_tibetan';
}

function getPatternById(id: BreathPatternId): BreathPatternDefinition {
  return BREATH_SYNC_PATTERNS.find((p) => p.id === id) || BREATH_SYNC_PATTERNS[0];
}

function toCountdownStep(remainingSec: number): BreathCountdownStep {
  return Math.min(3, Math.max(1, Math.ceil(remainingSec))) as BreathCountdownStep;
}

/**
 * Shared Breath Sync Engine
 *
 * Keeps the active Breathwork session running cleanly across tabs (Sanctuary Player,
 * Breathwork tab, and Fullscreen Ambient Mode) and provides a zero-overhead 60fps
 * visual state reader so Starry Buddha and cosmic visualizers breathe in lockstep
 * with live Breathwork or smoothly fall back to a tranquil ~11-second rhythm.
 */
class BreathSyncEngine {
  private patternId: BreathPatternId = 'relax_478';
  private isActive = false;
  private isCountingDown = false;
  private countdownRemaining = 0;
  private countdownStep: BreathCountdownStep | null = null;
  private isResumingCountdown = false;
  private playCueAfterCountdown = true;
  private phaseIndex = 0;
  private phaseElapsed = 0;
  private completedCycles = 0;
  private audioCueEnabled = true;
  private sanctuaryBowlTone: SanctuaryBowlTone = readStoredBowlTone();

  private timerId: number | null = null;
  private lastTickPerf = 0;
  private stateListeners = new Set<StateListener>();
  private cycleListeners = new Set<CycleCompleteListener>();

  public getState(): BreathSyncState {
    return {
      patternId: this.patternId,
      pattern: getPatternById(this.patternId),
      isActive: this.isActive,
      isCountingDown: this.isCountingDown,
      countdownRemaining: this.countdownRemaining,
      countdownDuration: BREATH_COUNTDOWN_SECONDS,
      countdownStep: this.countdownStep,
      isResumingCountdown: this.isResumingCountdown,
      phaseIndex: this.phaseIndex,
      phaseElapsed: this.phaseElapsed,
      completedCycles: this.completedCycles,
      audioCueEnabled: this.audioCueEnabled,
      sanctuaryBowlTone: this.sanctuaryBowlTone,
    };
  }

  public subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeCycleComplete(listener: CycleCompleteListener): () => void {
    this.cycleListeners.add(listener);
    return () => {
      this.cycleListeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    this.stateListeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  private clearCountdownState(): void {
    this.isCountingDown = false;
    this.countdownRemaining = 0;
    this.countdownStep = null;
    this.isResumingCountdown = false;
  }

  private beginCountdown(playCueOnStart = true, isResuming = false): void {
    this.isActive = true;
    this.isCountingDown = true;
    this.countdownRemaining = BREATH_COUNTDOWN_SECONDS;
    this.countdownStep = 3;
    this.isResumingCountdown = isResuming;
    this.playCueAfterCountdown = playCueOnStart;
    this.lastTickPerf = performance.now();
    this.startLoop();

    if (playCueOnStart && this.audioCueEnabled) {
      audioEngine.playCountdownTick(3, this.sanctuaryBowlTone);
    }

    this.emit();
  }

  private startLoop(): void {
    if (this.timerId !== null || typeof window === 'undefined') return;
    this.lastTickPerf = performance.now();
    this.timerId = window.setInterval(() => {
      if (!this.isActive) return;
      const now = performance.now();
      const deltaSec = Math.min(Math.max(0, (now - this.lastTickPerf) / 1000), 0.25);
      this.lastTickPerf = now;

      // 3-2-1 Preparation Countdown Phase (holds breathing timer steady until 0)
      if (this.isCountingDown) {
        const nextRemaining = this.countdownRemaining - deltaSec;
        if (nextRemaining <= 0) {
          const shouldPlayStartChime = this.playCueAfterCountdown && this.audioCueEnabled;
          this.clearCountdownState();

          if (shouldPlayStartChime) {
            const pattern = getPatternById(this.patternId);
            const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
            audioEngine.playBreathCue(currentPhase.type, this.sanctuaryBowlTone);
          }

          this.emit();
          return;
        }

        this.countdownRemaining = nextRemaining;
        const nextStep = toCountdownStep(nextRemaining);
        if (nextStep !== this.countdownStep) {
          this.countdownStep = nextStep;
          if (this.playCueAfterCountdown && this.audioCueEnabled) {
            audioEngine.playCountdownTick(nextStep, this.sanctuaryBowlTone);
          }
        }

        this.emit();
        return;
      }

      const pattern = getPatternById(this.patternId);
      const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
      const nextElapsed = this.phaseElapsed + deltaSec;

      if (nextElapsed >= currentPhase.duration) {
        const nextIndex = (this.phaseIndex + 1) % pattern.phases.length;
        this.phaseIndex = nextIndex;
        this.phaseElapsed = 0;

        if (nextIndex === 0) {
          this.completedCycles += 1;
          this.cycleListeners.forEach((cb) => {
            try {
              cb(this.patternId, this.completedCycles);
            } catch {
              // Isolate listener errors
            }
          });
        }

        if (this.audioCueEnabled) {
          const nextPhaseType = pattern.phases[nextIndex].type;
          audioEngine.playBreathCue(nextPhaseType, this.sanctuaryBowlTone);
        }
      } else {
        this.phaseElapsed = nextElapsed;
      }

      this.emit();
    }, 30);
  }

  private stopLoop(): void {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public setActive(active: boolean, playCueOnStart = true): void {
    if (this.isActive === active) return;
    if (active) {
      const isResuming = this.phaseElapsed > 0 || this.phaseIndex > 0 || this.completedCycles > 0;
      this.beginCountdown(playCueOnStart, isResuming);
    } else {
      this.isActive = false;
      this.clearCountdownState();
      this.stopLoop();
      this.emit();
    }
  }

  public toggleActive(): void {
    this.setActive(!this.isActive, true);
  }

  public setPattern(
    patternId: BreathPatternId,
    options?: { keepActive?: boolean; startCountdown?: boolean }
  ): void {
    const patternChanged = this.patternId !== patternId;
    this.patternId = patternId;
    this.phaseIndex = 0;
    this.phaseElapsed = 0;

    if (options?.startCountdown) {
      this.beginCountdown(true, false);
      return;
    }

    if (options?.keepActive && this.isActive) {
      this.beginCountdown(true, false);
      return;
    }

    this.isActive = false;
    this.clearCountdownState();
    this.stopLoop();

    if (patternChanged || this.phaseElapsed === 0) {
      this.emit();
    }
  }

  public reset(): void {
    this.phaseIndex = 0;
    this.phaseElapsed = 0;
    this.completedCycles = 0;
    this.isActive = false;
    this.clearCountdownState();
    this.stopLoop();
    this.emit();
  }

  public recordExternalCycle(): void {
    this.completedCycles += 1;
    this.emit();
  }

  public setAudioCueEnabled(enabled: boolean, previewOnEnable = false): void {
    this.audioCueEnabled = enabled;
    if (enabled && previewOnEnable) {
      const pattern = getPatternById(this.patternId);
      const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
      audioEngine.playBreathCue(currentPhase.type, this.sanctuaryBowlTone);
    }
    this.emit();
  }

  public toggleAudioCue(): void {
    this.setAudioCueEnabled(!this.audioCueEnabled, true);
  }

  public setSanctuaryBowlTone(tone: SanctuaryBowlTone, preview = true): void {
    this.sanctuaryBowlTone = tone;
    try {
      localStorage.setItem('aura_breath_bowl_tone', tone);
    } catch {
      // Ignore storage access errors
    }
    if (!this.audioCueEnabled) {
      this.audioCueEnabled = true;
    }
    if (preview) {
      const pattern = getPatternById(this.patternId);
      const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
      audioEngine.playBreathCue(currentPhase.type, tone);
    }
    this.emit();
  }

  public previewCurrentBowl(): void {
    const pattern = getPatternById(this.patternId);
    const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
    audioEngine.playBreathCue(currentPhase.type, this.sanctuaryBowlTone);
  }

  /**
   * High-precision real-time breath state for 60fps canvas rendering.
   * When Breathwork is active, extrapolates sub-frame elapsed time smoothly between 30ms ticks.
   * When idle/paused, returns a serene slow fallback respiration wave (~11s full cycle / 5.5s inhale & 5.5s exhale).
   */
  public getVisualState(now = performance.now(), flowSpeed = 1.0): BreathVisualSnapshot {
    const pattern = getPatternById(this.patternId);

    if (this.isActive) {
      const subFrameDelta = Math.min(Math.max(0, (now - this.lastTickPerf) / 1000), 0.12);

      if (this.isCountingDown) {
        const liveCountdown = Math.max(0, this.countdownRemaining - subFrameDelta);
        const countdownStep = toCountdownStep(liveCountdown || 0.001);
        const beatFrac = liveCountdown - Math.floor(liveCountdown);
        const beatPulse = Math.pow(Math.max(0, beatFrac), 2) * 0.09;
        const countdownProgress = Math.min(
          1,
          Math.max(0, liveCountdown / BREATH_COUNTDOWN_SECONDS)
        );

        return {
          isSynced: true,
          isCountingDown: true,
          countdownRemaining: liveCountdown,
          countdownStep,
          breathEased: 0.28 + beatPulse,
          phaseType: 'hold',
          phaseLabel: this.isResumingCountdown ? 'Resuming' : 'Get Ready',
          patternName: pattern.name,
          patternShort: pattern.shortLabel,
          phaseProgress: countdownProgress,
          secondsRemaining: liveCountdown,
          holdStillness: 0.45 + beatPulse * 3.0,
          isHoldEmpty: false,
        };
      }

      const currentPhase = pattern.phases[this.phaseIndex] || pattern.phases[0];
      const liveElapsed = Math.min(currentPhase.duration, this.phaseElapsed + subFrameDelta);
      const progress = Math.min(1, Math.max(0, liveElapsed / Math.max(0.1, currentPhase.duration)));
      const secondsRemaining = Math.max(0, currentPhase.duration - liveElapsed);
      const isHoldEmpty =
        currentPhase.type === 'hold' && currentPhase.name.toLowerCase().includes('empty');

      let breathEased = 0.5;
      let holdStillness = 0;

      if (currentPhase.type === 'inhale') {
        breathEased = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      } else if (currentPhase.type === 'hold') {
        breathEased = isHoldEmpty ? 0.05 : 1.0;
        holdStillness = 0.55 + 0.45 * Math.sin(progress * Math.PI);
      } else {
        breathEased = 0.5 + 0.5 * Math.cos(Math.PI * progress);
      }

      return {
        isSynced: true,
        isCountingDown: false,
        countdownRemaining: 0,
        countdownStep: null,
        breathEased,
        phaseType: currentPhase.type,
        phaseLabel: currentPhase.name,
        patternName: pattern.name,
        patternShort: pattern.shortLabel,
        phaseProgress: progress,
        secondsRemaining,
        holdStillness,
        isHoldEmpty,
      };
    }

    // Tranquil slow fallback breath: 11.0-second coherence cycle (5.5s inhale + 5.5s exhale)
    const cycleSec = 11.0 / Math.max(0.5, Math.min(1.5, flowSpeed));
    const halfSec = cycleSec * 0.5;
    const cyclePos = ((now / 1000) % cycleSec + cycleSec) % cycleSec;
    const isInhale = cyclePos < halfSec;
    const phaseProgress = isInhale ? cyclePos / halfSec : (cyclePos - halfSec) / halfSec;
    const breathEased = isInhale
      ? 0.5 - 0.5 * Math.cos(Math.PI * phaseProgress)
      : 0.5 + 0.5 * Math.cos(Math.PI * phaseProgress);

    return {
      isSynced: false,
      isCountingDown: false,
      countdownRemaining: 0,
      countdownStep: null,
      breathEased,
      phaseType: isInhale ? 'inhale' : 'exhale',
      phaseLabel: isInhale ? 'Inhale' : 'Exhale',
      patternName: '5.5s Slow Breath',
      patternShort: '5.5s',
      phaseProgress,
      secondsRemaining: Math.max(0, halfSec - (isInhale ? cyclePos : cyclePos - halfSec)),
      holdStillness: 0,
      isHoldEmpty: false,
    };
  }
}

export const breathSyncEngine = new BreathSyncEngine();
