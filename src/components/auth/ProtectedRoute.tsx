import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  requireOnboarding = true 
}) => {
  const { user, profile, loading, profileLoading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (loading || (Boolean(user) && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center p-4">
        <div className="relative flex items-center justify-center w-12 h-12 rounded-2xl bg-white/[0.04] border border-[#d4ff00]/30 shadow-[0_0_30px_rgba(212,255,0,0.2)] mb-4">
          <Loader2 className="w-6 h-6 text-[#d4ff00] animate-spin" />
        </div>
        <div className="text-xs uppercase font-mono tracking-widest text-zinc-400">
          FIT<span className="text-[#d4ff00]">MOTION</span> · {t('auth.loadingSession')}
        </div>
      </div>
    );
  }

  // Not authenticated -> redirect to login with intent preservation
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Authenticated user arriving at /onboarding when already finished
  if (!requireOnboarding && profile?.onboarding_completed) {
    return <Navigate to="/dashboard" replace />;
  }

  // Authenticated user trying to access dashboard/settings before completing onboarding
  if (requireOnboarding && profile && !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};

// Route guard for public-only pages like /, /login, /signup
export const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, loading, profileLoading } = useAuth();
  const { t } = useLanguage();

  if (loading || (Boolean(user) && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#080808] flex flex-col items-center justify-center p-4">
        <Loader2 className="w-6 h-6 text-[#d4ff00] animate-spin mb-3" />
        <div className="text-xs uppercase font-mono tracking-widest text-zinc-400">
          {t('auth.authenticating')}
        </div>
      </div>
    );
  }

  if (user) {
    if (profile?.onboarding_completed) {
      return <Navigate to="/dashboard" replace />;
    }
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};
