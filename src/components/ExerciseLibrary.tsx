import React, { useState, useEffect, useMemo } from 'react';
import {
  Dumbbell,
  Search,
  Filter,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Plus,
  Camera,
  Clock,
  X,
  AlertTriangle,
  CheckCircle2,
  Info,
  Wind,
  ShieldAlert,
  ChevronRight,
  Film,
  Sparkles,
} from 'lucide-react';
import { Exercise } from '../types/database';
import { workoutService } from '../lib/workoutService';
import { useLanguage } from '../contexts/LanguageContext';
import {
  getExerciseAICompatibility,
  getExerciseEquipmentList,
  getExerciseTrainingGroup,
  parseExerciseInstructions,
} from '../data/aiExerciseCompatibility';
import { getExerciseVideoConfig } from '../data/exerciseVideos';
import { getYogaPoseMetadata } from '../data/yogaExercises';
import { ExerciseDemoVideo } from './ExerciseDemoVideo';

interface ExerciseLibraryProps {
  onSelectExercise?: (exercise: Exercise) => void;
  selectedExerciseIds?: string[];
}

const TRAINING_GROUPS = [
  'All',
  'Yoga',
  'Chest',
  'Back',
  'Shoulders',
  'Legs',
  'Glutes',
  'Biceps',
  'Triceps',
  'Core',
  'Cardio',
  'Full Body',
] as const;

export const ExerciseLibrary: React.FC<ExerciseLibraryProps> = ({
  onSelectExercise,
  selectedExerciseIds = [],
}) => {
  const { t } = useLanguage();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTrainingGroup, setSelectedTrainingGroup] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('all');
  const [aiOnlyFilter, setAiOnlyFilter] = useState<boolean>(false);

  // Detail modal
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadExercises = async () => {
      setLoading(true);
      setError(null);
      const { data, error: fetchErr } = await workoutService.getExercises();
      if (!mounted) return;
      if (fetchErr) {
        setError(fetchErr);
      } else {
        setExercises(data || []);
      }
      setLoading(false);
    };

    loadExercises();
    return () => {
      mounted = false;
    };
  }, []);

  const dbCategories = ['all', 'strength', 'calisthenics', 'mobility', 'hiit', 'yoga'];
  const difficulties = ['all', 'beginner', 'intermediate', 'advanced'];

  const primaryMuscles = useMemo(() => {
    const set = new Set<string>();
    for (const ex of exercises) {
      if (ex.primary_muscle_group) set.add(ex.primary_muscle_group);
    }
    return ['all', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      const yogaMeta = getYogaPoseMetadata(ex);
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.primary_muscle_group.toLowerCase().includes(q) ||
        (yogaMeta?.sanskritName.toLowerCase().includes(q) ?? false) ||
        (ex.secondary_muscles && ex.secondary_muscles.some((m) => m.toLowerCase().includes(q)));

      const matchesGroup =
        selectedTrainingGroup === 'All' ||
        getExerciseTrainingGroup(ex).toLowerCase() === selectedTrainingGroup.toLowerCase();

      const matchesCategory = selectedCategory === 'all' || ex.category === selectedCategory;
      const matchesDifficulty =
        selectedDifficulty === 'all' || ex.difficulty_level === selectedDifficulty;
      const matchesMuscle =
        selectedMuscle === 'all' || ex.primary_muscle_group === selectedMuscle;

      const aiInfo = getExerciseAICompatibility(ex.slug);
      const matchesAi = !aiOnlyFilter || aiInfo.status === 'supported';

      return (
        matchesSearch &&
        matchesGroup &&
        matchesCategory &&
        matchesDifficulty &&
        matchesMuscle &&
        matchesAi
      );
    });
  }, [
    exercises,
    searchQuery,
    selectedTrainingGroup,
    selectedCategory,
    selectedDifficulty,
    selectedMuscle,
    aiOnlyFilter,
  ]);

  const aiSupportedCount = useMemo(
    () => exercises.filter((ex) => getExerciseAICompatibility(ex.slug).status === 'supported').length,
    [exercises]
  );

  const getDifficultyBadge = (level: string | null) => {
    switch (level) {
      case 'beginner':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'intermediate':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'advanced':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      default:
        return 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20';
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedTrainingGroup('All');
    setSelectedCategory('all');
    setSelectedDifficulty('all');
    setSelectedMuscle('all');
    setAiOnlyFilter(false);
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0e0e12] p-6 sm:p-7 shadow-2xl relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#d4ff00] bg-[#d4ff00]/10 border border-[#d4ff00]/30 px-2 py-0.5 rounded-full">
              {t('library.badge')}
            </span>
            <span className="text-xs text-zinc-400 font-mono">
              {filteredExercises.length} of {exercises.length}{' '}
              {exercises.length === 1 ? 'Exercise' : 'Exercises'}
            </span>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
              {aiSupportedCount} {t('library.aiSupported')}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white font-display">
            {t('library.title')}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            {t('library.subtitle')}
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('library.searchPlaceholder')}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] transition-colors"
          />
        </div>
      </div>

      {/* Training Group Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4 border-b border-white/5 scrollbar-none">
        <Filter className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        {TRAINING_GROUPS.map((group) => (
          <button
            key={group}
            type="button"
            onClick={() => setSelectedTrainingGroup(group)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedTrainingGroup === group
                ? 'bg-[#d4ff00] text-black shadow-[0_0_15px_rgba(212,255,0,0.2)]'
                : 'bg-white/[0.03] text-zinc-400 border border-white/5 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {group}
          </button>
        ))}
      </div>

      {/* Secondary Filter Row: Category, Difficulty, Muscle Group, AI Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <select
          aria-label="Filter by discipline category"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-[#d4ff00] capitalize cursor-pointer"
        >
          {dbCategories.map((cat) => (
            <option key={cat} value={cat} className="bg-[#0e0e12] text-white">
              {cat === 'all' ? 'All Disciplines' : cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={selectedDifficulty}
          onChange={(e) => setSelectedDifficulty(e.target.value)}
          className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-[#d4ff00] capitalize cursor-pointer"
        >
          {difficulties.map((diff) => (
            <option key={diff} value={diff} className="bg-[#0e0e12] text-white">
              {diff === 'all' ? 'All Difficulties' : diff}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by primary muscle group"
          value={selectedMuscle}
          onChange={(e) => setSelectedMuscle(e.target.value)}
          className="px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-[#d4ff00] cursor-pointer"
        >
          {primaryMuscles.map((muscle) => (
            <option key={muscle} value={muscle} className="bg-[#0e0e12] text-white">
              {muscle === 'all' ? 'All Primary Muscles' : muscle}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setAiOnlyFilter((prev) => !prev)}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            aiOnlyFilter
              ? 'bg-[#d4ff00]/15 border-[#d4ff00]/40 text-[#d4ff00]'
              : 'bg-black/40 border-white/10 text-zinc-400 hover:text-white'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{aiOnlyFilter ? 'AI Tracked Only (ON)' : 'AI Tracked Only'}</span>
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 text-[#d4ff00] animate-spin" />
          <span className="text-xs font-mono uppercase text-zinc-400 tracking-wider">
            Loading catalog from Supabase...
          </span>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-5 rounded-2xl border border-red-500/30 bg-red-500/10 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-white">Could not load exercise catalog</h4>
            <p className="text-xs text-red-300 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredExercises.length === 0 && (
        <div className="py-16 text-center space-y-3">
          <Dumbbell className="w-10 h-10 text-zinc-600 mx-auto" />
          <h4 className="text-sm font-bold text-white">No exercises match these filters</h4>
          <p className="text-xs text-zinc-400">
            Try clearing your search or broadening your category/difficulty filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Exercise Grid */}
      {!loading && !error && filteredExercises.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExercises.map((exercise) => {
            const isSelected = selectedExerciseIds.includes(exercise.id);
            const aiInfo = getExerciseAICompatibility(exercise.slug);
            const trainingGroup = getExerciseTrainingGroup(exercise);
            const parsed = parseExerciseInstructions(exercise.instructions);

            return (
              <div
                key={exercise.id}
                className={`rounded-2xl border transition-all p-5 flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#d4ff00] bg-[#d4ff00]/[0.04]'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${getDifficultyBadge(
                          exercise.difficulty_level
                        )}`}
                      >
                        {exercise.difficulty_level || 'General'}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.04] text-zinc-300 border border-white/10">
                        {trainingGroup}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">
                      {exercise.category}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-white font-display mb-1.5">
                    {exercise.name}
                  </h3>

                  {/* AI Compatibility & Demo Indicator */}
                  <div className="mb-3 flex flex-wrap items-center gap-1.5">
                    {aiInfo.status === 'supported' ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30">
                        <Camera className="w-3 h-3" />
                        {aiInfo.badgeLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 border border-zinc-700/70">
                        <Clock className="w-3 h-3" />
                        {aiInfo.badgeLabel}
                      </span>
                    )}
                    {getExerciseVideoConfig(exercise.slug, exercises)?.status === 'verified' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        <Film className="w-3 h-3" />
                        Shorts
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs mb-3">
                    <div className="flex items-center gap-1.5 text-zinc-400">
                      <span className="text-zinc-500">Primary:</span>
                      <strong className="text-zinc-200">{exercise.primary_muscle_group}</strong>
                    </div>
                    {exercise.secondary_muscles && exercise.secondary_muscles.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {exercise.secondary_muscles.slice(0, 3).map((muscle) => (
                          <span
                            key={muscle}
                            className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.03] text-zinc-400 border border-white/5"
                          >
                            {muscle}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {parsed.rawText && (
                    <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2 mt-2">
                      {parsed.executionSteps || parsed.rawText}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-white/5 space-y-2">
                  <button
                    type="button"
                    onClick={() => setDetailExercise(exercise)}
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-white/[0.03] hover:bg-white/[0.08] text-zinc-200 border border-white/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>View Demo &amp; Details</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  {onSelectExercise && (
                    <button
                      type="button"
                      onClick={() => onSelectExercise(exercise)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#d4ff00] text-black font-bold'
                          : 'bg-white/[0.04] text-white hover:bg-[#d4ff00] hover:text-black border border-white/10'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Selected in Workout</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to Active Workout</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Exercise Detail Modal */}
      {detailExercise && (() => {
        const parsed = parseExerciseInstructions(detailExercise.instructions);
        const aiInfo = getExerciseAICompatibility(detailExercise.slug);
        const equipment = getExerciseEquipmentList(detailExercise);
        const trainingGroup = getExerciseTrainingGroup(detailExercise);
        const videoConfig = getExerciseVideoConfig(detailExercise.slug, exercises);
        const yogaMeta = getYogaPoseMetadata(detailExercise);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setDetailExercise(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0e0e12] p-6 sm:p-7 shadow-2xl space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full border ${getDifficultyBadge(
                        detailExercise.difficulty_level
                      )}`}
                    >
                      {detailExercise.difficulty_level || 'General'}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 border border-white/10">
                      {trainingGroup} · {detailExercise.category}
                    </span>
                    {yogaMeta?.sanskritName && (
                      <span className="text-[10px] font-mono italic px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        {yogaMeta.sanskritName}
                      </span>
                    )}
                    {aiInfo.status === 'supported' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30">
                        <Camera className="w-3 h-3" />
                        {aiInfo.badgeLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                        <Clock className="w-3 h-3" />
                        {aiInfo.badgeLabel}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white font-display">
                    {detailExercise.name}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Primary: <strong className="text-white">{detailExercise.primary_muscle_group}</strong>
                    {detailExercise.secondary_muscles?.length
                      ? ` · Secondary: ${detailExercise.secondary_muscles.join(', ')}`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailExercise(null)}
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Prominent YouTube Shorts Demonstration Video */}
              <ExerciseDemoVideo
                videoConfig={videoConfig}
                exerciseName={detailExercise.name}
              />

              {/* AI Compatibility Banner */}
              <div
                className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                  aiInfo.status === 'supported'
                    ? 'bg-[#d4ff00]/[0.06] border-[#d4ff00]/30 text-zinc-200'
                    : 'bg-white/[0.02] border-white/10 text-zinc-400'
                }`}
              >
                <Info
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    aiInfo.status === 'supported' ? 'text-[#d4ff00]' : 'text-zinc-500'
                  }`}
                />
                <div>
                  <div className="font-semibold text-white">{aiInfo.badgeLabel}</div>
                  <p className="mt-0.5 leading-relaxed">{aiInfo.description}</p>
                </div>
              </div>

              {/* Yoga Overview: Description, Hold Duration & Benefits */}
              {yogaMeta && (
                <div className="space-y-3 text-xs">
                  {yogaMeta.description && (
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                      <p className="text-zinc-300 leading-relaxed">{yogaMeta.description}</p>
                      <div className="mt-2 pt-2 border-t border-white/5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#d4ff00]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Recommended Hold: {yogaMeta.recommendedHoldDuration}</span>
                      </div>
                    </div>
                  )}

                  {yogaMeta.benefits.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/[0.04] border border-emerald-500/20">
                      <div className="text-[10px] font-mono uppercase text-emerald-400 mb-1.5 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Key Benefits
                      </div>
                      <ul className="space-y-1 text-zinc-300 list-disc list-inside">
                        {yogaMeta.benefits.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Structured Instruction Sections */}
              <div className="space-y-3 text-xs">
                {parsed.startingPosition && (
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                    <div className="text-[10px] font-mono uppercase text-[#d4ff00] mb-1 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Starting Position
                    </div>
                    <p className="text-zinc-300 leading-relaxed">{parsed.startingPosition}</p>
                  </div>
                )}

                {(parsed.executionSteps || (!parsed.startingPosition && parsed.rawText)) && (
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                    <div className="text-[10px] font-mono uppercase text-[#d4ff00] mb-1 flex items-center gap-1.5">
                      <Dumbbell className="w-3.5 h-3.5" />
                      Execution Steps
                    </div>
                    <p className="text-zinc-300 leading-relaxed">
                      {parsed.executionSteps || parsed.rawText}
                    </p>
                  </div>
                )}

                {parsed.breathing && (
                  <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                    <div className="text-[10px] font-mono uppercase text-sky-400 mb-1 flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5" />
                      Breathing Guidance
                    </div>
                    <p className="text-zinc-300 leading-relaxed">{parsed.breathing}</p>
                  </div>
                )}

                {parsed.commonMistakes && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/[0.04] border border-amber-500/20">
                    <div className="text-[10px] font-mono uppercase text-amber-400 mb-1 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Common Mistakes
                    </div>
                    <p className="text-zinc-300 leading-relaxed">{parsed.commonMistakes}</p>
                  </div>
                )}

                {(parsed.safety || yogaMeta?.modifications) && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/[0.04] border border-rose-500/20 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-rose-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Safety &amp; Modifications
                    </div>
                    {parsed.safety && <p className="text-zinc-300 leading-relaxed">{parsed.safety}</p>}
                    {yogaMeta?.modifications && (
                      <p className="text-zinc-300 leading-relaxed">
                        <strong className="text-white">Modification:</strong> {yogaMeta.modifications}
                      </p>
                    )}
                  </div>
                )}

                {equipment.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[10px] font-mono uppercase text-zinc-500">Equipment:</span>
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

              {onSelectExercise && (
                <div className="pt-3 border-t border-white/10 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setDetailExercise(null)}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectExercise(detailExercise);
                      setDetailExercise(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Active Workout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
