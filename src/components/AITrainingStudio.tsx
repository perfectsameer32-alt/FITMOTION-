import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Camera,
  CameraOff,
  Video,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Activity,
  Layers,
  Sparkles,
  Info,
  Sliders,
  ChevronDown,
  Dumbbell,
  Target,
  ExternalLink,
  ShieldCheck,
  Eye,
  Cpu,
  Zap,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle,
  Timer,
  Flame,
  Award,
  Trophy,
  Save,
  Plus,
  Check,
  SquareCheck,
  Search,
  Clock,
  Wind,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { workoutService } from '../lib/workoutService';
import { Exercise, WorkoutSession, WorkoutLog } from '../types/database';
import {
  EXERCISE_VIDEO_REGISTRY,
  ExerciseVideoConfig,
  getExerciseVideoConfig
} from '../data/exerciseVideos';
import { ExerciseDemoVideo } from './ExerciseDemoVideo';
import {
  isExerciseAITracked,
  getExerciseAICompatibility,
  getExerciseEquipmentList,
  getExerciseTrainingGroup,
  parseExerciseInstructions,
} from '../data/aiExerciseCompatibility';
import {
  initialisePoseLandmarker,
  detectPose,
  closePoseLandmarker,
  PoseEngineStatus,
  PoseDetectionState,
  INITIAL_POSE_STATE,
} from '../lib/poseDetectionService';
import { drawPoseSkeleton, clearOverlay } from '../lib/skeletonRenderer';
import {
  analyzeBiomechanics,
  BiomechanicsAngleSmoother,
  BiomechanicsFrameResult,
  normalizeExerciseSlug,
} from '../lib/biomechanicsService';
import {
  ExerciseRepCounter,
  RepCounterState,
  MovementPhase,
} from '../lib/repCountingService';
import {
  YogaPoseTracker,
  YogaPoseEvaluation,
  isYogaPoseSlug,
} from '../lib/yogaPoseTrackingService';
import {
  analyzeExerciseForm,
  FormIssuePersistenceTracker,
  FormAnalysisResult,
  FormStatus,
  FormIssue,
} from '../lib/formAnalysisService';
import { VoiceCoachService } from '../lib/voiceCoachService';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

interface AITrainingStudioProps {
  availableExercises?: Exercise[];
  initialExerciseSlug?: string;
  onWorkoutCompleted?: (completedSession: WorkoutSession) => void;
}

type CameraState = 'idle' | 'requesting' | 'active' | 'error';

export const AITrainingStudio: React.FC<AITrainingStudioProps> = ({
  availableExercises = [],
  initialExerciseSlug = 'squats',
  onWorkoutCompleted,
}) => {
  // ── Exercise selection ──────────────────────────────────────────────
  const [selectedSlug, setSelectedSlug] = useState<string>(initialExerciseSlug);

  // ── Camera stream state ─────────────────────────────────────────────
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [streamResolution, setStreamResolution] = useState<{ width: number; height: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // ── Pose detection state ────────────────────────────────────────────
  const [poseState, setPoseState] = useState<PoseDetectionState>(INITIAL_POSE_STATE);
  const rafIdRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const fpsFrameTimesRef = useRef<number[]>([]);

  // ── Phase 4.3: Real-Time Biomechanics State & Smoother ──────────────
  const [biomechanics, setBiomechanics] = useState<BiomechanicsFrameResult | null>(null);
  const [telemetryViewMode, setTelemetryViewMode] = useState<'exercise' | 'all'>('exercise');

  const selectedSlugRef = useRef<string>(selectedSlug);
  selectedSlugRef.current = selectedSlug;
  const smootherRef = useRef<BiomechanicsAngleSmoother>(new BiomechanicsAngleSmoother(0.35));
  const lastTelemetryDispatchRef = useRef<number>(0);
  const noPersonFramesRef = useRef<number>(0);

  // ── Phase 4.4: Automatic Repetition Counter Engine ──────────────────
  const repCounterRef = useRef<ExerciseRepCounter>(new ExerciseRepCounter(selectedSlug));
  const [repState, setRepState] = useState<RepCounterState>(() => repCounterRef.current.getState());

  // ── AI Yoga Studio: Static-Pose Hold & Alignment Tracker ────────────
  const yogaTrackerRef = useRef<YogaPoseTracker>(new YogaPoseTracker(selectedSlug));
  const [yogaState, setYogaState] = useState<YogaPoseEvaluation>(() => yogaTrackerRef.current.getState());

  // ── Phase 4.5: Real-Time Form Analysis & Voice Coach ────────────────
  const formTrackerRef = useRef<FormIssuePersistenceTracker>(new FormIssuePersistenceTracker(3));
  const voiceCoachRef = useRef<VoiceCoachService>(new VoiceCoachService());
  const [voiceCoachEnabled, setVoiceCoachEnabled] = useState<boolean>(true);
  const [formAnalysis, setFormAnalysis] = useState<FormAnalysisResult | null>(null);

  const toggleVoiceCoach = () => {
    const nextState = !voiceCoachEnabled;
    setVoiceCoachEnabled(nextState);
    voiceCoachRef.current.setEnabled(nextState);
  };

  const handleResetReps = () => {
    repCounterRef.current.reset();
    yogaTrackerRef.current.reset();
    setRepState(repCounterRef.current.getState());
    setYogaState(yogaTrackerRef.current.getState());
  };

  const handleToggleYogaPause = () => {
    if (yogaTrackerRef.current.getState().isHoldPausedByUser) {
      yogaTrackerRef.current.resumeHold();
    } else {
      yogaTrackerRef.current.pauseHold();
    }
    setYogaState(yogaTrackerRef.current.getState());
  };

  // ── Exercise catalog & filters (70-exercise support) ────────────────
  const [fetchedExercises, setFetchedExercises] = useState<Exercise[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogCategory, setCatalogCategory] = useState<string>('All');
  const [catalogMuscle, setCatalogMuscle] = useState<string>('all');
  const [catalogDifficulty, setCatalogDifficulty] = useState<string>('all');
  const [catalogAiFilter, setCatalogAiFilter] = useState<'all' | 'supported' | 'coming_soon'>('all');
  const [showCatalogBrowser, setShowCatalogBrowser] = useState<boolean>(false);

  const loadCatalogFromSupabase = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    const { data, error } = await workoutService.getExercises();
    if (error) {
      setCatalogError(error);
    } else {
      setFetchedExercises(data || []);
    }
    setLoadingCatalog(false);
  }, []);

  useEffect(() => {
    if (availableExercises.length > 0) return;
    loadCatalogFromSupabase();
  }, [availableExercises.length, loadCatalogFromSupabase]);

  const catalogExercises = useMemo(
    () => (availableExercises.length > 0 ? availableExercises : fetchedExercises),
    [availableExercises, fetchedExercises]
  );

  const catalogMuscles = useMemo(() => {
    const set = new Set<string>();
    for (const ex of catalogExercises) {
      if (ex.primary_muscle_group) set.add(ex.primary_muscle_group);
    }
    return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [catalogExercises]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalogExercises.filter((ex) => {
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.primary_muscle_group.toLowerCase().includes(q);
      const matchesCategory =
        catalogCategory === 'All' ||
        getExerciseTrainingGroup(ex).toLowerCase() === catalogCategory.toLowerCase();
      const matchesMuscle =
        catalogMuscle === 'all' || ex.primary_muscle_group === catalogMuscle;
      const matchesDifficulty =
        catalogDifficulty === 'all' || ex.difficulty_level === catalogDifficulty;
      const isSupported = isExerciseAITracked(ex.slug);
      const matchesAi =
        catalogAiFilter === 'all' ||
        (catalogAiFilter === 'supported' && isSupported) ||
        (catalogAiFilter === 'coming_soon' && !isSupported);
      return matchesSearch && matchesCategory && matchesMuscle && matchesDifficulty && matchesAi;
    });
  }, [catalogExercises, catalogSearch, catalogCategory, catalogMuscle, catalogDifficulty, catalogAiFilter]);

  const supportedExercises = useMemo(
    () => filteredCatalog.filter((ex) => isExerciseAITracked(ex.slug)),
    [filteredCatalog]
  );
  const comingSoonExercises = useMemo(
    () => filteredCatalog.filter((ex) => !isExerciseAITracked(ex.slug)),
    [filteredCatalog]
  );

  // ── Exercise config lookup ──────────────────────────────────────────
  const selectedExerciseRecord = useMemo(
    () => catalogExercises.find((e) => e.slug === selectedSlug || e.id === selectedSlug) ?? null,
    [catalogExercises, selectedSlug]
  );
  const resolvedSlug = selectedExerciseRecord?.slug ?? selectedSlug;
  const resolvedSlugRef = useRef<string>(resolvedSlug);
  resolvedSlugRef.current = resolvedSlug;

  // Reset angle smoothing memory, rep counter, yoga tracker & form tracker whenever target exercise changes
  useEffect(() => {
    smootherRef.current.reset();
    repCounterRef.current.setExercise(resolvedSlug);
    yogaTrackerRef.current.setPose(resolvedSlug);
    formTrackerRef.current.reset();
    voiceCoachRef.current.stop();
    setRepState(repCounterRef.current.getState());
    setYogaState(yogaTrackerRef.current.getState());
    setFormAnalysis(null);
  }, [resolvedSlug]);
  const aiCompatibility = useMemo(
    () => getExerciseAICompatibility(resolvedSlug),
    [resolvedSlug]
  );
  const isAISupported = aiCompatibility.status === 'supported';
  const currentVideoConfig: ExerciseVideoConfig | null = getExerciseVideoConfig(selectedSlug, catalogExercises);
  const exerciseName = currentVideoConfig?.name || selectedExerciseRecord?.name || 'Exercise Demonstration';

  // ── Phase 4.6: Supabase Workout Integration State ───────────────────
  const { user } = useAuth();
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [sessionDurationSec, setSessionDurationSec] = useState<number>(0);
  const [sessionLogs, setSessionLogs] = useState<WorkoutLog[]>([]);
  const [isStartingSession, setIsStartingSession] = useState<boolean>(false);
  const [isLoggingSet, setIsLoggingSet] = useState<boolean>(false);
  const [isCompletingSession, setIsCompletingSession] = useState<boolean>(false);
  const [weightKgInput, setWeightKgInput] = useState<number>(0);
  const [feedbackToast, setFeedbackToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [completedWorkoutSummary, setCompletedWorkoutSummary] = useState<{
    session: WorkoutSession;
    totalReps: number;
    avgScore: number | null;
    calories: number;
  } | null>(null);

  // Active workout duration ticker
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (activeSession && sessionStartTime) {
      interval = setInterval(() => {
        setSessionDurationSec(Math.floor((Date.now() - sessionStartTime) / 1000));
      }, 1000);
    } else {
      setSessionDurationSec(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeSession, sessionStartTime]);

  // Toast auto-dismissal
  useEffect(() => {
    if (feedbackToast) {
      const timer = setTimeout(() => {
        setFeedbackToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [feedbackToast]);

  const formatDuration = (totalSeconds: number): string => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartWorkoutSession = async () => {
    if (!user) {
      setFeedbackToast({ message: 'Please log in to record a workout session.', type: 'error' });
      return;
    }
    setIsStartingSession(true);
    setFeedbackToast(null);
    setCompletedWorkoutSummary(null);

    const title = `${exerciseName} AI ${selectedExerciseRecord?.category === 'yoga' ? 'Yoga Session' : 'Workout'}`;
    const res = await workoutService.startWorkoutSession({
      userId: user.id,
      title,
      category: selectedExerciseRecord?.category ?? 'strength',
    });
    setIsStartingSession(false);

    if (res.error || !res.data) {
      setFeedbackToast({ message: res.error || 'Failed to start workout session.', type: 'error' });
      return;
    }

    setActiveSession(res.data);
    setSessionStartTime(Date.now());
    setSessionLogs([]);
    setFeedbackToast({
      message: 'Active session initialized! Logged sets will now sync to Supabase.',
      type: 'success',
    });
  };

  const handleCompleteSet = async () => {
    if (isLoggingSet || isCompletingSession) return;
    if (!user) {
      setFeedbackToast({ message: 'Please log in to record sets in Supabase.', type: 'error' });
      return;
    }

    const isPlank = normalizeExerciseSlug(resolvedSlug) === 'plank';
    const isYoga = isYogaPoseSlug(resolvedSlug);
    const isTimedHold = isPlank || isYoga;
    const activeHoldMs = isYoga ? yogaState.validHoldDurationMs : repState.holdDurationMs;

    if (!isTimedHold && repState.count <= 0) {
      setFeedbackToast({ message: 'Perform at least 1 repetition before logging a set.', type: 'error' });
      return;
    }

    if (isTimedHold && activeHoldMs < 1000) {
      setFeedbackToast({
        message: isYoga
          ? 'Hold the yoga pose in valid alignment for at least 1 second before logging.'
          : 'Hold the plank for at least 1 second before logging a set.',
        type: 'error',
      });
      return;
    }

    const matchedExercise = selectedExerciseRecord ?? catalogExercises.find(
      (e) => e.slug === selectedSlug || e.id === selectedSlug || e.slug === normalizeExerciseSlug(resolvedSlug)
    );
    const exerciseId = matchedExercise?.id;
    if (!isValidUuid(exerciseId)) {
      setFeedbackToast({
        message: isYoga
          ? 'Run the yoga exercises seed SQL in Supabase first so yoga poses have database UUIDs for workout_logs.'
          : 'Exercise not found in database catalog.',
        type: 'error',
      });
      return;
    }

    setIsLoggingSet(true);
    setFeedbackToast(null);

    let session = activeSession;
    if (!session) {
      const startRes = await workoutService.startWorkoutSession({
        userId: user.id,
        title: `${exerciseName} AI ${isYoga ? 'Yoga Session' : 'Workout'}`,
        category: matchedExercise?.category || (isYoga ? 'yoga' : 'strength'),
      });
      if (startRes.error || !startRes.data) {
        setIsLoggingSet(false);
        setFeedbackToast({ message: startRes.error || 'Failed to initialize session.', type: 'error' });
        return;
      }
      session = startRes.data;
      setActiveSession(session);
      setSessionStartTime(Date.now());
    }

    const currentSetNumber = sessionLogs.length + 1;
    const currentReps = isTimedHold ? 0 : Math.max(0, Math.round(repState.count));
    const holdDurationSeconds = isTimedHold ? Math.max(1, Math.round(activeHoldMs / 1000)) : undefined;
    const rawForm = isYoga ? yogaState.formScore : formAnalysis?.formScore;
    const currentFormScore =
      typeof rawForm === 'number' && !Number.isNaN(rawForm)
        ? Math.min(100, Math.max(0, Math.round(rawForm)))
        : null;
    const safeWeightKg = Math.max(0, Number(weightKgInput) || 0);

    const formFeedbackSummary = {
      status: formAnalysis?.status ?? 'GOOD',
      formScore: currentFormScore,
      tracking_mode: isYoga ? 'yoga_hold' : isPlank ? 'timed_hold' : 'rep_based',
      ...(holdDurationSeconds !== undefined ? { hold_duration_seconds: holdDurationSeconds } : {}),
      ...(isYoga ? {
        total_elapsed_seconds: Math.round(yogaState.totalElapsedMs / 1000),
        confidence_score: yogaState.confidenceScore,
      } : {}),
      issues: formAnalysis?.issues?.map(i => ({
        id: i.id,
        name: i.name,
        severity: i.severity,
        instruction: i.instruction,
      })) ?? [],
      corrections: formAnalysis?.issues?.map(i => i.instruction) ?? [],
      primaryInstruction: formAnalysis?.primaryInstruction ?? null,
      repsLogged: currentReps,
      weightKg: safeWeightKg,
      loggedAt: new Date().toISOString(),
    };

    const logRes = await workoutService.logWorkoutSet({
      sessionId: session.id,
      userId: user.id,
      exerciseId,
      setNumber: currentSetNumber,
      repsCompleted: currentReps,
      weightKg: safeWeightKg,
      formScore: currentFormScore,
      formFeedbackSummary,
    });

    setIsLoggingSet(false);

    if (logRes.error || !logRes.data) {
      setFeedbackToast({ message: logRes.error || 'Failed to log set.', type: 'error' });
      return;
    }

    setSessionLogs(prev => [...prev, logRes.data!]);
    handleResetReps();

    setFeedbackToast({
      message: isTimedHold
        ? `Set #${currentSetNumber} logged! (${holdDurationSeconds}s hold${currentFormScore !== null ? ` · ${currentFormScore}% form` : ''})`
        : `Set #${currentSetNumber} logged! (${currentReps} reps${currentFormScore !== null ? ` · ${currentFormScore}% form` : ''})`,
      type: 'success',
    });
  };

  const handleFinishWorkout = async () => {
    if (isCompletingSession || isLoggingSet) return;
    if (!activeSession || !user) {
      setFeedbackToast({ message: 'No active workout session to finish.', type: 'error' });
      return;
    }

    setIsCompletingSession(true);
    setFeedbackToast(null);

    let finalLogs = [...sessionLogs];

    const isPlank = normalizeExerciseSlug(resolvedSlug) === 'plank';
    const isYoga = isYogaPoseSlug(resolvedSlug);
    const isTimedHold = isPlank || isYoga;
    const activeHoldMs = isYoga ? yogaState.validHoldDurationMs : repState.holdDurationMs;
    const hasPendingSet = isTimedHold ? activeHoldMs >= 1000 : repState.count > 0;

    // If user performed reps (or held a plank/yoga pose) and clicked Finish Workout directly without clicking Log Set first,
    // persist that pending set into workout_logs before completing the session.
    if (hasPendingSet) {
      const matchedExercise = selectedExerciseRecord ?? catalogExercises.find(
        (e) => e.slug === selectedSlug || e.id === selectedSlug || e.slug === normalizeExerciseSlug(resolvedSlug)
      );
      if (matchedExercise && isValidUuid(matchedExercise.id)) {
        const pendingSetNumber = finalLogs.length + 1;
        const pendingReps = isTimedHold ? 0 : Math.max(0, Math.round(repState.count));
        const pendingHoldSeconds = isTimedHold ? Math.max(1, Math.round(activeHoldMs / 1000)) : undefined;
        const rawForm = isYoga ? yogaState.formScore : formAnalysis?.formScore;
        const pendingFormScore =
          typeof rawForm === 'number' && !Number.isNaN(rawForm)
            ? Math.min(100, Math.max(0, Math.round(rawForm)))
            : null;
        const safeWeightKg = Math.max(0, Number(weightKgInput) || 0);

        const pendingLogRes = await workoutService.logWorkoutSet({
          sessionId: activeSession.id,
          userId: user.id,
          exerciseId: matchedExercise.id,
          setNumber: pendingSetNumber,
          repsCompleted: pendingReps,
          weightKg: safeWeightKg,
          formScore: pendingFormScore,
          formFeedbackSummary: {
            status: formAnalysis?.status ?? 'GOOD',
            formScore: pendingFormScore,
            tracking_mode: isYoga ? 'yoga_hold' : isPlank ? 'timed_hold' : 'rep_based',
            ...(pendingHoldSeconds !== undefined ? { hold_duration_seconds: pendingHoldSeconds } : {}),
            ...(isYoga ? {
              total_elapsed_seconds: Math.round(yogaState.totalElapsedMs / 1000),
              confidence_score: yogaState.confidenceScore,
            } : {}),
            issues: formAnalysis?.issues?.map(i => ({
              id: i.id,
              name: i.name,
              severity: i.severity,
              instruction: i.instruction,
            })) ?? [],
            corrections: formAnalysis?.issues?.map(i => i.instruction) ?? [],
            primaryInstruction: formAnalysis?.primaryInstruction ?? null,
            repsLogged: pendingReps,
            weightKg: safeWeightKg,
            loggedAt: new Date().toISOString(),
          },
        });

        if (pendingLogRes.error || !pendingLogRes.data) {
          setIsCompletingSession(false);
          setFeedbackToast({
            message: pendingLogRes.error || 'Failed to save your final set before finishing workout.',
            type: 'error',
          });
          return;
        }

        finalLogs = [...finalLogs, pendingLogRes.data];
        setSessionLogs(finalLogs);
        handleResetReps();
      }
    }

    const durationSeconds = Math.max(1, Math.floor((Date.now() - (sessionStartTime || Date.now())) / 1000));
    const caloriesBurnedEst = Math.max(1, Math.round((durationSeconds / 60) * 8));

    const res = await workoutService.completeWorkoutSession({
      sessionId: activeSession.id,
      userId: user.id,
      durationSeconds,
      caloriesBurnedEst,
    });

    setIsCompletingSession(false);

    if (res.error || !res.data) {
      setFeedbackToast({ message: res.error || 'Failed to complete session.', type: 'error' });
      return;
    }

    const completedSession = res.data;
    const totalReps = finalLogs.reduce((acc, log) => acc + log.reps_completed, 0);

    setCompletedWorkoutSummary({
      session: completedSession,
      totalReps,
      avgScore: completedSession.average_form_score,
      calories: completedSession.calories_burned_est || caloriesBurnedEst,
    });

    setActiveSession(null);
    setSessionStartTime(null);
    setSessionLogs([]);

    setFeedbackToast({
      message: `Workout complete! ${totalReps} total reps recorded.`,
      type: 'success',
    });

    if (onWorkoutCompleted) {
      onWorkoutCompleted(completedSession);
    }
  };

  // ── Stop camera ─────────────────────────────────────────────────────
  const stopDetectionLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    stopDetectionLoop();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    // Clear canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) clearOverlay(ctx, canvas.width, canvas.height);
    }

    setCameraState('idle');
    setStreamResolution(null);
    setPoseState(INITIAL_POSE_STATE);
    setBiomechanics(null);
    smootherRef.current.reset();
    repCounterRef.current.reset();
    yogaTrackerRef.current.reset();
    formTrackerRef.current.reset();
    voiceCoachRef.current.stop();
    setFormAnalysis(null);
    setRepState(repCounterRef.current.getState());
    setYogaState(yogaTrackerRef.current.getState());
    lastVideoTimeRef.current = -1;
    fpsFrameTimesRef.current = [];
    noPersonFramesRef.current = 0;
  }, [stopDetectionLoop]);

  const handleSelectExercise = useCallback((nextSlug: string) => {
    setSelectedSlug(nextSlug);
    if (!isExerciseAITracked(nextSlug) && cameraState !== 'idle') {
      stopCameraStream();
    }
  }, [cameraState, stopCameraStream]);

  // ── Unmount cleanup ─────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      stopDetectionLoop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      closePoseLandmarker();
      voiceCoachRef.current.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Detection loop (rAF) ────────────────────────────────────────────
  const startDetectionLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      // Guard: stop if camera is no longer active
      if (!streamRef.current || !videoRef.current || videoRef.current.readyState < 2) {
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      const currentTime = videoRef.current.currentTime;

      // Only process a new frame (avoid duplicate inference on the same frame)
      if (currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = currentTime;

        // Sync canvas dimensions with the actual video feed
        if (canvas.width !== videoRef.current.videoWidth || canvas.height !== videoRef.current.videoHeight) {
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
        }

        const timestampMs = performance.now();
        const result = detectPose(videoRef.current, timestampMs);

        // FPS calculation
        const now = performance.now();
        fpsFrameTimesRef.current.push(now);
        // Keep only the last 30 frame timestamps
        if (fpsFrameTimesRef.current.length > 30) {
          fpsFrameTimesRef.current = fpsFrameTimesRef.current.slice(-30);
        }
        let fps = 0;
        if (fpsFrameTimesRef.current.length >= 2) {
          const elapsed = fpsFrameTimesRef.current[fpsFrameTimesRef.current.length - 1] - fpsFrameTimesRef.current[0];
          fps = elapsed > 0 ? Math.round(((fpsFrameTimesRef.current.length - 1) / elapsed) * 1000) : 0;
        }

        if (result && result.landmarks && result.landmarks.length > 0 && result.landmarks[0].length > 0) {
          noPersonFramesRef.current = 0;
          const landmarks = result.landmarks[0];
          const worldLandmarks = result.worldLandmarks?.[0] ?? null;

          // Average visibility as a confidence proxy
          const avgVis = landmarks.reduce((acc, lm) => acc + (lm.visibility ?? 0), 0) / landmarks.length;

          // Phase 4.3: Real-time biomechanics calculation
          const activeSlug = resolvedSlugRef.current;
          const bioResult = analyzeBiomechanics(landmarks, activeSlug, smootherRef.current);

          const isYoga = isYogaPoseSlug(activeSlug);
          let repSnapshot = repCounterRef.current.getState();
          let yogaSnapshot = yogaTrackerRef.current.getState();
          let formResult: FormAnalysisResult;

          if (isYoga) {
            yogaSnapshot = yogaTrackerRef.current.update(landmarks, bioResult, now);
            formResult = yogaTrackerRef.current.toFormAnalysisResult();
          } else {
            repSnapshot = repCounterRef.current.update(bioResult);
            formResult = analyzeExerciseForm(
              landmarks,
              bioResult,
              activeSlug,
              formTrackerRef.current
            );
          }

          // Real-time segment-level Red / Green / Yellow skeleton rendering
          drawPoseSkeleton(ctx, landmarks, canvas.width, canvas.height, {
            formAnalysis: formResult,
            biomechanics: bioResult,
          });

          // If there is an active technique deviation, speak the corrective coaching prompt
          if (formResult.status === 'NEEDS_CORRECTION' && formResult.primaryInstruction) {
            const hasSevere = formResult.issues.some(i => i.severity === 'high');
            voiceCoachRef.current.speakCorrection(
              formResult.primaryInstruction,
              hasSevere,
              isYoga ? 6500 : undefined
            );
          }

          // Throttle React state dispatch (~20-25 FPS / 45ms) to guarantee high-performance canvas loops
          if (now - lastTelemetryDispatchRef.current >= 45) {
            lastTelemetryDispatchRef.current = now;
            setBiomechanics(bioResult);
            if (isYoga) {
              setYogaState(yogaSnapshot);
            } else {
              setRepState(repSnapshot);
            }
            setFormAnalysis(formResult);
            setPoseState({
              status: 'pose-detected',
              landmarks,
              worldLandmarks: worldLandmarks as any,
              landmarkCount: landmarks.length,
              confidence: Math.round(avgVis * 100),
              fps,
              errorMessage: null,
            });
          }
        } else {
          noPersonFramesRef.current += 1;
          clearOverlay(ctx, canvas.width, canvas.height);

          // Preserve smoother/form tracker across brief 1-9 frame flickers; reset on sustained loss
          if (noPersonFramesRef.current >= 10) {
            smootherRef.current.reset();
            formTrackerRef.current.reset();
          }

          const activeSlug = resolvedSlugRef.current;
          const isYoga = isYogaPoseSlug(activeSlug);
          const repSnapshot = isYoga ? repCounterRef.current.getState() : repCounterRef.current.update(null);
          const yogaSnapshot = isYoga ? yogaTrackerRef.current.update(null, null, now) : yogaTrackerRef.current.getState();
          const formResult = isYoga
            ? yogaTrackerRef.current.toFormAnalysisResult()
            : analyzeExerciseForm(null, null, activeSlug);

          const dispatchInterval = noPersonFramesRef.current === 1 ? 0 : 250;
          if (now - lastTelemetryDispatchRef.current >= dispatchInterval) {
            lastTelemetryDispatchRef.current = now;
            setBiomechanics(null);
            if (isYoga) {
              setYogaState(yogaSnapshot);
            } else {
              setRepState(repSnapshot);
            }
            setFormAnalysis(formResult);
            setPoseState(prev => ({
              ...prev,
              status: 'no-person',
              landmarks: null,
              worldLandmarks: null,
              landmarkCount: 0,
              confidence: 0,
              fps,
            }));
          }
        }
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    setPoseState(prev => ({ ...prev, status: 'detecting' }));
    rafIdRef.current = requestAnimationFrame(tick);
  }, []);

  // ── Start camera + model ────────────────────────────────────────────
  const handleStartCamera = async () => {
    if (!isExerciseAITracked(resolvedSlug)) {
      setFeedbackToast({
        message: `AI tracking is not yet implemented for ${exerciseName}. Select an AI-tracked exercise (Squats, Push-ups, Bicep Curls, Lunges, Shoulder Press, Lateral Raises, Jumping Jacks, or Plank) to use live camera tracking.`,
        type: 'info',
      });
      return;
    }
    stopCameraStream();
    setCameraState('requesting');
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setCameraError('Camera access is not supported by your browser or environment.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play().catch(e => console.warn('Auto-play error:', e));
            setStreamResolution({
              width: videoRef.current.videoWidth,
              height: videoRef.current.videoHeight,
            });
          }
          setCameraState('active');

          // Initialise MediaPipe model (once) then start detection
          initialisePoseLandmarker((status, errorMsg) => {
            setPoseState(prev => ({
              ...prev,
              status,
              errorMessage: errorMsg ?? prev.errorMessage,
            }));
          })
            .then(() => {
              startDetectionLoop();
            })
            .catch(err => {
              console.error('[AITrainingStudio] Model init failed:', err);
              setPoseState(prev => ({
                ...prev,
                status: 'error',
                errorMessage: err instanceof Error ? err.message : 'Failed to load pose model.',
              }));
            });
        };
      } else {
        setCameraState('active');
      }
    } catch (err: unknown) {
      setCameraState('error');
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setCameraError('Camera access was denied. Please allow camera permissions in your browser address bar to use live posture analysis.');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setCameraError('No camera device was detected on your device.');
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          setCameraError('Camera is already in use by another application.');
        } else {
          setCameraError(err.message || 'Failed to access camera.');
        }
      } else {
        setCameraError('An unexpected error occurred while requesting camera access.');
      }
    }
  };

  const handleStopCamera = () => {
    stopCameraStream();
  };

  // ── Status helpers ──────────────────────────────────────────────────
  const poseStatusLabel = (): string => {
    switch (poseState.status) {
      case 'idle': return 'Not Initialized';
      case 'loading-model': return 'Loading Model…';
      case 'camera-ready': return 'Camera Ready';
      case 'detecting': return 'Starting Detection…';
      case 'pose-detected': return 'Pose Detected';
      case 'no-person': return 'No Person Detected';
      case 'error': return 'Error';
      default: return 'Unknown';
    }
  };

  const poseStatusColor = (): string => {
    switch (poseState.status) {
      case 'pose-detected': return 'bg-[#d4ff00]';
      case 'detecting':
      case 'loading-model': return 'bg-amber-400 animate-pulse';
      case 'no-person': return 'bg-orange-400';
      case 'error': return 'bg-red-400';
      default: return 'bg-zinc-600';
    }
  };

  const overlayWatermarkText = (): string => {
    switch (poseState.status) {
      case 'loading-model': return 'LOADING AI MODEL…';
      case 'camera-ready':
      case 'detecting': return 'STARTING DETECTION…';
      case 'pose-detected': {
        const norm = normalizeExerciseSlug(selectedSlug);
        let jointTag = '';
        if ((norm === 'squats' || norm === 'lunges') && biomechanics?.smoothed.leftKnee !== null && biomechanics?.smoothed.leftKnee !== undefined) {
          jointTag = ` · KNEE: ${biomechanics.smoothed.leftKnee}°`;
        } else if ((norm === 'pushups' || norm === 'shoulder_press') && biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined) {
          jointTag = ` · ELBOW: ${biomechanics.smoothed.leftElbow}°`;
        } else if (norm === 'bicep_curls' && biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined) {
          jointTag = ` · CURL: ${biomechanics.smoothed.leftElbow}°`;
        } else if ((norm === 'lateral_raises' || norm === 'jumping_jacks') && biomechanics?.smoothed.leftShoulder !== null && biomechanics?.smoothed.leftShoulder !== undefined) {
          jointTag = ` · SHOULDER: ${biomechanics.smoothed.leftShoulder}°`;
        } else if (norm === 'plank' && biomechanics?.smoothed.bodyAlignment !== null && biomechanics?.smoothed.bodyAlignment !== undefined) {
          jointTag = ` · ALIGN: ${biomechanics.smoothed.bodyAlignment}°`;
        }
        const scoreTag = formAnalysis?.formScore !== null && formAnalysis?.formScore !== undefined ? ` · FORM: ${formAnalysis.formScore}` : '';
        if (isYogaPoseSlug(resolvedSlug)) {
          const holdSecs = Math.floor(yogaState.validHoldDurationMs / 1000);
          return `YOGA HOLD: ${holdSecs}s · ${yogaState.state} · CONF: ${yogaState.confidenceScore}%${scoreTag} · ${poseState.fps} FPS`;
        }
        if (norm === 'plank') {
          const holdSecs = Math.floor(repState.holdDurationMs / 1000);
          return `HOLD: ${holdSecs}s · ${repState.currentPhase}${jointTag}${scoreTag} · ${poseState.fps} FPS`;
        }
        return `REPS: ${repState.count} · ${repState.currentPhase} (${repState.progressPercent}%)${jointTag}${scoreTag} · ${poseState.fps} FPS`;
      }
      case 'no-person': return 'NO PERSON DETECTED';
      case 'error': return 'DETECTION ERROR';
      default: return 'POSE DETECTION: NOT INITIALIZED';
    }
  };

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="space-y-8 w-full">
      {/* Studio Top Control Bar */}
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/40 to-transparent" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d4ff00] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#d4ff00]" />
              </span>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#d4ff00] font-semibold">
                Phase 4.5 · AI Form Correction & Coach
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white font-display mt-1">
              Side-by-Side Biomechanics Studio
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
              Match your posture against verified professional demonstrations. MediaPipe tracks 33 body points, calculates live joint angles, counts repetitions, and provides real-time AI technique corrections and voice coaching.
            </p>
          </div>

          {/* Exercise Selector & Catalog Filters (70-Exercise Support) */}
          <div className="flex flex-col gap-2.5 w-full lg:w-auto lg:min-w-[460px]">
            {/* Loading / Error states for catalog */}
            {loadingCatalog && (
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-zinc-400 font-mono flex items-center gap-2">
                <div className="w-3.5 h-3.5 border-2 border-[#d4ff00] border-t-transparent rounded-full animate-spin" />
                <span>Loading exercises from Supabase…</span>
              </div>
            )}

            {catalogError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-2">
                <span>{catalogError}</span>
                <button
                  type="button"
                  onClick={loadCatalogFromSupabase}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Filters Grid: Search, Category, Muscle Group, Difficulty, AI Availability */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search exercise or muscle..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00]"
                />
              </div>
              <select
                aria-label="Filter studio exercises by category"
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] text-zinc-200 focus:outline-none focus:border-[#d4ff00] cursor-pointer"
              >
                {['All', 'Chest', 'Back', 'Shoulders', 'Legs', 'Glutes', 'Biceps', 'Triceps', 'Core', 'Cardio', 'Full Body'].map((cat) => (
                  <option key={cat} value={cat} className="bg-[#0e0e12] text-white">
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter studio exercises by primary muscle group"
                value={catalogMuscle}
                onChange={(e) => setCatalogMuscle(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] text-zinc-200 focus:outline-none focus:border-[#d4ff00] cursor-pointer"
              >
                {catalogMuscles.map((muscle) => (
                  <option key={muscle} value={muscle} className="bg-[#0e0e12] text-white">
                    {muscle === 'all' ? 'All Muscles' : muscle}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter studio exercises by difficulty"
                value={catalogDifficulty}
                onChange={(e) => setCatalogDifficulty(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] text-zinc-200 focus:outline-none focus:border-[#d4ff00] capitalize cursor-pointer"
              >
                {['all', 'beginner', 'intermediate', 'advanced'].map((d) => (
                  <option key={d} value={d} className="bg-[#0e0e12] text-white">
                    {d === 'all' ? 'All Levels' : d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter studio exercises by AI tracking availability"
                value={catalogAiFilter}
                onChange={(e) => setCatalogAiFilter(e.target.value as 'all' | 'supported' | 'coming_soon')}
                className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px] text-zinc-200 focus:outline-none focus:border-[#d4ff00] cursor-pointer"
              >
                <option value="all" className="bg-[#0e0e12] text-white">All AI Status</option>
                <option value="supported" className="bg-[#0e0e12] text-white">AI Tracking Available</option>
                <option value="coming_soon" className="bg-[#0e0e12] text-white">AI Tracking Coming Soon</option>
              </select>
              <button
                type="button"
                onClick={() => setShowCatalogBrowser((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  showCatalogBrowser
                    ? 'bg-[#d4ff00] text-black border-[#d4ff00]'
                    : 'bg-white/[0.04] text-zinc-200 border-white/10 hover:border-[#d4ff00]/50'
                }`}
              >
                {showCatalogBrowser ? 'Hide Catalog List' : `Browse All (${filteredCatalog.length})`}
              </button>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="exercise-selector" className="text-[10px] uppercase font-mono tracking-wider text-zinc-400 flex items-center gap-1">
                  <Target className="w-3 h-3 text-[#d4ff00]" />
                  Target Exercise ({filteredCatalog.length} / {catalogExercises.length})
                </label>
                {isAISupported ? (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30">
                    AI Tracking Available
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                    AI Tracking Coming Soon
                  </span>
                )}
              </div>
              <div className="relative">
                <select
                  id="exercise-selector"
                  value={selectedSlug}
                  onChange={(e) => handleSelectExercise(e.target.value)}
                  disabled={loadingCatalog || catalogExercises.length === 0}
                  className="w-full appearance-none pl-3.5 pr-10 py-2.5 rounded-xl bg-white/[0.04] border border-white/15 text-white text-xs font-semibold focus:outline-none focus:border-[#d4ff00] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {filteredCatalog.length > 0 ? (
                    <>
                      {supportedExercises.length > 0 && (
                        <optgroup label={`AI Tracking Available (${supportedExercises.length})`} className="bg-[#0e0e12] text-[#d4ff00]">
                          {supportedExercises.map((ex) => {
                            const eq = getExerciseEquipmentList(ex).join(', ') || 'bodyweight';
                            return (
                              <option key={ex.id} value={ex.slug} className="bg-[#0e0e12] text-white">
                                ✓ {ex.name} · {ex.primary_muscle_group} · {ex.difficulty_level || 'general'} · {eq}
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                      {comingSoonExercises.length > 0 && (
                        <optgroup label={`AI Tracking Coming Soon (${comingSoonExercises.length})`} className="bg-[#0e0e12] text-zinc-400">
                          {comingSoonExercises.map((ex) => {
                            const eq = getExerciseEquipmentList(ex).join(', ') || 'bodyweight';
                            return (
                              <option key={ex.id} value={ex.slug} className="bg-[#0e0e12] text-zinc-300">
                                {ex.name} · {ex.primary_muscle_group} · {getExerciseTrainingGroup(ex)} · {ex.difficulty_level || 'general'} · {eq}
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                    </>
                  ) : catalogExercises.length > 0 ? (
                    <option value={selectedSlug} className="bg-[#0e0e12] text-zinc-400">
                      No matching exercises — adjust filters
                    </option>
                  ) : (
                    <option value="" className="bg-[#0e0e12] text-zinc-400">
                      {loadingCatalog ? 'Loading exercises…' : 'No exercises available in database'}
                    </option>
                  )}
                </select>
                <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Selected Exercise Details Strip */}
              {selectedExerciseRecord && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-zinc-400">
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-zinc-200">
                    {selectedExerciseRecord.primary_muscle_group}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 capitalize">
                    {getExerciseTrainingGroup(selectedExerciseRecord)} · {selectedExerciseRecord.category}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 capitalize">
                    {selectedExerciseRecord.difficulty_level || 'general'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 capitalize">
                    {(getExerciseEquipmentList(selectedExerciseRecord).join(', ') || 'bodyweight').replace(/_/g, ' ')}
                  </span>
                </div>
              )}

              {import.meta.env.DEV && (
                <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[10px] font-mono text-sky-300 flex flex-wrap gap-x-3 gap-y-1">
                  <span>selected: <strong>{selectedSlug}</strong></span>
                  <span>resolved: <strong>{resolvedSlug}</strong></span>
                  <span>norm: <strong>{normalizeExerciseSlug(resolvedSlug)}</strong></span>
                  <span>compat: <strong>{aiCompatibility.status}</strong></span>
                  <span>engine: <strong>{isYogaPoseSlug(resolvedSlug) ? 'YogaPoseTracker' : 'ExerciseRepCounter'}</strong></span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Responsive Studio Catalog Browser */}
        {showCatalogBrowser && (
          <div className="mt-5 pt-5 border-t border-white/10 space-y-4">
            {filteredCatalog.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
                No exercises match your current search and filter criteria.
              </div>
            ) : (
              <>
                {supportedExercises.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#d4ff00] font-bold">
                      AI Tracking Available ({supportedExercises.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {supportedExercises.map((ex) => {
                        const eq = getExerciseEquipmentList(ex).join(', ').replace(/_/g, ' ') || 'bodyweight';
                        const isActive = selectedSlug === ex.slug;
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => {
                              handleSelectExercise(ex.slug);
                              setShowCatalogBrowser(false);
                            }}
                            className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[#d4ff00]/10 border-[#d4ff00]'
                                : 'bg-black/40 border-white/10 hover:border-[#d4ff00]/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">{ex.name}</span>
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#d4ff00]/15 text-[#d4ff00] shrink-0">
                                AI Tracked
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 mt-1 truncate">
                              {ex.primary_muscle_group} · {getExerciseTrainingGroup(ex)} · {ex.difficulty_level || 'general'} · {eq}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {comingSoonExercises.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-bold">
                      AI Tracking Coming Soon ({comingSoonExercises.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                      {comingSoonExercises.map((ex) => {
                        const eq = getExerciseEquipmentList(ex).join(', ').replace(/_/g, ' ') || 'bodyweight';
                        const isActive = selectedSlug === ex.slug;
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => {
                              handleSelectExercise(ex.slug);
                              setShowCatalogBrowser(false);
                            }}
                            className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                              isActive
                                ? 'bg-white/[0.08] border-white/40'
                                : 'bg-black/40 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">{ex.name}</span>
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 shrink-0">
                                Coming Soon
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 mt-1 truncate">
                              {ex.primary_muscle_group} · {getExerciseTrainingGroup(ex)} · {ex.difficulty_level || 'general'} · {eq}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {feedbackToast && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all shadow-xl ${
          feedbackToast.type === 'success'
            ? 'bg-green-500/10 border-green-500/30 text-green-400'
            : feedbackToast.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-400'
              : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
        }`}>
          <div className="flex items-center gap-2.5 text-xs font-mono font-medium">
            {feedbackToast.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-green-400 shrink-0" />
            ) : feedbackToast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-blue-400 shrink-0" />
            )}
            <span>{feedbackToast.message}</span>
          </div>
          <button
            onClick={() => setFeedbackToast(null)}
            className="text-zinc-500 hover:text-white text-xs font-mono ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Completed Workout Summary Celebration Banner */}
      {completedWorkoutSummary && (
        <div className="rounded-3xl border border-[#d4ff00]/40 bg-gradient-to-r from-[#d4ff00]/10 via-black/80 to-[#d4ff00]/5 p-6 backdrop-blur-xl shadow-[0_0_40px_rgba(212,255,0,0.15)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#d4ff00]/20 border border-[#d4ff00]/40 flex items-center justify-center text-[#d4ff00]">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#d4ff00] font-bold">
                Session Saved to Supabase
              </div>
              <h3 className="text-lg font-black text-white font-display">
                {completedWorkoutSummary.session.title} Finished!
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Saved duration: {formatDuration(completedWorkoutSummary.session.duration_seconds)} · Total Reps: {completedWorkoutSummary.totalReps}
                {completedWorkoutSummary.avgScore !== null ? ` · Avg Form: ${completedWorkoutSummary.avgScore}%` : ''}
                {completedWorkoutSummary.calories ? ` · Est. Burn: ~${completedWorkoutSummary.calories} kcal` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCompletedWorkoutSummary(null)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Dismiss
            </button>
            <button
              onClick={handleStartWorkoutSession}
              className="px-4 py-2 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] transition-colors cursor-pointer"
            >
              Start Next Session
            </button>
          </div>
        </div>
      )}

      {/* Session Control Status Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#0e0e12] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl border ${
            activeSession ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-white/[0.04] border-white/10 text-zinc-400'
          }`}>
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white font-display">
                {activeSession ? activeSession.title : 'No Active Database Session'}
              </span>
              {activeSession ? (
                <span className="flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 border border-green-500/30 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping" />
                  SYNCING TO SUPABASE
                </span>
              ) : (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 font-mono">
                  STANDBY
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {activeSession
                ? `Elapsed: ${formatDuration(sessionDurationSec)} · ${sessionLogs.length} sets logged in database · Est. ~${Math.round((sessionDurationSec / 60) * 8)} kcal`
                : 'Click "Start AI Workout Session" or log a set to automatically sync your training history'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!activeSession ? (
            <button
              type="button"
              onClick={handleStartWorkoutSession}
              disabled={isStartingSession}
              className="px-4 py-2 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_15px_rgba(212,255,0,0.2)] disabled:opacity-50 cursor-pointer"
            >
              {isStartingSession ? (
                <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-black" />
              )}
              <span>Start AI Workout Session</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishWorkout}
              disabled={isCompletingSession}
              className="px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500/25 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isCompletingSession ? (
                <div className="w-3.5 h-3.5 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Award className="w-3.5 h-3.5" />
              )}
              <span>Finish Workout</span>
            </button>
          )}
        </div>
      </div>

      {/* DUAL SIDE-BY-SIDE PANELS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

        {/* =========  LEFT PANEL — EXERCISE DEMONSTRATION  ========= */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl flex flex-col h-full">
          {/* Panel Header */}
          <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/10 text-[#d4ff00]">
                <Video className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Exercise Demonstration
                  </h3>
                  {currentVideoConfig?.status === 'verified' && currentVideoConfig.embedUrl ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/20">
                      {currentVideoConfig.isShort ? 'Verified Shorts' : 'Verified Video'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                      Unavailable
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  {currentVideoConfig?.status === 'verified' && currentVideoConfig.creator
                    ? `Creator: ${currentVideoConfig.creator}`
                    : 'Official Form Standard'}
                </p>
              </div>
            </div>

            {currentVideoConfig?.status === 'verified' && currentVideoConfig.creator && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 bg-white/[0.02] border border-white/5 px-2.5 py-1 rounded-lg">
                <ShieldCheck className="w-3.5 h-3.5 text-[#d4ff00]" />
                {currentVideoConfig.creator}
              </span>
            )}
          </div>

          {/* Video Player or Catalog Exercise Preview */}
          {currentVideoConfig?.status === 'verified' && currentVideoConfig.embedUrl ? (
            <ExerciseDemoVideo
              videoConfig={currentVideoConfig}
              exerciseName={exerciseName}
            />
          ) : selectedExerciseRecord ? (() => {
            const parsed = parseExerciseInstructions(selectedExerciseRecord.instructions);
            const equipment = getExerciseEquipmentList(selectedExerciseRecord);
            const group = getExerciseTrainingGroup(selectedExerciseRecord);
            return (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl border border-white/10 bg-black/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 border border-white/10">
                        {group} · {selectedExerciseRecord.category}
                      </span>
                      {selectedExerciseRecord.difficulty_level && (
                        <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-white/[0.04] text-zinc-400 border border-white/10">
                          {selectedExerciseRecord.difficulty_level}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                      <Clock className="w-3 h-3" />
                      AI Tracking Coming Soon
                    </span>
                  </div>

                  <h4 className="text-lg font-extrabold text-white font-display">
                    {selectedExerciseRecord.name}
                  </h4>

                  <div className="text-xs text-zinc-400 space-y-1">
                    <div>
                      Primary Muscle: <strong className="text-white">{selectedExerciseRecord.primary_muscle_group}</strong>
                    </div>
                    {selectedExerciseRecord.secondary_muscles?.length > 0 && (
                      <div>
                        Secondary: <span className="text-zinc-300">{selectedExerciseRecord.secondary_muscles.join(', ')}</span>
                      </div>
                    )}
                  </div>

                  {equipment.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-mono uppercase text-zinc-500 mr-1">Equipment:</span>
                      {equipment.map((eq) => (
                        <span
                          key={eq}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-zinc-300 capitalize"
                        >
                          {eq.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Parsed Instructions from Supabase */}
                <div className="space-y-2.5 text-xs">
                  {parsed.startingPosition && (
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] font-mono uppercase text-[#d4ff00] mb-1">Starting Position</div>
                      <p className="text-zinc-300 leading-relaxed">{parsed.startingPosition}</p>
                    </div>
                  )}
                  {(parsed.executionSteps || (!parsed.startingPosition && parsed.rawText)) && (
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] font-mono uppercase text-[#d4ff00] mb-1">Execution Steps</div>
                      <p className="text-zinc-300 leading-relaxed">{parsed.executionSteps || parsed.rawText}</p>
                    </div>
                  )}
                  {parsed.breathing && (
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="text-[10px] font-mono uppercase text-sky-400 mb-1 flex items-center gap-1">
                        <Wind className="w-3 h-3" />
                        Breathing Guidance
                      </div>
                      <p className="text-zinc-300 leading-relaxed">{parsed.breathing}</p>
                    </div>
                  )}
                  {parsed.commonMistakes && (
                    <div className="p-3 rounded-xl bg-amber-500/[0.04] border border-amber-500/20">
                      <div className="text-[10px] font-mono uppercase text-amber-400 mb-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Common Mistakes
                      </div>
                      <p className="text-zinc-300 leading-relaxed">{parsed.commonMistakes}</p>
                    </div>
                  )}
                  {parsed.safety && (
                    <div className="p-3 rounded-xl bg-rose-500/[0.04] border border-rose-500/20">
                      <div className="text-[10px] font-mono uppercase text-rose-400 mb-1 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Safety Considerations
                      </div>
                      <p className="text-zinc-300 leading-relaxed">{parsed.safety}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })() : (
            <div className="aspect-video w-full rounded-2xl border border-dashed border-white/10 bg-black/40 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-400 mb-3">
                <Video className="w-6 h-6 text-zinc-500" />
              </div>
              <h4 className="text-sm font-bold text-white">Demonstration Video Unavailable</h4>
              <p className="text-xs text-zinc-400 max-w-sm mt-1 leading-relaxed">
                The demonstration video for <strong className="text-zinc-200">{exerciseName}</strong> could not be loaded. Please select another exercise from the list.
              </p>
            </div>
          )}

          {/* Instructions & form cues */}
          <div className="mt-6 pt-5 border-t border-white/5 space-y-5 flex-1">
            {currentVideoConfig?.formCues && currentVideoConfig.formCues.length > 0 && (
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-2.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#d4ff00]" />
                  Form Checklist & Biomechanical Cues
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {currentVideoConfig.formCues.map((cue, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-zinc-300">
                      <span className="flex-shrink-0 w-4 h-4 rounded-full bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] text-[10px] font-mono flex items-center justify-center mt-0.5">✓</span>
                      <span className="leading-relaxed">{cue}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentVideoConfig?.instructions && currentVideoConfig.instructions.length > 0 && (
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-2.5">
                  <Sliders className="w-3.5 h-3.5 text-[#d4ff00]" />
                  Execution Steps
                </h4>
                <ol className="space-y-2 text-xs text-zinc-300">
                  {currentVideoConfig.instructions.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="flex-shrink-0 font-mono text-[11px] text-[#d4ff00] font-bold mt-0.5">0{idx + 1}.</span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {currentVideoConfig && (
              <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Primary Muscles:</span>
                  <span className="font-semibold text-white">{currentVideoConfig.primaryMuscles}</span>
                </div>
                {currentVideoConfig.targetAngles && currentVideoConfig.targetAngles.length > 0 && (
                  <div className="pt-2 border-t border-white/5">
                    <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">Reference Joint Angles</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {currentVideoConfig.targetAngles.map((target, idx) => (
                        <div key={idx} className="p-2 rounded-xl bg-black/40 border border-white/5 text-center">
                          <div className="text-[9px] text-zinc-400 truncate">{target.joint}</div>
                          <div className="text-xs font-mono font-bold text-[#d4ff00] mt-0.5">{target.optimalRange}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* =========  RIGHT PANEL — LIVE AI CAMERA  ========= */}
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl flex flex-col h-full">
          {/* Panel Header */}
          <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/10 text-[#d4ff00]">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                    Live AI Camera
                  </h3>
                  {cameraState === 'active' && (
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                      Live Stream
                    </span>
                  )}
                  {cameraState === 'requesting' && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 animate-pulse">
                      Requesting Permission…
                    </span>
                  )}
                  {cameraState === 'idle' && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                      Camera Inactive
                    </span>
                  )}
                  {cameraState === 'error' && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
                      Camera Blocked
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400">
                  {cameraState === 'active'
                    ? `Resolution: ${streamResolution?.width ?? 1280}×${streamResolution?.height ?? 720} · Client-side Only`
                    : 'Awaiting user start confirmation'}
                </p>
              </div>
            </div>

            {/* Pose Detection Status Badge */}
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 bg-white/[0.02] border border-white/5 px-2.5 py-1 rounded-lg">
              <Layers className="w-3.5 h-3.5 text-zinc-500" />
              <span className="hidden sm:inline">Pose:</span>
              <span className={`w-1.5 h-1.5 rounded-full ${poseStatusColor()}`} />
              <span className="text-zinc-200 font-mono">{poseStatusLabel()}</span>
            </div>
          </div>

          {/* Camera Feed + Skeleton Overlay */}
          <div className="w-full rounded-2xl border border-white/10 bg-black/70 p-3 sm:p-4 flex justify-center">
            <div className="relative w-full max-w-[290px] sm:max-w-[320px] aspect-[9/16] rounded-xl overflow-hidden border border-white/10 bg-black flex items-center justify-center shadow-inner">
              {/* Live video element */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-contain transform -scale-x-100 ${cameraState === 'active' ? 'block' : 'hidden'}`}
              />

              {/* Skeleton overlay canvas — matches video dimensions */}
              <canvas
                ref={canvasRef}
                className={`absolute inset-0 w-full h-full object-contain pointer-events-none z-10 ${cameraState === 'active' ? 'block' : 'hidden'}`}
              />

            {/* Camera Idle State (or AI Coming Soon State) */}
            {!isAISupported ? (
              <div className="flex flex-col items-center justify-center p-6 text-center max-w-sm space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-zinc-800/80 border border-zinc-700 flex items-center justify-center text-zinc-400 shadow-lg">
                  <Clock className="w-7 h-7 text-zinc-400" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-block text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">
                    AI Tracking Coming Soon
                  </span>
                  <h4 className="text-sm font-bold text-white">
                    Camera AI Not Yet Available for {exerciseName}
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Exercise-specific MediaPipe landmark rules, joint-angle calculations, rep counting, and form analysis are not implemented for this movement yet. Select <strong className="text-[#d4ff00]">Barbell Deep Squats</strong>, <strong className="text-[#d4ff00]">Standard Push-ups</strong>, or <strong className="text-[#d4ff00]">Standing Bicep Curls</strong> for live AI tracking.
                  </p>
                </div>
              </div>
            ) : cameraState === 'idle' && (
              <div className="flex flex-col items-center justify-center p-6 text-center max-w-sm space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-400 shadow-lg">
                  <Camera className="w-7 h-7 text-zinc-500" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Camera is Inactive</h4>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Click <strong className="text-[#d4ff00]">Start Camera</strong> below to enable live posture monitoring. Your camera feed stays entirely local in your browser and is never uploaded.
                  </p>
                </div>
                <div className="pt-2 text-[10px] text-zinc-500 font-mono">
                  Tip: Stand 6–8 feet back so your full body is visible
                </div>
              </div>
            )}

            {/* Camera Requesting State */}
            {cameraState === 'requesting' && (
              <div className="flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-[#d4ff00] border-t-transparent animate-spin" />
                <div className="text-xs text-zinc-300">Requesting camera hardware access…</div>
                <div className="text-[11px] text-zinc-500">Please click &ldquo;Allow&rdquo; on the browser prompt.</div>
              </div>
            )}

            {/* Camera Error State */}
            {cameraState === 'error' && (
              <div className="flex flex-col items-center justify-center p-6 text-center max-w-sm space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Camera Access Error</h4>
                  <p className="text-xs text-red-300/90 mt-1 leading-relaxed">
                    {cameraError || 'Unable to access your video device.'}
                  </p>
                </div>
                <button onClick={handleStartCamera} className="mt-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors">
                  Retry Camera Access
                </button>
              </div>
            )}

            {/* Overlay watermark when camera is active */}
            {cameraState === 'active' && (
              <div className="absolute top-3 left-3 z-20 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-mono text-zinc-300">
                <span className={`w-1.5 h-1.5 rounded-full ${poseStatusColor()}`} />
                <span>{overlayWatermarkText()}</span>
              </div>
            )}

            {/* Pose Model Error Banner with Retry when camera is active */}
            {cameraState === 'active' && poseState.status === 'error' && (
              <div className="absolute inset-x-3 bottom-3 z-20 rounded-xl bg-black/85 backdrop-blur-md border border-red-500/40 p-3 text-center space-y-2 shadow-lg">
                <p className="text-[11px] text-red-300 leading-snug break-words">
                  {poseState.errorMessage || 'Failed to initialize AI pose detection model.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    closePoseLandmarker();
                    initialisePoseLandmarker((status, errorMsg) => {
                      setPoseState(prev => ({
                        ...prev,
                        status,
                        errorMessage: errorMsg ?? (status === 'error' ? prev.errorMessage : null),
                      }));
                    })
                      .then(() => {
                        startDetectionLoop();
                      })
                      .catch(err => {
                        setPoseState(prev => ({
                          ...prev,
                          status: 'error',
                          errorMessage: err instanceof Error ? err.message : 'Failed to load pose model.',
                        }));
                      });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#d4ff00] text-black text-[11px] font-bold hover:bg-[#bfe600] transition-colors cursor-pointer"
                >
                  Retry Pose Model
                </button>
              </div>
            )}
            </div>
          </div>

          {/* Pose Overlay Color Legend */}
          <div className="mt-3 px-3.5 py-2 rounded-xl bg-black/40 border border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                <span><strong className="text-green-400">GREEN</strong> — Correct</span>
              </span>
              <span className="flex items-center gap-1.5 text-zinc-300">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]" />
                <span><strong className="text-red-400">RED</strong> — Needs correction</span>
              </span>
              <span className="flex items-center gap-1.5 text-zinc-300">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
                <span><strong className="text-yellow-400">YELLOW</strong> — Cannot assess</span>
              </span>
            </div>
          </div>

          {/* Camera Controls Bar */}
          <div className="mt-5 pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {cameraState !== 'active' ? (
                <button
                  onClick={handleStartCamera}
                  disabled={cameraState === 'requesting' || !isAISupported}
                  title={!isAISupported ? 'Exercise-specific AI tracking is not implemented yet' : 'Start AI Camera Tracking'}
                  className="px-5 py-2.5 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.25)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isAISupported ? 'Start AI Tracking' : 'AI Tracking Coming Soon'}</span>
                </button>
              ) : (
                <button
                  onClick={handleStopCamera}
                  className="px-5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500/25 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Stop Camera</span>
                </button>
              )}
            </div>

            <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
              <span>Private & Client-Side · No video saved</span>
            </div>
          </div>

          {/* Positioning Guide */}
          <div className="mt-5 p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#d4ff00]" />
              Optimal Camera Framing
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Place device horizontally at knee height or on a chair 6–8 feet away. Side angle (sagittal plane) allows optimal detection of knee flexion, hip crease depth, and spinal alignment.
            </p>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* BELOW BOTH PANELS — REAL-TIME BIOMECHANICS TELEMETRY          */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {!isAISupported ? (
        <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-zinc-400 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                  AI Biomechanics Telemetry: Coming Soon
                </h3>
              </div>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                {aiCompatibility.description} To log sets manually for <strong className="text-white">{exerciseName}</strong>, use the <strong className="text-[#d4ff00]">Workout Engine</strong> tab.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelectExercise('squats')}
            className="px-4 py-2 rounded-xl bg-[#d4ff00]/15 border border-[#d4ff00]/30 text-[#d4ff00] text-xs font-bold hover:bg-[#d4ff00]/25 transition-colors shrink-0 cursor-pointer"
          >
            Switch to AI-Tracked Exercise
          </button>
        </div>
      ) : (
      <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 shadow-2xl relative overflow-hidden space-y-6">
        {/* Header & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/[0.04] border border-white/10 text-[#d4ff00]">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-display">
                Real-Time Biomechanics Telemetry
              </h3>
              <p className="text-[11px] text-zinc-400">
                MediaPipe 33-Landmark Vector Kinematics · Client-Side Execution
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Switcher */}
            <div className="flex items-center rounded-xl bg-white/[0.04] p-1 border border-white/10 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setTelemetryViewMode('exercise')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  telemetryViewMode === 'exercise'
                    ? 'bg-[#d4ff00] text-black font-bold shadow-[0_0_15px_rgba(212,255,0,0.25)]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Exercise Focus
              </button>
              <button
                type="button"
                onClick={() => setTelemetryViewMode('all')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  telemetryViewMode === 'all'
                    ? 'bg-[#d4ff00] text-black font-bold shadow-[0_0_15px_rgba(212,255,0,0.25)]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                All 7 Joint Angles
              </button>
            </div>

            <span className="text-[11px] font-mono text-zinc-400 bg-white/[0.03] border border-white/5 px-3 py-1.5 rounded-xl flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${poseStatusColor()}`} />
              <span>{poseStatusLabel()}</span>
            </span>
          </div>
        </div>

        {/* Engine Pipeline Status Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Engine Status */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>Engine</span>
              <Cpu className="w-3.5 h-3.5 text-zinc-600" />
            </div>
            <div className="my-1.5">
              <div className={`text-xs font-mono font-bold ${poseState.status === 'pose-detected' ? 'text-[#d4ff00]' : 'text-zinc-400'}`}>
                {poseStatusLabel()}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500">
              MediaPipe Pose Lite
            </div>
          </div>

          {/* Landmarks Count */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>Landmarks</span>
              <Layers className="w-3.5 h-3.5 text-zinc-600" />
            </div>
            <div className="my-1.5">
              <div className={`text-lg font-mono font-bold ${poseState.landmarkCount > 0 ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                {poseState.landmarkCount > 0 ? poseState.landmarkCount : '—'}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500">
              of 33 body points
            </div>
          </div>

          {/* Landmark Visibility Confidence */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>Confidence</span>
              <Zap className="w-3.5 h-3.5 text-zinc-600" />
            </div>
            <div className="my-1.5">
              <div className={`text-lg font-mono font-bold ${poseState.confidence > 0 ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                {poseState.confidence > 0 ? `${poseState.confidence}%` : '—'}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500">
              Avg. point visibility
            </div>
          </div>

          {/* Inference FPS */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>Inference FPS</span>
              <Activity className="w-3.5 h-3.5 text-zinc-600" />
            </div>
            <div className="my-1.5">
              <div className={`text-lg font-mono font-bold ${poseState.fps > 0 ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                {poseState.fps > 0 ? poseState.fps : '—'}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500">
              Frames per second
            </div>
          </div>

          {/* Primary Joint (Dynamic based on exercise) */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>
                {normalizeExerciseSlug(selectedSlug) === 'squats' ? 'Knee Angle' : 'Elbow Angle'}
              </span>
              <Target className="w-3.5 h-3.5 text-[#d4ff00]" />
            </div>
            <div className="my-1.5">
              <div className={`text-lg font-mono font-bold ${biomechanics ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                {(() => {
                  if (!biomechanics) return '—';
                  const norm = normalizeExerciseSlug(selectedSlug);
                  if (norm === 'squats') {
                    const k = biomechanics.smoothed.leftKnee ?? biomechanics.smoothed.rightKnee;
                    return k !== null ? `${k}°` : '—';
                  }
                  const e = biomechanics.smoothed.leftElbow ?? biomechanics.smoothed.rightElbow;
                  return e !== null ? `${e}°` : '—';
                })()}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500 truncate">
              {normalizeExerciseSlug(selectedSlug) === 'squats' ? 'Target: 70°–95°' : 'Target: ≤90°'}
            </div>
          </div>

          {/* Form Score Status (Live in Phase 4.5) */}
          <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase text-zinc-500 tracking-wider flex items-center justify-between">
              <span>Form Score</span>
              <Sparkles className={`w-3.5 h-3.5 ${
                formAnalysis?.formScore !== null && formAnalysis?.formScore !== undefined && formAnalysis.formScore >= 80
                  ? 'text-[#d4ff00]'
                  : formAnalysis?.formScore !== null && formAnalysis?.formScore !== undefined && formAnalysis.formScore >= 60
                    ? 'text-amber-400'
                    : 'text-zinc-600'
              }`} />
            </div>
            <div className="my-1.5">
              <div className={`text-lg font-mono font-bold ${
                formAnalysis?.formScore === null || formAnalysis?.formScore === undefined
                  ? 'text-zinc-500'
                  : formAnalysis.formScore >= 80
                    ? 'text-[#d4ff00]'
                    : formAnalysis.formScore >= 60
                      ? 'text-amber-400'
                      : 'text-red-400'
              }`}>
                {formAnalysis?.formScore !== null && formAnalysis?.formScore !== undefined ? `${formAnalysis.formScore}%` : '—'}
              </div>
            </div>
            <div className="text-[10px] text-zinc-500 truncate">
              {formAnalysis?.status === 'GOOD'
                ? 'Optimal Posture'
                : formAnalysis?.status === 'NEEDS_CORRECTION'
                  ? `${formAnalysis.issues.length} Correction${formAnalysis.issues.length > 1 ? 's' : ''}`
                  : 'Awaiting Person'}
            </div>
          </div>
        </div>

        {/* ── Phase 4.4 / Yoga Studio: Hold Timer or Rep Counter Hero ── */}
        {isYogaPoseSlug(resolvedSlug) ? (
          <div className="rounded-2xl border border-[#d4ff00]/25 bg-gradient-to-br from-[#d4ff00]/[0.07] via-black/50 to-black/70 p-5 backdrop-blur-md relative overflow-hidden shadow-[0_0_35px_rgba(212,255,0,0.07)] space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              {/* Left: Valid Hold Duration & Posture State */}
              <div className="flex flex-wrap items-center gap-6 sm:gap-8">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                      Valid Hold Duration
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleYogaPause}
                      title={yogaState.isHoldPausedByUser ? 'Resume Hold Timer' : 'Pause Hold Timer'}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 flex items-center gap-1 cursor-pointer"
                    >
                      {yogaState.isHoldPausedByUser ? <Play className="w-3 h-3 text-[#d4ff00]" /> : <Pause className="w-3 h-3 text-amber-400" />}
                      <span>{yogaState.isHoldPausedByUser ? 'Resume' : 'Pause'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetReps}
                      title="Reset Yoga Hold Timer"
                      className="p-1 rounded-md text-zinc-500 hover:text-[#d4ff00] hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span className="text-5xl sm:text-6xl font-black font-mono text-[#d4ff00] tracking-tight">
                      {formatDuration(Math.floor(yogaState.validHoldDurationMs / 1000))}
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      / {formatDuration(Math.floor(yogaState.totalElapsedMs / 1000))} elapsed
                    </span>
                  </div>
                </div>

                <div className="h-14 w-[1px] bg-white/10 hidden sm:block" />

                <div className="flex flex-col">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 mb-1.5">
                    Posture Status
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase border ${
                      yogaState.state === 'POSE_CORRECT'
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                        : yogaState.state === 'POSE_INCORRECT'
                          ? 'bg-red-500/15 text-red-400 border-red-500/40'
                          : yogaState.state === 'LOW_CONFIDENCE'
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                            : 'bg-white/5 text-zinc-300 border-white/10'
                    }`}>
                      {yogaState.state.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300">
                      Form: <strong className="text-[#d4ff00]">{yogaState.formScore !== null ? `${yogaState.formScore}%` : '—'}</strong>
                    </span>
                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300">
                      Confidence: <strong className="text-white">{yogaState.confidenceScore}%</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Pose-specific correction cue */}
              <div className="flex-1 max-w-md flex flex-col justify-center">
                <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 mb-1">
                  Live Yoga Alignment Cue
                </div>
                <div className="p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-200 leading-relaxed">
                  {yogaState.primaryInstruction}
                </div>
              </div>
            </div>

            {/* Individual Alignment Measurements */}
            {yogaState.measurements.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10">
                {yogaState.measurements.map((m) => (
                  <div key={m.label} className="p-2.5 rounded-xl bg-black/40 border border-white/10 flex flex-col">
                    <span className="text-[10px] font-mono uppercase text-zinc-500">{m.label}</span>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className={`text-sm font-mono font-bold ${
                        m.status === 'good'
                          ? 'text-emerald-400'
                          : m.status === 'warn'
                            ? 'text-red-400'
                            : 'text-amber-400'
                      }`}>
                        {m.value}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">{m.target}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Yoga Set Logging */}
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCompleteSet}
                disabled={isLoggingSet || yogaState.validHoldDurationMs < 1000}
                className="px-4 py-2.5 rounded-xl bg-[#d4ff00] text-black font-bold text-xs hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.25)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {isLoggingSet ? (
                  <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>
                  Complete & Log Hold #{sessionLogs.length + 1} ({Math.floor(yogaState.validHoldDurationMs / 1000)}s Hold
                  {yogaState.formScore !== null ? ` · ${yogaState.formScore}% Form` : ''})
                </span>
              </button>

              {activeSession && sessionLogs.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  disabled={isCompletingSession}
                  className="px-4 py-2.5 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 font-bold text-xs hover:bg-green-500/25 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Finish Session</span>
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="rounded-2xl border border-[#d4ff00]/25 bg-gradient-to-br from-[#d4ff00]/[0.07] via-black/50 to-black/70 p-5 backdrop-blur-md relative overflow-hidden shadow-[0_0_35px_rgba(212,255,0,0.07)]">
          <div className="absolute top-0 right-0 w-72 h-72 bg-[#d4ff00]/[0.03] rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            {/* Left: Rep Count & Movement Phase */}
            <div className="flex items-center gap-6 sm:gap-8">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                    Completed Reps
                  </span>
                  <button
                    type="button"
                    onClick={handleResetReps}
                    title="Reset Repetition Counter"
                    className="p-1 rounded-md text-zinc-500 hover:text-[#d4ff00] hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-baseline gap-2.5 mt-1">
                  {normalizeExerciseSlug(selectedSlug) === 'plank' ? (
                    <>
                      <span className="text-5xl sm:text-6xl font-black font-mono text-[#d4ff00] tracking-tight">
                        {formatDuration(Math.floor(repState.holdDurationMs / 1000))}
                      </span>
                      <span className="text-xs font-mono uppercase text-zinc-400">hold</span>
                    </>
                  ) : (
                    <>
                      <span className="text-5xl sm:text-6xl font-black font-mono text-[#d4ff00] tracking-tight">
                        {repState.count}
                      </span>
                      <span className="text-xs font-mono uppercase text-zinc-400">reps</span>
                    </>
                  )}
                </div>
              </div>

              {/* Divider */}
              <div className="h-14 w-[1px] bg-white/10 hidden sm:block" />

              {/* Movement Phase */}
              <div className="flex flex-col">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 mb-1.5">
                  Movement Phase
                </span>
                <div className="flex items-center gap-2.5">
                  <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase border transition-all ${
                    repState.isRepInProgress
                      ? 'bg-[#d4ff00]/15 text-[#d4ff00] border-[#d4ff00]/40 shadow-[0_0_15px_rgba(212,255,0,0.25)]'
                      : 'bg-white/5 text-zinc-300 border-white/10'
                  }`}>
                    {repState.currentPhase}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 hidden lg:inline">
                    Side: {repState.activeSide.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Real-time Movement Progress & Coaching Cue */}
            <div className="flex-1 max-w-md flex flex-col justify-center">
              <div className="flex items-center justify-between text-xs font-mono mb-2">
                <span className="text-zinc-400">Repetition Progress</span>
                <span className="text-[#d4ff00] font-bold">{repState.progressPercent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/5 border border-white/10 overflow-hidden relative">
                <div
                  className="h-full bg-gradient-to-r from-[#d4ff00]/70 via-[#d4ff00] to-[#bbf400] transition-all duration-100 ease-out rounded-full shadow-[0_0_12px_rgba(212,255,0,0.5)]"
                  style={{ width: `${repState.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mt-2">
                <span className="truncate text-zinc-300 italic">{repState.message}</span>
                {repState.lastRepDurationMs && (
                  <span className="shrink-0 text-zinc-400 ml-2">
                    Last: {(repState.lastRepDurationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ── Phase 4.6: Database Set Logging & Session Action ── */}
          <div className="mt-5 pt-4 border-t border-white/10 relative z-10">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {/* Weight Input */}
                <div className="flex items-center gap-2 bg-black/50 border border-white/10 px-3 py-2 rounded-xl">
                  <label htmlFor="set-weight-input" className="text-[11px] font-mono uppercase text-zinc-400">
                    Load (kg):
                  </label>
                  <input
                    id="set-weight-input"
                    type="number"
                    min="0"
                    step="0.5"
                    value={weightKgInput === 0 ? '' : weightKgInput}
                    placeholder="0"
                    onChange={(e) => setWeightKgInput(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-16 bg-transparent text-sm font-mono font-bold text-white focus:outline-none text-right"
                  />
                </div>

                {/* Complete & Log Set Button */}
                {(() => {
                  const isPlank = normalizeExerciseSlug(selectedSlug) === 'plank';
                  const plankHoldSecs = Math.floor(repState.holdDurationMs / 1000);
                  const isDisabled = isLoggingSet || (isPlank ? repState.holdDurationMs < 1000 : repState.count <= 0);
                  const metricLabel = isPlank ? `${plankHoldSecs}s Hold` : `${repState.count} Reps`;

                  return (
                    <button
                      type="button"
                      onClick={handleCompleteSet}
                      disabled={isDisabled}
                      className="px-4 py-2.5 rounded-xl bg-[#d4ff00] text-black font-bold text-xs hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.25)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isLoggingSet ? (
                        <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Complete & Log Set #{sessionLogs.length + 1} ({metricLabel}
                        {formAnalysis?.formScore !== null && formAnalysis?.formScore !== undefined ? ` · ${formAnalysis.formScore}% Form` : ''})
                      </span>
                    </button>
                  );
                })()}
              </div>

              {/* Finish Workout Button when active session has logged sets */}
              {activeSession && sessionLogs.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinishWorkout}
                  disabled={isCompletingSession}
                  className="px-4 py-2.5 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 font-bold text-xs hover:bg-green-500/25 active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isCompletingSession ? (
                    <div className="w-3.5 h-3.5 border-2 border-green-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Award className="w-3.5 h-3.5" />
                  )}
                  <span>Finish Workout ({sessionLogs.length} Sets Logged)</span>
                </button>
              )}
            </div>

            {/* List of sets recorded in current session */}
            {sessionLogs.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-[#d4ff00]" />
                  <span>Recorded Sets in Current Session ({sessionLogs.length})</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sessionLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-3 py-1.5 rounded-xl bg-black/60 border border-white/10 flex items-center gap-2 text-xs font-mono"
                    >
                      <span className="text-[#d4ff00] font-bold">Set {log.set_number}:</span>
                      <span className="text-white">
                        {log.reps_completed === 0 && typeof (log.form_feedback_summary as { hold_duration_seconds?: number } | null)?.hold_duration_seconds === 'number'
                          ? `${(log.form_feedback_summary as { hold_duration_seconds?: number }).hold_duration_seconds}s hold`
                          : `${log.reps_completed} reps`}
                      </span>
                      {log.weight_kg > 0 && <span className="text-zinc-400">@{log.weight_kg}kg</span>}
                      {log.form_score !== null && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          log.form_score >= 80 ? 'bg-green-500/15 text-green-400' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          {log.form_score}% form
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        )}

        {/* ── Phase 4.5: AI Technique Correction & Real-Time Voice Coach Panel ── */}
        <div className="rounded-2xl border border-white/10 bg-[#0e0e12] p-5 shadow-xl relative overflow-hidden space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-white/[0.04] text-[#d4ff00]">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-white flex items-center gap-2">
                  <span>AI Technique Coach</span>
                  {/* Status Badge */}
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                    formAnalysis?.status === 'GOOD'
                      ? 'bg-green-500/10 text-green-400 border-green-500/20'
                      : formAnalysis?.status === 'NEEDS_CORRECTION'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  }`}>
                    {formAnalysis?.status ?? 'INSUFFICIENT_VISIBILITY'}
                  </span>
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Biomechanical deviation analysis with actionable movement correction
                </p>
              </div>
            </div>

            {/* Voice Coach Toggle Button */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceCoach}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold transition-all cursor-pointer ${
                  voiceCoachEnabled
                    ? 'bg-[#d4ff00]/10 border-[#d4ff00]/30 text-[#d4ff00] hover:bg-[#d4ff00]/20 shadow-[0_0_15px_rgba(212,255,0,0.15)]'
                    : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                {voiceCoachEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#d4ff00]" />
                    <span>Voice Coach: ON</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Voice Coach: MUTED</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Primary Corrective Coaching Cue */}
          <div className={`p-4 rounded-xl border flex items-start gap-3 transition-colors ${
            formAnalysis?.status === 'GOOD'
              ? 'bg-green-500/[0.04] border-green-500/20 text-green-300'
              : formAnalysis?.status === 'NEEDS_CORRECTION'
                ? 'bg-amber-500/[0.04] border-amber-500/20 text-amber-300'
                : 'bg-white/[0.02] border-white/5 text-zinc-400'
          }`}>
            {formAnalysis?.status === 'GOOD' ? (
              <CheckCircle className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
            ) : formAnalysis?.status === 'NEEDS_CORRECTION' ? (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                {formAnalysis?.status === 'NEEDS_CORRECTION'
                  ? 'Recommended Technique Adjustment'
                  : formAnalysis?.status === 'GOOD'
                    ? 'Technique Assessment'
                    : 'Tracking Status'}
              </div>
              <div className="text-xs sm:text-sm font-medium mt-0.5 leading-relaxed text-white">
                {formAnalysis?.primaryInstruction ?? 'Step into camera frame to initiate real-time AI technique feedback.'}
              </div>
            </div>
          </div>

          {/* Detected Technique Issues List */}
          {formAnalysis?.issues && formAnalysis.issues.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">
                Active Corrections ({formAnalysis.issues.length}):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {formAnalysis.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="p-3 rounded-xl bg-black/40 border border-white/10 flex flex-col justify-between space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{issue.name}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 ${
                        issue.severity === 'high'
                          ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                          : issue.severity === 'medium'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                      }`}>
                        {issue.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-snug">{issue.instruction}</p>
                    {(issue.measuredValue || issue.targetValue) && (
                      <div className="pt-1.5 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                        <span>Measured: <strong className="text-white">{issue.measuredValue}</strong></span>
                        <span>Target: <strong className="text-[#d4ff00]">{issue.targetValue}</strong></span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Active Kinematic Angles Grid ── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-2">
              <Target className="w-3.5 h-3.5 text-[#d4ff00]" />
              <span>
                {telemetryViewMode === 'exercise'
                  ? `${exerciseName} — Kinematic Measurements`
                  : 'All 7 Biomechanical Angles'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-500">
              Values update live · Smoothed EMA (α=0.35) & Raw coordinates
            </span>
          </div>

          {telemetryViewMode === 'exercise' ? (
            /* Exercise-Specific View */
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {normalizeExerciseSlug(selectedSlug) === 'squats' && (
                <>
                  {/* Left Knee */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Knee Flexion</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftKnee !== null && biomechanics?.smoothed.leftKnee !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftKnee !== null && biomechanics?.smoothed.leftKnee !== undefined ? `${biomechanics.smoothed.leftKnee}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftKnee !== null && biomechanics?.raw.leftKnee !== undefined ? `${biomechanics.raw.leftKnee}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 70°–95° depth
                    </div>
                  </div>

                  {/* Right Knee */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Knee Flexion</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightKnee !== null && biomechanics?.smoothed.rightKnee !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightKnee !== null && biomechanics?.smoothed.rightKnee !== undefined ? `${biomechanics.smoothed.rightKnee}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightKnee !== null && biomechanics?.raw.rightKnee !== undefined ? `${biomechanics.raw.rightKnee}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 70°–95° depth
                    </div>
                  </div>

                  {/* Left Hip */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Hip Crease</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftHip !== null && biomechanics?.smoothed.leftHip !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftHip !== null && biomechanics?.smoothed.leftHip !== undefined ? `${biomechanics.smoothed.leftHip}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftHip !== null && biomechanics?.raw.leftHip !== undefined ? `${biomechanics.raw.leftHip}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 65°–85° hinge
                    </div>
                  </div>

                  {/* Right Hip */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Hip Crease</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightHip !== null && biomechanics?.smoothed.rightHip !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightHip !== null && biomechanics?.smoothed.rightHip !== undefined ? `${biomechanics.smoothed.rightHip}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightHip !== null && biomechanics?.raw.rightHip !== undefined ? `${biomechanics.raw.rightHip}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 65°–85° hinge
                    </div>
                  </div>

                  {/* Torso Inclination */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Torso Inclination</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? `${biomechanics.smoothed.torsoInclination}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.torsoInclination !== null && biomechanics?.raw.torsoInclination !== undefined ? `${biomechanics.raw.torsoInclination}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Optimal: 45°–60° from vertical
                    </div>
                  </div>

                  {/* Squat Depth & Bilateral Tracking */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Squat Depth / Side</div>
                    <div className="my-2">
                      <div className={`text-xs font-mono font-bold uppercase ${biomechanics?.exercise.squatDepthStage ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.exercise.squatDepthStage ?? '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-1 truncate">
                        {biomechanics?.exercise.isBothKneesVisible
                          ? 'Bilateral (Both Knees)'
                          : biomechanics?.visibility.primarySide !== 'none' && biomechanics?.visibility.primarySide !== undefined
                            ? `${biomechanics.visibility.primarySide.toUpperCase()} SIDE ONLY`
                            : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5 truncate">
                      {biomechanics?.exercise.isBothKneesVisible ? 'Symmetric Tracking' : 'Unilateral Occlusion'}
                    </div>
                  </div>
                </>
              )}

              {normalizeExerciseSlug(selectedSlug) === 'pushups' && (
                <>
                  {/* Left Elbow */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Elbow Flexion</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftElbow !== null && biomechanics?.raw.leftElbow !== undefined ? `${biomechanics.raw.leftElbow}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: ≤90° at bottom
                    </div>
                  </div>

                  {/* Right Elbow */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Elbow Flexion</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightElbow !== null && biomechanics?.raw.rightElbow !== undefined ? `${biomechanics.raw.rightElbow}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: ≤90° at bottom
                    </div>
                  </div>

                  {/* Left Shoulder */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Shoulder Flare</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftShoulder !== null && biomechanics?.smoothed.leftShoulder !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftShoulder !== null && biomechanics?.smoothed.leftShoulder !== undefined ? `${biomechanics.smoothed.leftShoulder}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftShoulder !== null && biomechanics?.raw.leftShoulder !== undefined ? `${biomechanics.raw.leftShoulder}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 45°–70° flare
                    </div>
                  </div>

                  {/* Right Shoulder */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Shoulder Flare</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightShoulder !== null && biomechanics?.smoothed.rightShoulder !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightShoulder !== null && biomechanics?.smoothed.rightShoulder !== undefined ? `${biomechanics.smoothed.rightShoulder}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightShoulder !== null && biomechanics?.raw.rightShoulder !== undefined ? `${biomechanics.raw.rightShoulder}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Target: 45°–70° flare
                    </div>
                  </div>

                  {/* Body Alignment (Plank Line) */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Body Alignment</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.bodyAlignment !== null && biomechanics?.smoothed.bodyAlignment !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.bodyAlignment !== null && biomechanics?.smoothed.bodyAlignment !== undefined ? `${biomechanics.smoothed.bodyAlignment}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-0.5 uppercase">
                        {biomechanics?.exercise.pushupAlignmentState ?? '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5 truncate">
                      Shoulder-Hip-Ankle line
                    </div>
                  </div>

                  {/* Torso Inclination */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Torso Plane Angle</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? `${biomechanics.smoothed.torsoInclination}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.torsoInclination !== null && biomechanics?.raw.torsoInclination !== undefined ? `${biomechanics.raw.torsoInclination}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Horizontal standard: ~90°
                    </div>
                  </div>
                </>
              )}

              {normalizeExerciseSlug(selectedSlug) === 'bicep_curls' && (
                <>
                  {/* Left Elbow */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Elbow Angle</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftElbow !== null && biomechanics?.raw.leftElbow !== undefined ? `${biomechanics.raw.leftElbow}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      35° Peak · 160° Extension
                    </div>
                  </div>

                  {/* Right Elbow */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Elbow Angle</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightElbow !== null && biomechanics?.raw.rightElbow !== undefined ? `${biomechanics.raw.rightElbow}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      35° Peak · 160° Extension
                    </div>
                  </div>

                  {/* Left Shoulder Stability */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Left Shoulder Drift</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftShoulder !== null && biomechanics?.smoothed.leftShoulder !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.leftShoulder !== null && biomechanics?.smoothed.leftShoulder !== undefined ? `${biomechanics.smoothed.leftShoulder}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.leftShoulder !== null && biomechanics?.raw.leftShoulder !== undefined ? `${biomechanics.raw.leftShoulder}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Tucked stable: &lt;20°
                    </div>
                  </div>

                  {/* Right Shoulder Stability */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Right Shoulder Drift</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightShoulder !== null && biomechanics?.smoothed.rightShoulder !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.rightShoulder !== null && biomechanics?.smoothed.rightShoulder !== undefined ? `${biomechanics.smoothed.rightShoulder}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                        Raw: {biomechanics?.raw.rightShoulder !== null && biomechanics?.raw.rightShoulder !== undefined ? `${biomechanics.raw.rightShoulder}°` : '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5">
                      Tucked stable: &lt;20°
                    </div>
                  </div>

                  {/* Torso Inclination (Cheat Detection) */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Torso Stability</div>
                    <div className="my-2">
                      <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? `${biomechanics.smoothed.torsoInclination}°` : '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-0.5 uppercase truncate">
                        {biomechanics?.exercise.torsoStability === 'excessive_lean' ? 'Excessive Swing' : 'Stable Upright'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5 truncate">
                      Swing cheat detection
                    </div>
                  </div>

                  {/* Curl Movement Phase */}
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                    <div className="text-[10px] font-mono uppercase text-zinc-400">Curl Motion Phase</div>
                    <div className="my-2">
                      <div className={`text-xs font-mono font-bold uppercase ${biomechanics?.exercise.curlStage ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                        {biomechanics?.exercise.curlStage ?? '--'}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-1 truncate">
                        Side: {biomechanics?.visibility.primarySide.toUpperCase() ?? '--'}
                      </div>
                    </div>
                    <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1.5 truncate">
                      Kinematic phase tracking
                    </div>
                  </div>
                </>
              )}

              {normalizeExerciseSlug(selectedSlug) === 'other' && (
                <>
                  <div className="col-span-full p-4 rounded-2xl bg-black/40 border border-white/10 text-center text-xs text-zinc-400">
                    Switch to "All 7 Joint Angles" view above to monitor all active landmarks.
                  </div>
                </>
              )}
            </div>
          ) : (
            /* All 7 Joint Angles View */
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {/* Left Knee */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Left Knee</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftKnee !== null && biomechanics?.smoothed.leftKnee !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.leftKnee !== null && biomechanics?.smoothed.leftKnee !== undefined ? `${biomechanics.smoothed.leftKnee}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.leftKnee !== null && biomechanics?.raw.leftKnee !== undefined ? `${biomechanics.raw.leftKnee}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Hip-Knee-Ankle</div>
              </div>

              {/* Right Knee */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Right Knee</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightKnee !== null && biomechanics?.smoothed.rightKnee !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.rightKnee !== null && biomechanics?.smoothed.rightKnee !== undefined ? `${biomechanics.smoothed.rightKnee}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.rightKnee !== null && biomechanics?.raw.rightKnee !== undefined ? `${biomechanics.raw.rightKnee}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Hip-Knee-Ankle</div>
              </div>

              {/* Left Hip */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Left Hip</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftHip !== null && biomechanics?.smoothed.leftHip !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.leftHip !== null && biomechanics?.smoothed.leftHip !== undefined ? `${biomechanics.smoothed.leftHip}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.leftHip !== null && biomechanics?.raw.leftHip !== undefined ? `${biomechanics.raw.leftHip}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Shoulder-Hip-Knee</div>
              </div>

              {/* Right Hip */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Right Hip</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightHip !== null && biomechanics?.smoothed.rightHip !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.rightHip !== null && biomechanics?.smoothed.rightHip !== undefined ? `${biomechanics.smoothed.rightHip}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.rightHip !== null && biomechanics?.raw.rightHip !== undefined ? `${biomechanics.raw.rightHip}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Shoulder-Hip-Knee</div>
              </div>

              {/* Left Elbow */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Left Elbow</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.leftElbow !== null && biomechanics?.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.leftElbow !== null && biomechanics?.raw.leftElbow !== undefined ? `${biomechanics.raw.leftElbow}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Shoulder-Elbow-Wrist</div>
              </div>

              {/* Right Elbow */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Right Elbow</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.rightElbow !== null && biomechanics?.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.rightElbow !== null && biomechanics?.raw.rightElbow !== undefined ? `${biomechanics.raw.rightElbow}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Shoulder-Elbow-Wrist</div>
              </div>

              {/* Torso Inclination */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
                <div className="text-[10px] font-mono uppercase text-zinc-400">Torso Incline</div>
                <div className="my-2">
                  <div className={`text-xl font-mono font-bold ${biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? 'text-[#d4ff00]' : 'text-zinc-500'}`}>
                    {biomechanics?.smoothed.torsoInclination !== null && biomechanics?.smoothed.torsoInclination !== undefined ? `${biomechanics.smoothed.torsoInclination}°` : '--'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Raw: {biomechanics?.raw.torsoInclination !== null && biomechanics?.raw.torsoInclination !== undefined ? `${biomechanics.raw.torsoInclination}°` : '--'}
                  </div>
                </div>
                <div className="text-[10px] text-zinc-400 border-t border-white/5 pt-1">Relative to vertical</div>
              </div>
            </div>
          )}
        </div>

        {/* Real-time Feedback Banner */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/[0.03] border border-white/10 text-zinc-400">
              <Info className="w-4 h-4 text-zinc-500" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                Live Biomechanical Kinematics Feedback
              </div>
              <div className="text-xs font-mono text-zinc-400 mt-0.5">
                {(() => {
                  if (poseState.status !== 'pose-detected') {
                    if (poseState.status === 'no-person') return 'No person detected in camera frame — step into the view';
                    if (poseState.status === 'loading-model') return 'Loading MediaPipe Pose Landmarker model…';
                    if (poseState.status === 'error') return poseState.errorMessage || 'Pose detection error occurred';
                    return 'Start camera to activate real-time biomechanical telemetry';
                  }
                  if (!biomechanics) return 'Calculating joint kinematics from MediaPipe landmarks…';

                  const norm = normalizeExerciseSlug(selectedSlug);
                  if (norm === 'squats') {
                    const lk = biomechanics.smoothed.leftKnee !== null && biomechanics.smoothed.leftKnee !== undefined ? `${biomechanics.smoothed.leftKnee}°` : '--';
                    const rk = biomechanics.smoothed.rightKnee !== null && biomechanics.smoothed.rightKnee !== undefined ? `${biomechanics.smoothed.rightKnee}°` : '--';
                    const depth = biomechanics.exercise.squatDepthStage ? `Depth: ${biomechanics.exercise.squatDepthStage.toUpperCase()}` : 'Depth: Tracking';
                    const both = biomechanics.exercise.isBothKneesVisible ? 'Bilateral Tracking' : 'Unilateral (One side occluded)';
                    return `Squat Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${lk} · Right: ${rk} · ${depth} · ${both}`;
                  }
                  if (norm === 'pushups') {
                    const le = biomechanics.smoothed.leftElbow !== null && biomechanics.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--';
                    const re = biomechanics.smoothed.rightElbow !== null && biomechanics.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--';
                    const align = biomechanics.exercise.pushupAlignmentState ? `Alignment: ${biomechanics.exercise.pushupAlignmentState.toUpperCase()}` : 'Plank Tracking';
                    return `Push-up Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${le} · Right: ${re} · ${align}`;
                  }
                  if (norm === 'bicep_curls') {
                    const le = biomechanics.smoothed.leftElbow !== null && biomechanics.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--';
                    const re = biomechanics.smoothed.rightElbow !== null && biomechanics.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--';
                    const torso = biomechanics.exercise.torsoStability === 'excessive_lean' ? 'Torso: EXCESSIVE SWING' : 'Torso: Stable Upright';
                    return `Bicep Curl Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${le} · Right: ${re} · ${torso}`;
                  }
                  if (norm === 'lunges') {
                    const lk = biomechanics.smoothed.leftKnee !== null && biomechanics.smoothed.leftKnee !== undefined ? `${biomechanics.smoothed.leftKnee}°` : '--';
                    const rk = biomechanics.smoothed.rightKnee !== null && biomechanics.smoothed.rightKnee !== undefined ? `${biomechanics.smoothed.rightKnee}°` : '--';
                    const depth = biomechanics.exercise.lungeDepthStage ? `Depth: ${biomechanics.exercise.lungeDepthStage.toUpperCase()}` : 'Depth: Tracking';
                    return `Lunge Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${lk} · Right: ${rk} · ${depth}`;
                  }
                  if (norm === 'shoulder_press') {
                    const le = biomechanics.smoothed.leftElbow !== null && biomechanics.smoothed.leftElbow !== undefined ? `${biomechanics.smoothed.leftElbow}°` : '--';
                    const re = biomechanics.smoothed.rightElbow !== null && biomechanics.smoothed.rightElbow !== undefined ? `${biomechanics.smoothed.rightElbow}°` : '--';
                    const sym = biomechanics.exercise.armSymmetryDiffDeg !== null && biomechanics.exercise.armSymmetryDiffDeg !== undefined ? `Symmetry Δ: ${biomechanics.exercise.armSymmetryDiffDeg}°` : 'Symmetry: Tracking';
                    return `Shoulder Press Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${le} · Right: ${re} · ${sym}`;
                  }
                  if (norm === 'lateral_raises') {
                    const ls = biomechanics.smoothed.leftShoulder !== null && biomechanics.smoothed.leftShoulder !== undefined ? `${biomechanics.smoothed.leftShoulder}°` : '--';
                    const rs = biomechanics.smoothed.rightShoulder !== null && biomechanics.smoothed.rightShoulder !== undefined ? `${biomechanics.smoothed.rightShoulder}°` : '--';
                    const stage = biomechanics.exercise.raiseStage ? `Raise: ${biomechanics.exercise.raiseStage.toUpperCase()}` : 'Raise: Tracking';
                    return `Lateral Raise Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Left: ${ls} · Right: ${rs} · ${stage}`;
                  }
                  if (norm === 'jumping_jacks') {
                    const ls = biomechanics.smoothed.leftShoulder !== null && biomechanics.smoothed.leftShoulder !== undefined ? `${biomechanics.smoothed.leftShoulder}°` : '--';
                    const ratio = biomechanics.exercise.legSeparationRatio !== null && biomechanics.exercise.legSeparationRatio !== undefined ? `${biomechanics.exercise.legSeparationRatio.toFixed(2)}x` : '--';
                    return `Jumping Jack Engine · ${repState.count} Reps · Phase: ${repState.currentPhase} (${repState.progressPercent}%) · Arm Elev: ${ls} · Leg Ratio: ${ratio}`;
                  }
                  if (norm === 'plank') {
                    const align = biomechanics.smoothed.bodyAlignment !== null && biomechanics.smoothed.bodyAlignment !== undefined ? `${biomechanics.smoothed.bodyAlignment}°` : '--';
                    const holdSecs = Math.floor(repState.holdDurationMs / 1000);
                    return `Plank Engine · ${holdSecs}s Hold · State: ${repState.currentPhase} · Body Alignment: ${align}`;
                  }
                  return `Tracking ${poseState.landmarkCount} landmarks at ${poseState.fps} FPS · ${repState.count} Reps counted`;
                })()}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-zinc-500 font-mono flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${poseStatusColor()}`} />
            {poseState.status === 'pose-detected'
              ? `Active · ${poseState.confidence}% confidence`
              : `Status: ${poseStatusLabel()}`}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
