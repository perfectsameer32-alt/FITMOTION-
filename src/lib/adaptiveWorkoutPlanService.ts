import { Exercise, FitnessGoal, Profile, WorkoutPreferences } from '../types/database';
import { WorkoutSessionWithLogs } from './workoutService';
import {
  generatePersonalizedWorkoutPlan,
  GeneratedWorkoutPlan,
  PlannedWorkoutDay,
} from './workoutPlanService';
import {
  calculateMuscleRecoveryStatus,
  fetchWorkoutRecommendationContext,
  generateProgressionRecommendations,
  MuscleRecoveryItem,
  ProgressionRecommendation,
  RECOMMENDATION_THRESHOLDS,
  RecommendationContextData,
} from './workoutRecommendationService';

export type AdaptiveDayStatus =
  | 'completed'
  | 'upcoming'
  | 'missed'
  | 'rest'
  | 'rescheduled'
  | 'skipped';

export type DayOverrideAction =
  | 'reschedule'
  | 'skip'
  | 'mark_missed'
  | 'retain_original';

export interface UserScheduleOverride {
  dayIndex: number; // 0 = Monday ... 6 = Sunday
  action: DayOverrideAction;
  targetDayIndex?: number; // For 'reschedule'
  updatedAt: string;
}

export interface WeeklyPerformanceAnalysis {
  weekStartIso: string;
  todayIndex: number; // 0 = Monday ... 6 = Sunday
  completedDayIndices: number[];
  completedWorkoutsCount: number;
  totalSets: number;
  totalReps: number;
  averageFormScore: number | null;
  formTrend: 'improving' | 'declining' | 'stable' | 'insufficient_data';
  hasSufficientHistory: boolean;
}

export interface MissedWorkoutItem {
  dayIndex: number;
  dayName: string;
  focusTitle: string;
  targetMuscleGroups: string[];
  suggestedRescheduleDayIndex: number | null;
  suggestedRescheduleDayName: string | null;
  reason: string;
}

export interface ScheduleAdjustment {
  dayIndex: number;
  dayName: string;
  adjustmentType: 'rescheduled' | 'skipped' | 'recovery_shift' | 'retained';
  summary: string;
}

export interface AdaptiveDifficultyRecommendation {
  exerciseId: string;
  exerciseName: string;
  status: 'progress' | 'technique_focus' | 'maintain_or_reduce' | 'insufficient_history';
  headline: string;
  detail: string;
  confidenceNote: string;
}

export interface AdaptiveWorkoutDay extends PlannedWorkoutDay {
  status: AdaptiveDayStatus;
  originalFocusTitle: string;
  originalIsRecoveryDay: boolean;
  wasAdapted: boolean;
  adaptationNote: string | null;
  rescheduledFromDayName?: string | null;
}

export interface WeeklyReviewSummary {
  plannedWorkoutsCount: number;
  completedWorkoutsCount: number;
  totalSets: number;
  totalReps: number;
  averageFormScore: number | null;
  formTrendSummary: string;
  missedWorkoutsCount: number;
  recoveryObservations: string[];
  changesMade: string[];
  nextWeekRecommendations: string[];
}

export interface AdaptiveWeeklyPlanResult {
  basePlan: GeneratedWorkoutPlan;
  adaptedSchedule: AdaptiveWorkoutDay[];
  weeklyPerformance: WeeklyPerformanceAnalysis;
  missedWorkouts: MissedWorkoutItem[];
  recoveryItems: MuscleRecoveryItem[];
  recoveryDisclaimer: string;
  adjustments: ScheduleAdjustment[];
  adaptiveDifficulty: AdaptiveDifficultyRecommendation[];
  weeklyReview: WeeklyReviewSummary;
  retainOriginalMode: boolean;
  generatedAt: string;
}

const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export async function fetchAdaptivePlanContext(
  userId: string
): Promise<{ data: RecommendationContextData; error: string | null }> {
  return fetchWorkoutRecommendationContext(userId);
}

function getLocalMondayAndTodayIndex(nowMs: number): {
  mondayStartMs: number;
  weekStartIso: string;
  todayIndex: number;
} {
  const nowDate = new Date(nowMs);
  const jsDay = nowDate.getDay(); // 0=Sun, 1=Mon
  const todayIndex = jsDay === 0 ? 6 : jsDay - 1;
  const monday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() - todayIndex
  );
  const yyyy = monday.getFullYear();
  const mm = String(monday.getMonth() + 1).padStart(2, '0');
  const dd = String(monday.getDate()).padStart(2, '0');
  return {
    mondayStartMs: monday.getTime(),
    weekStartIso: `${yyyy}-${mm}-${dd}`,
    todayIndex,
  };
}

export function analyzeWeeklyPerformance(
  sessions: WorkoutSessionWithLogs[],
  nowMs: number = Date.now()
): WeeklyPerformanceAnalysis {
  const { mondayStartMs, weekStartIso, todayIndex } = getLocalMondayAndTodayIndex(nowMs);

  const completedAll = sessions
    .filter((s) => Boolean(s.completed_at))
    .sort((a, b) => {
      const ta = new Date(a.completed_at || a.started_at).getTime();
      const tb = new Date(b.completed_at || b.started_at).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });

  const thisWeekCompleted = completedAll.filter((s) => {
    const ts = new Date(s.completed_at || s.started_at).getTime();
    return !Number.isNaN(ts) && ts >= mondayStartMs && ts <= nowMs;
  });

  const completedDaySet = new Set<number>();
  let totalSets = 0;
  let totalReps = 0;
  let formSum = 0;
  let formCount = 0;
  const sessionFormAverages: number[] = [];
  const seenLogIds = new Set<string>();

  for (const session of thisWeekCompleted) {
    const ts = new Date(session.completed_at || session.started_at).getTime();
    const d = new Date(ts);
    const jsDay = d.getDay();
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    completedDaySet.add(idx);

    const logs = session.workout_logs ?? [];
    let sessFormSum = 0;
    let sessFormCount = 0;

    for (const log of logs) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);
      totalSets += 1;
      totalReps += Math.max(0, Number(log.reps_completed) || 0);
      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        formSum += log.form_score;
        formCount += 1;
        sessFormSum += log.form_score;
        sessFormCount += 1;
      }
    }

    if (
      sessFormCount === 0 &&
      typeof session.average_form_score === 'number' &&
      !Number.isNaN(session.average_form_score)
    ) {
      formSum += session.average_form_score;
      formCount += 1;
      sessionFormAverages.push(session.average_form_score);
    } else if (sessFormCount > 0) {
      sessionFormAverages.push(Math.round(sessFormSum / sessFormCount));
    }
  }

  let formTrend: WeeklyPerformanceAnalysis['formTrend'] = 'insufficient_data';
  if (sessionFormAverages.length >= 2) {
    const first = sessionFormAverages[0];
    const latest = sessionFormAverages[sessionFormAverages.length - 1];
    if (latest - first >= 3) formTrend = 'improving';
    else if (latest - first <= -4) formTrend = 'declining';
    else formTrend = 'stable';
  }

  return {
    weekStartIso,
    todayIndex,
    completedDayIndices: Array.from(completedDaySet).sort((a, b) => a - b),
    completedWorkoutsCount: thisWeekCompleted.length,
    totalSets,
    totalReps,
    averageFormScore: formCount > 0 ? Math.round(formSum / formCount) : null,
    formTrend,
    hasSufficientHistory: completedAll.length > 0,
  };
}

/**
 * Identifies missed workouts strictly for past days in the current week (dayIndex < todayIndex)
 * or days explicitly marked missed by the user. Never auto-marks today's workout as missed.
 */
export function identifyMissedWorkouts(
  basePlan: GeneratedWorkoutPlan,
  weeklyPerf: WeeklyPerformanceAnalysis,
  overrides: UserScheduleOverride[]
): MissedWorkoutItem[] {
  const completedSet = new Set(weeklyPerf.completedDayIndices);
  const overrideMap = new Map<number, UserScheduleOverride>();
  for (const ov of overrides) overrideMap.set(ov.dayIndex, ov);

  const missed: MissedWorkoutItem[] = [];

  for (const day of basePlan.weeklySchedule) {
    if (day.isRecoveryDay) continue;
    if (completedSet.has(day.dayIndex)) continue;

    const ov = overrideMap.get(day.dayIndex);
    if (ov?.action === 'skip' || ov?.action === 'reschedule') continue;

    const isPastDay = day.dayIndex < weeklyPerf.todayIndex;
    const isExplicitlyMarkedMissed = ov?.action === 'mark_missed';

    if (!isPastDay && !isExplicitlyMarkedMissed) {
      continue;
    }

    // Find safest upcoming rest day (dayIndex >= todayIndex) that does NOT stack consecutive demanding days if avoidable
    let suggestedTarget: number | null = null;
    for (let candIdx = weeklyPerf.todayIndex; candIdx < 7; candIdx++) {
      const candDay = basePlan.weeklySchedule[candIdx];
      if (!candDay || !candDay.isRecoveryDay) continue;
      if (completedSet.has(candIdx)) continue;
      // Avoid stacking 3+ consecutive training days where possible
      const prevBusy = candIdx > 0 && !basePlan.weeklySchedule[candIdx - 1].isRecoveryDay;
      const nextBusy = candIdx < 6 && !basePlan.weeklySchedule[candIdx + 1].isRecoveryDay;
      if (!(prevBusy && nextBusy)) {
        suggestedTarget = candIdx;
        break;
      }
      if (suggestedTarget === null) {
        suggestedTarget = candIdx;
      }
    }

    missed.push({
      dayIndex: day.dayIndex,
      dayName: day.dayName,
      focusTitle: day.focusTitle,
      targetMuscleGroups: day.targetMuscleGroups,
      suggestedRescheduleDayIndex: suggestedTarget,
      suggestedRescheduleDayName:
        suggestedTarget !== null ? WEEK_DAYS[suggestedTarget] : null,
      reason: isExplicitlyMarkedMissed
        ? 'Marked as missed by user.'
        : `Scheduled for ${day.dayName} with no completed workout logged.`,
    });
  }

  return missed;
}

export function calculateScheduleAdjustments(
  basePlan: GeneratedWorkoutPlan,
  missedWorkouts: MissedWorkoutItem[],
  recoveryItems: MuscleRecoveryItem[],
  overrides: UserScheduleOverride[],
  todayIndex: number
): {
  retainOriginalMode: boolean;
  adjustments: ScheduleAdjustment[];
  rescheduleTargetMap: Map<number, { fromDay: PlannedWorkoutDay; fromDayName: string }>;
  skippedSet: Set<number>;
  markedMissedSet: Set<number>;
} {
  const retainOriginalMode = overrides.some((o) => o.action === 'retain_original');
  const adjustments: ScheduleAdjustment[] = [];
  const rescheduleTargetMap = new Map<
    number,
    { fromDay: PlannedWorkoutDay; fromDayName: string }
  >();
  const skippedSet = new Set<number>();
  const markedMissedSet = new Set<number>();

  if (retainOriginalMode) {
    adjustments.push({
      dayIndex: todayIndex,
      dayName: WEEK_DAYS[todayIndex],
      adjustmentType: 'retained',
      summary: 'Retaining original weekly schedule per user preference.',
    });
    return {
      retainOriginalMode,
      adjustments,
      rescheduleTargetMap,
      skippedSet,
      markedMissedSet,
    };
  }

  for (const ov of overrides) {
    const sourceDay = basePlan.weeklySchedule[ov.dayIndex];
    if (!sourceDay) continue;

    if (ov.action === 'skip') {
      skippedSet.add(ov.dayIndex);
      adjustments.push({
        dayIndex: ov.dayIndex,
        dayName: sourceDay.dayName,
        adjustmentType: 'skipped',
        summary: `Skipped ${sourceDay.dayName} (${sourceDay.focusTitle}) to preserve weekly recovery balance.`,
      });
    } else if (ov.action === 'mark_missed') {
      markedMissedSet.add(ov.dayIndex);
    } else if (
      ov.action === 'reschedule' &&
      typeof ov.targetDayIndex === 'number' &&
      ov.targetDayIndex >= todayIndex &&
      ov.targetDayIndex < 7
    ) {
      const targetDay = basePlan.weeklySchedule[ov.targetDayIndex];
      if (targetDay && targetDay.isRecoveryDay && !rescheduleTargetMap.has(ov.targetDayIndex)) {
        rescheduleTargetMap.set(ov.targetDayIndex, {
          fromDay: sourceDay,
          fromDayName: sourceDay.dayName,
        });
        adjustments.push({
          dayIndex: ov.targetDayIndex,
          dayName: targetDay.dayName,
          adjustmentType: 'rescheduled',
          summary: `Rescheduled ${sourceDay.dayName}'s "${sourceDay.focusTitle}" to ${targetDay.dayName}.`,
        });
      }
    }
  }

  // Check if any upcoming training day targets a muscle group currently marked 'Recently Trained'
  const fatiguedMuscles = new Set(
    recoveryItems
      .filter((r) => r.status === 'Recently Trained')
      .map((r) => r.muscleGroup.toLowerCase())
  );

  for (const day of basePlan.weeklySchedule) {
    if (day.dayIndex < todayIndex || day.isRecoveryDay || skippedSet.has(day.dayIndex)) continue;
    const overlapping = day.targetMuscleGroups.filter((m) =>
      fatiguedMuscles.has(m.toLowerCase())
    );
    if (overlapping.length > 0 && day.dayIndex === todayIndex) {
      adjustments.push({
        dayIndex: day.dayIndex,
        dayName: day.dayName,
        adjustmentType: 'recovery_shift',
        summary: `${day.dayName}: ${overlapping.join(', ')} was recently trained (<24h). Consider lighter technique work or swapping with a rest day.`,
      });
    }
  }

  return {
    retainOriginalMode,
    adjustments,
    rescheduleTargetMap,
    skippedSet,
    markedMissedSet,
  };
}

function buildAdaptiveDifficulty(
  progressionItems: ProgressionRecommendation[],
  hasSufficientHistory: boolean
): AdaptiveDifficultyRecommendation[] {
  if (!hasSufficientHistory || progressionItems.length === 0) {
    return [];
  }

  return progressionItems.map((p) => {
    if (p.action === 'improve_technique') {
      return {
        exerciseId: p.exerciseId,
        exerciseName: p.exerciseName,
        status: 'technique_focus',
        headline: 'Prioritize Technique Before Progression',
        detail: p.reason,
        confidenceNote: p.confidenceNote,
      };
    }
    if (p.action === 'reduce_or_recover' || p.action === 'maintain') {
      return {
        exerciseId: p.exerciseId,
        exerciseName: p.exerciseName,
        status: 'maintain_or_reduce',
        headline: p.actionLabel,
        detail: p.reason,
        confidenceNote: p.confidenceNote,
      };
    }
    if (p.action === 'build_baseline') {
      return {
        exerciseId: p.exerciseId,
        exerciseName: p.exerciseName,
        status: 'insufficient_history',
        headline: 'Maintain Existing Plan (Baseline)',
        detail: p.reason,
        confidenceNote: p.confidenceNote,
      };
    }
    return {
      exerciseId: p.exerciseId,
      exerciseName: p.exerciseName,
      status: 'progress',
      headline: `${p.actionLabel}: ${p.suggestedTarget}`,
      detail: p.reason,
      confidenceNote: p.confidenceNote,
    };
  });
}

export function generateWeeklyReview(params: {
  basePlan: GeneratedWorkoutPlan;
  weeklyPerformance: WeeklyPerformanceAnalysis;
  missedWorkouts: MissedWorkoutItem[];
  recoveryItems: MuscleRecoveryItem[];
  adjustments: ScheduleAdjustment[];
  adaptiveDifficulty: AdaptiveDifficultyRecommendation[];
}): WeeklyReviewSummary {
  const {
    basePlan,
    weeklyPerformance,
    missedWorkouts,
    recoveryItems,
    adjustments,
    adaptiveDifficulty,
  } = params;

  const plannedWorkoutsCount = basePlan.weeklySchedule.filter((d) => !d.isRecoveryDay).length;

  let formTrendSummary = 'Insufficient scored sets this week to establish a form trend.';
  if (weeklyPerformance.averageFormScore !== null) {
    formTrendSummary =
      weeklyPerformance.formTrend === 'improving'
        ? `Weekly average form score is ${weeklyPerformance.averageFormScore}% (trending upward).`
        : weeklyPerformance.formTrend === 'declining'
          ? `Weekly average form score is ${weeklyPerformance.averageFormScore}% (slight dip — prioritize control).`
          : `Weekly average form score is ${weeklyPerformance.averageFormScore}%.`;
  }

  const recoveryObservations =
    recoveryItems.length > 0
      ? recoveryItems.slice(0, 4).map((r) => `${r.muscleGroup}: ${r.status} (${r.recommendedAction})`)
      : ['No completed workouts logged yet to estimate muscle recovery.'];

  const changesMade =
    adjustments.length > 0
      ? adjustments.map((a) => a.summary)
      : ['No schedule overrides applied; following your planned weekly split.'];

  const nextWeekRecommendations: string[] = [];
  if (!weeklyPerformance.hasSufficientHistory) {
    nextWeekRecommendations.push(
      'Complete your first scheduled workout to unlock adaptive load progression and recovery tracking.'
    );
  } else {
    const techniqueCount = adaptiveDifficulty.filter((d) => d.status === 'technique_focus').length;
    const progressCount = adaptiveDifficulty.filter((d) => d.status === 'progress').length;
    if (techniqueCount > 0) {
      nextWeekRecommendations.push(
        `Focus on technique quality (<${RECOMMENDATION_THRESHOLDS.lowFormScoreThreshold}% form score detected) before adding load next week.`
      );
    }
    if (progressCount > 0) {
      nextWeekRecommendations.push(
        `${progressCount} exercise${progressCount > 1 ? 's are' : ' is'} ready for conservative progression based on consistent logs.`
      );
    }
    if (missedWorkouts.length >= 2) {
      nextWeekRecommendations.push(
        'Multiple sessions were missed this week — consider adjusting your preferred workout days in Profile Settings for a more sustainable cadence.'
      );
    }
    if (nextWeekRecommendations.length === 0) {
      nextWeekRecommendations.push(
        'Maintain your current training frequency and log sets consistently to track multi-week progression.'
      );
    }
  }

  return {
    plannedWorkoutsCount,
    completedWorkoutsCount: weeklyPerformance.completedWorkoutsCount,
    totalSets: weeklyPerformance.totalSets,
    totalReps: weeklyPerformance.totalReps,
    averageFormScore: weeklyPerformance.averageFormScore,
    formTrendSummary,
    missedWorkoutsCount: missedWorkouts.length,
    recoveryObservations,
    changesMade,
    nextWeekRecommendations,
  };
}

export function adaptWeeklyWorkoutPlan(params: {
  profile: Profile | null;
  preferences: WorkoutPreferences | null;
  fitnessGoals: FitnessGoal[];
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
  overrides?: UserScheduleOverride[];
  nowMs?: number;
}): AdaptiveWeeklyPlanResult {
  const {
    profile,
    preferences,
    fitnessGoals,
    exercises,
    sessions,
    overrides = [],
    nowMs = Date.now(),
  } = params;

  const basePlan = generatePersonalizedWorkoutPlan({
    profile,
    preferences,
    fitnessGoals,
    exercises,
    recentSessions: sessions,
  });

  const weeklyPerformance = analyzeWeeklyPerformance(sessions, nowMs);
  const recoveryItems = calculateMuscleRecoveryStatus(sessions, exercises, nowMs);
  const missedWorkouts = identifyMissedWorkouts(basePlan, weeklyPerformance, overrides);

  const {
    retainOriginalMode,
    adjustments,
    rescheduleTargetMap,
    skippedSet,
    markedMissedSet,
  } = calculateScheduleAdjustments(
    basePlan,
    missedWorkouts,
    recoveryItems,
    overrides,
    weeklyPerformance.todayIndex
  );

  const completedSet = new Set(weeklyPerformance.completedDayIndices);
  const progressionItems = generateProgressionRecommendations(sessions, exercises);
  const adaptiveDifficulty = buildAdaptiveDifficulty(
    progressionItems,
    weeklyPerformance.hasSufficientHistory
  );

  const adaptedSchedule: AdaptiveWorkoutDay[] = basePlan.weeklySchedule.map((day) => {
    const isCompleted = completedSet.has(day.dayIndex);
    const rescheduleEntry = rescheduleTargetMap.get(day.dayIndex);
    const isSkipped = skippedSet.has(day.dayIndex);
    const isPastMissed =
      !day.isRecoveryDay &&
      !isCompleted &&
      !isSkipped &&
      (day.dayIndex < weeklyPerformance.todayIndex || markedMissedSet.has(day.dayIndex)) &&
      !overrides.some((o) => o.dayIndex === day.dayIndex && o.action === 'reschedule');

    if (rescheduleEntry && !isCompleted) {
      return {
        ...rescheduleEntry.fromDay,
        dayName: day.dayName,
        dayIndex: day.dayIndex,
        status: 'rescheduled',
        originalFocusTitle: day.focusTitle,
        originalIsRecoveryDay: day.isRecoveryDay,
        wasAdapted: true,
        rescheduledFromDayName: rescheduleEntry.fromDayName,
        adaptationNote: `Moved from ${rescheduleEntry.fromDayName} to preserve recovery balance.`,
      };
    }

    let status: AdaptiveDayStatus = 'rest';
    let adaptationNote: string | null = null;

    if (day.isRecoveryDay) {
      status = isCompleted ? 'completed' : 'rest';
    } else if (isCompleted) {
      status = 'completed';
    } else if (isSkipped) {
      status = 'skipped';
      adaptationNote = 'Skipped by user to maintain sustainable weekly volume.';
    } else if (isPastMissed) {
      status = 'missed';
      adaptationNote = 'Not completed on scheduled day.';
    } else {
      status = 'upcoming';
      const recAdj = adjustments.find(
        (a) => a.dayIndex === day.dayIndex && a.adjustmentType === 'recovery_shift'
      );
      if (recAdj) adaptationNote = recAdj.summary;
    }

    return {
      ...day,
      status,
      originalFocusTitle: day.focusTitle,
      originalIsRecoveryDay: day.isRecoveryDay,
      wasAdapted: Boolean(adaptationNote),
      adaptationNote,
    };
  });

  const weeklyReview = generateWeeklyReview({
    basePlan,
    weeklyPerformance,
    missedWorkouts,
    recoveryItems,
    adjustments,
    adaptiveDifficulty,
  });

  return {
    basePlan,
    adaptedSchedule,
    weeklyPerformance,
    missedWorkouts,
    recoveryItems,
    recoveryDisclaimer:
      'Recovery status is an estimate based on logged training activity (~48h heuristic), not a biological or medical measurement.',
    adjustments,
    adaptiveDifficulty,
    weeklyReview,
    retainOriginalMode,
    generatedAt: new Date().toISOString(),
  };
}
