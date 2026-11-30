-- ============================================================================
-- FITMOTION PHASE 3: WORKOUT ENGINE DATABASE FOUNDATION
-- Tables:
--   1. exercises (Reference catalog for supported exercises)
--   2. workout_sessions (Master records for user workouts)
--   3. workout_logs (Set-by-set exercise logs tied to sessions)
-- Security:
--   - Strict Row Level Security (RLS) on all three tables
--   - Explicit REVOKE of all privileges from anon and PUBLIC
--   - exercises: Read-only for authenticated users
--   - workout_sessions & workout_logs: Isolated to auth.uid() = user_id
--   - Composite foreign key constraint ensuring workout_logs belong to the session owner
--   - Minimum required GRANTs to 'authenticated'; zero grants to 'anon'
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. EXERCISES TABLE (Reference Catalog)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('strength', 'calisthenics', 'mobility', 'hiit', 'yoga')),
  primary_muscle_group TEXT NOT NULL,
  secondary_muscles TEXT[] DEFAULT '{}'::TEXT[],
  difficulty_level TEXT CHECK (difficulty_level IS NULL OR difficulty_level IN ('beginner', 'intermediate', 'advanced')),
  instructions TEXT,
  target_joint_angles JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL
);

-- Index on category for catalog filtering
CREATE INDEX IF NOT EXISTS idx_exercises_category ON public.exercises(category);

-- Enable RLS
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can view the exercise catalog
DROP POLICY IF EXISTS "Authenticated users can read exercises" ON public.exercises;
CREATE POLICY "Authenticated users can read exercises"
  ON public.exercises
  FOR SELECT
  TO authenticated
  USING (TRUE);

-- ----------------------------------------------------------------------------
-- 2. WORKOUT_SESSIONS TABLE (Master Workout Records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_seconds INTEGER DEFAULT 0 CHECK (duration_seconds >= 0),
  calories_burned_est NUMERIC DEFAULT 0 CHECK (calories_burned_est >= 0),
  average_form_score NUMERIC CHECK (average_form_score IS NULL OR (average_form_score >= 0 AND average_form_score <= 100)),
  started_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  -- Composite unique key to support composite foreign key referencing from workout_logs
  CONSTRAINT uq_workout_sessions_id_user_id UNIQUE (id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_id ON public.workout_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_started_at ON public.workout_sessions(started_at DESC);

-- Enable RLS
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

-- Policies for workout_sessions: Strict auth.uid() = user_id enforcement
DROP POLICY IF EXISTS "Users can read own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users can read own workout sessions"
  ON public.workout_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users can create own workout sessions"
  ON public.workout_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users can update own workout sessions"
  ON public.workout_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users can delete own workout sessions"
  ON public.workout_sessions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. WORKOUT_LOGS TABLE (Set-by-Set Records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  set_number INTEGER NOT NULL CHECK (set_number > 0),
  reps_completed INTEGER DEFAULT 0 NOT NULL CHECK (reps_completed >= 0),
  weight_kg NUMERIC DEFAULT 0 CHECK (weight_kg >= 0),
  form_score NUMERIC CHECK (form_score IS NULL OR (form_score >= 0 AND form_score <= 100)),
  form_feedback_summary JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  -- Security requirement: Enforce that session_id and user_id match the parent session record
  CONSTRAINT fk_workout_logs_session_user FOREIGN KEY (session_id, user_id)
    REFERENCES public.workout_sessions(id, user_id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_workout_logs_user_id ON public.workout_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_logs_session_id ON public.workout_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_workout_logs_exercise_id ON public.workout_logs(exercise_id);

-- Enable RLS
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

-- Policies for workout_logs: Strict auth.uid() = user_id enforcement
DROP POLICY IF EXISTS "Users can read own workout logs" ON public.workout_logs;
CREATE POLICY "Users can read own workout logs"
  ON public.workout_logs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own workout logs" ON public.workout_logs;
CREATE POLICY "Users can create own workout logs"
  ON public.workout_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workout logs" ON public.workout_logs;
CREATE POLICY "Users can update own workout logs"
  ON public.workout_logs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own workout logs" ON public.workout_logs;
CREATE POLICY "Users can delete own workout logs"
  ON public.workout_logs
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. DATABASE PERMISSIONS
-- ----------------------------------------------------------------------------
-- Explicitly revoke all privileges from anon and PUBLIC
REVOKE ALL PRIVILEGES ON TABLE
  public.exercises,
  public.workout_sessions,
  public.workout_logs
FROM anon, PUBLIC;

-- exercises: Read-only for authenticated
GRANT SELECT ON TABLE public.exercises TO authenticated;

-- workout_sessions: Full CRUD on own records for authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workout_sessions TO authenticated;

-- workout_logs: Full CRUD on own records for authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workout_logs TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. INITIAL SEED DATA FOR EXERCISES
-- Seeds: Squats, Push-ups, Bicep Curls with biomechanical target joint angles
-- ----------------------------------------------------------------------------
INSERT INTO public.exercises (
  slug,
  name,
  category,
  primary_muscle_group,
  secondary_muscles,
  difficulty_level,
  instructions,
  target_joint_angles
)
VALUES
  (
    'squats',
    'Barbell Deep Squats',
    'strength',
    'Quadriceps',
    ARRAY['Glutes', 'Hamstrings', 'Core', 'Adductors'],
    'intermediate',
    'Set feet shoulder-width apart with toes flared slightly outwards (15-30°). Descend by hinging at the hips and bending knees simultaneously. Keep chest upright and heels grounded. Lower until hips are below knee line (<90° knee angle), then drive through mid-foot to stand.',
    '{
      "primary_joint": "knee_hip",
      "depth_threshold_deg": 90,
      "optimal_range_deg": [80, 90],
      "torso_inclination_max_deg": 45,
      "knee_valgus_allowed": false,
      "feedback_keys": {
        "depth": "Sink hips lower until crease is below knees",
        "chest": "Keep torso proud and avoid collapsing forward",
        "knees": "Push knees out over your middle toes"
      }
    }'::JSONB
  ),
  (
    'pushups',
    'Standard Push-ups',
    'calisthenics',
    'Pectoralis Major',
    ARRAY['Triceps', 'Anterior Deltoids', 'Core', 'Serratus Anterior'],
    'beginner',
    'Position hands slightly wider than shoulder-width on the floor. Maintain a straight rigid line from heels through glutes to the crown of the head. Lower until chest touches or hovers 2-3 cm above ground, keeping elbows tucked at ~45° relative to the torso. Press back up to full arm extension without shrugging shoulders.',
    '{
      "primary_joint": "elbow_shoulder",
      "elbow_flare_target_deg": 45,
      "elbow_depth_min_deg": 90,
      "spine_alignment_deg": 180,
      "feedback_keys": {
        "elbows": "Tuck elbows closer to ribs to protect shoulders",
        "core": "Squeeze glutes and brace core to prevent sagging hips",
        "lockout": "Press completely to full extension at the top"
      }
    }'::JSONB
  ),
  (
    'bicep_curls',
    'Standing Bicep Curls',
    'strength',
    'Biceps Brachii',
    ARRAY['Brachialis', 'Brachioradialis', 'Forearm Flexors'],
    'beginner',
    'Stand upright with feet hip-width apart holding dumbbells or a barbell at sides with palms forward. Keep elbows pinned stationary against your ribcage. Curl weight upward by flexing biceps until forearms are near vertical. Avoid swinging the torso or using momentum. Lower slowly with controlled 2-second eccentric phase.',
    '{
      "primary_joint": "elbow",
      "flexion_peak_deg": 135,
      "extension_bottom_deg": 20,
      "max_elbow_drift_cm": 3.0,
      "max_torso_sway_deg": 5.0,
      "feedback_keys": {
        "elbow_drift": "Lock elbows to your sides; eliminate forward elbow swing",
        "momentum": "Avoid arching lower back to heave the weight up",
        "tempo": "Control the descent; do not drop the weight"
      }
    }'::JSONB
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  primary_muscle_group = EXCLUDED.primary_muscle_group,
  secondary_muscles = EXCLUDED.secondary_muscles,
  difficulty_level = EXCLUDED.difficulty_level,
  instructions = EXCLUDED.instructions,
  target_joint_angles = EXCLUDED.target_joint_angles;

COMMENT ON TABLE public.exercises IS 'FITMOTION Phase 3 Exercise reference catalog';
COMMENT ON TABLE public.workout_sessions IS 'FITMOTION Phase 3 Master workout sessions with duration and calorie totals';
COMMENT ON TABLE public.workout_logs IS 'FITMOTION Phase 3 Set-by-set exercise logs with form accuracy scores';

COMMIT;
