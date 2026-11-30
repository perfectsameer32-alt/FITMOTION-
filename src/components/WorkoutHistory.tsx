import React, { useState } from 'react';
import { 
  Calendar, 
  Clock, 
  Flame, 
  Dumbbell, 
  Activity, 
  ChevronDown, 
  ChevronUp, 
  Loader2, 
  AlertCircle,
  History,
  Award
} from 'lucide-react';
import { WorkoutSessionWithLogs } from '../lib/workoutService';

interface WorkoutHistoryProps {
  sessions: WorkoutSessionWithLogs[];
  loading: boolean;
  error: string | null;
  onRefresh?: () => void;
}

export const WorkoutHistory: React.FC<WorkoutHistoryProps> = ({
  sessions,
  loading,
  error,
  onRefresh,
}) => {
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${secs}s`;
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date);
    } catch {
      return isoString;
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedSessionId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 sm:p-7 shadow-2xl relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#d4ff00] bg-[#d4ff00]/10 border border-[#d4ff00]/30 px-2 py-0.5 rounded-full">
              PostgreSQL Telemetry
            </span>
            <span className="text-xs text-zinc-500 font-mono">
              {sessions.length} {sessions.length === 1 ? 'Session' : 'Sessions'} Recorded
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white font-display">
            Workout History & Session Logs
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Real session analytics persisted from authenticated workouts.
          </p>
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            className="px-3.5 py-1.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
          >
            Refresh Logs
          </button>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 text-[#d4ff00] animate-spin" />
          <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">
            Fetching workout logs from Supabase...
          </span>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-5 rounded-2xl border border-red-500/30 bg-red-500/10 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-white">Could not retrieve workout history</h4>
            <p className="text-xs text-red-300 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && sessions.length === 0 && (
        <div className="py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center mx-auto mb-3 text-zinc-500">
            <History className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-white font-display">No workout sessions logged yet</h4>
          <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
            Start a live workout session above to record your sets, volume, and biomechanical form analytics.
          </p>
        </div>
      )}

      {/* Session List */}
      {!loading && !error && sessions.length > 0 && (
        <div className="space-y-4">
          {sessions.map((session) => {
            const isExpanded = expandedSessionId === session.id;
            const logCount = session.workout_logs ? session.workout_logs.length : 0;

            return (
              <div
                key={session.id}
                className="rounded-2xl border border-white/10 bg-white/[0.02] hover:border-white/20 transition-all overflow-hidden"
              >
                {/* Session Card Summary Header */}
                <div
                  onClick={() => toggleExpand(session.id)}
                  className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#d4ff00]/10 border border-[#d4ff00]/20 flex items-center justify-center text-[#d4ff00] shrink-0">
                      <Dumbbell className="w-5 h-5" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white font-display">
                          {session.title}
                        </h3>
                        <span className="text-[10px] font-mono uppercase text-[#d4ff00] bg-[#d4ff00]/10 px-2 py-0.5 rounded-full">
                          {session.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{formatDate(session.started_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Telemetry Chips */}
                  <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
                    <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300">
                      {logCount} {logCount === 1 ? 'set' : 'sets'}
                    </span>

                    <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                      <Clock className="w-3.5 h-3.5 text-zinc-500" />
                      <span className="font-mono font-semibold">{formatDuration(session.duration_seconds)}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span className="font-mono font-semibold">{session.calories_burned_est} kcal <span className="text-[10px] text-zinc-500 font-normal">(est.)</span></span>
                    </div>

                    {session.average_form_score !== null && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <Award className="w-3.5 h-3.5 text-[#d4ff00]" />
                        <span className={`font-mono font-bold ${
                          session.average_form_score >= 80
                            ? 'text-[#d4ff00]'
                            : session.average_form_score >= 60
                              ? 'text-amber-400'
                              : 'text-red-400'
                        }`}>
                          {session.average_form_score}% Avg Form
                        </span>
                      </div>
                    )}

                    <div className="text-zinc-500">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </div>
                </div>

                {/* Expanded Session Logs Detail */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-white/5 bg-black/40">
                    <div className="text-[11px] font-mono uppercase text-zinc-400 mb-3 tracking-wider">
                      Logged Sets & Biomechanical Technique Logs ({logCount})
                    </div>

                    {logCount === 0 ? (
                      <div className="text-xs text-zinc-500 py-3 italic">
                        No sets recorded for this workout.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {session.workout_logs?.map((log) => {
                          const feedback = (log.form_feedback_summary && typeof log.form_feedback_summary === 'object')
                            ? (log.form_feedback_summary as { status?: string; corrections?: string[]; issues?: string[]; hold_duration_seconds?: number })
                            : null;

                          return (
                            <div
                              key={log.id}
                              className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 flex flex-col justify-between space-y-2"
                            >
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <span className="text-xs font-bold text-white font-display">
                                    {log.exercise?.name || 'Exercise'}
                                  </span>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/5 text-zinc-400">
                                    Set {log.set_number}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between text-xs text-zinc-300">
                                  <span className="font-mono font-semibold text-white">
                                    {log.reps_completed === 0 && typeof feedback?.hold_duration_seconds === 'number'
                                      ? `${feedback.hold_duration_seconds}s hold`
                                      : `${log.reps_completed} reps`}
                                  </span>
                                  <span className="font-mono text-zinc-400">{log.weight_kg > 0 ? `@ ${log.weight_kg} kg` : 'Bodyweight'}</span>
                                </div>
                              </div>

                              {/* Form Score and Feedback Summary */}
                              <div className="pt-2 border-t border-white/5 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-zinc-500 font-mono text-[10px] uppercase">AI Form Score</span>
                                  {log.form_score !== null ? (
                                    <span className={`font-mono font-bold ${
                                      log.form_score >= 80
                                        ? 'text-[#d4ff00]'
                                        : log.form_score >= 60
                                          ? 'text-amber-400'
                                          : 'text-red-400'
                                    }`}>
                                      {log.form_score}%
                                    </span>
                                  ) : (
                                    <span className="text-zinc-500 font-mono">Unrated</span>
                                  )}
                                </div>

                                {/* Form Feedback Summary */}
                                {feedback && (
                                  <div>
                                    {Array.isArray(feedback.corrections) && feedback.corrections.length > 0 ? (
                                      <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-200 space-y-0.5">
                                        <div className="font-mono font-bold uppercase text-[9px] text-amber-400">
                                          Technique Feedback:
                                        </div>
                                        {feedback.corrections.map((corr, idx) => (
                                          <div key={idx} className="flex items-start gap-1">
                                            <span className="text-amber-400 font-bold">•</span>
                                            <span className="leading-tight">{corr}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : feedback.status === 'GOOD' ? (
                                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-1 rounded-lg">
                                        <span>✓</span>
                                        <span>Optimal Movement Technique</span>
                                      </div>
                                    ) : null}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
