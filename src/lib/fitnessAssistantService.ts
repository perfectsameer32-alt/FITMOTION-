import { supabase } from './supabase';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from './workoutService';
import {
  fetchUserPersonalizationContext,
  generatePersonalizedWorkoutPlan,
  UserPersonalizationContext,
} from './workoutPlanService';
import { computeProgressAnalytics } from './progressAnalyticsService';
import {
  generateWorkoutRecommendations,
  MuscleRecoveryItem,
  ProgressionRecommendation,
  FormBasedRecommendation,
  RecommendedNextWorkout,
} from './workoutRecommendationService';
import {
  adaptWeeklyWorkoutPlan,
  UserScheduleOverride,
} from './adaptiveWorkoutPlanService';
import { isExerciseAITracked } from '../data/aiExerciseCompatibility';

export type AssistantIntent =
  | 'workout_planning'
  | 'progress_analysis'
  | 'personal_history'
  | 'recovery'
  | 'exercise_technique'
  | 'fitness_goals'
  | 'general_fitness';

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export type AssistantStructuredCard =
  | {
      type: 'workout_recommendation';
      workout: RecommendedNextWorkout;
    }
  | {
      type: 'progress_summary';
      completedWorkouts: number;
      totalTrainingMinutes: number;
      totalReps: number;
      totalHoldSeconds?: number;
      averageFormScore: number | null;
      estimatedCalories: number;
      dateRangeLabel: string;
    }
  | {
      type: 'recovery_status';
      items: MuscleRecoveryItem[];
      disclaimer: string;
    }
  | {
      type: 'progression_suggestions';
      items: ProgressionRecommendation[];
    }
  | {
      type: 'form_focus';
      items: FormBasedRecommendation[];
    };

export interface AssistantResponse {
  reply: string;
  intent: AssistantIntent;
  provider: string;
  model: string;
  cards: AssistantStructuredCard[];
  dataGrounded: boolean;
}

export class AssistantServiceError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'AssistantServiceError';
    this.code = code;
  }
}

export function classifyAssistantIntent(
  message: string,
  history: AssistantChatTurn[] = []
): AssistantIntent {
  const m = message.toLowerCase();

  if (
    m.includes('recover') ||
    m.includes('sore') ||
    m.includes('yesterday') ||
    m.includes('rest day') ||
    m.includes('muscle')
  ) {
    if (m.includes('train today') || m.includes('what should i train')) {
      return 'recovery';
    }
    return 'recovery';
  }

  if (
    m.includes('form') ||
    m.includes('technique') ||
    m.includes('squat') ||
    m.includes('push-up') ||
    m.includes('pushup') ||
    m.includes('bicep') ||
    m.includes('posture')
  ) {
    return 'exercise_technique';
  }

  if (
    m.includes('progressive overload') ||
    m.includes('increase') ||
    m.includes('weight') ||
    m.includes('progress') ||
    m.includes('improving') ||
    m.includes('trend')
  ) {
    return 'progress_analysis';
  }

  if (
    m.includes('last week') ||
    m.includes('this month') ||
    m.includes('recent workout') ||
    m.includes('how many workout') ||
    m.includes('history') ||
    m.includes('did i train')
  ) {
    return 'personal_history';
  }

  if (m.includes('goal') || m.includes('schedule') || m.includes('on track')) {
    return 'fitness_goals';
  }

  if (
    m.includes('what should i train') ||
    m.includes('create a') ||
    m.includes('minute workout') ||
    m.includes('workout for me') ||
    m.includes('plan') ||
    m.includes('recommend')
  ) {
    return 'workout_planning';
  }

  // Follow-up heuristic: inherit prior user intent if short referential query
  if (m.split(/\s+/).length <= 6 && history.length >= 2) {
    const prevUserTurn = [...history].reverse().find((h) => h.role === 'user');
    if (prevUserTurn) {
      return classifyAssistantIntent(prevUserTurn.content, []);
    }
  }

  return 'general_fitness';
}

export function resolveRequestedPeriod(
  message: string,
  history: AssistantChatTurn[] = []
): '7d' | '30d' | 'all' {
  const m = message.toLowerCase();
  if (m.includes('last week') || m.includes('this week') || m.includes('7 day') || m.includes('7-day')) {
    return '7d';
  }
  if (m.includes('this month') || m.includes('last 30') || m.includes('30 day') || m.includes('30-day')) {
    return '30d';
  }
  if (m.split(/\s+/).length <= 6 && history.length >= 2) {
    const prevUserTurn = [...history].reverse().find((h) => h.role === 'user');
    if (prevUserTurn) {
      return resolveRequestedPeriod(prevUserTurn.content, []);
    }
  }
  return 'all';
}

function extractRequestedMinutes(message: string): number | null {
  const match = message.match(/(\d{2,3})\s*[- ]?\s*(min|minute|minutes)/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  if (Number.isNaN(parsed)) return null;
  return Math.min(90, Math.max(15, parsed));
}

export interface GroundedContextBuildResult {
  intent: AssistantIntent;
  requestedPeriod: '7d' | '30d' | 'all';
  groundedContext: Record<string, unknown>;
  cards: AssistantStructuredCard[];
  dataGrounded: boolean;
}

/**
 * Builds advisory context from existing deterministic FITMOTION services.
 * Authoritative workout/rep/duration/form statistics are retrieved & aggregated
 * server-side by the Edge Function using the user's verified JWT.
 */
export function buildGroundedAssistantContext(params: {
  message: string;
  history: AssistantChatTurn[];
  personalContext: UserPersonalizationContext;
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
  userId?: string;
}): GroundedContextBuildResult {
  const { message, history, personalContext, exercises, sessions, userId } = params;
  const intent = classifyAssistantIntent(message, history);
  const requestedPeriod = resolveRequestedPeriod(message, history);

  const { profile, preferences, fitnessGoals } = personalContext;

  const analyticsForPeriod = computeProgressAnalytics({
    sessions,
    exercises,
    preferences,
    fitnessGoals,
    dateRange: requestedPeriod,
    selectedExerciseId: 'all',
  });

  const periodLabel =
    requestedPeriod === '7d'
      ? 'Last 7 Days (Completed)'
      : requestedPeriod === '30d'
        ? 'Last 30 Days (Completed)'
        : 'All Time (Completed)';

  const recommendations = generateWorkoutRecommendations({
    profile,
    preferences,
    fitnessGoals,
    exercises,
    sessions,
  });

  const requestedMinutes = extractRequestedMinutes(message);
  let customPlanDay: Record<string, unknown> | null = null;
  if (intent === 'workout_planning' && requestedMinutes !== null && exercises.length > 0) {
    const customPrefs = preferences
      ? { ...preferences, session_duration_minutes: requestedMinutes }
      : {
          id: 'temp',
          user_id: 'temp',
          preferred_categories: [],
          workout_days: ['Monday', 'Wednesday', 'Friday'],
          session_duration_minutes: requestedMinutes,
          equipment_available: [],
        };
    const plan = generatePersonalizedWorkoutPlan({
      profile,
      preferences: customPrefs,
      fitnessGoals,
      exercises,
      recentSessions: sessions,
    });
    const firstTrainingDay = plan.weeklySchedule.find((d) => !d.isRecoveryDay) ?? null;
    if (firstTrainingDay) {
      customPlanDay = {
        planName: plan.planName,
        requestedDurationMinutes: requestedMinutes,
        focusTitle: firstTrainingDay.focusTitle,
        estimatedDurationMinutes: firstTrainingDay.estimatedDurationMinutes,
        exercises: firstTrainingDay.exercises.map((ex) => ({
          name: ex.name,
          slug: ex.slug,
          sets: ex.sets,
          reps: ex.reps,
          restSeconds: ex.restSeconds,
          aiTracked: isExerciseAITracked(ex.slug),
        })),
      };
    }
  }

  const cards: AssistantStructuredCard[] = [];
  const advisoryRecommendations: Record<string, unknown> = {};

  if (intent === 'workout_planning' || intent === 'recovery' || intent === 'fitness_goals') {
    let userOverrides: UserScheduleOverride[] = [];
    if (userId && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`fitmotion_adaptive_overrides_${userId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) userOverrides = parsed;
        }
      } catch {
        // Ignore storage error
      }
    }
    const adaptivePlan = adaptWeeklyWorkoutPlan({
      profile,
      preferences,
      fitnessGoals,
      exercises,
      sessions,
      overrides: userOverrides,
    });
    advisoryRecommendations.adaptive_weekly_plan = {
      weeklyReview: adaptivePlan.weeklyReview,
      missedWorkouts: adaptivePlan.missedWorkouts,
      adjustments: adaptivePlan.adjustments,
      adaptiveDifficulty: adaptivePlan.adaptiveDifficulty,
      retainOriginalMode: adaptivePlan.retainOriginalMode,
    };
  }

  if (intent === 'workout_planning' || intent === 'recovery') {
    advisoryRecommendations.recommended_next_workout = {
      title: recommendations.recommendedWorkout.title,
      targetMuscleGroups: recommendations.recommendedWorkout.targetMuscleGroups,
      estimatedDurationMinutes: recommendations.recommendedWorkout.estimatedDurationMinutes,
      explanation: recommendations.recommendedWorkout.explanation,
      supportingEvidence: recommendations.recommendedWorkout.supportingEvidence,
      isDefaultBaseline: recommendations.recommendedWorkout.isDefaultBaseline,
      exercises: recommendations.recommendedWorkout.exercises.map((e) => ({
        name: e.exercise.name,
        slug: e.exercise.slug,
        sets: e.sets,
        reps: e.reps,
        restSeconds: e.restSeconds,
        isAITracked: e.isAITracked,
      })),
    };
    advisoryRecommendations.muscle_recovery_estimates = recommendations.muscleRecovery;
    advisoryRecommendations.recovery_disclaimer = recommendations.recoveryDisclaimer;
    if (customPlanDay) {
      advisoryRecommendations.custom_duration_workout_plan = customPlanDay;
    }

    if (intent === 'recovery') {
      cards.push({
        type: 'recovery_status',
        items: recommendations.muscleRecovery,
        disclaimer: recommendations.recoveryDisclaimer,
      });
    }
    if (recommendations.recommendedWorkout.exercises.length > 0) {
      cards.push({
        type: 'workout_recommendation',
        workout: recommendations.recommendedWorkout,
      });
    }
  }

  if (intent === 'progress_analysis' || intent === 'fitness_goals') {
    advisoryRecommendations.goal_adherence = analyticsForPeriod.goalAdherence;
    advisoryRecommendations.progression_suggestions = recommendations.progressionSuggestions;

    cards.push({
      type: 'progress_summary',
      completedWorkouts: analyticsForPeriod.summary.totalCompletedWorkouts,
      totalTrainingMinutes: Math.round(analyticsForPeriod.summary.totalTrainingDurationSeconds / 60),
      totalReps: analyticsForPeriod.summary.totalRepetitions,
      averageFormScore: analyticsForPeriod.summary.averageFormScore,
      estimatedCalories: analyticsForPeriod.summary.totalEstimatedCalories,
      dateRangeLabel: periodLabel,
    });

    if (recommendations.progressionSuggestions.length > 0) {
      cards.push({
        type: 'progression_suggestions',
        items: recommendations.progressionSuggestions.slice(0, 4),
      });
    }
  }

  if (intent === 'personal_history') {
    cards.push({
      type: 'progress_summary',
      completedWorkouts: analyticsForPeriod.summary.totalCompletedWorkouts,
      totalTrainingMinutes: Math.round(analyticsForPeriod.summary.totalTrainingDurationSeconds / 60),
      totalReps: analyticsForPeriod.summary.totalRepetitions,
      averageFormScore: analyticsForPeriod.summary.averageFormScore,
      estimatedCalories: analyticsForPeriod.summary.totalEstimatedCalories,
      dateRangeLabel: periodLabel,
    });
  }

  if (intent === 'exercise_technique') {
    advisoryRecommendations.form_recommendations = recommendations.formRecommendations;

    if (recommendations.formRecommendations.length > 0) {
      cards.push({
        type: 'form_focus',
        items: recommendations.formRecommendations,
      });
    }
  }

  const dataGrounded = intent !== 'general_fitness' || sessions.length > 0;

  return {
    intent,
    requestedPeriod,
    groundedContext: {
      advisory_recommendations: advisoryRecommendations,
    },
    cards,
    dataGrounded,
  };
}

export async function askFitnessAssistant(params: {
  userId: string;
  message: string;
  history: AssistantChatTurn[];
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
}): Promise<AssistantResponse> {
  const { userId, message, history, exercises, sessions } = params;

  const { data: personalContext } = await fetchUserPersonalizationContext(userId);
  const { intent, requestedPeriod, cards, dataGrounded } =
    buildGroundedAssistantContext({
      message,
      history,
      personalContext,
      exercises,
      sessions,
      userId,
    });

  const { data, error } = await supabase.functions.invoke('ai-fitness-coach', {
    body: {
      message,
      history,
      intent,
      requestedPeriod,
    },
  });

  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    let errMsg = error.message || 'Unable to reach AI Coach service.';
    let errCode = 'EDGE_FUNCTION_ERROR';

    if (status === 401) {
      errMsg = 'Your session has expired. Please sign in again to use the AI Coach.';
      errCode = 'UNAUTHORIZED';
    } else if (status === 429) {
      errMsg = 'Rate limit reached. Please wait a moment before sending another question.';
      errCode = 'RATE_LIMITED';
    } else if (status === 503) {
      errMsg =
        'The server-side AI provider (GEMINI_API_KEY) is not configured yet on Supabase Edge Functions.';
      errCode = 'PROVIDER_NOT_CONFIGURED';
    } else if (status === 504) {
      errMsg = 'The AI Coach timed out while waiting for the provider. Please try again.';
      errCode = 'UPSTREAM_TIMEOUT';
    } else if (status === 502) {
      errMsg = 'The AI provider is temporarily unavailable. Please try again shortly.';
      errCode = 'UPSTREAM_UNAVAILABLE';
    }

    throw new AssistantServiceError(errMsg, errCode);
  }

  if (!data || typeof data.reply !== 'string') {
    throw new AssistantServiceError(
      'Received an invalid response from the AI Coach backend.',
      'INVALID_RESPONSE'
    );
  }

  // Override cards with authoritative server-verified metrics so cards and narrative match 100%
  const verified = data.verifiedMetrics as
    | {
        periodLabel?: string;
        completedWorkouts?: number;
        totalTrainingMinutes?: number;
        totalReps?: number;
        totalHoldSeconds?: number;
        averageFormScore?: number | null;
        estimatedCalories?: number;
      }
    | undefined;

  const syncedCards = verified
    ? cards.map((card) =>
        card.type === 'progress_summary'
          ? {
              ...card,
              completedWorkouts: verified.completedWorkouts ?? card.completedWorkouts,
              totalTrainingMinutes: verified.totalTrainingMinutes ?? card.totalTrainingMinutes,
              totalReps: verified.totalReps ?? card.totalReps,
              totalHoldSeconds: verified.totalHoldSeconds ?? 0,
              averageFormScore:
                verified.averageFormScore !== undefined
                  ? verified.averageFormScore
                  : card.averageFormScore,
              estimatedCalories: verified.estimatedCalories ?? card.estimatedCalories,
              dateRangeLabel: verified.periodLabel || card.dateRangeLabel,
            }
          : card
      )
    : cards;

  return {
    reply: data.reply,
    intent,
    provider: data.provider || 'gemini',
    model: data.model || 'gemini-2.5-flash',
    cards: syncedCards,
    dataGrounded,
  };
}
