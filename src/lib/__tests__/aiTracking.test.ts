import test from 'node:test';
import assert from 'node:assert/strict';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

import {
  POSE_LANDMARK_INDEX,
  BiomechanicsAngleSmoother,
  calculateAngle,
  calculateBodyAlignment,
  calculateElbowAngle,
  calculateKneeAngle,
  calculateLegSeparationRatio,
  calculateShoulderAngle,
  isValidLandmark,
  normalizeExerciseSlug,
  type BiomechanicsFrameResult,
  type SupportedExerciseType,
} from '../biomechanicsService';
import { ExerciseRepCounter } from '../repCountingService';
import { buildAffectedSegmentMap } from '../skeletonRenderer';
import type { FormAnalysisResult } from '../formAnalysisService';
import { YOGA_EXERCISES, mergeYogaExercises, getYogaPoseMetadata } from '../../data/yogaExercises';
import { EXERCISE_VIDEO_REGISTRY, getExerciseVideoConfig } from '../../data/exerciseVideos';
import { getExerciseAICompatibility, isExerciseAITracked, getExerciseTrainingGroup } from '../../data/aiExerciseCompatibility';
import { YogaPoseTracker } from '../yogaPoseTrackingService';

function makeLandmarks(overrides: Record<number, Partial<NormalizedLandmark>> = {}): NormalizedLandmark[] {
  const arr: NormalizedLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.95,
  }));
  for (const [idxStr, patch] of Object.entries(overrides)) {
    const idx = Number(idxStr);
    arr[idx] = { ...arr[idx], ...patch };
  }
  return arr;
}

function makeFrame(
  exerciseType: SupportedExerciseType,
  timestamp: number,
  smoothedOverrides: Partial<BiomechanicsFrameResult['smoothed']> = {},
  exerciseOverrides: Partial<BiomechanicsFrameResult['exercise']> = {},
): BiomechanicsFrameResult {
  const smoothed = {
    leftKnee: null,
    rightKnee: null,
    leftHip: null,
    rightHip: null,
    leftElbow: null,
    rightElbow: null,
    leftShoulder: null,
    rightShoulder: null,
    torsoInclination: null,
    bodyAlignment: null,
    ...smoothedOverrides,
  };
  return {
    raw: { ...smoothed },
    smoothed,
    visibility: {
      leftSideVisible: true,
      rightSideVisible: true,
      bothSidesVisible: true,
      primarySide: 'both',
    },
    exercise: {
      exerciseType,
      ...exerciseOverrides,
    },
    timestamp,
  };
}

// ── 1. Joint-Angle Calculations ──────────────────────────────────────

test('calculateAngle computes 90° and 180° accurately and rejects degenerate vectors', () => {
  assert.equal(calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 90);
  assert.equal(calculateAngle({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 180);
  assert.equal(calculateAngle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), null);
  assert.equal(calculateAngle(null, { x: 0, y: 0 }, { x: 1, y: 0 }), null);
});

test('calculateKneeAngle, calculateElbowAngle, calculateShoulderAngle compute expected angles', () => {
  const lm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.5, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_KNEE]: { x: 0.5, y: 0.7 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.7, y: 0.7 }, // 90 deg knee flexion
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.5, y: 0.3 },
    [POSE_LANDMARK_INDEX.LEFT_ELBOW]: { x: 0.7, y: 0.3 }, // 90 deg shoulder abduction
    [POSE_LANDMARK_INDEX.LEFT_WRIST]: { x: 0.7, y: 0.1 }, // 90 deg elbow flexion
  });

  assert.equal(calculateKneeAngle(lm, 'left'), 90);
  assert.equal(calculateShoulderAngle(lm, 'left'), 90);
  assert.equal(calculateElbowAngle(lm, 'left'), 90);
});

test('calculateBodyAlignment detects aligned vs sagging plank posture', () => {
  const alignedLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.2, y: 0.6 },
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.5, y: 0.6 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.8, y: 0.6 },
  });
  const aligned = calculateBodyAlignment(alignedLm, 'left');
  assert.equal(aligned.angle, 180);
  assert.equal(aligned.condition, 'aligned');

  const saggingLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.2, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.5, y: 0.7 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.8, y: 0.5 },
  });
  const sagging = calculateBodyAlignment(saggingLm, 'left');
  assert.ok(sagging.angle !== null && sagging.angle < 150);
  assert.equal(sagging.condition, 'sagging');
});

test('calculateLegSeparationRatio measures ankle/hip ratio and guards narrow hips', () => {
  const openLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.45, y: 0.5 },
    [POSE_LANDMARK_INDEX.RIGHT_HIP]: { x: 0.55, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.4, y: 0.9 },
    [POSE_LANDMARK_INDEX.RIGHT_ANKLE]: { x: 0.6, y: 0.9 },
  });
  assert.equal(calculateLegSeparationRatio(openLm), 2);
});

// ── 2. Landmark Visibility & Smoother Handling ───────────────────────

test('isValidLandmark rejects low visibility and non-finite coordinates', () => {
  assert.equal(isValidLandmark({ x: 0.5, y: 0.5, z: 0, visibility: 0.49 }, 0.5), false);
  assert.equal(isValidLandmark({ x: 0.5, y: 0.5, z: 0, visibility: 0.5 }, 0.5), true);
  assert.equal(isValidLandmark({ x: Number.NaN, y: 0.5, z: 0, visibility: 0.9 }, 0.5), false);
});

test('low-visibility landmarks return null joint angles', () => {
  const lm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.5, y: 0.9, visibility: 0.2 },
  });
  assert.equal(calculateKneeAngle(lm, 'left'), null);
});

test('BiomechanicsAngleSmoother retains EMA across brief drops and clamps single-frame spikes', () => {
  const smoother = new BiomechanicsAngleSmoother(0.5, 3, 40);
  assert.equal(smoother.smooth('leftKnee', 160), 160);
  // Brief 2-frame drop returns null but preserves state
  assert.equal(smoother.smooth('leftKnee', null), null);
  assert.equal(smoother.smooth('leftKnee', null), null);
  // Spike to 60° (delta -100°) is clamped to 160 - 40 = 120°, then EMA(0.5): 140°
  assert.equal(smoother.smooth('leftKnee', 60), 140);
});

// ── 3, 4 & 5. Rep Counting, Duplicate Prevention & Invalid Rejection ─

test('rep counter counts valid full cycles for all 7 rep-based exercises', () => {
  // Squats
  const squat = new ExerciseRepCounter('squats');
  squat.update(makeFrame('squats', 0, { leftKnee: 170, rightKnee: 170 }));
  squat.update(makeFrame('squats', 200, { leftKnee: 130, rightKnee: 130 }));
  squat.update(makeFrame('squats', 600, { leftKnee: 90, rightKnee: 90 }));
  squat.update(makeFrame('squats', 900, { leftKnee: 120, rightKnee: 120 }));
  const squatEnd = squat.update(makeFrame('squats', 1200, { leftKnee: 165, rightKnee: 165 }));
  assert.equal(squatEnd.count, 1);

  // Push-ups
  const pushup = new ExerciseRepCounter('pushups');
  pushup.update(makeFrame('pushups', 0, { leftElbow: 165, rightElbow: 165 }));
  pushup.update(makeFrame('pushups', 200, { leftElbow: 130, rightElbow: 130 }));
  pushup.update(makeFrame('pushups', 500, { leftElbow: 85, rightElbow: 85 }));
  pushup.update(makeFrame('pushups', 800, { leftElbow: 120, rightElbow: 120 }));
  assert.equal(pushup.update(makeFrame('pushups', 1000, { leftElbow: 162, rightElbow: 162 })).count, 1);

  // Bicep curls
  const curl = new ExerciseRepCounter('bicep_curls');
  curl.update(makeFrame('bicep_curls', 0, { leftElbow: 160, rightElbow: 160 }));
  curl.update(makeFrame('bicep_curls', 200, { leftElbow: 120, rightElbow: 120 }));
  curl.update(makeFrame('bicep_curls', 500, { leftElbow: 50, rightElbow: 50 }));
  curl.update(makeFrame('bicep_curls', 800, { leftElbow: 90, rightElbow: 90 }));
  assert.equal(curl.update(makeFrame('bicep_curls', 1000, { leftElbow: 158, rightElbow: 158 })).count, 1);

  // Lunges
  const lunge = new ExerciseRepCounter('walking_lunges');
  lunge.update(makeFrame('lunges', 0, { leftKnee: 165, rightKnee: 165 }));
  lunge.update(makeFrame('lunges', 200, { leftKnee: 125, rightKnee: 150 }));
  lunge.update(makeFrame('lunges', 550, { leftKnee: 95, rightKnee: 110 }));
  lunge.update(makeFrame('lunges', 850, { leftKnee: 125, rightKnee: 145 }));
  assert.equal(lunge.update(makeFrame('lunges', 1100, { leftKnee: 160, rightKnee: 165 })).count, 1);

  // Shoulder press
  const press = new ExerciseRepCounter('overhead_barbell_press');
  press.update(makeFrame('shoulder_press', 0, { leftShoulder: 80, rightShoulder: 80, leftElbow: 95, rightElbow: 95 }));
  press.update(makeFrame('shoulder_press', 200, { leftShoulder: 115, rightShoulder: 115, leftElbow: 130, rightElbow: 130 }));
  press.update(makeFrame('shoulder_press', 500, { leftShoulder: 150, rightShoulder: 150, leftElbow: 165, rightElbow: 165 }));
  press.update(makeFrame('shoulder_press', 800, { leftShoulder: 120, rightShoulder: 120, leftElbow: 125, rightElbow: 125 }));
  assert.equal(press.update(makeFrame('shoulder_press', 1050, { leftShoulder: 85, rightShoulder: 85, leftElbow: 95, rightElbow: 95 })).count, 1);

  // Lateral raises
  const raise = new ExerciseRepCounter('dumbbell_lateral_raise');
  raise.update(makeFrame('lateral_raises', 0, { leftShoulder: 20, rightShoulder: 20 }));
  raise.update(makeFrame('lateral_raises', 200, { leftShoulder: 50, rightShoulder: 50 }));
  raise.update(makeFrame('lateral_raises', 500, { leftShoulder: 85, rightShoulder: 85 }));
  raise.update(makeFrame('lateral_raises', 800, { leftShoulder: 55, rightShoulder: 55 }));
  assert.equal(raise.update(makeFrame('lateral_raises', 1050, { leftShoulder: 25, rightShoulder: 25 })).count, 1);

  // Jumping jacks
  const jack = new ExerciseRepCounter('jumping_jacks');
  jack.update(makeFrame('jumping_jacks', 0, { leftShoulder: 25, rightShoulder: 25 }, { legSeparationRatio: 1.1 }));
  jack.update(makeFrame('jumping_jacks', 150, { leftShoulder: 75, rightShoulder: 75 }, { legSeparationRatio: 1.35 }));
  jack.update(makeFrame('jumping_jacks', 300, { leftShoulder: 135, rightShoulder: 135 }, { legSeparationRatio: 1.6 }));
  jack.update(makeFrame('jumping_jacks', 450, { leftShoulder: 90, rightShoulder: 90 }, { legSeparationRatio: 1.3 }));
  assert.equal(jack.update(makeFrame('jumping_jacks', 650, { leftShoulder: 30, rightShoulder: 30 }, { legSeparationRatio: 1.1 })).count, 1);
});

test('rep counter rejects shallow movements and rapid noise reps and enforces cooldown', () => {
  const squat = new ExerciseRepCounter('squats');
  // Shallow squat (only down to 118°)
  squat.update(makeFrame('squats', 0, { leftKnee: 170, rightKnee: 170 }));
  squat.update(makeFrame('squats', 300, { leftKnee: 118, rightKnee: 118 }));
  squat.update(makeFrame('squats', 800, { leftKnee: 165, rightKnee: 165 }));
  assert.equal(squat.getState().count, 0);

  // Too-fast rep (< 700ms)
  squat.update(makeFrame('squats', 1000, { leftKnee: 135, rightKnee: 135 }));
  squat.update(makeFrame('squats', 1150, { leftKnee: 90, rightKnee: 90 }));
  squat.update(makeFrame('squats', 1300, { leftKnee: 120, rightKnee: 120 }));
  const fastEnd = squat.update(makeFrame('squats', 1450, { leftKnee: 165, rightKnee: 165 }));
  assert.equal(fastEnd.count, 0);
  assert.equal(fastEnd.progressPercent, 0);

  // Valid rep followed by immediate cooldown (<250ms) should not start a duplicate rep
  squat.update(makeFrame('squats', 2000, { leftKnee: 135, rightKnee: 135 }));
  squat.update(makeFrame('squats', 2400, { leftKnee: 90, rightKnee: 90 }));
  squat.update(makeFrame('squats', 2700, { leftKnee: 120, rightKnee: 120 }));
  const validEnd = squat.update(makeFrame('squats', 3000, { leftKnee: 165, rightKnee: 165 }));
  assert.equal(validEnd.count, 1);

  // Within 250ms cooldown (3100ms), dipping below trigger should not enter DESCENDING
  const cooldownAttempt = squat.update(makeFrame('squats', 3100, { leftKnee: 140, rightKnee: 140 }));
  assert.equal(cooldownAttempt.currentPhase, 'STANDING');
  assert.equal(cooldownAttempt.isRepInProgress, false);
});

// ── 6. Plank Timer Pause/Resume ──────────────────────────────────────

test('plank timer starts only when aligned & horizontal, pauses on sag/standing/null, and resets cleanly', () => {
  const plank = new ExerciseRepCounter('forearm_plank');

  // Standing upright (torsoInclination < 45) -> stays paused
  let state = plank.update(makeFrame('plank', 1000, { bodyAlignment: 175, torsoInclination: 10 }));
  assert.equal(state.isHoldActive, false);
  assert.equal(state.holdDurationMs, 0);

  // Valid horizontal plank -> starts active hold
  state = plank.update(makeFrame('plank', 2000, { bodyAlignment: 172, torsoInclination: 82 }));
  assert.equal(state.isHoldActive, true);
  assert.equal(state.currentPhase, 'HOLDING');
  assert.equal(state.holdDurationMs, 0);

  // Accumulates 400ms
  state = plank.update(makeFrame('plank', 2400, { bodyAlignment: 170, torsoInclination: 82 }));
  assert.equal(state.holdDurationMs, 400);

  // Sagging (< 155°) -> pauses without accumulating
  state = plank.update(makeFrame('plank', 2800, { bodyAlignment: 148, torsoInclination: 80 }));
  assert.equal(state.isHoldActive, false);
  assert.equal(state.currentPhase, 'PAUSED');
  assert.equal(state.holdDurationMs, 400);

  // Null frame -> remains paused
  state = plank.update(null);
  assert.equal(state.isHoldActive, false);
  assert.equal(state.holdDurationMs, 400);

  // Resume valid alignment -> resumes from 400ms
  state = plank.update(makeFrame('plank', 3500, { bodyAlignment: 168, torsoInclination: 82 }));
  assert.equal(state.isHoldActive, true);
  assert.equal(state.holdDurationMs, 400);

  state = plank.update(makeFrame('plank', 3900, { bodyAlignment: 168, torsoInclination: 82 }));
  assert.equal(state.holdDurationMs, 800);
  assert.equal(state.count, 0); // Never misuses rep count

  plank.reset();
  assert.equal(plank.getState().holdDurationMs, 0);
  assert.equal(plank.getState().isHoldActive, false);
});

// ── 7. Skeleton Segment Mapping ──────────────────────────────────────

test('buildAffectedSegmentMap maps new exercise FormIssue IDs and ignores GOOD status', () => {
  const makeResult = (status: FormAnalysisResult['status'], issueIds: string[]): FormAnalysisResult => ({
    status,
    formScore: status === 'GOOD' ? 100 : 75,
    scoreConfidence: 90,
    issues: issueIds.map((id) => ({
      id,
      name: id,
      severity: 'medium',
      instruction: 'Fix',
    })),
    primaryInstruction: 'Fix',
    exercise: 'plank',
    timestamp: 0,
  });

  const goodMap = buildAffectedSegmentMap(makeResult('GOOD', ['plank_hip_sagging']));
  assert.equal(goodMap.errorJoints.size, 0);
  assert.equal(goodMap.errorEdges.size, 0);

  const plankMap = buildAffectedSegmentMap(makeResult('NEEDS_CORRECTION', ['plank_hip_sagging']));
  assert.ok(plankMap.errorJoints.has(POSE_LANDMARK_INDEX.LEFT_HIP));
  assert.ok(plankMap.errorEdges.has('11-23'));

  const pressMap = buildAffectedSegmentMap(makeResult('NEEDS_CORRECTION', ['press_uneven_arms']));
  assert.ok(pressMap.errorJoints.has(POSE_LANDMARK_INDEX.LEFT_WRIST));
  assert.ok(pressMap.errorEdges.has('13-15'));

  const jackMap = buildAffectedSegmentMap(makeResult('NEEDS_CORRECTION', ['jack_narrow_legs']));
  assert.ok(jackMap.errorJoints.has(POSE_LANDMARK_INDEX.LEFT_ANKLE));
  assert.ok(jackMap.errorEdges.has('25-27'));
});

// ── 8. Exercise Slug Normalization ───────────────────────────────────

test('normalizeExerciseSlug maps all 8 AI exercises and rejects unsupported slugs', () => {
  assert.equal(normalizeExerciseSlug('squats'), 'squats');
  assert.equal(normalizeExerciseSlug('pushups'), 'pushups');
  assert.equal(normalizeExerciseSlug('bicep_curls'), 'bicep_curls');
  assert.equal(normalizeExerciseSlug('walking_lunges'), 'lunges');
  assert.equal(normalizeExerciseSlug('overhead_barbell_press'), 'shoulder_press');
  assert.equal(normalizeExerciseSlug('seated_dumbbell_shoulder_press'), 'shoulder_press');
  assert.equal(normalizeExerciseSlug('dumbbell_lateral_raise'), 'lateral_raises');
  assert.equal(normalizeExerciseSlug('jumping_jacks'), 'jumping_jacks');
  assert.equal(normalizeExerciseSlug('forearm_plank'), 'plank');
  assert.equal(normalizeExerciseSlug('barbell_bench_press'), 'other');
});

// ── 9. Yoga Exercises & YouTube Shorts Registry ──────────────────────

test('all 5 yoga poses are defined with Sanskrit metadata and marked AI-supported', () => {
  assert.equal(YOGA_EXERCISES.length, 5);
  for (const pose of YOGA_EXERCISES) {
    assert.equal(pose.category, 'yoga');
    assert.equal(getExerciseTrainingGroup(pose), 'Yoga');
    assert.equal(isExerciseAITracked(pose.slug), true);
    assert.equal(getExerciseAICompatibility(pose.slug).status, 'supported');

    const meta = getYogaPoseMetadata(pose);
    assert.ok(meta && meta.sanskritName.length > 0);
    assert.ok(meta && meta.benefits.length >= 2);
    assert.ok(meta && meta.recommendedHoldDuration.length > 0);
    assert.ok(meta && meta.modifications.length > 0);

    const video = getExerciseVideoConfig(pose.slug, YOGA_EXERCISES);
    assert.ok(video);
    assert.equal(video.status, 'verified');
    assert.equal(video.isShort, true);
    assert.ok(video.embedUrl?.startsWith('https://www.youtube-nocookie.com/embed/'));
    assert.ok(video.shortsUrl?.startsWith('https://www.youtube.com/shorts/'));
  }
});

test('mergeYogaExercises deduplicates by slug and EXERCISE_VIDEO_REGISTRY covers all 75 exercises', () => {
  const merged = mergeYogaExercises([YOGA_EXERCISES[0]]);
  assert.equal(merged.length, 5);
  assert.equal(Object.keys(EXERCISE_VIDEO_REGISTRY).length, 75);
});

// ── 10. AI Yoga Studio Tracking, Timer & Skeleton Mapping ────────────

test('YogaPoseTracker evaluates Tree Pose, Warrior II, Downward Dog, Cobra, and Childs Pose', () => {
  // 1. Tree Pose: balanced on left leg (left ankle lower y=0.9, right ankle lifted y=0.55)
  const treeLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.45, y: 0.2 },
    [POSE_LANDMARK_INDEX.RIGHT_SHOULDER]: { x: 0.55, y: 0.2 },
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.46, y: 0.5 },
    [POSE_LANDMARK_INDEX.RIGHT_HIP]: { x: 0.54, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_KNEE]: { x: 0.46, y: 0.7 },
    [POSE_LANDMARK_INDEX.RIGHT_KNEE]: { x: 0.65, y: 0.58 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.46, y: 0.9 },
    [POSE_LANDMARK_INDEX.RIGHT_ANKLE]: { x: 0.5, y: 0.55 },
  });
  const treeTracker = new YogaPoseTracker('tree_pose');
  const treeFrame = makeFrame('tree_pose', 1000, { leftKnee: 176, rightKnee: 75, torsoInclination: 4 });
  assert.equal(treeTracker.update(treeLm, treeFrame, 1000).state, 'ENTERING_POSE'); // 1st stability frame
  const treeOk = treeTracker.update(treeLm, treeFrame, 1300);
  assert.equal(treeOk.state, 'POSE_CORRECT');
  assert.equal(treeOk.formScore, 100);
  assert.equal(treeOk.isTimerRunning, true);

  // Bent standing leg -> POSE_INCORRECT after persistence (2 frames) & timer pauses
  const badTreeFrame = makeFrame('tree_pose', 1600, { leftKnee: 140, rightKnee: 75, torsoInclination: 4 });
  treeTracker.update(treeLm, badTreeFrame, 1600);
  const treeBad = treeTracker.update(treeLm, badTreeFrame, 1900);
  assert.equal(treeBad.state, 'POSE_INCORRECT');
  assert.equal(treeBad.isTimerRunning, false);
  assert.ok(treeBad.issues.some((i) => i.id === 'tree_bent_standing_leg'));

  // Low visibility -> LOW_CONFIDENCE with null formScore
  const lowVisLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.46, y: 0.9, visibility: 0.1 },
  });
  const treeLow = treeTracker.update(lowVisLm, badTreeFrame, 2200);
  assert.equal(treeLow.state, 'LOW_CONFIDENCE');
  assert.equal(treeLow.formScore, null);
  assert.equal(treeLow.isTimerRunning, false);

  // User pause / resume / reset
  treeTracker.pauseHold();
  assert.equal(treeTracker.getState().isHoldPausedByUser, true);
  treeTracker.resumeHold();
  assert.equal(treeTracker.getState().isHoldPausedByUser, false);
  treeTracker.reset();
  assert.equal(treeTracker.getState().validHoldDurationMs, 0);
  assert.equal(treeTracker.getState().totalElapsedMs, 0);

  // 2. Warrior II
  const w2Lm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.45, y: 0.5 },
    [POSE_LANDMARK_INDEX.RIGHT_HIP]: { x: 0.55, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.25, y: 0.9 },
    [POSE_LANDMARK_INDEX.RIGHT_ANKLE]: { x: 0.75, y: 0.9 },
  });
  const w2Tracker = new YogaPoseTracker('warrior_ii');
  const w2Frame = makeFrame('warrior_ii', 1000, { leftKnee: 95, rightKnee: 175, leftShoulder: 90, rightShoulder: 90, torsoInclination: 5 });
  w2Tracker.update(w2Lm, w2Frame, 1000);
  assert.equal(w2Tracker.update(w2Lm, w2Frame, 1300).state, 'POSE_CORRECT');

  // 3. Downward Facing Dog
  const ddLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.3, y: 0.7 },
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.5, y: 0.35 },
    [POSE_LANDMARK_INDEX.LEFT_ANKLE]: { x: 0.75, y: 0.85 },
  });
  const ddTracker = new YogaPoseTracker('downward_facing_dog');
  const ddFrame = makeFrame('downward_facing_dog', 1000, { leftHip: 85, leftShoulder: 165, leftElbow: 172, leftKnee: 168 });
  ddTracker.update(ddLm, ddFrame, 1000);
  assert.equal(ddTracker.update(ddLm, ddFrame, 1300).state, 'POSE_CORRECT');

  // 4. Cobra Pose
  const cobraLm = makeLandmarks({
    [POSE_LANDMARK_INDEX.LEFT_SHOULDER]: { x: 0.3, y: 0.5 },
    [POSE_LANDMARK_INDEX.LEFT_HIP]: { x: 0.55, y: 0.75 },
  });
  const cobraTracker = new YogaPoseTracker('cobra_pose');
  const cobraFrame = makeFrame('cobra_pose', 1000, { leftElbow: 135, torsoInclination: 55, bodyAlignment: 138 });
  cobraTracker.update(cobraLm, cobraFrame, 1000);
  assert.equal(cobraTracker.update(cobraLm, cobraFrame, 1300).state, 'POSE_CORRECT');

  // 5. Child's Pose
  const childTracker = new YogaPoseTracker('childs_pose');
  const childFrame = makeFrame('childs_pose', 1000, { leftHip: 50, leftKnee: 45, torsoInclination: 72 });
  childTracker.update(makeLandmarks(), childFrame, 1000);
  assert.equal(childTracker.update(makeLandmarks(), childFrame, 1300).state, 'POSE_CORRECT');
});

test('skeleton segment map maps Yoga FormIssue IDs to affected segments only', () => {
  const res: FormAnalysisResult = {
    status: 'NEEDS_CORRECTION',
    formScore: 75,
    scoreConfidence: 90,
    issues: [{ id: 'warrior2_dropped_arms', name: 'Dropped Arms', severity: 'low', instruction: 'Raise arms' }],
    primaryInstruction: 'Raise arms',
    exercise: 'warrior_ii',
    timestamp: 0,
  };
  const map = buildAffectedSegmentMap(res);
  assert.ok(map.errorJoints.has(POSE_LANDMARK_INDEX.LEFT_WRIST));
  assert.ok(!map.errorJoints.has(POSE_LANDMARK_INDEX.LEFT_KNEE));
});

test('mergeYogaExercises preserves Supabase DB UUIDs without duplicating slugs', () => {
  const dbYogaRows = YOGA_EXERCISES.map((pose, idx) => ({
    ...pose,
    id: `00000000-0000-4000-8000-00000000000${idx + 1}`,
  }));

  const merged = mergeYogaExercises(dbYogaRows);
  assert.equal(merged.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.equal(merged[i].id, `00000000-0000-4000-8000-00000000000${i + 1}`);
  }
});

test('all 27 AI-tracked exercises have verified YouTube Shorts demonstration videos', () => {
  const aiTrackedEntries = Object.values(EXERCISE_VIDEO_REGISTRY).filter((entry) =>
    isExerciseAITracked(entry.slug)
  );

  assert.equal(aiTrackedEntries.length, 27, 'Expected exactly 27 AI-tracked exercises in registry');

  for (const entry of aiTrackedEntries) {
    assert.equal(entry.status, 'verified', `Expected verified video for ${entry.slug}`);
    assert.equal(entry.isShort, true, `Expected isShort=true for ${entry.slug}`);
    assert.ok(entry.youtubeId && entry.youtubeId.length > 0, `Missing youtubeId for ${entry.slug}`);
    assert.ok(
      entry.shortsUrl?.startsWith('https://www.youtube.com/shorts/'),
      `Invalid shortsUrl for ${entry.slug}: ${entry.shortsUrl}`
    );
    assert.ok(
      entry.embedUrl?.startsWith('https://www.youtube-nocookie.com/embed/'),
      `Invalid embedUrl for ${entry.slug}: ${entry.embedUrl}`
    );

    const resolved = getExerciseVideoConfig(entry.slug);
    assert.ok(resolved, `Could not resolve video config for ${entry.slug}`);
    assert.equal(resolved.youtubeId, entry.youtubeId);
  }
});
