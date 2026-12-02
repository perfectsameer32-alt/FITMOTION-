import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  User as UserIcon,
  Send,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
  Clock,
  Target,
  Dumbbell,
  Activity,
  ShieldCheck,
  BatteryCharging,
  TrendingUp,
  Play,
  Camera,
  Info,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Exercise } from '../types/database';
import { WorkoutSessionWithLogs } from '../lib/workoutService';
import {
  askFitnessAssistant,
  AssistantChatTurn,
  AssistantServiceError,
  AssistantStructuredCard,
} from '../lib/fitnessAssistantService';
import { RecommendedNextWorkout } from '../lib/workoutRecommendationService';

interface FitnessAssistantProps {
  exercises: Exercise[];
  sessions: WorkoutSessionWithLogs[];
  onStartRecommendedWorkout?: (workout: RecommendedNextWorkout) => void;
  onStartAITrackedExercise?: (slug: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  cards?: AssistantStructuredCard[];
  dataGrounded?: boolean;
  timestamp: string;
  model?: string;
}

const SUGGESTED_PROMPTS = [
  'Analyze my fitness progress.',
  'What should I train today?',
  'Review my recent workouts.',
  'Am I ready for progressive overload?',
  'Create a 30-minute workout.',
  'How can I improve my squat technique?',
];

export const FitnessAssistant: React.FC<FitnessAssistantProps> = ({
  exercises,
  sessions,
  onStartRecommendedWorkout,
  onStartAITrackedExercise,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    code: string;
    lastFailedPrompt: string;
  } | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, errorState]);

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSending) return;
    if (!user) {
      setErrorState({
        message: 'Please sign in to chat with your personalized AI Coach.',
        code: 'UNAUTHORIZED',
        lastFailedPrompt: trimmed,
      });
      return;
    }

    setErrorState(null);
    setInputValue('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const historyForBackend: AssistantChatTurn[] = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      const res = await askFitnessAssistant({
        userId: user.id,
        message: trimmed,
        history: historyForBackend,
        exercises,
        sessions,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        cards: res.cards,
        dataGrounded: res.dataGrounded,
        timestamp: new Date().toISOString(),
        model: res.model,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const code =
        err instanceof AssistantServiceError ? err.code : 'UNKNOWN_ERROR';
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to receive a response from the AI Coach.';
      setErrorState({
        message,
        code,
        lastFailedPrompt: trimmed,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const handleClearConversation = () => {
    setMessages([]);
    setErrorState(null);
  };

  const renderCard = (card: AssistantStructuredCard, idx: number) => {
    switch (card.type) {
      case 'workout_recommendation': {
        const w = card.workout;
        return (
          <div
            key={`card-rec-${idx}`}
            className="mt-3 p-4 rounded-2xl border border-[#d4ff00]/30 bg-black/50 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#d4ff00] font-bold">
                  {w.isDefaultBaseline ? 'Baseline Plan (Profile-Based)' : 'Recommended Workout'}
                </span>
                <h4 className="text-sm font-extrabold text-white font-display">{w.title}</h4>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-300">
                <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#d4ff00]" />
                  ~{w.estimatedDurationMinutes} min (est.)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 flex items-center gap-1">
                  <Target className="w-3 h-3 text-[#d4ff00]" />
                  {w.targetMuscleGroups.join(', ')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400">{w.explanation}</p>

            <div className="space-y-1.5">
              {w.exercises.map((item) => (
                <div
                  key={item.exercise.id}
                  className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Dumbbell className="w-3.5 h-3.5 text-[#d4ff00]" />
                    <span className="font-semibold text-white">{item.exercise.name}</span>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                        item.isAITracked
                          ? 'bg-[#d4ff00]/15 text-[#d4ff00]'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {item.isAITracked ? 'AI Tracked' : 'AI Coming Soon'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-300">
                    {item.sets} × {item.reps} · Rest {item.restSeconds}s
                  </span>
                </div>
              ))}
            </div>

            {onStartRecommendedWorkout && (
              <div className="pt-1 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onStartRecommendedWorkout(w)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#d4ff00] text-black text-xs font-bold hover:bg-[#bfe600] flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-black" />
                  <span>Start Workout</span>
                </button>
              </div>
            )}
          </div>
        );
      }

      case 'progress_summary':
        return (
          <div
            key={`card-prog-${idx}`}
            className="mt-3 p-4 rounded-2xl border border-white/10 bg-black/50 space-y-2.5"
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase">
              <span className="text-[#d4ff00] font-bold flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" />
                {card.dateRangeLabel}
              </span>
              <span className="text-zinc-500">Data-Backed Telemetry</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="text-[9px] font-mono uppercase text-zinc-500">Workouts</div>
                <div className="text-sm font-mono font-bold text-white">{card.completedWorkouts}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="text-[9px] font-mono uppercase text-zinc-500">Time</div>
                <div className="text-sm font-mono font-bold text-white">{card.totalTrainingMinutes}m</div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="text-[9px] font-mono uppercase text-zinc-500">Total Reps</div>
                <div className="text-sm font-mono font-bold text-[#d4ff00]">{card.totalReps}</div>
              </div>
              {typeof card.totalHoldSeconds === 'number' && card.totalHoldSeconds > 0 && (
                <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                  <div className="text-[9px] font-mono uppercase text-zinc-500">Hold Time</div>
                  <div className="text-sm font-mono font-bold text-emerald-400">{card.totalHoldSeconds}s</div>
                </div>
              )}
              <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="text-[9px] font-mono uppercase text-zinc-500">Avg Form</div>
                <div className="text-sm font-mono font-bold text-white">
                  {card.averageFormScore !== null ? `${card.averageFormScore}%` : '—'}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03] border border-white/5">
                <div className="text-[9px] font-mono uppercase text-zinc-500">Est. kcal</div>
                <div className="text-sm font-mono font-bold text-amber-300">~{card.estimatedCalories}</div>
              </div>
            </div>
          </div>
        );

      case 'recovery_status':
        return (
          <div
            key={`card-recov-${idx}`}
            className="mt-3 p-4 rounded-2xl border border-white/10 bg-black/50 space-y-2.5"
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase">
              <span className="text-[#d4ff00] font-bold flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5" />
                Estimated Muscle Recovery
              </span>
              <span className="text-zinc-500">Heuristic Estimate</span>
            </div>
            {card.items.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No completed workouts logged yet to estimate muscle recovery.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {card.items.slice(0, 6).map((item) => (
                  <div
                    key={item.muscleGroup}
                    className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{item.muscleGroup}</div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {item.hoursSinceLastTrained !== null
                          ? `${item.hoursSinceLastTrained}h since last session`
                          : 'No recent logs'}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-200">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[10px] text-zinc-500">{card.disclaimer}</p>
          </div>
        );

      case 'progression_suggestions':
        return (
          <div
            key={`card-overload-${idx}`}
            className="mt-3 p-4 rounded-2xl border border-white/10 bg-black/50 space-y-2"
          >
            <div className="text-[10px] font-mono uppercase text-[#d4ff00] font-bold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              Progressive Overload Targets
            </div>
            {card.items.map((p) => (
              <div
                key={p.exerciseId}
                className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{p.exerciseName}</span>
                  <span className="text-[10px] font-mono text-[#d4ff00]">{p.actionLabel}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  Current: {p.currentPerformance} → Target: <strong className="text-zinc-200">{p.suggestedTarget}</strong>
                </div>
              </div>
            ))}
          </div>
        );

      case 'form_focus':
        return (
          <div
            key={`card-form-${idx}`}
            className="mt-3 p-4 rounded-2xl border border-white/10 bg-black/50 space-y-2"
          >
            <div className="text-[10px] font-mono uppercase text-[#d4ff00] font-bold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              AI-Tracked Form Telemetry
            </div>
            {card.items.map((f) => (
              <div
                key={f.exerciseId}
                className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-bold text-white">{f.exerciseName}</span>
                  <span className="text-[11px] font-mono text-zinc-400 ml-2">
                    Latest: {f.latestFormScore ?? '—'}% · Avg: {f.averageFormScore ?? '—'}%
                  </span>
                </div>
                {onStartAITrackedExercise && (
                  <button
                    type="button"
                    onClick={() => onStartAITrackedExercise(f.slug)}
                    className="text-[11px] font-semibold text-[#d4ff00] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Open AI Studio</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        );
    }
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0e0e12] shadow-2xl overflow-hidden flex flex-col h-[760px] max-h-[82vh]">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0c0c10]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#d4ff00]/15 border border-[#d4ff00]/30 flex items-center justify-center text-[#d4ff00]">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-white font-display">
                FITMOTION {t('coach.title')}
              </h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/30">
                Grounded Telemetry
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {t('coach.subtitle')}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearConversation}
            className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-zinc-300 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Chat</span>
          </button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#d4ff00]/10 border border-[#d4ff00]/30 flex items-center justify-center text-[#d4ff00]">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-white font-display">
                Your Personalized Training &amp; Telemetry Coach
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Connected to your authenticated Supabase profile, {exercises.length}-exercise catalog, and {sessions.filter((s) => Boolean(s.completed_at)).length} completed workout{sessions.filter((s) => Boolean(s.completed_at)).length === 1 ? '' : 's'}.
              </p>
            </div>

            {/* Suggested Question Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-[#d4ff00]/15 border border-white/10 hover:border-[#d4ff00]/40 text-xs text-zinc-200 hover:text-[#d4ff00] transition-all cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.role === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                    msg.role === 'user'
                      ? 'bg-white/[0.06] border-white/15 text-white'
                      : 'bg-[#d4ff00]/15 border-[#d4ff00]/30 text-[#d4ff00]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <UserIcon className="w-4 h-4" />
                  ) : (
                    <Bot className="w-4 h-4" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#d4ff00] text-black font-medium'
                      : 'bg-white/[0.04] border border-white/10 text-zinc-200'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="flex flex-wrap items-center gap-2 mb-2 text-[10px] font-mono uppercase">
                      <span className="px-2 py-0.5 rounded-full bg-[#d4ff00]/10 text-[#d4ff00] border border-[#d4ff00]/25">
                        {msg.dataGrounded ? 'Data-Backed Answer' : 'General Fitness Guidance'}
                      </span>
                      {msg.model && (
                        <span className="text-zinc-500">{msg.model}</span>
                      )}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.cards && msg.cards.map((card, i) => renderCard(card, i))}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#d4ff00]/15 border border-[#d4ff00]/30 flex items-center justify-center text-[#d4ff00]">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 text-xs text-zinc-300 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-[#d4ff00] animate-spin" />
                  <span>Analyzing your verified training telemetry…</span>
                </div>
              </div>
            )}

            {errorState && (
              <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-white">AI Coach Request Failed</div>
                    <p className="mt-0.5">{errorState.message}</p>
                    {errorState.code === 'PROVIDER_NOT_CONFIGURED' && (
                      <p className="text-[11px] text-amber-300 mt-1 flex items-center gap-1">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        Deploy the `ai-fitness-coach` Edge Function and set `GEMINI_API_KEY` in Supabase secrets.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => sendMessage(errorState.lastFailedPrompt)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            <div ref={scrollEndRef} />
          </>
        )}
      </div>

      {/* Input Bar */}
      <div className="p-4 border-t border-white/10 bg-[#0c0c10]">
        <div className="flex items-end gap-3">
          <textarea
            rows={1}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('coach.placeholder')}
            disabled={isSending}
            className="flex-1 resize-none rounded-2xl bg-black/50 border border-white/15 px-4 py-3 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => sendMessage(inputValue)}
            disabled={isSending || !inputValue.trim()}
            className="px-4 py-3 rounded-2xl bg-[#d4ff00] text-black font-bold text-xs hover:bg-[#bfe600] active:scale-[0.98] transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{t('coach.send')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
