/**
 * FITMOTION AI Form Analysis & Correction Engine
 *
 * Real-time exercise technique evaluation using actual MediaPipe landmarks
 * and calculated joint angle biomechanics.
 *
 * Evaluates:
 * - Squats: Depth, inward knee collapse (valgus), excessive forward torso lean
 * - Push-ups: Body alignment (sagging / piked), elbow flare, depth
 * - Bicep Curls: Elbow drift, torso swinging / momentum, range of motion
 *
 * Provides:
 * - Deterministic, weighted form scoring (0 - 100)
 * - Temporal persistence filtering to prevent single-frame noise flicker
 * - Concise, actionable corrective coaching instructions
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  BiomechanicsFrameResult,
  POSE_LANDMARK_INDEX,
  SupportedExerciseType,
  isValidLandmark,
  normalizeExerciseSlug,
} from './biomechanicsService';
import { FORM_ANALYSIS_CONFIG, FormThresholds } from '../config/formAnalysisConfig';

// ── Public Types ──────────────────────────────────────────────────────

export type FormStatus = 'GOOD' | 'NEEDS_CORRECTION' | 'INSUFFICIENT_VISIBILITY';
export type IssueSeverity = 'low' | 'medium' | 'high';

export interface FormIssue {
  id: string;
  name: string;
  severity: IssueSeverity;
  instruction: string;
  measuredValue?: string;
  targetValue?: string;
}

export interface FormAnalysisResult {
  status: FormStatus;
  formScore: number | null; // 0 - 100, null if insufficient visibility
  scoreConfidence: number;  // 0 - 100%
  issues: FormIssue[];
  primaryInstruction: string;
  exercise: SupportedExerciseType;
  timestamp: number;
}

// ── Temporal Persistence Filter ───────────────────────────────────────

/**
 * Tracks consecutive frames of detected deviations before confirming an issue.
 * Rejects isolated frame noise and sensor glitches.
 */
export class FormIssuePersistenceTracker {
  private issueCounts = new Map<string, number>();
  private readonly requiredFrames: number;

  constructor(requiredFrames = FORM_ANALYSIS_CONFIG.persistenceFrameCount) {
    this.requiredFrames = Math.max(1, requiredFrames);
  }

  public filter(rawIssues: FormIssue[]): FormIssue[] {
    const rawIds = new Set(rawIssues.map(i => i.id));

    // Increment seen issues
    for (const issue of rawIssues) {
      const current = (this.issueCounts.get(issue.id) || 0) + 1;
      this.issueCounts.set(issue.id, current);
    }

    // Decrement unseen issues
    for (const [id, count] of this.issueCounts.entries()) {
      if (!rawIds.has(id)) {
        if (count <= 1) {
          this.issueCounts.delete(id);
        } else {
          this.issueCounts.set(id, count - 1);
        }
      }
    }

    // Only return issues that have persisted for >= requiredFrames
    return rawIssues.filter(issue => {
      const count = this.issueCounts.get(issue.id) || 0;
      return count >= this.requiredFrames;
    });
  }

  public reset(): void {
    this.issueCounts.clear();
  }
}

// ── Exercise Form Analyzers ───────────────────────────────────────────

/**
 * Evaluates Squat Form: Depth, Knee Alignment (Valgus), and Torso Inclination
 */
export function analyzeSquatForm(
  landmarks: NormalizedLandmark[] | null | undefined,
  frame: BiomechanicsFrameResult,
  config: FormThresholds = FORM_ANALYSIS_CONFIG,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];

  // Check critical landmarks visibility
  const hasKnee = frame.smoothed.leftKnee !== null || frame.smoothed.rightKnee !== null;
  const hasHip = frame.smoothed.leftHip !== null || frame.smoothed.rightHip !== null;

  if (!hasKnee || !hasHip || !landmarks || landmarks.length < 33) {
    return {
      status: 'INSUFFICIENT_VISIBILITY',
      issues: [],
      confidence: 0,
    };
  }

  const activeKneeAngle = frame.smoothed.leftKnee ?? frame.smoothed.rightKnee;
  const torsoAngle = frame.smoothed.torsoInclination;

  // 1. Torso Inclination Check
  if (torsoAngle !== null && torsoAngle !== undefined) {
    if (torsoAngle > config.squats.torsoInclineMaxSevere) {
      issues.push({
        id: 'squat_excessive_torso_lean',
        name: 'Excessive Forward Torso Lean',
        severity: 'high',
        instruction: 'Maintain a more stable, upright torso position.',
        measuredValue: `${torsoAngle}°`,
        targetValue: `<${config.squats.torsoInclineMaxWarning}°`,
      });
    } else if (torsoAngle > config.squats.torsoInclineMaxWarning) {
      issues.push({
        id: 'squat_moderate_torso_lean',
        name: 'Forward Torso Lean',
        severity: 'medium',
        instruction: 'Brace your core and keep your chest tall.',
        measuredValue: `${torsoAngle}°`,
        targetValue: `<${config.squats.torsoInclineMaxWarning}°`,
      });
    }
  }

  // 2. Inward Knee Collapse (Dynamic Knee Valgus) Check
  // Compares lateral distance between knees against hips and ankles
  const lKnee = landmarks[POSE_LANDMARK_INDEX.LEFT_KNEE];
  const rKnee = landmarks[POSE_LANDMARK_INDEX.RIGHT_KNEE];
  const lAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];
  const rAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];

  if (isValidLandmark(lKnee) && isValidLandmark(rKnee) &&
      isValidLandmark(lAnkle) && isValidLandmark(rAnkle)) {
    const kneeWidth = Math.abs(lKnee.x - rKnee.x);
    const ankleWidth = Math.abs(lAnkle.x - rAnkle.x);

    // If knee width pinches inward significantly narrower than ankle stance during descent/bottom
    if (ankleWidth > 0.12 && (activeKneeAngle !== null && activeKneeAngle < 130)) {
      const ratio = kneeWidth / ankleWidth;
      if (ratio < config.squats.valgusKneeHipRatioMin) {
        issues.push({
          id: 'squat_knee_valgus',
          name: 'Inward Knee Collapse',
          severity: 'high',
          instruction: 'Keep your knees aligned with your toes; push knees outward.',
          measuredValue: `Knee/Ankle ratio: ${ratio.toFixed(2)}`,
          targetValue: `Ratio ≥ ${config.squats.valgusKneeHipRatioMin}`,
        });
      }
    }
  }

  // 3. Squat Depth Evaluation
  // Evaluated during the bottom/quarter phase of the movement
  if (frame.exercise.squatDepthStage === 'quarter' && activeKneeAngle !== null && activeKneeAngle > config.squats.depthShallowKneeMin) {
    issues.push({
      id: 'squat_shallow_depth',
      name: 'Shallow Squat Depth',
      severity: 'medium',
      instruction: 'Try lowering a little further into parallel depth.',
      measuredValue: `${activeKneeAngle}°`,
      targetValue: `≤${config.squats.depthParallelKneeMax}°`,
    });
  }

  const confidence = frame.visibility.bothSidesVisible ? 95 : 75;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

/**
 * Evaluates Push-up Form: Body Alignment (Spine Sagging/Piking), Elbow Flare, Depth
 */
export function analyzePushupForm(
  landmarks: NormalizedLandmark[] | null | undefined,
  frame: BiomechanicsFrameResult,
  config: FormThresholds = FORM_ANALYSIS_CONFIG,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];

  const hasElbow = frame.smoothed.leftElbow !== null || frame.smoothed.rightElbow !== null;
  const hasAlignment = frame.smoothed.bodyAlignment !== null;

  if (!hasElbow || !hasAlignment || !landmarks || landmarks.length < 33) {
    return {
      status: 'INSUFFICIENT_VISIBILITY',
      issues: [],
      confidence: 0,
    };
  }

  const alignmentAngle = frame.smoothed.bodyAlignment;
  const alignmentCondition = frame.exercise.pushupAlignmentState;
  const activeElbow = frame.smoothed.leftElbow ?? frame.smoothed.rightElbow;
  const activeShoulder = frame.smoothed.leftShoulder ?? frame.smoothed.rightShoulder;

  // 1. Body Alignment (Spinal Sagging / Piking)
  if (alignmentCondition === 'sagging' || (alignmentAngle !== null && alignmentAngle < config.pushups.bodySaggingAngleMax)) {
    issues.push({
      id: 'pushup_hip_sagging',
      name: 'Hip & Core Sagging',
      severity: 'high',
      instruction: 'Keep your hips aligned with your shoulders. Brace your core.',
      measuredValue: `${alignmentAngle ?? '--'}°`,
      targetValue: `≥${config.pushups.bodyAlignmentPlankMin}°`,
    });
  } else if (alignmentCondition === 'piked') {
    issues.push({
      id: 'pushup_hip_piked',
      name: 'Excessive Hip Elevation',
      severity: 'medium',
      instruction: 'Lower your hips to maintain a straight plank line.',
      measuredValue: `${alignmentAngle ?? '--'}°`,
      targetValue: `Straight plank (~180°)`,
    });
  }

  // 2. Excessive Elbow Flare (Shoulder Joint Impingement Risk)
  if (activeShoulder !== null && activeShoulder !== undefined) {
    if (activeShoulder > config.pushups.elbowFlareOptimalMax) {
      issues.push({
        id: 'pushup_elbow_flare',
        name: 'Excessive Elbow Flare',
        severity: 'medium',
        instruction: 'Keep your elbows closer to your torso (around 45° to 60°).',
        measuredValue: `${activeShoulder}°`,
        targetValue: `${config.pushups.elbowFlareOptimalMin}°–${config.pushups.elbowFlareOptimalMax}°`,
      });
    }
  }

  // 3. Push-up Depth Range
  if (frame.exercise.pushupDepthStage === 'descending' && activeElbow !== null && activeElbow > config.pushups.elbowDepthShallowMin) {
    issues.push({
      id: 'pushup_shallow_depth',
      name: 'Incomplete Push-up Depth',
      severity: 'medium',
      instruction: 'Complete the push-up movement by lowering to 90° elbows.',
      measuredValue: `${activeElbow}°`,
      targetValue: `≤${config.pushups.elbowDepthMax}°`,
    });
  }

  const confidence = frame.visibility.leftSideVisible || frame.visibility.rightSideVisible ? 90 : 65;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

/**
 * Evaluates Bicep Curl Form: Elbow Stability (Drift), Torso Momentum (Swing), Range of Motion
 */
export function analyzeBicepCurlForm(
  landmarks: NormalizedLandmark[] | null | undefined,
  frame: BiomechanicsFrameResult,
  config: FormThresholds = FORM_ANALYSIS_CONFIG,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];

  const hasElbow = frame.smoothed.leftElbow !== null || frame.smoothed.rightElbow !== null;
  const hasShoulder = frame.smoothed.leftShoulder !== null || frame.smoothed.rightShoulder !== null;

  if (!hasElbow || !hasShoulder || !landmarks || landmarks.length < 33) {
    return {
      status: 'INSUFFICIENT_VISIBILITY',
      issues: [],
      confidence: 0,
    };
  }

  const activeShoulder = frame.smoothed.leftShoulder ?? frame.smoothed.rightShoulder;
  const torsoAngle = frame.smoothed.torsoInclination;
  const activeElbow = frame.smoothed.leftElbow ?? frame.smoothed.rightElbow;

  // 1. Torso Momentum / Swinging (Cheat Reps)
  if (frame.exercise.torsoStability === 'excessive_lean' || (torsoAngle !== null && torsoAngle > config.bicepCurls.torsoSwingAngleMax)) {
    issues.push({
      id: 'curl_torso_swing',
      name: 'Torso Momentum / Swinging',
      severity: 'high',
      instruction: 'Avoid swinging your torso; keep your body stable and upright.',
      measuredValue: `${torsoAngle ?? '--'}°`,
      targetValue: `<${config.bicepCurls.torsoSwingAngleMax}° lean`,
    });
  }

  // 2. Elbow Drift / Flare relative to Ribs
  if (activeShoulder !== null && activeShoulder > config.bicepCurls.elbowDriftAngleMax) {
    issues.push({
      id: 'curl_elbow_drift',
      name: 'Elbow Drifting Forward',
      severity: 'medium',
      instruction: 'Keep your elbows pinned close to your sides.',
      measuredValue: `${activeShoulder}°`,
      targetValue: `≤${config.bicepCurls.elbowDriftAngleMax}°`,
    });
  }

  // 3. Full Range of Motion (Extension at bottom)
  if (frame.exercise.curlStage === 'extended' && activeElbow !== null && activeElbow < config.bicepCurls.extensionLockoutMin) {
    issues.push({
      id: 'curl_incomplete_extension',
      name: 'Incomplete Lowering Extension',
      severity: 'low',
      instruction: 'Control the lowering movement all the way down.',
      measuredValue: `${activeElbow}°`,
      targetValue: `≥${config.bicepCurls.extensionLockoutMin}°`,
    });
  }

  const confidence = 90;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Lunge Form Analysis ───────────────────────────────────────────────

function analyzeLungeForm(
  _landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
  config: FormThresholds,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];
  const { leftKnee, rightKnee, torsoInclination } = frame.smoothed;

  if (leftKnee === null && rightKnee === null) {
    return { status: 'INSUFFICIENT_VISIBILITY', issues: [], confidence: 0 };
  }

  const leadKnee =
    frame.exercise.lungeLeadSide === 'left'
      ? leftKnee
      : frame.exercise.lungeLeadSide === 'right'
        ? rightKnee
        : leftKnee !== null && rightKnee !== null
          ? Math.min(leftKnee, rightKnee)
          : leftKnee ?? rightKnee;

  // 1. Lunge Depth Check (when descending/bottom)
  if (
    leadKnee !== null &&
    leadKnee < 145 &&
    leadKnee > config.lunges.shallowKneeMin
  ) {
    issues.push({
      id: 'lunge_shallow_depth',
      name: 'Shallow Lunge Depth',
      severity: 'medium',
      instruction: 'Lower your back knee closer to the floor for a deeper lunge.',
      measuredValue: `${leadKnee}°`,
      targetValue: `≤${config.lunges.depthKneeMax}°`,
    });
  }

  // 2. Upright Torso Posture
  if (torsoInclination !== null && torsoInclination > config.lunges.torsoInclineMaxWarning) {
    issues.push({
      id: 'lunge_torso_lean',
      name: 'Excessive Forward Torso Lean',
      severity: 'medium',
      instruction: 'Keep your chest upright and core braced through the lunge.',
      measuredValue: `${torsoInclination}°`,
      targetValue: `≤${config.lunges.torsoInclineMaxWarning}°`,
    });
  }

  const confidence = leftKnee !== null && rightKnee !== null ? 92 : 78;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Shoulder Press Form Analysis ──────────────────────────────────────

function analyzeShoulderPressForm(
  _landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
  config: FormThresholds,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];
  const { leftElbow, rightElbow, leftShoulder, rightShoulder, torsoInclination } = frame.smoothed;

  if (leftElbow === null && rightElbow === null) {
    return { status: 'INSUFFICIENT_VISIBILITY', issues: [], confidence: 0 };
  }

  const avgElbow =
    leftElbow !== null && rightElbow !== null
      ? Math.round((leftElbow + rightElbow) / 2)
      : leftElbow ?? rightElbow;

  const avgShoulder =
    leftShoulder !== null && rightShoulder !== null
      ? Math.round((leftShoulder + rightShoulder) / 2)
      : leftShoulder ?? rightShoulder;

  // 1. Incomplete Overhead Extension
  if (
    frame.exercise.pressStage === 'overhead' &&
    avgElbow !== null &&
    avgElbow < config.shoulderPress.lockoutElbowMin
  ) {
    issues.push({
      id: 'press_incomplete_extension',
      name: 'Incomplete Overhead Lockout',
      severity: 'low',
      instruction: 'Press all the way overhead until your arms are nearly straight.',
      measuredValue: `${avgElbow}°`,
      targetValue: `≥${config.shoulderPress.lockoutElbowMin}°`,
    });
  }

  // 2. Uneven Arm Press Symmetry
  if (
    frame.exercise.armSymmetryDiffDeg !== null &&
    frame.exercise.armSymmetryDiffDeg !== undefined &&
    frame.exercise.armSymmetryDiffDeg > config.shoulderPress.armSymmetryDiffMax &&
    avgShoulder !== null &&
    avgShoulder > 95
  ) {
    issues.push({
      id: 'press_uneven_arms',
      name: 'Uneven Arm Press',
      severity: 'medium',
      instruction: 'Press both arms up evenly at the same speed.',
      measuredValue: `${frame.exercise.armSymmetryDiffDeg}° diff`,
      targetValue: `≤${config.shoulderPress.armSymmetryDiffMax}°`,
    });
  }

  // 3. Lower Back Arch / Torso Lean Back
  if (torsoInclination !== null && torsoInclination > config.shoulderPress.backArchTorsoMax) {
    issues.push({
      id: 'press_back_arch',
      name: 'Excessive Lower Back Lean',
      severity: 'high',
      instruction: 'Brace your abs and glutes to avoid leaning back.',
      measuredValue: `${torsoInclination}°`,
      targetValue: `≤${config.shoulderPress.backArchTorsoMax}°`,
    });
  }

  const confidence = leftElbow !== null && rightElbow !== null ? 92 : 76;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Lateral Raises Form Analysis ──────────────────────────────────────

function analyzeLateralRaiseForm(
  _landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
  config: FormThresholds,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];
  const { leftElbow, rightElbow, leftShoulder, rightShoulder, torsoInclination } = frame.smoothed;

  if (leftShoulder === null && rightShoulder === null) {
    return { status: 'INSUFFICIENT_VISIBILITY', issues: [], confidence: 0 };
  }

  const activeShoulder =
    leftShoulder !== null && rightShoulder !== null
      ? Math.round((leftShoulder + rightShoulder) / 2)
      : leftShoulder ?? rightShoulder;

  const minElbow =
    leftElbow !== null && rightElbow !== null
      ? Math.min(leftElbow, rightElbow)
      : leftElbow ?? rightElbow;

  // 1. Excessive Elbow Bend while raising
  if (
    activeShoulder !== null &&
    activeShoulder >= 45 &&
    minElbow !== null &&
    minElbow < config.lateralRaises.elbowBendMin
  ) {
    issues.push({
      id: 'raise_elbow_bend',
      name: 'Excessive Elbow Bend',
      severity: 'medium',
      instruction: 'Maintain only a slight, soft bend in your elbows as you raise.',
      measuredValue: `${minElbow}°`,
      targetValue: `≥${config.lateralRaises.elbowBendMin}°`,
    });
  }

  // 2. Left/Right Arm Asymmetry
  if (
    leftShoulder !== null &&
    rightShoulder !== null &&
    Math.abs(leftShoulder - rightShoulder) > config.lateralRaises.armSymmetryDiffMax &&
    activeShoulder !== null &&
    activeShoulder > 40
  ) {
    const diff = Math.round(Math.abs(leftShoulder - rightShoulder));
    issues.push({
      id: 'raise_asymmetry',
      name: 'Uneven Lateral Raise',
      severity: 'medium',
      instruction: 'Lift both arms to shoulder height evenly together.',
      measuredValue: `${diff}° diff`,
      targetValue: `≤${config.lateralRaises.armSymmetryDiffMax}°`,
    });
  }

  // 3. Torso Momentum / Swinging
  if (torsoInclination !== null && torsoInclination > config.lateralRaises.torsoSwingAngleMax) {
    issues.push({
      id: 'raise_torso_swing',
      name: 'Torso Swinging Momentum',
      severity: 'medium',
      instruction: 'Keep your torso still and avoid swinging your upper body.',
      measuredValue: `${torsoInclination}°`,
      targetValue: `≤${config.lateralRaises.torsoSwingAngleMax}°`,
    });
  }

  const confidence = leftShoulder !== null && rightShoulder !== null ? 90 : 75;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Jumping Jacks Form Analysis ───────────────────────────────────────

function analyzeJumpingJackForm(
  _landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
  config: FormThresholds,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];
  const { leftShoulder, rightShoulder } = frame.smoothed;

  if (leftShoulder === null && rightShoulder === null) {
    return { status: 'INSUFFICIENT_VISIBILITY', issues: [], confidence: 0 };
  }

  const avgShoulder =
    leftShoulder !== null && rightShoulder !== null
      ? Math.round((leftShoulder + rightShoulder) / 2)
      : leftShoulder ?? rightShoulder;

  const ratio = frame.exercise.legSeparationRatio;

  // 1. Incomplete Arm Overhead Elevation during open phase
  if (
    frame.exercise.jumpingJackStage === 'open' &&
    avgShoulder !== null &&
    avgShoulder < config.jumpingJacks.armElevationMin
  ) {
    issues.push({
      id: 'jack_low_arms',
      name: 'Low Arm Raise',
      severity: 'low',
      instruction: 'Bring both arms all the way overhead on each jumping jack.',
      measuredValue: `${avgShoulder}°`,
      targetValue: `≥${config.jumpingJacks.armElevationMin}°`,
    });
  }

  // 2. Narrow Leg Stance when arms are overhead
  if (
    avgShoulder !== null &&
    avgShoulder >= config.jumpingJacks.armElevationMin &&
    ratio !== null &&
    ratio !== undefined &&
    ratio < config.jumpingJacks.legSeparationRatioMin
  ) {
    issues.push({
      id: 'jack_narrow_legs',
      name: 'Narrow Foot Stance',
      severity: 'medium',
      instruction: 'Jump your feet wider apart as your arms go overhead.',
      measuredValue: `${ratio.toFixed(2)}x`,
      targetValue: `≥${config.jumpingJacks.legSeparationRatioMin}x`,
    });
  }

  // 3. Arm Coordination Asymmetry
  if (
    leftShoulder !== null &&
    rightShoulder !== null &&
    Math.abs(leftShoulder - rightShoulder) > config.jumpingJacks.armSymmetryDiffMax &&
    avgShoulder !== null &&
    avgShoulder > 60
  ) {
    const diff = Math.round(Math.abs(leftShoulder - rightShoulder));
    issues.push({
      id: 'jack_asymmetry',
      name: 'Uneven Arm Timing',
      severity: 'low',
      instruction: 'Move both arms symmetrically in sync.',
      measuredValue: `${diff}° diff`,
      targetValue: `≤${config.jumpingJacks.armSymmetryDiffMax}°`,
    });
  }

  const confidence = leftShoulder !== null && rightShoulder !== null ? 88 : 74;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Plank Form Analysis ───────────────────────────────────────────────

function analyzePlankForm(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
  config: FormThresholds,
): { status: FormStatus; issues: FormIssue[]; confidence: number } {
  const issues: FormIssue[] = [];
  const { bodyAlignment, torsoInclination } = frame.smoothed;

  if (bodyAlignment === null || torsoInclination === null) {
    return { status: 'INSUFFICIENT_VISIBILITY', issues: [], confidence: 0 };
  }

  // Only evaluate plank hip alignment when the user is actually horizontal (not standing upright)
  if (torsoInclination < 45) {
    return { status: 'GOOD', issues: [], confidence: 75 };
  }

  const lShoulder = landmarks[POSE_LANDMARK_INDEX.LEFT_SHOULDER];
  const lHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const lAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];
  const rShoulder = landmarks[POSE_LANDMARK_INDEX.RIGHT_SHOULDER];
  const rHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];
  const rAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];

  if (bodyAlignment < config.plank.bodyAlignmentMin) {
    let isSagging = bodyAlignment < config.plank.bodySaggingMax;
    const useLeft = isValidLandmark(lShoulder) && isValidLandmark(lHip) && isValidLandmark(lAnkle);
    const useRight = isValidLandmark(rShoulder) && isValidLandmark(rHip) && isValidLandmark(rAnkle);

    if (useLeft || useRight) {
      const sh = useLeft ? lShoulder : rShoulder;
      const hip = useLeft ? lHip : rHip;
      const ank = useLeft ? lAnkle : rAnkle;
      const lineMidY = (sh.y + ank.y) / 2;
      // Normalized Y increases downward: hip.y > lineMidY means hips dropped/sagging
      isSagging = hip.y > lineMidY;
    }

    if (isSagging) {
      issues.push({
        id: 'plank_hip_sagging',
        name: 'Hips Sagging',
        severity: 'high',
        instruction: 'Squeeze your glutes and brace your core to lift your hips in line.',
        measuredValue: `${bodyAlignment}°`,
        targetValue: `≥${config.plank.bodyAlignmentMin}°`,
      });
    } else {
      issues.push({
        id: 'plank_hip_piked',
        name: 'Hips Too High',
        severity: 'medium',
        instruction: 'Lower your hips slightly to form a straight line from shoulders to heels.',
        measuredValue: `${bodyAlignment}°`,
        targetValue: `≥${config.plank.bodyAlignmentMin}°`,
      });
    }
  }

  const confidence = 90;
  const status: FormStatus = issues.length > 0 ? 'NEEDS_CORRECTION' : 'GOOD';

  return { status, issues, confidence };
}

// ── Overall Form Analysis & Scoring Engine ────────────────────────────

/**
 * Calculates a transparent 0 - 100 Form Score:
 * - Baseline: 100 points
 * - High severity deviation: -25 points
 * - Medium severity deviation: -15 points
 * - Minor severity deviation: -8 points
 * - Clamped strictly to [0, 100]
 * - Returns null if landmarks are missing (INSUFFICIENT_VISIBILITY)
 */
export function calculateFormScore(
  status: FormStatus,
  issues: FormIssue[],
  config: FormThresholds = FORM_ANALYSIS_CONFIG,
): number | null {
  if (status === 'INSUFFICIENT_VISIBILITY') {
    return null;
  }

  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'high') {
      score -= config.scoringDeductions.criticalDeviation;
    } else if (issue.severity === 'medium') {
      score -= config.scoringDeductions.moderateDeviation;
    } else {
      score -= config.scoringDeductions.minorDeviation;
    }
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Unified entry point: Analyzes body technique for any supported exercise
 */
export function analyzeExerciseForm(
  landmarks: NormalizedLandmark[] | null | undefined,
  frame: BiomechanicsFrameResult | null,
  exerciseSlug: string,
  persistenceTracker?: FormIssuePersistenceTracker,
  config: FormThresholds = FORM_ANALYSIS_CONFIG,
): FormAnalysisResult {
  const timestamp = performance.now();
  const exercise = normalizeExerciseSlug(exerciseSlug);

  if (!frame || !landmarks || landmarks.length < 33) {
    persistenceTracker?.reset();
    return {
      status: 'INSUFFICIENT_VISIBILITY',
      formScore: null,
      scoreConfidence: 0,
      issues: [],
      primaryInstruction: 'Step into camera frame for biomechanical posture analysis.',
      exercise,
      timestamp,
    };
  }

  let evaluation: { status: FormStatus; issues: FormIssue[]; confidence: number };

  if (exercise === 'squats') {
    evaluation = analyzeSquatForm(landmarks, frame, config);
  } else if (exercise === 'pushups') {
    evaluation = analyzePushupForm(landmarks, frame, config);
  } else if (exercise === 'bicep_curls') {
    evaluation = analyzeBicepCurlForm(landmarks, frame, config);
  } else if (exercise === 'lunges') {
    evaluation = analyzeLungeForm(landmarks, frame, config);
  } else if (exercise === 'shoulder_press') {
    evaluation = analyzeShoulderPressForm(landmarks, frame, config);
  } else if (exercise === 'lateral_raises') {
    evaluation = analyzeLateralRaiseForm(landmarks, frame, config);
  } else if (exercise === 'jumping_jacks') {
    evaluation = analyzeJumpingJackForm(landmarks, frame, config);
  } else if (exercise === 'plank') {
    evaluation = analyzePlankForm(landmarks, frame, config);
  } else {
    evaluation = {
      status: 'GOOD',
      issues: [],
      confidence: 85,
    };
  }

  // Apply temporal persistence filter to eliminate 1-frame jitter
  const filteredIssues = persistenceTracker
    ? persistenceTracker.filter(evaluation.issues)
    : evaluation.issues;

  const finalStatus: FormStatus = evaluation.status === 'INSUFFICIENT_VISIBILITY'
    ? 'INSUFFICIENT_VISIBILITY'
    : filteredIssues.length > 0
      ? 'NEEDS_CORRECTION'
      : 'GOOD';

  const formScore = calculateFormScore(finalStatus, filteredIssues, config);

  // Determine primary prioritized instruction
  let primaryInstruction = 'Technique looks solid. Maintain controlled tempo.';
  if (finalStatus === 'INSUFFICIENT_VISIBILITY') {
    primaryInstruction = 'Adjust camera angle so your full active limbs are clearly visible.';
  } else if (filteredIssues.length > 0) {
    // Prioritize high-severity issues first
    const highestIssue = filteredIssues.find(i => i.severity === 'high') ||
                         filteredIssues.find(i => i.severity === 'medium') ||
                         filteredIssues[0];
    primaryInstruction = highestIssue.instruction;
  }

  return {
    status: finalStatus,
    formScore,
    scoreConfidence: evaluation.confidence,
    issues: filteredIssues,
    primaryInstruction,
    exercise,
    timestamp,
  };
}
