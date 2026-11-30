import {
  Exercise,
  FitnessGoal,
  FitnessLevel,
  Profile,
  WorkoutPreferences,
} from '../types/database';
import { workoutService, WorkoutSessionWithLogs } from './workoutService';
import {
  fetchUserPersonalizationContext,
  SupportedPlanGoal,
} from './workoutPlanService';
import {
  getExerciseEquipmentList,
  getExerciseTrainingGroup,
  isExerciseAITracked,
} from '../data/aiExerciseCompatibility';

export const RECOMMENDATION_THRESHOLDS = {
  recentlyTrainedHours: 24,
  recoveryHoursDefault: 48,
  highVolumeRecoveryHours: 60,
  highVolumeSetThreshold: 6,
  minSessionsForProgression: 2,
  lowFormScoreThreshold: 75,
  readyFormScoreThreshold: 85,
} as const;

export type MuscleRecoveryStatus =
  | 'Ready'
  | 'Recovering'
  | 'Recently Trained'
  | 'Insufficient Data';

export interface MuscleRecoveryItem {
  muscleGroup: string;
  lastTrainedAt: string | null;
  hoursSinceLastTrained: number | null;
  recentSets: number;
  recentReps: number;
  status: MuscleRecoveryStatus;
  recommendedAction: string;
}

export type ProgressionAction =
  | 'increase_weight'
  | 'increase_reps'
  | 'increase_sets'
  | 'maintain'
  | 'improve_technique'
  | 'reduce_or_recover'
  | 'build_baseline';

export type EvidenceConfidence = 'high' | 'moderate' | 'low';

export interface ProgressionRecommendation {
  exerciseId: string;
  exerciseName: string;
  slug: string;
  action: ProgressionAction;
  actionLabel: string;
  currentPerformance: string;
  suggestedTarget: string;
  reason: string;
  confidence: EvidenceConfidence;
  confidenceNote: string;
  sessionsAnalyzed: number;
  hasFormScores: boolean;
}

export interface FormBasedRecommendation {
  exerciseId: string;
  exerciseName: string;
  slug: string;
  latestFormScore: number | null;
  averageFormScore: number | null;
  recordedIssues: string[];
  suggestedStep: string;
  sessionsWithFormCount: number;
}

export interface RecommendedExerciseItem {
  exercise: Exercise;
  sets: number;
  reps: string;
  restSeconds: number;
  isAITracked: boolean;
  selectionReason: string;
}

export interface RecommendedNextWorkout {
  title: string;
  category: Exercise['category'];
  targetMuscleGroups: string[];
  exercises: RecommendedExerciseItem[];
  estimatedDurationMinutes: number;
  explanation: string;
  supportingEvidence: string[];
  isDefaultBaseline: boolean;
}

export interface WorkoutRecommendationsBundle {
  recommendedWorkout: RecommendedNextWorkout;
  muscleRecovery: MuscleRecoveryItem[];
  recoveryDisclaimer: string;
  progressionSuggestions: ProgressionRecommendation[];
  formRecommendations: FormBasedRecommendation[];
  summaryHeadline: string;
  summaryDetail: string;
  hasSufficientHistory: boolean;
  generatedAt: string;
}

export interface RecommendationContextData {
  profile: Profile | null;
  preferences: WorkoutPreferences | null;
  fitnessGoals: FitnessGoal[];
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
}

export async function fetchWorkoutRecommendationContext(
  userId: string
): Promise<{ data: RecommendationContextData; error: string | null }> {
  const [personalRes, exercisesRes, sessionsRes] = await Promise.all([
    fetchUserPersonalizationContext(userId),
    workoutService.getExercises(),
    workoutService.getUserWorkoutSessions(userId),
  ]);

  const error =
    exercisesRes.error || sessionsRes.error || personalRes.error || null;

  return {
    data: {
      profile: personalRes.data.profile,
      preferences: personalRes.data.preferences,
      fitnessGoals: personalRes.data.fitnessGoals,
      exercises: exercisesRes.data || [],
      sessions: sessionsRes.data || [],
    },
    error,
  };
}

function getCompletedSessionsSorted(
  sessions: WorkoutSessionWithLogs[]
): WorkoutSessionWithLogs[] {
  return sessions
    .filter((s) => Boolean(s.completed_at))
    .sort((a, b) => {
      const ta = new Date(a.completed_at || a.started_at).getTime();
      const tb = new Date(b.completed_at || b.started_at).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });
}

/**
 * Estimates muscle group recovery from logged completed workouts only.
 * Never treats unlogged exercises as completed training or claims biological measurement.
 */
export function calculateMuscleRecoveryStatus(
  sessions: WorkoutSessionWithLogs[],
  exercises: Exercise[],
  nowMs: number = Date.now()
): MuscleRecoveryItem[] {
  const completed = getCompletedSessionsSorted(sessions);
  const exerciseMap = new Map<string, Exercise>();
  for (const ex of exercises) exerciseMap.set(ex.id, ex);

  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const seenLogIds = new Set<string>();

  const muscleTracker = new Map<
    string,
    {
      lastTrainedMs: number;
      lastTrainedIso: string;
      recentSets: number;
      recentReps: number;
      lastSessionSets: number;
      lastSessionId: string;
    }
  >();

  for (const session of completed) {
    const sessionIso = session.completed_at || session.started_at;
    const sessionMs = new Date(sessionIso).getTime();
    if (Number.isNaN(sessionMs)) continue;

    for (const log of session.workout_logs ?? []) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      const ex = log.exercise || exerciseMap.get(log.exercise_id);
      if (!ex?.primary_muscle_group) continue;

      const muscle = ex.primary_muscle_group;
      const reps = Math.max(0, Number(log.reps_completed) || 0);
      const isWithin7Days = nowMs - sessionMs <= sevenDaysMs;

      const existing = muscleTracker.get(muscle);
      if (!existing) {
        muscleTracker.set(muscle, {
          lastTrainedMs: sessionMs,
          lastTrainedIso: sessionIso,
          recentSets: isWithin7Days ? 1 : 0,
          recentReps: isWithin7Days ? reps : 0,
          lastSessionSets: 1,
          lastSessionId: session.id,
        });
      } else {
        if (isWithin7Days) {
          existing.recentSets += 1;
          existing.recentReps += reps;
        }
        if (sessionMs > existing.lastTrainedMs) {
          existing.lastTrainedMs = sessionMs;
          existing.lastTrainedIso = sessionIso;
          existing.lastSessionId = session.id;
          existing.lastSessionSets = 1;
        } else if (session.id === existing.lastSessionId) {
          existing.lastSessionSets += 1;
        }
      }
    }
  }

  if (muscleTracker.size === 0) {
    return [];
  }

  const items: MuscleRecoveryItem[] = [];
  for (const [muscleGroup, data] of muscleTracker.entries()) {
    const hoursAgo = Math.max(0, Math.round((nowMs - data.lastTrainedMs) / (1000 * 60 * 60)));
    const requiredHours =
      data.lastSessionSets >= RECOMMENDATION_THRESHOLDS.highVolumeSetThreshold
        ? RECOMMENDATION_THRESHOLDS.highVolumeRecoveryHours
        : RECOMMENDATION_THRESHOLDS.recoveryHoursDefault;

    let status: MuscleRecoveryStatus;
    let recommendedAction: string;

    if (hoursAgo < RECOMMENDATION_THRESHOLDS.recentlyTrainedHours) {
      status = 'Recently Trained';
      recommendedAction = `Trained ${hoursAgo}h ago (${data.recentSets} sets in 7d). Allow ~${Math.max(1, requiredHours - hoursAgo)}h more before heavy loading.`;
    } else if (hoursAgo < requiredHours) {
      status = 'Recovering';
      recommendedAction = `Estimated recovery in progress (${hoursAgo}h since last session). Prefer light mobility or train other muscle groups today.`;
    } else {
      status = 'Ready';
      recommendedAction = `Over ${requiredHours}h since last logged session (${hoursAgo}h ago). Ready for targeted training.`;
    }

    items.push({
      muscleGroup,
      lastTrainedAt: data.lastTrainedIso,
      hoursSinceLastTrained: hoursAgo,
      recentSets: data.recentSets,
      recentReps: data.recentReps,
      status,
      recommendedAction,
    });
  }

  // Sort: Ready first or most recently trained first for clarity
  const statusOrder: Record<MuscleRecoveryStatus, number> = {
    'Recently Trained': 0,
    Recovering: 1,
    Ready: 2,
    'Insufficient Data': 3,
  };
  return items.sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
}

/**
 * Progressive overload recommendations based strictly on completed workout_logs.
 */
export function generateProgressionRecommendations(
  sessions: WorkoutSessionWithLogs[],
  exercises: Exercise[]
): ProgressionRecommendation[] {
  const completed = getCompletedSessionsSorted(sessions);
  const exerciseMap = new Map<string, Exercise>();
  for (const ex of exercises) exerciseMap.set(ex.id, ex);

  const seenLogIds = new Set<string>();

  interface SessionExSummary {
    sessionId: string;
    totalReps: number;
    avgRepsPerSet: number;
    setsCount: number;
    maxWeightKg: number | null;
    avgFormScore: number | null;
  }

  const byExercise = new Map<
    string,
    { exercise: Exercise; sessions: Map<string, SessionExSummary> }
  >();

  for (const session of completed) {
    for (const log of session.workout_logs ?? []) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      const ex = log.exercise || exerciseMap.get(log.exercise_id);
      if (!ex) continue;

      let exEntry = byExercise.get(ex.id);
      if (!exEntry) {
        exEntry = { exercise: ex, sessions: new Map() };
        byExercise.set(ex.id, exEntry);
      }

      const weight =
        typeof log.weight_kg === 'number' && !Number.isNaN(log.weight_kg) && log.weight_kg > 0
          ? log.weight_kg
          : null;
      const reps = Math.max(0, Number(log.reps_completed) || 0);
      const form =
        typeof log.form_score === 'number' && !Number.isNaN(log.form_score)
          ? log.form_score
          : null;

      const sSummary = exEntry.sessions.get(session.id);
      if (!sSummary) {
        exEntry.sessions.set(session.id, {
          sessionId: session.id,
          totalReps: reps,
          avgRepsPerSet: reps,
          setsCount: 1,
          maxWeightKg: weight,
          avgFormScore: form,
        });
      } else {
        sSummary.setsCount += 1;
        sSummary.totalReps += reps;
        sSummary.avgRepsPerSet = Math.round(sSummary.totalReps / sSummary.setsCount);
        if (weight !== null) {
          sSummary.maxWeightKg =
            sSummary.maxWeightKg !== null ? Math.max(sSummary.maxWeightKg, weight) : weight;
        }
        if (form !== null) {
          sSummary.avgFormScore =
            sSummary.avgFormScore !== null ? Math.round((sSummary.avgFormScore + form) / 2) : form;
        }
      }
    }
  }

  const results: ProgressionRecommendation[] = [];

  for (const { exercise, sessions: sessMap } of byExercise.values()) {
    const sessList = Array.from(sessMap.values());
    const latest = sessList[sessList.length - 1];
    if (!latest) continue;

    const currentWeightLabel =
      latest.maxWeightKg !== null ? ` @ ${latest.maxWeightKg} kg` : '';
    const currentPerformance = `${latest.setsCount} set${latest.setsCount > 1 ? 's' : ''}, ${latest.avgRepsPerSet} avg reps/set${currentWeightLabel}${
      latest.avgFormScore !== null ? ` (${latest.avgFormScore}% form)` : ''
    }`;

    if (sessList.length < RECOMMENDATION_THRESHOLDS.minSessionsForProgression) {
      results.push({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        slug: exercise.slug,
        action: 'build_baseline',
        actionLabel: 'Build Baseline',
        currentPerformance,
        suggestedTarget: `Repeat ${latest.setsCount} sets × ~${latest.avgRepsPerSet} reps${currentWeightLabel} on next session`,
        reason: `Only ${sessList.length} completed session recorded. At least ${RECOMMENDATION_THRESHOLDS.minSessionsForProgression} comparable sessions are needed before recommending progression.`,
        confidence: 'low',
        confidenceNote: 'Insufficient history (1 session)',
        sessionsAnalyzed: sessList.length,
        hasFormScores: latest.avgFormScore !== null,
      });
      continue;
    }

    const prev = sessList[sessList.length - 2];
    const scoredSessions = sessList
      .map((s) => s.avgFormScore)
      .filter((s): s is number => s !== null);
    const hasFormScores = scoredSessions.length > 0;
    const avgForm =
      scoredSessions.length > 0
        ? Math.round(scoredSessions.reduce((a, b) => a + b, 0) / scoredSessions.length)
        : null;
    const latestForm = latest.avgFormScore;

    const formBelowThreshold =
      (latestForm !== null && latestForm < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold) ||
      (avgForm !== null && avgForm < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold);
    const formReady =
      latestForm !== null && latestForm >= RECOMMENDATION_THRESHOLDS.readyFormScoreThreshold;

    const repDecline = latest.totalReps <= prev.totalReps - 4;
    const repConsistentOrUp = latest.totalReps >= prev.totalReps;

    if (formBelowThreshold) {
      results.push({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        slug: exercise.slug,
        action: 'improve_technique',
        actionLabel: 'Prioritize Technique',
        currentPerformance,
        suggestedTarget: `Maintain ${latest.avgRepsPerSet} reps/set${currentWeightLabel} with focus on >80% form score`,
        reason: `Recent form score (${latestForm ?? avgForm}%) is below ${RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold}%. Improve movement control before adding load or volume.`,
        confidence: 'high',
        confidenceNote: 'Form-gated (AI form score)',
        sessionsAnalyzed: sessList.length,
        hasFormScores: true,
      });
    } else if (repDecline) {
      results.push({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        slug: exercise.slug,
        action: 'reduce_or_recover',
        actionLabel: 'Consolidate / Recover',
        currentPerformance,
        suggestedTarget: `Aim to match ${prev.avgRepsPerSet} reps/set${
          prev.maxWeightKg !== null ? ` @ ${prev.maxWeightKg} kg` : ''
        } after adequate recovery`,
        reason: `Total reps dipped from ${prev.totalReps} to ${latest.totalReps} compared with the previous session.`,
        confidence: hasFormScores ? 'moderate' : 'low',
        confidenceNote: hasFormScores
          ? 'Performance + form history'
          : 'Based on performance only (no form score)',
        sessionsAnalyzed: sessList.length,
        hasFormScores,
      });
    } else if ((formReady || !hasFormScores) && repConsistentOrUp) {
      if (latest.maxWeightKg !== null && (!hasFormScores || formReady)) {
        const nextWeight = Number((latest.maxWeightKg + 2.5).toFixed(1));
        results.push({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          slug: exercise.slug,
          action: 'increase_weight',
          actionLabel: 'Conservative Load Increase',
          currentPerformance,
          suggestedTarget: `Consider ${nextWeight} kg (+2.5 kg) for ${Math.max(5, latest.avgRepsPerSet - 2)}–${latest.avgRepsPerSet} reps`,
          reason: hasFormScores
            ? `Consistent output across ${sessList.length} sessions with ${latestForm}% form score (>=${RECOMMENDATION_THRESHOLDS.readyFormScoreThreshold}%).`
            : `Consistent output across ${sessList.length} sessions. Based on performance only (no AI form score recorded).`,
          confidence: hasFormScores ? 'high' : 'moderate',
          confidenceNote: hasFormScores
            ? 'High evidence (consistent + AI form >=85%)'
            : 'Performance only (no form score)',
          sessionsAnalyzed: sessList.length,
          hasFormScores,
        });
      } else {
        const nextReps = latest.avgRepsPerSet + 1;
        results.push({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          slug: exercise.slug,
          action: 'increase_reps',
          actionLabel: 'Increase Repetitions',
          currentPerformance,
          suggestedTarget: `Aim for ${nextReps}–${nextReps + 1} reps/set across ${latest.setsCount} sets`,
          reason: hasFormScores
            ? `Consistent reps with ${latestForm}% form score. No weighted load history recorded, so rep progression is recommended.`
            : `Consistent performance across ${sessList.length} sessions (performance only; no form score or weighted load recorded).`,
          confidence: hasFormScores ? 'high' : 'moderate',
          confidenceNote: hasFormScores
            ? 'High evidence (AI form >=85%)'
            : 'Performance only (no form score)',
          sessionsAnalyzed: sessList.length,
          hasFormScores,
        });
      }
    } else {
      results.push({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        slug: exercise.slug,
        action: 'maintain',
        actionLabel: 'Maintain Current Target',
        currentPerformance,
        suggestedTarget: `Repeat ${latest.setsCount} sets × ${latest.avgRepsPerSet} reps${currentWeightLabel}`,
        reason: `Keep current load and build consistency across ${sessList.length} sessions before progressing.`,
        confidence: hasFormScores ? 'moderate' : 'low',
        confidenceNote: hasFormScores
          ? 'Moderate evidence (form + reps)'
          : 'Performance only (no form score)',
        sessionsAnalyzed: sessList.length,
        hasFormScores,
      });
    }
  }

  return results;
}

/**
 * Form-based recommendations strictly for AI-tracked exercises with real form logs.
 */
export function generateFormBasedRecommendations(
  sessions: WorkoutSessionWithLogs[],
  exercises: Exercise[]
): FormBasedRecommendation[] {
  const completed = getCompletedSessionsSorted(sessions);
  const exerciseMap = new Map<string, Exercise>();
  for (const ex of exercises) exerciseMap.set(ex.id, ex);

  const seenLogIds = new Set<string>();
  const formMap = new Map<
    string,
    { exercise: Exercise; scores: number[]; issues: Set<string> }
  >();

  for (const session of completed) {
    for (const log of session.workout_logs ?? []) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      const ex = log.exercise || exerciseMap.get(log.exercise_id);
      if (!ex || !isExerciseAITracked(ex.slug)) continue;

      if (typeof log.form_score !== 'number' || Number.isNaN(log.form_score)) continue;

      let entry = formMap.get(ex.id);
      if (!entry) {
        entry = { exercise: ex, scores: [], issues: new Set<string>() };
        formMap.set(ex.id, entry);
      }
      entry.scores.push(log.form_score);

      const summary = log.form_feedback_summary as Record<string, unknown> | undefined;
      if (summary && Array.isArray(summary.corrections)) {
        for (const c of summary.corrections) {
          if (typeof c === 'string' && c.trim()) {
            entry.issues.add(c.trim());
          }
        }
      }
    }
  }

  const results: FormBasedRecommendation[] = [];
  for (const { exercise, scores, issues } of formMap.values()) {
    const latestFormScore = scores[scores.length - 1] ?? null;
    const averageFormScore = Math.round(
      scores.reduce((a, b) => a + b, 0) / scores.length
    );

    let suggestedStep =
      'Form scores are strong. Maintain controlled tempo and full range of motion.';
    if (
      (latestFormScore !== null &&
        latestFormScore < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold) ||
      averageFormScore < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold
    ) {
      if (exercise.slug === 'squats') {
        suggestedStep =
          'Prioritize squat depth control, knee tracking over toes, and upright torso bracing in the AI Training Studio.';
      } else if (exercise.slug === 'pushups') {
        suggestedStep =
          'Prioritize full-body plank alignment and controlled 45° elbow tuck before increasing reps.';
      } else {
        suggestedStep =
          'Prioritize pinned elbow stability and controlled eccentric lowering without torso sway.';
      }
    }

    results.push({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      slug: exercise.slug,
      latestFormScore,
      averageFormScore,
      recordedIssues: Array.from(issues).slice(0, 3),
      suggestedStep,
      sessionsWithFormCount: scores.length,
    });
  }

  return results.sort((a, b) => (a.averageFormScore ?? 100) - (b.averageFormScore ?? 100));
}

function resolveGoalLabel(profile: Profile | null, fitnessGoals: FitnessGoal[]): {
  goal: SupportedPlanGoal;
  label: string;
} {
  const goalRow = fitnessGoals[0]?.goal_type?.toLowerCase() ?? '';
  if (goalRow.includes('strength')) {
    return { goal: 'strength_improvement', label: 'Strength Improvement' };
  }
  const pg = profile?.fitness_goal;
  if (pg === 'build_muscle') return { goal: 'build_muscle', label: 'Muscle Building' };
  if (pg === 'lose_weight') return { goal: 'lose_weight', label: 'Fat Loss' };
  if (pg === 'improve_endurance') return { goal: 'improve_endurance', label: 'Endurance' };
  if (pg === 'improve_flexibility') return { goal: 'improve_flexibility', label: 'Mobility & Flexibility' };
  return { goal: 'general_fitness', label: 'General Fitness' };
}

/**
 * Generates the complete Phase 5.3 recommendation bundle from real Supabase data.
 */
export function generateWorkoutRecommendations(
  context: RecommendationContextData,
  nowMs: number = Date.now()
): WorkoutRecommendationsBundle {
  const { profile, preferences, fitnessGoals, exercises, sessions } = context;
  const completedSessions = getCompletedSessionsSorted(sessions);
  const hasSufficientHistory = completedSessions.length > 0;

  const muscleRecovery = calculateMuscleRecoveryStatus(completedSessions, exercises, nowMs);
  const progressionSuggestions = generateProgressionRecommendations(completedSessions, exercises);
  const formRecommendations = generateFormBasedRecommendations(completedSessions, exercises);

  const fitnessLevel: FitnessLevel = profile?.fitness_level || 'beginner';
  const { goal, label: goalLabel } = resolveGoalLabel(profile, fitnessGoals);
  const targetDuration = Math.min(
    90,
    Math.max(20, preferences?.session_duration_minutes || (fitnessLevel === 'beginner' ? 35 : 45))
  );
  const equipmentAvailable = preferences?.equipment_available ?? [];

  const recoveryStatusMap = new Map<string, MuscleRecoveryStatus>();
  for (const item of muscleRecovery) {
    recoveryStatusMap.set(item.muscleGroup.toLowerCase(), item.status);
  }

  // Filter unsafe advanced exercises for beginners when alternatives exist
  const safeCatalog = exercises.filter((ex) => {
    if (fitnessLevel === 'beginner' && ex.difficulty_level === 'advanced') {
      return exercises.some((alt) => alt.difficulty_level !== 'advanced');
    }
    return true;
  });

  const maxExercises = Math.max(2, Math.min(5, Math.floor((targetDuration - 8) / 9)));

  const scored = safeCatalog.map((ex) => {
    let score = 50;
    const muscleLower = ex.primary_muscle_group.toLowerCase();
    const recStatus = recoveryStatusMap.get(muscleLower);

    if (recStatus === undefined) score += 22; // Untrained recently
    else if (recStatus === 'Ready') score += 25;
    else if (recStatus === 'Recovering') score -= 18;
    else if (recStatus === 'Recently Trained') score -= 35;

    // Fitness level match
    if (fitnessLevel === 'beginner' && ex.difficulty_level === 'beginner') score += 20;
    else if (fitnessLevel === 'intermediate' && ex.difficulty_level === 'intermediate') score += 15;
    else if (fitnessLevel === 'advanced' && ex.difficulty_level === 'advanced') score += 15;

    // Goal alignment
    const group = getExerciseTrainingGroup(ex);
    if ((goal === 'lose_weight' || goal === 'improve_endurance') && (ex.category === 'hiit' || group === 'Cardio' || group === 'Full Body')) {
      score += 18;
    } else if ((goal === 'build_muscle' || goal === 'strength_improvement') && (ex.category === 'strength' || ex.category === 'calisthenics')) {
      score += 14;
    }

    // Equipment match
    if (equipmentAvailable.length > 0) {
      const userEq = equipmentAvailable.map((e) => e.toLowerCase());
      const exEq = getExerciseEquipmentList(ex).map((e) => e.toLowerCase());
      const bodyweightOnly = userEq.some((u) => u.includes('none') || u.includes('bodyweight'));
      if (bodyweightOnly) {
        score += exEq.includes('bodyweight') || ex.category === 'calisthenics' ? 20 : -30;
      } else if (exEq.length > 0) {
        const matches = exEq.some((req) => userEq.some((u) => req.includes(u) || u.includes(req)));
        score += matches ? 15 : -10;
      }
    }

    return { ex, group, recStatus, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected: typeof scored = [];
  const usedGroups = new Set<string>();
  for (const cand of scored) {
    if (selected.length >= maxExercises) break;
    if (!usedGroups.has(cand.group)) {
      selected.push(cand);
      usedGroups.add(cand.group);
    }
  }
  for (const cand of scored) {
    if (selected.length >= maxExercises) break;
    if (!selected.some((s) => s.ex.id === cand.ex.id)) {
      selected.push(cand);
    }
  }

  const rxSets = fitnessLevel === 'beginner' ? 2 : fitnessLevel === 'advanced' ? 4 : 3;
  const rxReps =
    goal === 'strength_improvement'
      ? '5–8'
      : goal === 'lose_weight' || goal === 'improve_endurance'
        ? '12–15'
        : '8–12';
  const rxRest =
    goal === 'strength_improvement' ? 90 : goal === 'lose_weight' ? 45 : 60;

  const recommendedExercises: RecommendedExerciseItem[] = selected.map(({ ex, recStatus }) => ({
    exercise: ex,
    sets: rxSets,
    reps: rxReps,
    restSeconds: rxRest,
    isAITracked: isExerciseAITracked(ex.slug),
    selectionReason:
      recStatus === 'Ready'
        ? `${ex.primary_muscle_group} is estimated ready (>48h since last logged session)`
        : recStatus === undefined
          ? `${ex.primary_muscle_group} has not been trained recently`
          : `Included for balanced ${goalLabel.toLowerCase()} coverage`,
  }));

  const targetMuscleGroups = Array.from(
    new Set(recommendedExercises.map((r) => r.exercise.primary_muscle_group))
  );
  const totalSets = recommendedExercises.reduce((acc, r) => acc + r.sets, 0);
  const estimatedDurationMinutes = Math.min(targetDuration, Math.max(15, 8 + totalSets * 3));

  const recentlyTrainedMuscles = muscleRecovery
    .filter((m) => m.status === 'Recently Trained')
    .map((m) => m.muscleGroup);

  const supportingEvidence: string[] = [];
  if (!hasSufficientHistory) {
    supportingEvidence.push(
      `No completed sessions logged yet — using your ${fitnessLevel} level and ${goalLabel} goal as a safe starting baseline.`
    );
  } else {
    supportingEvidence.push(
      `Based on ${completedSessions.length} completed workout${completedSessions.length > 1 ? 's' : ''} and ${progressionSuggestions.length} tracked exercise${progressionSuggestions.length === 1 ? '' : 's'}.`
    );
    if (recentlyTrainedMuscles.length > 0) {
      supportingEvidence.push(
        `Deprioritized recently trained muscles: ${recentlyTrainedMuscles.join(', ')}.`
      );
    }
  }
  if (equipmentAvailable.length > 0) {
    supportingEvidence.push(`Filtered for your recorded equipment: ${equipmentAvailable.join(', ')}.`);
  }

  const leadCategory = recommendedExercises[0]?.exercise.category ?? 'strength';

  const recommendedWorkout: RecommendedNextWorkout = {
    title: hasSufficientHistory
      ? `${goalLabel}: ${targetMuscleGroups.slice(0, 2).join(' & ') || 'Full-Body'} Focus`
      : `Foundation ${goalLabel} Starter`,
    category: leadCategory,
    targetMuscleGroups,
    exercises: recommendedExercises,
    estimatedDurationMinutes,
    explanation: hasSufficientHistory
      ? `Prioritizes recovered muscle groups aligned with your ${goalLabel.toLowerCase()} goal within your ~${targetDuration}-minute session target.`
      : `Baseline ${fitnessLevel} workout generated from your profile and Supabase catalog because no completed workout history is recorded yet.`,
    supportingEvidence,
    isDefaultBaseline: !hasSufficientHistory,
  };

  // Top summary headline
  const lowFormItem = formRecommendations.find(
    (f) =>
      (f.latestFormScore !== null && f.latestFormScore < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold) ||
      (f.averageFormScore !== null && f.averageFormScore < RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold)
  );
  const readyProgression = progressionSuggestions.find(
    (p) => p.action === 'increase_weight' || p.action === 'increase_reps'
  );

  let summaryHeadline = 'Start with your personalized foundation workout';
  let summaryDetail =
    'Log your first completed session to unlock muscle recovery estimates, progressive overload targets, and form-based insights.';

  if (lowFormItem) {
    summaryHeadline = `Focus on ${lowFormItem.exerciseName} technique before adding load`;
    summaryDetail = `Recent AI form score (${lowFormItem.latestFormScore ?? lowFormItem.averageFormScore}%) is below ${RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold}%. Prioritizing form quality supports safer progression.`;
  } else if (readyProgression) {
    summaryHeadline = `${readyProgression.exerciseName} is ready for ${readyProgression.actionLabel.toLowerCase()}`;
    summaryDetail = `${readyProgression.reason} Suggested target: ${readyProgression.suggestedTarget}.`;
  } else if (hasSufficientHistory) {
    summaryHeadline = `Next up: ${recommendedWorkout.title}`;
    summaryDetail = recommendedWorkout.explanation;
  }

  return {
    recommendedWorkout,
    muscleRecovery,
    recoveryDisclaimer:
      'Recovery status is an estimate based on logged training activity (~48h heuristic), not a biological or medical measurement.',
    progressionSuggestions,
    formRecommendations,
    summaryHeadline,
    summaryDetail,
    hasSufficientHistory,
    generatedAt: new Date().toISOString(),
  };
}
