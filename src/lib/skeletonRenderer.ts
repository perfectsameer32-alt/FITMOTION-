/**
 * FITMOTION Skeleton Overlay Renderer
 *
 * Draws MediaPipe pose landmarks and connections onto a canvas
 * overlaid on the mirrored webcam feed with real-time, segment-level
 * Red / Green / Yellow posture feedback:
 * - GREEN:  Sufficient visibility & acceptable biomechanical alignment
 * - RED:    Specific joint / segment involved in a detected form error
 * - YELLOW: Insufficient landmark visibility or uncertain measurement
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { POSE_CONNECTIONS, KEY_JOINTS } from './poseDetectionService';
import type { FormAnalysisResult } from './formAnalysisService';
import type { BiomechanicsFrameResult } from './biomechanicsService';

// ── Render config ─────────────────────────────────────────────────────

const LANDMARK_RADIUS = 3;
const KEY_JOINT_RADIUS = 5;
const CONNECTION_WIDTH = 2.5;
const DRAW_VISIBILITY_MIN = 0.25;
const RELIABLE_VISIBILITY_THRESHOLD = 0.5;

type SegmentStatus = 'good' | 'error' | 'uncertain';

const STATUS_COLORS: Record<
  SegmentStatus,
  { line: string; keyLine: string; joint: string }
> = {
  good: {
    line: 'rgba(34, 197, 94, 0.72)',
    keyLine: 'rgba(34, 197, 94, 0.92)',
    joint: '#22c55e',
  },
  error: {
    line: 'rgba(239, 68, 68, 0.9)',
    keyLine: 'rgba(239, 68, 68, 1)',
    joint: '#ef4444',
  },
  uncertain: {
    line: 'rgba(250, 204, 21, 0.72)',
    keyLine: 'rgba(250, 204, 21, 0.9)',
    joint: '#facc15',
  },
};

const OUTLINE_COLOR = 'rgba(0, 0, 0, 0.65)';

export interface SkeletonRenderContext {
  formAnalysis?: FormAnalysisResult | null;
  biomechanics?: BiomechanicsFrameResult | null;
}

function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/**
 * Maps temporally-persisted FormAnalysisResult issues to specific
 * affected MediaPipe landmark indices and connecting segment edges.
 */
export function buildAffectedSegmentMap(formAnalysis?: FormAnalysisResult | null): {
  errorJoints: Set<number>;
  errorEdges: Set<string>;
} {
  const errorJoints = new Set<number>();
  const errorEdges = new Set<string>();

  if (!formAnalysis || formAnalysis.status !== 'NEEDS_CORRECTION') {
    return { errorJoints, errorEdges };
  }

  const addJoints = (ids: number[]) => {
    for (const id of ids) errorJoints.add(id);
  };
  const addEdges = (pairs: [number, number][]) => {
    for (const [a, b] of pairs) errorEdges.add(edgeKey(a, b));
  };

  for (const issue of formAnalysis.issues) {
    switch (issue.id) {
      // ── Squats ───────────────────────────────────────────────────────
      case 'squat_knee_valgus':
        addJoints([25, 26]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
          [25, 26],
        ]);
        break;
      case 'squat_excessive_torso_lean':
      case 'squat_moderate_torso_lean':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;
      case 'squat_shallow_depth':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;

      // ── Push-ups ─────────────────────────────────────────────────────
      case 'pushup_hip_sagging':
      case 'pushup_hip_piked':
        addJoints([11, 12, 23, 24, 27, 28]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
          [23, 25],
          [24, 26],
          [25, 27],
          [26, 28],
        ]);
        break;
      case 'pushup_elbow_flare':
        addJoints([11, 12, 13, 14]);
        addEdges([
          [11, 13],
          [12, 14],
        ]);
        break;
      case 'pushup_shallow_depth':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;

      // ── Bicep Curls ──────────────────────────────────────────────────
      case 'curl_elbow_drift':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'curl_torso_swing':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;
      case 'curl_incomplete_extension':
        addJoints([13, 14, 15, 16]);
        addEdges([
          [13, 15],
          [14, 16],
        ]);
        break;

      // ── Lunges ───────────────────────────────────────────────────────
      case 'lunge_shallow_depth':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;
      case 'lunge_torso_lean':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;

      // ── Shoulder Press ───────────────────────────────────────────────
      case 'press_incomplete_extension':
      case 'press_uneven_arms':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'press_back_arch':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;

      // ── Lateral Raises ───────────────────────────────────────────────
      case 'raise_elbow_bend':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'raise_asymmetry':
        addJoints([11, 12, 13, 14]);
        addEdges([
          [11, 12],
          [11, 13],
          [12, 14],
        ]);
        break;
      case 'raise_torso_swing':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;

      // ── Jumping Jacks ────────────────────────────────────────────────
      case 'jack_low_arms':
      case 'jack_asymmetry':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'jack_narrow_legs':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;

      // ── Plank ────────────────────────────────────────────────────────
      case 'plank_hip_sagging':
      case 'plank_hip_piked':
        addJoints([11, 12, 23, 24, 25, 26, 27, 28]);
        addEdges([
          [11, 23],
          [12, 24],
          [23, 25],
          [24, 26],
          [25, 27],
          [26, 28],
          [23, 24],
        ]);
        break;

      // ── Yoga: Tree Pose ──────────────────────────────────────────────
      case 'tree_bent_standing_leg':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;
      case 'tree_foot_on_knee':
        addJoints([25, 26, 27, 28]);
        addEdges([
          [25, 27],
          [26, 28],
        ]);
        break;
      case 'tree_torso_tilt':
      case 'tree_hip_hike':
      case 'tree_uneven_shoulders':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 12],
          [11, 23],
          [12, 24],
          [23, 24],
        ]);
        break;

      // ── Yoga: Warrior II ─────────────────────────────────────────────
      case 'warrior2_shallow_front_knee':
      case 'warrior2_bent_back_leg':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;
      case 'warrior2_dropped_arms':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'warrior2_torso_lean':
      case 'warrior2_uneven_hips':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 12],
          [11, 23],
          [12, 24],
          [23, 24],
        ]);
        break;

      // ── Yoga: Downward Facing Dog ────────────────────────────────────
      case 'downdog_collapsed_hips':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [23, 24],
        ]);
        break;
      case 'downdog_bent_elbows':
      case 'downdog_closed_shoulders':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'downdog_bent_knees':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;

      // ── Yoga: Cobra Pose ─────────────────────────────────────────────
      case 'cobra_locked_arms':
        addJoints([11, 12, 13, 14, 15, 16]);
        addEdges([
          [11, 13],
          [13, 15],
          [12, 14],
          [14, 16],
        ]);
        break;
      case 'cobra_excessive_hyperextension':
      case 'cobra_flat_prone':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;

      // ── Yoga: Child's Pose ───────────────────────────────────────────
      case 'child_hips_too_high':
        addJoints([23, 24, 25, 26, 27, 28]);
        addEdges([
          [23, 25],
          [25, 27],
          [24, 26],
          [26, 28],
        ]);
        break;
      case 'child_upright_torso':
        addJoints([11, 12, 23, 24]);
        addEdges([
          [11, 23],
          [12, 24],
          [11, 12],
          [23, 24],
        ]);
        break;

      default:
        break;
    }
  }

  return { errorJoints, errorEdges };
}

// ── Main draw function ────────────────────────────────────────────────

/**
 * Draw the pose skeleton onto `ctx` with segment-level Red/Green/Yellow status.
 *
 * Because the webcam is CSS-mirrored (`-scale-x-100`), we mirror the
 * normalised X coordinates so the drawn skeleton aligns with the
 * mirrored video.
 */
export function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  renderContext?: SkeletonRenderContext,
): void {
  ctx.clearRect(0, 0, width, height);

  if (!landmarks || landmarks.length === 0) return;

  const formAnalysis = renderContext?.formAnalysis ?? null;
  const globalInsufficient =
    !formAnalysis ||
    formAnalysis.status === 'INSUFFICIENT_VISIBILITY' ||
    formAnalysis.scoreConfidence <= 0;

  const { errorJoints, errorEdges } = buildAffectedSegmentMap(formAnalysis);

  const toPixel = (lm: NormalizedLandmark) => ({
    x: (1 - lm.x) * width,
    y: lm.y * height,
  });

  // 1. Draw connections first (behind joints)
  for (const [idxA, idxB] of POSE_CONNECTIONS) {
    const lmA = landmarks[idxA];
    const lmB = landmarks[idxB];
    if (!lmA || !lmB) continue;

    const visA = lmA.visibility ?? 0;
    const visB = lmB.visibility ?? 0;
    if (visA < DRAW_VISIBILITY_MIN || visB < DRAW_VISIBILITY_MIN) continue;

    const key = edgeKey(idxA, idxB);
    const isReliable =
      !globalInsufficient &&
      visA >= RELIABLE_VISIBILITY_THRESHOLD &&
      visB >= RELIABLE_VISIBILITY_THRESHOLD;

    let status: SegmentStatus;
    if (!isReliable) {
      status = 'uncertain';
    } else if (errorEdges.has(key)) {
      status = 'error';
    } else {
      status = 'good';
    }

    const a = toPixel(lmA);
    const b = toPixel(lmB);
    const isKey = KEY_JOINTS.has(idxA) || KEY_JOINTS.has(idxB);
    const palette = STATUS_COLORS[status];

    ctx.strokeStyle = isKey ? palette.keyLine : palette.line;
    ctx.lineWidth =
      status === 'error'
        ? CONNECTION_WIDTH + 2.5
        : isKey
          ? CONNECTION_WIDTH + 1
          : CONNECTION_WIDTH;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // 2. Draw joint markers on top
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    const vis = lm?.visibility ?? 0;
    if (!lm || vis < DRAW_VISIBILITY_MIN) continue;

    const isReliable = !globalInsufficient && vis >= RELIABLE_VISIBILITY_THRESHOLD;
    let status: SegmentStatus;
    if (!isReliable) {
      status = 'uncertain';
    } else if (errorJoints.has(i)) {
      status = 'error';
    } else {
      status = 'good';
    }

    const p = toPixel(lm);
    const isKey = KEY_JOINTS.has(i);
    const radius =
      status === 'error'
        ? KEY_JOINT_RADIUS + 1.5
        : isKey
          ? KEY_JOINT_RADIUS
          : LANDMARK_RADIUS;

    // Dark outline for contrast
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius + 1.2, 0, Math.PI * 2);
    ctx.fillStyle = OUTLINE_COLOR;
    ctx.fill();

    // Status-colored fill
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = STATUS_COLORS[status].joint;
    ctx.fill();
  }
}

/**
 * Clear all drawings from the canvas.
 */
export function clearOverlay(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height);
}
