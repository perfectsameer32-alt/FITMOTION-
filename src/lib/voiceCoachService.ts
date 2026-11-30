/**
 * FITMOTION Real-Time AI Voice Coach Service
 *
 * Provides spoken auditory corrective feedback using the Web Speech Synthesis API.
 * Features:
 * - Intelligent anti-repetition filter
 * - Cooldown throttling between announcements
 * - Priority queue for high-severity safety corrections
 * - Instant stop / mute controls on studio exit
 * - Graceful fallback on non-supported platforms
 */

import { FORM_ANALYSIS_CONFIG } from '../config/formAnalysisConfig';

export class VoiceCoachService {
  private isEnabled = true;
  private isSupported = false;
  private synth: SpeechSynthesis | null = null;
  private lastSpokenText = '';
  private lastSpokenTime = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.isSupported = true;
    }
  }

  /**
   * Checks whether the current browser supports SpeechSynthesis
   */
  public checkIsSupported(): boolean {
    return this.isSupported;
  }

  /**
   * Toggles Voice Coach ON / OFF
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      this.stop();
    }
  }

  public getIsEnabled(): boolean {
    return this.isEnabled;
  }

  /**
   * Speaks corrective instruction with cooldown and anti-repetition guards
   */
  public speakCorrection(
    instruction: string,
    isHighPriority = false,
    cooldownMs = FORM_ANALYSIS_CONFIG.voiceCoach.cooldownMs,
  ): void {
    if (!this.isSupported || !this.synth || !this.isEnabled) return;
    if (!instruction || instruction.trim() === '') return;

    const now = performance.now();

    // Enforce cooldown between verbal cues unless an urgent high-priority issue overrides
    if (!isHighPriority && now - this.lastSpokenTime < cooldownMs) {
      return;
    }

    // Do not repeat the exact same sentence consecutively within 9 seconds
    if (instruction === this.lastSpokenText && now - this.lastSpokenTime < 9000) {
      return;
    }

    // Cancel currently speaking utterance to keep feedback immediate and avoid cue queuing lag
    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(instruction);
    utterance.rate = FORM_ANALYSIS_CONFIG.voiceCoach.speechRate;
    utterance.pitch = FORM_ANALYSIS_CONFIG.voiceCoach.speechPitch;
    utterance.volume = FORM_ANALYSIS_CONFIG.voiceCoach.speechVolume;

    this.lastSpokenText = instruction;
    this.lastSpokenTime = now;

    this.synth.speak(utterance);
  }

  /**
   * Immediately halts all pending and active speech
   */
  public stop(): void {
    if (this.synth) {
      this.synth.cancel();
    }
  }
}
