import React from 'react';
import { motion } from 'framer-motion';
import { 
  Dumbbell, 
  Camera, 
  TrendingUp, 
  Compass, 
  Sparkles, 
  CheckCircle,
  Eye,
  Activity,
  Award,
  Layers
} from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      step: '01',
      title: 'Choose your workout.',
      subtitle: 'Select yoga, home workout or gym training.',
      description:
        'Personalized to your available equipment, current fitness level, and mobility goals. Whether in a commercial gym or your living room.',
      icon: Dumbbell,
      accent: 'border-[#d4ff00]/40 text-[#d4ff00]',
      uiPreview: (
        <div className="rounded-2xl border border-white/10 bg-[#0d0d10] p-4 shadow-xl">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-3 pb-2 border-b border-white/5">
            <span className="font-semibold text-white">Select Environment</span>
            <span className="text-[#d4ff00] text-[11px]">3 Modes Active</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-xl bg-[#d4ff00]/10 border border-[#d4ff00]/40 text-[#d4ff00]">
              <div className="text-xs font-bold">Home</div>
              <div className="text-[10px] text-zinc-400 mt-1">Zero Gear</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-zinc-300">
              <div className="text-xs font-bold">Gym</div>
              <div className="text-[10px] text-zinc-400 mt-1">Barbell / Dumbbell</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-zinc-300">
              <div className="text-xs font-bold">Yoga</div>
              <div className="text-[10px] text-zinc-400 mt-1">Flexibility & Flow</div>
            </div>
          </div>
        </div>
      ),
    },
    {
      step: '02',
      title: 'Let AI watch your form.',
      subtitle: 'Use your camera to track body landmarks and movement.',
      description:
        'Camera frames are intended to be processed locally in the browser, subject to the final implementation. The planned architecture maps key anatomical landmarks without streaming video to external servers.',
      icon: Camera,
      accent: 'border-[#d4ff00]/40 text-[#d4ff00]',
      uiPreview: (
        <div className="rounded-2xl border border-white/10 bg-[#0d0d10] p-4 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Eye className="w-3.5 h-3.5 text-[#d4ff00]" /> Edge AI Tracking
            </span>
            <span className="font-mono text-[11px] text-green-400">LOCAL FIRST</span>
          </div>
          {/* Visual camera skeletal wireframe simulation */}
          <div className="relative h-28 rounded-xl bg-black/60 border border-white/5 flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 bg-dot-pattern opacity-30" />
            <svg viewBox="0 0 200 100" className="w-full h-full max-h-24">
              <circle cx="100" cy="20" r="6" fill="#d4ff00" />
              <line x1="100" y1="26" x2="100" y2="55" stroke="#d4ff00" strokeWidth="2" />
              <line x1="85" y1="36" x2="115" y2="36" stroke="#d4ff00" strokeWidth="2" />
              <line x1="85" y1="36" x2="70" y2="50" stroke="#d4ff00" strokeWidth="2" />
              <line x1="115" y1="36" x2="130" y2="50" stroke="#d4ff00" strokeWidth="2" />
              <line x1="100" y1="55" x2="85" y2="85" stroke="#d4ff00" strokeWidth="2" />
              <line x1="100" y1="55" x2="115" y2="85" stroke="#d4ff00" strokeWidth="2" />
              {/* Landmark points */}
              <circle cx="85" cy="36" r="3" fill="#fff" />
              <circle cx="115" cy="36" r="3" fill="#fff" />
              <circle cx="70" cy="50" r="3" fill="#d4ff00" />
              <circle cx="130" cy="50" r="3" fill="#d4ff00" />
              <circle cx="85" cy="85" r="3" fill="#d4ff00" />
              <circle cx="115" cy="85" r="3" fill="#d4ff00" />
            </svg>
            <div className="absolute bottom-2 left-2 text-[9px] font-mono text-zinc-400">
              Joint Angle: 88.4° (Sample)
            </div>
            <div className="absolute bottom-2 right-2 text-[9px] font-mono text-[#d4ff00]">
              PREVIEW CONCEPT
            </div>
          </div>
        </div>
      ),
    },
    {
      step: '03',
      title: 'Improve with every rep.',
      subtitle: 'Receive feedback, track progress and build consistency.',
      description:
        'Haptic cues, spatial audio guidance, and instantaneous corrections keep you in the safe, progressive overload hypertrophy zone.',
      icon: TrendingUp,
      accent: 'border-[#d4ff00]/40 text-[#d4ff00]',
      uiPreview: (
        <div className="rounded-2xl border border-white/10 bg-[#0d0d10] p-4 shadow-xl">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="font-semibold text-white">Live Feedback Stream</span>
            <span className="text-zinc-500 font-mono text-[10px]">REAL-TIME</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between p-2 rounded-lg bg-green-500/10 border border-green-500/20 text-xs">
              <span className="text-green-300">✓ Chest proud & core braced</span>
              <span className="text-[10px] text-green-400 font-mono">+1 Rep</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] border border-white/5 text-xs text-zinc-400">
              <span>Drive through heels on ascent</span>
              <span className="text-[10px] text-zinc-500 font-mono">CUE</span>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section id="how-it-works" className="relative py-24 sm:py-32 bg-[#080808] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <Compass className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              The Methodology
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Your personal coach. <br className="hidden sm:inline" />
            <span className="text-[#d4ff00]">In every movement.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Three seamless steps designed to make elite biomechanical coaching accessible from any smartphone, laptop, or tablet.
          </motion.p>
        </div>

        {/* 3 Steps Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.15 }}
                className="group relative flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0e0e12]/90 p-7 hover:border-[#d4ff00]/40 transition-all duration-300 hover:shadow-[0_15px_40px_rgba(0,0,0,0.7)] backdrop-blur-xl"
              >
                {/* Subtle top glow */}
                <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/20 to-transparent group-hover:via-[#d4ff00]/60 transition-colors" />

                <div>
                  {/* Step Number & Icon */}
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-2xl font-black text-[#d4ff00] font-display">
                      Step {item.step}
                    </span>
                    <div className="w-10 h-10 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-white mb-2 font-display">
                    {item.title}
                  </h3>

                  <div className="text-sm font-semibold text-[#d4ff00] mb-3">
                    {item.subtitle}
                  </div>

                  <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                    {item.description}
                  </p>
                </div>

                {/* UI Preview Area */}
                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                  {item.uiPreview}
                </div>
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
