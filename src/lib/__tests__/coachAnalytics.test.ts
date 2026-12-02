import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AI_TRACKED_EXERCISES_SUPPORTED,
  MS_PER_DAY,
  aggregateVerifiedPeriod,
  buildRecentCompletedSessionsForPeriod,
  computeServerGoalProgress,
  computeServerMuscleFrequencyAndRecovery,
  computeServerPersonalRecords,
  computeServerWeeklyConsistency,
  type DbWorkoutSession,
} from '../../../supabase/functions/ai-fitness-coach/coachAnalytics';

const NOW_MS = Date.UTC(2026, 10, 30, 12, 0, 0);

function isoDaysAgo(daysAgo: number, hoursAgo = 0): string {
  return new Date(NOW_MS - daysAgo * MS_PER_DAY - hoursAgo * 3600_000).toISOString();
}

const SAMPLE_SESSIONS: DbWorkoutSession[] = [
  {
    id: 'sess-recent-gym',
    user_id: 'u1',
    title: 'Squat & Plank Session',
    category: 'strength',
    duration_seconds: 1800,
    calories_burned_est: 240,
    average_form_score: 70, // Should NOT be used because logs have valid set scores
    started_at: isoDaysAgo(2, 1),
    completed_at: isoDaysAgo(2, 0),
    workout_logs: [
      {
        id: 'log-1',
        session_id: 'sess-recent-gym',
        exercise_id: 'ex-squat',
        set_number: 1,
        reps_completed: 10,
        weight_kg: 80,
        form_score: 90,
        form_feedback_summary: { tracking_mode: 'rep_based' },
        created_at: isoDaysAgo(2),
        exercise: { name: 'Barbell Deep Squats', slug: 'squats', primary_muscle_group: 'Quadriceps' },
      },
      {
        id: 'log-2',
        session_id: 'sess-recent-gym',
        exercise_id: 'ex-plank',
        set_number: 2,
        reps_completed: 0,
        weight_kg: 0,
        form_score: 80,
        form_feedback_summary: { tracking_mode: 'timed_hold', hold_duration_seconds: 45 },
        created_at: isoDaysAgo(2),
        exercise: { name: 'Forearm Plank Hold', slug: 'forearm_plank', primary_muscle_group: 'Core' },
      },
    ],
  },
  {
    id: 'sess-recent-yoga',
    user_id: 'u1',
    title: 'Cobra Pose AI Yoga Session',
    category: 'yoga',
    duration_seconds: 600,
    calories_burned_est: 45,
    average_form_score: 88, // Fallback because log-3 has null form_score
    started_at: isoDaysAgo(1, 1),
    completed_at: isoDaysAgo(1, 0),
    workout_logs: [
      {
        id: 'log-3',
        session_id: 'sess-recent-yoga',
        exercise_id: 'ex-cobra',
        set_number: 1,
        reps_completed: 0,
        weight_kg: 0,
        form_score: null,
        form_feedback_summary: { tracking_mode: 'yoga_hold', hold_duration_seconds: 30 },
        created_at: isoDaysAgo(1),
        exercise: { name: 'Cobra Pose (Bhujangasana)', slug: 'cobra_pose', primary_muscle_group: 'Erector Spinae & Upper Back' },
      },
    ],
  },
  {
    id: 'sess-older-30d',
    user_id: 'u1',
    title: 'Old Squat Session',
    category: 'strength',
    duration_seconds: 1200,
    calories_burned_est: 160,
    average_form_score: 85,
    started_at: isoDaysAgo(15, 1),
    completed_at: isoDaysAgo(15, 0),
    workout_logs: [
      {
        id: 'log-4',
        session_id: 'sess-older-30d',
        exercise_id: 'ex-squat',
        set_number: 1,
        reps_completed: 12,
        weight_kg: 70,
        form_score: 85,
        form_feedback_summary: null,
        created_at: isoDaysAgo(15),
        exercise: { name: 'Barbell Deep Squats', slug: 'squats', primary_muscle_group: 'Quadriceps' },
      },
    ],
  },
  {
    id: 'sess-incomplete',
    user_id: 'u1',
    title: 'Unfinished Workout',
    category: 'strength',
    duration_seconds: 300,
    calories_burned_est: 40,
    average_form_score: null,
    started_at: isoDaysAgo(0, 2),
    completed_at: null, // Incomplete!
    workout_logs: [
      {
        id: 'log-5',
        session_id: 'sess-incomplete',
        exercise_id: 'ex-squat',
        set_number: 1,
        reps_completed: 5,
        weight_kg: 100,
        form_score: 95,
        form_feedback_summary: null,
        created_at: isoDaysAgo(0, 2),
        exercise: { name: 'Barbell Deep Squats', slug: 'squats', primary_muscle_group: 'Quadriceps' },
      },
    ],
  },
];

test('aggregateVerifiedPeriod filters 7d/30d/all consistently, excludes incomplete, and sums hold seconds separately from reps', () => {
  const s7 = aggregateVerifiedPeriod(SAMPLE_SESSIONS, '7d', NOW_MS);
  assert.equal(s7.completedWorkouts, 2);
  assert.equal(s7.totalTrainingMinutes, 40); // (1800 + 600) / 60
  assert.equal(s7.totalReps, 10); // Hold durations (45s + 30s) NEVER counted as reps
  assert.equal(s7.totalHoldSeconds, 75);
  assert.equal(s7.averageFormScore, 86); // (90 + 80 + 88 fallback) / 3 = 86
  assert.equal(s7.incompleteSessionsCount, 1);
  assert.equal(s7.incompleteSessionsReps, 5);

  const s30 = aggregateVerifiedPeriod(SAMPLE_SESSIONS, '30d', NOW_MS);
  assert.equal(s30.completedWorkouts, 3);
  assert.equal(s30.totalReps, 22);
  assert.equal(s30.totalHoldSeconds, 75);

  const recent7d = buildRecentCompletedSessionsForPeriod(SAMPLE_SESSIONS, '7d', NOW_MS);
  assert.equal(recent7d.length, 2);
  assert.equal(recent7d[1].exercises_logged[0].hold_duration_seconds, 30);
});

test('computeServerPersonalRecords tracks max weight, max reps, best hold seconds, and best form score from completed sessions only', () => {
  const completed = SAMPLE_SESSIONS.filter((s) => Boolean(s.completed_at));
  const prs = computeServerPersonalRecords(completed);
  const squatPr = prs.find((p) => p.slug === 'squats');
  assert.ok(squatPr);
  assert.equal(squatPr.maxWeightKg, 80); // 100kg from incomplete session is excluded!
  assert.equal(squatPr.maxReps, 12);
  assert.equal(squatPr.bestFormScore, 90);

  const cobraPr = prs.find((p) => p.slug === 'cobra_pose');
  assert.ok(cobraPr);
  assert.equal(cobraPr.bestHoldSeconds, 30);
});

test('computeServerMuscleFrequencyAndRecovery computes 7d sets and heuristic recovery estimates', () => {
  const recovery = computeServerMuscleFrequencyAndRecovery(SAMPLE_SESSIONS, NOW_MS);
  const quads = recovery.find((r) => r.muscleGroup === 'Quadriceps');
  assert.ok(quads);
  assert.equal(quads.setsLast7d, 1);
  assert.equal(quads.sessionsLast30d, 2);
  assert.equal(quads.hoursSinceLastTrained, 48);
  assert.equal(quads.estimatedRecoveryPercent, 100);
  assert.equal(quads.recoveryStatus, 'recovered');
  assert.equal(quads.measurementType, 'estimated_heuristic');
});

test('computeServerWeeklyConsistency and computeServerGoalProgress compute adherence and goal progress', () => {
  const consistency = computeServerWeeklyConsistency(
    SAMPLE_SESSIONS,
    { workout_days: ['Mon', 'Wed', 'Fri', 'Sat'] },
    NOW_MS,
  );
  assert.equal(consistency.workoutsLast7d, 2);
  assert.equal(consistency.targetWorkoutsPerWeek, 4);
  assert.equal(consistency.adherencePercent, 50);
  assert.equal(consistency.holdSecondsLast7d, 75);
  assert.equal(consistency.trend, 'up');

  const goals = computeServerGoalProgress(
    [{ goal_type: 'strength', target_value: 100, current_value: 75, target_date: isoDaysAgo(-10) }],
    NOW_MS,
  );
  assert.equal(goals[0].progressPercent, 75);
  assert.equal(goals[0].daysRemaining, 10);
});

test('AI_TRACKED_EXERCISES_SUPPORTED includes all 14 gym + yoga slugs', () => {
  assert.equal(AI_TRACKED_EXERCISES_SUPPORTED.length, 14);
  assert.ok(AI_TRACKED_EXERCISES_SUPPORTED.includes('forearm_plank'));
  assert.ok(AI_TRACKED_EXERCISES_SUPPORTED.includes('cobra_pose'));
  assert.ok(AI_TRACKED_EXERCISES_SUPPORTED.includes('downward_facing_dog'));
});
