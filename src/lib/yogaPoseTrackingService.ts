/**
 * FITMOTION AI Yoga Studio — Real-Time Static-Pose Tracking & Hold Engine
 *
 * Dedicated posture evaluation, confidence scoring, form correction,
 * and valid-hold timer for 5 yoga poses using actual MediaPipe landmarks:
 * 1. Tree Pose (Vrksasana)
 * 2. Warrior II (Virabhadrasana II)
 * 3. Downward Facing Dog (Adho Mukha Svanasana)
 * 4. Cobra Pose (Bhujangasana)
 * 5. Child's Pose (Balasana)
 *
 * Intentionally separate from the gym repetition state machine.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  BiomechanicsFrameResult,
  DEFAULT_VISIBILITY_THRESHOLD,
  POSE_LANDMARK_INDEX,
  isValidLandmark,
  normalizeExerciseSlug,
} from './biomechanicsService';
import {
  FormAnalysisResult,
  FormIssue,
  FormIssuePersistenceTracker,
  calculateFormScore,
} from './formAnalysisService';

export type YogaPoseType =
  | 'tree_pose'
  | 'warrior_ii'
  | 'downward_facing_dog'
  | 'cobra_pose'
  | 'childs_pose';

export const YOGA_POSE_SLUGS: readonly YogaPoseType[] = [
  'tree_pose',
  'warrior_ii',
  'downward_facing_dog',
  'cobra_pose',
  'childs_pose',
] as const;

export type YogaTrackingState =
  | 'NOT_DETECTED'
  | 'ENTERING_POSE'
  | 'POSE_CORRECT'
  | 'POSE_INCORRECT'
  | 'LOW_CONFIDENCE';

export interface YogaPoseMeasurement {
  label: string;
  value: string;
  target: string;
  status: 'good' | 'warn' | 'uncertain';
}

export interface YogaPoseEvaluation {
  pose: YogaPoseType;
  state: YogaTrackingState;
  formScore: number | null;
  confidenceScore: number; // 0 - 100
  issues: FormIssue[];
  primaryInstruction: string;
  measurements: YogaPoseMeasurement[];
  validHoldDurationMs: number;
  totalElapsedMs: number;
  isHoldPausedByUser: boolean;
  isTimerRunning: boolean;
  timestamp: number;
}

export function normalizeYogaPoseSlug(slug: string): YogaPoseType | null {
  const norm = normalizeExerciseSlug(slug);
  if (
    norm === 'tree_pose' ||
    norm === 'warrior_ii' ||
    norm === 'downward_facing_dog' ||
    norm === 'cobra_pose' ||
    norm === 'childs_pose'
  ) {
    return norm;
  }
  return null;
}

export function isYogaPoseSlug(slug: string): boolean {
  return normalizeYogaPoseSlug(slug) !== null;
}

interface PoseEvalOutput {
  inPoseGeometry: boolean;
  lowConfidence: boolean;
  confidenceScore: number;
  issues: FormIssue[];
  measurements: YogaPoseMeasurement[];
  entryPrompt: string;
}

function computeLandmarkConfidence(
  landmarks: NormalizedLandmark[],
  indices: number[],
): number {
  let sum = 0;
  let count = 0;
  for (const idx of indices) {
    const lm = landmarks[idx];
    if (lm && Number.isFinite(lm.x) && Number.isFinite(lm.y)) {
      sum += lm.visibility ?? 0.85;
      count += 1;
    }
  }
  if (count === 0) return 0;
  return Math.round((sum / count) * 100);
}

// ── Individual Yoga Pose Evaluators ───────────────────────────────────

function evaluateTreePose(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): PoseEvalOutput {
  const req = [
    POSE_LANDMARK_INDEX.LEFT_SHOULDER,
    POSE_LANDMARK_INDEX.RIGHT_SHOULDER,
    POSE_LANDMARK_INDEX.LEFT_HIP,
    POSE_LANDMARK_INDEX.RIGHT_HIP,
    POSE_LANDMARK_INDEX.LEFT_KNEE,
    POSE_LANDMARK_INDEX.RIGHT_KNEE,
    POSE_LANDMARK_INDEX.LEFT_ANKLE,
    POSE_LANDMARK_INDEX.RIGHT_ANKLE,
  ];
  const confidenceScore = computeLandmarkConfidence(landmarks, req);
  const allValid = req.every((i) => isValidLandmark(landmarks[i], DEFAULT_VISIBILITY_THRESHOLD));

  const { leftKnee, rightKnee, torsoInclination } = frame.smoothed;

  if (!allValid || leftKnee === null || rightKnee === null || confidenceScore < 50) {
    return {
      inPoseGeometry: false,
      lowConfidence: true,
      confidenceScore,
      issues: [],
      measurements: [
        { label: 'Standing Leg', value: '--', target: '≥160°', status: 'uncertain' },
        { label: 'Raised Leg', value: '--', target: '≤135°', status: 'uncertain' },
        { label: 'Torso Upright', value: '--', target: '≤18°', status: 'uncertain' },
      ],
      entryPrompt: 'Step back so your full body from head to ankles is visible.',
    };
  }

  const lAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];
  const rAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];
  const lKneeLm = landmarks[POSE_LANDMARK_INDEX.LEFT_KNEE];
  const rKneeLm = landmarks[POSE_LANDMARK_INDEX.RIGHT_KNEE];
  const lHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const rHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];
  const lSh = landmarks[POSE_LANDMARK_INDEX.LEFT_SHOULDER];
  const rSh = landmarks[POSE_LANDMARK_INDEX.RIGHT_SHOULDER];

  // Determine which leg is raised (higher ankle = smaller normalized Y, or significantly more bent knee)
  const leftIsStanding = lAnkle.y >= rAnkle.y;
  const standingKneeAngle = leftIsStanding ? leftKnee : rightKnee;
  const raisedKneeAngle = leftIsStanding ? rightKnee : leftKnee;
  const standingAnkleY = leftIsStanding ? lAnkle.y : rAnkle.y;
  const raisedAnkleY = leftIsStanding ? rAnkle.y : lAnkle.y;
  const standingKneeY = leftIsStanding ? lKneeLm.y : rKneeLm.y;

  // Smaller Y = higher up in frame
  const ankleLiftDelta = standingAnkleY - raisedAnkleY;
  const isBalancingOnOneLeg = ankleLiftDelta >= 0.04 || raisedKneeAngle <= 135;

  const hipTilt = Math.abs(lHip.y - rHip.y);
  const shoulderTilt = Math.abs(lSh.y - rSh.y);
  const torso = torsoInclination ?? 0;

  const measurements: YogaPoseMeasurement[] = [
    {
      label: 'Standing Knee',
      value: `${standingKneeAngle}°`,
      target: '≥160°',
      status: standingKneeAngle >= 160 ? 'good' : 'warn',
    },
    {
      label: 'Raised Knee',
      value: `${raisedKneeAngle}°`,
      target: '≤135°',
      status: isBalancingOnOneLeg ? 'good' : 'warn',
    },
    {
      label: 'Torso Lean',
      value: `${torso}°`,
      target: '≤18°',
      status: torso <= 18 ? 'good' : 'warn',
    },
    {
      label: 'Hip Level',
      value: hipTilt <= 0.06 ? 'Level' : 'Tilted',
      target: 'Level',
      status: hipTilt <= 0.06 ? 'good' : 'warn',
    },
  ];

  if (!isBalancingOnOneLeg) {
    return {
      inPoseGeometry: false,
      lowConfidence: false,
      confidenceScore,
      issues: [],
      measurements,
      entryPrompt: 'Lift one foot onto your inner calf or thigh to enter Tree Pose.',
    };
  }

  const issues: FormIssue[] = [];

  if (standingKneeAngle < 160) {
    issues.push({
      id: 'tree_bent_standing_leg',
      name: 'Bent Standing Leg',
      severity: 'medium',
      instruction: 'Straighten your standing leg without locking the knee.',
      measuredValue: `${standingKneeAngle}°`,
      targetValue: '≥160°',
    });
  }

  // Foot resting directly on the side of the standing knee joint
  if (Math.abs(raisedAnkleY - standingKneeY) <= 0.032) {
    issues.push({
      id: 'tree_foot_on_knee',
      name: 'Foot Resting on Knee',
      severity: 'high',
      instruction: 'Place your lifted foot on your inner thigh or calf, not on the knee joint.',
    });
  }

  if (hipTilt > 0.06) {
    issues.push({
      id: 'tree_hip_hike',
      name: 'Uneven Hips',
      severity: 'medium',
      instruction: 'Keep your hips level and draw your standing hip inward.',
    });
  }

  if (shoulderTilt > 0.05) {
    issues.push({
      id: 'tree_uneven_shoulders',
      name: 'Uneven Shoulders',
      severity: 'low',
      instruction: 'Keep your shoulders level and relaxed away from your ears.',
    });
  }

  if (torso > 18) {
    issues.push({
      id: 'tree_torso_tilt',
      name: 'Torso Leaning',
      severity: 'medium',
      instruction: 'Lengthen your spine upright and fix your gaze on a steady point.',
      measuredValue: `${torso}°`,
      targetValue: '≤18°',
    });
  }

  return {
    inPoseGeometry: true,
    lowConfidence: false,
    confidenceScore,
    issues,
    measurements,
    entryPrompt: 'Hold Tree Pose steadily.',
  };
}

function evaluateWarriorII(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): PoseEvalOutput {
  const req = [
    POSE_LANDMARK_INDEX.LEFT_SHOULDER,
    POSE_LANDMARK_INDEX.RIGHT_SHOULDER,
    POSE_LANDMARK_INDEX.LEFT_ELBOW,
    POSE_LANDMARK_INDEX.RIGHT_ELBOW,
    POSE_LANDMARK_INDEX.LEFT_WRIST,
    POSE_LANDMARK_INDEX.RIGHT_WRIST,
    POSE_LANDMARK_INDEX.LEFT_HIP,
    POSE_LANDMARK_INDEX.RIGHT_HIP,
    POSE_LANDMARK_INDEX.LEFT_KNEE,
    POSE_LANDMARK_INDEX.RIGHT_KNEE,
    POSE_LANDMARK_INDEX.LEFT_ANKLE,
    POSE_LANDMARK_INDEX.RIGHT_ANKLE,
  ];
  const confidenceScore = computeLandmarkConfidence(landmarks, req);
  const allValid = req.every((i) => isValidLandmark(landmarks[i], DEFAULT_VISIBILITY_THRESHOLD));

  const { leftKnee, rightKnee, leftShoulder, rightShoulder, torsoInclination } = frame.smoothed;

  if (
    !allValid ||
    leftKnee === null ||
    rightKnee === null ||
    leftShoulder === null ||
    rightShoulder === null ||
    confidenceScore < 50
  ) {
    return {
      inPoseGeometry: false,
      lowConfidence: true,
      confidenceScore,
      issues: [],
      measurements: [
        { label: 'Front Knee', value: '--', target: '85°–125°', status: 'uncertain' },
        { label: 'Rear Knee', value: '--', target: '≥155°', status: 'uncertain' },
        { label: 'Arm Height', value: '--', target: '70°–115°', status: 'uncertain' },
      ],
      entryPrompt: 'Step back so both extended arms and wide-stance legs are visible.',
    };
  }

  const frontKnee = Math.min(leftKnee, rightKnee);
  const rearKnee = Math.max(leftKnee, rightKnee);
  const avgArmAngle = Math.round((leftShoulder + rightShoulder) / 2);
  const torso = torsoInclination ?? 0;

  const lHip = landmarks[POSE_LANDMARK_INDEX.LEFT_HIP];
  const rHip = landmarks[POSE_LANDMARK_INDEX.RIGHT_HIP];
  const lAnkle = landmarks[POSE_LANDMARK_INDEX.LEFT_ANKLE];
  const rAnkle = landmarks[POSE_LANDMARK_INDEX.RIGHT_ANKLE];
  const stanceWidth = Math.abs(lAnkle.x - rAnkle.x);
  const hipTilt = Math.abs(lHip.y - rHip.y);

  const inStance = stanceWidth >= 0.18 && frontKnee <= 145;

  const measurements: YogaPoseMeasurement[] = [
    {
      label: 'Front Knee',
      value: `${frontKnee}°`,
      target: '85°–125°',
      status: frontKnee >= 85 && frontKnee <= 125 ? 'good' : 'warn',
    },
    {
      label: 'Rear Knee',
      value: `${rearKnee}°`,
      target: '≥155°',
      status: rearKnee >= 155 ? 'good' : 'warn',
    },
    {
      label: 'Arm Alignment',
      value: `${avgArmAngle}°`,
      target: '70°–115°',
      status: leftShoulder >= 70 && rightShoulder >= 70 && leftShoulder <= 115 && rightShoulder <= 115 ? 'good' : 'warn',
    },
    {
      label: 'Torso Lean',
      value: `${torso}°`,
      target: '≤18°',
      status: torso <= 18 ? 'good' : 'warn',
    },
  ];

  if (!inStance) {
    return {
      inPoseGeometry: false,
      lowConfidence: false,
      confidenceScore,
      issues: [],
      measurements,
      entryPrompt: 'Step your feet wide and bend your front knee to enter Warrior II.',
    };
  }

  const issues: FormIssue[] = [];

  if (frontKnee > 125) {
    issues.push({
      id: 'warrior2_shallow_front_knee',
      name: 'Shallow Front Knee Bend',
      severity: 'medium',
      instruction: 'Bend your front knee deeper toward 90 degrees over your ankle.',
      measuredValue: `${frontKnee}°`,
      targetValue: '85°–125°',
    });
  }

  if (rearKnee < 155) {
    issues.push({
      id: 'warrior2_bent_back_leg',
      name: 'Bent Back Leg',
      severity: 'medium',
      instruction: 'Straighten and press firmly through your back leg.',
      measuredValue: `${rearKnee}°`,
      targetValue: '≥155°',
    });
  }

  if (leftShoulder < 70 || rightShoulder < 70 || leftShoulder > 118 || rightShoulder > 118) {
    issues.push({
      id: 'warrior2_dropped_arms',
      name: 'Arms Not Level at Shoulder Height',
      severity: 'low',
      instruction: 'Extend both arms parallel to the floor at shoulder height.',
      measuredValue: `${avgArmAngle}°`,
      targetValue: '70°–115°',
    });
  }

  if (hipTilt > 0.06) {
    issues.push({
      id: 'warrior2_uneven_hips',
      name: 'Uneven Hips',
      severity: 'low',
      instruction: 'Keep your hips level and centered between both feet.',
    });
  }

  if (torso > 18) {
    issues.push({
      id: 'warrior2_torso_lean',
      name: 'Torso Leaning Forward',
      severity: 'medium',
      instruction: 'Stack your shoulders directly above your hips.',
      measuredValue: `${torso}°`,
      targetValue: '≤18°',
    });
  }

  return {
    inPoseGeometry: true,
    lowConfidence: false,
    confidenceScore,
    issues,
    measurements,
    entryPrompt: 'Hold Warrior II with strong legs and level arms.',
  };
}

function resolveBestSide(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): { side: 'left' | 'right'; knee: number | null; hip: number | null; elbow: number | null; shoulder: number | null; conf: number } | null {
  const lIdx = [
    POSE_LANDMARK_INDEX.LEFT_SHOULDER,
    POSE_LANDMARK_INDEX.LEFT_ELBOW,
    POSE_LANDMARK_INDEX.LEFT_WRIST,
    POSE_LANDMARK_INDEX.LEFT_HIP,
    POSE_LANDMARK_INDEX.LEFT_KNEE,
    POSE_LANDMARK_INDEX.LEFT_ANKLE,
  ];
  const rIdx = [
    POSE_LANDMARK_INDEX.RIGHT_SHOULDER,
    POSE_LANDMARK_INDEX.RIGHT_ELBOW,
    POSE_LANDMARK_INDEX.RIGHT_WRIST,
    POSE_LANDMARK_INDEX.RIGHT_HIP,
    POSE_LANDMARK_INDEX.RIGHT_KNEE,
    POSE_LANDMARK_INDEX.RIGHT_ANKLE,
  ];

  const lValid = lIdx.every((i) => isValidLandmark(landmarks[i], DEFAULT_VISIBILITY_THRESHOLD));
  const rValid = rIdx.every((i) => isValidLandmark(landmarks[i], DEFAULT_VISIBILITY_THRESHOLD));

  const lConf = computeLandmarkConfidence(landmarks, lIdx);
  const rConf = computeLandmarkConfidence(landmarks, rIdx);

  if (!lValid && !rValid) return null;
  if (lValid && (!rValid || lConf >= rConf)) {
    return {
      side: 'left',
      knee: frame.smoothed.leftKnee,
      hip: frame.smoothed.leftHip,
      elbow: frame.smoothed.leftElbow,
      shoulder: frame.smoothed.leftShoulder,
      conf: lConf,
    };
  }
  return {
    side: 'right',
    knee: frame.smoothed.rightKnee,
    hip: frame.smoothed.rightHip,
    elbow: frame.smoothed.rightElbow,
    shoulder: frame.smoothed.rightShoulder,
    conf: rConf,
  };
}

function evaluateDownwardDog(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): PoseEvalOutput {
  const sideData = resolveBestSide(landmarks, frame);
  if (!sideData || sideData.hip === null || sideData.shoulder === null || sideData.elbow === null || sideData.knee === null || sideData.conf < 50) {
    return {
      inPoseGeometry: false,
      lowConfidence: true,
      confidenceScore: sideData?.conf ?? 0,
      issues: [],
      measurements: [
        { label: 'Hip Hinge', value: '--', target: '65°–115°', status: 'uncertain' },
        { label: 'Shoulder Open', value: '--', target: '≥140°', status: 'uncertain' },
        { label: 'Knee Extension', value: '--', target: '≥145°', status: 'uncertain' },
      ],
      entryPrompt: 'Position your mat sideways so your hands, hips, and heels are visible.',
    };
  }

  const shIdx = sideData.side === 'left' ? POSE_LANDMARK_INDEX.LEFT_SHOULDER : POSE_LANDMARK_INDEX.RIGHT_SHOULDER;
  const hipIdx = sideData.side === 'left' ? POSE_LANDMARK_INDEX.LEFT_HIP : POSE_LANDMARK_INDEX.RIGHT_HIP;
  const ankIdx = sideData.side === 'left' ? POSE_LANDMARK_INDEX.LEFT_ANKLE : POSE_LANDMARK_INDEX.RIGHT_ANKLE;

  const sh = landmarks[shIdx];
  const hip = landmarks[hipIdx];
  const ank = landmarks[ankIdx];

  // Hips elevated above both shoulders and ankles (smaller Y = higher)
  const hipsElevated = hip.y < sh.y - 0.04 && hip.y < ank.y - 0.04;
  const torso = frame.smoothed.torsoInclination;
  const bothSidesSymDiff =
    frame.smoothed.leftHip !== null && frame.smoothed.rightHip !== null
      ? Math.round(Math.abs(frame.smoothed.leftHip - frame.smoothed.rightHip))
      : null;

  const measurements: YogaPoseMeasurement[] = [
    {
      label: 'Hip Angle',
      value: `${sideData.hip}°`,
      target: '65°–115°',
      status: sideData.hip >= 65 && sideData.hip <= 115 ? 'good' : 'warn',
    },
    {
      label: 'Shoulder Angle',
      value: `${sideData.shoulder}°`,
      target: '≥140°',
      status: sideData.shoulder >= 140 ? 'good' : 'warn',
    },
    {
      label: 'Torso Alignment',
      value: torso !== null ? `${torso}°` : '--',
      target: '30°–70°',
      status: torso === null ? 'uncertain' : torso >= 30 && torso <= 75 ? 'good' : 'warn',
    },
    {
      label: 'Knee Extension',
      value: `${sideData.knee}°`,
      target: '≥145°',
      status: sideData.knee >= 145 ? 'good' : 'warn',
    },
    ...(bothSidesSymDiff !== null
      ? [{
          label: 'L/R Symmetry',
          value: `Δ${bothSidesSymDiff}°`,
          target: '≤15°',
          status: (bothSidesSymDiff <= 15 ? 'good' : 'warn') as 'good' | 'warn',
        }]
      : []),
  ];

  if (!hipsElevated) {
    return {
      inPoseGeometry: false,
      lowConfidence: false,
      confidenceScore: sideData.conf,
      issues: [],
      measurements,
      entryPrompt: 'Lift your hips up and back into an inverted V for Downward Dog.',
    };
  }

  const issues: FormIssue[] = [];

  if (sideData.hip > 115) {
    issues.push({
      id: 'downdog_collapsed_hips',
      name: 'Hips Too Low',
      severity: 'medium',
      instruction: 'Lift your hips slightly higher and press your chest toward your thighs.',
      measuredValue: `${sideData.hip}°`,
      targetValue: '65°–115°',
    });
  }

  if (sideData.shoulder < 140) {
    issues.push({
      id: 'downdog_closed_shoulders',
      name: 'Closed Shoulder Angle',
      severity: 'medium',
      instruction: 'Press through your palms to lengthen your arms and open your shoulders.',
      measuredValue: `${sideData.shoulder}°`,
      targetValue: '≥140°',
    });
  }

  if (sideData.elbow < 150) {
    issues.push({
      id: 'downdog_bent_elbows',
      name: 'Bent Elbows',
      severity: 'low',
      instruction: 'Straighten your arms firmly while keeping your shoulders relaxed.',
      measuredValue: `${sideData.elbow}°`,
      targetValue: '≥150°',
    });
  }

  if (sideData.knee < 140) {
    issues.push({
      id: 'downdog_bent_knees',
      name: 'Deeply Bent Knees',
      severity: 'low',
      instruction: 'Gently reach your heels toward the mat as your hamstrings lengthen.',
      measuredValue: `${sideData.knee}°`,
      targetValue: '≥145°',
    });
  }

  return {
    inPoseGeometry: true,
    lowConfidence: false,
    confidenceScore: sideData.conf,
    issues,
    measurements,
    entryPrompt: 'Hold Downward Facing Dog with a long spine.',
  };
}

function evaluateCobraPose(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): PoseEvalOutput {
  const sideData = resolveBestSide(landmarks, frame);
  const { torsoInclination, bodyAlignment } = frame.smoothed;

  if (!sideData || sideData.elbow === null || torsoInclination === null || bodyAlignment === null || sideData.conf < 50) {
    return {
      inPoseGeometry: false,
      lowConfidence: true,
      confidenceScore: sideData?.conf ?? 0,
      issues: [],
      measurements: [
        { label: 'Chest Elevation', value: '--', target: '35°–80°', status: 'uncertain' },
        { label: 'Elbow Angle', value: '--', target: '100°–168°', status: 'uncertain' },
        { label: 'Body Arc', value: '--', target: '115°–155°', status: 'uncertain' },
      ],
      entryPrompt: 'Lie face down sideways to the camera so shoulders, elbows, and hips are visible.',
    };
  }

  const shIdx = sideData.side === 'left' ? POSE_LANDMARK_INDEX.LEFT_SHOULDER : POSE_LANDMARK_INDEX.RIGHT_SHOULDER;
  const hipIdx = sideData.side === 'left' ? POSE_LANDMARK_INDEX.LEFT_HIP : POSE_LANDMARK_INDEX.RIGHT_HIP;
  const sh = landmarks[shIdx];
  const hip = landmarks[hipIdx];

  // Prone Cobra: shoulders are lifted higher (smaller Y) than hips, and torso is not upright standing
  const isProneElevated = sh.y < hip.y - 0.03 && torsoInclination >= 30;

  const measurements: YogaPoseMeasurement[] = [
    {
      label: 'Torso Elevation',
      value: `${torsoInclination}°`,
      target: '35°–80°',
      status: torsoInclination >= 35 && torsoInclination <= 80 ? 'good' : 'warn',
    },
    {
      label: 'Elbow Angle',
      value: `${sideData.elbow}°`,
      target: '100°–168°',
      status: sideData.elbow >= 100 && sideData.elbow <= 168 ? 'good' : 'warn',
    },
    {
      label: 'Body Alignment',
      value: `${bodyAlignment}°`,
      target: '115°–155°',
      status: bodyAlignment >= 115 && bodyAlignment <= 155 ? 'good' : 'warn',
    },
  ];

  if (!isProneElevated) {
    return {
      inPoseGeometry: false,
      lowConfidence: false,
      confidenceScore: sideData.conf,
      issues: [],
      measurements,
      entryPrompt: 'Lie prone and lift your chest gently using your upper back for Cobra Pose.',
    };
  }

  const issues: FormIssue[] = [];

  if (sideData.elbow > 170) {
    issues.push({
      id: 'cobra_locked_arms',
      name: 'Locked Elbows',
      severity: 'medium',
      instruction: 'Keep a soft bend in your elbows and hug them close to your ribs.',
      measuredValue: `${sideData.elbow}°`,
      targetValue: '100°–168°',
    });
  }

  if (bodyAlignment < 110) {
    issues.push({
      id: 'cobra_excessive_hyperextension',
      name: 'Excessive Back Compression',
      severity: 'high',
      instruction: 'Lower your chest slightly to avoid compressing your lower back.',
      measuredValue: `${bodyAlignment}°`,
      targetValue: '115°–155°',
    });
  } else if (bodyAlignment > 165) {
    issues.push({
      id: 'cobra_flat_prone',
      name: 'Minimal Chest Lift',
      severity: 'low',
      instruction: 'Lift your chest gently off the mat while relaxing your shoulders.',
      measuredValue: `${bodyAlignment}°`,
      targetValue: '115°–155°',
    });
  }

  return {
    inPoseGeometry: true,
    lowConfidence: false,
    confidenceScore: sideData.conf,
    issues,
    measurements,
    entryPrompt: 'Hold Cobra Pose with soft elbows and relaxed shoulders.',
  };
}

function evaluateChildsPose(
  landmarks: NormalizedLandmark[],
  frame: BiomechanicsFrameResult,
): PoseEvalOutput {
  const sideData = resolveBestSide(landmarks, frame);
  const { torsoInclination } = frame.smoothed;

  if (!sideData || sideData.hip === null || sideData.knee === null || torsoInclination === null || sideData.conf < 50) {
    return {
      inPoseGeometry: false,
      lowConfidence: true,
      confidenceScore: sideData?.conf ?? 0,
      issues: [],
      measurements: [
        { label: 'Hip Flexion', value: '--', target: '≤70°', status: 'uncertain' },
        { label: 'Knee Flexion', value: '--', target: '≤75°', status: 'uncertain' },
        { label: 'Torso Fold', value: '--', target: '≥50°', status: 'uncertain' },
      ],
      entryPrompt: "Kneel sideways to the camera and fold forward into Child's Pose.",
    };
  }

  const inKneelingFold = sideData.knee <= 95 && torsoInclination >= 42;

  const measurements: YogaPoseMeasurement[] = [
    {
      label: 'Hip Flexion',
      value: `${sideData.hip}°`,
      target: '≤70°',
      status: sideData.hip <= 70 ? 'good' : 'warn',
    },
    {
      label: 'Knee Flexion',
      value: `${sideData.knee}°`,
      target: '≤75°',
      status: sideData.knee <= 75 ? 'good' : 'warn',
    },
    {
      label: 'Torso Fold',
      value: `${torsoInclination}°`,
      target: '≥50°',
      status: torsoInclination >= 50 ? 'good' : 'warn',
    },
  ];

  if (!inKneelingFold) {
    return {
      inPoseGeometry: false,
      lowConfidence: false,
      confidenceScore: sideData.conf,
      issues: [],
      measurements,
      entryPrompt: "Sit your hips back toward your heels and fold forward into Child's Pose.",
    };
  }

  const issues: FormIssue[] = [];

  if (sideData.hip > 70 || sideData.knee > 75) {
    issues.push({
      id: 'child_hips_too_high',
      name: 'Hips Elevated Above Heels',
      severity: 'low',
      instruction: 'Settle your hips gently back toward your heels.',
      measuredValue: `${sideData.hip}°`,
      targetValue: '≤70°',
    });
  }

  if (torsoInclination < 50) {
    issues.push({
      id: 'child_upright_torso',
      name: 'Torso Not Folded',
      severity: 'low',
      instruction: 'Rest your forehead down and fold your torso softly over your thighs.',
      measuredValue: `${torsoInclination}°`,
      targetValue: '≥50°',
    });
  }

  return {
    inPoseGeometry: true,
    lowConfidence: false,
    confidenceScore: sideData.conf,
    issues,
    measurements,
    entryPrompt: "Relax and breathe deeply into Child's Pose.",
  };
}

// ── Static-Pose State Machine & Hold Timer ────────────────────────────

export class YogaPoseTracker {
  private pose: YogaPoseType = 'tree_pose';
  private state: YogaTrackingState = 'NOT_DETECTED';
  private formScore: number | null = null;
  private confidenceScore = 0;
  private issues: FormIssue[] = [];
  private primaryInstruction = 'Step into frame to begin yoga pose tracking.';
  private measurements: YogaPoseMeasurement[] = [];
  private validHoldDurationMs = 0;
  private totalElapsedMs = 0;
  private isHoldPausedByUser = false;
  private lastTickMs: number | null = null;
  private lastElapsedTickMs: number | null = null;
  private consecutiveValidFrames = 0;
  private persistenceTracker = new FormIssuePersistenceTracker(2);
  private timestamp = 0;

  constructor(initialSlug = 'tree_pose') {
    this.setPose(initialSlug);
  }

  public setPose(slug: string): void {
    this.pose = normalizeYogaPoseSlug(slug) ?? 'tree_pose';
    this.reset();
  }

  public reset(): void {
    this.state = 'NOT_DETECTED';
    this.formScore = null;
    this.confidenceScore = 0;
    this.issues = [];
    this.primaryInstruction = 'Step into frame to begin yoga pose tracking.';
    this.measurements = [];
    this.validHoldDurationMs = 0;
    this.totalElapsedMs = 0;
    this.isHoldPausedByUser = false;
    this.lastTickMs = null;
    this.lastElapsedTickMs = null;
    this.consecutiveValidFrames = 0;
    this.persistenceTracker.reset();
  }

  public pauseHold(): void {
    this.isHoldPausedByUser = true;
    this.lastTickMs = null;
    this.lastElapsedTickMs = null;
  }

  public resumeHold(): void {
    this.isHoldPausedByUser = false;
  }

  public getState(): YogaPoseEvaluation {
    return {
      pose: this.pose,
      state: this.state,
      formScore: this.formScore,
      confidenceScore: this.confidenceScore,
      issues: this.issues,
      primaryInstruction: this.primaryInstruction,
      measurements: this.measurements,
      validHoldDurationMs: this.validHoldDurationMs,
      totalElapsedMs: this.totalElapsedMs,
      isHoldPausedByUser: this.isHoldPausedByUser,
      isTimerRunning: this.state === 'POSE_CORRECT' && !this.isHoldPausedByUser,
      timestamp: this.timestamp,
    };
  }

  public update(
    landmarks: NormalizedLandmark[] | null | undefined,
    frame: BiomechanicsFrameResult | null,
    nowMs?: number,
  ): YogaPoseEvaluation {
    const now = nowMs ?? frame?.timestamp ?? performance.now();
    this.timestamp = now;

    if (!landmarks || landmarks.length < 33 || !frame) {
      this.state = 'NOT_DETECTED';
      this.formScore = null;
      this.confidenceScore = 0;
      this.issues = [];
      this.measurements = [];
      this.primaryInstruction = 'Step into camera view for yoga posture tracking.';
      this.lastTickMs = null;
      this.lastElapsedTickMs = null;
      this.consecutiveValidFrames = 0;
      this.persistenceTracker.reset();
      return this.getState();
    }

    // Track total active session elapsed time while not user-paused
    if (!this.isHoldPausedByUser) {
      if (this.lastElapsedTickMs !== null) {
        this.totalElapsedMs += Math.max(0, Math.min(500, now - this.lastElapsedTickMs));
      }
      this.lastElapsedTickMs = now;
    }

    let evalResult: PoseEvalOutput;
    switch (this.pose) {
      case 'tree_pose':
        evalResult = evaluateTreePose(landmarks, frame);
        break;
      case 'warrior_ii':
        evalResult = evaluateWarriorII(landmarks, frame);
        break;
      case 'downward_facing_dog':
        evalResult = evaluateDownwardDog(landmarks, frame);
        break;
      case 'cobra_pose':
        evalResult = evaluateCobraPose(landmarks, frame);
        break;
      case 'childs_pose':
        evalResult = evaluateChildsPose(landmarks, frame);
        break;
    }

    this.confidenceScore = evalResult.confidenceScore;
    this.measurements = evalResult.measurements;

    if (evalResult.lowConfidence) {
      this.state = 'LOW_CONFIDENCE';
      this.formScore = null;
      this.issues = [];
      this.primaryInstruction = evalResult.entryPrompt;
      this.lastTickMs = null;
      this.consecutiveValidFrames = 0;
      this.persistenceTracker.reset();
      return this.getState();
    }

    if (!evalResult.inPoseGeometry) {
      this.state = 'ENTERING_POSE';
      this.formScore = null;
      this.issues = [];
      this.primaryInstruction = evalResult.entryPrompt;
      this.lastTickMs = null;
      this.consecutiveValidFrames = 0;
      this.persistenceTracker.reset();
      return this.getState();
    }

    const filteredIssues = this.persistenceTracker.filter(evalResult.issues);
    this.issues = filteredIssues;

    if (filteredIssues.length > 0) {
      this.state = 'POSE_INCORRECT';
      this.formScore = calculateFormScore('NEEDS_CORRECTION', filteredIssues);
      const top =
        filteredIssues.find((i) => i.severity === 'high') ||
        filteredIssues.find((i) => i.severity === 'medium') ||
        filteredIssues[0];
      this.primaryInstruction = top.instruction;
      this.lastTickMs = null;
      this.consecutiveValidFrames = 0;
      return this.getState();
    }

    // Require 2 consecutive clean frames before starting valid hold timer
    this.consecutiveValidFrames += 1;
    this.formScore = 100;
    if (this.consecutiveValidFrames < 2) {
      this.state = 'ENTERING_POSE';
      this.primaryInstruction = 'Aligning posture… hold steady.';
      this.lastTickMs = null;
      return this.getState();
    }

    this.state = 'POSE_CORRECT';
    this.primaryInstruction = 'Posture aligned. Breathe steadily and hold.';

    if (!this.isHoldPausedByUser) {
      if (this.lastTickMs !== null) {
        this.validHoldDurationMs += Math.max(0, Math.min(500, now - this.lastTickMs));
      }
      this.lastTickMs = now;
    } else {
      this.lastTickMs = null;
    }

    return this.getState();
  }

  public toFormAnalysisResult(): FormAnalysisResult {
    const status =
      this.state === 'NOT_DETECTED' || this.state === 'LOW_CONFIDENCE'
        ? 'INSUFFICIENT_VISIBILITY'
        : this.state === 'POSE_INCORRECT'
          ? 'NEEDS_CORRECTION'
          : 'GOOD';

    return {
      status,
      formScore: this.formScore,
      scoreConfidence: this.confidenceScore,
      issues: this.issues,
      primaryInstruction: this.primaryInstruction,
      exercise: this.pose,
      timestamp: this.timestamp,
    };
  }
}
