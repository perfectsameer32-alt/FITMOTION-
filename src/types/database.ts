export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type FitnessGoalType = 
  | 'lose_weight' 
  | 'build_muscle' 
  | 'improve_endurance' 
  | 'improve_flexibility' 
  | 'general_fitness';

export type WorkoutCategoryType = 
  | 'home' 
  | 'gym' 
  | 'yoga' 
  | 'calisthenics' 
  | 'hiit';

export interface Profile {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  fitness_level: FitnessLevel | null;
  fitness_goal: FitnessGoalType | null;
  preferred_workout: string | null;
  onboarding_completed: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FitnessGoal {
  id: string;
  user_id: string;
  goal_type: string;
  target_value: number | null;
  current_value: number | null;
  target_date: string | null;
  created_at?: string;
}

export interface WorkoutPreferences {
  id: string;
  user_id: string;
  preferred_categories: string[];
  workout_days: string[];
  session_duration_minutes: number;
  equipment_available: string[];
  created_at?: string;
  updated_at?: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  preferred_units: 'metric' | 'imperial';
  notifications_enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  category: 'strength' | 'calisthenics' | 'mobility' | 'hiit' | 'yoga';
  primary_muscle_group: string;
  secondary_muscles: string[];
  difficulty_level: 'beginner' | 'intermediate' | 'advanced' | null;
  instructions: string | null;
  target_joint_angles: Record<string, unknown>;
  created_at?: string;
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  title: string;
  category: string;
  duration_seconds: number;
  calories_burned_est: number;
  average_form_score: number | null;
  started_at: string;
  completed_at: string | null;
  created_at?: string;
}

export interface WorkoutLog {
  id: string;
  session_id: string;
  user_id: string;
  exercise_id: string;
  set_number: number;
  reps_completed: number;
  weight_kg: number;
  form_score: number | null;
  form_feedback_summary: Record<string, unknown>;
  created_at?: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          full_name?: string | null;
          username?: string | null;
          avatar_url?: string | null;
          age?: number | null;
          height_cm?: number | null;
          weight_kg?: number | null;
          fitness_level?: FitnessLevel | null;
          fitness_goal?: FitnessGoalType | null;
          preferred_workout?: string | null;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          username?: string | null;
          avatar_url?: string | null;
          age?: number | null;
          height_cm?: number | null;
          weight_kg?: number | null;
          fitness_level?: FitnessLevel | null;
          fitness_goal?: FitnessGoalType | null;
          preferred_workout?: string | null;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      fitness_goals: {
        Row: FitnessGoal;
        Insert: {
          id?: string;
          user_id: string;
          goal_type: string;
          target_value?: number | null;
          current_value?: number | null;
          target_date?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_type?: string;
          target_value?: number | null;
          current_value?: number | null;
          target_date?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fitness_goals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      workout_preferences: {
        Row: WorkoutPreferences;
        Insert: {
          id?: string;
          user_id: string;
          preferred_categories?: string[];
          workout_days?: string[];
          session_duration_minutes?: number;
          equipment_available?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          preferred_categories?: string[];
          workout_days?: string[];
          session_duration_minutes?: number;
          equipment_available?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      user_settings: {
        Row: UserSettings;
        Insert: {
          id?: string;
          user_id: string;
          preferred_units?: 'metric' | 'imperial';
          notifications_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          preferred_units?: 'metric' | 'imperial';
          notifications_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      exercises: {
        Row: Exercise;
        Insert: {
          id?: string;
          slug: string;
          name: string;
          category: 'strength' | 'calisthenics' | 'mobility' | 'hiit' | 'yoga';
          primary_muscle_group: string;
          secondary_muscles?: string[];
          difficulty_level?: 'beginner' | 'intermediate' | 'advanced' | null;
          instructions?: string | null;
          target_joint_angles?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          category?: 'strength' | 'calisthenics' | 'mobility' | 'hiit' | 'yoga';
          primary_muscle_group?: string;
          secondary_muscles?: string[];
          difficulty_level?: 'beginner' | 'intermediate' | 'advanced' | null;
          instructions?: string | null;
          target_joint_angles?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [];
      };
      workout_sessions: {
        Row: WorkoutSession;
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          category: string;
          duration_seconds?: number;
          calories_burned_est?: number;
          average_form_score?: number | null;
          started_at?: string;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          category?: string;
          duration_seconds?: number;
          calories_burned_est?: number;
          average_form_score?: number | null;
          started_at?: string;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      workout_logs: {
        Row: WorkoutLog;
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          exercise_id: string;
          set_number: number;
          reps_completed?: number;
          weight_kg?: number;
          form_score?: number | null;
          form_feedback_summary?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string;
          exercise_id?: string;
          set_number?: number;
          reps_completed?: number;
          weight_kg?: number;
          form_score?: number | null;
          form_feedback_summary?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_workout_logs_session_user";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "workout_logs_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      complete_onboarding: {
        Args: {
          p_full_name: string;
          p_username: string;
          p_age: number;
          p_height_cm: number;
          p_weight_kg: number;
          p_fitness_level: string;
          p_fitness_goal: string;
          p_preferred_categories: string[];
          p_workout_days: string[];
          p_session_duration?: number;
          p_equipment_available?: string[];
        };
        Returns: Database['public']['Tables']['profiles']['Row'];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
