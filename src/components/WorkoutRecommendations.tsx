import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Sparkles,
  Play,
  RefreshCw,
  Clock,
  Target,
  Dumbbell,
  TrendingUp,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Activity,
  Info,
  Camera,
  CheckCircle2,
  BatteryCharging,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from '../lib/workoutService';
import {
  fetchUserPersonalizationContext,
  UserPersonalizationContext,
} from '../lib/workoutPlanService';
import {
  generateWorkoutRecommendations,
  RecommendedNextWorkout,
  MuscleRecoveryStatus,
} from '../lib/workoutRecommendationService';

interface WorkoutRecommendationsProps {
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
  loading: boolean;
  error: string | null;
  onRefresh?: () => void;
  onStartRecommendedWorkout: (workout: RecommendedNextWorkout) => void;
  onStartAITrackedExercise: (exerciseSlug: string) => void;
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return 'Never logged';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getRecoveryBadgeStyle(status: MuscleRecoveryStatus): string {
  switch (status) {
    case 'Ready':
      return 'bg-green-500/15 text-green-400 border-green-500/30';
    case 'Recovering':
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    case 'Recently Trained':
      return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
    case 'Insufficient Data':
    default:
      return 'bg-zinc-800 text-zinc-400 border-zinc-700';
  }
}

export const WorkoutRecommendations: React.FC<WorkoutRecommendationsProps> = ({
  exercises,
  sessions,
  loading,
  error,
  onRefresh,
  onStartRecommendedWorkout,
  onStartAITrackedExercise,
}) => {
  const { user, profile } = useAuth();
  const [personalContext, setPersonalContext] = useState<UserPersonalizationContext | null>(null);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);
  const [contextError, setContextError] = useState<string | null>(null);

  const loadPersonalContext = useCallback(async () => {
    if (!user) {
      setLoadingContext(false);
      return;
    }
    setLoadingContext(true);
    setContextError(null);
    const { data, error: ctxErr } = await fetchUserPersonalizationContext(user.id);
    if (ctxErr && !data.profile && !profile) {
      setContextError(ctxErr);
    }
    setPersonalContext({
      ...data,
      profile: data.profile || profile || null,
    });
    setLoadingContext(false);
  }, [user, profile]);

  useEffect(() => {
    loadPersonalContext();
  }, [loadPersonalContext]);

  const bundle = useMemo(() => {
    if (exercises.length === 0) return null;
    return generateWorkoutRecommendations({
      profile: personalContext?.profile || profile || null,
      preferences: personalContext?.preferences ?? null,
      fitnessGoals: personalContext?.fitnessGoals ?? [],
      exercises,
      sessions,
    });
  }, [personalContext, profile, exercises, sessions]);

  if (loading || loadingContext) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-12 flex flex-col items-center justify-center gap-3 shadow-2xl">
        <Loader2 className="w-7 h-7 text-[#d4ff00] animate-spin" />
        <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">
          Analyzing training history, recovery, and form telemetry…
        </span>
      </div>
    );
  }

  if (error || contextError) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-white">Unable to Generate Recommendations</h3>
            <p className="text-xs text-red-300 mt-1">{error || contextError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadPersonalContext();
            onRefresh?.();
          }}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!bundle || exercises.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-12 text-center space-y-3">
        <Dumbbell className="w-10 h-10 text-zinc-600 mx-auto" />
        <h3 className="text-base font-bold text-white font-display">No Exercises Available</h3>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          Recommendations require exercises from the Supabase catalog. Refresh to try loading again.
        </p>
      </div>
    );
  }

  const { recommendedWorkout } = bundle;
  const firstAITracked = recommendedWorkout.exercises.find((e) => e.isAITracked);

  return (
    <div className="space-y-6 w-full">
      {/* E. Recommendation Summary */}
      <div className="rounded-3xl border border-[#d4ff00]/30 bg-gradient-to-br from-[#d4ff00]/[0.07] via-[#0e0e12] to-[#0e0e12] p-6 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4ff00] font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Phase 5.3 · Evidence-Based Recommendations
              </span>
              {!bundle.hasSufficientHistory && (
                <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Insufficient History · Baseline Mode
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white font-display">
              {bundle.summaryHeadline}
            </h2>
            <p className="text-xs text-zinc-300 max-w-3xl leading-relaxed">
              {bundle.summaryDetail}
            </p>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={() => {
                loadPersonalContext();
                onRefresh();
              }}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Insights</span>
            </button>
          )}
        </div>
      </div>

      {/* A. Recommended Next Workout */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">
                {recommendedWorkout.isDefaultBaseline
                  ? 'Beginner / Profile Baseline Recommendation'
                  : 'Recommended Next Workout'}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300 flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#d4ff00]" />
                ~{recommendedWorkout.estimatedDurationMinutes} min
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300 flex items-center gap-1">
                <Target className="w-3 h-3 text-[#d4ff00]" />
                {recommendedWorkout.targetMuscleGroups.join(', ')}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-white font-display">
              {recommendedWorkout.title}
            </h3>
            <p className="text-xs text-zinc-400 mt-1">{recommendedWorkout.explanation}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {firstAITracked && (
              <button
                type="button"
                onClick={() => onStartAITrackedExercise(firstAITracked.exercise.slug)}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-[#d4ff00]/40 text-[#d4ff00] text-xs font-bold hover:bg-[#d4ff00]/15 flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>AI Studio ({firstAITracked.exercise.name})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartRecommendedWorkout(recommendedWorkout)}
              className="px-5 py-2.5 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.25)] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-black" />
              <span>Start Workout</span>
            </button>
          </div>
        </div>

        {/* Supporting Evidence */}
        {recommendedWorkout.supportingEvidence.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/5 space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#d4ff00]" />
              Supporting Evidence from Your Records
            </div>
            <ul className="space-y-1 text-xs text-zinc-300">
              {recommendedWorkout.supportingEvidence.map((ev, i) => (
                <li key={i}>• {ev}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Recommended Exercises List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recommendedWorkout.exercises.map((item, idx) => (
            <div
              key={item.exercise.id}
              className="p-4 rounded-2xl border border-white/10 bg-black/40 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[#d4ff00]">0{idx + 1}</span>
                    <h4 className="text-sm font-bold text-white">{item.exercise.name}</h4>
                  </div>
                  {item.isAITracked ? (
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30 shrink-0">
                      AI Camera Ready
                    </span>
                  ) : (
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 shrink-0">
                      AI Tracking Coming Soon
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">{item.selectionReason}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-[11px] font-mono">
                <span className="text-[#d4ff00] font-bold">
                  {item.sets} sets × {item.reps} reps
                </span>
                <span className="text-zinc-400">Rest: {item.restSeconds}s</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* B. Muscle Recovery */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BatteryCharging className="w-4 h-4 text-[#d4ff00]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
              Estimated Muscle Recovery
            </h3>
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            Heuristic (~48h recovery window)
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-start gap-2 text-[11px] text-zinc-400">
          <Info className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <span>{bundle.recoveryDisclaimer}</span>
        </div>

        {bundle.muscleRecovery.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
            Insufficient data: No completed sets logged yet. Muscle recovery estimates will appear once you complete your first workout.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {bundle.muscleRecovery.map((item) => (
              <div
                key={item.muscleGroup}
                className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{item.muscleGroup}</span>
                  <span
                    className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${getRecoveryBadgeStyle(
                      item.status
                    )}`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  Last trained: <span className="text-zinc-200">{formatDateLabel(item.lastTrainedAt)}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  7d Volume: <span className="text-zinc-200">{item.recentSets} sets · {item.recentReps} reps</span>
                </div>
                <p className="text-[11px] text-zinc-300 pt-1 border-t border-white/5 leading-relaxed">
                  {item.recommendedAction}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* C. Progression Suggestions & D. Form Improvement */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* C. Progression Suggestions */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#d4ff00]" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                Progressive Overload Suggestions
              </h3>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">Advisory targets</span>
          </div>

          {bundle.progressionSuggestions.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
              Insufficient history: Complete at least 2 sessions of an exercise to unlock progressive overload targets.
            </div>
          ) : (
            <div className="space-y-3">
              {bundle.progressionSuggestions.map((prog) => (
                <div
                  key={prog.exerciseId}
                  className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">{prog.exerciseName}</span>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${
                        prog.action === 'increase_weight' || prog.action === 'increase_reps'
                          ? 'bg-green-500/15 text-green-400 border-green-500/30'
                          : prog.action === 'improve_technique' || prog.action === 'reduce_or_recover'
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                            : 'bg-zinc-800 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {prog.actionLabel}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-zinc-400">
                    Current: <span className="text-zinc-200">{prog.currentPerformance}</span>
                  </div>
                  <div className="text-[11px] font-mono text-[#d4ff00]">
                    Suggested Next: <span className="font-bold">{prog.suggestedTarget}</span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{prog.reason}</p>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>Confidence: <strong className="text-zinc-300 uppercase">{prog.confidence}</strong> · {prog.confidenceNote}</span>
                    <span>{prog.sessionsAnalyzed} session{prog.sessionsAnalyzed > 1 ? 's' : ''}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* D. Form Improvement */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#d4ff00]" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                AI Form &amp; Technique Focus
              </h3>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">AI-tracked exercises only</span>
          </div>

          {bundle.formRecommendations.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400 space-y-2">
              <Activity className="w-5 h-5 text-zinc-500 mx-auto" />
              <p>
                No AI form scores recorded yet. Complete sets of Squats, Push-ups, or Standing Bicep Curls in the AI Training Studio to receive form-based recommendations.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bundle.formRecommendations.map((formItem) => (
                <div
                  key={formItem.exerciseId}
                  className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">{formItem.exerciseName}</span>
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                        (formItem.latestFormScore ?? formItem.averageFormScore ?? 0) >= 85
                          ? 'bg-green-500/15 text-green-400 border-green-500/30'
                          : (formItem.latestFormScore ?? formItem.averageFormScore ?? 0) >= 75
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}
                    >
                      Latest: {formItem.latestFormScore ?? '—'}% · Avg: {formItem.averageFormScore ?? '—'}%
                    </span>
                  </div>

                  {formItem.recordedIssues.length > 0 && (
                    <div className="text-[11px] text-amber-300/90 space-y-0.5">
                      <div className="font-mono uppercase text-[10px] text-zinc-500">Recorded Form Feedback:</div>
                      {formItem.recordedIssues.map((issue, idx) => (
                        <div key={idx}>• {issue}</div>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-zinc-300 leading-relaxed">{formItem.suggestedStep}</p>

                  <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-zinc-500">
                      {formItem.sessionsWithFormCount} scored set{formItem.sessionsWithFormCount > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartAITrackedExercise(formItem.slug)}
                      className="text-[11px] font-semibold text-[#d4ff00] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Practice in AI Studio</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
