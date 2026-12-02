// Supabase Edge Function: ai-fitness-coach
// Runtime: Deno
// Required Secrets:
//   - SUPABASE_URL (automatically provided by Supabase)
//   - SUPABASE_ANON_KEY (automatically provided by Supabase)
//   - GEMINI_API_KEY (set via `supabase secrets set GEMINI_API_KEY=...`)
// Optional Secret:
//   - GEMINI_MODEL (defaults to 'gemini-2.5-flash')

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  AI_TRACKED_EXERCISES_SUPPORTED,
  DbGoal,
  DbPreferences,
  DbWorkoutSession,
  PeriodKey,
  aggregateVerifiedPeriod,
  buildRecentCompletedSessionsForPeriod,
  computeServerGoalProgress,
  computeServerMuscleFrequencyAndRecovery,
  computeServerPersonalRecords,
  computeServerWeeklyConsistency,
} from './coachAnalytics.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_MESSAGE_CHARS = 1500;
const MAX_HISTORY_ITEMS = 10;
const MAX_CONTEXT_CHARS = 35000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const GEMINI_TIMEOUT_MS = 20_000;

const userRateMap = new Map<string, number[]>();

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface RequestPayload {
  message?: string;
  history?: ChatTurn[];
  intent?: string;
  requestedPeriod?: PeriodKey;
}

class GeminiUpstreamError extends Error {
  status: number;
  code: string;
  userMessage: string;

  constructor(status: number, code: string, userMessage: string) {
    super(userMessage);
    this.status = status;
    this.code = code;
    this.userMessage = userMessage;
  }
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const timestamps = (userRateMap.get(userId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    userRateMap.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  userRateMap.set(userId, timestamps);
  return true;
}

function buildSystemPrompt(): string {
  return [
    'You are the FITMOTION AI Fitness Coach.',
    'You are a knowledgeable, supportive fitness guidance assistant—NOT a medical professional.',
    '',
    'STRICT GROUNDING & HONESTY RULES:',
    '1. Base all personal statistics strictly on SERVER_VERIFIED_METRICS, SERVER_PERSONAL_RECORDS, SERVER_MUSCLE_RECOVERY, SERVER_WEEKLY_CONSISTENCY, and SERVER_GOAL_PROGRESS provided in this request.',
    '2. Always state the exact date window from SERVER_VERIFIED_METRICS.periodLabel (e.g. "All Time (Completed)", "Last 30 Days (Completed)", or "Last 7 Days (Completed)"). Never mix a 7-day narrative with 30-day or all-time numbers.',
    '3. Never invent workout counts, weights, repetitions, hold durations, form scores, or dates.',
    '4. Timed holds (Forearm Plank and Yoga poses) are measured in seconds (`totalHoldSeconds` / `hold_duration_seconds`), NEVER as repetitions.',
    '5. If SERVER_VERIFIED_METRICS.incompleteSessionsCount > 0 and the user asks why totals differ, explain clearly that incomplete (unfinished) sessions are excluded from completed workout counts.',
    '6. Clearly distinguish MEASURED data (completed workouts, reps, hold seconds, weights, form scores, PRs) from ESTIMATES (estimated calories burned, ~48h muscle recovery heuristic).',
    '7. Real-time AI camera pose tracking is supported ONLY for the 14 slugs in `ai_tracked_exercises_supported` (8 gym exercises: squats, pushups, bicep_curls, lunges, overhead/dumbbell shoulder press, lateral raises, jumping jacks, forearm plank; and 5 yoga poses: tree pose, warrior II, downward facing dog, cobra pose, child\'s pose). Never claim any other exercise has live camera tracking.',
    '',
    'SAFETY RULES:',
    '- Never diagnose injuries or medical conditions.',
    '- Never recommend training through pain or injury; encourage appropriate professional assessment if the user reports pain, dizziness, or injury.',
    '- Avoid extreme diets, unsafe weight-loss claims, or dangerous training volumes.',
    '- Do not guarantee fitness outcomes.',
    '',
    'STYLE:',
    '- Give a concise, direct answer first, then supporting measurements and a brief explanation of why.',
    '- Ask one brief clarifying question if the user request is ambiguous.',
  ].join('\n');
}

async function callGeminiAdapter(params: {
  apiKey: string;
  model: string;
  userMessage: string;
  history: ChatTurn[];
  intent: string;
  serverVerifiedPayload: Record<string, unknown>;
}): Promise<{ reply: string; model: string }> {
  const { apiKey, model, userMessage, history, intent, serverVerifiedPayload } = params;

  const contents = [
    ...history.slice(-MAX_HISTORY_ITEMS).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content.slice(0, MAX_MESSAGE_CHARS) }],
    })),
    {
      role: 'user',
      parts: [
        {
          text: [
            `DETECTED_INTENT: ${intent}`,
            'SERVER_VERIFIED_DATA (JSON):',
            JSON.stringify(serverVerifiedPayload),
            '',
            `USER_QUESTION: ${userMessage}`,
          ].join('\n'),
        },
      ],
    },
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemPrompt() }],
        },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 750,
        },
      }),
    });
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GeminiUpstreamError(
        504,
        'UPSTREAM_TIMEOUT',
        'The AI Coach took too long to respond (20s timeout). Please try again.'
      );
    }
    throw new GeminiUpstreamError(
      502,
      'UPSTREAM_UNAVAILABLE',
      'Unable to connect to the AI Coach provider. Please try again shortly.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[ai-fitness-coach] Gemini upstream error:', response.status, errText.slice(0, 300));

    if (response.status === 429) {
      throw new GeminiUpstreamError(
        429,
        'UPSTREAM_RATE_LIMITED',
        'AI provider rate limit or quota reached. Please wait a moment and try again.'
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new GeminiUpstreamError(
        502,
        'PROVIDER_AUTH_ERROR',
        'AI provider authentication failed on the server. Verify GEMINI_API_KEY in Supabase Edge Function secrets.'
      );
    }
    if (response.status >= 500) {
      throw new GeminiUpstreamError(
        502,
        'UPSTREAM_UNAVAILABLE',
        'The AI provider is temporarily unavailable. Please try again in a few seconds.'
      );
    }
    throw new GeminiUpstreamError(
      502,
      `UPSTREAM_AI_ERROR_${response.status}`,
      'Unable to generate AI Coach response right now.'
    );
  }

  const data = await response.json();
  const replyText =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('')
      .trim() || '';

  if (!replyText) {
    throw new GeminiUpstreamError(
      502,
      'EMPTY_AI_RESPONSE',
      'The AI provider returned an empty response. Please rephrase and try again.'
    );
  }

  return { reply: replyText, model };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    // 1. Validate JWT and identify user from Supabase Auth
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Authentication required.', code: 'UNAUTHORIZED' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse(
        { error: 'Supabase environment not configured on edge runtime.', code: 'SERVER_MISCONFIGURED' },
        500
      );
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Invalid or expired session.', code: 'UNAUTHORIZED' }, 401);
    }

    // 2. Rate limiting per authenticated user
    if (!checkRateLimit(user.id)) {
      return jsonResponse(
        { error: 'Too many requests. Please wait a moment before asking again.', code: 'RATE_LIMITED' },
        429
      );
    }

    // 3. Validate request payload (ignore any client-supplied statistics)
    const body = (await req.json()) as RequestPayload;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      return jsonResponse({ error: 'Message cannot be empty.', code: 'INVALID_REQUEST' }, 400);
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return jsonResponse(
        { error: `Message exceeds ${MAX_MESSAGE_CHARS} character limit.`, code: 'PAYLOAD_TOO_LARGE' },
        413
      );
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is ChatTurn =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.content === 'string'
          )
          .slice(-MAX_HISTORY_ITEMS)
      : [];

    const requestedPeriod: PeriodKey =
      body.requestedPeriod === '7d' || body.requestedPeriod === '30d' || body.requestedPeriod === 'all'
        ? body.requestedPeriod
        : 'all';

    // 4. Server-side authoritative data retrieval under user's JWT + RLS
    const [profileRes, goalsRes, prefsRes, sessionsRes] = await Promise.all([
      supabaseClient
        .from('profiles')
        .select('fitness_level, fitness_goal, preferred_workout')
        .eq('id', user.id)
        .maybeSingle(),
      supabaseClient
        .from('fitness_goals')
        .select('goal_type, target_value, current_value, target_date')
        .eq('user_id', user.id),
      supabaseClient
        .from('workout_preferences')
        .select('preferred_categories, workout_days, session_duration_minutes, equipment_available')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabaseClient
        .from('workout_sessions')
        .select('id, user_id, title, category, duration_seconds, calories_burned_est, average_form_score, started_at, completed_at, workout_logs(id, session_id, exercise_id, set_number, reps_completed, weight_kg, form_score, form_feedback_summary, created_at, exercise:exercises(name, slug, primary_muscle_group))')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false }),
    ]);

    if (sessionsRes.error) {
      console.error('[ai-fitness-coach] Failed to query sessions:', sessionsRes.error.message);
      return jsonResponse(
        { error: 'Unable to retrieve your workout records.', code: 'DB_QUERY_FAILED' },
        500
      );
    }

    const dbSessions = (sessionsRes.data as unknown as DbWorkoutSession[]) || [];
    const dbGoals = (goalsRes.data as unknown as DbGoal[]) || [];
    const dbPrefs = (prefsRes.data as unknown as DbPreferences | null) ?? null;
    const nowMs = Date.now();

    const verifiedMetrics = aggregateVerifiedPeriod(dbSessions, requestedPeriod, nowMs);
    const completedAllTime = dbSessions.filter((s) => Boolean(s.completed_at));
    const verifiedPRs = computeServerPersonalRecords(completedAllTime);
    const verifiedRecovery = computeServerMuscleFrequencyAndRecovery(dbSessions, nowMs);
    const verifiedConsistency = computeServerWeeklyConsistency(dbSessions, dbPrefs, nowMs);
    const verifiedGoalProgress = computeServerGoalProgress(dbGoals, nowMs);
    const recentCompletedSessions = buildRecentCompletedSessionsForPeriod(
      dbSessions,
      requestedPeriod,
      nowMs,
      6
    );

    const serverVerifiedPayload: Record<string, unknown> = {
      SERVER_VERIFIED_METRICS: verifiedMetrics,
      SERVER_PERSONAL_RECORDS: verifiedPRs,
      SERVER_MUSCLE_RECOVERY: verifiedRecovery,
      SERVER_WEEKLY_CONSISTENCY: verifiedConsistency,
      SERVER_GOAL_PROGRESS: verifiedGoalProgress,
      profile: profileRes.data ?? null,
      workout_preferences: dbPrefs,
      recent_completed_sessions: recentCompletedSessions,
      ai_tracked_exercises_supported: AI_TRACKED_EXERCISES_SUPPORTED,
    };

    if (JSON.stringify(serverVerifiedPayload).length > MAX_CONTEXT_CHARS) {
      delete serverVerifiedPayload.recent_completed_sessions;
    }

    // 5. Verify server-side AI provider secret
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';

    if (!geminiApiKey) {
      return jsonResponse(
        {
          error:
            'AI Coach provider is not configured on the server. Set GEMINI_API_KEY in Supabase Edge Function secrets to enable live conversational AI.',
          code: 'PROVIDER_NOT_CONFIGURED',
        },
        503
      );
    }

    // 6. Call modular Gemini adapter
    const result = await callGeminiAdapter({
      apiKey: geminiApiKey,
      model: geminiModel,
      userMessage: message,
      history,
      intent: typeof body.intent === 'string' ? body.intent : 'general',
      serverVerifiedPayload,
    });

    return jsonResponse({
      reply: result.reply,
      model: result.model,
      provider: 'gemini',
      verifiedMetrics,
      verifiedRecovery,
      verifiedPRs,
      verifiedConsistency,
      verifiedGoalProgress,
    });
  } catch (err: unknown) {
    if (err instanceof GeminiUpstreamError) {
      return jsonResponse({ error: err.userMessage, code: err.code }, err.status);
    }
    console.error('[ai-fitness-coach] Unhandled error:', err);
    return jsonResponse(
      { error: 'Unable to process AI Coach request right now. Please try again.', code: 'INTERNAL_ERROR' },
      500
    );
  }
});
