import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Settings, 
  LogOut, 
  Target, 
  Dumbbell, 
  Calendar, 
  CheckCircle2, 
  Activity, 
  Sparkles,
  Flame,
  Clock,
  BookOpen,
  History,
  TrendingUp,
  Plus,
  Camera,
  Bot
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { Exercise, WorkoutSession } from '../types/database';
import { workoutService, WorkoutSessionWithLogs } from '../lib/workoutService';
import { ExerciseLibrary } from '../components/ExerciseLibrary';
import { ActiveWorkoutTracker, PrefillWorkoutPlan } from '../components/ActiveWorkoutTracker';
import { WorkoutHistory } from '../components/WorkoutHistory';
import { AITrainingStudio } from '../components/AITrainingStudio';
import { PersonalizedWorkoutPlans } from '../components/PersonalizedWorkoutPlans';
import { ProgressAnalytics } from '../components/ProgressAnalytics';
import { WorkoutRecommendations } from '../components/WorkoutRecommendations';
import { FitnessAssistant } from '../components/FitnessAssistant';
import { RecommendedNextWorkout } from '../lib/workoutRecommendationService';
import { isExerciseAITracked } from '../data/aiExerciseCompatibility';
import { computeProgressAnalytics } from '../lib/progressAnalyticsService';

interface DashboardPageProps {
  defaultTab?: 'workout' | 'plans' | 'recommendations' | 'progress' | 'history' | 'library' | 'studio' | 'coach';
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ defaultTab = 'workout' }) => {
  const { user, profile, signOut } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'workout' | 'plans' | 'recommendations' | 'progress' | 'history' | 'library' | 'studio' | 'coach'>(defaultTab);
  const [studioInitialSlug, setStudioInitialSlug] = useState<string>('squats');
  const [prefillWorkout, setPrefillWorkout] = useState<PrefillWorkoutPlan | null>(null);

  // Exercise catalog state
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loadingExercises, setLoadingExercises] = useState<boolean>(true);

  // Workout sessions state
  const [sessions, setSessions] = useState<WorkoutSessionWithLogs[]>([]);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  // Load exercises
  const loadExercises = useCallback(async () => {
    setLoadingExercises(true);
    const { data } = await workoutService.getExercises();
    if (data) {
      setExercises(data);
    }
    setLoadingExercises(false);
  }, []);

  // Load user sessions
  const loadUserSessions = useCallback(async () => {
    if (!user) return;
    setLoadingSessions(true);
    setSessionsError(null);
    const { data, error } = await workoutService.getUserWorkoutSessions(user.id);
    if (error) {
      setSessionsError(error);
    } else {
      setSessions(data || []);
    }
    setLoadingSessions(false);
  }, [user]);

  const prevTabRef = useRef(activeTab);

  useEffect(() => {
    loadExercises();
    loadUserSessions();
  }, [loadExercises, loadUserSessions]);

  useEffect(() => {
    if (
      (prevTabRef.current !== 'progress' && activeTab === 'progress') ||
      (prevTabRef.current !== 'recommendations' && activeTab === 'recommendations') ||
      (prevTabRef.current !== 'coach' && activeTab === 'coach')
    ) {
      loadUserSessions();
    }
    prevTabRef.current = activeTab;
  }, [activeTab, loadUserSessions]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const handleWorkoutCompleted = (completedSession: WorkoutSession) => {
    // Refresh sessions to show the newly logged workout
    loadUserSessions();
    setActiveTab('history');
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Athlete';
  const initial = displayName.charAt(0).toUpperCase();

  const formatGoal = (goal: string | null | undefined) => {
    if (!goal) return 'General Fitness & Health';
    return goal.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const formatLevel = (lvl: string | null | undefined) => {
    if (!lvl) return 'Active Athlete';
    return lvl.charAt(0).toUpperCase() + lvl.slice(1);
  };

  // Single source of truth: compute all-time completed workout aggregates via progressAnalyticsService
  const allTimeAnalytics = computeProgressAnalytics({
    sessions,
    exercises,
    preferences: null,
    fitnessGoals: [],
    dateRange: 'all',
    selectedExerciseId: 'all',
  });
  const totalCompletedWorkouts = allTimeAnalytics.summary.totalCompletedWorkouts;
  const totalMinutesTrained = Math.round(
    allTimeAnalytics.summary.totalTrainingDurationSeconds / 60
  );
  const totalCompletedReps = allTimeAnalytics.summary.totalRepetitions;
  const overallAverageFormScore = allTimeAnalytics.summary.averageFormScore;
  const totalCaloriesBurned = allTimeAnalytics.summary.totalEstimatedCalories;

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0c0c0e]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/[0.04] border border-white/10 group-hover:border-[#d4ff00]/50 transition-colors">
              <svg
                className="w-4 h-4 text-[#d4ff00]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 14.5L9.5 9L13.5 13L20 6.5" />
                <circle cx="20" cy="6.5" r="2.2" fill="#d4ff00" />
                <path d="M4 19.5h16" strokeOpacity="0.4" strokeWidth="1.5" />
              </svg>
            </div>
            <span className="text-base font-extrabold tracking-tight text-white font-display">
              FIT<span className="text-[#d4ff00]">MOTION</span>
            </span>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00]">
              Phase 3 Live
            </span>
          </Link>

          {/* Navigation Tabs */}
          <div className="hidden md:flex items-center gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/5">
            <button
              onClick={() => setActiveTab('workout')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'workout'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>{t('nav.workoutEngine')}</span>
            </button>
            <button
              onClick={() => setActiveTab('plans')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'plans'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('nav.plans')}</span>
            </button>
            <button
              onClick={() => setActiveTab('recommendations')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'recommendations'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{t('nav.recommendations')}</span>
            </button>
            <button
              onClick={() => setActiveTab('progress')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'progress'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{t('nav.progress')}</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'history'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{t('nav.history')} ({sessions.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('library')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'library'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{t('nav.library')} ({exercises.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('coach')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'coach'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{t('nav.coach')}</span>
            </button>
            <button
              onClick={() => setActiveTab('studio')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'studio'
                  ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-current" />
              <span>{t('nav.studio')}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00] animate-pulse" />
            </button>
          </div>

          {/* User Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />

            <Link
              to="/settings/profile"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs text-zinc-300 hover:text-white transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-[#d4ff00]" />
              <span className="hidden sm:inline">{t('nav.settings')}</span>
            </Link>

            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-red-500/20 hover:border-red-500/40 text-xs text-zinc-300 hover:text-red-300 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full relative">
        {/* Ambient glow */}
        <div className="pointer-events-none absolute top-10 right-10 w-[500px] h-[400px] bg-[#d4ff00]/[0.02] rounded-full blur-[140px]" />

        {/* Welcome Athlete Banner with Live Aggregate Telemetry */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12]/80 p-6 sm:p-8 backdrop-blur-xl shadow-2xl mb-8 relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/40 to-transparent" />
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  className="w-16 h-16 rounded-2xl object-cover border border-[#d4ff00]/40 shadow-lg"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-[#d4ff00]/40 flex items-center justify-center text-xl font-bold text-[#d4ff00] font-display shadow-lg">
                  {initial}
                </div>
              )}

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-black text-white font-display">
                    {t('dashboard.welcomeBack')}, {displayName}
                  </h1>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Athlete ID: <span className="font-mono text-zinc-300">{profile?.username ? `@${profile.username}` : user?.email}</span>
                  <span className="mx-2 text-zinc-600">·</span>
                  <span>Goal: <strong className="text-white">{formatGoal(profile?.fitness_goal)}</strong></span>
                </p>
              </div>
            </div>

            {/* Quick Aggregate Chips (Real Supabase Data) */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[70px]">
                <div className="text-[9px] font-mono uppercase text-zinc-500">{t('dashboard.workouts')}</div>
                <div className="text-sm font-mono font-bold text-white">{totalCompletedWorkouts}</div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[70px]">
                <div className="text-[9px] font-mono uppercase text-zinc-500">{t('dashboard.trainingTime')}</div>
                <div className="text-sm font-mono font-bold text-white">{totalMinutesTrained}m</div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[70px]">
                <div className="text-[9px] font-mono uppercase text-zinc-500">{t('dashboard.totalReps')}</div>
                <div className="text-sm font-mono font-bold text-[#d4ff00]">{totalCompletedReps}</div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[70px]">
                <div className="text-[9px] font-mono uppercase text-zinc-500">{t('dashboard.avgForm')}</div>
                <div className="text-sm font-mono font-bold text-[#d4ff00]">
                  {overallAverageFormScore !== null ? `${overallAverageFormScore}%` : '—'}
                </div>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[70px]">
                <div className="text-[9px] font-mono uppercase text-zinc-500">{t('common.calories')}</div>
                <div className="text-sm font-mono font-bold text-orange-400">{totalCaloriesBurned} kcal</div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex md:hidden items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setActiveTab('workout')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'workout'
                ? 'bg-[#d4ff00] text-black font-bold'
                : 'bg-white/[0.03] text-zinc-400 border border-white/5'
            }`}
          >
            Workout Engine
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'history'
                ? 'bg-[#d4ff00] text-black font-bold'
                : 'bg-white/[0.03] text-zinc-400 border border-white/5'
            }`}
          >
            History ({sessions.length})
          </button>
          <button
            onClick={() => setActiveTab('library')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'library'
                ? 'bg-[#d4ff00] text-black font-bold'
                : 'bg-white/[0.03] text-zinc-400 border border-white/5'
            }`}
          >
            Catalog ({exercises.length})
          </button>
          <button
            onClick={() => setActiveTab('studio')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeTab === 'studio'
                ? 'bg-[#d4ff00] text-black font-bold'
                : 'bg-white/[0.03] text-zinc-400 border border-white/5'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>AI Studio</span>
          </button>
        </div>

        {/* TAB CONTENT 1: Active Workout & Live Tracker (kept mounted across tab switches to preserve active session ID) */}
        <div className={activeTab === 'workout' ? 'block' : 'hidden'}>
          <div className="space-y-8">
            <ActiveWorkoutTracker
              availableExercises={exercises}
              onWorkoutCompleted={handleWorkoutCompleted}
              prefillWorkout={prefillWorkout}
            />

            {/* Account Details & Fitness Attributes Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Card 1: Fitness Goal */}
              <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-4">
                    <span className="font-mono uppercase tracking-wider">Primary Target</span>
                    <Target className="w-4 h-4 text-[#d4ff00]" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white font-display">
                    {formatGoal(profile?.fitness_goal)}
                  </h3>
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                    Experience Tier: <strong className="text-white">{formatLevel(profile?.fitness_level)}</strong>
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Target configured</span>
                  <Link to="/settings/profile" className="text-[#d4ff00] hover:underline">Change</Link>
                </div>
              </div>

              {/* Card 2: Workout Discipline */}
              <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-4">
                    <span className="font-mono uppercase tracking-wider">Workout Discipline</span>
                    <Dumbbell className="w-4 h-4 text-[#d4ff00]" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white font-display">
                    {profile?.preferred_workout ? profile.preferred_workout.toUpperCase() : 'HOME, GYM'}
                  </h3>
                  <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                    Biomechanical tracking parameters calibrated for your selected environments.
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Environment active</span>
                  <Link to="/settings/profile" className="text-[#d4ff00] hover:underline">Update</Link>
                </div>
              </div>

              {/* Card 3: Biometrics */}
              <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-400 mb-4">
                    <span className="font-mono uppercase tracking-wider">Physique Telemetry</span>
                    <Activity className="w-4 h-4 text-[#d4ff00]" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase">Age</div>
                      <div className="text-lg font-bold text-white font-display mt-0.5">{profile?.age ?? '—'}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase">Height</div>
                      <div className="text-lg font-bold text-white font-display mt-0.5">{profile?.height_cm ? `${profile.height_cm}cm` : '—'}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] text-zinc-500 uppercase">Weight</div>
                      <div className="text-lg font-bold text-white font-display mt-0.5">{profile?.weight_kg ? `${profile.weight_kg}kg` : '—'}</div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Baselines in PostgreSQL</span>
                  <Link to="/settings/profile" className="text-[#d4ff00] hover:underline">Edit</Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TAB CONTENT: AI Workout Recommendations */}
        {activeTab === 'recommendations' && (
          <WorkoutRecommendations
            exercises={exercises}
            sessions={sessions}
            loading={loadingSessions || loadingExercises}
            error={sessionsError}
            onRefresh={loadUserSessions}
            onStartRecommendedWorkout={(workout: RecommendedNextWorkout) => {
              setPrefillWorkout({
                title: workout.title,
                category: workout.category,
                exercises: workout.exercises.map((item) => ({
                  id: item.exercise.id,
                  name: item.exercise.name,
                  sets: item.sets,
                  reps: item.reps,
                })),
              });
              setActiveTab('workout');
            }}
            onStartAITrackedExercise={(slug) => {
              if (!isExerciseAITracked(slug)) return;
              setStudioInitialSlug(slug);
              setActiveTab('studio');
            }}
          />
        )}

        {/* TAB CONTENT: Intelligent Progress Analytics */}
        {activeTab === 'progress' && (
          <ProgressAnalytics
            sessions={sessions}
            exercises={exercises}
            loading={loadingSessions || loadingExercises}
            error={sessionsError}
            onRefresh={loadUserSessions}
          />
        )}

        {/* TAB CONTENT 2: Workout History */}
        {activeTab === 'history' && (
          <WorkoutHistory
            sessions={sessions}
            loading={loadingSessions}
            error={sessionsError}
            onRefresh={loadUserSessions}
          />
        )}

        {/* TAB CONTENT 3: Exercise Library */}
        {activeTab === 'library' && (
          <ExerciseLibrary
            onSelectExercise={(exercise) => {
              setActiveTab('workout');
            }}
          />
        )}

        {/* TAB CONTENT: Personalized AI Workout Plans */}
        {activeTab === 'plans' && (
          <PersonalizedWorkoutPlans
            availableExercises={exercises}
            recentSessions={sessions}
            loadingCatalog={loadingExercises || loadingSessions}
            onStartExerciseInStudio={(slug) => {
              setStudioInitialSlug(slug);
              setActiveTab('studio');
            }}
            onStartDayWorkout={(day) => {
              setPrefillWorkout({
                title: `${day.dayName}: ${day.focusTitle}`,
                category: day.exercises[0]?.category || 'strength',
                exercises: day.exercises.map((ex) => ({
                  id: ex.exerciseId,
                  name: ex.name,
                  sets: ex.sets,
                  reps: ex.reps,
                })),
              });
              setActiveTab('workout');
            }}
          />
        )}

        {/* TAB CONTENT: AI Fitness Coach */}
        {activeTab === 'coach' && (
          <FitnessAssistant
            exercises={exercises}
            sessions={sessions}
            onStartRecommendedWorkout={(workout) => {
              setPrefillWorkout({
                title: workout.title,
                category: workout.category,
                exercises: workout.exercises.map((item) => ({
                  id: item.exercise.id,
                  name: item.exercise.name,
                  sets: item.sets,
                  reps: item.reps,
                })),
              });
              setActiveTab('workout');
            }}
            onStartAITrackedExercise={(slug) => {
              if (!isExerciseAITracked(slug)) return;
              setStudioInitialSlug(slug);
              setActiveTab('studio');
            }}
          />
        )}

        {/* TAB CONTENT 4: AI Training Studio */}
        {activeTab === 'studio' && (
          <AITrainingStudio
            availableExercises={exercises}
            initialExerciseSlug={studioInitialSlug}
            onWorkoutCompleted={handleWorkoutCompleted}
          />
        )}
      </main>
    </div>
  );
};
