-- ============================================================================
-- FITMOTION PHASE 2: DATABASE MIGRATIONS
-- Tables: profiles, fitness_goals, workout_preferences, user_settings
-- Triggers: handle_new_user(), handle_updated_at()
-- Security: Strict Row Level Security (RLS) on all tables with auth.uid() enforcement
-- Idempotency: Safe to run repeatedly on fresh or existing databases
-- Non-destructive: No DROP TABLE or DELETE FROM statements
-- ============================================================================

-- Ensure pgcrypto extension is available for gen_random_uuid() if on older Postgres
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Helper Function: Automatic updated_at timestamp maintenance
-- Note: Does not need SECURITY DEFINER as it only modifies NEW record in place.
-- Restricted search_path set to pg_catalog for function security.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at = CLOCK_TIMESTAMP();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. PROFILES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  username TEXT UNIQUE,
  avatar_url TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 10 AND age <= 120)),
  height_cm NUMERIC CHECK (height_cm IS NULL OR (height_cm >= 50 AND height_cm <= 260)),
  weight_kg NUMERIC CHECK (weight_kg IS NULL OR (weight_kg >= 20 AND weight_kg <= 400)),
  fitness_level TEXT CHECK (fitness_level IS NULL OR fitness_level IN ('beginner', 'intermediate', 'advanced')),
  fitness_goal TEXT CHECK (fitness_goal IS NULL OR fitness_goal IN ('lose_weight', 'build_muscle', 'improve_endurance', 'improve_flexibility', 'general_fitness')),
  preferred_workout TEXT,
  onboarding_completed BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL
);

-- Note: No redundant CREATE INDEX ON profiles(username) needed since
-- `username TEXT UNIQUE` automatically creates a unique b-tree index.

-- Trigger for profiles updated_at
DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles Policies (Strictly scoped to authenticated user auth.uid() = id)
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- (Profile deletion is delegated to auth.users ON DELETE CASCADE)

-- ----------------------------------------------------------------------------
-- 3. FITNESS_GOALS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fitness_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_type TEXT NOT NULL,
  target_value NUMERIC,
  current_value NUMERIC,
  target_date DATE,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL
);

-- Index on user_id for fast lookups
CREATE INDEX IF NOT EXISTS idx_fitness_goals_user_id ON public.fitness_goals(user_id);

-- Enable RLS on fitness_goals
ALTER TABLE public.fitness_goals ENABLE ROW LEVEL SECURITY;

-- Fitness Goals Policies (Strictly scoped to authenticated user auth.uid() = user_id)
DROP POLICY IF EXISTS "Users can read own fitness goals" ON public.fitness_goals;
CREATE POLICY "Users can read own fitness goals"
  ON public.fitness_goals
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own fitness goals" ON public.fitness_goals;
CREATE POLICY "Users can create own fitness goals"
  ON public.fitness_goals
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own fitness goals" ON public.fitness_goals;
CREATE POLICY "Users can update own fitness goals"
  ON public.fitness_goals
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own fitness goals" ON public.fitness_goals;
CREATE POLICY "Users can delete own fitness goals"
  ON public.fitness_goals
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. WORKOUT_PREFERENCES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_categories TEXT[] DEFAULT '{}'::TEXT[],
  workout_days TEXT[] DEFAULT '{}'::TEXT[],
  session_duration_minutes INTEGER DEFAULT 45,
  equipment_available TEXT[] DEFAULT '{}'::TEXT[],
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  CONSTRAINT unique_user_workout_preferences UNIQUE (user_id)
);

-- Index on user_id
CREATE INDEX IF NOT EXISTS idx_workout_preferences_user_id ON public.workout_preferences(user_id);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS set_workout_preferences_updated_at ON public.workout_preferences;
CREATE TRIGGER set_workout_preferences_updated_at
  BEFORE UPDATE ON public.workout_preferences
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS on workout_preferences
ALTER TABLE public.workout_preferences ENABLE ROW LEVEL SECURITY;

-- Workout Preferences Policies (Strictly scoped to authenticated user auth.uid() = user_id)
DROP POLICY IF EXISTS "Users can read own workout preferences" ON public.workout_preferences;
CREATE POLICY "Users can read own workout preferences"
  ON public.workout_preferences
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own workout preferences" ON public.workout_preferences;
CREATE POLICY "Users can create own workout preferences"
  ON public.workout_preferences
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own workout preferences" ON public.workout_preferences;
CREATE POLICY "Users can update own workout preferences"
  ON public.workout_preferences
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own workout preferences" ON public.workout_preferences;
CREATE POLICY "Users can delete own workout preferences"
  ON public.workout_preferences
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. USER_SETTINGS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_units TEXT DEFAULT 'metric' CHECK (preferred_units IN ('metric', 'imperial')),
  notifications_enabled BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT CLOCK_TIMESTAMP() NOT NULL,
  CONSTRAINT unique_user_settings UNIQUE (user_id)
);

-- Index on user_id
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON public.user_settings(user_id);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS set_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER set_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS on user_settings
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- User Settings Policies (Strictly scoped to authenticated user auth.uid() = user_id)
DROP POLICY IF EXISTS "Users can read own settings" ON public.user_settings;
CREATE POLICY "Users can read own settings"
  ON public.user_settings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own settings" ON public.user_settings;
CREATE POLICY "Users can create own settings"
  ON public.user_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own settings" ON public.user_settings;
CREATE POLICY "Users can update own settings"
  ON public.user_settings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own settings" ON public.user_settings;
CREATE POLICY "Users can delete own settings"
  ON public.user_settings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. EXPLICIT DATABASE SCHEMA & TABLE PERMISSIONS
-- Required because automatic API grants for new tables are disabled in modern Supabase.
-- Grants only necessary privileges to 'authenticated'; 'anon' receives NO grants.
-- RLS continues to enforce auth.uid() record-level isolation on top of table grants.
-- ----------------------------------------------------------------------------

-- Grant schema usage to authenticated users
GRANT USAGE ON SCHEMA public TO authenticated;

-- Table permissions for profiles: SELECT, INSERT, UPDATE (DELETE handled via auth cascade)
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;

-- Table permissions for fitness_goals: SELECT, INSERT, UPDATE, DELETE
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fitness_goals TO authenticated;

-- Table permissions for workout_preferences: SELECT, INSERT, UPDATE, DELETE
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workout_preferences TO authenticated;

-- Table permissions for user_settings: SELECT, INSERT, UPDATE, DELETE
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_settings TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. AUTOMATIC PROFILE CREATION TRIGGER
-- Secure trigger when auth.users is created (Email or OAuth).
-- Requires SECURITY DEFINER because it executes in auth schema context
-- and inserts into public schema tables on user signup.
-- Uses loop with collision-resistant random fallback to handle concurrent registrations.
-- Restricted search_path set to public, pg_catalog.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_full_name TEXT;
  v_avatar_url TEXT;
  v_base_username TEXT;
  v_candidate_username TEXT;
  v_attempt INTEGER := 0;
  v_inserted BOOLEAN := FALSE;
BEGIN
  -- Extract name safely from user metadata (Google / Facebook / Email signup)
  v_full_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    ''
  );

  -- Extract avatar safely
  v_avatar_url := COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture',
    ''
  );

  -- Sanitize base candidate username (remove non-alphanumeric chars, lower-cased)
  v_base_username := LOWER(REGEXP_REPLACE(
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
      NULLIF(SPLIT_PART(NEW.email, '@', 1), ''),
      'user'
    ),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  ));

  IF v_base_username = '' THEN
    v_base_username := 'user';
  END IF;

  -- Collision-resistant loop: Attempt insert with candidate username.
  -- Catches unique_violation cleanly to handle concurrent registrations safely.
  WHILE NOT v_inserted AND v_attempt < 5 LOOP
    IF v_attempt = 0 THEN
      -- First attempt: try raw base username or append 4 chars from user UUID
      IF EXISTS (SELECT 1 FROM public.profiles WHERE username = v_base_username) THEN
        v_candidate_username := v_base_username || '_' || SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 4);
      ELSE
        v_candidate_username := v_base_username;
      END IF;
    ELSE
      -- Subsequent attempts under concurrent race: append random 4-byte hex suffix
      v_candidate_username := v_base_username || '_' || SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 6);
    END IF;

    BEGIN
      INSERT INTO public.profiles (
        id,
        full_name,
        username,
        avatar_url,
        onboarding_completed
      )
      VALUES (
        NEW.id,
        v_full_name,
        v_candidate_username,
        v_avatar_url,
        FALSE
      )
      ON CONFLICT (id) DO UPDATE SET
        full_name = CASE 
          WHEN EXCLUDED.full_name <> '' AND (public.profiles.full_name IS NULL OR public.profiles.full_name = '') THEN EXCLUDED.full_name 
          ELSE public.profiles.full_name 
        END,
        avatar_url = CASE 
          WHEN (public.profiles.avatar_url IS NULL OR public.profiles.avatar_url = '') AND EXCLUDED.avatar_url <> '' THEN EXCLUDED.avatar_url 
          ELSE public.profiles.avatar_url 
        END;

      v_inserted := TRUE;
    EXCEPTION
      WHEN unique_violation THEN
        v_attempt := v_attempt + 1;
        IF v_attempt >= 5 THEN
          -- Final deterministic fallback guaranteed unique by full user UUID
          v_candidate_username := 'user_' || REPLACE(NEW.id::TEXT, '-', '');
          INSERT INTO public.profiles (
            id,
            full_name,
            username,
            avatar_url,
            onboarding_completed
          )
          VALUES (
            NEW.id,
            v_full_name,
            v_candidate_username,
            v_avatar_url,
            FALSE
          )
          ON CONFLICT (id) DO UPDATE SET
            full_name = CASE 
              WHEN EXCLUDED.full_name <> '' AND (public.profiles.full_name IS NULL OR public.profiles.full_name = '') THEN EXCLUDED.full_name 
              ELSE public.profiles.full_name 
            END,
            avatar_url = CASE 
              WHEN (public.profiles.avatar_url IS NULL OR public.profiles.avatar_url = '') AND EXCLUDED.avatar_url <> '' THEN EXCLUDED.avatar_url 
              ELSE public.profiles.avatar_url 
            END;
          v_inserted := TRUE;
        END IF;
    END;
  END LOOP;

  -- Initialize default user settings (idempotent, safe on conflict)
  INSERT INTO public.user_settings (
    user_id,
    preferred_units,
    notifications_enabled
  )
  VALUES (
    NEW.id,
    'metric',
    TRUE
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Securely attach trigger to auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Output comments
COMMENT ON TABLE public.profiles IS 'FITMOTION Phase 2 User Profiles';
COMMENT ON TABLE public.fitness_goals IS 'FITMOTION Phase 2 Fitness Goals';
COMMENT ON TABLE public.workout_preferences IS 'FITMOTION Phase 2 Workout Preferences';
COMMENT ON TABLE public.user_settings IS 'FITMOTION Phase 2 User Settings';
