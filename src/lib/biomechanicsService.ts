/**
 * FITMOTION Biomechanics Engine
 *
 * Real-time biomechanical joint angle calculation from MediaPipe Pose landmarks.
 *
 * Coordinate Convention:
 * - MediaPipe NormalizedLandmarks:
 *   - x: [0.0, 1.0] (horizontal, left-to-right)
 *   - y: [0.0, 1.0] (vertical, top-to-bottom)
 *   - z: roughly depth relative to hips (smaller = closer to camera)
 *   - visibility: [0.0, 1.0] confidence score
 *
 * All joint angles are calculated using three-point vector geometry:
 * Given points A, B, C with vertex at B:
 *   Vector BA = A - B
 *   Vector BC = C - B
 *   cos(theta) = (BA . BC) / (|BA| * |BC|)
 *   theta = arccos(cos(theta)) in degrees [0, 180]
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

// ── Landmark Indices ──────────────────────────────────────────────────
// Official MediaPipe Pose topology:
export const POSE_LANDMARK_INDEX = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

// Default visibility threshold to consider a landmark reliable
export const DEFAULT_VISIBILITY_THRESHOLD = 0.5;

// Minimal vector magnitude to avoid division by zero / collinear instability
const EPSILON = 1e-6;

export interface Point2D {
  x: number;
  y: number;
  visibility?: number;
}

export interface Point3D extends Point2D {
  z?: number;
}

export type BodySide = 'left' | 'right';

// ── Core Vector Angle Math ────────────────────────────────────────────

/**
 * Calculates the planar (2D) or spatial (3D) angle at vertex B formed by rays BA and BC.
 *
 * @param a - First endpoint
 * @param b - Vertex point
 * @param c - Second endpoint
 * @param useZ - Whether to include the z coordinate for 3D angle (defaults to false for 2D image plane)
 * @returns Angle in degrees [0, 180], or null if any coordinate is invalid or either vector has near-zero length.
 */
export function calculateAngle(
  a: Point2D | Point3D | null | undefined,
  b: Point2D | Point3D | null | undefined,
  c: Point2D | Point3D | null | undefined,
  useZ = false,
): number | null {
  if (!a || !b || !c) return null;

  // Validate finite numbers
  if (!Number.isFinite(a.x) || !Number.isFinite(a.y) ||
      !Number.isFinite(b.x) || !Number.isFinite(b.y) ||
      !Number.isFinite(c.x) || !Number.isFinite(c.y)) {
    return null;
  }

  // Vector BA: A - B
  const baX = a.x - b.x;
  const baY = a.y - b.y;
  const baZ = useZ && 'z' in a && 'z' in b && Number.isFinite(a.z) && Number.isFinite(b.z)
    ? (a.z as number) - (b.z as number)
    : 0;

  // Vector BC: C - B
  const bcX = c.x - b.x;
  const bcY = c.y - b.y;
  const bcZ = useZ && 'z' in c && 'z' in b && Number.isFinite(c.z) && Number.isFinite(b.z)
    ? (c.z as number) - (b.z as number)
    : 0;

  // Dot product BA . BC
  const dotProduct = (baX * bcX) + (baY * bcY) + (baZ * bcZ);

  // Vector magnitudes
  const magBA = Math.hypot(baX, baY, baZ);
  const magBC = Math.hypot(bcX, bcY, bcZ);

  // Guard against degenerate zero-length vectors
  if (magBA < EPSILON || magBC < EPSILON) {
    return null;
  }

  // Cosine of angle, clamped to [-1.0, 1.0] to eliminate floating-point precision domain errors
  const cosTheta = Math.max(-1.0, Math.min(1.0, dotProduct / (magBA * magBC)));

  // Convert arccos radians to degrees [0, 180]
  const angleRad = Math.acos(cosTheta);
  const angleDeg = (angleRad * 180) / Math.PI;

  return Math.round(angleDeg * 10) / 10;
}

/**
 * Validates a landmark's existence, coordinate validity, and visibility.
 */
export function isValidLandmark(
  lm: NormalizedLandmark | undefined | null,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): lm is NormalizedLandmark {
  if (!lm) return false;
  if (!Number.isFinite(lm.x) || !Number.isFinite(lm.y)) return false;
  if (lm.visibility !== undefined && lm.visibility < minVisibility) return false;
  return true;
}

// ── Specific Joint Angle Calculations ─────────────────────────────────

/**
 * Calculates Knee Flexion Angle (Hip -> Knee -> Ankle).
 * - 180°: fully straight leg (standing upright)
 * - 90°: right angle flexion (squat parallel standard)
 * - <70°: deep squat flexion
 */
export function calculateKneeAngle(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const hipIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_HIP : POSE_LANDMARK_INDEX.RIGHT_HIP;
  const kneeIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_KNEE : POSE_LANDMARK_INDEX.RIGHT_KNEE;
  const ankleIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_ANKLE : POSE_LANDMARK_INDEX.RIGHT_ANKLE;

  const hip = landmarks[hipIdx];
  const knee = landmarks[kneeIdx];
  const ankle = landmarks[ankleIdx];

  if (!isValidLandmark(hip, minVisibility) ||
      !isValidLandmark(knee, minVisibility) ||
      !isValidLandmark(ankle, minVisibility)) {
    return null;
  }

  return calculateAngle(hip, knee, ankle);
}

/**
 * Calculates Hip Flexion Angle (Shoulder -> Hip -> Knee).
 * - 180°: fully upright torso & leg alignment
 * - ~90°: seated / hinged position
 * - <80°: deep hip crease hinge during squat
 */
export function calculateHipAngle(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const shoulderIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_SHOULDER : POSE_LANDMARK_INDEX.RIGHT_SHOULDER;
  const hipIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_HIP : POSE_LANDMARK_INDEX.RIGHT_HIP;
  const kneeIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_KNEE : POSE_LANDMARK_INDEX.RIGHT_KNEE;

  const shoulder = landmarks[shoulderIdx];
  const hip = landmarks[hipIdx];
  const knee = landmarks[kneeIdx];

  if (!isValidLandmark(shoulder, minVisibility) ||
      !isValidLandmark(hip, minVisibility) ||
      !isValidLandmark(knee, minVisibility)) {
    return null;
  }

  return calculateAngle(shoulder, hip, knee);
}

/**
 * Calculates Elbow Flexion Angle (Shoulder -> Elbow -> Wrist).
 * - 180°: straight extended arm (top of push-up, bottom of bicep curl)
 * - 90°: right angle flexion (standard push-up depth)
 * - 35°–55°: peak contraction in bicep curl
 */
export function calculateElbowAngle(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const shoulderIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_SHOULDER : POSE_LANDMARK_INDEX.RIGHT_SHOULDER;
  const elbowIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_ELBOW : POSE_LANDMARK_INDEX.RIGHT_ELBOW;
  const wristIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_WRIST : POSE_LANDMARK_INDEX.RIGHT_WRIST;

  const shoulder = landmarks[shoulderIdx];
  const elbow = landmarks[elbowIdx];
  const wrist = landmarks[wristIdx];

  if (!isValidLandmark(shoulder, minVisibility) ||
      !isValidLandmark(elbow, minVisibility) ||
      !isValidLandmark(wrist, minVisibility)) {
    return null;
  }

  return calculateAngle(shoulder, elbow, wrist);
}

/**
 * Calculates Shoulder Flexion/Abduction Angle (Hip -> Shoulder -> Elbow).
 * - 0°–20°: arms tucked tight to torso (bicep curl starting position)
 * - 45°–70°: optimal push-up arm flare angle relative to torso
 * - >90°: flared elbows or elevated arm position
 */
export function calculateShoulderAngle(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const hipIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_HIP : POSE_LANDMARK_INDEX.RIGHT_HIP;
  const shoulderIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_SHOULDER : POSE_LANDMARK_INDEX.RIGHT_SHOULDER;
  const elbowIdx = side === 'left' ? POSE_LANDMARK_INDEX.LEFT_ELBOW : POSE_LANDMARK_INDEX.RIGHT_ELBOW;

  const hip = landmarks[hipIdx];
  const shoulder = landmarks[shoulderIdx];
  const elbow = landmarks[elbowIdx];

  if (!isValidLandmark(hip, minVisibility) ||
      !isValidLandmark(shoulder, minVisibility) ||
      !isValidLandmark(elbow, minVisibility)) {
    return null;
  }

  return calculateAngle(hip, shoulder, elbow);
}

/**
 * Calculates Torso Inclination relative to true vertical.
 *
 * Vertical Reference:
 * In MediaPipe image coordinates, Y points downwards.
 * A vertical line upwards from the hip has delta X = 0, delta Y = -1.
 *
 * Angle Interpretation:
 * - 0°: Torso is perfectly vertical / upright
 * - 45°–60°: Forward torso lean typical of a back squat
 * - ~90°: Torso is horizontal (prone push-up / plank position)
 *
 * @param side - Specific side, or 'auto' to select the side with higher landmark confidence
 */
export function calculateTorsoInclination(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide | 'auto' = 'auto',
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const leftShoulder = landmarks[POSE_LANDMARK_INDEX.LEFT_SHOULDER];
  const leftHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const rightShoulder = landmarks[POSE_LANDMARK_INDEX.RIGHT_SHOULDER];
  const rightHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];

  const leftValid = isValidLandmark(leftShoulder, minVisibility) && isValidLandmark(leftHip, minVisibility);
  const rightValid = isValidLandmark(rightShoulder, minVisibility) && isValidLandmark(rightHip, minVisibility);

  let chosenShoulder: NormalizedLandmark | null = null;
  let chosenHip: NormalizedLandmark | null = null;

  if (side === 'left') {
    if (leftValid) { chosenShoulder = leftShoulder; chosenHip = leftHip; }
  } else if (side === 'right') {
    if (rightValid) { chosenShoulder = rightShoulder; chosenHip = rightHip; }
  } else {
    // 'auto' side selection: prefer side with higher confidence, or average if both are strong
    if (leftValid && rightValid) {
      const leftConf = ((leftShoulder.visibility ?? 1) + (leftHip.visibility ?? 1)) / 2;
      const rightConf = ((rightShoulder.visibility ?? 1) + (rightHip.visibility ?? 1)) / 2;
      if (leftConf >= rightConf) {
        chosenShoulder = leftShoulder; chosenHip = leftHip;
      } else {
        chosenShoulder = rightShoulder; chosenHip = rightHip;
      }
    } else if (leftValid) {
      chosenShoulder = leftShoulder; chosenHip = leftHip;
    } else if (rightValid) {
      chosenShoulder = rightShoulder; chosenHip = rightHip;
    }
  }

  if (!chosenShoulder || !chosenHip) return null;

  // Upward vertical reference point from the hip (x identical, y higher up by 0.5)
  const verticalPoint: Point2D = {
    x: chosenHip.x,
    y: chosenHip.y - 0.5,
  };

  return calculateAngle(verticalPoint, chosenHip, chosenShoulder);
}

/**
 * Calculates Full-Body Alignment (Shoulder -> Hip -> Ankle).
 * Primarily used for push-ups and planks to detect spinal sagging or excessive hip elevation (piking).
 *
 * - 170°–180°: Straight plank / neutral spine
 * - <165°: Hip sagging (sag) or hip elevation (piking)
 */
export function calculateBodyAlignment(
  landmarks: NormalizedLandmark[] | null | undefined,
  side: BodySide | 'auto' = 'auto',
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): { angle: number | null; condition: 'aligned' | 'sagging' | 'piked' | null } {
  if (!landmarks || landmarks.length < 33) {
    return { angle: null, condition: null };
  }

  const leftShoulder = landmarks[POSE_LANDMARK_INDEX.LEFT_SHOULDER];
  const leftHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const leftAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];

  const rightShoulder = landmarks[POSE_LANDMARK_INDEX.RIGHT_SHOULDER];
  const rightHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];
  const rightAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];

  const leftValid = isValidLandmark(leftShoulder, minVisibility) &&
                     isValidLandmark(leftHip, minVisibility) &&
                     isValidLandmark(leftAnkle, minVisibility);

  const rightValid = isValidLandmark(rightShoulder, minVisibility) &&
                      isValidLandmark(rightHip, minVisibility) &&
                      isValidLandmark(rightAnkle, minVisibility);

  let s: NormalizedLandmark | null = null;
  let h: NormalizedLandmark | null = null;
  let a: NormalizedLandmark | null = null;

  if (side === 'left' && leftValid) {
    s = leftShoulder; h = leftHip; a = leftAnkle;
  } else if (side === 'right' && rightValid) {
    s = rightShoulder; h = rightHip; a = rightAnkle;
  } else if (leftValid && rightValid) {
    const leftConf = ((leftShoulder.visibility ?? 1) + (leftHip.visibility ?? 1) + (leftAnkle.visibility ?? 1)) / 3;
    const rightConf = ((rightShoulder.visibility ?? 1) + (rightHip.visibility ?? 1) + (rightAnkle.visibility ?? 1)) / 3;
    if (leftConf >= rightConf) {
      s = leftShoulder; h = leftHip; a = leftAnkle;
    } else {
      s = rightShoulder; h = rightHip; a = rightAnkle;
    }
  } else if (leftValid) {
    s = leftShoulder; h = leftHip; a = leftAnkle;
  } else if (rightValid) {
    s = rightShoulder; h = rightHip; a = rightAnkle;
  }

  if (!s || !h || !a) {
    return { angle: null, condition: null };
  }

  const angle = calculateAngle(s, h, a);
  if (angle === null) {
    return { angle: null, condition: null };
  }

  // Determine sagging vs. piked using cross product / vertical displacement from line S->A
  // Line from S to A: y - s.y = m * (x - s.x)
  let condition: 'aligned' | 'sagging' | 'piked' = 'aligned';

  if (angle < 165) {
    // In normalized coords, larger Y means lower physically (closer to ground).
    // Interpolate expected Y on segment SA at hip.x:
    const dx = a.x - s.x;
    if (Math.abs(dx) > EPSILON) {
      const t = (h.x - s.x) / dx;
      const expectedYOnLine = s.y + t * (a.y - s.y);
      // If actual hip Y is larger than expected Y, hip is lower down (sagging towards floor)
      if (h.y > expectedYOnLine + 0.03) {
        condition = 'sagging';
      } else if (h.y < expectedYOnLine - 0.03) {
        condition = 'piked';
      }
    } else {
      // If body is nearly vertical, classify by angle
      condition = 'piked';
    }
  }

  return { angle, condition };
}

// ── Smoothing Utility ─────────────────────────────────────────────────

/**
 * Exponential Moving Average (EMA) smoother for real-time biomechanical angles.
 * Prevents jitter while preserving instantaneous physical dynamics.
 * Raw and smoothed values are strictly maintained independently.
 */
export class BiomechanicsAngleSmoother {
  private smoothedMap = new Map<string, number>();
  private missingFramesMap = new Map<string, number>();
  private readonly alpha: number;
  private readonly maxMissingFrames: number;
  private readonly maxFrameDeltaDeg: number;

  /**
   * @param alpha - Smoothing factor between 0.0 (infinite smoothing) and 1.0 (no smoothing).
   * Default 0.35 provides rapid responsiveness with clean noise rejection.
   * @param maxMissingFrames - Grace frames to retain EMA state during brief landmark occlusion.
   * @param maxFrameDeltaDeg - Maximum single-frame jump (degrees) before outlier clamping.
   */
  constructor(alpha = 0.35, maxMissingFrames = 5, maxFrameDeltaDeg = 45) {
    this.alpha = Math.max(0.05, Math.min(1.0, alpha));
    this.maxMissingFrames = Math.max(0, maxMissingFrames);
    this.maxFrameDeltaDeg = Math.max(10, maxFrameDeltaDeg);
  }

  public smooth(key: string, rawValue: number | null): number | null {
    if (rawValue === null || !Number.isFinite(rawValue)) {
      const missing = (this.missingFramesMap.get(key) ?? 0) + 1;
      if (missing > this.maxMissingFrames) {
        this.smoothedMap.delete(key);
        this.missingFramesMap.delete(key);
      } else {
        this.missingFramesMap.set(key, missing);
      }
      return null;
    }

    this.missingFramesMap.delete(key);
    const previous = this.smoothedMap.get(key);
    if (previous === undefined) {
      this.smoothedMap.set(key, rawValue);
      return rawValue;
    }

    // Clamp sudden single-frame landmark glitches while preserving fast real movement
    const delta = rawValue - previous;
    const clampedRaw =
      Math.abs(delta) > this.maxFrameDeltaDeg
        ? previous + Math.sign(delta) * this.maxFrameDeltaDeg
        : rawValue;

    const smoothed = (this.alpha * clampedRaw) + ((1 - this.alpha) * previous);
    const rounded = Math.round(smoothed * 10) / 10;
    this.smoothedMap.set(key, rounded);
    return rounded;
  }

  public reset(): void {
    this.smoothedMap.clear();
    this.missingFramesMap.clear();
  }
}

// ── Exercise Telemetry Interfaces ─────────────────────────────────────

export interface RawJointAngles {
  leftKnee: number | null;
  rightKnee: number | null;
  leftHip: number | null;
  rightHip: number | null;
  leftElbow: number | null;
  rightElbow: number | null;
  leftShoulder: number | null;
  rightShoulder: number | null;
  torsoInclination: number | null;
  bodyAlignment: number | null;
}

export interface SmoothedJointAngles {
  leftKnee: number | null;
  rightKnee: number | null;
  leftHip: number | null;
  rightHip: number | null;
  leftElbow: number | null;
  rightElbow: number | null;
  leftShoulder: number | null;
  rightShoulder: number | null;
  torsoInclination: number | null;
  bodyAlignment: number | null;
}

export interface SideVisibility {
  leftSideVisible: boolean;
  rightSideVisible: boolean;
  bothSidesVisible: boolean;
  primarySide: 'left' | 'right' | 'both' | 'none';
}

export type SupportedExerciseType =
  | 'squats'
  | 'pushups'
  | 'bicep_curls'
  | 'lunges'
  | 'shoulder_press'
  | 'lateral_raises'
  | 'jumping_jacks'
  | 'plank'
  | 'tree_pose'
  | 'warrior_ii'
  | 'downward_facing_dog'
  | 'cobra_pose'
  | 'childs_pose'
  | 'other';

export interface ExerciseSpecificTelemetry {
  exerciseType: SupportedExerciseType;
  // Squat specific
  squatDepthStage?: 'standing' | 'quarter' | 'parallel' | 'deep' | null;
  isBothKneesVisible?: boolean;
  // Pushup specific
  pushupAlignmentState?: 'aligned' | 'sagging' | 'piked' | null;
  pushupDepthStage?: 'top' | 'descending' | 'bottom' | null;
  // Bicep curl specific
  curlStage?: 'extended' | 'contracting' | 'peak' | null;
  torsoStability?: 'stable' | 'excessive_lean' | null;
  // Lunge specific
  lungeDepthStage?: 'standing' | 'descending' | 'bottom' | null;
  lungeLeadSide?: 'left' | 'right' | null;
  // Shoulder press specific
  pressStage?: 'racked' | 'pressing' | 'overhead' | null;
  armSymmetryDiffDeg?: number | null;
  // Lateral raise specific
  raiseStage?: 'rest' | 'raising' | 'peak' | null;
  // Jumping jack specific
  jumpingJackStage?: 'closed' | 'transition' | 'open' | null;
  legSeparationRatio?: number | null;
  // Plank specific
  plankAlignmentState?: 'aligned' | 'sagging' | 'piked' | null;
}

export interface BiomechanicsFrameResult {
  raw: RawJointAngles;
  smoothed: SmoothedJointAngles;
  visibility: SideVisibility;
  exercise: ExerciseSpecificTelemetry;
  timestamp: number;
}

// ── Exercise Biomechanics Analyzer ────────────────────────────────────

/**
 * Calculates ankle separation relative to hip width (for Jumping Jacks).
 * Returns null if hips or ankles lack required visibility.
 */
export function calculateLegSeparationRatio(
  landmarks: NormalizedLandmark[] | null | undefined,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): number | null {
  if (!landmarks || landmarks.length < 33) return null;

  const lHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const rHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];
  const lAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];
  const rAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];

  if (
    !isValidLandmark(lHip, minVisibility) ||
    !isValidLandmark(rHip, minVisibility) ||
    !isValidLandmark(lAnkle, minVisibility) ||
    !isValidLandmark(rAnkle, minVisibility)
  ) {
    return null;
  }

  const hipWidth = Math.hypot(lHip.x - rHip.x, lHip.y - rHip.y);
  if (hipWidth < 0.03) return null;

  const ankleDist = Math.hypot(lAnkle.x - rAnkle.x, lAnkle.y - rAnkle.y);
  return Math.round((ankleDist / hipWidth) * 100) / 100;
}

/**
 * Normalizes exercise slug variations to recognized categories
 */
export function normalizeExerciseSlug(slug: string): SupportedExerciseType {
  const s = slug.toLowerCase().replace(/[-_\s]/g, '');
  if (s.includes('treepose') || s.includes('vrksasana')) return 'tree_pose';
  if (s.includes('warriorii') || s.includes('warrior2') || s.includes('virabhadrasana')) return 'warrior_ii';
  if (s.includes('downwardfacingdog') || s.includes('downwarddog') || s.includes('adhomukha')) return 'downward_facing_dog';
  if (s.includes('cobrapose') || s.includes('bhujangasana')) return 'cobra_pose';
  if (s.includes('childspose') || s.includes('childpose') || s.includes('balasana')) return 'childs_pose';
  if (s.includes('lunge')) return 'lunges';
  if (s.includes('shoulderpress') || s.includes('overheadbarbellpress') || s.includes('overheadpress')) return 'shoulder_press';
  if (s.includes('lateralraise')) return 'lateral_raises';
  if (s.includes('jumpingjack')) return 'jumping_jacks';
  if (s === 'forearmplank' || s === 'plank') return 'plank';
  if (s.includes('squat')) return 'squats';
  if (s.includes('pushup')) return 'pushups';
  if (s.includes('curl') || s.includes('bicep')) return 'bicep_curls';
  return 'other';
}

/**
 * Analyzes a frame of MediaPipe landmarks and computes real-time biomechanics
 * for the currently active exercise.
 */
export function analyzeBiomechanics(
  landmarks: NormalizedLandmark[] | null | undefined,
  exerciseSlug: string,
  smoother?: BiomechanicsAngleSmoother,
  minVisibility = DEFAULT_VISIBILITY_THRESHOLD,
): BiomechanicsFrameResult {
  const timestamp = performance.now();
  const exerciseType = normalizeExerciseSlug(exerciseSlug);

  // 1. Calculate raw angles
  const leftKnee = calculateKneeAngle(landmarks, 'left', minVisibility);
  const rightKnee = calculateKneeAngle(landmarks, 'right', minVisibility);

  const leftHip = calculateHipAngle(landmarks, 'left', minVisibility);
  const rightHip = calculateHipAngle(landmarks, 'right', minVisibility);

  const leftElbow = calculateElbowAngle(landmarks, 'left', minVisibility);
  const rightElbow = calculateElbowAngle(landmarks, 'right', minVisibility);

  const leftShoulder = calculateShoulderAngle(landmarks, 'left', minVisibility);
  const rightShoulder = calculateShoulderAngle(landmarks, 'right', minVisibility);

  const torsoInclination = calculateTorsoInclination(landmarks, 'auto', minVisibility);
  const { angle: bodyAlignment, condition: alignmentCondition } = calculateBodyAlignment(landmarks, 'auto', minVisibility);

  const raw: RawJointAngles = {
    leftKnee,
    rightKnee,
    leftHip,
    rightHip,
    leftElbow,
    rightElbow,
    leftShoulder,
    rightShoulder,
    torsoInclination,
    bodyAlignment,
  };

  // 2. Compute smoothed angles independently
  const smoothed: SmoothedJointAngles = smoother ? {
    leftKnee: smoother.smooth('leftKnee', leftKnee),
    rightKnee: smoother.smooth('rightKnee', rightKnee),
    leftHip: smoother.smooth('leftHip', leftHip),
    rightHip: smoother.smooth('rightHip', rightHip),
    leftElbow: smoother.smooth('leftElbow', leftElbow),
    rightElbow: smoother.smooth('rightElbow', rightElbow),
    leftShoulder: smoother.smooth('leftShoulder', leftShoulder),
    rightShoulder: smoother.smooth('rightShoulder', rightShoulder),
    torsoInclination: smoother.smooth('torsoInclination', torsoInclination),
    bodyAlignment: smoother.smooth('bodyAlignment', bodyAlignment),
  } : { ...raw };

  // 3. Side visibility assessment
  const leftSideVisible = Boolean(
    (leftKnee !== null || leftHip !== null) &&
    (leftElbow !== null || leftShoulder !== null)
  );
  const rightSideVisible = Boolean(
    (rightKnee !== null || rightHip !== null) &&
    (rightElbow !== null || rightShoulder !== null)
  );
  const bothSidesVisible = leftSideVisible && rightSideVisible;

  let primarySide: 'left' | 'right' | 'both' | 'none' = 'none';
  if (bothSidesVisible) primarySide = 'both';
  else if (leftSideVisible) primarySide = 'left';
  else if (rightSideVisible) primarySide = 'right';

  const visibility: SideVisibility = {
    leftSideVisible,
    rightSideVisible,
    bothSidesVisible,
    primarySide,
  };

  // 4. Exercise-Specific Telemetry
  const exercise: ExerciseSpecificTelemetry = {
    exerciseType,
  };

  if (exerciseType === 'squats') {
    exercise.isBothKneesVisible = leftKnee !== null && rightKnee !== null;

    // Use primary visible knee angle (or average if both visible)
    const activeKnee = (smoothed.leftKnee !== null && smoothed.rightKnee !== null)
      ? (smoothed.leftKnee + smoothed.rightKnee) / 2
      : (smoothed.leftKnee ?? smoothed.rightKnee);

    if (activeKnee !== null && activeKnee !== undefined) {
      if (activeKnee > 140) exercise.squatDepthStage = 'standing';
      else if (activeKnee > 105) exercise.squatDepthStage = 'quarter';
      else if (activeKnee >= 80) exercise.squatDepthStage = 'parallel';
      else exercise.squatDepthStage = 'deep';
    }
  } else if (exerciseType === 'pushups') {
    exercise.pushupAlignmentState = alignmentCondition;

    const activeElbow = (smoothed.leftElbow !== null && smoothed.rightElbow !== null)
      ? (smoothed.leftElbow + smoothed.rightElbow) / 2
      : (smoothed.leftElbow ?? smoothed.rightElbow);

    if (activeElbow !== null && activeElbow !== undefined) {
      if (activeElbow > 150) exercise.pushupDepthStage = 'top';
      else if (activeElbow < 95) exercise.pushupDepthStage = 'bottom';
      else exercise.pushupDepthStage = 'descending';
    }
  } else if (exerciseType === 'bicep_curls') {
    const activeElbow = (smoothed.leftElbow !== null && smoothed.rightElbow !== null)
      ? (smoothed.leftElbow + smoothed.rightElbow) / 2
      : (smoothed.leftElbow ?? smoothed.rightElbow);

    if (activeElbow !== null && activeElbow !== undefined) {
      if (activeElbow > 140) exercise.curlStage = 'extended';
      else if (activeElbow < 65) exercise.curlStage = 'peak';
      else exercise.curlStage = 'contracting';
    }

    if (smoothed.torsoInclination !== null) {
      // More than 15 degrees torso lean indicates momentum/swinging
      exercise.torsoStability = smoothed.torsoInclination > 15 ? 'excessive_lean' : 'stable';
    }
  } else if (exerciseType === 'lunges') {
    const lk = smoothed.leftKnee;
    const rk = smoothed.rightKnee;
    const minKnee =
      lk !== null && rk !== null ? Math.min(lk, rk) : (lk ?? rk);

    if (lk !== null && rk !== null) {
      exercise.lungeLeadSide = lk <= rk ? 'left' : 'right';
    } else if (lk !== null) {
      exercise.lungeLeadSide = 'left';
    } else if (rk !== null) {
      exercise.lungeLeadSide = 'right';
    } else {
      exercise.lungeLeadSide = null;
    }

    if (minKnee !== null && minKnee !== undefined) {
      if (minKnee > 145) exercise.lungeDepthStage = 'standing';
      else if (minKnee <= 105) exercise.lungeDepthStage = 'bottom';
      else exercise.lungeDepthStage = 'descending';
    }
  } else if (exerciseType === 'shoulder_press') {
    const activeShoulder =
      smoothed.leftShoulder !== null && smoothed.rightShoulder !== null
        ? (smoothed.leftShoulder + smoothed.rightShoulder) / 2
        : (smoothed.leftShoulder ?? smoothed.rightShoulder);
    const activeElbow =
      smoothed.leftElbow !== null && smoothed.rightElbow !== null
        ? (smoothed.leftElbow + smoothed.rightElbow) / 2
        : (smoothed.leftElbow ?? smoothed.rightElbow);

    if (smoothed.leftElbow !== null && smoothed.rightElbow !== null) {
      exercise.armSymmetryDiffDeg = Math.round(
        Math.abs(smoothed.leftElbow - smoothed.rightElbow)
      );
    } else {
      exercise.armSymmetryDiffDeg = null;
    }

    if (activeShoulder !== null && activeElbow !== null) {
      if (activeShoulder >= 140 && activeElbow >= 145) {
        exercise.pressStage = 'overhead';
      } else if (activeShoulder <= 95 && activeElbow <= 115) {
        exercise.pressStage = 'racked';
      } else {
        exercise.pressStage = 'pressing';
      }
    }
  } else if (exerciseType === 'lateral_raises') {
    const activeShoulder =
      smoothed.leftShoulder !== null && smoothed.rightShoulder !== null
        ? (smoothed.leftShoulder + smoothed.rightShoulder) / 2
        : (smoothed.leftShoulder ?? smoothed.rightShoulder);

    if (smoothed.leftShoulder !== null && smoothed.rightShoulder !== null) {
      exercise.armSymmetryDiffDeg = Math.round(
        Math.abs(smoothed.leftShoulder - smoothed.rightShoulder)
      );
    } else {
      exercise.armSymmetryDiffDeg = null;
    }

    if (activeShoulder !== null && activeShoulder !== undefined) {
      if (activeShoulder < 35) exercise.raiseStage = 'rest';
      else if (activeShoulder >= 75) exercise.raiseStage = 'peak';
      else exercise.raiseStage = 'raising';
    }
  } else if (exerciseType === 'jumping_jacks') {
    const legRatio = calculateLegSeparationRatio(landmarks, minVisibility);
    exercise.legSeparationRatio = legRatio;

    const activeShoulder =
      smoothed.leftShoulder !== null && smoothed.rightShoulder !== null
        ? (smoothed.leftShoulder + smoothed.rightShoulder) / 2
        : (smoothed.leftShoulder ?? smoothed.rightShoulder);

    if (activeShoulder !== null && legRatio !== null) {
      if (activeShoulder >= 120 && legRatio >= 1.45) {
        exercise.jumpingJackStage = 'open';
      } else if (activeShoulder <= 45 && legRatio <= 1.25) {
        exercise.jumpingJackStage = 'closed';
      } else {
        exercise.jumpingJackStage = 'transition';
      }
    }
  } else if (exerciseType === 'plank') {
    exercise.plankAlignmentState = alignmentCondition;
  }

  return {
    raw,
    smoothed,
    visibility,
    exercise,
    timestamp,
  };
}
