// Supabase Edge Function: ai-fitness-coach
// Runtime: Deno
// Required Secrets:
//   - SUPABASE_URL (automatically provided by Supabase)
//   - SUPABASE_ANON_KEY (automatically provided by Supabase)
//   - GEMINI_API_KEY (set via `supabase secrets set GEMINI_API_KEY=...`)
// Optional Secret:
//   - GEMINI_MODEL (defaults to 'gemini-2.5-flash')

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const userRateMap = new Map<string, number[]>();

type PeriodKey = '7d' | '30d' | 'all';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface RequestPayload {
  message?: string;
  history?: ChatTurn[];
  intent?: string;
  requestedPeriod?: PeriodKey;
  groundedContext?: Record<string, unknown>;
}

interface DbWorkoutLog {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps_completed: number | null;
  weight_kg: number | null;
  form_score: number | null;
  form_feedback_summary: Record<string, unknown> | null;
  created_at: string;
  exercise?: {
    name?: string;
    slug?: string;
    primary_muscle_group?: string;
  } | null;
}

interface DbWorkoutSession {
  id: string;
  user_id: string;
  title: string;
  category: string;
  duration_seconds: number | null;
  calories_burned_est: number | null;
  average_form_score: number | null;
  started_at: string;
  completed_at: string | null;
  workout_logs?: DbWorkoutLog[] | null;
}

interface VerifiedPeriodSummary {
  periodKey: PeriodKey;
  periodLabel: string;
  completedWorkouts: number;
  totalTrainingMinutes: number;
  totalReps: number;
  averageFormScore: number | null;
  estimatedCalories: number;
  incompleteSessionsCount: number;
  incompleteSessionsReps: number;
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

function aggregateVerifiedPeriod(
  allSessions: DbWorkoutSession[],
  periodKey: PeriodKey,
  nowMs: number
): VerifiedPeriodSummary {
  const completedSessions = allSessions.filter((s) => Boolean(s.completed_at));
  const incompleteSessions = allSessions.filter((s) => !s.completed_at);

  let incompleteSessionsReps = 0;
  for (const s of incompleteSessions) {
    for (const l of s.workout_logs ?? []) {
      incompleteSessionsReps += Math.max(0, Number(l.reps_completed) || 0);
    }
  }

  const rangeDays = periodKey === '7d' ? 7 : periodKey === '30d' ? 30 : null;
  const cutoffMs = rangeDays !== null ? nowMs - rangeDays * MS_PER_DAY : null;

  const filtered =
    cutoffMs !== null
      ? completedSessions.filter((s) => {
          const ts = new Date(s.completed_at || s.started_at).getTime();
          return !Number.isNaN(ts) && ts >= cutoffMs && ts <= nowMs;
        })
      : completedSessions;

  const totalTrainingSeconds = filtered.reduce(
    (acc, s) => acc + Math.max(0, Number(s.duration_seconds) || 0),
    0
  );
  const estimatedCalories = Math.round(
    filtered.reduce((acc, s) => acc + Math.max(0, Number(s.calories_burned_est) || 0), 0)
  );

  let totalReps = 0;
  let validFormSum = 0;
  let validFormCount = 0;
  const seenLogIds = new Set<string>();

  for (const session of filtered) {
    const logs = session.workout_logs ?? [];
    let sessionHasScoredLog = false;

    for (const log of logs) {
      if (seenLogIds.has(log.id)) continue;
      seenLogIds.add(log.id);

      totalReps += Math.max(0, Number(log.reps_completed) || 0);
      if (typeof log.form_score === 'number' && !Number.isNaN(log.form_score)) {
        validFormSum += log.form_score;
        validFormCount += 1;
        sessionHasScoredLog = true;
      }
    }

    if (
      !sessionHasScoredLog &&
      typeof session.average_form_score === 'number' &&
      !Number.isNaN(session.average_form_score)
    ) {
      validFormSum += session.average_form_score;
      validFormCount += 1;
    }
  }

  const periodLabel =
    periodKey === '7d'
      ? 'Last 7 Days (Completed)'
      : periodKey === '30d'
        ? 'Last 30 Days (Completed)'
        : 'All Time (Completed)';

  return {
    periodKey,
    periodLabel,
    completedWorkouts: filtered.length,
    totalTrainingMinutes: Math.round(totalTrainingSeconds / 60),
    totalReps,
    averageFormScore: validFormCount > 0 ? Math.round(validFormSum / validFormCount) : null,
    estimatedCalories,
    incompleteSessionsCount: incompleteSessions.length,
    incompleteSessionsReps,
  };
}

function buildSystemPrompt(): string {
  return [
    'You are the FITMOTION AI Fitness Coach.',
    'You are a knowledgeable, supportive fitness guidance assistant—NOT a medical professional.',
    '',
    'STRICT GROUNDING & HONESTY RULES:',
    '1. Base all personal statistics strictly on SERVER_VERIFIED_METRICS provided in this request.',
    '2. Always state the exact date window from SERVER_VERIFIED_METRICS.periodLabel (e.g. "All Time", "Last 30 Days", or "Last 7 Days"). Never mix a 7-day text narrative with 30-day or all-time numbers.',
    '3. Never invent workout counts, weights, repetitions, form scores, or dates.',
    '4. If SERVER_VERIFIED_METRICS.incompleteSessionsCount > 0 and the user asks why totals differ or about unlogged reps, mention clearly that incomplete (unfinished) sessions are excluded from completed workout counts.',
    '5. Clearly distinguish MEASURED data (completed workouts, reps, weights, form scores) from ESTIMATES (estimated calories burned, ~48h muscle recovery heuristic) and ADVISORY RECOMMENDATIONS.',
    '6. Only three exercises support real-time AI camera pose tracking: squats, pushups, and bicep_curls. Never claim any other exercise has live camera tracking.',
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

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildSystemPrompt() }],
      },
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 700,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[ai-fitness-coach] Gemini upstream error:', response.status, errText.slice(0, 300));
    throw new Error(`UPSTREAM_AI_ERROR_${response.status}`);
  }

  const data = await response.json();
  const replyText =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? '')
      .join('')
      .trim() || '';

  if (!replyText) {
    throw new Error('EMPTY_AI_RESPONSE');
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

    // 3. Validate request payload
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
    const nowMs = Date.now();
    const verifiedMetrics = aggregateVerifiedPeriod(dbSessions, requestedPeriod, nowMs);

    const recentCompletedSessions = dbSessions
      .filter((s) => Boolean(s.completed_at))
      .slice(0, 6)
      .map((s) => ({
        title: s.title,
        category: s.category,
        completed_at: s.completed_at,
        duration_minutes: Math.round(Math.max(0, Number(s.duration_seconds) || 0) / 60),
        estimated_calories: Math.round(Math.max(0, Number(s.calories_burned_est) || 0)),
        average_form_score: s.average_form_score,
        exercises_logged: (s.workout_logs ?? []).map((l) => ({
          name: l.exercise?.name || 'Exercise',
          slug: l.exercise?.slug || '',
          set_number: l.set_number,
          reps_completed: l.reps_completed,
          weight_kg: l.weight_kg,
          form_score: l.form_score,
        })),
      }));

    // Merge only non-statistic advisory recommendations from client context (never trust client stats!)
    const clientCtx =
      body.groundedContext && typeof body.groundedContext === 'object'
        ? body.groundedContext
        : {};

    const serverVerifiedPayload: Record<string, unknown> = {
      SERVER_VERIFIED_METRICS: verifiedMetrics,
      profile: profileRes.data ?? null,
      fitness_goals: goalsRes.data ?? [],
      workout_preferences: prefsRes.data ?? null,
      recent_completed_sessions: recentCompletedSessions,
      ai_tracked_exercises_supported: ['squats', 'pushups', 'bicep_curls'],
      advisory_recommendations: clientCtx.advisory_recommendations ?? null,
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
    });
  } catch (err: unknown) {
    console.error('[ai-fitness-coach] Unhandled error:', err);
    return jsonResponse(
      { error: 'Unable to process AI Coach request right now. Please try again.', code: 'INTERNAL_ERROR' },
      500
    );
  }
});
