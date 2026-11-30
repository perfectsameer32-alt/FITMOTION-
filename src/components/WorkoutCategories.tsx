import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, Shield, Sparkles, Home, Dumbbell, Activity } from 'lucide-react';

interface WorkoutCategoriesProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

export const WorkoutCategories: React.FC<WorkoutCategoriesProps> = ({ onOpenAuth }) => {
  const categories = [
    {
      id: 'home',
      title: 'HOME WORKOUT',
      tagline: 'Train anywhere, zero equipment required.',
      description:
        'Turn your living room or hotel into a high-performance biomechanics lab. Bodyweight squats, push-ups, lunges, and plank variations analyzed in real time with zero friction.',
      metrics: ['Zero Gear Needed', '32 Landmark Points', 'Auditory Rep Cues'],
      accentColor: 'group-hover:border-[#d4ff00]/50',
      icon: Home,
      imageBg: 'from-zinc-900/90 via-zinc-900/60 to-black',
      pattern: (
        <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="50" cy="50" r="40" stroke="#d4ff00" strokeWidth="1" fill="none" />
          <path d="M10 90 L90 10" stroke="#d4ff00" strokeWidth="1" />
        </svg>
      )
    },
    {
      id: 'gym',
      title: 'GYM STRENGTH',
      tagline: 'Structured strength and resistance training.',
      description:
        'From barbell back squats and Romanian deadlifts to dumbbell bench presses. Track eccentric velocity, bar path tilt, and peak power output to maximize progressive overload.',
      metrics: ['Bar Velocity (m/s)', 'Spine Neutrality', 'Lockout Verification'],
      accentColor: 'group-hover:border-[#d4ff00]/50',
      icon: Dumbbell,
      imageBg: 'from-zinc-900/90 via-zinc-900/60 to-black',
      pattern: (
        <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="20" width="60" height="60" stroke="#d4ff00" strokeWidth="1" fill="none" />
          <line x1="20" y1="50" x2="80" y2="50" stroke="#d4ff00" strokeWidth="1" />
        </svg>
      )
    },
    {
      id: 'yoga',
      title: 'MINDFUL YOGA',
      tagline: 'Build flexibility, mobility and balance.',
      description:
        'Elongate the spine, open tight hips, and deepen your balance poses. Non-intrusive visual alignment guides ensure pelvic stability and joint longevity without disturbing your flow.',
      metrics: ['Joint Symmetry', 'Center of Gravity', 'Breathing Rhythm'],
      accentColor: 'group-hover:border-[#d4ff00]/50',
      icon: Activity,
      imageBg: 'from-zinc-900/90 via-zinc-900/60 to-black',
      pattern: (
        <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="50,15 90,85 10,85" stroke="#d4ff00" strokeWidth="1" fill="none" />
        </svg>
      )
    },
  ];

  return (
    <section id="workouts" className="relative py-24 sm:py-32 bg-[#080808] border-t border-white/[0.05] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/10 mb-4"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#d4ff00]" />
            <span className="text-xs uppercase tracking-wider font-semibold text-zinc-300">
              Disciplines & Categories
            </span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight font-display"
          >
            Built for <span className="text-[#d4ff00]">how you move.</span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="mt-4 text-base sm:text-lg text-zinc-400"
          >
            Select your primary discipline or rotate between all three. FITMOTION seamlessly adapts tracking thresholds for each movement.
          </motion.p>
        </div>

        {/* 3 Large Interactive Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {categories.map((cat, index) => {
            const Icon = cat.icon;
            return (
              <motion.div
                key={cat.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.15 }}
                className={`group relative flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0e0e12] p-8 hover:border-[#d4ff00]/40 transition-all duration-300 hover:shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden`}
              >
                {/* Top Subtle glowing accent */}
                <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff00]/20 to-transparent group-hover:via-[#d4ff00]/70 transition-colors" />

                {/* Decorative Pattern */}
                {cat.pattern}

                <div>
                  {/* Category Header */}
                  <div className="flex items-center justify-between mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300 group-hover:text-[#d4ff00] group-hover:border-[#d4ff00]/40 transition-colors">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono tracking-wider uppercase text-zinc-500 bg-white/5 border border-white/5 px-2.5 py-1 rounded-full">
                      DISCIPLINE 0{index + 1}
                    </span>
                  </div>

                  <h3 className="text-2xl font-black text-white font-display mb-2 group-hover:text-[#d4ff00] transition-colors">
                    {cat.title}
                  </h3>

                  <div className="text-xs font-semibold text-zinc-300 mb-4">
                    {cat.tagline}
                  </div>

                  <p className="text-sm text-zinc-400 leading-relaxed mb-6">
                    {cat.description}
                  </p>

                  {/* Metrics Pills */}
                  <div className="space-y-2 mb-8">
                    {cat.metrics.map((metric, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-zinc-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
                        <span>{metric}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card CTA Button */}
                <div className="pt-6 border-t border-white/[0.08]">
                  <button
                    onClick={() => onOpenAuth('signup')}
                    className="w-full flex items-center justify-between py-3 px-4 rounded-xl bg-white/[0.04] hover:bg-[#d4ff00] text-zinc-200 hover:text-black font-semibold text-xs transition-all group-hover:shadow-[0_0_20px_rgba(212,255,0,0.25)]"
                  >
                    <span>Train {cat.title}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
