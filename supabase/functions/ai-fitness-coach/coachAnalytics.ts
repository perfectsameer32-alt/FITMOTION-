export type PeriodKey = '7d' | '30d' | 'all';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const AI_TRACKED_EXERCISES_SUPPORTED: readonly string[] = [
  // Gym (8 exercises / 9 catalog slugs)
  'squats',
  'pushups',
  'bicep_curls',
  'walking_lunges',
  'overhead_barbell_press',
  'seated_dumbbell_shoulder_press',
  'dumbbell_lateral_raise',
  'jumping_jacks',
  'forearm_plank',
  // Yoga (5 poses)
  'tree_pose',
  'warrior_ii',
  'downward_facing_dog',
  'cobra_pose',
  'childs_pose',
] as const;

export interface DbWorkoutLog {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps_completed: number | null;
  weight_kg: number | null;
  form_score: number | null;
  form_feedback_summary: Record<string, unknown> | null;
  created_at: string;
  exercise?: {
    name?: string;
    slug?: string;
    primary_muscle_group?: string;
  } | null;
}

export interface DbWorkoutSession {
  id: string;
  user_id: string;
  title: string;
  category: string;
  duration_seconds: number | null;
  calories_burned_est: number | null;
  average_form_score: number | null;
  started_at: string;
  completed_at: string | null;
  workout_logs?: DbWorkoutLog[] | null;
}

export interface DbGoal {
  goal_type: string;
  target_value: number | null;
  current_value: number | null;
  target_date: string | null;
}

export interface DbPreferences {
  preferred_categories?: string[] | null;
  workout_days?: string[] | null;
  session_duration_minutes?: number | null;
  equipment_available?: string[] | null;
}

export interface VerifiedPeriodSummary {
  periodKey: PeriodKey;
  periodLabel: string;
  boundaryNote: string;
  completedWorkouts: number;
  totalTrainingMinutes: number;
  totalReps: number;
  totalHoldSeconds: number;
  averageFormScore: number | null;
  estimatedCalories: number;
  incompleteSessionsCount: number;
  incompleteSessionsReps: number;
  incompleteSessionsHoldSeconds: number;
}

export interface ServerPersonalRecord {
  exerciseName: string;
  slug: string;
  maxWeightKg: number | null;
  maxReps: number | null;
  bestHoldSeconds: number | null;
  bestFormScore: number | null;
  lastPerformedAt: string;
  measurementType: 'measured';
}

export interface ServerMuscleRecoveryItem {
  muscleGroup: string;
  setsLast7d: number;
  sessionsLast30d: number;
  lastTrainedAt: string | null;
  hoursSinceLastTrained: number | null;
  estimatedRecoveryPercent: number;
  recoveryStatus: 'recovered' | 'recovering' | 'fatigued';
  measurementType: 'estimated_heuristic';
}

export interface ServerConsistencySummary {
  workoutsLast7d: number;
  workoutsPrior7d: number;
  targetWorkoutsPerWeek: number;
  adherencePercent: number;
  holdSecondsLast7d: number;
  trend: 'up' | 'steady' | 'down';
  measurementType: 'measured';
}

export interface ServerGoalProgressItem {
  goalType: string;
  targetValue: number | null;
  currentValue: number | null;
  targetDate: string | null;
  progressPercent: number | null;
  daysRemaining: number | null;
  measurementType: 'measured';
}

export function extractHoldDurationSeconds(log: DbWorkoutLog): number {
  const summary = log.form_feedback_summary;
  if (!summary || typeof summary !== 'object') return 0;
  const raw = summary.hold_duration_seconds;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.round(raw);
  }
  return 0;
}

export function filterCompletedSessionsByPeriod(
  allSessions: DbWorkoutSession[],
  periodKey: PeriodKey,
  nowMs: number,
): DbWorkoutSession[] {
  const completedSessions = allSessions.filter((s) => Boolean(s.completed_at));
  const rangeDays = periodKey === '7d' ? 7 : periodKey === '30d' ? 30 : null;
  if (rangeDays === null) {
    return completedSessions;
  }

  const cutoffMs = nowMs - rangeDays * MS_PER_DAY;
  return completedSessions.filter((s) => {
    const ts = new Date(s.completed_at || s.started_at).getTime();
    return !Number.isNaN(ts) && ts >= cutoffMs && ts <= nowMs;
  });
}

export function aggregateVerifiedPeriod(
  allSessions: DbWorkoutSession[],
  periodKey: PeriodKey,
  nowMs: number,
): VerifiedPeriodSummary {
  const incompleteSessions = allSessions.filter((s) => !s.completed_at);

  let incompleteSessionsReps = 0;
  let incompleteSessionsHoldSeconds = 0;
  const seenIncompleteIds = new Set<string>();
  for (const s of incompleteSessions) {
    for (const l of s.workout_logs ?? []) {
      if (seenIncompleteIds.has(l.id)) continue;
      seenIncompleteIds.add(l.id);
      incompleteSessionsReps += Math.max(0, Number(l.reps_completed) || 0);
      incompleteSessionsHoldSeconds += extractHoldDurationSeconds(l);
    }
  }

  const filtered = filterCompletedSessionsByPeriod(allSessions, periodKey, nowMs);

  const totalTrainingSeconds = filtered.reduce(
    (acc, s) => acc + Math.max(0, Number(s.duration_seconds) || 0),
    0,
  );
  const estimatedCalories = Math.round(
    filtered.reduce((acc, s) => acc + Math.max(0, Number(s.calories_burned_est) || 0), 0),
  );

  let totalReps = 0;
  let totalHoldSeconds = 0;
  let validFormSum = 0;
  let validFormCount = 0;
  const seenLogIds = new Set<string>();

  for (const session of filtered) {
    const logs = session.workout_logs ?? [];
    let sessionHasScoredLog = false;

    for (const log of logs) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      totalReps += Math.max(0, Number(log.reps_completed) || 0);
      totalHoldSeconds += extractHoldDurationSeconds(log);

      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        validFormSum += log.form_score;
        validFormCount += 1;
        sessionHasScoredLog = true;
      }
    }

    if (
      !sessionHasScoredLog &&
      typeof session.average_form_score === 'number' &&
      !Number.isNaN(session.average_form_score)
    ) {
      validFormSum += session.average_form_score;
      validFormCount += 1;
    }
  }

  const periodLabel =
    periodKey === '7d'
      ? 'Last 7 Days (Completed)'
      : periodKey === '30d'
        ? 'Last 30 Days (Completed)'
        : 'All Time (Completed)';

  return {
    periodKey,
    periodLabel,
    boundaryNote: 'Rolling UTC window from current server timestamp; incomplete sessions excluded.',
    completedWorkouts: filtered.length,
    totalTrainingMinutes: Math.round(totalTrainingSeconds / 60),
    totalReps,
    totalHoldSeconds,
    averageFormScore: validFormCount > 0 ? Math.round(validFormSum / validFormCount) : null,
    estimatedCalories,
    incompleteSessionsCount: incompleteSessions.length,
    incompleteSessionsReps,
    incompleteSessionsHoldSeconds,
  };
}

export function computeServerPersonalRecords(
  completedSessions: DbWorkoutSession[],
): ServerPersonalRecord[] {
  const bySlug = new Map<string, ServerPersonalRecord>();
  const seenLogIds = new Set<string>();

  for (const session of completedSessions) {
    const sessionTs = session.completed_at || session.started_at;
    for (const log of session.workout_logs ?? []) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      const slug = log.exercise?.slug || log.exercise_id;
      const name = log.exercise?.name || 'Exercise';
      const weight = typeof log.weight_kg === 'number' && log.weight_kg > 0 ? log.weight_kg : null;
      const reps = typeof log.reps_completed === 'number' && log.reps_completed > 0 ? log.reps_completed : null;
      const hold = extractHoldDurationSeconds(log);
      const holdVal = hold > 0 ? hold : null;
      const form = typeof log.form_score === 'number' && !Number.isNaN(log.form_score) ? log.form_score : null;

      const existing = bySlug.get(slug);
      if (!existing) {
        bySlug.set(slug, {
          exerciseName: name,
          slug,
          maxWeightKg: weight,
          maxReps: reps,
          bestHoldSeconds: holdVal,
          bestFormScore: form,
          lastPerformedAt: sessionTs,
          measurementType: 'measured',
        });
      } else {
        if (weight !== null && (existing.maxWeightKg === null || weight > existing.maxWeightKg)) {
          existing.maxWeightKg = weight;
        }
        if (reps !== null && (existing.maxReps === null || reps > existing.maxReps)) {
          existing.maxReps = reps;
        }
        if (holdVal !== null && (existing.bestHoldSeconds === null || holdVal > existing.bestHoldSeconds)) {
          existing.bestHoldSeconds = holdVal;
        }
        if (form !== null && (existing.bestFormScore === null || form > existing.bestFormScore)) {
          existing.bestFormScore = form;
        }
        if (new Date(sessionTs).getTime() > new Date(existing.lastPerformedAt).getTime()) {
          existing.lastPerformedAt = sessionTs;
        }
      }
    }
  }

  return Array.from(bySlug.values()).slice(0, 12);
}

export function computeServerMuscleFrequencyAndRecovery(
  allSessions: DbWorkoutSession[],
  nowMs: number,
): ServerMuscleRecoveryItem[] {
  const completed = allSessions.filter((s) => Boolean(s.completed_at));
  const cutoff7d = nowMs - 7 * MS_PER_DAY;
  const cutoff30d = nowMs - 30 * MS_PER_DAY;

  const map = new Map<
    string,
    { setsLast7d: number; sessionIds30d: Set<string>; lastTrainedMs: number | null }
  >();

  const seenLogIds = new Set<string>();

  for (const session of completed) {
    const ts = new Date(session.completed_at || session.started_at).getTime();
    if (Number.isNaN(ts)) continue;

    for (const log of session.workout_logs ?? []) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      const muscle = log.exercise?.primary_muscle_group?.trim();
      if (!muscle) continue;

      const entry = map.get(muscle) ?? {
        setsLast7d: 0,
        sessionIds30d: new Set<string>(),
        lastTrainedMs: null,
      };

      if (ts >= cutoff7d && ts <= nowMs) {
        entry.setsLast7d += 1;
      }
      if (ts >= cutoff30d && ts <= nowMs) {
        entry.sessionIds30d.add(session.id);
      }
      if (entry.lastTrainedMs === null || ts > entry.lastTrainedMs) {
        entry.lastTrainedMs = ts;
      }

      map.set(muscle, entry);
    }
  }

  return Array.from(map.entries())
    .map(([muscleGroup, data]) => {
      const hours =
        data.lastTrainedMs !== null
          ? Math.max(0, Math.round((nowMs - data.lastTrainedMs) / (60 * 60 * 1000)))
          : null;
      // Heuristic: ~48h recovery window for resistance/high-intensity sets
      const estimatedRecoveryPercent =
        hours === null ? 100 : Math.min(100, Math.round((hours / 48) * 100));
      const recoveryStatus: 'recovered' | 'recovering' | 'fatigued' =
        estimatedRecoveryPercent >= 85
          ? 'recovered'
          : estimatedRecoveryPercent >= 45
            ? 'recovering'
            : 'fatigued';

      return {
        muscleGroup,
        setsLast7d: data.setsLast7d,
        sessionsLast30d: data.sessionIds30d.size,
        lastTrainedAt: data.lastTrainedMs !== null ? new Date(data.lastTrainedMs).toISOString() : null,
        hoursSinceLastTrained: hours,
        estimatedRecoveryPercent,
        recoveryStatus,
        measurementType: 'estimated_heuristic' as const,
      };
    })
    .sort((a, b) => b.setsLast7d - a.setsLast7d)
    .slice(0, 10);
}

export function computeServerWeeklyConsistency(
  allSessions: DbWorkoutSession[],
  prefs: DbPreferences | null,
  nowMs: number,
): ServerConsistencySummary {
  const completed = allSessions.filter((s) => Boolean(s.completed_at));
  const cutoff7d = nowMs - 7 * MS_PER_DAY;
  const cutoff14d = nowMs - 14 * MS_PER_DAY;

  const last7d = completed.filter((s) => {
    const ts = new Date(s.completed_at || s.started_at).getTime();
    return !Number.isNaN(ts) && ts >= cutoff7d && ts <= nowMs;
  });

  const prior7d = completed.filter((s) => {
    const ts = new Date(s.completed_at || s.started_at).getTime();
    return !Number.isNaN(ts) && ts >= cutoff14d && ts < cutoff7d;
  });

  let holdSecondsLast7d = 0;
  const seenLogIds = new Set<string>();
  for (const s of last7d) {
    for (const l of s.workout_logs ?? []) {
      if (seenLogIds.has(l.id)) continue;
      seenLogIds.add(l.id);
      holdSecondsLast7d += extractHoldDurationSeconds(l);
    }
  }

  const targetWorkoutsPerWeek =
    Array.isArray(prefs?.workout_days) && prefs.workout_days.length > 0
      ? prefs.workout_days.length
      : 3;

  const adherencePercent = Math.min(
    100,
    Math.round((last7d.length / Math.max(1, targetWorkoutsPerWeek)) * 100),
  );

  const trend: 'up' | 'steady' | 'down' =
    last7d.length > prior7d.length
      ? 'up'
      : last7d.length < prior7d.length
        ? 'down'
        : 'steady';

  return {
    workoutsLast7d: last7d.length,
    workoutsPrior7d: prior7d.length,
    targetWorkoutsPerWeek,
    adherencePercent,
    holdSecondsLast7d,
    trend,
    measurementType: 'measured',
  };
}

export function computeServerGoalProgress(
  goals: DbGoal[],
  nowMs: number,
): ServerGoalProgressItem[] {
  return goals.map((g) => {
    const target = typeof g.target_value === 'number' ? g.target_value : null;
    const current = typeof g.current_value === 'number' ? g.current_value : null;
    const progressPercent =
      target !== null && target > 0 && current !== null
        ? Math.min(100, Math.max(0, Math.round((current / target) * 100)))
        : null;

    let daysRemaining: number | null = null;
    if (g.target_date) {
      const targetMs = new Date(g.target_date).getTime();
      if (!Number.isNaN(targetMs)) {
        daysRemaining = Math.ceil((targetMs - nowMs) / MS_PER_DAY);
      }
    }

    return {
      goalType: g.goal_type,
      targetValue: target,
      currentValue: current,
      targetDate: g.target_date,
      progressPercent,
      daysRemaining,
      measurementType: 'measured',
    };
  });
}

export function buildRecentCompletedSessionsForPeriod(
  allSessions: DbWorkoutSession[],
  periodKey: PeriodKey,
  nowMs: number,
  limit = 6,
) {
  return filterCompletedSessionsByPeriod(allSessions, periodKey, nowMs)
    .slice(0, limit)
    .map((s) => ({
      title: s.title,
      category: s.category,
      completed_at: s.completed_at,
      duration_minutes: Math.round(Math.max(0, Number(s.duration_seconds) || 0) / 60),
      estimated_calories: Math.round(Math.max(0, Number(s.calories_burned_est) || 0)),
      average_form_score: s.average_form_score,
      exercises_logged: (s.workout_logs ?? []).map((l) => {
        const holdSeconds = extractHoldDurationSeconds(l);
        return {
          name: l.exercise?.name || 'Exercise',
          slug: l.exercise?.slug || '',
          primary_muscle_group: l.exercise?.primary_muscle_group || '',
          set_number: l.set_number,
          reps_completed: l.reps_completed,
          hold_duration_seconds: holdSeconds > 0 ? holdSeconds : null,
          weight_kg: l.weight_kg,
          form_score: l.form_score,
        };
      }),
    }));
}
