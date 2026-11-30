import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, getSupabaseConfigStatus } from '../lib/supabase';
import { Profile } from '../types/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  isConfigured: boolean;
  configStatus: { isConfigured: boolean; missingKeys: string[]; supabaseUrl: string | null };
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ 
    user: User | null; 
    needsEmailConfirmation: boolean; 
    error: string | null;
  }>;
  signInWithOAuth: (provider: 'google' | 'facebook') => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPasswordForEmail: (email: string) => Promise<{ error: string | null }>;
  updateUserPassword: (password: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<Profile | null>;
  updateProfile: (updates: Partial<Profile>) => Promise<{ data: Profile | null; error: string | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Human-friendly error translation helper
export function sanitizeAuthError(err: AuthError | Error | null | unknown): string {
  if (!err) return 'An unexpected error occurred. Please try again.';
  const msg = err instanceof Error ? err.message : String(err);

  if (msg.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please double check and try again.';
  }
  if (msg.includes('User already registered') || msg.includes('already exists')) {
    return 'An account with this email address is already registered. Please sign in instead.';
  }
  if (msg.includes('Password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (msg.includes('Email not confirmed')) {
    return 'Please confirm your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (msg.includes('rate limit') || msg.includes('Too many requests')) {
    return 'Too many login attempts. Please wait a few moments and try again.';
  }
  if (msg.includes('Network') || msg.includes('Failed to fetch')) {
    return 'Unable to connect to the authentication service. Please check your internet connection or Supabase settings.';
  }
  return msg;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);

  const configStatus = useMemo(() => getSupabaseConfigStatus(), []);

  // Fetch or create user profile from public.profiles
  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    if (!isSupabaseConfigured) return null;
    try {
      setProfileLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Could not fetch user profile:', error.message);
        return null;
      }

      if (data) {
        setProfile(data);
        return data;
      }

      // Profiles are provisioned automatically on signup by the on_auth_user_created database trigger
      console.warn('Profile record not yet available for user:', userId);
      return null;
    } catch (err) {
      console.warn('Profile fetch exception:', err);
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    return await fetchProfile(user.id);
  }, [user, fetchProfile]);

  // Initial session restoration and listener registration
  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const initAuth = async () => {
      try {
        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (mounted) {
          setSession(initialSession);
          setUser(initialSession?.user ?? null);
          if (initialSession?.user) {
            await fetchProfile(initialSession.user.id);
          }
        }
      } catch (err) {
        console.warn('Session restoration error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initAuth();

    // Listen to auth state transitions
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!mounted) return;

        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (event === 'SIGNED_IN' && currentSession?.user) {
          await fetchProfile(currentSession.user.id);
        } else if (event === 'SIGNED_OUT') {
          setProfile(null);
        } else if (event === 'TOKEN_REFRESHED' && currentSession?.user) {
          await fetchProfile(currentSession.user.id);
        }
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  // Sign In with Email
  const signInWithEmail = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase credentials are not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.' };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: sanitizeAuthError(error) };
      return { error: null };
    } catch (err) {
      return { error: sanitizeAuthError(err) };
    }
  };

  // Sign Up with Email
  const signUpWithEmail = async (email: string, password: string, fullName: string) => {
    if (!isSupabaseConfigured) {
      return { 
        user: null, 
        needsEmailConfirmation: false, 
        error: 'Supabase credentials are not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.' 
      };
    }
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            name: fullName.trim(),
          },
          emailRedirectTo: redirectTo,
        },
      });

      if (error) return { user: null, needsEmailConfirmation: false, error: sanitizeAuthError(error) };

      // Check if email confirmation is required (identities array or session presence)
      const needsConfirmation = Boolean(data.user && !data.session);

      return {
        user: data.user,
        needsEmailConfirmation: needsConfirmation,
        error: null,
      };
    } catch (err) {
      return { user: null, needsEmailConfirmation: false, error: sanitizeAuthError(err) };
    }
  };

  // OAuth Sign In
  const signInWithOAuth = async (provider: 'google' | 'facebook') => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase credentials are not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.' };
    }
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      // OAuth 2.0 scopes are space-delimited
      const scopes = provider === 'facebook' ? 'email public_profile' : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          scopes,
        },
      });
      if (error) return { error: sanitizeAuthError(error) };
      return { error: null };
    } catch (err) {
      return { error: sanitizeAuthError(err) };
    }
  };

  // Sign Out
  const signOut = async () => {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } finally {
      setUser(null);
      setSession(null);
      setProfile(null);
    }
  };

  // Reset Password Request
  const resetPasswordForEmail = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase credentials are not configured.' };
    }
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });
      if (error) return { error: sanitizeAuthError(error) };
      return { error: null };
    } catch (err) {
      return { error: sanitizeAuthError(err) };
    }
  };

  // Update Password
  const updateUserPassword = async (password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase credentials are not configured.' };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return { error: sanitizeAuthError(error) };
      return { error: null };
    } catch (err) {
      return { error: sanitizeAuthError(err) };
    }
  };

  // Update Profile
  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user || !isSupabaseConfigured) {
      return { data: null, error: 'User is not authenticated.' };
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

      if (error) return { data: null, error: sanitizeAuthError(error) };
      setProfile(data);
      return { data, error: null };
    } catch (err) {
      return { data: null, error: sanitizeAuthError(err) };
    }
  };

  const value = {
    user,
    session,
    profile,
    loading,
    profileLoading,
    isConfigured: isSupabaseConfigured,
    configStatus,
    signInWithEmail,
    signUpWithEmail,
    signInWithOAuth,
    signOut,
    resetPasswordForEmail,
    updateUserPassword,
    refreshProfile,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
