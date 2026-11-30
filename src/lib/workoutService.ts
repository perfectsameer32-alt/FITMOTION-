import { supabase } from '../lib/supabase';
import { Exercise, WorkoutSession, WorkoutLog } from '../types/database';
import { mergeYogaExercises } from '../data/yogaExercises';

export interface WorkoutSessionWithLogs extends WorkoutSession {
  workout_logs?: (WorkoutLog & { exercise?: Exercise | null })[];
}

function extractSupabaseError(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const pgErr = err as { message?: unknown; details?: unknown; code?: unknown };
    const msg = typeof pgErr.message === 'string' ? pgErr.message : fallback;
    const details = typeof pgErr.details === 'string' && pgErr.details ? ` (${pgErr.details})` : '';
    return `${msg}${details}`;
  }
  return fallback;
}

export const workoutService = {
  /**
   * Fetch all exercises from reference catalog
   */
  async getExercises(): Promise<{ data: Exercise[] | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('exercises')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      const merged = mergeYogaExercises((data as unknown as Exercise[]) || []);
      return { data: merged, error: null };
    } catch (err: unknown) {
      console.error('Error fetching exercises:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to fetch exercise catalog.') };
    }
  },

  /**
   * Start a new workout session for authenticated user
   */
  async startWorkoutSession(params: {
    userId: string;
    title: string;
    category: string;
  }): Promise<{ data: WorkoutSession | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('workout_sessions')
        .insert({
          user_id: params.userId,
          title: params.title.trim(),
          category: params.category,
          duration_seconds: 0,
          calories_burned_est: 0,
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return { data: data as unknown as WorkoutSession, error: null };
    } catch (err: unknown) {
      console.error('Error starting workout session:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to start workout session.') };
    }
  },

  /**
   * Log an exercise set
   */
  async logWorkoutSet(params: {
    sessionId: string;
    userId: string;
    exerciseId: string;
    setNumber: number;
    repsCompleted: number;
    weightKg: number;
    formScore?: number | null;
    formFeedbackSummary?: Record<string, unknown>;
  }): Promise<{ data: WorkoutLog | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('workout_logs')
        .insert({
          session_id: params.sessionId,
          user_id: params.userId,
          exercise_id: params.exerciseId,
          set_number: params.setNumber,
          reps_completed: params.repsCompleted,
          weight_kg: params.weightKg,
          form_score: params.formScore ?? null,
          form_feedback_summary: params.formFeedbackSummary ?? {},
        })
        .select()
        .single();

      if (error) throw error;
      return { data: data as unknown as WorkoutLog, error: null };
    } catch (err: unknown) {
      console.error('Error logging workout set:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to log set.') };
    }
  },

  /**
   * Fetch logs for a specific session
   */
  async getSessionLogs(sessionId: string): Promise<{ data: (WorkoutLog & { exercise?: Exercise | null })[] | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('workout_logs')
        .select('*, exercise:exercises(*)')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return { data: (data as unknown as (WorkoutLog & { exercise?: Exercise | null })[]) || [], error: null };
    } catch (err: unknown) {
      console.error('Error fetching session logs:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to fetch session logs.') };
    }
  },

  /**
   * Complete a workout session: updates duration, completed_at, and calculates average form score
   */
  async completeWorkoutSession(params: {
    sessionId: string;
    userId: string;
    durationSeconds: number;
    caloriesBurnedEst?: number;
  }): Promise<{ data: WorkoutSession | null; error: string | null }> {
    try {
      // 1. Fetch form scores from logs to compute average only if real form scores exist
      const { data: logs, error: logsError } = await supabase
        .from('workout_logs')
        .select('form_score')
        .eq('session_id', params.sessionId);

      if (logsError) throw logsError;

      let avgFormScore: number | null = null;
      if (logs && logs.length > 0) {
        const scoresWithValues = logs
          .map((l) => (l as { form_score: number | null }).form_score)
          .filter((s): s is number => typeof s === 'number' && !isNaN(s));
        
        if (scoresWithValues.length > 0) {
          const sum = scoresWithValues.reduce((acc, curr) => acc + curr, 0);
          avgFormScore = Math.round(sum / scoresWithValues.length);
        }
      }

      // 2. Estimate burned calories based on duration if not supplied (typical ~7-9 kcal/min for strength training)
      const estimatedCalories = params.caloriesBurnedEst ?? Math.round((params.durationSeconds / 60) * 8);

      const { data, error } = await supabase
        .from('workout_sessions')
        .update({
          duration_seconds: params.durationSeconds,
          completed_at: new Date().toISOString(),
          average_form_score: avgFormScore,
          calories_burned_est: estimatedCalories,
        })
        .eq('id', params.sessionId)
        .eq('user_id', params.userId)
        .select()
        .single();

      if (error) throw error;
      return { data: data as unknown as WorkoutSession, error: null };
    } catch (err: unknown) {
      console.error('Error completing workout session:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to complete workout session.') };
    }
  },

  /**
   * Fetch workout sessions for authenticated user with associated logs
   */
  async getUserWorkoutSessions(userId: string): Promise<{ data: WorkoutSessionWithLogs[] | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select('*, workout_logs(*, exercise:exercises(*))')
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (error) throw error;
      const sessions = ((data as unknown as WorkoutSessionWithLogs[]) || []).map((s) => ({
        ...s,
        workout_logs: (s.workout_logs ?? []).slice().sort((a, b) => a.set_number - b.set_number),
      }));
      return { data: sessions, error: null };
    } catch (err: unknown) {
      console.error('Error fetching user workout sessions:', err);
      return { data: null, error: extractSupabaseError(err, 'Failed to fetch workout history.') };
    }
  },
};
