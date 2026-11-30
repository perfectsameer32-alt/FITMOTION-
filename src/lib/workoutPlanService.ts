import { supabase } from './supabase';
import {
  Exercise,
  FitnessGoal,
  FitnessLevel,
  Profile,
  UserSettings,
  WorkoutPreferences,
} from '../types/database';
import { WorkoutSessionWithLogs } from './workoutService';
import {
  getExerciseEquipmentList,
  getExerciseTrainingGroup,
} from '../data/aiExerciseCompatibility';

export type SupportedPlanGoal =
  | 'build_muscle'
  | 'lose_weight'
  | 'general_fitness'
  | 'strength_improvement'
  | 'improve_endurance'
  | 'improve_flexibility';

export interface PlannedExercise {
  exerciseId: string;
  slug: string;
  name: string;
  category: Exercise['category'];
  primaryMuscleGroup: string;
  secondaryMuscles: string[];
  difficultyLevel: Exercise['difficulty_level'];
  instructions: string | null;
  sets: number;
  reps: string;
  restSeconds: number;
  targetLoadNote: string;
  coachingNote: string;
  recentHistory?: {
    lastReps: number;
    lastWeightKg: number;
    lastFormScore: number | null;
    lastTrainedAt: string;
  } | null;
}

export interface PlannedWorkoutDay {
  dayName: string;
  dayIndex: number;
  focusTitle: string;
  targetMuscleGroups: string[];
  difficultyLevel: FitnessLevel;
  estimatedDurationMinutes: number;
  isRecoveryDay: boolean;
  exercises: PlannedExercise[];
  rationale: string;
}

export interface GeneratedWorkoutPlan {
  id: string;
  planName: string;
  fitnessGoal: SupportedPlanGoal;
  fitnessGoalLabel: string;
  fitnessLevel: FitnessLevel;
  preferredWorkoutType: string;
  trainingDaysPerWeek: number;
  trainingDays: string[];
  estimatedSessionDurationMinutes: number;
  weeklySchedule: PlannedWorkoutDay[];
  historyInsights: {
    sessionsLast7Days: number;
    recentlyTrainedMuscles: string[];
    averageRecentFormScore: number | null;
    adaptationSummary: string;
  };
  missingProfileFields: string[];
  generatedAt: string;
}

export interface UserPersonalizationContext {
  profile: Profile | null;
  preferences: WorkoutPreferences | null;
  fitnessGoals: FitnessGoal[];
  settings: UserSettings | null;
}

export interface GeneratePlanInput {
  profile: Profile | null;
  preferences: WorkoutPreferences | null;
  fitnessGoals: FitnessGoal[];
  exercises: Exercise[];
  recentSessions: WorkoutSessionWithLogs[];
  goalOverride?: SupportedPlanGoal;
  variationSeed?: number;
}

const ALL_WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const GOAL_LABELS: Record<SupportedPlanGoal, string> = {
  build_muscle: 'Muscle Building & Hypertrophy',
  lose_weight: 'Fat Loss & Metabolic Conditioning',
  general_fitness: 'General Fitness & Longevity',
  strength_improvement: 'Strength & Force Output',
  improve_endurance: 'Muscular & Cardiovascular Endurance',
  improve_flexibility: 'Mobility & Functional Flexibility',
};

/**
 * Fetch user-specific personalization tables from Supabase under strict RLS.
 */
export async function fetchUserPersonalizationContext(
  userId: string
): Promise<{ data: UserPersonalizationContext; error: string | null }> {
  try {
    const [profileRes, prefsRes, goalsRes, settingsRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('workout_preferences').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('fitness_goals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    const firstError = profileRes.error || prefsRes.error || goalsRes.error || settingsRes.error;
    if (firstError) {
      console.warn('[workoutPlanService] Partial context fetch warning:', firstError.message);
    }

    return {
      data: {
        profile: (profileRes.data as unknown as Profile) || null,
        preferences: (prefsRes.data as unknown as WorkoutPreferences) || null,
        fitnessGoals: (goalsRes.data as unknown as FitnessGoal[]) || [],
        settings: (settingsRes.data as unknown as UserSettings) || null,
      },
      error: firstError ? firstError.message : null,
    };
  } catch (err: unknown) {
    console.error('[workoutPlanService] Failed to load personalization context:', err);
    return {
      data: { profile: null, preferences: null, fitnessGoals: [], settings: null },
      error: err instanceof Error ? err.message : 'Failed to load user profile context.',
    };
  }
}

function resolveGoal(
  profile: Profile | null,
  fitnessGoals: FitnessGoal[],
  goalOverride?: SupportedPlanGoal
): { goal: SupportedPlanGoal; fromProfile: boolean } {
  if (goalOverride) {
    return { goal: goalOverride, fromProfile: true };
  }

  const activeGoalRow = fitnessGoals[0]?.goal_type?.toLowerCase() ?? '';
  if (activeGoalRow.includes('strength')) {
    return { goal: 'strength_improvement', fromProfile: true };
  }

  const profileGoal = profile?.fitness_goal;
  if (
    profileGoal === 'build_muscle' ||
    profileGoal === 'lose_weight' ||
    profileGoal === 'improve_endurance' ||
    profileGoal === 'improve_flexibility' ||
    profileGoal === 'general_fitness'
  ) {
    return { goal: profileGoal, fromProfile: true };
  }

  return { goal: 'general_fitness', fromProfile: false };
}

function resolveTrainingDays(
  preferences: WorkoutPreferences | null,
  level: FitnessLevel
): { days: string[]; fromPreferences: boolean } {
  const recordedDays = preferences?.workout_days?.filter((d) =>
    ALL_WEEK_DAYS.some((valid) => valid.toLowerCase() === d.trim().toLowerCase())
  );

  if (recordedDays && recordedDays.length > 0) {
    const normalized = recordedDays.map((d) => {
      const match = ALL_WEEK_DAYS.find((valid) => valid.toLowerCase() === d.trim().toLowerCase());
      return match ?? d;
    });
    // Cap at 6 training days/week for safe recovery
    return { days: normalized.slice(0, 6), fromPreferences: true };
  }

  if (level === 'beginner') {
    return { days: ['Monday', 'Wednesday', 'Friday'], fromPreferences: false };
  }
  if (level === 'intermediate') {
    return { days: ['Monday', 'Tuesday', 'Thursday', 'Saturday'], fromPreferences: false };
  }
  return { days: ['Monday', 'Tuesday', 'Wednesday', 'Friday', 'Saturday'], fromPreferences: false };
}

interface ExerciseHistoryStats {
  lastTrainedAt: string;
  hoursSinceLastTrained: number;
  lastReps: number;
  lastWeightKg: number;
  lastFormScore: number | null;
  avgFormScore: number | null;
  timesTrainedRecent: number;
}

function analyzeWorkoutHistory(recentSessions: WorkoutSessionWithLogs[]) {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  let sessionsLast7Days = 0;

  const muscleLastTrainedMap = new Map<string, number>();
  const exerciseStatsMap = new Map<string, ExerciseHistoryStats>();
  const allFormScores: number[] = [];

  for (const session of recentSessions) {
    const sessionTime = new Date(session.completed_at || session.started_at).getTime();
    if (!Number.isNaN(sessionTime) && now - sessionTime <= sevenDaysMs) {
      sessionsLast7Days += 1;
    }
    if (typeof session.average_form_score === 'number' && !Number.isNaN(session.average_form_score)) {
      allFormScores.push(session.average_form_score);
    }

    const logs = session.workout_logs ?? [];
    for (const log of logs) {
      const logTime = new Date(log.created_at || session.completed_at || session.started_at).getTime();
      const hoursAgo = Number.isNaN(logTime) ? 999 : Math.max(0, (now - logTime) / (1000 * 60 * 60));

      if (log.exercise?.primary_muscle_group) {
        const muscleKey = log.exercise.primary_muscle_group.toLowerCase();
        const prevHours = muscleLastTrainedMap.get(muscleKey);
        if (prevHours === undefined || hoursAgo < prevHours) {
          muscleLastTrainedMap.set(muscleKey, hoursAgo);
        }
      }

      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        allFormScores.push(log.form_score);
      }

      const existing = exerciseStatsMap.get(log.exercise_id);
      if (!existing) {
        exerciseStatsMap.set(log.exercise_id, {
          lastTrainedAt: log.created_at || session.started_at,
          hoursSinceLastTrained: hoursAgo,
          lastReps: log.reps_completed,
          lastWeightKg: Number(log.weight_kg || 0),
          lastFormScore: typeof log.form_score === 'number' ? log.form_score : null,
          avgFormScore: typeof log.form_score === 'number' ? log.form_score : null,
          timesTrainedRecent: 1,
        });
      } else {
        existing.timesTrainedRecent += 1;
        if (hoursAgo < existing.hoursSinceLastTrained) {
          existing.hoursSinceLastTrained = hoursAgo;
          existing.lastTrainedAt = log.created_at || session.started_at;
          existing.lastReps = log.reps_completed;
          existing.lastWeightKg = Number(log.weight_kg || 0);
          if (typeof log.form_score === 'number') {
            existing.lastFormScore = log.form_score;
          }
        }
      }
    }
  }

  const recentlyTrainedMuscles = Array.from(muscleLastTrainedMap.entries())
    .filter(([, hours]) => hours <= 72)
    .sort((a, b) => a[1] - b[1])
    .map(([muscle]) => muscle);

  const averageRecentFormScore =
    allFormScores.length > 0
      ? Math.round(allFormScores.reduce((acc, s) => acc + s, 0) / allFormScores.length)
      : null;

  return {
    sessionsLast7Days,
    recentlyTrainedMuscles,
    muscleLastTrainedMap,
    exerciseStatsMap,
    averageRecentFormScore,
  };
}

function getGoalPrescription(
  goal: SupportedPlanGoal,
  level: FitnessLevel,
  category: Exercise['category']
): { sets: number; reps: string; restSeconds: number } {
  const isBeginner = level === 'beginner';
  const isAdvanced = level === 'advanced';

  switch (goal) {
    case 'strength_improvement':
      return {
        sets: isBeginner ? 3 : isAdvanced ? 4 : 3,
        reps: category === 'calisthenics' ? '6–10' : '5–8',
        restSeconds: isBeginner ? 90 : 120,
      };
    case 'build_muscle':
      return {
        sets: isBeginner ? 2 : isAdvanced ? 4 : 3,
        reps: category === 'calisthenics' ? '10–15' : '8–12',
        restSeconds: 75,
      };
    case 'lose_weight':
      return {
        sets: isBeginner ? 2 : 3,
        reps: '12–15',
        restSeconds: 45,
      };
    case 'improve_endurance':
      return {
        sets: isBeginner ? 2 : 3,
        reps: '15–20',
        restSeconds: 35,
      };
    case 'improve_flexibility':
      return {
        sets: 2,
        reps: '10–12 (slow tempo)',
        restSeconds: 45,
      };
    case 'general_fitness':
    default:
      return {
        sets: isBeginner ? 2 : 3,
        reps: '10–12',
        restSeconds: 60,
      };
  }
}

function scoreExerciseSuitability(
  exercise: Exercise,
  goal: SupportedPlanGoal,
  level: FitnessLevel,
  preferredCategories: string[],
  equipmentAvailable: string[],
  muscleLastTrainedMap: Map<string, number>,
  exerciseStatsMap: Map<string, ExerciseHistoryStats>,
  weeklyUsageCount: number,
  dayOffset: number,
  variationSeed: number
): number {
  let score = 50;

  // 1. Fitness level safety & progression match
  const exDiff = exercise.difficulty_level || 'beginner';
  if (level === 'beginner') {
    if (exDiff === 'beginner') score += 25;
    else if (exDiff === 'intermediate') score += 5;
    else score -= 40; // Avoid unsafe advanced prescription for beginners
  } else if (level === 'intermediate') {
    if (exDiff === 'intermediate') score += 20;
    else if (exDiff === 'beginner') score += 12;
    else score -= 5;
  } else {
    if (exDiff === 'advanced') score += 20;
    else if (exDiff === 'intermediate') score += 15;
    else score += 10;
  }

  // 1b. Fitness goal alignment across expanded catalog
  const group = getExerciseTrainingGroup(exercise);
  if (goal === 'lose_weight' || goal === 'improve_endurance') {
    if (exercise.category === 'hiit' || group === 'Cardio' || group === 'Full Body') score += 18;
  } else if (goal === 'build_muscle' || goal === 'strength_improvement') {
    if (exercise.category === 'strength' || exercise.category === 'calisthenics') score += 14;
  } else if (goal === 'improve_flexibility') {
    if (exercise.category === 'mobility' || exercise.category === 'yoga' || group === 'Core') score += 18;
  }

  // 2. Category / workout type preference match
  if (preferredCategories.length > 0) {
    const catLower = exercise.category.toLowerCase();
    const matchesPref = preferredCategories.some((p) => {
      const pl = p.toLowerCase();
      if (pl === 'home' && (catLower === 'calisthenics' || catLower === 'mobility' || catLower === 'yoga')) return true;
      if (pl === 'gym' && catLower === 'strength') return true;
      return pl === catLower;
    });
    if (matchesPref) score += 18;
  }

  // 3. Equipment alignment using exercise equipment metadata
  if (equipmentAvailable.length > 0) {
    const userEq = equipmentAvailable.map((e) => e.toLowerCase());
    const exEq = getExerciseEquipmentList(exercise).map((e) => e.toLowerCase());
    const hasNoEquipment = userEq.some((u) => u.includes('none') || u.includes('bodyweight'));

    if (hasNoEquipment) {
      if (exEq.includes('bodyweight') || exercise.category === 'calisthenics' || exercise.category === 'mobility') {
        score += 22;
      } else if (exEq.length > 0) {
        score -= 30;
      }
    } else if (exEq.length > 0) {
      const matchesEq = exEq.some((req) => userEq.some((u) => req.includes(u) || u.includes(req)));
      score += matchesEq ? 16 : -12;
    }
  }

  // 4. Muscle recovery priority: favor muscles not trained in the last 48-72h
  const muscleHours = muscleLastTrainedMap.get(exercise.primary_muscle_group.toLowerCase());
  if (muscleHours === undefined) {
    score += 20; // Untrained recently -> fresh
  } else if (muscleHours < 24) {
    score -= 22; // Trained within 24h -> deprioritize on Day 1
  } else if (muscleHours < 48) {
    score -= 10;
  } else {
    score += 10;
  }

  // 5. Avoid repeating the most over-trained exercise first + penalize weekly repetition
  score -= weeklyUsageCount * 28;
  const exStats = exerciseStatsMap.get(exercise.id);
  if (exStats) {
    score -= Math.min(15, exStats.timesTrainedRecent * 3);
    if (exStats.lastFormScore !== null && exStats.lastFormScore < 75) {
      score += 5;
    }
  }

  // 6. Deterministic rotation across days & variationSeed so Regenerate Plan shifts order
  const rotationBonus = ((exercise.name.length + dayOffset + variationSeed) % 5) * 3;
  score += rotationBonus;

  return score;
}

/**
 * Pure personalization engine: generates a safe, structured weekly workout plan
 * strictly from the user's real profile, preferences, Supabase exercise catalog,
 * and historical workout logs.
 */
export function generatePersonalizedWorkoutPlan(input: GeneratePlanInput): GeneratedWorkoutPlan {
  const {
    profile,
    preferences,
    fitnessGoals,
    exercises,
    recentSessions,
    goalOverride,
    variationSeed = 0,
  } = input;

  const missingProfileFields: string[] = [];
  if (!profile?.fitness_goal && fitnessGoals.length === 0) {
    missingProfileFields.push('fitness_goal');
  }
  if (!profile?.fitness_level) {
    missingProfileFields.push('fitness_level');
  }
  if (!preferences || preferences.workout_days.length === 0) {
    missingProfileFields.push('workout_days');
  }
  if (!preferences || preferences.equipment_available.length === 0) {
    missingProfileFields.push('equipment_available');
  }

  const fitnessLevel: FitnessLevel = profile?.fitness_level || 'beginner';
  const { goal } = resolveGoal(profile, fitnessGoals, goalOverride);
  const { days: trainingDays } = resolveTrainingDays(preferences, fitnessLevel);

  const preferredCategories: string[] = [
    ...(preferences?.preferred_categories ?? []),
    ...(profile?.preferred_workout ? profile.preferred_workout.split(',').map((s) => s.trim()) : []),
  ].filter(Boolean);

  const preferredWorkoutType =
    preferredCategories.length > 0 ? preferredCategories.join(' / ') : 'Balanced Full-Body';

  const targetDurationMinutes = Math.min(
    90,
    Math.max(20, preferences?.session_duration_minutes || (fitnessLevel === 'beginner' ? 35 : 45))
  );

  const equipmentAvailable = preferences?.equipment_available ?? [];
  const history = analyzeWorkoutHistory(recentSessions);

  // Filter unsafe exercises only if catalog has safer alternatives
  const safeCatalog = exercises.filter((ex) => {
    if (fitnessLevel === 'beginner' && ex.difficulty_level === 'advanced') {
      return exercises.some((alt) => alt.difficulty_level !== 'advanced');
    }
    return true;
  });

  const activeCatalog = safeCatalog.length > 0 ? safeCatalog : exercises;

  // Determine how many exercises fit cleanly into the target session duration
  // (~10-12 min per exercise including warmup/cooldown)
  const maxExercisesPerSession = Math.max(
    1,
    Math.min(activeCatalog.length, Math.floor((targetDurationMinutes - 8) / 10) || 2)
  );

  const trainingDaySet = new Set(trainingDays.map((d) => d.toLowerCase()));

  const dayFocusTemplates: Record<SupportedPlanGoal, string[]> = {
    build_muscle: ['Hypertrophy & Form Foundation', 'Upper & Posterior Volume', 'Lower Body & Core Drive', 'Full-Body Metabolic Pump'],
    strength_improvement: ['Primary Force Output', 'Controlled Eccentric Strength', 'Compound Power & Stability', 'Technical Strength Reinforcement'],
    lose_weight: ['Metabolic Circuit & Conditioning', 'High-Density Full Body', 'Active Caloric Burn', 'Endurance Strength Flow'],
    improve_endurance: ['Muscular Stamina Session', 'Sustained Tempo Training', 'Aerobic Resistance Circuit', 'Volume Endurance Builder'],
    improve_flexibility: ['Joint Range & Control', 'Active Mobility & Posture', 'Dynamic Stability Flow', 'Full-Body Alignment'],
    general_fitness: ['Full-Body Foundation', 'Balanced Strength & Control', 'Functional Movement Mix', 'Athletic Consistency Session'],
  };

  let trainingSessionCounter = 0;
  const weeklyExerciseUsage = new Map<string, number>();

  const weeklySchedule: PlannedWorkoutDay[] = ALL_WEEK_DAYS.map((dayName, dayIndex) => {
    const isTrainingDay = trainingDaySet.has(dayName.toLowerCase());

    if (!isTrainingDay || activeCatalog.length === 0) {
      return {
        dayName,
        dayIndex,
        focusTitle: 'Active Recovery & Mobility',
        targetMuscleGroups: ['Full Body Recovery'],
        difficultyLevel: fitnessLevel,
        estimatedDurationMinutes: 0,
        isRecoveryDay: true,
        exercises: [],
        rationale:
          activeCatalog.length === 0
            ? 'No exercises available in catalog.'
            : 'Scheduled rest day to support muscular repair, central nervous system recovery, and injury prevention.',
      };
    }

    const sessionIdx = trainingSessionCounter;
    trainingSessionCounter += 1;

    // Score & sort exercises for this specific day, balancing muscle groups
    const scoredCandidates = [...activeCatalog]
      .map((ex) => ({
        exercise: ex,
        group: getExerciseTrainingGroup(ex),
        score: scoreExerciseSuitability(
          ex,
          goal,
          fitnessLevel,
          preferredCategories,
          equipmentAvailable,
          history.muscleLastTrainedMap,
          history.exerciseStatsMap,
          weeklyExerciseUsage.get(ex.id) ?? 0,
          sessionIdx,
          variationSeed
        ),
      }))
      .sort((a, b) => b.score - a.score);

    const rankedExercises: typeof scoredCandidates = [];
    const usedGroupsToday = new Set<string>();

    // First pass: pick highest-scoring exercises from distinct training groups for muscle balance
    for (const candidate of scoredCandidates) {
      if (rankedExercises.length >= maxExercisesPerSession) break;
      if (!usedGroupsToday.has(candidate.group)) {
        rankedExercises.push(candidate);
        usedGroupsToday.add(candidate.group);
      }
    }

    // Second pass: fill remaining slots if needed (e.g. small catalog)
    for (const candidate of scoredCandidates) {
      if (rankedExercises.length >= maxExercisesPerSession) break;
      if (!rankedExercises.some((r) => r.exercise.id === candidate.exercise.id)) {
        rankedExercises.push(candidate);
      }
    }

    for (const item of rankedExercises) {
      weeklyExerciseUsage.set(
        item.exercise.id,
        (weeklyExerciseUsage.get(item.exercise.id) ?? 0) + 1
      );
    }

    const plannedExercises: PlannedExercise[] = rankedExercises.map(({ exercise }, exIdx) => {
      const baseRx = getGoalPrescription(goal, fitnessLevel, exercise.category);
      const exStats = history.exerciseStatsMap.get(exercise.id);

      // Slightly vary sets across the week on secondary days to manage fatigue
      const adjustedSets =
        sessionIdx % 2 === 1 && exIdx === rankedExercises.length - 1 && baseRx.sets > 2
          ? baseRx.sets - 1
          : baseRx.sets;

      let targetLoadNote = 'Bodyweight / Controlled Load';
      let coachingNote = 'Maintain full range of motion and controlled tempo.';

      if (exStats) {
        const weightLabel = exStats.lastWeightKg > 0 ? `${exStats.lastWeightKg} kg` : 'bodyweight';
        targetLoadNote = `Last logged: ${exStats.lastReps} reps @ ${weightLabel}`;

        if (exStats.lastFormScore !== null && exStats.lastFormScore < 75) {
          coachingNote = `Recent form score was ${exStats.lastFormScore}%. Prioritize clean biomechanics before increasing load.`;
        } else if (exStats.lastFormScore !== null && exStats.lastFormScore >= 85) {
          coachingNote = `Strong ${exStats.lastFormScore}% form on last session — ready for controlled progression.`;
        } else {
          coachingNote = 'Focus on steady breathing and consistent joint alignment.';
        }
      } else if (exercise.category === 'strength') {
        targetLoadNote =
          fitnessLevel === 'beginner'
            ? 'Start light (barbell/dumbbells) to dial in technique'
            : 'Moderate working load (RPE 7–8)';
      }

      return {
        exerciseId: exercise.id,
        slug: exercise.slug,
        name: exercise.name,
        category: exercise.category,
        primaryMuscleGroup: exercise.primary_muscle_group,
        secondaryMuscles: exercise.secondary_muscles ?? [],
        difficultyLevel: exercise.difficulty_level,
        instructions: exercise.instructions,
        sets: adjustedSets,
        reps: baseRx.reps,
        restSeconds: baseRx.restSeconds,
        targetLoadNote,
        coachingNote,
        recentHistory: exStats
          ? {
              lastReps: exStats.lastReps,
              lastWeightKg: exStats.lastWeightKg,
              lastFormScore: exStats.lastFormScore,
              lastTrainedAt: exStats.lastTrainedAt,
            }
          : null,
      };
    });

    const targetMuscleGroups = Array.from(
      new Set(plannedExercises.map((e) => e.primaryMuscleGroup))
    );

    const totalSets = plannedExercises.reduce((acc, e) => acc + e.sets, 0);
    const estimatedDurationMinutes = Math.min(
      targetDurationMinutes,
      Math.max(15, 8 + totalSets * 3)
    );

    const templates = dayFocusTemplates[goal];
    const focusTitle = templates[sessionIdx % templates.length];

    const leadMuscle = targetMuscleGroups[0] || 'Full Body';
    const wasLeadMuscleRecentlyTrained = history.recentlyTrainedMuscles.includes(
      leadMuscle.toLowerCase()
    );

    const rationale =
      sessionIdx === 0 && history.recentlyTrainedMuscles.length > 0 && !wasLeadMuscleRecentlyTrained
        ? `Prioritizes ${leadMuscle} since it has had full recovery compared to your recently trained muscles.`
        : `Calibrated for ${fitnessLevel} ${GOAL_LABELS[goal].toLowerCase()} within your ${targetDurationMinutes}-minute target.`;

    return {
      dayName,
      dayIndex,
      focusTitle,
      targetMuscleGroups,
      difficultyLevel: fitnessLevel,
      estimatedDurationMinutes,
      isRecoveryDay: false,
      exercises: plannedExercises,
      rationale,
    };
  });

  // Build transparent adaptation summary from real history
  let adaptationSummary = 'Built from your current profile and Supabase exercise catalog.';
  if (recentSessions.length === 0) {
    adaptationSummary =
      'No prior workout sessions logged yet. Starting with safe foundational volume calibrated to your fitness level.';
  } else {
    const parts: string[] = [
      `Analyzed ${recentSessions.length} recorded session${recentSessions.length > 1 ? 's' : ''} (${history.sessionsLast7Days} in the last 7 days).`,
    ];
    if (history.recentlyTrainedMuscles.length > 0) {
      parts.push(`Recently trained: ${history.recentlyTrainedMuscles.join(', ')}.`);
    }
    if (history.averageRecentFormScore !== null) {
      parts.push(
        history.averageRecentFormScore < 75
          ? `Average form score (${history.averageRecentFormScore}%) favors technique-first volume.`
          : `Average form score (${history.averageRecentFormScore}%) supports steady progression.`
      );
    }
    adaptationSummary = parts.join(' ');
  }

  return {
    id: `plan-${goal}-${fitnessLevel}-${variationSeed}`,
    planName: `${GOAL_LABELS[goal].split('&')[0].trim()} · ${fitnessLevel.charAt(0).toUpperCase() + fitnessLevel.slice(1)} Blueprint`,
    fitnessGoal: goal,
    fitnessGoalLabel: GOAL_LABELS[goal],
    fitnessLevel,
    preferredWorkoutType,
    trainingDaysPerWeek: trainingDays.length,
    trainingDays,
    estimatedSessionDurationMinutes: targetDurationMinutes,
    weeklySchedule,
    historyInsights: {
      sessionsLast7Days: history.sessionsLast7Days,
      recentlyTrainedMuscles: history.recentlyTrainedMuscles,
      averageRecentFormScore: history.averageRecentFormScore,
      adaptationSummary,
    },
    missingProfileFields,
    generatedAt: new Date().toISOString(),
  };
}
