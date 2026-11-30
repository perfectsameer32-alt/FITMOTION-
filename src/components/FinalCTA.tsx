import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

interface FinalCTAProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export const FinalCTA: React.FC<FinalCTAProps> = ({ onOpenAuth }) => {
  return (
    <section className="relative py-28 sm:py-36 bg-[#080808] border-t border-white/[0.08] overflow-hidden">
      {/* Background radial glow */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#d4ff00]/[0.045] rounded-full blur-[160px]" />

      {/* Grid Pattern overlay */}
      <div className="absolute inset-0 bg-grid-pattern opacity-30 pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
        
        {/* Subtle pill */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-[#d4ff00]/30 backdrop-blur-md mb-6 shadow-[0_0_20px_rgba(212,255,0,0.1)]"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#d4ff00]" />
          <span className="text-xs uppercase tracking-wider font-semibold text-[#d4ff00]">
            The New Benchmark in Fitness
          </span>
        </motion.div>

        {/* Large Bold Headline */}
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold text-white tracking-tight leading-[1.08] font-display max-w-4xl mx-auto"
        >
          Your next level starts <br className="hidden sm:inline" />
          with <span className="text-[#d4ff00] underline decoration-[#d4ff00]/40 decoration-4 underline-offset-8">one rep.</span>
        </motion.h2>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-6 text-base sm:text-xl text-zinc-400 font-normal leading-relaxed max-w-2xl mx-auto"
        >
          Bring intelligence to every movement. Start building better habits today.
        </motion.p>

        {/* CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <button
            onClick={() => onOpenAuth('signup')}
            className="group relative inline-flex items-center justify-center gap-3 px-9 py-4 rounded-full bg-[#d4ff00] text-black font-bold text-base hover:bg-[#bbf400] transition-all duration-200 hover:shadow-[0_0_40px_rgba(212,255,0,0.45)] active:scale-[0.98]"
          >
            <span>Get started with FITMOTION</span>
            <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
          </button>
        </motion.div>

        {/* Trust Badges */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs text-zinc-400"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />
            <span>Zero equipment needed to begin</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />
            <span>Instant on-device vision latency</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#d4ff00]" />
            <span>Priority Phase 2 early access pass</span>
          </div>
        </motion.div>

      </div>
    </section>
  );
};
