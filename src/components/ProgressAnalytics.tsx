import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  Flame,
  Dumbbell,
  Award,
  Calendar,
  AlertCircle,
  Loader2,
  Target,
  BarChart3,
  Info,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from '../lib/workoutService';
import {
  fetchUserPersonalizationContext,
  UserPersonalizationContext,
} from '../lib/workoutPlanService';
import {
  AnalyticsDateRange,
  computeProgressAnalytics,
  PeriodComparisonReport,
} from '../lib/progressAnalyticsService';

interface ProgressAnalyticsProps {
  sessions: WorkoutSessionWithLogs[];
  exercises: Exercise[];
  loading: boolean;
  error: string | null;
  onRefresh?: () => void;
}

const DATE_RANGE_OPTIONS: { value: AnalyticsDateRange; label: string }[] = [
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
  { value: 'all', label: 'All Time' },
];

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#0e0e12',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f4f4f5',
};

function formatDurationMinutes(seconds: number): string {
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 60) return `${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const rem = totalMins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

const PeriodCard: React.FC<{ report: PeriodComparisonReport }> = ({ report }) => {
  const hasPrev = report.previous.workoutsCompleted > 0;

  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">
            Period Report
          </span>
          <h4 className="text-sm font-bold text-white font-display">{report.label}</h4>
        </div>
        {hasPrev && report.workoutsPercentChange !== null ? (
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold ${
              report.workoutsPercentChange >= 0
                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
            }`}
          >
            {report.workoutsPercentChange >= 0 ? '+' : ''}
            {report.workoutsPercentChange}% workouts
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono text-zinc-400 bg-white/[0.04] border border-white/10">
            No prior baseline
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
          <div className="text-[10px] font-mono uppercase text-zinc-500">Workouts</div>
          <div className="text-lg font-mono font-bold text-white mt-0.5">
            {report.current.workoutsCompleted}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            Prev: {report.previous.workoutsCompleted}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
          <div className="text-[10px] font-mono uppercase text-zinc-500">Reps</div>
          <div className="text-lg font-mono font-bold text-[#d4ff00] mt-0.5">
            {report.current.totalReps}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            Prev: {report.previous.totalReps}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
          <div className="text-[10px] font-mono uppercase text-zinc-500">Duration</div>
          <div className="text-lg font-mono font-bold text-white mt-0.5">
            {report.current.durationMinutes}m
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            Prev: {report.previous.durationMinutes}m
          </div>
        </div>

        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
          <div className="text-[10px] font-mono uppercase text-zinc-500">Avg Form</div>
          <div className="text-lg font-mono font-bold text-white mt-0.5">
            {report.current.averageFormScore !== null
              ? `${report.current.averageFormScore}%`
              : '—'}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            {report.formScoreDelta !== null
              ? `${report.formScoreDelta >= 0 ? '+' : ''}${report.formScoreDelta}% vs prev`
              : 'Measured'}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
        {report.current.workoutsCompleted === 0 && report.previous.workoutsCompleted === 0 ? (
          <span className="text-zinc-500">Insufficient historical data in this comparison window.</span>
        ) : (
          <>
            <span>
              Est. Burn: <strong className="text-amber-300">~{report.current.estimatedCalories} kcal</strong>
            </span>
            <span>
              Most Frequent:{' '}
              <strong className="text-white">
                {report.current.topExerciseOrMuscle ?? 'Insufficient data'}
              </strong>
            </span>
          </>
        )}
      </div>
    </div>
  );
};

export const ProgressAnalytics: React.FC<ProgressAnalyticsProps> = ({
  sessions,
  exercises,
  loading,
  error,
  onRefresh,
}) => {
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('30d');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('all');
  const [userContext, setUserContext] = useState<UserPersonalizationContext | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!user) return;
    fetchUserPersonalizationContext(user.id).then(({ data }) => {
      if (isMounted) {
        setUserContext(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [user]);

  const analytics = useMemo(
    () =>
      computeProgressAnalytics({
        sessions,
        exercises,
        preferences: userContext?.preferences ?? null,
        fitnessGoals: userContext?.fitnessGoals ?? [],
        dateRange,
        selectedExerciseId,
      }),
    [sessions, exercises, userContext, dateRange, selectedExerciseId]
  );

  // Loading state
  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-12 flex flex-col items-center justify-center gap-3 shadow-2xl">
        <Loader2 className="w-7 h-7 text-[#d4ff00] animate-spin" />
        <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">
          Aggregating workout telemetry from Supabase…
        </span>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-white">Failed to Load Progress Analytics</h3>
            <p className="text-xs text-red-300 mt-1">{error}</p>
          </div>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  const hasCompletedSessions = analytics.summary.totalCompletedWorkouts > 0;

  return (
    <div className="space-y-6 w-full">
      {/* Header & Filter Controls */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/40 to-transparent" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4ff00] font-semibold flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              Phase 5.2 · Intelligent Progress Analytics
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white font-display mt-1">
              Performance & Progression Telemetry
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
              Computed strictly from your authenticated Supabase workout sessions and set logs. Measured metrics are distinguished from estimates.
            </p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Date Range Filter */}
            <div className="flex items-center rounded-xl bg-white/[0.04] p-1 border border-white/10">
              {DATE_RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDateRange(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                    dateRange === opt.value
                      ? 'bg-[#d4ff00] text-black font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Exercise Filter */}
            <select
              aria-label="Filter by exercise"
              value={selectedExerciseId}
              onChange={(e) => setSelectedExerciseId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/15 text-white text-xs font-semibold focus:outline-none focus:border-[#d4ff00] cursor-pointer"
            >
              <option value="all" className="bg-[#0e0e12] text-white">
                All Exercises
              </option>
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id} className="bg-[#0e0e12] text-white">
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {!hasCompletedSessions ? (
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-12 text-center space-y-3 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center mx-auto text-zinc-500">
            <Activity className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-extrabold text-white font-display">
            No Completed Workouts in Selected Range
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
            Complete a session in the <strong className="text-white">Workout Engine</strong> or{' '}
            <strong className="text-[#d4ff00]">AI Training Studio</strong> (or widen your date/exercise filter) to unlock real progression charts and personal records.
          </p>
        </div>
      ) : (
        <>
          {/* 1. Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Workouts</span>
                <Dumbbell className="w-3.5 h-3.5 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black font-mono text-white mt-2">
                {analytics.summary.totalCompletedWorkouts}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono mt-1">
                {selectedExerciseId === 'all' ? 'Measured' : 'All Workouts (Range)'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Duration</span>
                <Clock className="w-3.5 h-3.5 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black font-mono text-white mt-2">
                {formatDurationMinutes(analytics.summary.totalTrainingDurationSeconds)}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono mt-1">
                {selectedExerciseId === 'all' ? 'Measured' : 'All Workouts (Range)'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Total Reps</span>
                <Activity className="w-3.5 h-3.5 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black font-mono text-[#d4ff00] mt-2">
                {analytics.summary.totalRepetitions}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono mt-1">
                {selectedExerciseId === 'all' ? 'Measured' : 'Exercise-Specific'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Avg Form</span>
                <Sparkles className="w-3.5 h-3.5 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black font-mono text-white mt-2">
                {analytics.summary.averageFormScore !== null
                  ? `${analytics.summary.averageFormScore}%`
                  : '—'}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono mt-1">
                {analytics.summary.averageFormScore !== null ? 'Measured AI' : 'No form scores'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Weekly Freq</span>
                <Calendar className="w-3.5 h-3.5 text-[#d4ff00]" />
              </div>
              <div className="text-2xl font-black font-mono text-white mt-2">
                {analytics.summary.weeklyWorkoutFrequency}/wk
              </div>
              <div className="text-[10px] text-zinc-500 font-mono mt-1">Measured avg</div>
            </div>

            <div className="p-4 rounded-2xl border border-white/10 bg-[#0e0e12]">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-zinc-400">
                <span>Calories</span>
                <Flame className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-2xl font-black font-mono text-amber-300 mt-2">
                ~{analytics.summary.totalEstimatedCalories}
              </div>
              <div className="text-[10px] text-amber-400/80 font-mono mt-1">Estimated kcal</div>
            </div>
          </div>

          {/* 2. Progress Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Workout Frequency by Week */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Workout Frequency by Week
                  </h3>
                  <p className="text-[11px] text-zinc-400">Completed sessions grouped by week</p>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">Measured</span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.weeklyFrequencySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="weekLabel" stroke="#71717a" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#71717a" fontSize={11} />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Bar dataKey="workouts" name="Workouts" fill="#d4ff00" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Form Score Over Time */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Form Score Over Time
                  </h3>
                  <p className="text-[11px] text-zinc-400">AI biomechanical posture scores (0–100%)</p>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">Measured AI</span>
              </div>
              {analytics.formScoreSeries.length > 0 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.formScoreSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="dateLabel" stroke="#71717a" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#71717a" fontSize={11} />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="formScore"
                        name="Form Score (%)"
                        stroke="#d4ff00"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#d4ff00' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-60 flex flex-col items-center justify-center text-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-2xl p-4">
                  <Info className="w-5 h-5 mb-2 text-zinc-500" />
                  No AI form scores recorded in this range yet. Complete sets in the AI Training Studio to plot form trends.
                </div>
              )}
            </div>

            {/* Chart 3: Repetitions Over Time */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Repetitions Over Time
                  </h3>
                  <p className="text-[11px] text-zinc-400">Total measured reps per workout session</p>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">Measured</span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.repetitionsSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="dateLabel" stroke="#71717a" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#71717a" fontSize={11} />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="reps"
                      name="Repetitions"
                      stroke="#d4ff00"
                      fill="rgba(212,255,0,0.16)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Weight Progression for Selected Exercise */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Weight Progression
                    {analytics.selectedExerciseProgress
                      ? ` · ${analytics.selectedExerciseProgress.exerciseName}`
                      : ''}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Peak load (kg) across sessions with recorded weight
                  </p>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">Measured</span>
              </div>
              {analytics.selectedExerciseProgress &&
              analytics.selectedExerciseProgress.weightSeries.length > 0 ? (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.selectedExerciseProgress.weightSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="dateLabel" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={11} />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="maxWeightKg"
                        name="Max Weight (kg)"
                        stroke="#38bdf8"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#38bdf8' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-60 flex flex-col items-center justify-center text-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-2xl p-4">
                  <Dumbbell className="w-5 h-5 mb-2 text-zinc-500" />
                  No weighted sets (&gt; 0 kg) logged for{' '}
                  {analytics.selectedExerciseProgress?.exerciseName || 'this selection'} yet. Bodyweight sessions are excluded from load progression.
                </div>
              )}
            </div>

            {/* Chart 5: Training Duration Trends */}
            <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Training Duration Trends
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Session duration in minutes across completed workouts
                  </p>
                </div>
                <span className="text-[10px] font-mono text-zinc-500">Measured</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.durationSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="dateLabel" stroke="#71717a" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#71717a" fontSize={11} />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Bar
                      dataKey="durationMinutes"
                      name="Duration (min)"
                      fill="#a3e635"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 2.5 Exercise Progress Inspector */}
          {analytics.selectedExerciseProgress && (
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/5">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00]">
                    Exercise Progress Inspector
                  </span>
                  <h3 className="text-base font-extrabold text-white font-display">
                    {analytics.selectedExerciseProgress.exerciseName}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">
                  {analytics.selectedExerciseProgress.trendReason}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Total Sets</div>
                  <div className="text-lg font-mono font-bold text-white mt-1">
                    {analytics.selectedExerciseProgress.totalSets}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Total Reps</div>
                  <div className="text-lg font-mono font-bold text-[#d4ff00] mt-1">
                    {analytics.selectedExerciseProgress.totalReps}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Highest Weight</div>
                  <div className="text-lg font-mono font-bold text-white mt-1">
                    {analytics.selectedExerciseProgress.maxWeightKg !== null
                      ? `${analytics.selectedExerciseProgress.maxWeightKg} kg`
                      : 'Bodyweight'}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Latest Weight</div>
                  <div className="text-lg font-mono font-bold text-white mt-1">
                    {analytics.selectedExerciseProgress.latestWeightKg !== null
                      ? `${analytics.selectedExerciseProgress.latestWeightKg} kg`
                      : 'Bodyweight'}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Form Trend</div>
                  <div className="text-xs font-mono font-bold text-white mt-1.5 uppercase">
                    {analytics.selectedExerciseProgress.latestFormScore !== null
                      ? `${analytics.selectedExerciseProgress.latestFormScore}% (${analytics.selectedExerciseProgress.trendStatus.replace('_', ' ')})`
                      : analytics.selectedExerciseProgress.trendStatus.replace('_', ' ')}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Previous Session</div>
                  <div className="text-xs font-mono text-zinc-200 mt-1">
                    {analytics.selectedExerciseProgress.previousPerformance
                      ? `${analytics.selectedExerciseProgress.previousPerformance.totalReps} reps${
                          analytics.selectedExerciseProgress.previousPerformance.maxWeightKg !== null
                            ? ` @ ${analytics.selectedExerciseProgress.previousPerformance.maxWeightKg}kg`
                            : ''
                        } (${analytics.selectedExerciseProgress.previousPerformance.dateLabel})`
                      : 'First recorded session'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. Performance Insights & Personal Records */}
          <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                Evidence-Based Fitness Insights
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">
                Observations vs. General Recommendations
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {analytics.insights.evidenceBasedInsights.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex items-start gap-3"
                >
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono uppercase font-bold shrink-0 mt-0.5 ${
                      item.kind === 'observation'
                        ? item.sentiment === 'positive'
                          ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                          : item.sentiment === 'warning'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-white/[0.06] text-zinc-300 border border-white/10'
                        : 'bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/30'
                    }`}
                  >
                    {item.kind}
                  </span>
                  <p className="text-xs text-zinc-300 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Improving & Declining */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                  Exercise Progression
                </h3>
                <TrendingUp className="w-4 h-4 text-[#d4ff00]" />
              </div>

              <p className="text-xs text-zinc-400">{analytics.insights.consistencySummary}</p>

              <div className="space-y-2.5">
                {analytics.exerciseProgressList.map((ex) => (
                  <div
                    key={ex.exerciseId}
                    className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{ex.exerciseName}</span>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                          ex.trendStatus === 'improving'
                            ? 'bg-green-500/15 text-green-400'
                            : ex.trendStatus === 'declining'
                              ? 'bg-red-500/15 text-red-400'
                              : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {ex.trendStatus === 'improving' && <TrendingUp className="w-3 h-3" />}
                        {ex.trendStatus === 'declining' && <TrendingDown className="w-3 h-3" />}
                        {ex.trendStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{ex.trendReason}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Most Trained Muscle Groups */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                  Most Trained Muscles
                </h3>
                <Target className="w-4 h-4 text-[#d4ff00]" />
              </div>

              {analytics.insights.mostTrainedMuscles.length > 0 ? (
                <div className="space-y-3">
                  {analytics.insights.mostTrainedMuscles.map((m) => (
                    <div
                      key={m.muscleGroup}
                      className="p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{m.muscleGroup}</div>
                        <div className="text-[11px] text-zinc-400 font-mono">
                          {m.sessionsCount} session{m.sessionsCount > 1 ? 's' : ''}
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-xs font-bold text-[#d4ff00]">{m.setsCount} sets</div>
                        <div className="text-[10px] text-zinc-400">{m.totalReps} reps</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No muscle group sets logged yet.</p>
              )}
            </div>

            {/* Personal Records */}
            <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                  Measured Personal Records
                </h3>
                <Award className="w-4 h-4 text-[#d4ff00]" />
              </div>

              {analytics.insights.personalRecords.length > 0 ? (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {analytics.insights.personalRecords.map((pr, idx) => (
                    <div
                      key={`${pr.exerciseName}-${pr.metricLabel}-${idx}`}
                      className="p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{pr.exerciseName}</div>
                        <div className="text-[10px] font-mono uppercase text-zinc-400">
                          {pr.metricLabel}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-[#d4ff00]/10 border border-[#d4ff00]/25 text-xs font-mono font-bold text-[#d4ff00]">
                        {pr.valueLabel}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Log sets to establish verified personal records.
                </p>
              )}
            </div>
          </div>

          {/* 4. Weekly & Monthly Reports + Goal Adherence */}
          <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/5">
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                  Weekly & Monthly Reports
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Direct comparison against the immediately preceding window
                </p>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">
                Calories marked (~) are estimated; all other counts are measured
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <PeriodCard report={analytics.weeklyReport} />
              <PeriodCard report={analytics.monthlyReport} />
            </div>

            {/* Completed vs Missed Workout Goals (only when schedule/goal exists) */}
            {analytics.goalAdherence.hasScheduleGoal ? (
              <div className="p-4 rounded-2xl border border-[#d4ff00]/25 bg-[#d4ff00]/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#d4ff00] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-white">
                      Weekly Schedule & Goal Adherence
                    </div>
                    <p className="text-[11px] text-zinc-300 mt-0.5">
                      {analytics.goalAdherence.scheduledDaysPerWeek > 0
                        ? `Scheduled days (${analytics.goalAdherence.scheduledDaysLabels.join(', ')}): ${analytics.goalAdherence.completedThisWeek} completed this week, ${analytics.goalAdherence.missedScheduledDaysThisWeek ?? 0} missed prior to today.`
                        : `Active goal (${analytics.goalAdherence.goalLabel}): ${analytics.goalAdherence.completedThisWeek} workouts completed this week.`}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-white/5 bg-white/[0.02] flex items-center gap-2.5 text-xs text-zinc-400">
                <Info className="w-4 h-4 text-zinc-500 shrink-0" />
                <span>
                  Completed vs missed schedule tracking will appear automatically once you configure weekly workout days in your preferences.
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
