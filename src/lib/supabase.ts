import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Validate whether environment variables are set and not placeholder templates
export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseKey && 
  !supabaseUrl.includes('your-project-id') &&
  !supabaseKey.includes('your_key_here')
);

export const getSupabaseConfigStatus = () => {
  const missing: string[] = [];
  if (!supabaseUrl || supabaseUrl.includes('your-project-id')) missing.push('VITE_SUPABASE_URL');
  if (!supabaseKey || supabaseKey.includes('your_key_here')) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  return {
    isConfigured: isSupabaseConfigured,
    missingKeys: missing,
    supabaseUrl: supabaseUrl || null,
  };
};

// Safe fallback URL/key for client initialization to prevent app crashing before user adds credentials
const fallbackUrl = 'https://placeholder-project.supabase.co';
const fallbackKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : fallbackUrl,
  isSupabaseConfigured ? supabaseKey : fallbackKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage,
    },
  }
);
