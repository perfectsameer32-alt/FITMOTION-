import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, CheckCircle2, Shield, ArrowRight, Lock } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'signup';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'signup',
}) => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialMode);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      setSubmitted(true);
    }
  };

  const resetAndClose = () => {
    onClose();
    setTimeout(() => {
      setSubmitted(false);
      setEmail('');
    }, 300);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e11] p-6 shadow-2xl shadow-black/90 sm:p-8"
          >
            {/* Subtle glow orb */}
            <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-[#d4ff00]/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-20 h-48 w-48 rounded-full bg-[#d4ff00]/5 blur-3xl" />

            {/* Close button */}
            <button
              onClick={resetAndClose}
              className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Header badge */}
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d4ff00]/30 bg-[#d4ff00]/10 px-3 py-1 text-xs font-medium text-[#d4ff00]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Phase 1 Design Preview</span>
            </div>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-4 text-center"
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#d4ff00]/15 text-[#d4ff00]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold text-white">You're on the VIP Priority List!</h3>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  We've reserved early access for <span className="font-semibold text-white">{email}</span>. Full account authentication and live pose telemetry launch in <strong className="text-[#d4ff00]">Phase 2</strong>.
                </p>
                <div className="mt-6 rounded-xl border border-white/5 bg-white/[0.02] p-4 text-left">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                    <Shield className="h-4 w-4 text-[#d4ff00]" />
                    <span>Your Early Access Benefits:</span>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-zinc-400">
                    <li className="flex items-center gap-1.5">✓ 0ms local pose computer vision engine access</li>
                    <li className="flex items-center gap-1.5">✓ Unlimited AI coach personalized workouts</li>
                    <li className="flex items-center gap-1.5">✓ Priority beta invitation notification</li>
                  </ul>
                </div>
                <button
                  onClick={resetAndClose}
                  className="mt-6 w-full rounded-xl bg-white py-2.5 text-sm font-semibold text-black transition-all hover:bg-zinc-200"
                >
                  Return to Experience
                </button>
              </motion.div>
            ) : (
              <div>
                <div className="mb-6">
                  {/* Mode Selector */}
                  <div className="grid grid-cols-2 rounded-xl bg-black/40 p-1 border border-white/5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('signup')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-all ${
                        activeTab === 'signup'
                          ? 'bg-white/10 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Get Started / Beta Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('signin')}
                      className={`rounded-lg py-1.5 text-xs font-medium transition-all ${
                        activeTab === 'signin'
                          ? 'bg-white/10 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Sign In
                    </button>
                  </div>

                  <h3 className="mt-5 text-xl font-bold tracking-tight text-white">
                    {activeTab === 'signup' ? 'Experience the Future of Form' : 'Welcome back to FITMOTION'}
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                    User authentication and private telemetry are actively being built for Phase 2. Register below to test the workout experience today.
                  </p>
                </div>

                {/* Phase Notice Banner */}
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-zinc-300">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" />
                  <div>
                    <span className="font-semibold text-yellow-300">Phase 2 Notice: </span>
                    Live auth and camera pose streaming will open shortly. Leave your email for instant access and testing updates.
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Work or Personal Email
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex.hunter@example.com"
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 transition-colors focus:border-[#d4ff00] focus:outline-none focus:ring-1 focus:ring-[#d4ff00]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#d4ff00] py-3 text-sm font-semibold text-black transition-all hover:bg-[#bbf400] hover:shadow-[0_0_25px_rgba(212,255,0,0.3)] active:scale-[0.99]"
                  >
                    <span>{activeTab === 'signup' ? 'Claim Early Access Pass' : 'Request Passwordless Login'}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </form>

                <div className="mt-4 text-center">
                  <span className="text-[11px] text-zinc-500">
                    No spam ever. Unsubscribe anytime with 1 click.
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
