import {
  Exercise,
  FitnessGoal,
  WorkoutPreferences,
} from '../types/database';
import { WorkoutSessionWithLogs } from './workoutService';

export type AnalyticsDateRange = '7d' | '30d' | '90d' | 'all';

export interface ProgressSummaryMetrics {
  totalCompletedWorkouts: number;
  totalTrainingDurationSeconds: number;
  totalRepetitions: number;
  totalEstimatedCalories: number;
  averageFormScore: number | null;
  weeklyWorkoutFrequency: number;
}

export interface WeeklyFrequencyPoint {
  weekStart: string;
  weekLabel: string;
  workouts: number;
  durationMinutes: number;
  totalReps: number;
}

export interface FormScorePoint {
  isoDate: string;
  dateLabel: string;
  formScore: number;
  sessionTitle: string;
}

export interface RepetitionsPoint {
  isoDate: string;
  dateLabel: string;
  reps: number;
  sets: number;
  sessionTitle: string;
}

export interface DurationTrendPoint {
  isoDate: string;
  dateLabel: string;
  durationMinutes: number;
  estimatedCalories: number;
  sessionTitle: string;
}

export interface WeightProgressionPoint {
  isoDate: string;
  dateLabel: string;
  maxWeightKg: number;
  avgWeightKg: number;
  totalReps: number;
  avgFormScore: number | null;
}

export interface ExerciseSessionSnapshot {
  dateLabel: string;
  totalReps: number;
  maxWeightKg: number | null;
  avgFormScore: number | null;
}

export interface ExerciseProgressSummary {
  exerciseId: string;
  exerciseName: string;
  primaryMuscleGroup: string;
  sessionsCount: number;
  totalSets: number;
  totalReps: number;
  hasWeightData: boolean;
  maxWeightKg: number | null;
  latestWeightKg: number | null;
  maxRepsInSet: number;
  bestFormScore: number | null;
  latestFormScore: number | null;
  latestPerformance: ExerciseSessionSnapshot | null;
  previousPerformance: ExerciseSessionSnapshot | null;
  trendStatus: 'improving' | 'declining' | 'stable' | 'insufficient_data';
  trendReason: string;
  weightSeries: WeightProgressionPoint[];
}

export interface MuscleFrequencyItem {
  muscleGroup: string;
  setsCount: number;
  totalReps: number;
  sessionsCount: number;
}

export interface PeriodMetrics {
  workoutsCompleted: number;
  durationMinutes: number;
  totalReps: number;
  estimatedCalories: number;
  averageFormScore: number | null;
  topExerciseOrMuscle: string | null;
}

export interface PeriodComparisonReport {
  label: string;
  current: PeriodMetrics;
  previous: PeriodMetrics;
  workoutsDelta: number;
  workoutsPercentChange: number | null;
  repsDelta: number;
  repsPercentChange: number | null;
  durationDeltaMinutes: number;
  formScoreDelta: number | null;
}

export interface GoalAdherenceReport {
  hasScheduleGoal: boolean;
  scheduledDaysPerWeek: number;
  scheduledDaysLabels: string[];
  completedThisWeek: number;
  missedScheduledDaysThisWeek: number | null;
  goalLabel: string | null;
}

export interface EvidenceInsight {
  kind: 'observation' | 'recommendation';
  sentiment: 'positive' | 'warning' | 'neutral';
  text: string;
}

export interface PerformanceInsights {
  improvingExercises: ExerciseProgressSummary[];
  decliningExercises: ExerciseProgressSummary[];
  mostTrainedMuscles: MuscleFrequencyItem[];
  consistencySummary: string;
  evidenceBasedInsights: EvidenceInsight[];
  personalRecords: {
    exerciseName: string;
    metricLabel: string;
    valueLabel: string;
    measurementType: 'measured';
  }[];
}

export interface ProgressAnalyticsResult {
  summary: ProgressSummaryMetrics;
  weeklyFrequencySeries: WeeklyFrequencyPoint[];
  formScoreSeries: FormScorePoint[];
  repetitionsSeries: RepetitionsPoint[];
  durationSeries: DurationTrendPoint[];
  exerciseProgressList: ExerciseProgressSummary[];
  selectedExerciseProgress: ExerciseProgressSummary | null;
  insights: PerformanceInsights;
  weeklyReport: PeriodComparisonReport;
  monthlyReport: PeriodComparisonReport;
  goalAdherence: GoalAdherenceReport;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getSessionTimestamp(session: WorkoutSessionWithLogs): number {
  const ts = new Date(session.completed_at || session.started_at).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function formatShortDate(ts: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

function getIsoWeekStart(ts: number): { key: string; label: string } {
  const date = new Date(ts);
  const day = date.getDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
  const yyyy = monday.getFullYear();
  const mm = String(monday.getMonth() + 1).padStart(2, '0');
  const dd = String(monday.getDate()).padStart(2, '0');
  const key = `${yyyy}-${mm}-${dd}`;
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(monday);
  return { key, label };
}

function computePercentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function computePeriodMetrics(sessions: WorkoutSessionWithLogs[]): PeriodMetrics {
  const workoutsCompleted = sessions.length;
  const durationMinutes = Math.round(
    sessions.reduce((acc, s) => acc + (s.duration_seconds || 0), 0) / 60
  );
  const estimatedCalories = Math.round(
    sessions.reduce((acc, s) => acc + Number(s.calories_burned_est || 0), 0)
  );

  let totalReps = 0;
  let validFormScoreSum = 0;
  let validScoredSetCount = 0;
  const freqMap = new Map<string, number>();

  for (const session of sessions) {
    const logs = session.workout_logs ?? [];
    let sessionHasScoredLog = false;

    for (const log of logs) {
      totalReps += log.reps_completed || 0;
      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        validFormScoreSum += log.form_score;
        validScoredSetCount += 1;
        sessionHasScoredLog = true;
      }
      const label = log.exercise?.name || log.exercise?.primary_muscle_group;
      if (label) {
        freqMap.set(label, (freqMap.get(label) || 0) + 1);
      }
    }
    if (
      !sessionHasScoredLog &&
      typeof session.average_form_score === 'number' &&
      !Number.isNaN(session.average_form_score)
    ) {
      validFormScoreSum += session.average_form_score;
      validScoredSetCount += 1;
    }
  }

  const averageFormScore =
    validScoredSetCount > 0 ? Math.round(validFormScoreSum / validScoredSetCount) : null;

  let topExerciseOrMuscle: string | null = null;
  let maxCount = 0;
  for (const [name, count] of freqMap.entries()) {
    if (count > maxCount) {
      maxCount = count;
      topExerciseOrMuscle = name;
    }
  }

  return {
    workoutsCompleted,
    durationMinutes,
    totalReps,
    estimatedCalories,
    averageFormScore,
    topExerciseOrMuscle,
  };
}

function buildPeriodComparison(
  label: string,
  allCompletedSessions: WorkoutSessionWithLogs[],
  daysWindow: number,
  nowMs: number
): PeriodComparisonReport {
  const currentStart = nowMs - daysWindow * MS_PER_DAY;
  const previousStart = nowMs - daysWindow * 2 * MS_PER_DAY;

  const currentSessions = allCompletedSessions.filter((s) => {
    const ts = getSessionTimestamp(s);
    return ts >= currentStart && ts <= nowMs;
  });

  const previousSessions = allCompletedSessions.filter((s) => {
    const ts = getSessionTimestamp(s);
    return ts >= previousStart && ts < currentStart;
  });

  const current = computePeriodMetrics(currentSessions);
  const previous = computePeriodMetrics(previousSessions);

  return {
    label,
    current,
    previous,
    workoutsDelta: current.workoutsCompleted - previous.workoutsCompleted,
    workoutsPercentChange: computePercentChange(
      current.workoutsCompleted,
      previous.workoutsCompleted
    ),
    repsDelta: current.totalReps - previous.totalReps,
    repsPercentChange: computePercentChange(current.totalReps, previous.totalReps),
    durationDeltaMinutes: current.durationMinutes - previous.durationMinutes,
    formScoreDelta:
      current.averageFormScore !== null && previous.averageFormScore !== null
        ? current.averageFormScore - previous.averageFormScore
        : null,
  };
}

function computeGoalAdherence(
  allCompletedSessions: WorkoutSessionWithLogs[],
  preferences: WorkoutPreferences | null,
  fitnessGoals: FitnessGoal[],
  nowMs: number
): GoalAdherenceReport {
  const scheduledDays = preferences?.workout_days ?? [];
  const activeGoal = fitnessGoals[0] ?? null;

  if (scheduledDays.length === 0 && !activeGoal) {
    return {
      hasScheduleGoal: false,
      scheduledDaysPerWeek: 0,
      scheduledDaysLabels: [],
      completedThisWeek: 0,
      missedScheduledDaysThisWeek: null,
      goalLabel: null,
    };
  }

  // Count completed sessions in the current calendar week (Monday -> Today)
  const nowDate = new Date(nowMs);
  const dayOfWeek = nowDate.getDay(); // 0 Sun, 1 Mon ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayStart = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() + diffToMonday
  ).getTime();

  const weekSessions = allCompletedSessions.filter((s) => {
    const ts = getSessionTimestamp(s);
    return ts >= mondayStart && ts <= nowMs;
  });

  const completedDayNames = new Set(
    weekSessions.map((s) =>
      new Intl.DateTimeFormat('en-US', { weekday: 'long' })
        .format(new Date(getSessionTimestamp(s)))
        .toLowerCase()
    )
  );

  let missedScheduledDaysThisWeek: number | null = null;

  if (scheduledDays.length > 0) {
    const dayOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const todayIdx = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    // Only count scheduled days that have already elapsed before today (so today isn't marked missed yet)
    const elapsedScheduledDays = scheduledDays.filter((d) => {
      const idx = dayOrder.indexOf(d.trim().toLowerCase());
      return idx !== -1 && idx < todayIdx;
    });

    missedScheduledDaysThisWeek = elapsedScheduledDays.filter(
      (d) => !completedDayNames.has(d.trim().toLowerCase())
    ).length;
  }

  return {
    hasScheduleGoal: true,
    scheduledDaysPerWeek: scheduledDays.length,
    scheduledDaysLabels: scheduledDays,
    completedThisWeek: weekSessions.length,
    missedScheduledDaysThisWeek,
    goalLabel: activeGoal ? activeGoal.goal_type.replace('_', ' ') : null,
  };
}

/**
 * Computes comprehensive progress analytics strictly from real Supabase records.
 * Never fabricates missing weights, form scores, or improvement claims.
 */
export function computeProgressAnalytics(params: {
  sessions: WorkoutSessionWithLogs[];
  exercises: Exercise[];
  preferences: WorkoutPreferences | null;
  fitnessGoals: FitnessGoal[];
  dateRange: AnalyticsDateRange;
  selectedExerciseId: string;
}): ProgressAnalyticsResult {
  const {
    sessions,
    exercises,
    preferences,
    fitnessGoals,
    dateRange,
    selectedExerciseId,
  } = params;

  const nowMs = Date.now();
  const completedSessions = sessions
    .filter((s) => Boolean(s.completed_at))
    .sort((a, b) => getSessionTimestamp(a) - getSessionTimestamp(b));

  // Apply date-range filter
  const rangeDaysMap: Record<AnalyticsDateRange, number | null> = {
    '7d': 7,
    '30d': 30,
    '90d': 90,
    all: null,
  };
  const rangeDays = rangeDaysMap[dateRange];
  const cutoffMs = rangeDays !== null ? nowMs - rangeDays * MS_PER_DAY : null;

  const dateFilteredSessions =
    cutoffMs !== null
      ? completedSessions.filter((s) => getSessionTimestamp(s) >= cutoffMs)
      : completedSessions;

  // Apply exercise filter if selected
  const filteredSessions =
    selectedExerciseId === 'all'
      ? dateFilteredSessions
      : dateFilteredSessions.filter((s) =>
          (s.workout_logs ?? []).some((l) => l.exercise_id === selectedExerciseId)
        );

  // ── 1. Summary Metrics ───────────────────────────────────────────────
  // Workout-level duration & calories are always scoped to dateFilteredSessions
  // so a single exercise filter never attributes an entire multi-exercise session to one exercise.
  const totalCompletedWorkouts = dateFilteredSessions.length;
  const totalTrainingDurationSeconds = dateFilteredSessions.reduce(
    (acc, s) => acc + Math.max(0, Number(s.duration_seconds) || 0),
    0
  );
  const totalEstimatedCalories = Math.round(
    dateFilteredSessions.reduce((acc, s) => acc + Math.max(0, Number(s.calories_burned_est) || 0), 0)
  );

  let totalRepetitions = 0;
  let validFormScoreSum = 0;
  let validScoredSetCount = 0;

  for (const session of filteredSessions) {
    const logs =
      selectedExerciseId === 'all'
        ? session.workout_logs ?? []
        : (session.workout_logs ?? []).filter((l) => l.exercise_id === selectedExerciseId);

    let sessionHasScoredLog = false;
    for (const log of logs) {
      totalRepetitions += Math.max(0, Number(log.reps_completed) || 0);
      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        validFormScoreSum += log.form_score;
        validScoredSetCount += 1;
        sessionHasScoredLog = true;
      }
    }

    if (
      selectedExerciseId === 'all' &&
      !sessionHasScoredLog &&
      typeof session.average_form_score === 'number' &&
      !Number.isNaN(session.average_form_score)
    ) {
      validFormScoreSum += session.average_form_score;
      validScoredSetCount += 1;
    }
  }

  const averageFormScore =
    validScoredSetCount > 0 ? Math.round(validFormScoreSum / validScoredSetCount) : null;

  let weeklyWorkoutFrequency = 0;
  if (dateFilteredSessions.length > 0 && completedSessions.length > 0) {
    const firstEverTs = getSessionTimestamp(completedSessions[0]);
    const effectiveStartTs = cutoffMs !== null ? Math.max(cutoffMs, firstEverTs) : firstEverTs;
    const spanWeeks = Math.max(1, (nowMs - effectiveStartTs) / (7 * MS_PER_DAY));
    weeklyWorkoutFrequency = Number((dateFilteredSessions.length / spanWeeks).toFixed(1));
  }

  // ── 2. Time-Series Charts ────────────────────────────────────────────
  const weeklyMap = new Map<string, WeeklyFrequencyPoint>();
  const formScoreSeries: FormScorePoint[] = [];
  const repetitionsSeries: RepetitionsPoint[] = [];
  const durationSeries: DurationTrendPoint[] = [];

  for (const session of filteredSessions) {
    const ts = getSessionTimestamp(session);
    const isoDate = new Date(ts).toISOString();
    const dateLabel = formatShortDate(ts);

    const logs =
      selectedExerciseId === 'all'
        ? session.workout_logs ?? []
        : (session.workout_logs ?? []).filter((l) => l.exercise_id === selectedExerciseId);

    const sessionReps = logs.reduce((acc, l) => acc + (l.reps_completed || 0), 0);
    const sessionDurationMin = Math.round((session.duration_seconds || 0) / 60);

    // Weekly grouping
    const { key, label } = getIsoWeekStart(ts);
    const prevWeek = weeklyMap.get(key) || {
      weekStart: key,
      weekLabel: label,
      workouts: 0,
      durationMinutes: 0,
      totalReps: 0,
    };
    prevWeek.workouts += 1;
    prevWeek.durationMinutes += sessionDurationMin;
    prevWeek.totalReps += sessionReps;
    weeklyMap.set(key, prevWeek);

    // Form score series (only where real form scores exist)
    const logScores = logs
      .map((l) => l.form_score)
      .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
    const sessionScore =
      logScores.length > 0
        ? Math.round(logScores.reduce((a, b) => a + b, 0) / logScores.length)
        : selectedExerciseId === 'all' &&
            typeof session.average_form_score === 'number' &&
            !Number.isNaN(session.average_form_score)
          ? Math.round(session.average_form_score)
          : null;

    if (sessionScore !== null) {
      formScoreSeries.push({
        isoDate,
        dateLabel,
        formScore: sessionScore,
        sessionTitle: session.title,
      });
    }

    // Repetitions over time
    repetitionsSeries.push({
      isoDate,
      dateLabel,
      reps: sessionReps,
      sets: logs.length,
      sessionTitle: session.title,
    });

    // Duration & Estimated Calories trend
    durationSeries.push({
      isoDate,
      dateLabel,
      durationMinutes: sessionDurationMin,
      estimatedCalories: Math.round(Number(session.calories_burned_est || 0)),
      sessionTitle: session.title,
    });
  }

  const weeklyFrequencySeries = Array.from(weeklyMap.values()).sort((a, b) =>
    a.weekStart.localeCompare(b.weekStart)
  );

  // ── 3. Exercise-Specific Progress & Muscle Frequency ─────────────────
  const exerciseCatalogMap = new Map<string, Exercise>();
  for (const ex of exercises) {
    exerciseCatalogMap.set(ex.id, ex);
  }

  interface ExerciseSessionBucket {
    isoDate: string;
    dateLabel: string;
    weights: number[];
    totalReps: number;
    maxRepsInSet: number;
    setsCount: number;
    formScores: number[];
  }

  const exerciseBucketsMap = new Map<
    string,
    {
      name: string;
      primaryMuscleGroup: string;
      sessionBuckets: ExerciseSessionBucket[];
    }
  >();

  const muscleMap = new Map<
    string,
    { setsCount: number; totalReps: number; sessionIds: Set<string> }
  >();

  for (const session of dateFilteredSessions) {
    const ts = getSessionTimestamp(session);
    const isoDate = new Date(ts).toISOString();
    const dateLabel = formatShortDate(ts);

    // Group logs inside this session by exercise_id
    const perSessionEx = new Map<string, typeof session.workout_logs>();
    for (const log of session.workout_logs ?? []) {
      const list = perSessionEx.get(log.exercise_id) ?? [];
      list.push(log);
      perSessionEx.set(log.exercise_id, list);

      const exMeta = log.exercise || exerciseCatalogMap.get(log.exercise_id);
      const muscleName = exMeta?.primary_muscle_group || 'Unspecified';
      const mEntry = muscleMap.get(muscleName) || {
        setsCount: 0,
        totalReps: 0,
        sessionIds: new Set<string>(),
      };
      mEntry.setsCount += 1;
      mEntry.totalReps += log.reps_completed || 0;
      mEntry.sessionIds.add(session.id);
      muscleMap.set(muscleName, mEntry);
    }

    for (const [exId, exLogs] of perSessionEx.entries()) {
      if (!exLogs || exLogs.length === 0) continue;
      const firstEx = exLogs[0].exercise || exerciseCatalogMap.get(exId);
      const exName = firstEx?.name || 'Recorded Exercise';
      const muscle = firstEx?.primary_muscle_group || 'General';

      const entry = exerciseBucketsMap.get(exId) || {
        name: exName,
        primaryMuscleGroup: muscle,
        sessionBuckets: [],
      };

      const weights = exLogs
        .map((l) => Number(l.weight_kg || 0))
        .filter((w) => !Number.isNaN(w) && w > 0);
      const formScores = exLogs
        .map((l) => l.form_score)
        .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
      const totalReps = exLogs.reduce((acc, l) => acc + (l.reps_completed || 0), 0);
      const maxRepsInSet = Math.max(...exLogs.map((l) => l.reps_completed || 0), 0);

      entry.sessionBuckets.push({
        isoDate,
        dateLabel,
        weights,
        totalReps,
        maxRepsInSet,
        setsCount: exLogs.length,
        formScores,
      });

      exerciseBucketsMap.set(exId, entry);
    }
  }

  const exerciseProgressList: ExerciseProgressSummary[] = Array.from(
    exerciseBucketsMap.entries()
  ).map(([exerciseId, info]) => {
    const buckets = info.sessionBuckets;
    const totalSets = buckets.reduce((acc, b) => acc + b.setsCount, 0);
    const totalReps = buckets.reduce((acc, b) => acc + b.totalReps, 0);
    const allWeights = buckets.flatMap((b) => b.weights);
    const hasWeightData = allWeights.length > 0;
    const maxWeightKg = hasWeightData ? Math.max(...allWeights) : null;
    const maxRepsInSet = Math.max(...buckets.map((b) => b.maxRepsInSet), 0);

    const allExFormScores = buckets.flatMap((b) => b.formScores);
    const bestFormScore =
      allExFormScores.length > 0 ? Math.max(...allExFormScores) : null;

    const latestBucket = buckets[buckets.length - 1];
    const previousBucket = buckets.length >= 2 ? buckets[buckets.length - 2] : null;
    const latestWeightKg =
      latestBucket && latestBucket.weights.length > 0
        ? Math.max(...latestBucket.weights)
        : null;
    const latestFormScore =
      latestBucket && latestBucket.formScores.length > 0
        ? Math.round(
            latestBucket.formScores.reduce((a, b) => a + b, 0) /
              latestBucket.formScores.length
          )
        : null;

    const toSnapshot = (b: ExerciseSessionBucket | null): ExerciseSessionSnapshot | null => {
      if (!b) return null;
      return {
        dateLabel: b.dateLabel,
        totalReps: b.totalReps,
        maxWeightKg: b.weights.length > 0 ? Math.max(...b.weights) : null,
        avgFormScore:
          b.formScores.length > 0
            ? Math.round(b.formScores.reduce((a, s) => a + s, 0) / b.formScores.length)
            : null,
      };
    };

    const latestPerformance = toSnapshot(latestBucket ?? null);
    const previousPerformance = toSnapshot(previousBucket);

    // Weight progression points (only include sessions with recorded weight > 0)
    const weightSeries: WeightProgressionPoint[] = buckets
      .filter((b) => b.weights.length > 0)
      .map((b) => ({
        isoDate: b.isoDate,
        dateLabel: b.dateLabel,
        maxWeightKg: Math.max(...b.weights),
        avgWeightKg: Number(
          (b.weights.reduce((a, w) => a + w, 0) / b.weights.length).toFixed(1)
        ),
        totalReps: b.totalReps,
        avgFormScore:
          b.formScores.length > 0
            ? Math.round(
                b.formScores.reduce((a, s) => a + s, 0) / b.formScores.length
              )
            : null,
      }));

    // Deterministic trend calculation requiring 2+ sessions
    let trendStatus: ExerciseProgressSummary['trendStatus'] = 'insufficient_data';
    let trendReason = 'Requires at least 2 completed sessions to evaluate progression.';

    if (buckets.length >= 2) {
      const first = buckets[0];
      const latest = buckets[buckets.length - 1];

      const firstForm =
        first.formScores.length > 0
          ? first.formScores.reduce((a, b) => a + b, 0) / first.formScores.length
          : null;
      const latestForm =
        latest.formScores.length > 0
          ? latest.formScores.reduce((a, b) => a + b, 0) / latest.formScores.length
          : null;

      const firstMaxWeight = first.weights.length > 0 ? Math.max(...first.weights) : 0;
      const latestMaxWeight = latest.weights.length > 0 ? Math.max(...latest.weights) : 0;

      const formDelta =
        firstForm !== null && latestForm !== null ? Math.round(latestForm - firstForm) : null;
      const weightDelta =
        firstMaxWeight > 0 && latestMaxWeight > 0
          ? Number((latestMaxWeight - firstMaxWeight).toFixed(1))
          : null;
      const repsDelta = latest.totalReps - first.totalReps;

      if (
        (weightDelta !== null && weightDelta > 0) ||
        (formDelta !== null && formDelta >= 3) ||
        repsDelta >= 3
      ) {
        trendStatus = 'improving';
        const reasons: string[] = [];
        if (weightDelta !== null && weightDelta > 0) reasons.push(`+${weightDelta} kg load`);
        if (formDelta !== null && formDelta >= 3) reasons.push(`+${formDelta}% form`);
        if (repsDelta >= 3) reasons.push(`+${repsDelta} session reps`);
        trendReason = `Measured increase across ${buckets.length} sessions (${reasons.join(', ')}).`;
      } else if (
        (formDelta !== null && formDelta <= -5) ||
        (weightDelta !== null && weightDelta < 0) ||
        repsDelta <= -4
      ) {
        trendStatus = 'declining';
        const reasons: string[] = [];
        if (formDelta !== null && formDelta <= -5) reasons.push(`${formDelta}% form`);
        if (weightDelta !== null && weightDelta < 0) reasons.push(`${weightDelta} kg load`);
        if (repsDelta <= -4) reasons.push(`${repsDelta} session reps`);
        trendReason = `Measured dip across ${buckets.length} sessions (${reasons.join(', ')}).`;
      } else {
        trendStatus = 'stable';
        trendReason = `Consistent output maintained across ${buckets.length} sessions.`;
      }
    }

    return {
      exerciseId,
      exerciseName: info.name,
      primaryMuscleGroup: info.primaryMuscleGroup,
      sessionsCount: buckets.length,
      totalSets,
      totalReps,
      hasWeightData,
      maxWeightKg,
      latestWeightKg,
      maxRepsInSet,
      bestFormScore,
      latestFormScore,
      latestPerformance,
      previousPerformance,
      trendStatus,
      trendReason,
      weightSeries,
    };
  });

  const selectedExerciseProgress =
    selectedExerciseId !== 'all'
      ? exerciseProgressList.find((e) => e.exerciseId === selectedExerciseId) ?? null
      : exerciseProgressList.find((e) => e.hasWeightData) ?? exerciseProgressList[0] ?? null;

  // ── 4. Performance Insights ──────────────────────────────────────────
  const improvingExercises = exerciseProgressList.filter(
    (e) => e.trendStatus === 'improving'
  );
  const decliningExercises = exerciseProgressList.filter(
    (e) => e.trendStatus === 'declining'
  );

  const mostTrainedMuscles: MuscleFrequencyItem[] = Array.from(muscleMap.entries())
    .map(([muscleGroup, m]) => ({
      muscleGroup,
      setsCount: m.setsCount,
      totalReps: m.totalReps,
      sessionsCount: m.sessionIds.size,
    }))
    .sort((a, b) => b.setsCount - a.setsCount || b.totalReps - a.totalReps);

  const weeklyReport = buildPeriodComparison(
    'Last 7 Days vs Previous 7 Days',
    completedSessions,
    7,
    nowMs
  );
  const monthlyReport = buildPeriodComparison(
    'Last 30 Days vs Previous 30 Days',
    completedSessions,
    30,
    nowMs
  );
  const goalAdherence = computeGoalAdherence(
    completedSessions,
    preferences,
    fitnessGoals,
    nowMs
  );

  let consistencySummary = 'No completed workouts recorded in this range yet.';
  if (filteredSessions.length === 1) {
    consistencySummary =
      '1 completed workout recorded. Complete additional sessions to establish a multi-week consistency trend.';
  } else if (filteredSessions.length > 1) {
    consistencySummary = `Averaging ${weeklyWorkoutFrequency} completed workouts/week across ${weeklyFrequencySeries.length} active week${weeklyFrequencySeries.length > 1 ? 's' : ''}.`;
  }

  const personalRecords: PerformanceInsights['personalRecords'] = [];
  for (const ex of exerciseProgressList) {
    if (ex.hasWeightData && ex.maxWeightKg !== null) {
      personalRecords.push({
        exerciseName: ex.exerciseName,
        metricLabel: 'Peak Weight',
        valueLabel: `${ex.maxWeightKg} kg`,
        measurementType: 'measured',
      });
    }
    if (ex.maxRepsInSet > 0) {
      personalRecords.push({
        exerciseName: ex.exerciseName,
        metricLabel: 'Max Reps / Set',
        valueLabel: `${ex.maxRepsInSet} reps`,
        measurementType: 'measured',
      });
    }
    if (ex.bestFormScore !== null) {
      personalRecords.push({
        exerciseName: ex.exerciseName,
        metricLabel: 'Peak Form Score',
        valueLabel: `${ex.bestFormScore}%`,
        measurementType: 'measured',
      });
    }
  }

  const evidenceBasedInsights: EvidenceInsight[] = [];

  // Frequency observation (only when previous 7d has baseline)
  if (weeklyReport.previous.workoutsCompleted > 0) {
    if (weeklyReport.workoutsDelta > 0) {
      evidenceBasedInsights.push({
        kind: 'observation',
        sentiment: 'positive',
        text: `Training frequency increased from ${weeklyReport.previous.workoutsCompleted} to ${weeklyReport.current.workoutsCompleted} workouts compared with the previous 7 days.`,
      });
    } else if (weeklyReport.workoutsDelta < 0) {
      evidenceBasedInsights.push({
        kind: 'observation',
        sentiment: 'warning',
        text: `Training consistency decreased from ${weeklyReport.previous.workoutsCompleted} to ${weeklyReport.current.workoutsCompleted} workouts compared with the previous 7 days.`,
      });
    }
  }

  // Form score observation
  if (weeklyReport.formScoreDelta !== null) {
    if (weeklyReport.formScoreDelta >= 2) {
      evidenceBasedInsights.push({
        kind: 'observation',
        sentiment: 'positive',
        text: `Average form score improved from ${weeklyReport.previous.averageFormScore}% to ${weeklyReport.current.averageFormScore}% over the last 7 days.`,
      });
    } else if (weeklyReport.formScoreDelta <= -3) {
      evidenceBasedInsights.push({
        kind: 'observation',
        sentiment: 'warning',
        text: `Average form score dipped from ${weeklyReport.previous.averageFormScore}% to ${weeklyReport.current.averageFormScore}% compared with the prior week.`,
      });
    }
  }

  // Exercise-level observations
  for (const ex of improvingExercises) {
    evidenceBasedInsights.push({
      kind: 'observation',
      sentiment: 'positive',
      text: `${ex.exerciseName}: ${ex.trendReason}`,
    });
  }
  for (const ex of decliningExercises) {
    evidenceBasedInsights.push({
      kind: 'observation',
      sentiment: 'warning',
      text: `${ex.exerciseName}: ${ex.trendReason}`,
    });
  }
  for (const ex of exerciseProgressList.filter((e) => e.trendStatus === 'insufficient_data')) {
    evidenceBasedInsights.push({
      kind: 'observation',
      sentiment: 'neutral',
      text: `${ex.exerciseName} has ${ex.sessionsCount} recorded session — additional sessions are needed to establish a trend.`,
    });
  }

  // General non-medical recommendations
  if (decliningExercises.length > 0 || (weeklyReport.formScoreDelta !== null && weeklyReport.formScoreDelta <= -3)) {
    evidenceBasedInsights.push({
      kind: 'recommendation',
      sentiment: 'neutral',
      text: 'Consider prioritizing controlled movement tempo and lighter loads on your next session to reinforce technique.',
    });
  } else if (filteredSessions.length >= 2) {
    evidenceBasedInsights.push({
      kind: 'recommendation',
      sentiment: 'neutral',
      text: 'Maintain balanced recovery days between sessions targeting the same primary muscle group.',
    });
  } else {
    evidenceBasedInsights.push({
      kind: 'recommendation',
      sentiment: 'neutral',
      text: 'Log additional sessions in the Workout Engine or AI Training Studio to unlock multi-week progression insights.',
    });
  }

  return {
    summary: {
      totalCompletedWorkouts,
      totalTrainingDurationSeconds,
      totalRepetitions,
      totalEstimatedCalories,
      averageFormScore,
      weeklyWorkoutFrequency,
    },
    weeklyFrequencySeries,
    formScoreSeries,
    repetitionsSeries,
    durationSeries,
    exerciseProgressList,
    selectedExerciseProgress,
    insights: {
      improvingExercises,
      decliningExercises,
      mostTrainedMuscles,
      consistencySummary,
      evidenceBasedInsights,
      personalRecords,
    },
    weeklyReport,
    monthlyReport,
    goalAdherence,
  };
}
