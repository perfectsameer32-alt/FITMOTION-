import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ConfigNotice } from '../components/auth/ConfigNotice';

export const SignupPage: React.FC = () => {
  const { signUpWithEmail, signInWithOAuth, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'facebook' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailConfirmationRequired, setEmailConfirmationRequired] = useState(false);

  // Password validation checks
  const hasMinLength = password.length >= 6;
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!email) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!hasMinLength) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }
    if (!acceptTerms) {
      setErrorMessage('Please accept the Terms of Service to proceed.');
      return;
    }

    setLoading(true);
    const { user, needsEmailConfirmation, error } = await signUpWithEmail(email, password, fullName);
    setLoading(false);

    if (error) {
      setErrorMessage(error);
    } else if (needsEmailConfirmation) {
      setEmailConfirmationRequired(true);
    } else if (user) {
      navigate('/onboarding', { replace: true });
    }
  };

  const handleOAuth = async (provider: 'google' | 'facebook') => {
    setErrorMessage(null);
    setOauthLoading(provider);
    const { error } = await signInWithOAuth(provider);
    setOauthLoading(null);
    if (error) {
      setErrorMessage(error);
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-[#f4f4f5] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[500px] bg-[#d4ff00]/[0.03] rounded-full blur-[140px]" />
      <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-30" />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md">
        {/* FITMOTION Logo */}
        <Link to="/" className="flex items-center justify-center gap-2.5 group mb-8 focus:outline-none">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 group-hover:border-[#d4ff00]/50 transition-colors shadow-inner">
            <svg
              className="w-5 h-5 text-[#d4ff00] transform transition-transform group-hover:scale-110"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 14.5L9.5 9L13.5 13L20 6.5" />
              <circle cx="20" cy="6.5" r="2.2" fill="#d4ff00" />
              <path d="M4 19.5h16" strokeOpacity="0.4" strokeWidth="1.5" />
            </svg>
          </div>
          <span className="text-xl font-extrabold tracking-tight text-white font-display">
            FIT<span className="text-[#d4ff00]">MOTION</span>
          </span>
        </Link>

        {/* Card Container */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-7 sm:p-9 shadow-2xl backdrop-blur-2xl"
        >
          {emailConfirmationRequired ? (
            <div className="text-center py-4">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#d4ff00]/15 text-[#d4ff00]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-white font-display">Verify your email address</h3>
              <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                We've sent a verification link to <strong className="text-white">{email}</strong>.
              </p>
              <div className="mt-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] text-xs text-zinc-400 text-left">
                <p>1. Open the confirmation link in your inbox.</p>
                <p className="mt-1">2. You will be redirected directly to the athlete onboarding process.</p>
                <p className="mt-1">3. Check your spam folder if you do not see it within 2 minutes.</p>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex w-full items-center justify-center py-2.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <h2 className="text-2xl font-black tracking-tight text-white font-display">
                  Create your account
                </h2>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Begin your intelligent training journey today
                </p>
              </div>

              <ConfigNotice />

              {errorMessage && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Social Auth Buttons */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <button
                  type="button"
                  disabled={!isConfigured || Boolean(oauthLoading)}
                  onClick={() => handleOAuth('google')}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-semibold text-zinc-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {oauthLoading === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#d4ff00]" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#EA4335"
                        d="M12 5c1.7 0 3 .6 4 1.5l3-3C17.2 1.8 14.8 1 12 1 7.4 1 3.6 3.6 1.8 7.3l3.7 2.9C6.4 7.4 8.9 5 12 5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.5 14.8c-.3-.8-.4-1.8-.4-2.8s.1-2 .4-2.8L1.8 6.3C.6 8.7 0 10.3 0 12s.6 3.3 1.8 5.7l3.7-2.9z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.6-2.4-6.5-5.2L1.8 16c1.8 3.7 5.6 7 10.2 7z"
                      />
                    </svg>
                  )}
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  disabled={!isConfigured || Boolean(oauthLoading)}
                  onClick={() => handleOAuth('facebook')}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-semibold text-zinc-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {oauthLoading === 'facebook' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#d4ff00]" />
                  ) : (
                    <svg className="w-4 h-4 fill-[#1877F2]" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                  )}
                  <span>Facebook</span>
                </button>
              </div>

              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/[0.08]" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-mono">
                  <span className="bg-[#0e0e12] px-3 text-zinc-500">Or register with email</span>
                </div>
              </div>

              {/* Registration Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Hunter"
                      className="w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] focus:ring-1 focus:ring-[#d4ff00] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex.hunter@example.com"
                      className="w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] focus:ring-1 focus:ring-[#d4ff00] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-10 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] focus:ring-1 focus:ring-[#d4ff00] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-300 p-0.5"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#d4ff00] focus:ring-1 focus:ring-[#d4ff00] transition-colors"
                    />
                  </div>
                </div>

                {/* Validation status cues */}
                {password.length > 0 && (
                  <div className="space-y-1 text-[11px]">
                    <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-green-400' : 'text-zinc-500'}`}>
                      <span>{hasMinLength ? '✓' : '○'}</span>
                      <span>At least 6 characters</span>
                    </div>
                    {confirmPassword.length > 0 && (
                      <div className={`flex items-center gap-1.5 ${passwordsMatch ? 'text-green-400' : 'text-red-400'}`}>
                        <span>{passwordsMatch ? '✓' : '✕'}</span>
                        <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Terms Acceptance */}
                <div className="flex items-start">
                  <input
                    id="accept-terms"
                    type="checkbox"
                    required
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/10 bg-black/50 text-[#d4ff00] focus:ring-[#d4ff00] focus:ring-offset-0"
                  />
                  <label htmlFor="accept-terms" className="ml-2 block text-xs text-zinc-400 leading-relaxed">
                    I agree to the FITMOTION Terms of Service and acknowledge the local-first Privacy Policy.
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading || !isConfigured}
                  className="group w-full flex items-center justify-center gap-2 rounded-xl bg-[#d4ff00] py-3 text-sm font-semibold text-black hover:bg-[#bbf400] transition-all hover:shadow-[0_0_25px_rgba(212,255,0,0.3)] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                  ) : (
                    <>
                      <span>Create Account & Continue</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Login link */}
              <div className="mt-6 pt-5 border-t border-white/[0.08] text-center">
                <p className="text-xs text-zinc-400">
                  Already have an account?{' '}
                  <Link to="/login" className="font-semibold text-[#d4ff00] hover:underline">
                    Sign in
                  </Link>
                </p>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};
