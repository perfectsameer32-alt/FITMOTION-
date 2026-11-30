import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, ArrowRight, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ConfigNotice } from '../components/auth/ConfigNotice';

export const ForgotPasswordPage: React.FC = () => {
  const { resetPasswordForEmail, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setLoading(true);
    const { error } = await resetPasswordForEmail(email);
    setLoading(false);

    if (error) {
      setErrorMessage(error);
    } else {
      setSubmitted(true);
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
          {submitted ? (
            <div className="text-center py-4">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#d4ff00]/15 text-[#d4ff00]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-bold text-white font-display">Check your inbox</h3>
              <p className="mt-2 text-xs text-zinc-300 leading-relaxed">
                If an account exists for <strong className="text-white">{email}</strong>, you will receive password reset instructions.
              </p>
              <div className="mt-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] text-xs text-zinc-400 text-left">
                Follow the link inside the email to choose a secure new password.
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex w-full items-center justify-center py-2.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <h2 className="text-2xl font-black tracking-tight text-white font-display">
                  Reset password
                </h2>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Enter your email address to receive password recovery instructions
                </p>
              </div>

              <ConfigNotice />

              {errorMessage && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Account email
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

                <button
                  type="submit"
                  disabled={loading || !isConfigured}
                  className="group w-full flex items-center justify-center gap-2 rounded-xl bg-[#d4ff00] py-3 text-sm font-semibold text-black hover:bg-[#bbf400] transition-all hover:shadow-[0_0_25px_rgba(212,255,0,0.3)] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                  ) : (
                    <>
                      <span>Send Recovery Link</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/[0.08] text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};
