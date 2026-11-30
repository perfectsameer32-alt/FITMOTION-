import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Square, 
  Plus, 
  CheckCircle2, 
  Clock, 
  Flame, 
  Dumbbell, 
  Activity, 
  Trash2, 
  AlertCircle,
  Loader2,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Exercise, WorkoutSession, WorkoutLog } from '../types/database';
import { workoutService } from '../lib/workoutService';

export interface PrefillWorkoutPlan {
  title: string;
  category: string;
  exercises: {
    id: string;
    name: string;
    sets: number;
    reps: string;
  }[];
}

interface ActiveWorkoutTrackerProps {
  onWorkoutCompleted?: (completedSession: WorkoutSession) => void;
  onCancelWorkout?: () => void;
  availableExercises: Exercise[];
  prefillWorkout?: PrefillWorkoutPlan | null;
}

export const ActiveWorkoutTracker: React.FC<ActiveWorkoutTrackerProps> = ({
  onWorkoutCompleted,
  onCancelWorkout,
  availableExercises,
  prefillWorkout = null,
}) => {
  const { user } = useAuth();

  // Session state
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [workoutTitle, setWorkoutTitle] = useState<string>('Custom Strength Routine');
  const [workoutCategory, setWorkoutCategory] = useState<string>('strength');
  const [starting, setStarting] = useState<boolean>(false);
  const [completing, setCompleting] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Exercise selection & sets
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [loggedSets, setLoggedSets] = useState<(WorkoutLog & { exercise?: Exercise | null })[]>([]);
  
  // Set entry form state
  const [repsInput, setRepsInput] = useState<number | ''>(10);
  const [weightInput, setWeightInput] = useState<number | ''>(60);
  const [formScoreInput, setFormScoreInput] = useState<number | ''>(95);
  const [savingSet, setSavingSet] = useState<boolean>(false);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (session) {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [session]);

  // Set default selected exercise when exercises are loaded
  useEffect(() => {
    if (availableExercises.length > 0 && !selectedExerciseId) {
      setSelectedExerciseId(availableExercises[0].id);
    }
  }, [availableExercises, selectedExerciseId]);

  // Apply recommended workout prefill safely without creating duplicate sessions
  useEffect(() => {
    if (!prefillWorkout || session) return;
    setWorkoutTitle(prefillWorkout.title);
    setWorkoutCategory(prefillWorkout.category);
    if (prefillWorkout.exercises.length > 0) {
      setSelectedExerciseId(prefillWorkout.exercises[0].id);
    }
  }, [prefillWorkout, session]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartWorkout = async () => {
    if (!user) {
      setErrorMessage('You must be authenticated to start a workout.');
      return;
    }

    setStarting(true);
    setErrorMessage(null);

    const { data, error } = await workoutService.startWorkoutSession({
      userId: user.id,
      title: workoutTitle,
      category: workoutCategory,
    });

    setStarting(false);

    if (error || !data) {
      setErrorMessage(error || 'Failed to initialize workout session.');
      return;
    }

    setSession(data);
    setElapsedSeconds(0);
  };

  const handleLogSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !user || savingSet || completing) return;

    if (!selectedExerciseId) {
      setErrorMessage('Please select an exercise to log a set.');
      return;
    }

    const reps = Number(repsInput);
    const weight = Number(weightInput);
    const formScore = formScoreInput === '' ? null : Number(formScoreInput);

    if (isNaN(reps) || reps < 0) {
      setErrorMessage('Please enter a valid repetition count (0 or higher).');
      return;
    }

    if (isNaN(weight) || weight < 0) {
      setErrorMessage('Please enter a valid weight in kg (0 or higher).');
      return;
    }

    if (formScore !== null && (formScore < 0 || formScore > 100)) {
      setErrorMessage('Form score must be between 0 and 100.');
      return;
    }

    // Determine set number for this exercise within the session
    const exerciseSets = loggedSets.filter((s) => s.exercise_id === selectedExerciseId);
    const nextSetNumber = exerciseSets.length + 1;

    setSavingSet(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const targetExercise = availableExercises.find((ex) => ex.id === selectedExerciseId);

    const { data: newLog, error } = await workoutService.logWorkoutSet({
      sessionId: session.id,
      userId: user.id,
      exerciseId: selectedExerciseId,
      setNumber: nextSetNumber,
      repsCompleted: Math.round(reps),
      weightKg: weight,
      formScore: formScore,
      formFeedbackSummary: {
        timestamp: new Date().toISOString(),
        quality: formScore !== null ? (formScore >= 90 ? 'optimal' : formScore >= 75 ? 'good' : 'correcting') : 'unrated',
      },
    });

    setSavingSet(false);

    if (error || !newLog) {
      setErrorMessage(error || 'Failed to save set to Supabase.');
      return;
    }

    setLoggedSets((prev) => [...prev, { ...newLog, exercise: targetExercise }]);
    setSuccessMessage(
      `Saved ${targetExercise?.name || 'Exercise'} Set #${nextSetNumber} (${Math.round(reps)} reps${weight > 0 ? ` @ ${weight} kg` : ''}) to Supabase.`
    );
  };

  const handleFinishWorkout = async () => {
    if (!session || !user || completing || savingSet) return;

    setCompleting(true);
    setErrorMessage(null);

    // Estimate calorie expenditure (~7-9 kcal/min for strength training)
    const estimatedCalories = Math.max(10, Math.round((elapsedSeconds / 60) * 8.5));

    const { data: completedSession, error } = await workoutService.completeWorkoutSession({
      sessionId: session.id,
      userId: user.id,
      durationSeconds: elapsedSeconds,
      caloriesBurnedEst: estimatedCalories,
    });

    setCompleting(false);

    if (error || !completedSession) {
      setErrorMessage(error || 'Failed to finalize workout session.');
      return;
    }

    setSession(null);
    setLoggedSets([]);
    setElapsedSeconds(0);

    if (onWorkoutCompleted) {
      onWorkoutCompleted(completedSession);
    }
  };

  // Group logged sets by exercise for clean presentation
  const setsByExercise = availableExercises.map((ex) => {
    const sets = loggedSets.filter((s) => s.exercise_id === ex.id);
    return { exercise: ex, sets };
  }).filter((group) => group.sets.length > 0);

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 sm:p-8 shadow-2xl relative overflow-hidden mb-8">
      {/* Glow header indicator */}
      <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/40 to-transparent" />

      {/* ERROR NOTICE */}
      {errorMessage && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
          <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* SUCCESS NOTICE */}
      {successMessage && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-green-500/30 bg-green-500/10 p-4 text-xs text-green-300">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-zinc-400 hover:text-white text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* PHASE A: Start Workout Form (When no active session exists) */}
      {!session ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#d4ff00] bg-[#d4ff00]/10 border border-[#d4ff00]/30 px-2 py-0.5 rounded-full">
                  Real-Time Engine
                </span>
                <span className="text-xs text-zinc-500 font-mono">Telemetry Ready</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white font-display">
                Start a Live Workout Session
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Select your routine discipline and track every set, repetition, and weight load.
              </p>
            </div>

            <button
              onClick={handleStartWorkout}
              disabled={starting}
              className="px-6 py-3 rounded-2xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bbf400] transition-all shadow-[0_0_25px_rgba(212,255,0,0.25)] flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
            >
              {starting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Initializing...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-black text-black" />
                  <span>Start Workout</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Workout Title</label>
              <input
                type="text"
                value={workoutTitle}
                onChange={(e) => setWorkoutTitle(e.target.value)}
                placeholder="Upper Body Hypertrophy"
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Discipline / Category</label>
              <select
                value={workoutCategory}
                onChange={(e) => setWorkoutCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-[#d4ff00]"
              >
                <option value="strength">Strength & Hypertrophy</option>
                <option value="calisthenics">Bodyweight Calisthenics</option>
                <option value="mobility">Mobility & Yoga Flow</option>
                <option value="hiit">High-Intensity Interval (HIIT)</option>
              </select>
            </div>
          </div>
        </div>
      ) : (
        /* PHASE B: Active Workout In Progress */
        <div className="space-y-6">
          {/* Active Session Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-white/10 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
                  Workout In Progress
                </span>
              </div>
              <h2 className="text-2xl font-black text-white font-display">
                {session.title}
              </h2>
              <span className="text-xs font-mono uppercase text-zinc-400">
                Category: {session.category}
              </span>
            </div>

            {/* Live Metrics: Duration & Sets Logged */}
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#d4ff00]" />
                <div>
                  <div className="text-[9px] font-mono uppercase text-zinc-500">Duration</div>
                  <div className="text-base font-mono font-bold text-white">{formatTime(elapsedSeconds)}</div>
                </div>
              </div>

              <div className="px-4 py-2 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-[#d4ff00]" />
                <div>
                  <div className="text-[9px] font-mono uppercase text-zinc-500">Sets Done</div>
                  <div className="text-base font-mono font-bold text-white">{loggedSets.length}</div>
                </div>
              </div>

              <button
                onClick={handleFinishWorkout}
                disabled={completing}
                className="px-5 py-2.5 rounded-2xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bbf400] transition-all shadow-[0_0_20px_rgba(212,255,0,0.25)] flex items-center gap-2 disabled:opacity-50"
              >
                {completing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5 fill-black text-black" />
                    <span>Finish Workout</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Record Set Form */}
          <form onSubmit={handleLogSet} className="p-5 rounded-2xl border border-white/10 bg-white/[0.02]">
            {prefillWorkout && prefillWorkout.exercises.length > 0 && (
              <div className="mb-4 pb-3 border-b border-white/5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff00] mb-2">
                  Recommended Exercises (Click to Select)
                </div>
                <div className="flex flex-wrap gap-2">
                  {prefillWorkout.exercises.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedExerciseId(rec.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                        selectedExerciseId === rec.id
                          ? 'bg-[#d4ff00]/15 border-[#d4ff00]/50 text-[#d4ff00]'
                          : 'bg-black/40 border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {rec.name} ({rec.sets}×{rec.reps})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 mb-4">
              <Plus className="w-4 h-4 text-[#d4ff00]" />
              <h3 className="text-sm font-bold text-white">Log Exercise Set</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {/* Exercise Selection */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">Exercise</label>
                <select
                  value={selectedExerciseId}
                  onChange={(e) => setSelectedExerciseId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-[#d4ff00]"
                >
                  {availableExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.primary_muscle_group})
                    </option>
                  ))}
                </select>
              </div>

              {/* Repetitions */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">Reps</label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  value={repsInput}
                  onChange={(e) => setRepsInput(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="10"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#d4ff00]"
                />
              </div>

              {/* Weight */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="60"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#d4ff00]"
                />
              </div>

              {/* Form Score (Optional) */}
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">Form Score (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formScoreInput}
                  onChange={(e) => setFormScoreInput(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="95"
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#d4ff00]"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end">
              <button
                type="submit"
                disabled={savingSet}
                className="px-5 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {savingSet ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Logging Set...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save Set</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Logged Sets Table / Cards */}
          {loggedSets.length > 0 && (
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                Completed Sets in Current Session ({loggedSets.length})
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {setsByExercise.map(({ exercise, sets }) => (
                  <div key={exercise.id} className="p-4 rounded-2xl border border-white/10 bg-white/[0.02]">
                    <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
                      <h4 className="text-sm font-bold text-white font-display">{exercise.name}</h4>
                      <span className="text-[10px] font-mono text-[#d4ff00] bg-[#d4ff00]/10 px-2 py-0.5 rounded-full">
                        {sets.length} {sets.length === 1 ? 'Set' : 'Sets'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {sets.map((set) => (
                        <div
                          key={set.id}
                          className="flex items-center justify-between text-xs p-2 rounded-xl bg-black/40 border border-white/5"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-zinc-500 font-bold">Set {set.set_number}</span>
                            <span className="text-white font-semibold">{set.reps_completed} reps</span>
                            <span className="text-zinc-400">@ {set.weight_kg} kg</span>
                          </div>

                          {set.form_score !== null && (
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                              set.form_score >= 90
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : set.form_score >= 75
                                ? 'text-amber-400 bg-amber-500/10'
                                : 'text-rose-400 bg-rose-500/10'
                            }`}>
                              Form: {set.form_score}%
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
