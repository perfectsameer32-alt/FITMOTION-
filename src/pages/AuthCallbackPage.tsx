import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isExchangeError, setIsExchangeError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    const handleCallback = async () => {
      if (!isSupabaseConfigured) {
        setErrorMsg('Supabase credentials are not configured.');
        return;
      }

      // Check URL search parameters (PKCE code flow or error responses)
      const searchParams = new URLSearchParams(window.location.search);
      const rawUrlError = searchParams.get('error_description') || searchParams.get('error');
      const authCode = searchParams.get('code');

      // Check URL hash parameters (implicit OAuth flow)
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const rawHashError = hashParams.get('error_description') || hashParams.get('error');

      const rawError = rawUrlError || rawHashError;

      if (rawError) {
        if (!active) return;
        // Format common OAuth errors for better clarity
        if (rawError.includes('Unable to exchange external code') || rawError.includes('server_error')) {
          setIsExchangeError(true);
          setErrorMsg(
            'Unable to exchange authorization code with Supabase Auth server. This occurs when Facebook/Meta rejects the server-to-server token exchange.'
          );
        } else {
          setErrorMsg(rawError);
        }
        return;
      }

      try {
        // 1. If a PKCE authorization code is in the URL query and no session was auto-exchanged yet, exchange it
        if (authCode) {
          const { data: { session: existingSession } } = await supabase.auth.getSession();
          if (!existingSession) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(authCode);
            if (exchangeError) {
              console.warn('exchangeCodeForSession warning:', exchangeError.message);
            }
          }
        }

        // Helper to check user status and route accordingly
        const checkUserAndRedirect = async (userId: string) => {
          // Clean trailing hash or query params from browser history before redirecting
          if (window.location.hash || window.location.search) {
            window.history.replaceState(null, '', window.location.pathname);
          }

          // Fetch user profile from public.profiles
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();

          await refreshProfile();

          if (!active) return;
          if (profile?.onboarding_completed) {
            navigate('/dashboard', { replace: true });
          } else {
            navigate('/onboarding', { replace: true });
          }
        };

        // 2. Poll briefly for session restoration (handles OAuth callback latency across providers)
        let resolvedUser = null;
        for (let attempt = 0; attempt < 8; attempt++) {
          if (!active) return;

          const { data: { session }, error: sessionError } = await supabase.auth.getSession();
          if (!sessionError && session?.user) {
            resolvedUser = session.user;
            break;
          }

          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            resolvedUser = user;
            break;
          }

          // Wait 300ms before retrying
          await new Promise((resolve) => setTimeout(resolve, 300));
        }

        if (!active) return;

        if (resolvedUser) {
          await checkUserAndRedirect(resolvedUser.id);
        } else {
          // If after polling no session was established, wait for onAuthStateChange
          const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, currentSession) => {
              if (currentSession?.user) {
                subscription.unsubscribe();
                await checkUserAndRedirect(currentSession.user.id);
              }
            }
          );

          // Give listener a fallback timeout of 2.5s before redirecting to login
          setTimeout(() => {
            subscription.unsubscribe();
            if (active) {
              navigate('/login', { replace: true });
            }
          }, 2500);
        }
      } catch (err: unknown) {
        console.error('Auth callback processing failed:', err);
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Authentication verification failed.');
        }
      }
    };

    handleCallback();

    return () => {
      active = false;
    };
  }, [navigate, refreshProfile]);

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] flex flex-col items-center justify-center p-4">
      {errorMsg ? (
        <div className="max-w-lg w-full rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center shadow-xl">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white mb-2">OAuth Verification Failed</h3>
          <p className="text-xs text-red-300 leading-relaxed mb-4">{errorMsg}</p>

          {isExchangeError && (
            <div className="text-left bg-black/40 border border-white/10 rounded-xl p-4 mb-4 text-xs space-y-2 text-zinc-300">
              <div className="font-semibold text-white text-xs uppercase tracking-wider mb-1">
                Required Configuration Checks:
              </div>
              <p>
                <strong className="text-white">1. Meta Developer Console:</strong> Ensure Valid OAuth Redirect URIs includes:
                <code className="block mt-1 p-1.5 bg-zinc-900 border border-zinc-700 rounded text-[11px] text-[#d4ff00] break-all select-all font-mono">
                  https://xhtqnuiorooaejflwwav.supabase.co/auth/v1/callback
                </code>
              </p>
              <p>
                <strong className="text-white">2. Supabase Dashboard:</strong> Ensure Facebook Provider Client Secret matches your Meta App Secret exactly.
              </p>
              <p>
                <strong className="text-white">3. Meta App Mode:</strong> If App Mode is Development, ensure your Facebook account is listed under App Roles.
              </p>
            </div>
          )}

          <button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full py-2.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
          >
            Return to Login
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-white/[0.04] border border-[#d4ff00]/30 shadow-[0_0_30px_rgba(212,255,0,0.2)]">
            <Loader2 className="w-6 h-6 text-[#d4ff00] animate-spin" />
          </div>
          <div className="text-xs uppercase font-mono tracking-widest text-zinc-400">
            FIT<span className="text-[#d4ff00]">MOTION</span> · Completing Authentication...
          </div>
        </div>
      )}
    </div>
  );
};
