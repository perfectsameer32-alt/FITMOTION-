/**
 * FITMOTION Automatic Repetition Counting Engine
 *
 * State-machine-based movement cycle detector using real-time biomechanical
 * joint angle kinematics from MediaPipe Pose landmarks.
 *
 * Characteristics:
 * - Deterministic finite state machine per exercise
 * - Hysteresis bands to prevent jitter oscillations
 * - Side locking during an active rep to eliminate random side-switching artifacts
 * - Minimum rep duration threshold to filter out camera noise spikes
 * - Continuous progress tracking (0% - 100%)
 * - 100% client-side execution
 */

import {
  BiomechanicsFrameResult,
  normalizeExerciseSlug,
} from './biomechanicsService';

// ── Movement Phases ───────────────────────────────────────────────────

export type MovementPhase =
  // Squat, Lunge & Pushup Phases
  | 'STANDING'
  | 'TOP'
  | 'DESCENDING'
  | 'BOTTOM'
  | 'ASCENDING'
  // Bicep Curl & Lateral Raise Phases
  | 'EXTENDED'
  | 'CURLING'
  | 'PEAK'
  | 'LOWERING'
  | 'REST'
  | 'RAISING'
  // Shoulder Press Phases
  | 'RACKED'
  | 'PRESSING'
  | 'OVERHEAD'
  // Jumping Jack Phases
  | 'CLOSED'
  | 'OPENING'
  | 'OPEN'
  | 'CLOSING'
  // Plank Phases
  | 'HOLDING'
  | 'PAUSED'
  // Initial / Idle
  | 'IDLE';

export interface RepCounterState {
  count: number;
  currentPhase: MovementPhase;
  previousPhase: MovementPhase;
  progressPercent: number; // 0 – 100
  lastRepTimestamp: number | null;
  lastRepDurationMs: number | null;
  activeSide: 'left' | 'right' | 'both';
  isRepInProgress: boolean;
  holdDurationMs: number;
  isHoldActive: boolean;
  message: string;
}

// ── Exercise Thresholds ───────────────────────────────────────────────

export const SQUAT_THRESHOLDS = {
  STANDING_ANGLE: 155,       // Knee angle >= 155° = standing upright
  DESCENDING_TRIGGER: 145,   // Knee angle < 145° = starts descending
  BOTTOM_DEPTH_MAX: 100,     // Knee angle <= 100° = valid squat depth
  ASCENDING_TRIGGER: 110,    // Knee angle > 110° on the way up
  MIN_REP_DURATION_MS: 700,  // Minimum rep time to prevent false positives
};

export const PUSHUP_THRESHOLDS = {
  TOP_LOCKOUT_ANGLE: 155,    // Elbow angle >= 155° = straight arms plank
  DESCENDING_TRIGGER: 145,   // Elbow angle < 145° = eccentric descent
  BOTTOM_DEPTH_MAX: 95,      // Elbow angle <= 95° = valid push-up depth
  ASCENDING_TRIGGER: 105,    // Elbow angle > 105° on the way up
  MIN_REP_DURATION_MS: 600,
};

export const BICEP_CURL_THRESHOLDS = {
  EXTENDED_ANGLE: 150,       // Elbow angle >= 150° = arm fully extended
  CURLING_TRIGGER: 135,      // Elbow angle < 135° = concentric curl begins
  PEAK_CONTRACTION_MAX: 60,  // Elbow angle <= 60° = valid peak contraction
  LOWERING_TRIGGER: 75,      // Elbow angle > 75° on eccentric release
  MIN_REP_DURATION_MS: 600,
};

export const LUNGE_THRESHOLDS = {
  STANDING_ANGLE: 152,
  DESCENDING_TRIGGER: 140,
  BOTTOM_DEPTH_MAX: 105,
  ASCENDING_TRIGGER: 115,
  MIN_REP_DURATION_MS: 700,
};

export const SHOULDER_PRESS_THRESHOLDS = {
  RACKED_SHOULDER_MAX: 95,
  RACKED_ELBOW_MAX: 115,
  PRESSING_SHOULDER_TRIGGER: 105,
  OVERHEAD_SHOULDER_MIN: 140,
  OVERHEAD_ELBOW_MIN: 150,
  LOWERING_SHOULDER_TRIGGER: 130,
  MIN_REP_DURATION_MS: 650,
};

export const LATERAL_RAISE_THRESHOLDS = {
  REST_ANGLE_MAX: 35,
  RAISING_TRIGGER: 42,
  PEAK_ANGLE_MIN: 75,
  LOWERING_TRIGGER: 65,
  MIN_REP_DURATION_MS: 600,
};

export const JUMPING_JACK_THRESHOLDS = {
  CLOSED_SHOULDER_MAX: 50,
  CLOSED_LEG_RATIO_MAX: 1.28,
  OPENING_SHOULDER_TRIGGER: 60,
  OPENING_LEG_RATIO_TRIGGER: 1.32,
  OPEN_SHOULDER_MIN: 120,
  OPEN_LEG_RATIO_MIN: 1.45,
  CLOSING_SHOULDER_TRIGGER: 105,
  CLOSING_LEG_RATIO_TRIGGER: 1.38,
  MIN_REP_DURATION_MS: 400,
};

export const PLANK_THRESHOLDS = {
  START_ALIGNMENT_MIN: 162,    // Straight shoulder-hip-ankle required to start/resume hold
  MAINTAIN_ALIGNMENT_MIN: 155, // Hysteresis floor before pausing due to sagging/piking
  TORSO_HORIZONTAL_MIN: 45,    // Degrees from vertical; rejects upright standing
  MAX_TICK_DELTA_MS: 500,      // Cap per-frame delta to prevent background-tab jumps
};

const MIN_REP_COOLDOWN_MS = 250;
const MAX_MISSING_ANGLE_FRAMES = 45;

// ── State Machine Rep Counter ─────────────────────────────────────────

export class ExerciseRepCounter {
  private exerciseSlug = 'squats';
  private count = 0;
  private currentPhase: MovementPhase = 'IDLE';
  private previousPhase: MovementPhase = 'IDLE';
  private progressPercent = 0;
  private repStartTime = 0;
  private lastRepTimestamp: number | null = null;
  private lastRepDurationMs: number | null = null;
  private lockedSide: 'left' | 'right' | 'both' = 'both';
  private isRepInProgress = false;
  private minAngleReached = 180;
  private holdDurationMs = 0;
  private isHoldActive = false;
  private lastPlankTickMs: number | null = null;
  private missingAngleFrames = 0;
  private message = 'Get into starting position';

  constructor(initialExerciseSlug = 'squats') {
    this.setExercise(initialExerciseSlug);
  }

  /**
   * Updates target exercise and resets internal state
   */
  public setExercise(slug: string): void {
    this.exerciseSlug = slug;
    this.reset();
  }

  /**
   * Resets the repetition counter and state machine
   */
  public reset(): void {
    this.count = 0;
    const norm = normalizeExerciseSlug(this.exerciseSlug);
    if (norm === 'squats' || norm === 'lunges') this.currentPhase = 'STANDING';
    else if (norm === 'pushups') this.currentPhase = 'TOP';
    else if (norm === 'bicep_curls') this.currentPhase = 'EXTENDED';
    else if (norm === 'shoulder_press') this.currentPhase = 'RACKED';
    else if (norm === 'lateral_raises') this.currentPhase = 'REST';
    else if (norm === 'jumping_jacks') this.currentPhase = 'CLOSED';
    else if (norm === 'plank') this.currentPhase = 'PAUSED';
    else this.currentPhase = 'IDLE';

    this.previousPhase = 'IDLE';
    this.progressPercent = 0;
    this.repStartTime = 0;
    this.lastRepTimestamp = null;
    this.lastRepDurationMs = null;
    this.lockedSide = 'both';
    this.isRepInProgress = false;
    this.minAngleReached = 180;
    this.holdDurationMs = 0;
    this.isHoldActive = false;
    this.lastPlankTickMs = null;
    this.missingAngleFrames = 0;
    this.message = norm === 'plank' ? 'Get into forearm plank position' : 'Ready to begin';
  }

  /**
   * Manually sets the rep count (e.g. user adjustment)
   */
  public setCount(newCount: number): void {
    this.count = Math.max(0, newCount);
  }

  /**
   * Returns current snapshot of rep counter telemetry
   */
  public getState(): RepCounterState {
    return {
      count: this.count,
      currentPhase: this.currentPhase,
      previousPhase: this.previousPhase,
      progressPercent: this.progressPercent,
      lastRepTimestamp: this.lastRepTimestamp,
      lastRepDurationMs: this.lastRepDurationMs,
      activeSide: this.lockedSide,
      isRepInProgress: this.isRepInProgress,
      holdDurationMs: this.holdDurationMs,
      isHoldActive: this.isHoldActive,
      message: this.message,
    };
  }

  /**
   * Selects which side to track (locks side while rep is in progress)
   */
  private resolveActiveAngle(
    leftAngle: number | null,
    rightAngle: number | null,
    preferredSide: 'left' | 'right' | 'both' | 'none',
  ): { angle: number | null; side: 'left' | 'right' | 'both' } {
    // If a rep is active, use the locked side to prevent jitter switches mid-rep
    if (this.isRepInProgress) {
      if (this.lockedSide === 'left' && leftAngle !== null) return { angle: leftAngle, side: 'left' };
      if (this.lockedSide === 'right' && rightAngle !== null) return { angle: rightAngle, side: 'right' };
      if (this.lockedSide === 'both') {
        if (leftAngle !== null && rightAngle !== null) return { angle: (leftAngle + rightAngle) / 2, side: 'both' };
        if (leftAngle !== null) return { angle: leftAngle, side: 'left' };
        if (rightAngle !== null) return { angle: rightAngle, side: 'right' };
      }
    }

    // When outside a rep, choose the best available side
    if (leftAngle !== null && rightAngle !== null) {
      if (preferredSide === 'left') return { angle: leftAngle, side: 'left' };
      if (preferredSide === 'right') return { angle: rightAngle, side: 'right' };
      return { angle: (leftAngle + rightAngle) / 2, side: 'both' };
    }
    if (leftAngle !== null) return { angle: leftAngle, side: 'left' };
    if (rightAngle !== null) return { angle: rightAngle, side: 'right' };

    return { angle: null, side: 'both' };
  }

  /**
   * Processes a new frame of biomechanical angles
   */
  public update(frame: BiomechanicsFrameResult | null): RepCounterState {
    const norm = normalizeExerciseSlug(this.exerciseSlug);

    if (!frame) {
      if (norm === 'plank') {
        this.pausePlank('Timer paused — no pose detected');
      } else {
        this.handleMissingAngle(this.getRestingPhase(norm), 'Waiting for pose visibility…');
      }
      return this.getState();
    }

    const now = frame.timestamp || performance.now();

    if (norm === 'squats') {
      this.updateSquat(frame, now);
    } else if (norm === 'pushups') {
      this.updatePushup(frame, now);
    } else if (norm === 'bicep_curls') {
      this.updateBicepCurl(frame, now);
    } else if (norm === 'lunges') {
      this.updateLunge(frame, now);
    } else if (norm === 'shoulder_press') {
      this.updateShoulderPress(frame, now);
    } else if (norm === 'lateral_raises') {
      this.updateLateralRaise(frame, now);
    } else if (norm === 'jumping_jacks') {
      this.updateJumpingJack(frame, now);
    } else if (norm === 'plank') {
      this.updatePlank(frame, now);
    }

    return this.getState();
  }

  private getRestingPhase(norm: string): MovementPhase {
    if (norm === 'squats' || norm === 'lunges') return 'STANDING';
    if (norm === 'pushups') return 'TOP';
    if (norm === 'bicep_curls') return 'EXTENDED';
    if (norm === 'shoulder_press') return 'RACKED';
    if (norm === 'lateral_raises') return 'REST';
    if (norm === 'jumping_jacks') return 'CLOSED';
    if (norm === 'plank') return 'PAUSED';
    return 'IDLE';
  }

  private isInCooldown(now: number): boolean {
    return this.lastRepTimestamp !== null && (now - this.lastRepTimestamp) < MIN_REP_COOLDOWN_MS;
  }

  private handleMissingAngle(restingPhase: MovementPhase, waitingMessage: string): void {
    this.missingAngleFrames += 1;
    this.message = waitingMessage;
    // Brief occlusion preserves active rep; prolonged loss resets stale rep state
    if (this.isRepInProgress && this.missingAngleFrames >= MAX_MISSING_ANGLE_FRAMES) {
      this.transitionTo(restingPhase);
      this.isRepInProgress = false;
      this.progressPercent = 0;
      this.lockedSide = 'both';
      this.minAngleReached = 180;
    }
  }

  private finalizeRepCycle(
    now: number,
    minDurationMs: number,
    restingPhase: MovementPhase,
    successMessage: (count: number, durationSec: string) => string,
  ): void {
    const duration = now - this.repStartTime;
    if (duration >= minDurationMs) {
      this.count += 1;
      this.lastRepTimestamp = now;
      this.lastRepDurationMs = duration;
      this.progressPercent = 100;
      this.message = successMessage(this.count, (duration / 1000).toFixed(1));
    } else {
      this.progressPercent = 0;
      this.message = 'Rep too fast — maintain controlled tempo.';
    }

    this.transitionTo(restingPhase);
    this.isRepInProgress = false;
  }

  // ── SQUAT STATE MACHINE ─────────────────────────────────────────────
  private updateSquat(frame: BiomechanicsFrameResult, now: number): void {
    const { angle, side } = this.resolveActiveAngle(
      frame.smoothed.leftKnee,
      frame.smoothed.rightKnee,
      frame.visibility.primarySide,
    );

    if (angle === null) {
      this.handleMissingAngle('STANDING', 'Waiting for knee visibility…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = SQUAT_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'STANDING': {
        this.isRepInProgress = false;
        this.progressPercent = 0;

        if (angle >= T.STANDING_ANGLE) {
          this.message = 'Upright standing position. Ready to descend.';
        } else if (angle < T.DESCENDING_TRIGGER && !this.isInCooldown(now)) {
          // Transition: STANDING -> DESCENDING
          this.transitionTo('DESCENDING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.minAngleReached = angle;
          this.message = 'Descending… Hit 100° or lower for full depth';
        }
        break;
      }

      case 'DESCENDING': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);

        // Calculate eccentric progress: 0% at 155°, 50% at 100°
        const progressSpan = Math.max(1, T.STANDING_ANGLE - T.BOTTOM_DEPTH_MAX);
        const currentProgress = Math.max(0, Math.min(1, (T.STANDING_ANGLE - angle) / progressSpan));
        this.progressPercent = Math.round(currentProgress * 50);

        if (angle <= T.BOTTOM_DEPTH_MAX) {
          // Transition: DESCENDING -> BOTTOM
          this.transitionTo('BOTTOM');
          this.message = 'Valid squat depth reached! Drive upward.';
        } else if (angle >= T.STANDING_ANGLE && this.minAngleReached > T.BOTTOM_DEPTH_MAX) {
          // Abort: stood back up without reaching bottom depth
          this.transitionTo('STANDING');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Shallow descent. Squat deeper to complete a rep.';
        }
        break;
      }

      case 'BOTTOM': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);
        this.progressPercent = 50;

        if (angle > T.ASCENDING_TRIGGER) {
          // Transition: BOTTOM -> ASCENDING
          this.transitionTo('ASCENDING');
          this.message = 'Ascending… Stand tall to complete rep.';
        }
        break;
      }

      case 'ASCENDING': {
        // Calculate concentric progress: 50% at 100°, 100% at 155°
        const progressSpan = Math.max(1, T.STANDING_ANGLE - T.BOTTOM_DEPTH_MAX);
        const currentProgress = Math.max(0, Math.min(1, (angle - T.BOTTOM_DEPTH_MAX) / progressSpan));
        this.progressPercent = Math.round(50 + (currentProgress * 50));

        if (angle >= T.STANDING_ANGLE) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'STANDING', (c, s) => `Rep ${c} complete! (${s}s)`);
        } else if (angle <= T.BOTTOM_DEPTH_MAX) {
          // Re-dip: dipped back into bottom without finishing
          this.transitionTo('BOTTOM');
        }
        break;
      }

      default:
        this.transitionTo('STANDING');
        break;
    }
  }

  // ── PUSH-UP STATE MACHINE ───────────────────────────────────────────
  private updatePushup(frame: BiomechanicsFrameResult, now: number): void {
    const { angle, side } = this.resolveActiveAngle(
      frame.smoothed.leftElbow,
      frame.smoothed.rightElbow,
      frame.visibility.primarySide,
    );

    if (angle === null) {
      this.handleMissingAngle('TOP', 'Waiting for elbow visibility…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = PUSHUP_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'TOP': {
        this.isRepInProgress = false;
        this.progressPercent = 0;

        if (angle >= T.TOP_LOCKOUT_ANGLE) {
          this.message = 'Plank top position. Begin descent.';
        } else if (angle < T.DESCENDING_TRIGGER && !this.isInCooldown(now)) {
          // Transition: TOP -> DESCENDING
          this.transitionTo('DESCENDING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.minAngleReached = angle;
          this.message = 'Lowering body… Reach 90° elbow depth';
        }
        break;
      }

      case 'DESCENDING': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);

        // Progress 0% -> 50%
        const span = Math.max(1, T.TOP_LOCKOUT_ANGLE - T.BOTTOM_DEPTH_MAX);
        const p = Math.max(0, Math.min(1, (T.TOP_LOCKOUT_ANGLE - angle) / span));
        this.progressPercent = Math.round(p * 50);

        if (angle <= T.BOTTOM_DEPTH_MAX) {
          this.transitionTo('BOTTOM');
          this.message = 'Full depth achieved! Push back up.';
        } else if (angle >= T.TOP_LOCKOUT_ANGLE && this.minAngleReached > T.BOTTOM_DEPTH_MAX) {
          this.transitionTo('TOP');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Incomplete rep. Lower down to 90° elbows.';
        }
        break;
      }

      case 'BOTTOM': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);
        this.progressPercent = 50;

        if (angle > T.ASCENDING_TRIGGER) {
          this.transitionTo('ASCENDING');
          this.message = 'Pushing up… Lock out arms to complete.';
        }
        break;
      }

      case 'ASCENDING': {
        // Progress 50% -> 100%
        const span = Math.max(1, T.TOP_LOCKOUT_ANGLE - T.BOTTOM_DEPTH_MAX);
        const p = Math.max(0, Math.min(1, (angle - T.BOTTOM_DEPTH_MAX) / span));
        this.progressPercent = Math.round(50 + (p * 50));

        if (angle >= T.TOP_LOCKOUT_ANGLE) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'TOP', (c, s) => `Push-up ${c} complete! (${s}s)`);
        } else if (angle <= T.BOTTOM_DEPTH_MAX) {
          this.transitionTo('BOTTOM');
        }
        break;
      }

      default:
        this.transitionTo('TOP');
        break;
    }
  }

  // ── BICEP CURL STATE MACHINE ────────────────────────────────────────
  private updateBicepCurl(frame: BiomechanicsFrameResult, now: number): void {
    const { angle, side } = this.resolveActiveAngle(
      frame.smoothed.leftElbow,
      frame.smoothed.rightElbow,
      frame.visibility.primarySide,
    );

    if (angle === null) {
      this.handleMissingAngle('EXTENDED', 'Waiting for arm tracking…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = BICEP_CURL_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'EXTENDED': {
        this.isRepInProgress = false;
        this.progressPercent = 0;

        if (angle >= T.EXTENDED_ANGLE) {
          this.message = 'Arm extended. Begin curl.';
        } else if (angle < T.CURLING_TRIGGER && !this.isInCooldown(now)) {
          // Transition: EXTENDED -> CURLING
          this.transitionTo('CURLING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.minAngleReached = angle;
          this.message = 'Curling upward… Flex past 60°';
        }
        break;
      }

      case 'CURLING': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);

        // Progress 0% -> 50%
        const span = Math.max(1, T.EXTENDED_ANGLE - T.PEAK_CONTRACTION_MAX);
        const p = Math.max(0, Math.min(1, (T.EXTENDED_ANGLE - angle) / span));
        this.progressPercent = Math.round(p * 50);

        if (angle <= T.PEAK_CONTRACTION_MAX) {
          this.transitionTo('PEAK');
          this.message = 'Peak contraction! Lower weight under control.';
        } else if (angle >= T.EXTENDED_ANGLE && this.minAngleReached > T.PEAK_CONTRACTION_MAX) {
          this.transitionTo('EXTENDED');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Incomplete curl. Squeeze to full contraction.';
        }
        break;
      }

      case 'PEAK': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);
        this.progressPercent = 50;

        if (angle > T.LOWERING_TRIGGER) {
          this.transitionTo('LOWERING');
          this.message = 'Lowering weight… Extend elbow fully.';
        }
        break;
      }

      case 'LOWERING': {
        // Progress 50% -> 100%
        const span = Math.max(1, T.EXTENDED_ANGLE - T.PEAK_CONTRACTION_MAX);
        const p = Math.max(0, Math.min(1, (angle - T.PEAK_CONTRACTION_MAX) / span));
        this.progressPercent = Math.round(50 + (p * 50));

        if (angle >= T.EXTENDED_ANGLE) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'EXTENDED', (c, s) => `Curl rep ${c} complete! (${s}s)`);
        } else if (angle <= T.PEAK_CONTRACTION_MAX) {
          this.transitionTo('PEAK');
        }
        break;
      }

      default:
        this.transitionTo('EXTENDED');
        break;
    }
  }

  // ── LUNGE STATE MACHINE ─────────────────────────────────────────────
  private updateLunge(frame: BiomechanicsFrameResult, now: number): void {
    const lk = frame.smoothed.leftKnee;
    const rk = frame.smoothed.rightKnee;

    // Lock lead leg (whichever knee flexes deeper) during active rep
    let leadSide: 'left' | 'right' = 'left';
    let angle: number | null = null;
    if (this.isRepInProgress && (this.lockedSide === 'left' || this.lockedSide === 'right')) {
      leadSide = this.lockedSide;
      angle = leadSide === 'left' ? lk : rk;
    } else if (lk !== null && rk !== null) {
      leadSide = lk <= rk ? 'left' : 'right';
      angle = Math.min(lk, rk);
    } else if (lk !== null) {
      leadSide = 'left';
      angle = lk;
    } else if (rk !== null) {
      leadSide = 'right';
      angle = rk;
    }

    if (angle === null) {
      this.handleMissingAngle('STANDING', 'Waiting for knee visibility…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = LUNGE_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'STANDING': {
        this.isRepInProgress = false;
        this.progressPercent = 0;
        if (angle >= T.STANDING_ANGLE) {
          this.message = 'Standing ready. Step into lunge.';
        } else if (angle < T.DESCENDING_TRIGGER && !this.isInCooldown(now)) {
          this.transitionTo('DESCENDING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = leadSide;
          this.minAngleReached = angle;
          this.message = `Lowering (${leadSide} lead)…`;
        }
        break;
      }
      case 'DESCENDING': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);
        const span = Math.max(1, T.STANDING_ANGLE - T.BOTTOM_DEPTH_MAX);
        this.progressPercent = Math.round(
          Math.max(0, Math.min(1, (T.STANDING_ANGLE - angle) / span)) * 50
        );

        if (angle <= T.BOTTOM_DEPTH_MAX) {
          this.transitionTo('BOTTOM');
          this.progressPercent = 50;
          this.message = 'Good lunge depth! Drive back up.';
        } else if (angle >= T.STANDING_ANGLE) {
          this.transitionTo('STANDING');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Lower deeper (≤105° knee) for a full lunge.';
        }
        break;
      }
      case 'BOTTOM': {
        this.minAngleReached = Math.min(this.minAngleReached, angle);
        this.progressPercent = 50;
        if (angle > T.ASCENDING_TRIGGER) {
          this.transitionTo('ASCENDING');
          this.message = 'Driving back to standing…';
        }
        break;
      }
      case 'ASCENDING': {
        const span = Math.max(1, T.STANDING_ANGLE - T.BOTTOM_DEPTH_MAX);
        const p = Math.max(0, Math.min(1, (angle - T.BOTTOM_DEPTH_MAX) / span));
        this.progressPercent = Math.round(50 + p * 50);

        if (angle >= T.STANDING_ANGLE) {
          if (this.minAngleReached <= T.BOTTOM_DEPTH_MAX) {
            this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'STANDING', (c, s) => `Lunge rep ${c} complete! (${s}s)`);
          } else {
            this.transitionTo('STANDING');
            this.isRepInProgress = false;
            this.progressPercent = 0;
          }
        } else if (angle <= T.BOTTOM_DEPTH_MAX) {
          this.transitionTo('BOTTOM');
        }
        break;
      }
      default:
        this.transitionTo('STANDING');
        break;
    }
  }

  // ── SHOULDER PRESS STATE MACHINE ────────────────────────────────────
  private updateShoulderPress(frame: BiomechanicsFrameResult, now: number): void {
    const { angle: shoulderAngle, side } = this.resolveActiveAngle(
      frame.smoothed.leftShoulder,
      frame.smoothed.rightShoulder,
      frame.visibility.primarySide
    );
    const { angle: elbowAngle } = this.resolveActiveAngle(
      frame.smoothed.leftElbow,
      frame.smoothed.rightElbow,
      frame.visibility.primarySide
    );

    if (shoulderAngle === null || elbowAngle === null) {
      this.handleMissingAngle('RACKED', 'Waiting for shoulder and elbow visibility…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = SHOULDER_PRESS_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'RACKED': {
        this.isRepInProgress = false;
        this.progressPercent = 0;
        if (shoulderAngle <= T.RACKED_SHOULDER_MAX) {
          this.message = 'Racked at shoulders. Ready to press overhead.';
        } else if (shoulderAngle > T.PRESSING_SHOULDER_TRIGGER && !this.isInCooldown(now)) {
          this.transitionTo('PRESSING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.message = 'Pressing overhead…';
        }
        break;
      }
      case 'PRESSING': {
        const span = Math.max(1, T.OVERHEAD_SHOULDER_MIN - T.RACKED_SHOULDER_MAX);
        this.progressPercent = Math.round(
          Math.max(0, Math.min(1, (shoulderAngle - T.RACKED_SHOULDER_MAX) / span)) * 50
        );

        if (shoulderAngle >= T.OVERHEAD_SHOULDER_MIN && elbowAngle >= T.OVERHEAD_ELBOW_MIN) {
          this.transitionTo('OVERHEAD');
          this.progressPercent = 50;
          this.message = 'Full overhead lockout! Lower with control.';
        } else if (shoulderAngle <= T.RACKED_SHOULDER_MAX) {
          this.transitionTo('RACKED');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Press all the way overhead to complete rep.';
        }
        break;
      }
      case 'OVERHEAD': {
        this.progressPercent = 50;
        if (shoulderAngle < T.LOWERING_SHOULDER_TRIGGER) {
          this.transitionTo('LOWERING');
          this.message = 'Lowering back to shoulder rack…';
        }
        break;
      }
      case 'LOWERING': {
        const span = Math.max(1, T.OVERHEAD_SHOULDER_MIN - T.RACKED_SHOULDER_MAX);
        const p = Math.max(0, Math.min(1, (T.OVERHEAD_SHOULDER_MIN - shoulderAngle) / span));
        this.progressPercent = Math.round(50 + p * 50);

        if (shoulderAngle <= T.RACKED_SHOULDER_MAX) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'RACKED', (c, s) => `Press rep ${c} complete! (${s}s)`);
        } else if (shoulderAngle >= T.OVERHEAD_SHOULDER_MIN && elbowAngle >= T.OVERHEAD_ELBOW_MIN) {
          this.transitionTo('OVERHEAD');
        }
        break;
      }
      default:
        this.transitionTo('RACKED');
        break;
    }
  }

  // ── LATERAL RAISE STATE MACHINE ─────────────────────────────────────
  private updateLateralRaise(frame: BiomechanicsFrameResult, now: number): void {
    const { angle, side } = this.resolveActiveAngle(
      frame.smoothed.leftShoulder,
      frame.smoothed.rightShoulder,
      frame.visibility.primarySide
    );

    if (angle === null) {
      this.handleMissingAngle('REST', 'Waiting for shoulder & arm visibility…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = LATERAL_RAISE_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'REST': {
        this.isRepInProgress = false;
        this.progressPercent = 0;
        if (angle <= T.REST_ANGLE_MAX) {
          this.message = 'Arms at sides. Raise smoothly to shoulder height.';
        } else if (angle > T.RAISING_TRIGGER && !this.isInCooldown(now)) {
          this.transitionTo('RAISING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.message = 'Raising arms laterally…';
        }
        break;
      }
      case 'RAISING': {
        const span = Math.max(1, T.PEAK_ANGLE_MIN - T.REST_ANGLE_MAX);
        this.progressPercent = Math.round(
          Math.max(0, Math.min(1, (angle - T.REST_ANGLE_MAX) / span)) * 50
        );

        if (angle >= T.PEAK_ANGLE_MIN) {
          this.transitionTo('PEAK');
          this.progressPercent = 50;
          this.message = 'Peak lateral height! Lower slowly.';
        } else if (angle <= T.REST_ANGLE_MAX) {
          this.transitionTo('REST');
          this.isRepInProgress = false;
          this.progressPercent = 0;
          this.message = 'Raise arms to shoulder level (~75–90°) for a full rep.';
        }
        break;
      }
      case 'PEAK': {
        this.progressPercent = 50;
        if (angle < T.LOWERING_TRIGGER) {
          this.transitionTo('LOWERING');
          this.message = 'Controlling eccentric descent…';
        }
        break;
      }
      case 'LOWERING': {
        const span = Math.max(1, T.PEAK_ANGLE_MIN - T.REST_ANGLE_MAX);
        const p = Math.max(0, Math.min(1, (T.PEAK_ANGLE_MIN - angle) / span));
        this.progressPercent = Math.round(50 + p * 50);

        if (angle <= T.REST_ANGLE_MAX) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'REST', (c, s) => `Lateral raise rep ${c} complete! (${s}s)`);
        } else if (angle >= T.PEAK_ANGLE_MIN) {
          this.transitionTo('PEAK');
        }
        break;
      }
      default:
        this.transitionTo('REST');
        break;
    }
  }

  // ── JUMPING JACK STATE MACHINE ──────────────────────────────────────
  private updateJumpingJack(frame: BiomechanicsFrameResult, now: number): void {
    const { angle: shoulderAngle, side } = this.resolveActiveAngle(
      frame.smoothed.leftShoulder,
      frame.smoothed.rightShoulder,
      frame.visibility.primarySide
    );
    const legRatio = frame.exercise.legSeparationRatio ?? null;

    if (shoulderAngle === null || legRatio === null) {
      this.handleMissingAngle('CLOSED', 'Step back so full arms and ankles are visible…');
      return;
    }
    this.missingAngleFrames = 0;

    const T = JUMPING_JACK_THRESHOLDS;

    switch (this.currentPhase) {
      case 'IDLE':
      case 'CLOSED': {
        this.isRepInProgress = false;
        this.progressPercent = 0;
        if (shoulderAngle <= T.CLOSED_SHOULDER_MAX && legRatio <= T.CLOSED_LEG_RATIO_MAX) {
          this.message = 'Starting stance ready. Jump open!';
        } else if (
          (shoulderAngle > T.OPENING_SHOULDER_TRIGGER ||
            legRatio > T.OPENING_LEG_RATIO_TRIGGER) &&
          !this.isInCooldown(now)
        ) {
          this.transitionTo('OPENING');
          this.isRepInProgress = true;
          this.repStartTime = now;
          this.lockedSide = side;
          this.message = 'Opening arms and legs…';
        }
        break;
      }
      case 'OPENING': {
        const span = Math.max(1, T.OPEN_SHOULDER_MIN - T.CLOSED_SHOULDER_MAX);
        this.progressPercent = Math.round(
          Math.max(0, Math.min(1, (shoulderAngle - T.CLOSED_SHOULDER_MAX) / span)) * 50
        );

        if (shoulderAngle >= T.OPEN_SHOULDER_MIN && legRatio >= T.OPEN_LEG_RATIO_MIN) {
          this.transitionTo('OPEN');
          this.progressPercent = 50;
          this.message = 'Full open extension! Return to closed.';
        } else if (
          shoulderAngle <= T.CLOSED_SHOULDER_MAX &&
          legRatio <= T.CLOSED_LEG_RATIO_MAX
        ) {
          this.transitionTo('CLOSED');
          this.isRepInProgress = false;
          this.progressPercent = 0;
        }
        break;
      }
      case 'OPEN': {
        this.progressPercent = 50;
        if (
          shoulderAngle < T.CLOSING_SHOULDER_TRIGGER ||
          legRatio < T.CLOSING_LEG_RATIO_TRIGGER
        ) {
          this.transitionTo('CLOSING');
          this.message = 'Returning to closed stance…';
        }
        break;
      }
      case 'CLOSING': {
        const span = Math.max(1, T.OPEN_SHOULDER_MIN - T.CLOSED_SHOULDER_MAX);
        const p = Math.max(0, Math.min(1, (T.OPEN_SHOULDER_MIN - shoulderAngle) / span));
        this.progressPercent = Math.round(50 + p * 50);

        if (shoulderAngle <= T.CLOSED_SHOULDER_MAX && legRatio <= T.CLOSED_LEG_RATIO_MAX) {
          this.finalizeRepCycle(now, T.MIN_REP_DURATION_MS, 'CLOSED', (c) => `Jumping jack ${c} complete!`);
        } else if (shoulderAngle >= T.OPEN_SHOULDER_MIN && legRatio >= T.OPEN_LEG_RATIO_MIN) {
          this.transitionTo('OPEN');
        }
        break;
      }
      default:
        this.transitionTo('CLOSED');
        break;
    }
  }

  // ── PLANK HOLD TIMER (NO REP COUNTING) ──────────────────────────────
  private pausePlank(reason: string): void {
    this.lastPlankTickMs = null;
    this.isHoldActive = false;
    this.isRepInProgress = false;
    this.transitionTo('PAUSED');
    this.message = reason;
  }

  private updatePlank(frame: BiomechanicsFrameResult, now: number): void {
    const alignment = frame.smoothed.bodyAlignment;
    const torso = frame.smoothed.torsoInclination;

    if (alignment === null || torso === null) {
      this.pausePlank('Timer paused — position full body horizontally in view');
      return;
    }

    if (torso < PLANK_THRESHOLDS.TORSO_HORIZONTAL_MIN) {
      this.pausePlank('Timer paused — assume horizontal forearm plank');
      return;
    }

    const requiredAlignment = this.isHoldActive
      ? PLANK_THRESHOLDS.MAINTAIN_ALIGNMENT_MIN
      : PLANK_THRESHOLDS.START_ALIGNMENT_MIN;

    if (alignment >= requiredAlignment) {
      if (this.lastPlankTickMs !== null) {
        const delta = Math.max(0, Math.min(PLANK_THRESHOLDS.MAX_TICK_DELTA_MS, now - this.lastPlankTickMs));
        this.holdDurationMs += delta;
      }
      this.lastPlankTickMs = now;
      this.isHoldActive = true;
      this.isRepInProgress = true;
      this.transitionTo('HOLDING');
      const sec = Math.floor(this.holdDurationMs / 1000);
      this.progressPercent = Math.min(100, Math.round((sec / 60) * 100));
      this.message = `Plank hold active: ${sec}s · Keep hips aligned`;
    } else {
      this.pausePlank('Timer paused — align hips and core in a straight line');
    }
  }

  private transitionTo(phase: MovementPhase): void {
    if (this.currentPhase !== phase) {
      this.previousPhase = this.currentPhase;
      this.currentPhase = phase;
    }
  }
}
