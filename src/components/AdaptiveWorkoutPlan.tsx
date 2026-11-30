import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  SkipForward,
  RefreshCw,
  RotateCcw,
  Play,
  TrendingUp,
  ShieldCheck,
  Info,
  Loader2,
  AlertCircle,
  Dumbbell,
  ArrowRight,
  BatteryCharging,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from '../lib/workoutService';
import {
  adaptWeeklyWorkoutPlan,
  AdaptiveDayStatus,
  AdaptiveWorkoutDay,
  fetchAdaptivePlanContext,
  UserScheduleOverride,
} from '../lib/adaptiveWorkoutPlanService';
import { RecommendationContextData } from '../lib/workoutRecommendationService';

interface AdaptiveWorkoutPlanProps {
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
  loading?: boolean;
  error?: string | null;
  onStartDayWorkout?: (day: AdaptiveWorkoutDay) => void;
}

function getStatusBadge(status: AdaptiveDayStatus): { label: string; className: string } {
  switch (status) {
    case 'completed':
      return {
        label: 'Completed',
        className: 'bg-green-500/15 text-green-400 border-green-500/30',
      };
    case 'upcoming':
      return {
        label: 'Upcoming',
        className: 'bg-[#d4ff00]/15 text-[#d4ff00] border-[#d4ff00]/30',
      };
    case 'rescheduled':
      return {
        label: 'Rescheduled',
        className: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
      };
    case 'missed':
      return {
        label: 'Missed',
        className: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      };
    case 'skipped':
      return {
        label: 'Skipped',
        className: 'bg-zinc-800 text-zinc-400 border-zinc-700',
      };
    case 'rest':
    default:
      return {
        label: 'Rest / Recovery',
        className: 'bg-white/[0.04] text-zinc-400 border-white/10',
      };
  }
}

export const AdaptiveWorkoutPlan: React.FC<AdaptiveWorkoutPlanProps> = ({
  exercises,
  sessions,
  loading = false,
  error = null,
  onStartDayWorkout,
}) => {
  const { user, profile } = useAuth();
  const [contextData, setContextData] = useState<RecommendationContextData | null>(null);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);
  const [contextError, setContextError] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<UserScheduleOverride[]>([]);
  const [compareMode, setCompareMode] = useState<'adapted' | 'compare'>('adapted');

  // Load user-scoped client overrides for current week
  useEffect(() => {
    if (!user) return;
    try {
      const raw = window.localStorage.getItem(`fitmotion_adaptive_overrides_${user.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setOverrides(parsed);
      }
    } catch {
      // Ignore storage parse error
    }
  }, [user]);

  const saveOverrides = useCallback(
    (next: UserScheduleOverride[]) => {
      setOverrides(next);
      if (!user) return;
      try {
        window.localStorage.setItem(
          `fitmotion_adaptive_overrides_${user.id}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage write error
      }
    },
    [user]
  );

  useEffect(() => {
    let mounted = true;
    if (!user) {
      setLoadingContext(false);
      return;
    }
    setLoadingContext(true);
    fetchAdaptivePlanContext(user.id).then(({ data, error: err }) => {
      if (!mounted) return;
      if (err && !data.profile && !profile) {
        setContextError(err);
      }
      setContextData({
        ...data,
        profile: data.profile || profile || null,
      });
      setLoadingContext(false);
    });
    return () => {
      mounted = false;
    };
  }, [user, profile]);

  const adapted = useMemo(() => {
    if (exercises.length === 0) return null;
    return adaptWeeklyWorkoutPlan({
      profile: contextData?.profile || profile || null,
      preferences: contextData?.preferences ?? null,
      fitnessGoals: contextData?.fitnessGoals ?? [],
      exercises,
      sessions,
      overrides,
    });
  }, [contextData, profile, exercises, sessions, overrides]);

  const handleReschedule = (fromDayIndex: number, targetDayIndex: number) => {
    const filtered = overrides.filter(
      (o) => o.dayIndex !== fromDayIndex && o.action !== 'retain_original'
    );
    saveOverrides([
      ...filtered,
      {
        dayIndex: fromDayIndex,
        action: 'reschedule',
        targetDayIndex,
        updatedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleSkipDay = (dayIndex: number) => {
    const filtered = overrides.filter(
      (o) => o.dayIndex !== dayIndex && o.action !== 'retain_original'
    );
    saveOverrides([
      ...filtered,
      {
        dayIndex,
        action: 'skip',
        updatedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleMarkMissed = (dayIndex: number) => {
    const filtered = overrides.filter(
      (o) => o.dayIndex !== dayIndex && o.action !== 'retain_original'
    );
    saveOverrides([
      ...filtered,
      {
        dayIndex,
        action: 'mark_missed',
        updatedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleRetainOriginal = () => {
    saveOverrides([
      {
        dayIndex: 0,
        action: 'retain_original',
        updatedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleResetOverrides = () => {
    saveOverrides([]);
  };

  if (loading || loadingContext) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-10 flex items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 text-[#d4ff00] animate-spin" />
        <span className="text-xs font-mono uppercase text-zinc-400">
          Computing adaptive weekly schedule…
        </span>
      </div>
    );
  }

  if (error || contextError) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-white">Unable to Load Adaptive Plan</h4>
          <p className="text-xs text-red-300 mt-1">{error || contextError}</p>
        </div>
      </div>
    );
  }

  if (!adapted) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-10 text-center space-y-2">
        <Dumbbell className="w-8 h-8 text-zinc-600 mx-auto" />
        <h4 className="text-sm font-bold text-white">No Exercises Available</h4>
        <p className="text-xs text-zinc-400">Load exercises from Supabase to build an adaptive schedule.</p>
      </div>
    );
  }

  const { weeklyReview, adaptedSchedule, missedWorkouts, adaptiveDifficulty, adjustments } = adapted;

  return (
    <div className="space-y-6 w-full">
      {/* Header & Mode Switcher */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4ff00] font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Phase 5.5 · Adaptive Weekly Schedule
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-white font-display mt-1">
              {adapted.basePlan.planName}
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Week of {adapted.weeklyPerformance.weekStartIso} · Adjusts dynamically for completed sessions, missed days, estimated recovery, and form scores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl bg-white/[0.04] p-1 border border-white/10 text-xs font-mono">
              <button
                type="button"
                onClick={() => setCompareMode('adapted')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  compareMode === 'adapted'
                    ? 'bg-[#d4ff00] text-black font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Adapted View
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('compare')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  compareMode === 'compare'
                    ? 'bg-[#d4ff00] text-black font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Original vs. Adapted
              </button>
            </div>

            {overrides.length > 0 ? (
              <button
                type="button"
                onClick={handleResetOverrides}
                className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Adjustments</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRetainOriginal}
                className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Retain Original Schedule
              </button>
            )}
          </div>
        </div>

        {/* Missed Workouts Action Bar (if any) */}
        {missedWorkouts.length > 0 && !adapted.retainOriginalMode && (
          <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {missedWorkouts.length} Missed Scheduled Workout{missedWorkouts.length > 1 ? 's' : ''} Detected This Week
              </span>
            </div>
            <div className="space-y-2">
              {missedWorkouts.map((m) => (
                <div
                  key={m.dayIndex}
                  className="p-3 rounded-xl bg-black/50 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {m.dayName}: {m.focusTitle}
                    </div>
                    <div className="text-[11px] text-zinc-400">{m.reason}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {m.suggestedRescheduleDayIndex !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          handleReschedule(m.dayIndex, m.suggestedRescheduleDayIndex!)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#d4ff00] text-black font-bold text-[11px] hover:bg-[#bfe600] flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Move to {m.suggestedRescheduleDayName}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSkipDay(m.dayIndex)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <SkipForward className="w-3 h-3" />
                      <span>Skip</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Schedule Adjustments Explanation */}
        {adjustments.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">
              Schedule Adaptations Applied
            </div>
            {adjustments.map((adj, i) => (
              <div key={i} className="text-xs text-zinc-300">
                • {adj.summary}
              </div>
            ))}
          </div>
        )}

        {/* 7-Day Weekly Calendar Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {adaptedSchedule.map((day) => {
            const badge = getStatusBadge(day.status);
            const isToday = day.dayIndex === adapted.weeklyPerformance.todayIndex;

            return (
              <div
                key={day.dayName}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                  isToday
                    ? 'border-[#d4ff00]/50 bg-[#d4ff00]/[0.04]'
                    : 'border-white/10 bg-black/40'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-white uppercase">
                      {day.dayName.slice(0, 3)}
                      {isToday && (
                        <span className="ml-1.5 text-[9px] text-[#d4ff00]">(TODAY)</span>
                      )}
                    </span>
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {compareMode === 'compare' && day.wasAdapted && (
                    <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-1">
                      <span className="line-through">{day.originalFocusTitle}</span>
                      <ArrowRight className="w-3 h-3 text-[#d4ff00]" />
                    </div>
                  )}

                  <h4 className="text-sm font-extrabold text-white font-display">
                    {day.focusTitle}
                  </h4>

                  {day.adaptationNote && (
                    <p className="text-[11px] text-amber-300/90 leading-snug">
                      {day.adaptationNote}
                    </p>
                  )}

                  {day.exercises.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-zinc-300 pt-1">
                      {day.exercises.map((ex) => (
                        <li key={ex.exerciseId} className="flex items-center justify-between gap-1">
                          <span className="truncate">• {ex.name}</span>
                          <span className="font-mono text-[10px] text-zinc-400 shrink-0">
                            {ex.sets}×{ex.reps}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Day Actions */}
                <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2">
                  {(day.status === 'upcoming' || day.status === 'rescheduled') &&
                    day.exercises.length > 0 && (
                      <>
                        {onStartDayWorkout && (
                          <button
                            type="button"
                            onClick={() => onStartDayWorkout(day)}
                            className="px-2.5 py-1 rounded-lg bg-[#d4ff00] text-black text-[11px] font-bold hover:bg-[#bfe600] flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-black" />
                            <span>Start</span>
                          </button>
                        )}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSkipDay(day.dayIndex)}
                            className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[10px] text-zinc-400 cursor-pointer"
                          >
                            Skip
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkMissed(day.dayIndex)}
                            className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-[10px] text-zinc-400 hover:text-rose-300 cursor-pointer"
                          >
                            Mark Missed
                          </button>
                        </div>
                      </>
                    )}

                  {day.status === 'completed' && (
                    <span className="text-[10px] font-mono text-green-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Logged in Supabase
                    </span>
                  )}

                  {day.status === 'rest' && (
                    <span className="text-[10px] font-mono text-zinc-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Recovery Window
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly Review & Adaptive Difficulty */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Review */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#d4ff00]" />
              Weekly Performance Review
            </h3>
            <span className="text-[10px] font-mono text-zinc-500">Measured Week-to-Date</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-black/40 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Completed</div>
              <div className="text-lg font-mono font-bold text-white mt-0.5">
                {weeklyReview.completedWorkoutsCount} / {weeklyReview.plannedWorkoutsCount}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Sets / Reps</div>
              <div className="text-lg font-mono font-bold text-[#d4ff00] mt-0.5">
                {weeklyReview.totalSets} / {weeklyReview.totalReps}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Avg Form</div>
              <div className="text-lg font-mono font-bold text-white mt-0.5">
                {weeklyReview.averageFormScore !== null ? `${weeklyReview.averageFormScore}%` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Missed</div>
              <div className="text-lg font-mono font-bold text-rose-400 mt-0.5">
                {weeklyReview.missedWorkoutsCount}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-zinc-300">
            <p>{weeklyReview.formTrendSummary}</p>
            <div className="pt-2 border-t border-white/5 space-y-1">
              <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-[#d4ff00]" />
                Recovery Observations (Estimate)
              </div>
              {weeklyReview.recoveryObservations.map((obs, i) => (
                <div key={i} className="text-[11px] text-zinc-400">
                  • {obs}
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-white/5 space-y-1">
              <div className="text-[10px] font-mono uppercase text-zinc-400">
                Next Week Recommendations
              </div>
              {weeklyReview.nextWeekRecommendations.map((rec, i) => (
                <div key={i} className="text-[11px] text-zinc-200">
                  • {rec}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Adaptive Difficulty Recommendations */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#d4ff00]" />
              Adaptive Difficulty Adjustments
            </h3>
            <span className="text-[10px] font-mono text-zinc-500">Evidence-Based</span>
          </div>

          {adaptiveDifficulty.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400 space-y-2">
              <Info className="w-5 h-5 text-zinc-500 mx-auto" />
              <p>
                Insufficient workout history to adjust difficulty. Maintaining your existing baseline plan until you log completed sessions.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {adaptiveDifficulty.map((item) => (
                <div
                  key={item.exerciseId}
                  className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{item.exerciseName}</span>
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${
                        item.status === 'progress'
                          ? 'bg-green-500/15 text-green-400 border-green-500/30'
                          : item.status === 'technique_focus' || item.status === 'maintain_or_reduce'
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                            : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#d4ff00]">{item.headline}</div>
                  <p className="text-[11px] text-zinc-300 leading-snug">{item.detail}</p>
                  <div className="text-[10px] font-mono text-zinc-500">{item.confidenceNote}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
