/**
 * FITMOTION AI Form Analysis & Coaching Configuration
 *
 * Centralized, typed thresholds, tolerances, and scoring weights
 * for real-time biomechanical exercise form evaluation.
 */

export interface FormThresholds {
  // Common
  minLandmarkConfidence: number;
  persistenceFrameCount: number; // consecutive frames before an issue is confirmed

  // Squats
  squats: {
    depthParallelKneeMax: number;   // Knee flexion <= 100° is acceptable parallel
    depthShallowKneeMin: number;    // Knee flexion > 105° at lowest point is shallow
    torsoInclineMaxWarning: number; // Torso inclination > 55° is forward lean warning
    torsoInclineMaxSevere: number;  // Torso inclination > 68° is excessive spinal strain
    valgusKneeHipRatioMin: number;  // Ankle-Knee-Hip lateral displacement ratio threshold
  };

  // Push-ups
  pushups: {
    elbowDepthMax: number;          // Elbow angle <= 95° is full depth
    elbowDepthShallowMin: number;   // Elbow angle > 105° at lowest point is shallow
    elbowFlareOptimalMin: number;   // Elbow-torso angle >= 35°
    elbowFlareOptimalMax: number;   // Elbow-torso angle <= 70° (elbows flared too wide > 75°)
    bodyAlignmentPlankMin: number;  // Shoulder-Hip-Ankle angle >= 165° is good plank
    bodySaggingAngleMax: number;    // Shoulder-Hip-Ankle angle < 160° with downward hip = sagging
  };

  // Bicep Curls
  bicepCurls: {
    peakContractionMax: number;     // Elbow angle <= 60° at top
    extensionLockoutMin: number;     // Elbow angle >= 145° at bottom
    elbowDriftAngleMax: number;     // Shoulder-elbow angle drift relative to torso > 25°
    torsoSwingAngleMax: number;     // Torso inclination > 14° during curl indicates swinging cheat
  };

  // Lunges
  lunges: {
    depthKneeMax: number;           // Front/rear knee <= 105° is good lunge depth
    shallowKneeMin: number;         // Knee > 115° at bottom is shallow
    torsoInclineMaxWarning: number; // Torso inclination > 28° indicates forward lean
  };

  // Shoulder Press
  shoulderPress: {
    lockoutElbowMin: number;        // Overhead elbow >= 150°
    lockoutShoulderMin: number;     // Overhead shoulder elevation >= 140°
    armSymmetryDiffMax: number;     // Max left/right elbow difference (degrees)
    backArchTorsoMax: number;       // Torso lean > 18° indicates excessive back arch
  };

  // Lateral Raises
  lateralRaises: {
    peakShoulderMin: number;        // Shoulder elevation >= 75°
    elbowBendMin: number;           // Elbow angle >= 130° (excessive bend if < 125°)
    armSymmetryDiffMax: number;     // Max left/right shoulder angle difference (degrees)
    torsoSwingAngleMax: number;     // Torso inclination > 15° indicates swinging
  };

  // Jumping Jacks
  jumpingJacks: {
    armElevationMin: number;        // Shoulder elevation >= 120° at open phase
    legSeparationRatioMin: number;  // Ankle/hip width ratio >= 1.45 at open phase
    armSymmetryDiffMax: number;     // Left/right coordination difference
  };

  // Plank
  plank: {
    bodyAlignmentMin: number;       // Shoulder-Hip-Ankle >= 165° is aligned
    bodySaggingMax: number;         // < 158° with sagging hip
  };

  // Scoring Weights (Deductions from 100 baseline)
  scoringDeductions: {
    criticalDeviation: number; // e.g. severe spinal sagging, dangerous valgus
    moderateDeviation: number; // e.g. shallow depth, excessive elbow flare
    minorDeviation: number;    // e.g. slight torso tilt, incomplete lockout
  };

  // Voice Coach Timing
  voiceCoach: {
    cooldownMs: number;         // Milliseconds between voice prompts
    speechRate: number;         // 1.0 = normal speed
    speechPitch: number;        // 1.0 = normal pitch
    speechVolume: number;       // 0.0 - 1.0
  };
}

export const FORM_ANALYSIS_CONFIG: FormThresholds = {
  minLandmarkConfidence: 0.5,
  persistenceFrameCount: 3,

  squats: {
    depthParallelKneeMax: 100,
    depthShallowKneeMin: 105,
    torsoInclineMaxWarning: 55,
    torsoInclineMaxSevere: 68,
    valgusKneeHipRatioMin: 0.82,
  },

  pushups: {
    elbowDepthMax: 95,
    elbowDepthShallowMin: 105,
    elbowFlareOptimalMin: 35,
    elbowFlareOptimalMax: 72,
    bodyAlignmentPlankMin: 165,
    bodySaggingAngleMax: 158,
  },

  bicepCurls: {
    peakContractionMax: 60,
    extensionLockoutMin: 145,
    elbowDriftAngleMax: 25,
    torsoSwingAngleMax: 14,
  },

  lunges: {
    depthKneeMax: 105,
    shallowKneeMin: 115,
    torsoInclineMaxWarning: 28,
  },

  shoulderPress: {
    lockoutElbowMin: 150,
    lockoutShoulderMin: 140,
    armSymmetryDiffMax: 22,
    backArchTorsoMax: 18,
  },

  lateralRaises: {
    peakShoulderMin: 75,
    elbowBendMin: 125,
    armSymmetryDiffMax: 20,
    torsoSwingAngleMax: 15,
  },

  jumpingJacks: {
    armElevationMin: 120,
    legSeparationRatioMin: 1.45,
    armSymmetryDiffMax: 25,
  },

  plank: {
    bodyAlignmentMin: 165,
    bodySaggingMax: 158,
  },

  scoringDeductions: {
    criticalDeviation: 25,
    moderateDeviation: 15,
    minorDeviation: 8,
  },

  voiceCoach: {
    cooldownMs: 4500, // 4.5 seconds between spoken voice prompts
    speechRate: 1.05,
    speechPitch: 1.0,
    speechVolume: 0.95,
  },
};
