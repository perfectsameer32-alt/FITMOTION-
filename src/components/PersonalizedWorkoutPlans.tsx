import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Calendar,
  Clock,
  Dumbbell,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Target,
  Activity,
  AlertCircle,
  Info,
  CheckCircle2,
  ShieldCheck,
  Play,
  Sliders,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from '../lib/workoutService';
import { isExerciseAITracked } from '../data/aiExerciseCompatibility';
import {
  fetchUserPersonalizationContext,
  generatePersonalizedWorkoutPlan,
  GeneratedWorkoutPlan,
  SupportedPlanGoal,
  UserPersonalizationContext,
} from '../lib/workoutPlanService';
import { AdaptiveWorkoutPlan } from './AdaptiveWorkoutPlan';
import { AdaptiveWorkoutDay } from '../lib/adaptiveWorkoutPlanService';

interface PersonalizedWorkoutPlansProps {
  availableExercises: Exercise[];
  recentSessions: WorkoutSessionWithLogs[];
  loadingCatalog?: boolean;
  onStartExerciseInStudio?: (exerciseSlug: string) => void;
  onStartDayWorkout?: (day: AdaptiveWorkoutDay) => void;
}

const GOAL_OPTIONS: { value: SupportedPlanGoal; label: string }[] = [
  { value: 'build_muscle', label: 'Muscle Building' },
  { value: 'lose_weight', label: 'Fat Loss' },
  { value: 'strength_improvement', label: 'Strength Improvement' },
  { value: 'improve_endurance', label: 'Endurance' },
  { value: 'general_fitness', label: 'General Fitness' },
];

export const PersonalizedWorkoutPlans: React.FC<PersonalizedWorkoutPlansProps> = ({
  availableExercises,
  recentSessions,
  loadingCatalog = false,
  onStartExerciseInStudio,
  onStartDayWorkout,
}) => {
  const { user, profile } = useAuth();
  const [planMode, setPlanMode] = useState<'adaptive' | 'blueprint'>('adaptive');

  const [contextData, setContextData] = useState<UserPersonalizationContext | null>(null);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);
  const [contextError, setContextError] = useState<string | null>(null);

  const [generatedPlan, setGeneratedPlan] = useState<GeneratedWorkoutPlan | null>(null);
  const [selectedGoalOverride, setSelectedGoalOverride] = useState<SupportedPlanGoal | ''>('');
  const [variationSeed, setVariationSeed] = useState<number>(0);
  const [expandedInstructions, setExpandedInstructions] = useState<Record<string, boolean>>({});
  const [selectedDayIndex, setSelectedDayIndex] = useState<number | 'all'>('all');

  const loadPersonalizationContext = useCallback(async () => {
    if (!user) {
      setLoadingContext(false);
      return;
    }

    setLoadingContext(true);
    setContextError(null);
    const { data, error } = await fetchUserPersonalizationContext(user.id);
    if (error && !data.profile && !profile) {
      setContextError(error);
    }
    setContextData({
      ...data,
      profile: data.profile || profile || null,
    });
    setLoadingContext(false);
  }, [user, profile]);

  useEffect(() => {
    loadPersonalizationContext();
  }, [loadPersonalizationContext]);

  const handleGeneratePlan = useCallback(
    (nextSeed?: number, goalOverrideArg?: SupportedPlanGoal | '') => {
      if (!contextData || availableExercises.length === 0) return;

      const seedToUse = typeof nextSeed === 'number' ? nextSeed : variationSeed;
      const effectiveGoal =
        goalOverrideArg !== undefined
          ? goalOverrideArg || undefined
          : selectedGoalOverride || undefined;

      const plan = generatePersonalizedWorkoutPlan({
        profile: contextData.profile || profile || null,
        preferences: contextData.preferences,
        fitnessGoals: contextData.fitnessGoals,
        exercises: availableExercises,
        recentSessions,
        goalOverride: effectiveGoal,
        variationSeed: seedToUse,
      });

      setGeneratedPlan(plan);
    },
    [contextData, profile, availableExercises, recentSessions, selectedGoalOverride, variationSeed]
  );

  const handleRegeneratePlan = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    handleGeneratePlan(nextSeed);
  };

  const toggleInstruction = (key: string) => {
    setExpandedInstructions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const isLoading = loadingContext || loadingCatalog;

  // Loading State
  if (isLoading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#d4ff00] border-t-transparent animate-spin" />
          <div>
            <h3 className="text-base font-bold text-white font-display">
              Loading Athlete Intelligence Context…
            </h3>
            <p className="text-xs text-zinc-400">
              Reading your profile, training preferences, exercise catalog, and workout history
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Error State
  if (contextError) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/5 p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-white">Unable to Load Profile Context</h3>
            <p className="text-xs text-red-300/90 mt-1">{contextError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadPersonalizationContext}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          Retry
        </button>
      </div>
    );
  }

  // Empty Catalog State
  if (availableExercises.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mx-auto text-zinc-400">
          <Dumbbell className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-white font-display">No Exercises Found in Catalog</h3>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          Personalized workout plans require exercises from your Supabase catalog. Check your database connection or refresh the page.
        </p>
      </div>
    );
  }

  const visibleDays = generatedPlan
    ? selectedDayIndex === 'all'
      ? generatedPlan.weeklySchedule
      : generatedPlan.weeklySchedule.filter((d) => d.dayIndex === selectedDayIndex)
    : [];

  return (
    <div className="space-y-6 w-full">
      {/* Phase 5.1 / 5.5 Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center rounded-xl bg-white/[0.04] p-1 border border-white/10 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPlanMode('adaptive')}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              planMode === 'adaptive'
                ? 'bg-[#d4ff00] text-black font-bold shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Adaptive Weekly Schedule</span>
          </button>
          <button
            type="button"
            onClick={() => setPlanMode('blueprint')}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              planMode === 'blueprint'
                ? 'bg-[#d4ff00] text-black font-bold shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Blueprint Generator</span>
          </button>
        </div>
      </div>

      {planMode === 'adaptive' ? (
        <AdaptiveWorkoutPlan
          exercises={availableExercises}
          sessions={recentSessions}
          loading={loadingCatalog}
          onStartDayWorkout={onStartDayWorkout}
        />
      ) : (
        <>
      {/* Header & Controls Card */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/40 to-transparent" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4ff00] font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Phase 5.1 · Personalized AI Workout Plan Engine
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white font-display mt-1">
              Adaptive Training Blueprint
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
              Generates a structured weekly schedule calibrated to your recorded fitness level, goal, preferences, Supabase exercise catalog, and recent workout history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Goal Override Selector */}
            <div className="flex flex-col">
              <label
                htmlFor="plan-goal-select"
                className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-1 flex items-center gap-1"
              >
                <Sliders className="w-3 h-3 text-[#d4ff00]" />
                Target Goal
              </label>
              <select
                id="plan-goal-select"
                value={selectedGoalOverride}
                onChange={(e) => {
                  const val = e.target.value as SupportedPlanGoal | '';
                  setSelectedGoalOverride(val);
                  if (generatedPlan) {
                    handleGeneratePlan(variationSeed, val);
                  }
                }}
                className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/15 text-white text-xs font-semibold focus:outline-none focus:border-[#d4ff00] cursor-pointer"
              >
                <option value="" className="bg-[#0e0e12] text-white">
                  From Profile ({profile?.fitness_goal ? profile.fitness_goal.replace('_', ' ') : 'General Fitness'})
                </option>
                {GOAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0e0e12] text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Primary CTA */}
            <div className="flex items-end pt-4">
              {!generatedPlan ? (
                <button
                  type="button"
                  onClick={() => handleGeneratePlan(0)}
                  className="px-5 py-2.5 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.25)] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate My Plan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRegeneratePlan}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-[#d4ff00]/40 text-[#d4ff00] text-xs font-bold hover:bg-[#d4ff00]/15 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate Plan</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty State before Generation */}
      {!generatedPlan && (
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-10 text-center space-y-5 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-[#d4ff00]/10 border border-[#d4ff00]/30 flex items-center justify-center mx-auto text-[#d4ff00]">
            <Calendar className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h3 className="text-lg font-extrabold text-white font-display">
              Ready to Build Your Personalized Weekly Plan
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              We have loaded <strong className="text-white">{availableExercises.length}</strong> exercises from Supabase and{' '}
              <strong className="text-white">{recentSessions.length}</strong> of your recorded workout sessions. Click{' '}
              <strong className="text-[#d4ff00]">Generate My Plan</strong> above to create a safe, history-aware training split.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGeneratePlan(0)}
            className="px-6 py-3 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] active:scale-[0.98] transition-all inline-flex items-center gap-2 shadow-[0_0_25px_rgba(212,255,0,0.25)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate My Plan</span>
          </button>
        </div>
      )}

      {/* Generated Plan View */}
      {generatedPlan && (
        <>
          {/* Missing Profile Notice (if any optional fields aren't recorded) */}
          {generatedPlan.missingProfileFields.length > 0 && (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-200/90">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-amber-300">Using safe defaults for unrecorded profile fields: </span>
                  <span className="font-mono text-[11px] text-amber-200/80">
                    {generatedPlan.missingProfileFields.join(', ')}
                  </span>
                  <span className="text-zinc-400"> — update your profile for tighter personalization.</span>
                </div>
              </div>
              <Link
                to="/settings/profile"
                className="text-xs font-semibold text-[#d4ff00] hover:underline shrink-0"
              >
                Update Profile →
              </Link>
            </div>
          )}

          {/* Plan Overview & History Adaptation Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">
                    Active Blueprint (Preview · Not Persisted)
                  </span>
                  <h3 className="text-xl font-black text-white font-display mt-0.5">
                    {generatedPlan.planName}
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold uppercase bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/30">
                  {generatedPlan.fitnessLevel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Goal</div>
                  <div className="text-xs font-bold text-white mt-1 truncate">
                    {generatedPlan.fitnessGoalLabel}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Frequency</div>
                  <div className="text-xs font-bold text-white mt-1">
                    {generatedPlan.trainingDaysPerWeek} days / week
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Session Target</div>
                  <div className="text-xs font-bold text-white mt-1">
                    ~{generatedPlan.estimatedSessionDurationMinutes} min
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Style</div>
                  <div className="text-xs font-bold text-white mt-1 truncate">
                    {generatedPlan.preferredWorkoutType}
                  </div>
                </div>
              </div>
            </div>

            {/* History Intelligence Card */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
                  <span>History Intelligence</span>
                  <Activity className="w-4 h-4 text-[#d4ff00]" />
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {generatedPlan.historyInsights.adaptationSummary}
                </p>
              </div>
              <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>7-Day Sessions: <strong className="text-white">{generatedPlan.historyInsights.sessionsLast7Days}</strong></span>
                <span>
                  Avg Form:{' '}
                  <strong className="text-[#d4ff00]">
                    {generatedPlan.historyInsights.averageRecentFormScore !== null
                      ? `${generatedPlan.historyInsights.averageRecentFormScore}%`
                      : '—'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Day Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDayIndex('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                selectedDayIndex === 'all'
                  ? 'bg-[#d4ff00] text-black font-bold'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-white/10'
              }`}
            >
              Full Week (7 Days)
            </button>
            {generatedPlan.weeklySchedule.map((day) => (
              <button
                key={day.dayName}
                type="button"
                onClick={() => setSelectedDayIndex(day.dayIndex)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedDayIndex === day.dayIndex
                    ? 'bg-[#d4ff00] text-black font-bold'
                    : day.isRecoveryDay
                      ? 'bg-white/[0.02] text-zinc-500 hover:text-zinc-300 border border-white/5'
                      : 'bg-white/[0.04] text-zinc-300 hover:text-white border border-white/10'
                }`}
              >
                <span>{day.dayName.slice(0, 3)}</span>
                {!day.isRecoveryDay && (
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                )}
              </button>
            ))}
          </div>

          {/* Weekly Schedule Grid */}
          <div className="space-y-4">
            {visibleDays.map((day) => (
              <div
                key={day.dayName}
                className={`rounded-3xl border p-6 shadow-xl transition-all ${
                  day.isRecoveryDay
                    ? 'border-white/5 bg-[#0e0e12]/50'
                    : 'border-white/10 bg-[#0e0e12]'
                }`}
              >
                {/* Day Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold uppercase ${
                        day.isRecoveryDay
                          ? 'bg-zinc-800/80 text-zinc-400 border border-zinc-700'
                          : 'bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30'
                      }`}
                    >
                      {day.dayName}
                    </div>
                    <div>
                      <h4 className="text-base font-extrabold text-white font-display">
                        {day.focusTitle}
                      </h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{day.rationale}</p>
                    </div>
                  </div>

                  {!day.isRecoveryDay && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/10 text-zinc-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#d4ff00]" />
                        ~{day.estimatedDurationMinutes} min
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/10 text-zinc-300 flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-[#d4ff00]" />
                        {day.targetMuscleGroups.join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Exercises List */}
                {!day.isRecoveryDay ? (
                  <div className="mt-4 space-y-3">
                    {day.exercises.map((ex, idx) => {
                      const expandKey = `${day.dayName}-${ex.exerciseId}-${idx}`;
                      const isExpanded = !!expandedInstructions[expandKey];

                      return (
                        <div
                          key={expandKey}
                          className="rounded-2xl border border-white/10 bg-black/40 p-4 space-y-3"
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-mono font-bold text-[#d4ff00]">
                                  0{idx + 1}
                                </span>
                                <h5 className="text-sm font-bold text-white">{ex.name}</h5>
                                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 border border-white/10">
                                  {ex.category}
                                </span>
                                {ex.difficultyLevel && (
                                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-400 border border-white/10">
                                    {ex.difficultyLevel}
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  Primary: <strong className="text-zinc-200">{ex.primaryMuscleGroup}</strong>
                                </span>
                                {ex.secondaryMuscles.length > 0 && (
                                  <span>Secondary: {ex.secondaryMuscles.join(', ')}</span>
                                )}
                              </div>
                            </div>

                            {/* Prescription Pills */}
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="px-3 py-1.5 rounded-xl bg-[#d4ff00]/10 border border-[#d4ff00]/25 text-xs font-mono font-bold text-[#d4ff00]">
                                {ex.sets} sets × {ex.reps} reps
                              </div>
                              <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-mono text-zinc-300">
                                Rest: {ex.restSeconds}s
                              </div>
                            </div>
                          </div>

                          {/* Coaching & Load Context */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/5 text-[11px]">
                            <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#d4ff00] shrink-0" />
                              <span className="font-mono text-zinc-400">{ex.targetLoadNote}</span>
                              <span className="text-zinc-600">·</span>
                              <span>{ex.coachingNote}</span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {onStartExerciseInStudio && isExerciseAITracked(ex.slug) ? (
                                <button
                                  type="button"
                                  onClick={() => onStartExerciseInStudio(ex.slug)}
                                  className="px-2.5 py-1 rounded-lg bg-[#d4ff00]/10 hover:bg-[#d4ff00]/20 text-[#d4ff00] border border-[#d4ff00]/30 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>AI Studio</span>
                                </button>
                              ) : (
                                <span className="px-2 py-1 rounded-lg bg-zinc-800/80 text-zinc-400 border border-zinc-700/70 text-[10px] font-mono">
                                  AI Tracking Coming Soon
                                </span>
                              )}

                              {ex.instructions && (
                                <button
                                  type="button"
                                  onClick={() => toggleInstruction(expandKey)}
                                  className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/10 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span>{isExpanded ? 'Hide Guide' : 'Instructions'}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Expandable Exercise Instructions */}
                          {isExpanded && ex.instructions && (
                            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-zinc-300 leading-relaxed">
                              <div className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00] mb-1">
                                Execution Instructions
                              </div>
                              {ex.instructions}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
                    <CheckCircle2 className="w-4 h-4 text-zinc-500" />
                    <span>No high-intensity sets prescribed today. Light walking, hydration, and mobility stretching recommended.</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
        </>
      )}
    </div>
  );
};
